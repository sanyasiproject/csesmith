import type { Language } from '../languages/types';

// One problem of the PDF. The two HTML texts are already clean, with drawn formulas and coloured code.
export interface Chapter {
  taskId: string;
  name: string;
  topic: string;
  limits: string[];
  question: string;
  // The analysis of CSES, or null when CSES has none for this problem.
  analysis: string | null;
  solutions: number;
  // The latest accepted code, only when there is no analysis.
  own: OwnSolution | null;
}

export interface OwnSolution {
  language: string;
  // The date CSES shows for the submission.
  date: string;
  code: string;
}

export interface CachedChapter {
  chapter: Chapter;
  savedAt: number;
}

export type CodeLanguage = Language | null;
