import {
  ValidationError,
  validateAlgorithmConfiguration,
} from '../domain/simulation/configuration';
import { validateFreeFallConfiguration } from '../domain/simulation/freeFall';
import type { SimulationRequest } from '../shared/simulationApi';

const FREE_FALL_CONFIGURATION_KEYS = [
  'initialHeight',
  'initialSpeed',
  'initialDirection',
  'gravityMagnitude',
  'groundPosition',
];

const ALGORITHM_CONFIGURATION_KEYS = [
  'solverIds',
  'integrationStep',
  'maximumDuration',
  'sampleInterval',
];

/** Checks that an IPC request came from this application's current main frame. */
export function isTrustedRenderer(
  sender: object,
  senderFrame: object | null,
  expectedWebContents: object | undefined,
  expectedMainFrame: object | undefined,
): boolean {
  return (
    expectedWebContents !== undefined &&
    expectedMainFrame !== undefined &&
    sender === expectedWebContents &&
    senderFrame === expectedMainFrame
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasExactKeys(
  value: unknown,
  expectedKeys: readonly string[],
): value is Record<string, unknown> {
  if (!isRecord(value)) {
    return false;
  }

  const keys = Object.keys(value);
  return (
    keys.length === expectedKeys.length &&
    expectedKeys.every((key) => Object.hasOwn(value, key))
  );
}

export type SimulationRequestValidation =
  | { readonly ok: true; readonly request: SimulationRequest }
  | {
      readonly ok: false;
      readonly code: string;
      readonly message: string;
    };

/** Validates the exact renderer payload and applies domain configuration rules. */
export function validateSimulationRequestPayload(
  payload: unknown,
): SimulationRequestValidation {
  if (
    !hasExactKeys(payload, [
      'freeFallConfiguration',
      'algorithmConfiguration',
    ]) ||
    !hasExactKeys(
      payload.freeFallConfiguration,
      FREE_FALL_CONFIGURATION_KEYS,
    ) ||
    !hasExactKeys(payload.algorithmConfiguration, ALGORITHM_CONFIGURATION_KEYS)
  ) {
    return {
      ok: false,
      code: 'INVALID_REQUEST',
      message: 'A complete free-fall simulation configuration is required',
    };
  }

  try {
    return {
      ok: true,
      request: {
        freeFallConfiguration: validateFreeFallConfiguration(
          payload.freeFallConfiguration,
        ),
        algorithmConfiguration: validateAlgorithmConfiguration(
          payload.algorithmConfiguration,
        ),
      },
    };
  } catch (error) {
    if (error instanceof ValidationError) {
      return {
        ok: false,
        code: error.code,
        message: error.message,
      };
    }

    throw error;
  }
}

/** Extracts a UUID run identifier from an exact-shape cancel request. */
export function parseCancelPayload(payload: unknown): string | undefined {
  if (
    typeof payload !== 'object' ||
    payload === null ||
    Array.isArray(payload)
  ) {
    return undefined;
  }

  const record = payload as Record<string, unknown>;
  const keys = Object.keys(record);
  if (
    keys.length !== 1 ||
    keys[0] !== 'runId' ||
    typeof record.runId !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      record.runId,
    )
  ) {
    return undefined;
  }

  return record.runId;
}

/** Extracts a UUID run identifier from an exact-shape CSV export request. */
export function parseExportPayload(payload: unknown): string | undefined {
  return parseCancelPayload(payload);
}
