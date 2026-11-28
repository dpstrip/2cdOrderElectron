/** Supported state-vector dimensions. */
export type Dimension = 1 | 2 | 3;

/** An immutable component list in the model's declared dimension. */
export type Vector = readonly number[];

/** Immutable position and velocity state for a numerical integration step. */
export interface State {
  readonly position: Vector;
  readonly velocity: Vector;
}

/** Immutable derivatives of position and velocity. */
export interface Derivative {
  readonly position: Vector;
  readonly velocity: Vector;
}

/** A reported numerical state at a simulation time. */
export interface SimulationSample {
  readonly time: number;
  readonly position: Vector;
  readonly velocity: Vector;
  readonly acceleration: Vector;
}

/** Calculates derivatives for a simulation state at a given time. */
export type DerivativeFunction = (time: number, state: State) => Derivative;

/** Contract implemented by registered numerical integration strategies. */
export interface NumericalSolver {
  readonly id: string;
  step(
    time: number,
    state: State,
    dt: number,
    derivative: DerivativeFunction,
  ): State;
}
