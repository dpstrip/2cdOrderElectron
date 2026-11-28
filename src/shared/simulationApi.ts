import type {
  SolverResult,
  SimulationProgress,
} from '../domain/simulation/engine';
import type { AlgorithmConfiguration } from '../domain/simulation/configuration';
import type { FreeFallConfiguration } from '../domain/simulation/freeFall';
import type { AppInfo } from './appInfo';

export interface SimulationRequest {
  readonly freeFallConfiguration: FreeFallConfiguration;
  readonly algorithmConfiguration: AlgorithmConfiguration;
}

export type StartSimulationResponse =
  | { readonly ok: true; readonly runId: string }
  | {
      readonly ok: false;
      readonly code: string;
      readonly message: string;
    };

export type CancelSimulationResponse =
  | { readonly ok: true; readonly cancelled: boolean }
  | {
      readonly ok: false;
      readonly code: string;
      readonly message: string;
    };

export type ExportCsvResponse =
  | { readonly ok: true; readonly cancelled: false; readonly filePath: string }
  | { readonly ok: true; readonly cancelled: true }
  | {
      readonly ok: false;
      readonly code: string;
      readonly message: string;
    };

export type SimulationEvent =
  | {
      readonly type: 'progress';
      readonly runId: string;
      readonly progress: SimulationProgress;
    }
  | {
      readonly type: 'completed';
      readonly runId: string;
      readonly results: readonly SolverResult[];
    }
  | { readonly type: 'cancelled'; readonly runId: string }
  | {
      readonly type: 'failed';
      readonly runId: string;
      readonly code: string;
      readonly message: string;
    };

/** Narrow renderer API exposed through the context bridge. */
export interface FallingObjectsApi {
  getAppInfo(): AppInfo;
  startSimulation(request: SimulationRequest): Promise<StartSimulationResponse>;
  cancelSimulation(runId: string): Promise<CancelSimulationResponse>;
  exportCsv(runId: string): Promise<ExportCsvResponse>;
  onSimulationEvent(listener: (event: SimulationEvent) => void): () => void;
}

export const SIMULATION_IPC_CHANNELS = Object.freeze({
  start: 'simulation:start',
  cancel: 'simulation:cancel',
  exportCsv: 'simulation:export-csv',
  event: 'simulation:event',
});
