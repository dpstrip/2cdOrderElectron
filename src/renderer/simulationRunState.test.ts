import { describe, expect, it } from 'vitest';
import type { SolverResult } from '../domain/simulation/engine';
import {
  INITIAL_SIMULATION_RUN_STATE,
  simulationRunReducer,
} from './simulationRunState';

describe('simulation run state', () => {
  it('retains the last completed results after cancellation or failure', () => {
    const results: readonly SolverResult[] = [
      {
        solverId: 'rk4',
        samples: [],
        terminationReason: 'maximum-duration',
        finalTime: 10,
        stepCount: 1000,
      },
    ];
    const completed = simulationRunReducer(INITIAL_SIMULATION_RUN_STATE, {
      type: 'completed',
      runId: 'c0a80123-0000-4000-8000-000000000001',
      results,
    });

    const cancelled = simulationRunReducer(completed, { type: 'cancelled' });
    expect(cancelled.results).toBe(results);
    expect(cancelled.isRunning).toBe(false);

    const startedAgain = simulationRunReducer(cancelled, {
      type: 'start-requested',
    });
    const failed = simulationRunReducer(startedAgain, {
      type: 'failed',
      message: 'Worker failed',
    });

    expect(failed.results).toBe(results);
    expect(failed.isRunning).toBe(false);

    expect(
      simulationRunReducer(failed, { type: 'start-requested' }).isRunning,
    ).toBe(true);
  });

  it('reset clears completed results and restores the initial run state', () => {
    const populated = simulationRunReducer(INITIAL_SIMULATION_RUN_STATE, {
      type: 'completed',
      runId: 'c0a80123-0000-4000-8000-000000000001',
      results: [
        {
          solverId: 'euler',
          samples: [],
          terminationReason: 'maximum-duration',
          finalTime: 10,
          stepCount: 1000,
        },
      ],
    });

    expect(simulationRunReducer(populated, { type: 'reset' })).toBe(
      INITIAL_SIMULATION_RUN_STATE,
    );
  });
});
