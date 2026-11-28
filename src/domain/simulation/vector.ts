import type { Dimension, Vector } from './types';

/**
 * Validates that a vector contains exactly the declared number of components.
 * @param vector Component list to validate.
 * @param dimension Required dimension.
 * @returns The original frozen vector contents when valid.
 */
export function assertVectorDimension(
  vector: readonly number[],
  dimension: Dimension,
): Vector {
  if (!Number.isInteger(dimension) || dimension < 1 || dimension > 3) {
    throw new RangeError('Vector dimension must be 1, 2 or 3');
  }

  if (vector.length !== dimension) {
    throw new RangeError(
      `Vector dimension mismatch: expected ${dimension}, received ${vector.length}`,
    );
  }

  return vector;
}

/**
 * Validates that every vector component is a finite number.
 * @param vector Component list to validate.
 * @param dimension Required dimension.
 * @returns The original vector contents when valid.
 */
export function assertFiniteVector(
  vector: readonly number[],
  dimension: Dimension,
): Vector {
  assertVectorDimension(vector, dimension);

  if (vector.some((component) => !Number.isFinite(component))) {
    throw new TypeError(
      'Every vector component must be a finite numeric component',
    );
  }

  return vector;
}

/**
 * Creates a finite, frozen vector of a declared dimension.
 * @param components Component values.
 * @param dimension Required dimension.
 * @returns An immutable vector.
 */
export function createVector(
  components: readonly number[],
  dimension: Dimension,
): Vector {
  assertFiniteVector(components, dimension);
  return Object.freeze([...components]);
}

/**
 * Adds two vectors without mutating either input.
 * @param first Left-hand vector.
 * @param second Right-hand vector.
 * @returns A new frozen vector.
 */
export function addVectors(first: Vector, second: Vector): Vector {
  if (first.length !== second.length) {
    throw new RangeError(
      `Vector dimension mismatch: expected ${first.length}, received ${second.length}`,
    );
  }

  const dimension = first.length as Dimension;
  assertVectorDimension(first, dimension);
  assertFiniteVector(first, dimension);
  assertFiniteVector(second, dimension);

  return createVector(
    first.map((component, index) => component + (second[index] ?? 0)),
    dimension,
  );
}

/**
 * Scales a vector by a finite scalar without mutating the input.
 * @param vector Vector to scale.
 * @param scalar Finite scalar multiplier.
 * @returns A new frozen vector.
 */
export function scaleVector(vector: Vector, scalar: number): Vector {
  if (!Number.isFinite(scalar)) {
    throw new TypeError('Scalar must be finite');
  }

  const dimension = vector.length as Dimension;
  assertFiniteVector(vector, dimension);

  return createVector(
    vector.map((component) => component * scalar),
    dimension,
  );
}
