import { describe, expect, it } from 'vitest';
import {
  addVectors,
  assertFiniteVector,
  assertVectorDimension,
  createVector,
  scaleVector,
} from './vector';

describe('simulation vectors', () => {
  it('creates immutable vectors of the requested dimension', () => {
    const vector = createVector([2, 3], 2);

    expect(Object.isFrozen(vector)).toBe(true);
    expect(vector).toEqual([2, 3]);
  });

  it('rejects invalid dimensions', () => {
    expect(() => createVector([1], 2)).toThrow('Vector dimension');
  });

  it('rejects non-finite components', () => {
    expect(() => assertFiniteVector([Number.NaN], 1)).toThrow(
      'finite numeric component',
    );
  });

  it('adds and scales vectors without mutating inputs', () => {
    const first = createVector([1, 2], 2);
    const second = createVector([3, 4], 2);

    const sum = addVectors(first, second);
    const scaled = scaleVector(second, 2);

    expect(sum).toEqual([4, 6]);
    expect(scaled).toEqual([6, 8]);
    expect(first).toEqual([1, 2]);
    expect(second).toEqual([3, 4]);
  });

  it('rejects mismatched vector dimensions', () => {
    expect(() =>
      addVectors(createVector([1], 1), createVector([1, 2], 2)),
    ).toThrow('Vector dimension');
  });

  it('validates a vector against a declared dimension', () => {
    expect(() => assertVectorDimension([1, 2], 1)).toThrow('Vector dimension');
  });
});
