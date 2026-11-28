import { describe, expect, it, vi } from 'vitest';
import type { SolverResult } from '../../domain/simulation/engine';
import type { SimulationEvent } from '../../shared/simulationApi';
import type { SimulationWorkerData } from './workerProtocol';
import { SimulationWorkerManager } from './workerManager';

type MessageListener = (message: unknown) => void;
type ErrorListener = (error: Error) => void;
type ExitListener = (code: number) => void;

class FakeWorker {
  private messageListener: MessageListener | undefined;
  private errorListener: ErrorListener | undefined;
  private exitListener: ExitListener | undefined;

  on(_event: 'message', listener: MessageListener): this {
    this.messageListener = listener;
    return this;
  }

  once(event: 'error', listener: ErrorListener): this;
  once(event: 'exit', listener: ExitListener): this;
  once(event: 'error' | 'exit', listener: ErrorListener | ExitListener): this {
    if (event === 'error') {
      this.errorListener = listener as ErrorListener;
    } else {
      this.exitListener = listener as ExitListener;
    }
    return this;
  }

  emitMessage(message: unknown): void {
    this.messageListener?.(message);
  }

  emitError(error = new Error('test worker failure')): void {
    this.errorListener?.(error);
  }

  emitExit(code: number): void {
    this.exitListener?.(code);
  }
}

function createRequest(): Omit<
  SimulationWorkerData,
  'runId' | 'cancellationBuffer'
> {
  return {
    freeFallConfiguration: {
      initialHeight: 100,
      initialSpeed: 0,
      initialDirection: 'down',
      gravityMagnitude: 9.81,
      groundPosition: 0,
    },
    algorithmConfiguration: {
      solverIds: ['rk4'],
      integrationStep: 0.01,
      maximumDuration: 10,
      sampleInterval: 0.1,
    },
  };
}

describe('SimulationWorkerManager', () => {
  it('retains the completed run request and results for CSV export', () => {
    const worker = new FakeWorker();
    const manager = new SimulationWorkerManager(vi.fn(), () => worker);
    const request = createRequest();
    const start = manager.start(request);

    expect(start.ok).toBe(true);
    if (!start.ok) {
      throw new Error('Expected the worker to start');
    }

    const results: readonly SolverResult[] = [];
    worker.emitMessage({
      type: 'completed',
      runId: start.runId,
      results,
    });

    expect(manager.completedRun(start.runId)).toEqual({
      runId: start.runId,
      request,
      results,
    });
  });

  it('rejects concurrent runs and ignores messages after completion', () => {
    const worker = new FakeWorker();
    const events: SimulationEvent[] = [];
    const manager = new SimulationWorkerManager(
      (event) => events.push(event),
      () => worker,
    );

    const start = manager.start(createRequest());
    expect(start.ok).toBe(true);
    expect(manager.start(createRequest())).toMatchObject({
      ok: false,
      code: 'RUN_ALREADY_ACTIVE',
    });

    if (!start.ok) {
      throw new Error('Expected the worker to start');
    }

    const results: readonly SolverResult[] = [];
    const completed: SimulationEvent = {
      type: 'completed',
      runId: start.runId,
      results,
    };
    worker.emitMessage(completed);
    worker.emitMessage(completed);

    expect(events).toEqual([completed]);
    expect(manager.activeRunId).toBeUndefined();
    expect(manager.completedResults).toBe(results);
  });

  it('signals cooperative cancellation and publishes no completed result', () => {
    const worker = new FakeWorker();
    const events: SimulationEvent[] = [];
    let workerData: SimulationWorkerData | undefined;
    const manager = new SimulationWorkerManager(
      (event) => events.push(event),
      (data) => {
        workerData = data;
        return worker;
      },
    );
    const start = manager.start(createRequest());
    expect(start.ok).toBe(true);

    if (!start.ok || !workerData) {
      throw new Error('Expected the worker to start');
    }

    expect(manager.cancel(start.runId)).toEqual({ ok: true, cancelled: true });
    expect(Atomics.load(new Int32Array(workerData.cancellationBuffer), 0)).toBe(
      1,
    );
    expect(events).toEqual([]);

    worker.emitMessage({
      type: 'completed',
      runId: start.runId,
      results: [],
    });

    expect(events).toEqual([{ type: 'cancelled', runId: start.runId }]);
    expect(manager.activeRunId).toBeUndefined();
  });

  it('ignores stale run IDs without ending the active run', () => {
    const worker = new FakeWorker();
    const events: SimulationEvent[] = [];
    const manager = new SimulationWorkerManager(
      (event) => events.push(event),
      () => worker,
    );
    const start = manager.start(createRequest());
    expect(start.ok).toBe(true);

    if (!start.ok) {
      throw new Error('Expected the worker to start');
    }

    worker.emitMessage({
      type: 'completed',
      runId: 'stale-run',
      results: [],
    });

    expect(events).toEqual([]);
    expect(manager.activeRunId).toBe(start.runId);
  });

  it('reports worker failures and cleans up the active run', () => {
    const worker = new FakeWorker();
    const events: SimulationEvent[] = [];
    const manager = new SimulationWorkerManager(
      (event) => events.push(event),
      () => worker,
    );
    const start = manager.start(createRequest());
    expect(start.ok).toBe(true);

    if (!start.ok) {
      throw new Error('Expected the worker to start');
    }

    worker.emitError();
    worker.emitExit(1);

    expect(events).toEqual([
      {
        type: 'failed',
        runId: start.runId,
        code: 'WORKER_FAILED',
        message: 'The simulation worker failed',
      },
    ]);
    expect(manager.activeRunId).toBeUndefined();
  });

  it('reports a clean worker exit without a result as a failure', () => {
    const worker = new FakeWorker();
    const events: SimulationEvent[] = [];
    const manager = new SimulationWorkerManager(
      (event) => events.push(event),
      () => worker,
    );
    const start = manager.start(createRequest());
    expect(start.ok).toBe(true);

    if (!start.ok) {
      throw new Error('Expected the worker to start');
    }

    worker.emitExit(0);

    expect(events).toEqual([
      {
        type: 'failed',
        runId: start.runId,
        code: 'WORKER_EXITED',
        message: 'The simulation worker exited without a result',
      },
    ]);
    expect(manager.activeRunId).toBeUndefined();
  });

  it('returns a structured failure if worker creation throws', () => {
    const manager = new SimulationWorkerManager(vi.fn(), () => {
      throw new Error('worker creation failed');
    });

    expect(manager.start(createRequest())).toMatchObject({
      ok: false,
      code: 'WORKER_START_FAILED',
    });
    expect(manager.activeRunId).toBeUndefined();
  });
});
