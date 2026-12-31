import type { Verdict } from '../cses/types';
import type { BugType, Judgement } from '../engine/types';
import type { Language, Version } from '../languages/types';

export type EditorColors = 'auto' | 'light' | 'dark' | 'ember' | 'dracula' | 'monokai' | 'nord' | 'solarized';

export interface Settings {
  hideTopics: boolean;
  lockResults: boolean;
  // False: a question opens alone, and the editor waits for its button.
  openEditor: boolean;
  version: Version;
  templates: Record<Language, string>;
  fontSize: number;
  colors: EditorColors;
  repo: string;
  branch: string;
  folder: string;
  filePattern: string;
  addLink: boolean;
  autoPush: boolean;
}

// Code with a short name: typing the shortcut and Tab in an editor inserts it.
export interface Template {
  name: string;
  shortcut: string;
  language: Language;
  code: string;
}

export interface Draft {
  version: Version;
  // Null means nothing was written in that language yet, so the template is shown.
  codes: Record<Language, string | null>;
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

export interface Source {
  language: Language;
  code: string;
}

export interface StressSetup {
  bruteForce: Source;
  generator: Source;
}

export interface FailureRecord {
  taskId: string;
  verdict: Verdict;
  firstGuess: BugType | null;
  judgement: Judgement | null;
  openedAt: number;
}

export interface StoredSubmission {
  id: string;
  submittedAt: number;
  isAccepted: boolean;
}

// Every submission to one problem, stored under "<account>/<problem>" so two accounts never mix.
export interface TaskHistory {
  submissions: StoredSubmission[];
  // False when CSES has something newer than this list.
  isComplete: boolean;
}

export interface PushRecord {
  submissionId: string;
  url: string;
}

export interface PendingSubmission {
  taskId: string;
  code: string;
  version: Version;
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
  history: TaskHistory;
  template: Template;
}
