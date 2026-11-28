import { useEffect, useReducer, useRef, useState } from 'react';
import type { FormEvent, ReactElement } from 'react';
import type { AppInfo } from '../shared/appInfo';
import type {
  SimulationFormField,
  SimulationFormValues,
  SimulationNumericFormField,
} from './simulationForm';
import {
  DEFAULT_SIMULATION_FORM_VALUES,
  validateSimulationForm,
} from './simulationForm';
import {
  INITIAL_SIMULATION_RUN_STATE,
  simulationRunReducer,
} from './simulationRunState';
import type { SolverResult } from '../domain/simulation/engine';
import { SimulationResultsTable } from './SimulationResultsTable';
import { SimulationCharts } from './SimulationCharts';

export function App(): ReactElement {
  const appInfo: AppInfo = window.fallingObjects.getAppInfo();
  const [formValues, setFormValues] = useState(DEFAULT_SIMULATION_FORM_VALUES);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<SimulationFormField, string>>
  >({});
  const [runState, dispatch] = useReducer(
    simulationRunReducer,
    INITIAL_SIMULATION_RUN_STATE,
  );
  const terminalRunId = useRef<string | undefined>(undefined);
  const [exportStatus, setExportStatus] = useState('');

  useEffect(
    () =>
      window.fallingObjects.onSimulationEvent((event) => {
        switch (event.type) {
          case 'progress':
            dispatch({ type: 'progress', progress: event.progress });
            break;
          case 'completed':
            terminalRunId.current = event.runId;
            dispatch({
              type: 'completed',
              runId: event.runId,
              results: event.results,
            });
            break;
          case 'cancelled':
            terminalRunId.current = event.runId;
            dispatch({ type: 'cancelled' });
            break;
          case 'failed':
            terminalRunId.current = event.runId;
            dispatch({ type: 'failed', message: event.message });
            break;
        }
      }),
    [],
  );

  function updateFormField<K extends keyof SimulationFormValues>(
    field: K,
    value: SimulationFormValues[K],
  ): void {
    setFormValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[field];
      delete next.form;
      return next;
    });
  }

  function renderFieldError(field: SimulationFormField): ReactElement | null {
    const message = fieldErrors[field];
    return message ? (
      <p className="field-error" id={`${field}-error`} role="alert">
        {message}
      </p>
    ) : null;
  }

  function renderNumberInput(
    field: SimulationNumericFormField,
    label: string,
    unit: string,
    min?: number,
    max?: number,
  ): ReactElement {
    const error = fieldErrors[field];
    return (
      <div className="form-field">
        <label htmlFor={field}>
          {label} ({unit})
        </label>
        <input
          id={field}
          name={field}
          type="number"
          step="any"
          min={min}
          max={max}
          required
          value={formValues[field]}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${field}-error` : undefined}
          onChange={(event) =>
            updateFormField(field, event.currentTarget.value)
          }
        />
        {renderFieldError(field)}
      </div>
    );
  }

  async function startSimulation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validation = validateSimulationForm(formValues);
    setFieldErrors(validation.ok ? {} : validation.fieldErrors);
    if (!validation.ok) {
      dispatch({
        type: 'start-rejected',
        message: 'Check the highlighted inputs before running.',
      });
      return;
    }

    terminalRunId.current = undefined;
    dispatch({ type: 'start-requested' });

    try {
      const response = await window.fallingObjects.startSimulation(
        validation.request,
      );
      if (!response.ok) {
        dispatch({
          type: 'start-rejected',
          message: `Could not start simulation: ${response.message}`,
        });
        return;
      }

      if (terminalRunId.current === response.runId) {
        terminalRunId.current = undefined;
        return;
      }

      dispatch({ type: 'started', runId: response.runId });
    } catch {
      dispatch({
        type: 'start-rejected',
        message: 'The simulation request could not be completed.',
      });
    }
  }

  async function cancelSimulation(): Promise<void> {
    const runId = runState.runId;
    if (!runId) {
      return;
    }

    try {
      const response = await window.fallingObjects.cancelSimulation(runId);
      if (!response.ok) {
        dispatch({
          type: 'cancel-rejected',
          message: `Could not cancel simulation: ${response.message}`,
        });
      } else if (terminalRunId.current !== runId && !response.cancelled) {
        dispatch({ type: 'cancel-not-active' });
      } else if (terminalRunId.current !== runId) {
        dispatch({ type: 'cancel-requested' });
      }
    } catch {
      dispatch({
        type: 'cancel-rejected',
        message: 'The cancellation request could not be completed.',
      });
    }
  }

  async function exportSimulation(): Promise<void> {
    const runId = runState.runId;
    if (!runId) {
      return;
    }

    try {
      const response = await window.fallingObjects.exportCsv(runId);
      if (!response.ok) {
        setExportStatus(`Could not export CSV: ${response.message}`);
      } else if (response.cancelled) {
        setExportStatus('CSV export cancelled');
      } else {
        setExportStatus(`CSV exported to ${response.filePath}`);
      }
    } catch {
      setExportStatus('The CSV export request could not be completed');
    }
  }

  function resetForm(): void {
    setFormValues(DEFAULT_SIMULATION_FORM_VALUES);
    setFieldErrors({});
    setExportStatus('');
    dispatch({ type: 'reset' });
  }

  const results: readonly SolverResult[] = runState.results;

  return (
    <main>
      <h1>{appInfo.name}</h1>
      <p>One-dimensional falling-object simulation</p>
      <p>Version {appInfo.version}</p>
      <p role="status" aria-live="polite">
        {runState.status}
      </p>
      {runState.isRunning && (
        <progress
          aria-label="Simulation progress"
          max={1}
          value={runState.progress}
        />
      )}
      <form onSubmit={(event) => void startSimulation(event)} noValidate>
        <section aria-labelledby="scenario-heading">
          <h2 id="scenario-heading">Scenario</h2>
          <label htmlFor="scenario">Physical scenario</label>
          <select id="scenario" value="free-fall" disabled>
            <option value="free-fall">Free fall</option>
          </select>
        </section>

        <fieldset disabled={runState.isRunning}>
          <legend>Numerical method</legend>
          <fieldset
            aria-describedby={
              fieldErrors.solverIds ? 'solverIds-error' : undefined
            }
          >
            <legend>Solver selection</legend>
            <label>
              <input
                type="checkbox"
                name="solverIds"
                value="euler"
                checked={formValues.solverIds.includes('euler')}
                aria-invalid={Boolean(fieldErrors.solverIds)}
                onChange={(event) => {
                  const solverIds = event.currentTarget.checked
                    ? [...formValues.solverIds, 'euler' as const]
                    : formValues.solverIds.filter(
                        (solverId) => solverId !== 'euler',
                      );
                  updateFormField('solverIds', solverIds);
                }}
              />
              Euler
            </label>
            <label>
              <input
                type="checkbox"
                name="solverIds"
                value="rk4"
                checked={formValues.solverIds.includes('rk4')}
                aria-invalid={Boolean(fieldErrors.solverIds)}
                onChange={(event) => {
                  const solverIds = event.currentTarget.checked
                    ? [...formValues.solverIds, 'rk4' as const]
                    : formValues.solverIds.filter(
                        (solverId) => solverId !== 'rk4',
                      );
                  updateFormField('solverIds', solverIds);
                }}
              />
              RK4
            </label>
            {renderFieldError('solverIds')}
          </fieldset>
          <div className="form-grid">
            {renderNumberInput(
              'integrationStep',
              'Integration step',
              's',
              0.000001,
              1,
            )}
            {renderNumberInput(
              'maximumDuration',
              'Maximum duration',
              's',
              0.000001,
              3600,
            )}
            {renderNumberInput(
              'sampleInterval',
              'Sampling interval',
              's',
              Number(formValues.integrationStep) || 0.000001,
            )}
          </div>
          {renderFieldError('form')}
        </fieldset>

        <fieldset disabled={runState.isRunning}>
          <legend>Free-fall object</legend>
          <div className="form-grid">
            {renderNumberInput(
              'initialHeight',
              'Initial height',
              'm',
              0,
              10000,
            )}
            {renderNumberInput('initialSpeed', 'Initial speed', 'm/s', 0, 1000)}
            <div className="form-field">
              <label htmlFor="initialDirection">Initial direction</label>
              <select
                id="initialDirection"
                value={formValues.initialDirection}
                onChange={(event) => {
                  if (
                    event.currentTarget.value === 'up' ||
                    event.currentTarget.value === 'down'
                  ) {
                    updateFormField(
                      'initialDirection',
                      event.currentTarget.value,
                    );
                  }
                }}
              >
                <option value="down">Down</option>
                <option value="up">Up</option>
              </select>
            </div>
            {renderNumberInput(
              'gravityMagnitude',
              'Gravity magnitude',
              'm/s²',
              0.01,
              100,
            )}
            {renderNumberInput('groundPosition', 'Ground position', 'm')}
          </div>
        </fieldset>

        <div className="controls">
          <button type="submit" disabled={runState.isRunning}>
            Run simulation
          </button>
          <button
            type="button"
            disabled={runState.isRunning}
            onClick={resetForm}
          >
            Reset
          </button>
          <button
            type="button"
            disabled={!runState.isRunning || runState.isCancelling}
            onClick={() => void cancelSimulation()}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={runState.results.length === 0 || runState.isRunning}
            onClick={() => void exportSimulation()}
          >
            Export CSV
          </button>
        </div>
      </form>

      {exportStatus && (
        <p role="status" aria-live="polite">
          {exportStatus}
        </p>
      )}

      <SimulationResultsTable results={results} />
      <SimulationCharts results={results} />
    </main>
  );
}
