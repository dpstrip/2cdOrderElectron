import {
  DEFAULT_ALGORITHM_CONFIGURATION,
  ValidationError,
  validateAlgorithmConfiguration,
} from '../domain/simulation/configuration';
import type { AlgorithmConfiguration } from '../domain/simulation/configuration';
import {
  DEFAULT_FREE_FALL_CONFIGURATION,
  validateFreeFallConfiguration,
} from '../domain/simulation/freeFall';
import type { FreeFallConfiguration } from '../domain/simulation/freeFall';
import type { SimulationRequest } from '../shared/simulationApi';

type SolverId = AlgorithmConfiguration['solverIds'][number];

export interface SimulationFormValues {
  readonly initialHeight: string;
  readonly initialSpeed: string;
  readonly initialDirection: FreeFallConfiguration['initialDirection'];
  readonly gravityMagnitude: string;
  readonly groundPosition: string;
  readonly integrationStep: string;
  readonly maximumDuration: string;
  readonly sampleInterval: string;
  readonly solverIds: readonly SolverId[];
}

export type SimulationNumericFormField = Exclude<
  keyof SimulationFormValues,
  'initialDirection' | 'solverIds'
>;

export type SimulationFormField = keyof SimulationFormValues | 'form';

export type SimulationFormValidation =
  | { readonly ok: true; readonly request: SimulationRequest }
  | {
      readonly ok: false;
      readonly fieldErrors: Partial<Record<SimulationFormField, string>>;
    };

const NUMERIC_FIELDS = [
  'initialHeight',
  'initialSpeed',
  'gravityMagnitude',
  'groundPosition',
  'integrationStep',
  'maximumDuration',
  'sampleInterval',
] as const satisfies readonly (keyof SimulationFormValues)[];

export const DEFAULT_SIMULATION_FORM_VALUES: SimulationFormValues =
  Object.freeze({
    initialHeight: String(DEFAULT_FREE_FALL_CONFIGURATION.initialHeight),
    initialSpeed: String(DEFAULT_FREE_FALL_CONFIGURATION.initialSpeed),
    initialDirection: DEFAULT_FREE_FALL_CONFIGURATION.initialDirection,
    gravityMagnitude: String(DEFAULT_FREE_FALL_CONFIGURATION.gravityMagnitude),
    groundPosition: String(DEFAULT_FREE_FALL_CONFIGURATION.groundPosition),
    integrationStep: String(DEFAULT_ALGORITHM_CONFIGURATION.integrationStep),
    maximumDuration: String(DEFAULT_ALGORITHM_CONFIGURATION.maximumDuration),
    sampleInterval: String(DEFAULT_ALGORITHM_CONFIGURATION.sampleInterval),
    solverIds: Object.freeze([...DEFAULT_ALGORITHM_CONFIGURATION.solverIds]),
  });

function fieldForValidationCode(code: string): SimulationFormField {
  switch (code) {
    case 'INVALID_INITIAL_HEIGHT':
      return 'initialHeight';
    case 'INVALID_INITIAL_SPEED':
      return 'initialSpeed';
    case 'INVALID_INITIAL_DIRECTION':
      return 'initialDirection';
    case 'INVALID_GRAVITY':
      return 'gravityMagnitude';
    case 'INVALID_GROUND_POSITION':
      return 'groundPosition';
    case 'INVALID_SOLVER_SELECTION':
      return 'solverIds';
    case 'INVALID_INTEGRATION_STEP':
      return 'integrationStep';
    case 'INVALID_MAXIMUM_DURATION':
      return 'maximumDuration';
    case 'INVALID_SAMPLE_INTERVAL':
      return 'sampleInterval';
    default:
      return 'form';
  }
}

/** Validates renderer form strings and builds one immutable run snapshot. */
export function validateSimulationForm(
  values: SimulationFormValues,
): SimulationFormValidation {
  const fieldErrors: Partial<Record<SimulationFormField, string>> = {};

  for (const field of NUMERIC_FIELDS) {
    const rawValue = values[field];
    if (rawValue.trim() === '') {
      fieldErrors[field] = 'Enter a value.';
    } else if (!Number.isFinite(Number(rawValue))) {
      fieldErrors[field] = 'Enter a finite number.';
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  try {
    return {
      ok: true,
      request: {
        freeFallConfiguration: validateFreeFallConfiguration({
          initialHeight: Number(values.initialHeight),
          initialSpeed: Number(values.initialSpeed),
          initialDirection: values.initialDirection,
          gravityMagnitude: Number(values.gravityMagnitude),
          groundPosition: Number(values.groundPosition),
        }),
        algorithmConfiguration: validateAlgorithmConfiguration({
          solverIds: values.solverIds,
          integrationStep: Number(values.integrationStep),
          maximumDuration: Number(values.maximumDuration),
          sampleInterval: Number(values.sampleInterval),
        }),
      },
    };
  } catch (error) {
    if (error instanceof ValidationError) {
      return {
        ok: false,
        fieldErrors: { [fieldForValidationCode(error.code)]: error.message },
      };
    }

    throw error;
  }
}
