import { useEffect, useRef, useState } from 'react';
import type { AppInfo } from '../shared/appInfo';
import type { ReactElement } from 'react';
import type { SolverResult } from '../domain/simulation/engine';

export function App(): ReactElement {
  const appInfo: AppInfo = window.fallingObjects.getAppInfo();
  const [isRunning, setIsRunning] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [runId, setRunId] = useState<string>();
  const [status, setStatus] = useState('Ready');
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<readonly SolverResult[]>([]);
  const terminalRuns = useRef(new Set<string>());

  useEffect(
    () =>
      window.fallingObjects.onSimulationEvent((event) => {
        switch (event.type) {
          case 'progress':
            setIsRunning(true);
            setStatus(
              `Running ${event.progress.solverId}: ${event.progress.completedTime.toFixed(2)} / ${event.progress.maximumDuration.toFixed(2)} s`,
            );
            setProgress(
              Math.min(
                event.progress.completedTime / event.progress.maximumDuration,
                1,
              ),
            );
            break;
          case 'completed':
            terminalRuns.current.add(event.runId);
            setResults(event.results);
            setIsRunning(false);
            setIsCancelling(false);
            setRunId(undefined);
            setProgress(1);
            setStatus('Simulation complete');
            break;
          case 'cancelled':
            terminalRuns.current.add(event.runId);
            setIsRunning(false);
            setIsCancelling(false);
            setRunId(undefined);
            setStatus('Simulation cancelled');
            break;
          case 'failed':
            terminalRuns.current.add(event.runId);
            setIsRunning(false);
            setIsCancelling(false);
            setRunId(undefined);
            setStatus(`Simulation failed: ${event.message}`);
            break;
        }
      }),
    [],
  );

  const startSimulation = async (): Promise<void> => {
    setIsRunning(true);
    setRunId(undefined);
    setStatus('Starting simulation');
    setProgress(0);

    try {
      const response = await window.fallingObjects.startSimulation();
      if (!response.ok) {
        setIsRunning(false);
        setRunId(undefined);
        setStatus(`Could not start simulation: ${response.message}`);
        return;
      }

      if (terminalRuns.current.has(response.runId)) {
        return;
      }

      setRunId(response.runId);
      setStatus('Simulation running');
    } catch {
      setIsRunning(false);
      setRunId(undefined);
      setStatus('The simulation request could not be completed');
    }
  };

  const cancelSimulation = async (): Promise<void> => {
    if (!runId) {
      return;
    }

    try {
      const response = await window.fallingObjects.cancelSimulation(runId);
      if (!response.ok) {
        setStatus(`Could not cancel simulation: ${response.message}`);
      } else if (!response.cancelled) {
        setStatus('No active simulation to cancel');
        setIsRunning(false);
        setRunId(undefined);
      } else if (!terminalRuns.current.has(runId)) {
        setIsCancelling(true);
        setStatus('Cancellation requested');
      }
    } catch {
      setStatus('The cancellation request could not be completed');
    }
  };

  return (
    <main>
      <h1>{appInfo.name}</h1>
      <p>One-dimensional falling-object simulation</p>
      <p>Version {appInfo.version}</p>
      <section aria-labelledby="simulation-heading">
        <h2 id="simulation-heading">Walking-skeleton simulation</h2>
        <p role="status" aria-live="polite">
          {status}
        </p>
        {isRunning && (
          <progress aria-label="Simulation progress" max={1} value={progress} />
        )}
        <div className="controls">
          <button
            type="button"
            disabled={isRunning}
            onClick={() => void startSimulation()}
          >
            Run default simulation
          </button>
          <button
            type="button"
            disabled={!runId || isCancelling}
            onClick={() => void cancelSimulation()}
          >
            Cancel
          </button>
        </div>
        {results.map((result) => {
          const finalSample = result.samples.at(-1);
          return (
            <section
              key={result.solverId}
              aria-label={`${result.solverId} result`}
            >
              <h3>{result.solverId.toUpperCase()} result</h3>
              <p>
                Final time: {result.finalTime.toFixed(3)} s; final position:{' '}
                {finalSample?.position[0]?.toFixed(3)} m
              </p>
              <p>Termination: {result.terminationReason}</p>
            </section>
          );
        })}
      </section>
    </main>
  );
}
