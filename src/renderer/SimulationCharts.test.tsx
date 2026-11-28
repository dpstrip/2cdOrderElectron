import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { SolverResult } from '../domain/simulation/engine';
import type { SimulationSample } from '../domain/simulation/types';
import { SimulationCharts } from './SimulationCharts';

function result(): SolverResult {
  const samples: readonly SimulationSample[] = [
    {
      time: 0,
      position: [100],
      velocity: [0],
      acceleration: [-9.81],
    },
  ];
  return {
    solverId: 'rk4',
    samples,
    terminationReason: 'maximum-duration',
    finalTime: 0,
    stepCount: 0,
  };
}

describe('SimulationCharts', () => {
  it('renders all three chart regions and SI labels with completed results', () => {
    const markup = renderToStaticMarkup(
      <SimulationCharts results={[result()]} />,
    );

    expect(markup).toContain('Position vs time');
    expect(markup).toContain('Velocity vs time');
    expect(markup).toContain('Acceleration vs time');
    expect(markup).toContain('Time (s)');
    expect(markup).toContain('Position (m)');
    expect(markup).toContain('Velocity (m/s)');
    expect(markup).toContain('Acceleration (m/s²)');
  });

  it('renders an explicit empty state', () => {
    const markup = renderToStaticMarkup(<SimulationCharts results={[]} />);

    expect(markup).toContain('No completed results to chart.');
  });
});
