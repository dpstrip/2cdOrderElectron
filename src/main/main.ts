import { app, BrowserWindow, ipcMain, session } from 'electron';
import path from 'node:path';
import { DEFAULT_ALGORITHM_CONFIGURATION } from '../domain/simulation/configuration';
import { DEFAULT_FREE_FALL_CONFIGURATION } from '../domain/simulation/freeFall';
import { SIMULATION_IPC_CHANNELS } from '../shared/simulationApi';
import type {
  CancelSimulationResponse,
  SimulationEvent,
  StartSimulationResponse,
} from '../shared/simulationApi';
import { SimulationWorkerManager } from '../infrastructure/workers/workerManager';
import {
  hasNoPayload,
  isTrustedRenderer,
  parseCancelPayload,
} from './ipcValidation';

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

      if (!hasNoPayload(payload)) {
        return {
          ok: false,
          code: 'INVALID_REQUEST',
          message: 'The simulation request must not include a payload',
        };
      }

      return workerManager.start({
        freeFallConfiguration: DEFAULT_FREE_FALL_CONFIGURATION,
        algorithmConfiguration: DEFAULT_ALGORITHM_CONFIGURATION,
      });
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
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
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
