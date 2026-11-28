import type { Derivative, SimulationSample, State, Vector } from './types';
import { assertFiniteVector, assertVectorDimension } from './vector';

/**
 * Creates a frozen state after validating position and velocity dimensions.
 * @param position Position vector.
 * @param velocity Velocity vector.
 * @returns An immutable simulation state.
 */
export function createState(position: Vector, velocity: Vector): State {
  if (position.length !== velocity.length) {
    throw new RangeError('Position and velocity must have the same dimension');
  }

  const dimension = position.length as 1 | 2 | 3;
  assertFiniteVector(position, dimension);
  assertFiniteVector(velocity, dimension);

  return Object.freeze({ position, velocity });
}

/**
 * Creates a frozen derivative after validating both vector components.
 * @param positionDerivative Position derivative, normally velocity.
 * @param velocityDerivative Velocity derivative, normally acceleration.
 * @returns An immutable derivative.
 */
export function createDerivative(
  positionDerivative: Vector,
  velocityDerivative: Vector,
): Derivative {
  if (positionDerivative.length !== velocityDerivative.length) {
    throw new RangeError('Derivative vectors must have the same dimension');
  }

  const dimension = positionDerivative.length as 1 | 2 | 3;
  assertFiniteVector(positionDerivative, dimension);
  assertFiniteVector(velocityDerivative, dimension);

  return Object.freeze({
    position: positionDerivative,
    velocity: velocityDerivative,
  });
}

/**
 * Creates a frozen sample after validating the time and all state vectors.
 * @param time Finite simulation time.
 * @param position Position vector.
 * @param velocity Velocity vector.
 * @param acceleration Acceleration vector.
 * @returns An immutable numerical sample.
 */
export function createSample(
  time: number,
  position: Vector,
  velocity: Vector,
  acceleration: Vector,
): SimulationSample {
  if (!Number.isFinite(time)) {
    throw new TypeError('Sample time must be finite');
  }

  if (
    position.length !== velocity.length ||
    position.length !== acceleration.length
  ) {
    throw new RangeError('Sample vectors must have the same dimension');
  }

  const dimension = position.length as 1 | 2 | 3;
  assertVectorDimension(position, dimension);
  assertFiniteVector(position, dimension);
  assertFiniteVector(velocity, dimension);
  assertFiniteVector(acceleration, dimension);

  return Object.freeze({
    time,
    position,
    velocity,
    acceleration,
  });
}
