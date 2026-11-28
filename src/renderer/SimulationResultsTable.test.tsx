import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { SimulationSample } from '../domain/simulation/types';
import type { SolverResult } from '../domain/simulation/engine';
import { SimulationResultsTable } from './SimulationResultsTable';

function samples(offset: number): readonly SimulationSample[] {
  return Array.from({ length: 30 }, (_, time) => ({
    time,
    position: [offset + time + 0.123456],
    velocity: [offset + time + 10.123456],
    acceleration: [-9.81],
  }));
}

function result(solverId: string, offset: number): SolverResult {
  const resultSamples = samples(offset);
  return {
    solverId,
    samples: resultSamples,
    terminationReason: 'maximum-duration',
    finalTime: resultSamples.at(-1)?.time ?? 0,
    stepCount: resultSamples.length,
  };
}

describe('SimulationResultsTable', () => {
  it('shows an explicit empty state', () => {
    const markup = renderToStaticMarkup(
      <SimulationResultsTable results={[]} />,
    );

    expect(markup).toContain('No completed results yet.');
  });

  it('renders labeled solver columns, selected precision, and only the current page', () => {
    const markup = renderToStaticMarkup(
      <SimulationResultsTable
        results={[result('euler', 0), result('rk4', 100)]}
      />,
    );

    expect(markup).toContain('Time (s)');
    expect(markup).toContain('EULER position (m)');
    expect(markup).toContain('RK4 acceleration (m/s²)');
    expect(markup).toContain('Display decimal places');
    expect(markup).toContain('Rows 1-25 of 30');
    expect(markup).toContain('0.123');
    expect(markup).not.toContain('<td>29.000</td>');
    expect(markup.match(/<tr/g) ?? []).toHaveLength(26);
  });
});
