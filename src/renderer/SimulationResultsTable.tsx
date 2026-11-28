import { useState, type ReactElement } from 'react';
import type { SolverResult } from '../domain/simulation/engine';
import { formatTableValue, getAlignedResultPage } from './resultsTableModel';
import { RESULTS_PAGE_SIZE } from './resultsTableModel';

export interface SimulationResultsTableProps {
  readonly results: readonly SolverResult[];
}

/**
 * Displays completed solver samples in aligned, paginated side-by-side columns.
 */
export function SimulationResultsTable({
  results,
}: SimulationResultsTableProps): ReactElement {
  const [decimalPlaces, setDecimalPlaces] = useState(3);
  const [pageIndex, setPageIndex] = useState(0);
  const page = getAlignedResultPage(results, pageIndex);

  if (results.length === 0) {
    return (
      <section aria-label="Simulation results">
        <h2>Simulation results</h2>
        <p>No completed results yet.</p>
      </section>
    );
  }

  const solverIds = results.map((result) => result.solverId);
  const firstRow = page.pageIndex * RESULTS_PAGE_SIZE + 1;
  const lastRow = Math.min(
    (page.pageIndex + 1) * RESULTS_PAGE_SIZE,
    page.totalRows,
  );

  return (
    <section aria-label="Simulation results">
      <h2>Simulation results</h2>
      <div className="table-controls">
        <label htmlFor="display-precision">Display decimal places</label>
        <input
          id="display-precision"
          type="number"
          min={0}
          max={12}
          value={decimalPlaces}
          onChange={(event) => {
            const next = Number(event.currentTarget.value);
            if (Number.isInteger(next) && next >= 0 && next <= 12) {
              setDecimalPlaces(next);
            }
          }}
        />
      </div>
      <div className="results-table-scroll" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">Time (s)</th>
              {solverIds.flatMap((solverId) => [
                <th key={`${solverId}-position`} scope="col">
                  {solverId.toUpperCase()} position (m)
                </th>,
                <th key={`${solverId}-velocity`} scope="col">
                  {solverId.toUpperCase()} velocity (m/s)
                </th>,
                <th key={`${solverId}-acceleration`} scope="col">
                  {solverId.toUpperCase()} acceleration (m/s²)
                </th>,
              ])}
            </tr>
          </thead>
          <tbody>
            {page.rows.map((row) => (
              <tr key={row.time}>
                <th scope="row">{formatTableValue(row.time, decimalPlaces)}</th>
                {solverIds.flatMap((solverId) => {
                  const sample = row.samplesBySolver[solverId];
                  return [
                    <td key={`${solverId}-${row.time}-position`}>
                      {formatTableValue(sample?.position[0], decimalPlaces)}
                    </td>,
                    <td key={`${solverId}-${row.time}-velocity`}>
                      {formatTableValue(sample?.velocity[0], decimalPlaces)}
                    </td>,
                    <td key={`${solverId}-${row.time}-acceleration`}>
                      {formatTableValue(sample?.acceleration[0], decimalPlaces)}
                    </td>,
                  ];
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <nav className="pagination" aria-label="Results table pages">
        <button
          type="button"
          disabled={page.pageIndex === 0}
          onClick={() => setPageIndex((current) => Math.max(current - 1, 0))}
        >
          Previous
        </button>
        <span aria-live="polite">
          Rows {firstRow}-{lastRow} of {page.totalRows}
        </span>
        <button
          type="button"
          disabled={page.pageIndex >= page.pageCount - 1}
          onClick={() =>
            setPageIndex((current) => Math.min(current + 1, page.pageCount - 1))
          }
        >
          Next
        </button>
      </nav>
    </section>
  );
}
