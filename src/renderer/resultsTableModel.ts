import type { SolverResult } from '../domain/simulation/engine';
import type { SimulationSample } from '../domain/simulation/types';

export const RESULTS_PAGE_SIZE = 25;

export interface AlignedTableRow {
  readonly time: number;
  readonly samplesBySolver: Readonly<Partial<Record<string, SimulationSample>>>;
}

export interface AlignedResultPage {
  readonly rows: readonly AlignedTableRow[];
  readonly totalRows: number;
  readonly pageCount: number;
  readonly pageIndex: number;
}

/** Returns a page of solver samples aligned by exact numerical timestamp. */
export function getAlignedResultPage(
  results: readonly SolverResult[],
  requestedPageIndex: number,
): AlignedResultPage {
  if (results.length === 0) {
    return {
      rows: [],
      totalRows: 0,
      pageCount: 0,
      pageIndex: 0,
    };
  }

  const sampleBySolverAndTime = new Map<
    string,
    Map<number, SimulationSample>
  >();
  const times = new Set<number>();

  for (const result of results) {
    const samplesByTime = new Map<number, SimulationSample>();
    for (const sample of result.samples) {
      times.add(sample.time);
      samplesByTime.set(sample.time, sample);
    }
    sampleBySolverAndTime.set(result.solverId, samplesByTime);
  }

  const orderedTimes = [...times].sort((left, right) => left - right);
  const rows: AlignedTableRow[] = orderedTimes.map((time) => {
    const samplesBySolver: Partial<Record<string, SimulationSample>> = {};
    for (const [solverId, samplesByTime] of sampleBySolverAndTime) {
      const sample = samplesByTime.get(time);
      if (sample !== undefined) {
        samplesBySolver[solverId] = sample;
      }
    }
    return { time, samplesBySolver };
  });

  const pageCount = Math.ceil(rows.length / RESULTS_PAGE_SIZE);
  const pageIndex =
    pageCount === 0
      ? 0
      : Math.min(Math.max(requestedPageIndex, 0), pageCount - 1);
  const start = pageIndex * RESULTS_PAGE_SIZE;

  return {
    rows: rows.slice(start, start + RESULTS_PAGE_SIZE),
    totalRows: rows.length,
    pageCount,
    pageIndex,
  };
}

/** Formats a table value for display without changing the source sample. */
export function formatTableValue(
  value: number | undefined,
  decimalPlaces: number,
): string {
  return value === undefined ? '' : value.toFixed(decimalPlaces);
}
