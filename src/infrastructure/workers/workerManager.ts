import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import type {
  CancelSimulationResponse,
  SimulationEvent,
  StartSimulationResponse,
} from '../../shared/simulationApi';
import type { SimulationWorkerData } from './workerProtocol';
import type { SolverResult } from '../../domain/simulation/engine';

export interface CompletedSimulationRun {
  readonly runId: string;
  readonly request: Omit<SimulationWorkerData, 'runId' | 'cancellationBuffer'>;
  readonly results: readonly SolverResult[];
}

interface WorkerLike {
  on(event: 'message', listener: (message: unknown) => void): this;
  once(event: 'error', listener: (error: Error) => void): this;
  once(event: 'exit', listener: (code: number) => void): this;
}

type WorkerFactory = (data: SimulationWorkerData) => WorkerLike;
type EventPublisher = (event: SimulationEvent) => void;

interface ActiveRun {
  readonly runId: string;
  readonly request: Omit<SimulationWorkerData, 'runId' | 'cancellationBuffer'>;
  readonly worker: WorkerLike;
  readonly cancellationFlag: Int32Array;
  cancelled: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isSimulationEvent(value: unknown): value is SimulationEvent {
  if (
    !isRecord(value) ||
    typeof value.runId !== 'string' ||
    typeof value.type !== 'string'
  ) {
    return false;
  }

  switch (value.type) {
    case 'progress':
      return isRecord(value.progress);
    case 'completed':
      return Array.isArray(value.results);
    case 'cancelled':
      return true;
    case 'failed':
      return (
        typeof value.code === 'string' && typeof value.message === 'string'
      );
    default:
      return false;
  }
}

const createNodeWorker: WorkerFactory = (data) =>
  new Worker(path.join(__dirname, 'simulationWorker.cjs'), {
    workerData: data,
  });

/** Owns one worker run and filters messages from stale or cancelled jobs. */
export class SimulationWorkerManager {
  private activeRun: ActiveRun | undefined;
  private lastCompletedResults:
    Extract<SimulationEvent, { type: 'completed' }>['results'] | undefined;
  private lastCompletedRun: CompletedSimulationRun | undefined;

  constructor(
    private readonly publishEvent: EventPublisher,
    private readonly createWorker: WorkerFactory = createNodeWorker,
  ) {}

  get activeRunId(): string | undefined {
    return this.activeRun?.runId;
  }

  get completedResults():
    Extract<SimulationEvent, { type: 'completed' }>['results'] | undefined {
    return this.lastCompletedResults;
  }

  /** Returns a retained completed run when its run identifier matches. */
  completedRun(runId: string): CompletedSimulationRun | undefined {
    return this.lastCompletedRun?.runId === runId
      ? this.lastCompletedRun
      : undefined;
  }

  /**
   * Starts one worker run with a fresh run identifier and cancellation flag.
   * @param request Worker request excluding main-owned fields.
   * @returns Start result or a structured error if another run is active.
   */
  start(
    request: Omit<SimulationWorkerData, 'runId' | 'cancellationBuffer'>,
  ): StartSimulationResponse {
    if (this.activeRun) {
      return {
        ok: false,
        code: 'RUN_ALREADY_ACTIVE',
        message: 'A simulation is already running',
      };
    }

    const runId = randomUUID();
    const cancellationBuffer = new SharedArrayBuffer(
      Int32Array.BYTES_PER_ELEMENT,
    );
    const cancellationFlag = new Int32Array(cancellationBuffer);
    let worker: WorkerLike;

    try {
      worker = this.createWorker({
        ...request,
        runId,
        cancellationBuffer,
      });
    } catch {
      return {
        ok: false,
        code: 'WORKER_START_FAILED',
        message: 'The simulation worker could not be started',
      };
    }

    const activeRun: ActiveRun = {
      runId,
      request,
      worker,
      cancellationFlag,
      cancelled: false,
    };
    this.activeRun = activeRun;

    worker.on('message', (message) => this.handleMessage(activeRun, message));
    worker.once('error', () => {
      if (this.activeRun !== activeRun) {
        return;
      }

      if (activeRun.cancelled) {
        this.publishEvent({ type: 'cancelled', runId });
      } else {
        this.publishEvent({
          type: 'failed',
          runId,
          code: 'WORKER_FAILED',
          message: 'The simulation worker failed',
        });
      }
      this.finish(activeRun);
    });
    worker.once('exit', (code) => {
      if (this.activeRun !== activeRun) {
        return;
      }

      if (activeRun.cancelled) {
        this.publishEvent({ type: 'cancelled', runId });
      } else {
        this.publishEvent({
          type: 'failed',
          runId,
          code: 'WORKER_EXITED',
          message:
            code === 0
              ? 'The simulation worker exited without a result'
              : 'The simulation worker exited unexpectedly',
        });
      }
      this.finish(activeRun);
    });

    return { ok: true, runId };
  }

  /**
   * Requests cooperative cancellation for the matching active run.
   * @param runId Main-issued identifier for the active run.
   * @returns Whether cancellation was newly requested.
   */
  cancel(runId: string): CancelSimulationResponse {
    const activeRun = this.activeRun;
    if (!activeRun || activeRun.runId !== runId || activeRun.cancelled) {
      return { ok: true, cancelled: false };
    }

    activeRun.cancelled = true;
    Atomics.store(activeRun.cancellationFlag, 0, 1);
    return { ok: true, cancelled: true };
  }

  /** Requests cancellation when the application is closing. */
  cancelActive(): void {
    const runId = this.activeRun?.runId;
    if (runId) {
      this.cancel(runId);
    }
  }

  private handleMessage(activeRun: ActiveRun, message: unknown): void {
    if (this.activeRun !== activeRun) {
      return;
    }

    if (!isSimulationEvent(message)) {
      this.publishEvent({
        type: 'failed',
        runId: activeRun.runId,
        code: 'WORKER_PROTOCOL_ERROR',
        message: 'The simulation worker returned an invalid message',
      });
      this.finish(activeRun);
      return;
    }

    if (message.runId !== activeRun.runId) {
      return;
    }

    if (activeRun.cancelled) {
      if (message.type !== 'progress') {
        this.publishEvent({ type: 'cancelled', runId: activeRun.runId });
        this.finish(activeRun);
      }
      return;
    }

    if (message.type === 'completed') {
      this.lastCompletedResults = message.results;
      this.lastCompletedRun = {
        runId: activeRun.runId,
        request: activeRun.request,
        results: message.results,
      };
    }

    this.publishEvent(message);
    if (
      message.type === 'completed' ||
      message.type === 'failed' ||
      message.type === 'cancelled'
    ) {
      this.finish(activeRun);
    }
  }

  private finish(activeRun: ActiveRun): void {
    if (this.activeRun === activeRun) {
      this.activeRun = undefined;
    }
  }
}
