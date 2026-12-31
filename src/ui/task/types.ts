import type { RunOutcome } from '../../runner/types';

export interface TestCard {
  id: string;
  title: string;
  input: string;
  expected: string;
  isSample: boolean;
}

export type TestOutcome = RunOutcome & { isRight: boolean | null };

export interface CodeSource {
  id: string;
  label: string;
}
