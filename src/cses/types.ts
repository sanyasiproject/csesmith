export type TaskStatus = 'solved' | 'attempted' | 'none' | 'unknown';

export type Verdict =
  | 'accepted'
  | 'wrong-answer'
  | 'time-limit'
  | 'memory-limit'
  | 'runtime-error'
  | 'compile-error'
  | 'pending'
  | 'unknown';

export interface CatalogTask {
  id: string;
  name: string;
  section: string;
  solvedBy: number | null;
  triedBy: number | null;
  status: TaskStatus;
}

export interface Sample {
  input: string;
  output: string;
}

export interface SubmissionLink {
  id: string;
  time: string;
  accepted: boolean;
}

export interface TaskPage {
  id: string;
  name: string;
  section: string;
  timeLimitSec: number;
  statement: string;
  samples: Sample[];
  submissions: SubmissionLink[];
  status: TaskStatus;
}

export interface TestResult {
  number: number;
  verdict: Verdict;
  inputPreview: string;
  inputUrl: string | null;
  expectedUrl: string | null;
  actualUrl: string | null;
}

export interface ResultPage {
  submissionId: string;
  taskId: string | null;
  taskName: string;
  section: string;
  language: string;
  verdict: Verdict;
  code: string;
  tests: TestResult[];
}
