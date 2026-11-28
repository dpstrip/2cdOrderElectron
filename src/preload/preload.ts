import { contextBridge, ipcRenderer } from 'electron';
import type { AppInfo } from '../shared/appInfo';
import { SIMULATION_IPC_CHANNELS } from '../shared/simulationApi';
import type {
  FallingObjectsApi,
  SimulationEvent,
  SimulationRequest,
} from '../shared/simulationApi';

const appInfo: AppInfo = {
  name: 'Falling-Objects',
  version: '1.0.0',
};

const fallingObjectsApi: FallingObjectsApi = Object.freeze({
  getAppInfo: (): AppInfo => appInfo,
  startSimulation: (request: SimulationRequest) =>
    ipcRenderer.invoke(SIMULATION_IPC_CHANNELS.start, request),
  cancelSimulation: (runId: string) =>
    ipcRenderer.invoke(SIMULATION_IPC_CHANNELS.cancel, { runId }),
  exportCsv: (runId: string) =>
    ipcRenderer.invoke(SIMULATION_IPC_CHANNELS.exportCsv, { runId }),
  onSimulationEvent: (listener: (event: SimulationEvent) => void) => {
    const handler = (
      _ipcEvent: Electron.IpcRendererEvent,
      payload: SimulationEvent,
    ) => {
      listener(payload);
    };

    ipcRenderer.on(SIMULATION_IPC_CHANNELS.event, handler);
    return () => {
      ipcRenderer.removeListener(SIMULATION_IPC_CHANNELS.event, handler);
    };
  },
});

contextBridge.exposeInMainWorld('fallingObjects', fallingObjectsApi);
