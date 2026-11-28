import { describe, expect, it } from 'vitest';
import type { SolverResult } from '../../domain/simulation/engine';
import type { SimulationRequest } from '../../shared/simulationApi';
import {
  exportSimulationCsv,
  serializeSimulationCsv,
  type CsvExportOperations,
} from './csvExport';

const request: SimulationRequest = {
  freeFallConfiguration: {
    initialHeight: 100,
    initialSpeed: 0,
    initialDirection: 'down',
    gravityMagnitude: 9.81,
    groundPosition: 0,
  },
  algorithmConfiguration: {
    solverIds: ['euler', 'rk4'],
    integrationStep: 0.01,
    maximumDuration: 10,
    sampleInterval: 0.1,
  },
};

const results: readonly SolverResult[] = [
  {
    solverId: 'euler',
    samples: [
      {
        time: 0,
        position: [100],
        velocity: [0],
        acceleration: [-9.81],
      },
    ],
    terminationReason: 'maximum-duration',
    finalTime: 0,
    stepCount: 0,
  },
  {
    solverId: 'rk4',
    samples: [
      {
        time: 0,
        position: [100],
        velocity: [0],
        acceleration: [-9.81],
      },
    ],
    terminationReason: 'maximum-duration',
    finalTime: 0,
    stepCount: 0,
  },
];

describe('CSV export serialization', () => {
  it('serializes both solver series with metadata and full precision', () => {
    const csv = serializeSimulationCsv(
      'c0a80123-0000-4000-8000-000000000001',
      request,
      results,
    );

    expect(csv).toContain(
      'run_id,scenario_id,solver_id,time_s,position_m,velocity_m_s,acceleration_m_s2',
    );
    expect(csv).toContain('euler,0,100,0,-9.81');
    expect(csv).toContain('rk4,0,100,0,-9.81');
    expect(csv).toContain('maximum-duration');
    expect(csv).toContain('0.01,10,0.1');
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('returns only a header for an empty completed result set', () => {
    const csv = serializeSimulationCsv(
      'c0a80123-0000-4000-8000-000000000001',
      request,
      [],
    );
    expect(csv.split('\r\n')).toHaveLength(2);
  });
});

describe('CSV export workflow', () => {
  it('writes no file when the save dialog is cancelled', async () => {
    let wrote = false;
    const operations: CsvExportOperations = {
      showSaveDialog: async () => ({ canceled: true }),
      pathExists: () => false,
      confirmOverwrite: async () => true,
      writeFile: async () => {
        wrote = true;
      },
    };

    expect(
      await exportSimulationCsv(
        'c0a80123-0000-4000-8000-000000000001',
        request,
        results,
        operations,
      ),
    ).toEqual({ ok: true, cancelled: true });
    expect(wrote).toBe(false);
  });

  it('requires overwrite confirmation for existing files', async () => {
    let wrote = false;
    const operations: CsvExportOperations = {
      showSaveDialog: async () => ({
        canceled: false,
        filePath: '/tmp/results.csv',
      }),
      pathExists: () => true,
      confirmOverwrite: async () => false,
      writeFile: async () => {
        wrote = true;
      },
    };

    expect(
      await exportSimulationCsv(
        'c0a80123-0000-4000-8000-000000000001',
        request,
        results,
        operations,
      ),
    ).toEqual({ ok: true, cancelled: true });
    expect(wrote).toBe(false);
  });

  it('returns a structured error when writing fails', async () => {
    const operations: CsvExportOperations = {
      showSaveDialog: async () => ({
        canceled: false,
        filePath: '/tmp/results.csv',
      }),
      pathExists: () => false,
      confirmOverwrite: async () => true,
      writeFile: async () => {
        throw new Error('disk full');
      },
    };

    expect(
      await exportSimulationCsv(
        'c0a80123-0000-4000-8000-000000000001',
        request,
        results,
        operations,
      ),
    ).toMatchObject({ ok: false, code: 'CSV_WRITE_FAILED' });
  });
});
