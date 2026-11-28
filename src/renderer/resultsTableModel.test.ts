import { describe, expect, it } from 'vitest';
import type { SimulationSample } from '../domain/simulation/types';
import type { SolverResult } from '../domain/simulation/engine';
import {
  RESULTS_PAGE_SIZE,
  formatTableValue,
  getAlignedResultPage,
} from './resultsTableModel';

function sample(time: number, offset: number): SimulationSample {
  return {
    time,
    position: [offset + time],
    velocity: [offset + time + 10],
    acceleration: [-9.81],
  };
}

function result(
  solverId: string,
  samples: readonly SimulationSample[],
): SolverResult {
  return {
    solverId,
    samples,
    terminationReason: 'maximum-duration',
    finalTime: samples.at(-1)?.time ?? 0,
    stepCount: samples.length,
  };
}

describe('results table model', () => {
  it('aligns equal timestamps and preserves distinct terminal samples', () => {
    const euler = result('euler', [sample(0, 0), sample(1, 0)]);
    const rk4 = result('rk4', [sample(0, 100), sample(0.5, 100)]);

    const page = getAlignedResultPage([euler, rk4], 0);

    expect(page.rows.map((row) => row.time)).toEqual([0, 0.5, 1]);
    expect(page.rows[0]?.samplesBySolver.euler?.position[0]).toBe(0);
    expect(page.rows[0]?.samplesBySolver.rk4?.position[0]).toBe(100);
    expect(page.rows[1]?.samplesBySolver.euler).toBeUndefined();
    expect(page.rows[1]?.samplesBySolver.rk4?.time).toBe(0.5);
    expect(page.rows[2]?.samplesBySolver.euler?.time).toBe(1);
    expect(page.rows[2]?.samplesBySolver.rk4).toBeUndefined();
  });

  it('returns empty pages for empty results and preserves a single solver endpoints', () => {
    expect(getAlignedResultPage([], 0)).toMatchObject({
      rows: [],
      totalRows: 0,
      pageCount: 0,
    });

    const page = getAlignedResultPage(
      [result('rk4', [sample(0, 0), sample(2, 0)])],
      0,
    );
    expect(page.rows.map((row) => row.time)).toEqual([0, 2]);
    expect(page.totalRows).toBe(2);
  });

  it('formats values at the selected precision without changing source samples', () => {
    const source = sample(0.123456789, 0);

    expect(formatTableValue(source.position[0], 3)).toBe('0.123');
    expect(formatTableValue(source.position[0], 6)).toBe('0.123457');
    expect(source.position[0]).toBe(0.123456789);
    expect(formatTableValue(undefined, 3)).toBe('');
  });

  it('limits page data while making every row, including the final one, navigable', () => {
    const samples = Array.from({ length: 60 }, (_, index) =>
      sample(index, 100),
    );
    const results = [result('euler', samples)];
    const firstPage = getAlignedResultPage(results, 0);
    const lastPage = getAlignedResultPage(results, 2);

    expect(firstPage.rows).toHaveLength(RESULTS_PAGE_SIZE);
    expect(firstPage.rows[0]?.time).toBe(0);
    expect(firstPage.rows.at(-1)?.time).toBe(24);
    expect(firstPage.pageCount).toBe(3);
    expect(lastPage.pageIndex).toBe(2);
    expect(lastPage.rows.map((row) => row.time)).toEqual([
      50, 51, 52, 53, 54, 55, 56, 57, 58, 59,
    ]);
  });
});
