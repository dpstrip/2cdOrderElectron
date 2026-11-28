import type { SolverResult } from '../domain/simulation/engine';
import type { SimulationProgress } from '../domain/simulation/engine';

export interface SimulationRunState {
  readonly isRunning: boolean;
  readonly isCancelling: boolean;
  readonly runId: string | undefined;
  readonly status: string;
  readonly progress: number;
  readonly results: readonly SolverResult[];
}

export type SimulationRunAction =
  | { readonly type: 'start-requested' }
  | { readonly type: 'started'; readonly runId: string }
  | { readonly type: 'start-rejected'; readonly message: string }
  | {
      readonly type: 'progress';
      readonly progress: SimulationProgress;
    }
  | { readonly type: 'cancel-requested' }
  | { readonly type: 'cancel-rejected'; readonly message: string }
  | { readonly type: 'cancel-not-active' }
  | {
      readonly type: 'completed';
      readonly runId: string;
      readonly results: readonly SolverResult[];
    }
  | { readonly type: 'cancelled' }
  | { readonly type: 'failed'; readonly message: string }
  | { readonly type: 'reset' };

export const INITIAL_SIMULATION_RUN_STATE: SimulationRunState = Object.freeze({
  isRunning: false,
  isCancelling: false,
  runId: undefined,
  status: 'Ready',
  progress: 0,
  results: Object.freeze([]),
});

/** Applies run lifecycle events while retaining completed results on failure or cancellation. */
export function simulationRunReducer(
  state: SimulationRunState,
  action: SimulationRunAction,
): SimulationRunState {
  switch (action.type) {
    case 'start-requested':
      return {
        ...state,
        isRunning: true,
        isCancelling: false,
        runId: undefined,
        progress: 0,
        status: 'Starting simulation',
      };
    case 'started':
      return {
        ...state,
        isRunning: true,
        runId: action.runId,
        status: 'Simulation running',
      };
    case 'start-rejected':
      return {
        ...state,
        isRunning: false,
        isCancelling: false,
        runId: undefined,
        status: action.message,
      };
    case 'progress':
      return {
        ...state,
        status: `Running ${action.progress.solverId}: ${action.progress.completedTime.toFixed(2)} / ${action.progress.maximumDuration.toFixed(2)} s`,
        progress: Math.min(
          action.progress.completedTime / action.progress.maximumDuration,
          1,
        ),
      };
    case 'cancel-requested':
      return {
        ...state,
        isCancelling: true,
        status: 'Cancellation requested',
      };
    case 'cancel-rejected':
      return { ...state, status: action.message };
    case 'cancel-not-active':
      return {
        ...state,
        isRunning: false,
        isCancelling: false,
        runId: undefined,
        status: 'No active simulation to cancel',
      };
    case 'completed':
      return {
        ...state,
        isRunning: false,
        isCancelling: false,
        runId: action.runId,
        progress: 1,
        results: action.results,
        status: 'Simulation complete',
      };
    case 'cancelled':
      return {
        ...state,
        isRunning: false,
        isCancelling: false,
        runId: undefined,
        status: 'Simulation cancelled',
      };
    case 'failed':
      return {
        ...state,
        isRunning: false,
        isCancelling: false,
        runId: undefined,
        status: `Simulation failed: ${action.message}`,
      };
    case 'reset':
      return INITIAL_SIMULATION_RUN_STATE;
  }
}
