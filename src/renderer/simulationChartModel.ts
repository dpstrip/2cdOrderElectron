import type { SolverResult } from '../domain/simulation/engine';

export interface ChartSeries {
  readonly name: string;
  readonly x: readonly number[];
  readonly y: readonly number[];
  readonly color: string;
}

export interface SimulationChartSpec {
  readonly title: string;
  readonly xAxisTitle: string;
  readonly yAxisTitle: string;
  readonly series: readonly ChartSeries[];
}

const SOLVER_COLORS: Readonly<Record<string, string>> = Object.freeze({
  euler: '#0072B2',
  rk4: '#D55E00',
});

type ChartValue = 'position' | 'velocity' | 'acceleration';

function solverName(solverId: string): string {
  if (solverId === 'euler') {
    return 'Euler';
  }
  if (solverId === 'rk4') {
    return 'RK4';
  }
  return solverId.toUpperCase();
}

function valueForSample(
  result: SolverResult,
  sampleIndex: number,
  value: ChartValue,
): number {
  const sample = result.samples[sampleIndex];
  if (!sample) {
    return Number.NaN;
  }
  if (value === 'position') {
    return sample.position[0] ?? Number.NaN;
  }
  if (value === 'velocity') {
    return sample.velocity[0] ?? Number.NaN;
  }
  return sample.acceleration[0] ?? Number.NaN;
}

function createSeries(result: SolverResult, value: ChartValue): ChartSeries {
  return Object.freeze({
    name: solverName(result.solverId),
    x: Object.freeze(result.samples.map((sample) => sample.time)),
    y: Object.freeze(
      result.samples.map((_, sampleIndex) =>
        valueForSample(result, sampleIndex, value),
      ),
    ),
    color: SOLVER_COLORS[result.solverId] ?? '#000000',
  });
}

/**
 * Builds presentation-only Plotly specifications from completed solver results.
 */
export function createSimulationChartSpecs(
  results: readonly SolverResult[],
): readonly SimulationChartSpec[] {
  const specs: readonly {
    readonly title: string;
    readonly yAxisTitle: string;
    readonly value: ChartValue;
  }[] = [
    {
      title: 'Position vs time',
      yAxisTitle: 'Position (m)',
      value: 'position',
    },
    {
      title: 'Velocity vs time',
      yAxisTitle: 'Velocity (m/s)',
      value: 'velocity',
    },
    {
      title: 'Acceleration vs time',
      yAxisTitle: 'Acceleration (m/s²)',
      value: 'acceleration',
    },
  ];

  return specs.map((spec) =>
    Object.freeze({
      title: spec.title,
      xAxisTitle: 'Time (s)',
      yAxisTitle: spec.yAxisTitle,
      series: Object.freeze(
        results.map((result) => createSeries(result, spec.value)),
      ),
    }),
  );
}
