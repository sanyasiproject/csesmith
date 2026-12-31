import type { CatalogTask } from '../cses/types';
import type { FailureRecord } from '../storage/types';
import type { TopicProgress, WeakAreas } from './types';

export function countProgress(tasks: CatalogTask[], section = ''): TopicProgress {
  const countOf = (status: CatalogTask['status']) => tasks.filter((task) => task.status === status).length;
  return { section, total: tasks.length, solved: countOf('solved'), tried: countOf('attempted') };
}

export const topicProgress = (tasks: CatalogTask[]): TopicProgress[] =>
  [...new Set(tasks.map((task) => task.section))].map((section) => countProgress(tasks.filter((task) => task.section === section), section));

// Never shows 0% after a first success, or 100% before the last one.
export function percent(part: number, whole: number): string {
  const value = whole ? (part * 100) / whole : 0;
  if (value > 0 && value < 1) return '<1%';
  return `${value < 100 ? Math.min(99, Math.round(value)) : 100}%`;
}

const TOP = 3;

function countTop<T>(values: T[]): [T, number][] {
  const counts = new Map<T, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, TOP);
}

export function findWeakAreas(failures: FailureRecord[], tasks: CatalogTask[]): WeakAreas {
  const sections = new Map(tasks.map((task) => [task.id, task.section]));
  const guessed = failures.filter((failure) => failure.firstGuess !== null);
  const right = guessed.filter((failure) => failure.judgement === 'match');
  return {
    topics: countTop(failures.flatMap((failure) => sections.get(failure.taskId) ?? [])),
    bugs: countTop(right.flatMap((failure) => failure.firstGuess ?? [])),
    guesses: guessed.length,
    rightGuesses: right.length,
  };
}
