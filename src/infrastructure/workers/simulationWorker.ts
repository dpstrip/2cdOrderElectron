import { parentPort, workerData } from 'node:worker_threads';
import {
  DEFAULT_ALGORITHM_CONFIGURATION,
  validateAlgorithmConfiguration,
} from '../../domain/simulation/configuration';
import {
  DEFAULT_FREE_FALL_CONFIGURATION,
  FreeFallModel,
  validateFreeFallConfiguration,
} from '../../domain/simulation/freeFall';
import {
  SimulationEngine,
  SimulationError,
} from '../../domain/simulation/engine';
import { solverRegistry } from '../../domain/simulation/solvers';
import type { SimulationWorkerData } from './workerProtocol';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readWorkerData(value: unknown): SimulationWorkerData {
  if (
    !isRecord(value) ||
    typeof value.runId !== 'string' ||
    !(value.cancellationBuffer instanceof SharedArrayBuffer)
  ) {
    throw new Error('Simulation worker received invalid startup data');
  }

  return {
    runId: value.runId,
    freeFallConfiguration: validateFreeFallConfiguration(
      value.freeFallConfiguration ?? DEFAULT_FREE_FALL_CONFIGURATION,
    ),
    algorithmConfiguration: validateAlgorithmConfiguration(
      value.algorithmConfiguration ?? DEFAULT_ALGORITHM_CONFIGURATION,
    ),
    cancellationBuffer: value.cancellationBuffer,
  };
}

const port = parentPort;
if (!port) {
  throw new Error('Simulation worker requires a parent port');
}

const fallbackRunId =
  isRecord(workerData) && typeof workerData.runId === 'string'
    ? workerData.runId
    : 'unknown';

try {
  const request = readWorkerData(workerData);
  const cancellationFlag = new Int32Array(request.cancellationBuffer);
  const model = new FreeFallModel(request.freeFallConfiguration);
  const engine = new SimulationEngine();
  const results = [];

  for (const solverId of request.algorithmConfiguration.solverIds) {
    if (Atomics.load(cancellationFlag, 0) !== 0) {
      throw new SimulationError('CANCELLED', 'Simulation was cancelled');
    }

    const solver = solverRegistry[solverId];
    if (!solver) {
      throw new SimulationError(
        'UNSUPPORTED_SOLVER',
        'The selected solver is not supported',
      );
    }

    const result = engine.run(model, solver, request.algorithmConfiguration, {
      isCancelled: () => Atomics.load(cancellationFlag, 0) !== 0,
      onProgress: (progress) =>
        port.postMessage({
          type: 'progress',
          runId: request.runId,
          progress,
        }),
    });
    results.push(result);
  }

  if (Atomics.load(cancellationFlag, 0) !== 0) {
    throw new SimulationError('CANCELLED', 'Simulation was cancelled');
  }

  port.postMessage({
    type: 'completed',
    runId: request.runId,
    results,
  });
} catch (error) {
  if (error instanceof Error && 'code' in error && error.code === 'CANCELLED') {
    port.postMessage({ type: 'cancelled', runId: fallbackRunId });
  } else {
    const code =
      error instanceof Error &&
      'code' in error &&
      typeof error.code === 'string'
        ? error.code
        : 'WORKER_FAILED';
    const message =
      error instanceof Error ? error.message : 'The simulation worker failed';
    port.postMessage({
      type: 'failed',
      runId: fallbackRunId,
      code,
      message,
    });
  }
} finally {
  port.close();
}
