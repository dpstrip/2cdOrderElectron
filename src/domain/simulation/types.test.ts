import { describe, expect, it } from 'vitest';
import type { Derivative, SimulationSample, State, Vector } from './types';
import { createVector } from './vector';
import { createDerivative, createSample, createState } from './state';

describe('simulation state contracts', () => {
  it('creates immutable state and derivative objects', () => {
    const position: Vector = createVector([100], 1);
    const velocity: Vector = createVector([0], 1);
    const acceleration: Vector = createVector([-9.81], 1);
    const state: State = createState(position, velocity);
    const derivative: Derivative = createDerivative(velocity, acceleration);

    expect(Object.isFrozen(state)).toBe(true);
    expect(Object.isFrozen(state.position)).toBe(true);
    expect(Object.isFrozen(derivative)).toBe(true);
    expect(state.position).toBe(position);
    expect(derivative.velocity).toBe(acceleration);
  });

  it('creates immutable sample objects with finite vectors', () => {
    const sample: SimulationSample = createSample(
      0,
      createVector([100], 1),
      createVector([0], 1),
      createVector([-9.81], 1),
    );

    expect(Object.isFrozen(sample)).toBe(true);
    expect(Object.isFrozen(sample.position)).toBe(true);
    expect(sample.position).toEqual([100]);
  });

  it('rejects non-finite or mismatched sample values', () => {
    expect(() =>
      createSample(
        Number.NaN,
        createVector([100], 1),
        createVector([0], 1),
        createVector([-9.81], 1),
      ),
    ).toThrow('finite');
  });
});
