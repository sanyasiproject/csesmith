import type { Verdict } from '../cses/types';

export type BugType =
  | 'overflow'
  | 'modulo'
  | 'off-by-one'
  | 'edge-case'
  | 'output-format'
  | 'wrong-algorithm'
  | 'slow-algorithm'
  | 'slow-io'
  | 'infinite-loop'
  | 'array-size'
  | 'recursion'
  | 'divide-by-zero';

export type Strength = 'strong' | 'weak';
export type Judgement = 'match' | 'possible' | 'no-match' | 'unknown';

export interface FailedCase {
  verdict: Verdict;
  input: string;
  expected: string;
  actual: string;
}

export interface FailureContext {
  verdict: Verdict;
  cases: FailedCase[];
  failedTests: number;
  totalTests: number;
  code: string;
}

export interface Finding {
  type: BugType;
  strength: Strength;
}

export interface Difference {
  index: number;
  expected: string;
  actual: string;
}
