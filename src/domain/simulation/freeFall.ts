import { createState } from './state';
import type { PhysicsModel, State, Vector } from './types';
import { assertFiniteVector, createVector } from './vector';

export type InitialDirection = 'up' | 'down';

export interface FreeFallConfiguration {
  readonly initialHeight: number;
  readonly initialSpeed: number;
  readonly initialDirection: InitialDirection;
  readonly gravityMagnitude: number;
  readonly groundPosition: number;
}

export interface AlgorithmConfiguration {
  readonly solverIds: readonly ('euler' | 'rk4')[];
  readonly integrationStep: number;
  readonly maximumDuration: number;
  readonly sampleInterval: number;
}

/** A stable, user-safe domain validation failure. */
export class ValidationError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ValidationError';
    this.code = code;
  }
}

export const DEFAULT_FREE_FALL_CONFIGURATION: FreeFallConfiguration =
  Object.freeze({
    initialHeight: 100,
    initialSpeed: 0,
    initialDirection: 'down',
    gravityMagnitude: 9.81,
    groundPosition: 0,
  });

export const DEFAULT_ALGORITHM_CONFIGURATION: AlgorithmConfiguration =
  Object.freeze({
    solverIds: Object.freeze(['rk4'] as const),
    integrationStep: 0.01,
    maximumDuration: 10,
    sampleInterval: 0.1,
  });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function finiteNumber(value: unknown, code: string, message: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ValidationError(code, message);
  }
  return value;
}

/**
 * Validates and freezes a free-fall scenario configuration.
 * @param input Object containing the scenario inputs.
 * @returns A validated immutable configuration.
 */
export function validateFreeFallConfiguration(
  input: unknown,
): FreeFallConfiguration {
  if (!isRecord(input)) {
    throw new ValidationError(
      'INVALID_FREE_FALL_CONFIGURATION',
      'Free-fall configuration is required',
    );
  }

  const initialHeight = finiteNumber(
    input.initialHeight,
    'INVALID_INITIAL_HEIGHT',
    'Initial height must be a finite number',
  );
  if (initialHeight < 0 || initialHeight > 10000) {
    throw new ValidationError(
      'INVALID_INITIAL_HEIGHT',
      'Initial height must be between 0 and 10000 m',
    );
  }

  const initialSpeed = finiteNumber(
    input.initialSpeed,
    'INVALID_INITIAL_SPEED',
    'Initial speed must be a finite number',
  );
  if (initialSpeed < 0 || initialSpeed > 1000) {
    throw new ValidationError(
      'INVALID_INITIAL_SPEED',
      'Initial speed must be between 0 and 1000 m/s',
    );
  }

  if (input.initialDirection !== 'up' && input.initialDirection !== 'down') {
    throw new ValidationError(
      'INVALID_INITIAL_DIRECTION',
      'Initial direction must be up or down',
    );
  }

  const gravityMagnitude = finiteNumber(
    input.gravityMagnitude,
    'INVALID_GRAVITY',
    'Gravity magnitude must be a finite number',
  );
  if (gravityMagnitude < 0.01 || gravityMagnitude > 100) {
    throw new ValidationError(
      'INVALID_GRAVITY',
      'Gravity magnitude must be between 0.01 and 100 m/s²',
    );
  }

  const groundPosition = finiteNumber(
    input.groundPosition,
    'INVALID_GROUND_POSITION',
    'Ground position must be a finite number',
  );

  return Object.freeze({
    initialHeight,
    initialSpeed,
    initialDirection: input.initialDirection,
    gravityMagnitude,
    groundPosition,
  });
}

/**
 * Validates and freezes a numerical algorithm configuration.
 * @param input Object containing solver and time-step inputs.
 * @returns A validated immutable configuration.
 */
export function validateAlgorithmConfiguration(
  input: unknown,
): AlgorithmConfiguration {
  if (!isRecord(input)) {
    throw new ValidationError(
      'INVALID_ALGORITHM_CONFIGURATION',
      'Algorithm configuration is required',
    );
  }

  if (
    !Array.isArray(input.solverIds) ||
    input.solverIds.length === 0 ||
    input.solverIds.some(
      (solverId) => solverId !== 'euler' && solverId !== 'rk4',
    )
  ) {
    throw new ValidationError(
      'INVALID_SOLVER_SELECTION',
      'At least one supported solver must be selected',
    );
  }

  const solverIds = input.solverIds as ('euler' | 'rk4')[];
  if (new Set(solverIds).size !== solverIds.length) {
    throw new ValidationError(
      'INVALID_SOLVER_SELECTION',
      'Each numerical solver may be selected only once',
    );
  }

  const integrationStep = finiteNumber(
    input.integrationStep,
    'INVALID_INTEGRATION_STEP',
    'Integration step must be a finite number',
  );
  if (integrationStep < 0.000001 || integrationStep > 1) {
    throw new ValidationError(
      'INVALID_INTEGRATION_STEP',
      'Integration step must be between 0.000001 and 1 s',
    );
  }

  const maximumDuration = finiteNumber(
    input.maximumDuration,
    'INVALID_MAXIMUM_DURATION',
    'Maximum duration must be a finite number',
  );
  if (maximumDuration < 0.000001 || maximumDuration > 3600) {
    throw new ValidationError(
      'INVALID_MAXIMUM_DURATION',
      'Maximum duration must be between 0.000001 and 3600 s',
    );
  }

  const sampleInterval = finiteNumber(
    input.sampleInterval,
    'INVALID_SAMPLE_INTERVAL',
    'Sampling interval must be a finite number',
  );
  if (sampleInterval < integrationStep) {
    throw new ValidationError(
      'INVALID_SAMPLE_INTERVAL',
      'Sampling interval must be greater than or equal to integration step',
    );
  }

  return Object.freeze({
    solverIds: Object.freeze([...solverIds]),
    integrationStep,
    maximumDuration,
    sampleInterval,
  });
}

/** Constant-acceleration one-dimensional free-fall physics model. */
export class FreeFallModel implements PhysicsModel {
  readonly id = 'free-fall';
  readonly dimension = 1 as const;
  readonly configuration: FreeFallConfiguration;

  constructor(configuration: unknown) {
    this.configuration = validateFreeFallConfiguration(configuration);
  }

  initialState(): State {
    const position =
      this.configuration.groundPosition + this.configuration.initialHeight;
    const speed = this.configuration.initialSpeed;
    const velocity =
      speed === 0
        ? 0
        : this.configuration.initialDirection === 'up'
          ? speed
          : -speed;

    return createState(
      createVector([position], 1),
      createVector([velocity], 1),
    );
  }

  acceleration(_time: number, state: State): Vector {
    assertFiniteVector(state.position, 1);
    assertFiniteVector(state.velocity, 1);
    return createVector([-this.configuration.gravityMagnitude], 1);
  }

  eventValue(_time: number, state: State): number | undefined {
    assertFiniteVector(state.position, 1);
    assertFiniteVector(state.velocity, 1);
    return state.position[0]! - this.configuration.groundPosition;
  }
}
