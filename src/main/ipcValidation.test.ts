import { describe, expect, it } from 'vitest';
import {
  hasNoPayload,
  isTrustedRenderer,
  parseCancelPayload,
} from './ipcValidation';

describe('IPC boundary validation', () => {
  it('accepts only the exact main-frame sender', () => {
    const contents = {};
    const frame = {};

    expect(isTrustedRenderer(contents, frame, contents, frame)).toBe(true);
    expect(isTrustedRenderer({}, frame, contents, frame)).toBe(false);
    expect(isTrustedRenderer(contents, {}, contents, frame)).toBe(false);
  });

  it('accepts no renderer payload for the fixed simulation request', () => {
    expect(hasNoPayload(undefined)).toBe(true);
    expect(hasNoPayload({})).toBe(false);
  });

  it('accepts only an exact-shape UUID cancel request', () => {
    const runId = 'c0a80123-0000-4000-8000-000000000001';

    expect(parseCancelPayload({ runId })).toBe(runId);
    expect(parseCancelPayload({ runId, extra: true })).toBeUndefined();
    expect(parseCancelPayload({ runId: 'not-a-uuid' })).toBeUndefined();
    expect(parseCancelPayload(null)).toBeUndefined();
  });
});
