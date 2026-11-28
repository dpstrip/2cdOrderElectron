import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SIMULATION_FORM_VALUES,
  validateSimulationForm,
} from './simulationForm';

describe('simulation input form validation', () => {
  it('accepts the approved defaults', () => {
    expect(
      validateSimulationForm(DEFAULT_SIMULATION_FORM_VALUES),
    ).toMatchObject({
      ok: true,
      request: {
        freeFallConfiguration: {
          initialHeight: 100,
          initialSpeed: 0,
          initialDirection: 'down',
          gravityMagnitude: 9.81,
          groundPosition: 0,
        },
        algorithmConfiguration: {
          solverIds: ['rk4'],
          integrationStep: 0.01,
          maximumDuration: 10,
          sampleInterval: 0.1,
        },
      },
    });
  });

  it('uses the same immutable input snapshot for both selected solvers', () => {
    const validation = validateSimulationForm({
      ...DEFAULT_SIMULATION_FORM_VALUES,
      initialHeight: '25',
      initialSpeed: '4.5',
      initialDirection: 'up',
      solverIds: ['euler', 'rk4'],
    });

    expect(validation.ok).toBe(true);
    if (validation.ok) {
      expect(validation.request.algorithmConfiguration.solverIds).toEqual([
        'euler',
        'rk4',
      ]);
      expect(validation.request.freeFallConfiguration).toMatchObject({
        initialHeight: 25,
        initialSpeed: 4.5,
        initialDirection: 'up',
      });
    }
  });

  it('reports empty, non-finite, out-of-range and inconsistent inputs', () => {
    const missing = validateSimulationForm({
      ...DEFAULT_SIMULATION_FORM_VALUES,
      initialHeight: '',
    });
    expect(missing).toMatchObject({
      ok: false,
      fieldErrors: { initialHeight: expect.any(String) },
    });

    const nonFinite = validateSimulationForm({
      ...DEFAULT_SIMULATION_FORM_VALUES,
      initialSpeed: 'Infinity',
    });
    expect(nonFinite).toMatchObject({
      ok: false,
      fieldErrors: { initialSpeed: expect.any(String) },
    });

    const outOfRange = validateSimulationForm({
      ...DEFAULT_SIMULATION_FORM_VALUES,
      gravityMagnitude: '101',
    });
    expect(outOfRange).toMatchObject({
      ok: false,
      fieldErrors: { gravityMagnitude: expect.any(String) },
    });

    const inconsistent = validateSimulationForm({
      ...DEFAULT_SIMULATION_FORM_VALUES,
      integrationStep: '0.1',
      sampleInterval: '0.01',
    });
    expect(inconsistent).toMatchObject({
      ok: false,
      fieldErrors: { sampleInterval: expect.any(String) },
    });

    const noSolver = validateSimulationForm({
      ...DEFAULT_SIMULATION_FORM_VALUES,
      solverIds: [],
    });
    expect(noSolver).toMatchObject({
      ok: false,
      fieldErrors: { solverIds: expect.any(String) },
    });
  });
});
