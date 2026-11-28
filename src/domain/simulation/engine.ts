import { validateAlgorithmConfiguration } from './configuration';
import { createDerivative, createSample } from './state';
import type {
  Dimension,
  PhysicsModel,
  SimulationSample,
  State,
  NumericalSolver,
} from './types';
import type { AlgorithmConfiguration } from './configuration';
import { assertFiniteVector, createVector } from './vector';

export const MAX_STEPS_PER_SOLVER = 1_000_000;
export const MAX_SAMPLES_PER_SOLVER = 100_000;

export type TerminationReason = 'ground-impact' | 'maximum-duration';

/** Immutable numerical samples and termination metadata for one solver run. */
export interface SolverResult {
  readonly solverId: string;
  readonly samples: readonly SimulationSample[];
  readonly terminationReason: TerminationReason;
  readonly finalTime: number;
  readonly stepCount: number;
}

/** Lightweight progress data emitted at reported sample boundaries. */
export interface SimulationProgress {
  readonly solverId: string;
  readonly completedTime: number;
  readonly maximumDuration: number;
  readonly completedSteps: number;
}

/** Optional cancellation and progress hooks for a running simulation. */
export interface SimulationRunOptions {
  readonly isCancelled?: () => boolean;
  readonly onProgress?: (progress: SimulationProgress) => void;
}

/**
 * Structured numerical execution failure suitable for trusted-boundary reporting.
 */
export class SimulationError extends Error {
  readonly code: string;

  /**
   * Creates a simulation error with a stable machine-readable code.
   * @param code Stable error identifier.
   * @param message Safe diagnostic message.
   * @param options Optional underlying error details.
   */
  constructor(code: string, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'SimulationError';
    this.code = code;
  }
}

function assertState(state: State, dimension: Dimension): void {
  if (
    !state ||
    !Array.isArray(state.position) ||
    !Array.isArray(state.velocity) ||
    state.position.length !== dimension ||
    state.velocity.length !== dimension
  ) {
    throw new SimulationError(
      'INVALID_STATE',
      'Solver returned a state with an invalid dimension',
    );
  }

  try {
    assertFiniteVector(state.position, dimension);
    assertFiniteVector(state.velocity, dimension);
  } catch (error) {
    throw new SimulationError(
      'NON_FINITE_STATE',
      error instanceof Error
        ? error.message
        : 'Solver returned a non-finite state',
    );
  }
}

function snapshotState(state: State, dimension: Dimension): State {
  return Object.freeze({
    position: createVector(state.position, dimension),
    velocity: createVector(state.velocity, dimension),
  });
}

function eventValue(
  model: PhysicsModel,
  time: number,
  state: State,
): number | undefined {
  const value = model.eventValue(time, state);
  if (value !== undefined && !Number.isFinite(value)) {
    throw new SimulationError(
      'INVALID_EVENT_VALUE',
      'Physics model returned a non-finite event value',
    );
  }
  return value;
}

