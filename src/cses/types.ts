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

export interface ProblemList {
  // Null when logged out.
  accountId: string | null;
  tasks: CatalogTask[];
}

export interface Sample {
  input: string;
  output: string;
}

export interface SubmissionLink {
  id: string;
  time: string;
  accepted: boolean;
  isJudged: boolean;
}

// One page of a problem's "Results" tab.
export interface SubmissionsPage {
  accountId: string | null;
  // All pages together. Null when the page does not say it.
  total: number | null;
  submissions: SubmissionLink[];
  otherPages: number[];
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

export interface StudyPages {
  accountId: string | null;
  limits: string[];
  question: Element | null;
  // Empty for problems without an analysis.
  analysis: Element | null;
  submissions: SubmissionLink[];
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
