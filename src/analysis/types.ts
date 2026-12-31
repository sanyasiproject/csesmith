import type { BugType } from '../engine/types';
import type { StoredSubmission } from '../storage/types';

// A calendar day in the user's own time zone, counted from 1 January 1970.
export type Day = number;

export type Measure = 'submissions' | 'solved';

export interface Submission extends StoredSubmission {
  taskId: string;
}

// Both ends are included.
export interface Period {
  id: string;
  label: string;
  from: Day;
  to: Day;
}

export interface Month {
  label: string;
  days: Day[];
  // Days that have not come yet.
  ahead: Day[];
}

export interface Streak {
  length: number;
  from: Day;
  to: Day;
}

export interface TopicProgress {
  section: string;
  total: number;
  solved: number;
  // Tried but not solved yet.
  tried: number;
}

export interface TaskTries {
  taskId: string;
  tries: number;
  isSolved: boolean;
}

export interface WeakAreas {
  topics: [section: string, failures: number][];
  bugs: [bug: BugType, count: number][];
  guesses: number;
  rightGuesses: number;
}
