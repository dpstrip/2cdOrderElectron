import { describe, expect, it } from 'vitest';
import type { DerivativeFunction, State } from './types';
import { createState } from './state';
import { createVector } from './vector';
import { EulerSolver, RK4Solver, solverRegistry } from './solvers';

const exponentialDerivative: DerivativeFunction = (_time, state) => ({
  position: state.position,
  velocity: state.position,
});

function scalarState(value: number): State {
  return createState(createVector([value], 1), createVector([0], 1));
}

function integrate(
  solver: EulerSolver | RK4Solver,
  state: State,
  steps: number,
  derivative: DerivativeFunction,
): State {
  let current = state;
  const dt = 1 / steps;

  for (let step = 0; step < steps; step += 1) {
    current = solver.step(step * dt, current, dt, derivative);
  }

  return current;
}

describe('numerical solvers', () => {
  it('registers Euler and classical RK4 solvers', () => {
    expect(solverRegistry['euler']).toBeInstanceOf(EulerSolver);
    expect(solverRegistry['rk4']).toBeInstanceOf(RK4Solver);
  });

  it('Euler advances a known scalar linear ODE', () => {
    const result = EulerSolver.shared.step(
      0,
      scalarState(1),
      0.1,
      exponentialDerivative,
    );

    expect(result.position).toEqual([1.1]);
  });

  it('RK4 advances a known scalar linear ODE', () => {
    const result = RK4Solver.shared.step(
      0,
      scalarState(1),
      0.1,
      exponentialDerivative,
    );

    expect(result.position[0]).toBeCloseTo(1.105170833333, 12);
  });

  it('Euler shows first-order step-refinement convergence', () => {
    const errors = [100, 200, 400].map((steps) =>
      Math.abs(
        integrate(
          EulerSolver.shared,
          scalarState(1),
          steps,
          exponentialDerivative,
        ).position[0]! - Math.E,
      ),
    );

    expect(errors[1]! / errors[0]! - 0.5).toBeLessThan(0.1);
    expect(errors[2]! / errors[1]! - 0.5).toBeLessThan(0.1);
  });

  it('RK4 shows fourth-order step-refinement convergence', () => {
    const errors = [10, 20, 40].map((steps) =>
      Math.abs(
        integrate(
          RK4Solver.shared,
          scalarState(1),
          steps,
          exponentialDerivative,
        ).position[0]! - Math.E,
      ),
    );

    expect(errors[1]! / errors[0]! - 1 / 16).toBeLessThan(0.02);
    expect(errors[2]! / errors[1]! - 1 / 16).toBeLessThan(0.02);
  });

  it('does not mutate the input state', () => {
    const state = scalarState(1);
    EulerSolver.shared.step(0, state, 0.1, exponentialDerivative);

    expect(state.position).toEqual([1]);
  });

  it('rejects non-positive, non-finite and non-advancing time steps', () => {
    const state = scalarState(1);

    expect(() =>
      EulerSolver.shared.step(0, state, 0, exponentialDerivative),
    ).toThrow('finite positive');
    expect(() =>
      RK4Solver.shared.step(0, state, Number.NaN, exponentialDerivative),
    ).toThrow('finite positive');
    expect(() =>
      RK4Solver.shared.step(Number.NaN, state, 0.1, exponentialDerivative),
    ).toThrow('finite');
  });

  it('rejects non-finite state and derivative values', () => {
    const state: State = Object.freeze({
      position: Object.freeze([Number.NaN]),
      velocity: Object.freeze([0]),
    });

    expect(() =>
      EulerSolver.shared.step(0, state, 0.1, exponentialDerivative),
    ).toThrow('finite');

    const invalidDerivative: DerivativeFunction = () => ({
      position: createVector([Number.POSITIVE_INFINITY], 1),
      velocity: createVector([0], 1),
    });

    expect(() =>
      RK4Solver.shared.step(0, scalarState(1), 0.1, invalidDerivative),
    ).toThrow('finite');
  });
});
