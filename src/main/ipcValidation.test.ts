import { describe, expect, it } from 'vitest';
import { DEFAULT_ALGORITHM_CONFIGURATION } from '../domain/simulation/configuration';
import { DEFAULT_FREE_FALL_CONFIGURATION } from '../domain/simulation/freeFall';
import {
  isTrustedRenderer,
  parseCancelPayload,
  parseExportPayload,
  validateSimulationRequestPayload,
} from './ipcValidation';

describe('IPC boundary validation', () => {
  it('accepts only the exact main-frame sender', () => {
    const contents = {};
    const frame = {};

    expect(isTrustedRenderer(contents, frame, contents, frame)).toBe(true);
    expect(isTrustedRenderer({}, frame, contents, frame)).toBe(false);
    expect(isTrustedRenderer(contents, {}, contents, frame)).toBe(false);
  });

  it('validates exact simulation payloads before accepting a run', () => {
    const parsed = validateSimulationRequestPayload({
      freeFallConfiguration: DEFAULT_FREE_FALL_CONFIGURATION,
      algorithmConfiguration: {
        ...DEFAULT_ALGORITHM_CONFIGURATION,
        solverIds: ['euler', 'rk4'],
      },
    });

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.request.algorithmConfiguration.solverIds).toEqual([
        'euler',
        'rk4',
      ]);
    }
  });

  it('rejects invalid configurations and unexpected payload fields', () => {
    expect(
      validateSimulationRequestPayload({
        freeFallConfiguration: {
          ...DEFAULT_FREE_FALL_CONFIGURATION,
          initialHeight: -1,
        },
        algorithmConfiguration: DEFAULT_ALGORITHM_CONFIGURATION,
      }),
    ).toMatchObject({ ok: false, code: 'INVALID_INITIAL_HEIGHT' });

    expect(
      validateSimulationRequestPayload({
        freeFallConfiguration: DEFAULT_FREE_FALL_CONFIGURATION,
        algorithmConfiguration: DEFAULT_ALGORITHM_CONFIGURATION,
        extra: true,
      }),
    ).toMatchObject({ ok: false, code: 'INVALID_REQUEST' });
  });

  it('accepts only an exact-shape UUID cancel request', () => {
    const runId = 'c0a80123-0000-4000-8000-000000000001';

    expect(parseCancelPayload({ runId })).toBe(runId);
    expect(parseCancelPayload({ runId, extra: true })).toBeUndefined();
    expect(parseCancelPayload({ runId: 'not-a-uuid' })).toBeUndefined();
    expect(parseCancelPayload(null)).toBeUndefined();
  });

  it('accepts only an exact-shape UUID export request', () => {
    const runId = 'c0a80123-0000-4000-8000-000000000001';
    expect(parseExportPayload({ runId })).toBe(runId);
    expect(parseExportPayload({ runId, extra: true })).toBeUndefined();
  });
});
