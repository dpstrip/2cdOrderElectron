import { useEffect, useMemo, useRef, type ReactElement } from 'react';
import type { Config, Data, Layout } from 'plotly.js-dist-min';
import type { SolverResult } from '../domain/simulation/engine';
import {
  createSimulationChartSpecs,
  type SimulationChartSpec,
} from './simulationChartModel';

export interface SimulationChartsProps {
  readonly results: readonly SolverResult[];
}

function chartData(spec: SimulationChartSpec): Data[] {
  return spec.series.map((series) => ({
    type: 'scatter',
    mode: 'lines+markers',
    name: series.name,
    x: [...series.x],
    y: [...series.y],
    line: {
      color: series.color,
      width: 2,
    },
    marker: {
      color: series.color,
    },
  }));
}

function chartLayout(spec: SimulationChartSpec): Partial<Layout> {
  return {
    title: { text: spec.title },
    xaxis: {
      title: { text: spec.xAxisTitle },
    },
    yaxis: {
      title: { text: spec.yAxisTitle },
    },
    margin: {
      l: 72,
      r: 24,
      t: 56,
      b: 56,
    },
    showlegend: true,
  };
}

const CHART_CONFIG: Partial<Config> = {
  responsive: true,
  scrollZoom: true,
  displaylogo: false,
};

/**
 * Displays three local Plotly charts using the completed simulation results.
 */
export function SimulationCharts({
  results,
}: SimulationChartsProps): ReactElement {
  const chartRefs = useRef<Array<HTMLDivElement | null>>([]);
  const specs = useMemo(() => createSimulationChartSpecs(results), [results]);

  useEffect(() => {
    if (results.length === 0) {
      return;
    }

    let cancelled = false;
    let plotly: typeof import('plotly.js-dist-min').default | undefined;

    void import('plotly.js-dist-min').then((module) => {
      plotly = module.default;
      if (cancelled) {
        return;
      }
      for (let index = 0; index < specs.length; index += 1) {
        const element = chartRefs.current[index];
        if (!element) {
          continue;
        }
        void plotly.newPlot(
          element,
          chartData(specs[index]!),
          chartLayout(specs[index]!),
          CHART_CONFIG,
        );
      }
    });

    return () => {
      cancelled = true;
      for (const element of chartRefs.current) {
        if (element && plotly) {
          plotly.purge(element);
        }
      }
    };
  }, [results, specs]);

  if (results.length === 0) {
    return (
      <section aria-label="Simulation charts">
        <h2>Simulation charts</h2>
        <p>No completed results to chart.</p>
      </section>
    );
  }

  return (
    <section aria-label="Simulation charts">
      <h2>Simulation charts</h2>
      <p className="chart-help">
        Use the Plotly mode bar to zoom or inspect values. Drag on a chart to
        zoom; hover or keyboard-tab to the chart for value details.
      </p>
      <div className="chart-grid">
        {specs.map((spec, index) => (
          <figure key={spec.title}>
            <figcaption>{spec.title}</figcaption>
            <div
              ref={(element) => {
                chartRefs.current[index] = element;
              }}
              className="simulation-chart"
              role="img"
              aria-label={`${spec.title}. Horizontal axis: ${spec.xAxisTitle}. Vertical axis: ${spec.yAxisTitle}.`}
            />
          </figure>
        ))}
      </div>
    </section>
  );
}
