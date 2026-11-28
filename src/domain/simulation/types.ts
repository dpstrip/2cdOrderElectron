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
