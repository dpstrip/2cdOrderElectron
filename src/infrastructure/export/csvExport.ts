import type { SolverResult } from '../../domain/simulation/engine';
import type {
  ExportCsvResponse,
  SimulationRequest,
} from '../../shared/simulationApi';

export interface CsvExportOperations {
  showSaveDialog(): Promise<
    | { readonly canceled: true }
    | { readonly canceled: false; readonly filePath: string }
  >;
  pathExists(filePath: string): boolean;
  confirmOverwrite(): Promise<boolean>;
  writeFile(filePath: string, csv: string): Promise<void>;
}

const CSV_HEADERS = [
  'run_id',
  'scenario_id',
  'solver_id',
  'time_s',
  'position_m',
  'velocity_m_s',
  'acceleration_m_s2',
  'solver_final_time_s',
  'termination_reason',
  'initial_height_m',
  'initial_speed_m_s',
  'initial_direction',
  'gravity_m_s2',
  'ground_position_m',
  'integration_step_s',
  'maximum_duration_s',
  'sampling_interval_s',
] as const;

function csvField(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Serializes a completed run using the approved UTF-8 CSV contract. */
export function serializeSimulationCsv(
  runId: string,
  request: SimulationRequest,
  results: readonly SolverResult[],
): string {
  const lines: string[] = [CSV_HEADERS.join(',')];
  const freeFall = request.freeFallConfiguration;
  const algorithm = request.algorithmConfiguration;

  for (const result of results) {
    for (const sample of result.samples) {
      lines.push(
        [
          runId,
          'free-fall',
          result.solverId,
          sample.time,
          sample.position[0] ?? '',
          sample.velocity[0] ?? '',
          sample.acceleration[0] ?? '',
          result.finalTime,
          result.terminationReason,
          freeFall.initialHeight,
          freeFall.initialSpeed,
          freeFall.initialDirection,
          freeFall.gravityMagnitude,
          freeFall.groundPosition,
          algorithm.integrationStep,
          algorithm.maximumDuration,
          algorithm.sampleInterval,
        ]
          .map(csvField)
          .join(','),
      );
    }
  }

  return `${lines.join('\r\n')}\r\n`;
}

/** Runs the trusted save-dialog and filesystem export workflow. */
export async function exportSimulationCsv(
  runId: string,
  request: SimulationRequest,
  results: readonly SolverResult[],
  operations: CsvExportOperations,
): Promise<ExportCsvResponse> {
  const saveResult = await operations.showSaveDialog();
  if (saveResult.canceled) {
    return { ok: true, cancelled: true };
  }

  if (operations.pathExists(saveResult.filePath)) {
    const overwrite = await operations.confirmOverwrite();
    if (!overwrite) {
      return { ok: true, cancelled: true };
    }
  }

  try {
    await operations.writeFile(
      saveResult.filePath,
      serializeSimulationCsv(runId, request, results),
    );
    return {
      ok: true,
      cancelled: false,
      filePath: saveResult.filePath,
    };
  } catch {
    return {
      ok: false,
      code: 'CSV_WRITE_FAILED',
      message: 'The CSV file could not be written',
    };
  }
}
