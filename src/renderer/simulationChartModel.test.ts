import { describe, expect, it } from 'vitest';
import type { SolverResult } from '../domain/simulation/engine';
import type { SimulationSample } from '../domain/simulation/types';
import { createSimulationChartSpecs } from './simulationChartModel';

function result(solverId: string, positionOffset: number): SolverResult {
  const samples: readonly SimulationSample[] = [
    {
      time: 0,
      position: [positionOffset],
      velocity: [0],
      acceleration: [-9.81],
    },
    {
      time: 1,
      position: [positionOffset - 4.905],
      velocity: [-9.81],
      acceleration: [-9.81],
    },
  ];

  return {
    solverId,
    samples,
    terminationReason: 'maximum-duration',
    finalTime: 1,
    stepCount: 1,
  };
}

describe('simulation chart model', () => {
  it('creates three SI-labeled charts with distinct Euler and RK4 series', () => {
    const specs = createSimulationChartSpecs([
      result('euler', 100),
      result('rk4', 100),
    ]);

    expect(specs.map((spec) => spec.title)).toEqual([
      'Position vs time',
      'Velocity vs time',
      'Acceleration vs time',
    ]);
    expect(specs[0]?.xAxisTitle).toBe('Time (s)');
    expect(specs[0]?.yAxisTitle).toBe('Position (m)');
    expect(specs[1]?.yAxisTitle).toBe('Velocity (m/s)');
    expect(specs[2]?.yAxisTitle).toBe('Acceleration (m/s²)');
    expect(specs[0]?.series.map((series) => series.name)).toEqual([
      'Euler',
      'RK4',
    ]);
    expect(specs[0]?.series[0]?.x).toEqual([0, 1]);
    expect(specs[0]?.series[0]?.y).toEqual([100, 95.095]);
  });

  it('returns empty specs for no completed results', () => {
    expect(createSimulationChartSpecs([])).toHaveLength(3);
    for (const spec of createSimulationChartSpecs([])) {
      expect(spec.series).toEqual([]);
    }
  });

  it('uses stable color-blind-safe colors and never adds analytical curves', () => {
    const specs = createSimulationChartSpecs([
      result('euler', 100),
      result('rk4', 100),
    ]);

    for (const spec of specs) {
      expect(spec.series[0]?.color).toBe('#0072B2');
      expect(spec.series[1]?.color).toBe('#D55E00');
      expect(spec.series).toHaveLength(2);
    }
  });
});
