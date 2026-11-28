/** Immutable numerical settings shared by simulation engines and scenarios. */
export interface AlgorithmConfiguration {
  readonly solverIds: readonly ('euler' | 'rk4')[];
  readonly integrationStep: number;
  readonly maximumDuration: number;
  readonly sampleInterval: number;
}

/** A stable, user-safe domain validation failure. */
export class ValidationError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ValidationError';
    this.code = code;
  }
}

export const DEFAULT_ALGORITHM_CONFIGURATION: AlgorithmConfiguration =
  Object.freeze({
    solverIds: Object.freeze(['rk4'] as const),
    integrationStep: 0.01,
    maximumDuration: 10,
    sampleInterval: 0.1,
  });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function finiteNumber(value: unknown, code: string, message: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ValidationError(code, message);
  }
  return value;
}

/**
 * Validates and freezes a numerical algorithm configuration.
 * @param input Object containing solver and time-step inputs.
 * @returns A validated immutable configuration.
 */
export function validateAlgorithmConfiguration(
  input: unknown,
): AlgorithmConfiguration {
  if (!isRecord(input)) {
    throw new ValidationError(
      'INVALID_ALGORITHM_CONFIGURATION',
      'Algorithm configuration is required',
    );
  }

  if (
    !Array.isArray(input.solverIds) ||
    input.solverIds.length === 0 ||
    input.solverIds.some(
      (solverId) => solverId !== 'euler' && solverId !== 'rk4',
    )
  ) {
    throw new ValidationError(
      'INVALID_SOLVER_SELECTION',
      'At least one supported solver must be selected',
    );
  }

  const solverIds = input.solverIds as ('euler' | 'rk4')[];
  if (new Set(solverIds).size !== solverIds.length) {
    throw new ValidationError(
      'INVALID_SOLVER_SELECTION',
      'Each numerical solver may be selected only once',
    );
  }

  const integrationStep = finiteNumber(
    input.integrationStep,
    'INVALID_INTEGRATION_STEP',
    'Integration step must be a finite number',
  );
  if (integrationStep < 0.000001 || integrationStep > 1) {
    throw new ValidationError(
      'INVALID_INTEGRATION_STEP',
      'Integration step must be between 0.000001 and 1 s',
    );
  }

  const maximumDuration = finiteNumber(
    input.maximumDuration,
    'INVALID_MAXIMUM_DURATION',
    'Maximum duration must be a finite number',
  );
  if (maximumDuration < 0.000001 || maximumDuration > 3600) {
    throw new ValidationError(
      'INVALID_MAXIMUM_DURATION',
      'Maximum duration must be between 0.000001 and 3600 s',
    );
  }

  const sampleInterval = finiteNumber(
    input.sampleInterval,
    'INVALID_SAMPLE_INTERVAL',
    'Sampling interval must be a finite number',
  );
  if (sampleInterval < integrationStep) {
    throw new ValidationError(
      'INVALID_SAMPLE_INTERVAL',
      'Sampling interval must be greater than or equal to integration step',
    );
  }

  return Object.freeze({
    solverIds: Object.freeze([...solverIds]),
    integrationStep,
    maximumDuration,
    sampleInterval,
  });
}
