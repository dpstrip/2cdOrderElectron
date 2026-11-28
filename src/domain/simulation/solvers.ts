import { createState } from './state';
import type {
  Derivative,
  DerivativeFunction,
  Dimension,
  NumericalSolver,
  State,
  Vector,
} from './types';
import {
  addVectors,
  assertFiniteVector,
  createVector,
  scaleVector,
} from './vector';

function validateStep(
  time: number,
  state: State,
  dt: number,
  derivative: DerivativeFunction,
): Dimension {
  if (!Number.isFinite(time)) {
    throw new RangeError('Simulation time must be finite');
  }

  if (!Number.isFinite(dt) || dt <= 0) {
    throw new RangeError('Integration step must be finite positive');
  }

  if (state.position.length !== state.velocity.length) {
    throw new RangeError('Position and velocity must have the same dimension');
  }

  const dimension = state.position.length as Dimension;
  assertFiniteVector(state.position, dimension);
  assertFiniteVector(state.velocity, dimension);

  const derivativeValue = derivative(time, state);
  assertDerivative(derivativeValue, dimension);

  return dimension;
}

function assertDerivative(derivative: Derivative, dimension: Dimension): void {
  if (
    derivative.position.length !== dimension ||
    derivative.velocity.length !== dimension
  ) {
    throw new RangeError('Derivative vectors must match the state dimension');
  }

  assertFiniteVector(derivative.position, dimension);
  assertFiniteVector(derivative.velocity, dimension);
}

/**
 * Advances an ODE with explicit Euler integration.
 */
export class EulerSolver implements NumericalSolver {
  static readonly shared = new EulerSolver();
  readonly id = 'euler';

  step(
    time: number,
    state: State,
    dt: number,
    derivative: DerivativeFunction,
  ): State {
    validateStep(time, state, dt, derivative);
    const rate = derivative(time, state);
    const position = addVectors(state.position, scaleVector(rate.position, dt));
    const velocity = addVectors(state.velocity, scaleVector(rate.velocity, dt));

    return createState(position, velocity);
  }
}

/**
 * Advances an ODE with classical four-stage Runge-Kutta integration.
 */
export class RK4Solver implements NumericalSolver {
  static readonly shared = new RK4Solver();
  readonly id = 'rk4';

  step(
    time: number,
    state: State,
    dt: number,
    derivative: DerivativeFunction,
  ): State {
    const dimension = validateStep(time, state, dt, derivative);
    const k1 = derivative(time, state);

    const state2 = createState(
      addVectors(state.position, scaleVector(k1.position, dt / 2)),
      addVectors(state.velocity, scaleVector(k1.velocity, dt / 2)),
    );
    const k2 = derivative(time + dt / 2, state2);
    assertDerivative(k2, dimension);

    const state3 = createState(
      addVectors(state.position, scaleVector(k2.position, dt / 2)),
      addVectors(state.velocity, scaleVector(k2.velocity, dt / 2)),
    );
    const k3 = derivative(time + dt / 2, state3);
    assertDerivative(k3, dimension);

    const state4 = createState(
      addVectors(state.position, scaleVector(k3.position, dt)),
      addVectors(state.velocity, scaleVector(k3.velocity, dt)),
    );
    const k4 = derivative(time + dt, state4);
    assertDerivative(k4, dimension);

    const position = weightedCombination(
      [k1.position, k2.position, k3.position, k4.position],
      dt,
      dimension,
    );
    const velocity = weightedCombination(
      [k1.velocity, k2.velocity, k3.velocity, k4.velocity],
      dt,
      dimension,
    );

    return createState(
      addVectors(state.position, position),
      addVectors(state.velocity, velocity),
    );
  }
}

function weightedCombination(
  vectors: readonly [Vector, Vector, Vector, Vector],
  dt: number,
  dimension: Dimension,
): Vector {
  const components = Array.from({ length: dimension }, (_unused, index) => {
    const k1 = vectors[0][index] ?? 0;
    const k2 = vectors[1][index] ?? 0;
    const k3 = vectors[2][index] ?? 0;
    const k4 = vectors[3][index] ?? 0;
    return (dt / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
  });

  return createVector(components, dimension);
}

/** Registered built-in numerical solvers. */
export const solverRegistry: Readonly<Record<string, NumericalSolver>> =
  Object.freeze({
    euler: EulerSolver.shared,
    rk4: RK4Solver.shared,
  });
