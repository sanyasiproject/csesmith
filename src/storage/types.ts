import type { Verdict } from '../cses/types';
import type { BugType, Judgement } from '../engine/types';

export type CppStandard = 'C++11' | 'C++17' | 'C++20' | 'C++23';

export interface Settings {
  hideTopics: boolean;
  lockResults: boolean;
  standard: CppStandard;
  template: string;
  repo: string;
  branch: string;
  folder: string;
  filePattern: string;
  addLink: boolean;
  autoPush: boolean;
}

export interface Draft {
  code: string;
}

export interface CustomTest {
  id: string;
  input: string;
  expected: string;
}

export interface Timer {
  seconds: number;
  isRunning: boolean;
}

export interface StressSetup {
  bruteForce: string;
  generator: string;
}

export interface FailureRecord {
  taskId: string;
  verdict: Verdict;
  firstGuess: BugType | null;
  judgement: Judgement | null;
  openedAt: number;
}

export interface PushRecord {
  submissionId: string;
  url: string;
}

export interface PendingSubmission {
  taskId: string;
  code: string;
  standard: CppStandard;
  createdAt: number;
}

// One stored item per key, so two open tabs never overwrite each other's data.
export interface StoredItems {
  star: true;
  draft: Draft;
  tests: CustomTest[];
  timer: Timer;
  stress: StressSetup;
  failure: FailureRecord;
  pushed: PushRecord;
}
