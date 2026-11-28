import { app, BrowserWindow, dialog, ipcMain, session } from 'electron';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { SIMULATION_IPC_CHANNELS } from '../shared/simulationApi';
import type {
  CancelSimulationResponse,
  ExportCsvResponse,
  SimulationEvent,
  StartSimulationResponse,
} from '../shared/simulationApi';
import { SimulationWorkerManager } from '../infrastructure/workers/workerManager';
import {
  isTrustedRenderer,
  parseCancelPayload,
  parseExportPayload,
  validateSimulationRequestPayload,
} from './ipcValidation';
import { exportSimulationCsv } from '../infrastructure/export/csvExport';
import { resolveRendererIndexPath } from './windowPaths';

let mainWindow: BrowserWindow | undefined;
let simulationWorkerManager: SimulationWorkerManager | undefined;

const publishSimulationEvent = (event: SimulationEvent): void => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(SIMULATION_IPC_CHANNELS.event, event);
  }
};

const registerSimulationHandlers = (): void => {
  const workerManager = new SimulationWorkerManager(publishSimulationEvent);
  simulationWorkerManager = workerManager;

  ipcMain.handle(
    SIMULATION_IPC_CHANNELS.start,
    (event, payload): StartSimulationResponse => {
      if (
        !mainWindow ||
        !isTrustedRenderer(
          event.sender,
          event.senderFrame,
          mainWindow.webContents,
          mainWindow.webContents.mainFrame,
        )
      ) {
        return {
          ok: false,
          code: 'UNAUTHORIZED_SENDER',
          message:
            'Simulation requests are accepted only from the application window',
        };
      }

      const validation = validateSimulationRequestPayload(payload);
      if (!validation.ok) {
        return {
          ok: false,
          code: validation.code,
          message: validation.message,
        };
      }

      return workerManager.start(validation.request);
    },
  );

  ipcMain.handle(
    SIMULATION_IPC_CHANNELS.cancel,
    (event, payload): CancelSimulationResponse => {
      if (
        !mainWindow ||
        !isTrustedRenderer(
          event.sender,
          event.senderFrame,
          mainWindow.webContents,
          mainWindow.webContents.mainFrame,
        )
      ) {
        return {
          ok: false,
          code: 'UNAUTHORIZED_SENDER',
          message:
            'Simulation requests are accepted only from the application window',
        };
      }

      const runId = parseCancelPayload(payload);
      if (!runId) {
        return {
          ok: false,
          code: 'INVALID_REQUEST',
          message: 'A valid simulation run identifier is required',
        };
      }

      return workerManager.cancel(runId);
    },
  );

  ipcMain.handle(
    SIMULATION_IPC_CHANNELS.exportCsv,
    async (event, payload): Promise<ExportCsvResponse> => {
      if (
        !mainWindow ||
        !isTrustedRenderer(
          event.sender,
          event.senderFrame,
          mainWindow.webContents,
          mainWindow.webContents.mainFrame,
        )
      ) {
        return {
          ok: false,
          code: 'UNAUTHORIZED_SENDER',
          message: 'CSV export is accepted only from the application window',
        };
      }
      const exportWindow = mainWindow;

      const runId = parseExportPayload(payload);
      if (!runId) {
        return {
          ok: false,
          code: 'INVALID_REQUEST',
          message: 'A valid completed simulation identifier is required',
        };
      }

      const completedRun = workerManager.completedRun(runId);
      if (!completedRun) {
        return {
          ok: false,
          code: 'COMPLETED_RUN_NOT_FOUND',
          message: 'The completed simulation is no longer available',
        };
      }

      return exportSimulationCsv(
        completedRun.runId,
        completedRun.request,
        completedRun.results,
        {
          showSaveDialog: async () => {
            const result = await dialog.showSaveDialog(exportWindow, {
              title: 'Export simulation results',
              defaultPath: `falling-objects-${runId}.csv`,
              filters: [{ name: 'CSV files', extensions: ['csv'] }],
            });
            if (result.canceled || !result.filePath) {
              return { canceled: true as const };
            }
            return {
              canceled: false as const,
              filePath: result.filePath,
            };
          },
          pathExists: existsSync,
          confirmOverwrite: async () => {
            const overwrite = await dialog.showMessageBox(exportWindow, {
              type: 'warning',
              buttons: ['Cancel', 'Overwrite'],
              defaultId: 0,
              cancelId: 0,
              title: 'Overwrite existing file',
              message: 'The selected CSV file already exists.',
              detail:
                'Choose Overwrite only if you want to replace the existing file.',
            });
            return overwrite.response === 1;
          },
          writeFile: async (filePath, csv) => writeFile(filePath, csv, 'utf8'),
        },
      );
    },
  );
};

const createWindow = (): void => {
  const window = new BrowserWindow({
    width: 1100,
    height: 760,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  mainWindow = window;

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.once('closed', () => {
    simulationWorkerManager?.cancelActive();
    mainWindow = undefined;
  });

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    void window.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    void window.loadFile(
      resolveRendererIndexPath(__dirname, MAIN_WINDOW_VITE_NAME),
    );
  }
};

app.whenReady().then(() => {
  registerSimulationHandlers();

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:",
        ],
      },
    });
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
