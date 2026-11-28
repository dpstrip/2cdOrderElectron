import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ALGORITHM_CONFIGURATION,
  DEFAULT_FREE_FALL_CONFIGURATION,
  FreeFallModel,
  ValidationError,
  validateAlgorithmConfiguration,
  validateFreeFallConfiguration,
} from './freeFall';

describe('free-fall configuration', () => {
  it('provides the approved default configuration', () => {
    expect(DEFAULT_FREE_FALL_CONFIGURATION.initialHeight).toBe(100);
    expect(DEFAULT_FREE_FALL_CONFIGURATION.initialSpeed).toBe(0);
    expect(DEFAULT_FREE_FALL_CONFIGURATION.initialDirection).toBe('down');
    expect(DEFAULT_FREE_FALL_CONFIGURATION.gravityMagnitude).toBe(9.81);
    expect(DEFAULT_FREE_FALL_CONFIGURATION.groundPosition).toBe(0);

    expect(DEFAULT_ALGORITHM_CONFIGURATION.solverIds).toEqual(['rk4']);
    expect(DEFAULT_ALGORITHM_CONFIGURATION.integrationStep).toBe(0.01);
    expect(DEFAULT_ALGORITHM_CONFIGURATION.maximumDuration).toBe(10);
    expect(DEFAULT_ALGORITHM_CONFIGURATION.sampleInterval).toBe(0.1);
  });

  it('accepts boundary values', () => {
    expect(() =>
      validateFreeFallConfiguration({
        initialHeight: 10000,
        initialSpeed: 1000,
        initialDirection: 'up',
        gravityMagnitude: 100,
        groundPosition: -1000,
      }),
    ).not.toThrow();

    expect(() =>
      validateAlgorithmConfiguration({
        solverIds: ['euler', 'rk4'],
        integrationStep: 0.000001,
        maximumDuration: 3600,
        sampleInterval: 0.000001,
      }),
    ).not.toThrow();
  });

  it('rejects invalid free-fall values with stable codes', () => {
    expect(() =>
      validateFreeFallConfiguration({
        initialHeight: -1,
        initialSpeed: 0,
        initialDirection: 'down',
        gravityMagnitude: 9.81,
        groundPosition: 0,
      }),
    ).toThrowError(
      expect.objectContaining({
        code: 'INVALID_INITIAL_HEIGHT',
      }),
    );

    expect(() =>
      validateFreeFallConfiguration({
        initialHeight: 100,
        initialSpeed: 1001,
        initialDirection: 'down',
        gravityMagnitude: 9.81,
        groundPosition: 0,
      }),
    ).toThrowError(
      expect.objectContaining({
        code: 'INVALID_INITIAL_SPEED',
      }),
    );
  });

  it('rejects invalid algorithm values with stable codes', () => {
    expect(() =>
      validateAlgorithmConfiguration({
        solverIds: [],
        integrationStep: 0.01,
        maximumDuration: 10,
        sampleInterval: 0.1,
      }),
    ).toThrowError(
      expect.objectContaining({
        code: 'INVALID_SOLVER_SELECTION',
      }),
    );

    expect(() =>
      validateAlgorithmConfiguration({
        solverIds: ['rk4'],
        integrationStep: 0.1,
        maximumDuration: 10,
        sampleInterval: 0.01,
      }),
    ).toThrowError(
      expect.objectContaining({
        code: 'INVALID_SAMPLE_INTERVAL',
      }),
    );
  });
});

describe('FreeFallModel', () => {
  it('starts from ground plus height and downward rest', () => {
    const model = new FreeFallModel({
      initialHeight: 100,
      initialSpeed: 0,
      initialDirection: 'down',
      gravityMagnitude: 9.81,
      groundPosition: 5,
    });

    expect(model.initialState().position).toEqual([105]);
    expect(model.initialState().velocity).toEqual([0]);
  });

  it('uses negative velocity for downward and positive velocity for upward', () => {
    const downward = new FreeFallModel({
      initialHeight: 100,
      initialSpeed: 20,
      initialDirection: 'down',
      gravityMagnitude: 9.81,
      groundPosition: 0,
    });
    const upward = new FreeFallModel({
      initialHeight: 100,
      initialSpeed: 20,
      initialDirection: 'up',
      gravityMagnitude: 9.81,
      groundPosition: 0,
    });

    expect(downward.initialState().velocity).toEqual([-20]);
    expect(upward.initialState().velocity).toEqual([20]);
  });

  it('treats zero speed as rest regardless of direction', () => {
    const model = new FreeFallModel({
      initialHeight: 100,
      initialSpeed: 0,
      initialDirection: 'up',
      gravityMagnitude: 9.81,
      groundPosition: 0,
    });

    expect(model.initialState().velocity).toEqual([0]);
  });

  it('provides constant negative acceleration and a ground event', () => {
    const model = new FreeFallModel({
      initialHeight: 100,
      initialSpeed: 0,
      initialDirection: 'down',
      gravityMagnitude: 9.81,
      groundPosition: 10,
    });
    const state = model.initialState();

    expect(model.acceleration(0, state)).toEqual([-9.81]);
    expect(model.eventValue(0, state)).toBe(100);
    expect(model.eventValue(0, model.initialState())).toBe(100);
  });

  it('allows upward launch from ground', () => {
    const model = new FreeFallModel({
      initialHeight: 0,
      initialSpeed: 20,
      initialDirection: 'up',
      gravityMagnitude: 9.81,
      groundPosition: 0,
    });
    const state = model.initialState();

    expect(state.position).toEqual([0]);
    expect(state.velocity).toEqual([20]);
    expect(model.eventValue(0, state)).toBe(0);
  });

  it('throws ValidationError for non-finite and unknown values', () => {
    expect(() =>
      validateFreeFallConfiguration({
        initialHeight: Number.NaN,
        initialSpeed: 0,
        initialDirection: 'down',
        gravityMagnitude: 9.81,
        groundPosition: 0,
      }),
    ).toThrow(ValidationError);
  });
});
