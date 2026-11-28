import { describe, expect, it } from 'vitest';
import { DEFAULT_FREE_FALL_CONFIGURATION, FreeFallModel } from './freeFall';
import { EulerSolver } from './solvers';
import { SimulationEngine } from './engine';
import type { AlgorithmConfiguration } from './freeFall';
import type { NumericalSolver } from './types';

const engine = new SimulationEngine();

function model(
  overrides: Partial<typeof DEFAULT_FREE_FALL_CONFIGURATION> = {},
): FreeFallModel {
  return new FreeFallModel({
    ...DEFAULT_FREE_FALL_CONFIGURATION,
    gravityMagnitude: 1,
    ...overrides,
  });
}

function config(
  overrides: Partial<AlgorithmConfiguration> = {},
): AlgorithmConfiguration {
  return {
    solverIds: ['euler'],
    integrationStep: 0.3,
    maximumDuration: 1,
    sampleInterval: 0.5,
    ...overrides,
  };
}

describe('SimulationEngine', () => {
  it('samples indexed targets and an exact off-grid duration', () => {
    const result = engine.run(
      model({ initialHeight: 1000 }),
      EulerSolver.shared,
      config({ maximumDuration: 0.9 }),
    );

    expect(result.samples.map((sample) => sample.time)).toEqual([0, 0.5, 0.9]);
    expect(result.terminationReason).toBe('maximum-duration');
    expect(result.finalTime).toBe(0.9);
    expect(result.stepCount).toBe(4);
    expect(
      result.samples.every((sample) => sample.acceleration[0] === -1),
    ).toBe(true);
  });

  it('retains the numerical crossing point and stops without post-impact samples', () => {
    const result = engine.run(
      model({ initialHeight: 0.25, initialSpeed: 2, initialDirection: 'down' }),
      EulerSolver.shared,
      config({
        integrationStep: 0.3,
        maximumDuration: 2,
        sampleInterval: 0.5,
      }),
    );

    expect(result.terminationReason).toBe('ground-impact');
    expect(result.samples.map((sample) => sample.time)).toEqual([0, 0.3]);
    expect(result.samples.at(-1)?.position[0]).toBeLessThan(0);
    expect(result.finalTime).toBe(0.3);
  });

  it.each([
    ['rest', 0],
    ['downward motion', 5],
  ])('terminates immediately at ground for %s', (_label, initialSpeed) => {
    const result = engine.run(
      model({
        initialHeight: 0,
        initialSpeed,
        initialDirection: 'down',
      }),
      EulerSolver.shared,
      config(),
    );

    expect(result.terminationReason).toBe('ground-impact');
    expect(result.samples).toHaveLength(1);
    expect(result.finalTime).toBe(0);
    expect(result.stepCount).toBe(0);
  });

  it('allows upward launch from ground until it returns and crosses ground', () => {
    const result = engine.run(
      model({
        initialHeight: 0,
        initialSpeed: 1,
        initialDirection: 'up',
      }),
      EulerSolver.shared,
      config({
        integrationStep: 0.25,
        maximumDuration: 3,
        sampleInterval: 0.5,
      }),
    );

    expect(result.terminationReason).toBe('ground-impact');
    expect(result.finalTime).toBeGreaterThan(0);
    expect(result.samples[0]?.position).toEqual([0]);
    expect(result.samples.at(-1)?.position[0]).toBeLessThanOrEqual(0);
  });

  it('produces deterministic immutable results', () => {
    const simulationModel = model({ initialHeight: 1000 });
    const algorithm = config();
    const first = engine.run(simulationModel, EulerSolver.shared, algorithm);
    const second = engine.run(simulationModel, EulerSolver.shared, algorithm);

    expect(first).toEqual(second);
    expect(Object.isFrozen(first)).toBe(true);
    expect(Object.isFrozen(first.samples)).toBe(true);
    expect(Object.isFrozen(first.samples[0])).toBe(true);
  });

  it('reports progress at each sample boundary', () => {
    const progress: number[] = [];

    engine.run(model({ initialHeight: 1000 }), EulerSolver.shared, config(), {
      onProgress: (update) => progress.push(update.completedTime),
    });

    expect(progress).toEqual([0, 0.5, 1]);
  });

  it('aborts cooperatively when cancellation is requested', () => {
    expect(() =>
      engine.run(model({ initialHeight: 1000 }), EulerSolver.shared, config(), {
        isCancelled: () => true,
      }),
    ).toThrowError(
      expect.objectContaining({
        code: 'CANCELLED',
      }),
    );
  });

  it('rejects a solver not included in the selected configuration', () => {
    expect(() =>
      engine.run(model(), EulerSolver.shared, config({ solverIds: ['rk4'] })),
    ).toThrowError(
      expect.objectContaining({
        code: 'SOLVER_NOT_SELECTED',
      }),
    );
  });

  it('rejects non-finite intermediate solver state with a structured error', () => {
    const invalidSolver: NumericalSolver = {
      id: 'euler',
      step: () =>
        Object.freeze({
          position: Object.freeze([Number.NaN]),
          velocity: Object.freeze([0]),
        }),
    };

    expect(() =>
      engine.run(model({ initialHeight: 1000 }), invalidSolver, config()),
    ).toThrowError(
      expect.objectContaining({
        code: 'NON_FINITE_STATE',
      }),
    );
  });

  it('converts solver exceptions to a structured numerical failure', () => {
    const failingSolver: NumericalSolver = {
      id: 'euler',
      step: () => {
        throw new Error('internal detail');
      },
    };

    expect(() =>
      engine.run(model({ initialHeight: 1000 }), failingSolver, config()),
    ).toThrowError(
      expect.objectContaining({
        code: 'NUMERICAL_FAILURE',
        message: 'Numerical solver failed while advancing the state',
      }),
    );
  });

  it('rejects a result set that exceeds the sample limit', () => {
    expect(() =>
      engine.run(
        model({ initialHeight: 1000 }),
        EulerSolver.shared,
        config({
          integrationStep: 0.000001,
          maximumDuration: 0.1,
          sampleInterval: 0.000001,
        }),
      ),
    ).toThrowError(
      expect.objectContaining({
        code: 'MAX_SAMPLES_EXCEEDED',
      }),
    );
  });

  it('rejects computation that exceeds the step limit', () => {
    expect(() =>
      engine.run(
        model({ initialHeight: 1000 }),
        EulerSolver.shared,
        config({
          integrationStep: 0.000001,
          maximumDuration: 1.000001,
          sampleInterval: 1.000001,
        }),
      ),
    ).toThrowError(
      expect.objectContaining({
        code: 'MAX_STEPS_EXCEEDED',
      }),
    );
  }, 20_000);
});
