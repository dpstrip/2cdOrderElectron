import { createState } from './state';
import type { PhysicsModel, State, Vector } from './types';
import { assertFiniteVector, createVector } from './vector';
import { ValidationError } from './configuration';

export {
  DEFAULT_ALGORITHM_CONFIGURATION,
  validateAlgorithmConfiguration,
  ValidationError,
} from './configuration';
export type { AlgorithmConfiguration } from './configuration';

export type InitialDirection = 'up' | 'down';

export interface FreeFallConfiguration {
  readonly initialHeight: number;
  readonly initialSpeed: number;
  readonly initialDirection: InitialDirection;
  readonly gravityMagnitude: number;
  readonly groundPosition: number;
}

export const DEFAULT_FREE_FALL_CONFIGURATION: FreeFallConfiguration =
  Object.freeze({
    initialHeight: 100,
    initialSpeed: 0,
    initialDirection: 'down',
    gravityMagnitude: 9.81,
    groundPosition: 0,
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