/** Runs a single selected solver against a physics model. */
export class SimulationEngine {
  /**
   * Integrates and samples a model until impact or the configured time limit.
   * The returned terminal impact sample preserves the solver's numerical
   * position, including a value slightly below the ground event.
   * @param model Physics model to simulate.
   * @param solver Selected numerical solver.
   * @param inputAlgorithmConfiguration Validated algorithm settings.
   * @returns Immutable samples and termination metadata for the solver.
   * @throws ValidationError when the algorithm configuration is invalid.
   * @throws SimulationError when the simulation exceeds limits or numerical
   * execution produces invalid values.
   */
  run(
    model: PhysicsModel,
    solver: NumericalSolver,
    inputAlgorithmConfiguration: AlgorithmConfiguration,
    options: SimulationRunOptions = {},
  ): SolverResult {
    const configuration = validateAlgorithmConfiguration(
      inputAlgorithmConfiguration,
    );

    if (solver.id !== 'euler' && solver.id !== 'rk4') {
      throw new SimulationError(
        'UNSUPPORTED_SOLVER',
        'The selected solver is not supported',
      );
    }

    if (!configuration.solverIds.includes(solver.id)) {
      throw new SimulationError(
        'SOLVER_NOT_SELECTED',
        'The solver is not included in the selected algorithm configuration',
      );
    }

    if (options.isCancelled?.()) {
      throw new SimulationError('CANCELLED', 'Simulation was cancelled');
    }

    const initialState = model.initialState();
    assertState(initialState, model.dimension);

    const samples: SimulationSample[] = [];
    let time = 0;
    let state = snapshotState(initialState, model.dimension);
    let stepCount = 0;
    let previousEvent = eventValue(model, time, state);
    let launchedFromGround =
      previousEvent !== undefined &&
      previousEvent <= 0 &&
      (state.velocity[0] ?? 0) > 0;

    const appendSample = (sampleTime: number, sampleState: State): void => {
      if (samples.length >= MAX_SAMPLES_PER_SOLVER) {
        throw new SimulationError(
          'MAX_SAMPLES_EXCEEDED',
          `Simulation exceeds ${MAX_SAMPLES_PER_SOLVER} samples per solver`,
        );
      }

      const acceleration = model.acceleration(sampleTime, sampleState);
      if (!Array.isArray(acceleration)) {
        throw new SimulationError(
          'INVALID_ACCELERATION',
          'Physics model returned invalid acceleration',
        );
      }

      try {
        assertFiniteVector(acceleration, model.dimension);
        samples.push(
          createSample(
            sampleTime,
            createVector(sampleState.position, model.dimension),
            createVector(sampleState.velocity, model.dimension),
            createVector(acceleration, model.dimension),
          ),
        );
        options.onProgress?.(
          Object.freeze({
            solverId: solver.id,
            completedTime: sampleTime,
            maximumDuration: configuration.maximumDuration,
            completedSteps: stepCount,
          }),
        );
      } catch (error) {
        throw new SimulationError(
          'NON_FINITE_STATE',
          error instanceof Error
            ? error.message
            : 'Physics model returned invalid numerical values',
        );
      }
    };

    const result = (terminationReason: TerminationReason): SolverResult =>
      Object.freeze({
        solverId: solver.id,
        samples: Object.freeze([...samples]),
        terminationReason,
        finalTime: time,
        stepCount,
      });

    appendSample(time, state);

    if (
      previousEvent !== undefined &&
      previousEvent <= 0 &&
      (state.velocity[0] ?? 0) <= 0
    ) {
      return result('ground-impact');
    }

    let sampleIndex = 1;
    while (time < configuration.maximumDuration) {
      const targetTime = Math.min(
        sampleIndex * configuration.sampleInterval,
        configuration.maximumDuration,
      );

      if (!(targetTime > time)) {
        throw new SimulationError(
          'TIME_NOT_ADVANCING',
          'Simulation time failed to advance to the next sample',
        );
      }

      while (time < targetTime) {
        if (options.isCancelled?.()) {
          throw new SimulationError('CANCELLED', 'Simulation was cancelled');
        }

        if (stepCount >= MAX_STEPS_PER_SOLVER) {
          throw new SimulationError(
            'MAX_STEPS_EXCEEDED',
            `Simulation exceeds ${MAX_STEPS_PER_SOLVER} steps per solver`,
          );
        }

        const remaining = targetTime - time;
        const dt = Math.min(configuration.integrationStep, remaining);
        const reachesTarget = dt >= remaining;
        const nextTime = reachesTarget ? targetTime : time + dt;

        if (!Number.isFinite(nextTime) || !(nextTime > time)) {
          throw new SimulationError(
            'TIME_NOT_ADVANCING',
            'Simulation time failed to advance',
          );
        }

        const derivative = (derivativeTime: number, derivativeState: State) =>
          createDerivative(
            derivativeState.velocity,
            model.acceleration(derivativeTime, derivativeState),
          );

        let nextState: State;
        try {
          nextState = solver.step(time, state, dt, derivative);
        } catch (error) {
          throw new SimulationError(
            'NUMERICAL_FAILURE',
            'Numerical solver failed while advancing the state',
            { cause: error },
          );
        }

        assertState(nextState, model.dimension);
        nextState = snapshotState(nextState, model.dimension);
        const nextEvent = eventValue(model, nextTime, nextState);
        stepCount += 1;

        if (nextEvent !== undefined && nextEvent > 0) {
          launchedFromGround = false;
        }

        const crossedGround =
          previousEvent !== undefined &&
          nextEvent !== undefined &&
          ((previousEvent > 0 && nextEvent <= 0) ||
            (launchedFromGround && nextEvent <= 0));

        time = nextTime;
        state = nextState;
        previousEvent = nextEvent;

        if (crossedGround) {
          appendSample(time, state);
          return result('ground-impact');
        }
      }

      if (samples.at(-1)?.time !== time) {
        appendSample(time, state);
      }

      if (time >= configuration.maximumDuration) {
        return result('maximum-duration');
      }

      sampleIndex += 1;
    }

    return result('maximum-duration');
  }
}
