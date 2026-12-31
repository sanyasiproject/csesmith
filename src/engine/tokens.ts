import type { Difference } from './types';

export const tokenize = (value: string): string[] => value.split(/\s+/).filter(Boolean);

export const toInteger = (token: string | undefined): bigint | null =>
  token !== undefined && /^[+-]?\d{1,40}$/.test(token) ? BigInt(token) : null;

// CSES ignores spaces and line breaks, so outputs are compared word by word.
export function sameOutput(expected: string, actual: string): boolean {
  const left = tokenize(expected);
  const right = tokenize(actual);
  return left.length === right.length && left.every((token, index) => token === right[index]);
}

export function firstDifference(expected: string, actual: string): Difference | null {
  const left = tokenize(expected);
  const right = tokenize(actual);
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index++) {
    if (left[index] !== right[index]) {
      return { index, expected: left[index] ?? '(nothing)', actual: right[index] ?? '(nothing)' };
    }
  }
  return null;
}
