import type { Verdict } from '../cses/types';
import type { BugType } from './types';

export const BUG_LABELS: Record<BugType, string> = {
  overflow: 'Number overflow',
  modulo: 'Missing or wrong modulo',
  'off-by-one': 'Off by one',
  'edge-case': 'Missed edge case',
  'output-format': 'Output format',
  'wrong-algorithm': 'Wrong idea or algorithm',
  'slow-algorithm': 'Algorithm too slow',
  'slow-io': 'Slow input or output',
  'infinite-loop': 'Endless loop',
  'array-size': 'Array too small, or wrong index',
  recursion: 'Recursion too deep',
  'divide-by-zero': 'Division by zero',
};

const WRONG_ANSWER: BugType[] = ['overflow', 'modulo', 'off-by-one', 'edge-case', 'output-format', 'array-size', 'wrong-algorithm'];
const CRASH: BugType[] = ['array-size', 'recursion', 'divide-by-zero', 'edge-case', 'infinite-loop'];

export const GUESSES: Partial<Record<Verdict, BugType[]>> = {
  'wrong-answer': WRONG_ANSWER,
  'time-limit': ['slow-algorithm', 'slow-io', 'infinite-loop'],
  'runtime-error': CRASH,
  'memory-limit': ['array-size', 'recursion', 'infinite-loop', 'slow-algorithm'],
};

// These bugs leave the same traces, so proof of one never rules out the other.
export const LOOK_ALIKES: BugType[][] = [
  ['off-by-one', 'edge-case'],
  ['slow-algorithm', 'infinite-loop'],
];

export const MODULI = [1_000_000_007n, 998_244_353n, 1_000_000_009n];
export const TWO_32 = 1n << 32n;
export const TWO_64 = 1n << 64n;
export const INT_MAX = (1n << 31n) - 1n;
