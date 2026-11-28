import type { AlgorithmConfiguration } from '../../domain/simulation/configuration';
import type { FreeFallConfiguration } from '../../domain/simulation/freeFall';
import type { SimulationEvent } from '../../shared/simulationApi';

export interface SimulationWorkerData {
  readonly runId: string;
  readonly freeFallConfiguration: FreeFallConfiguration;
  readonly algorithmConfiguration: AlgorithmConfiguration;
  readonly cancellationBuffer: SharedArrayBuffer;
}

export type SimulationWorkerMessage = SimulationEvent;
