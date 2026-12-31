import type { CatalogTask } from '../../cses/types';
import type { BugType } from '../../engine/types';
import type { FailureRecord } from '../../storage/types';

export interface WeakAreas {
  topics: [section: string, failures: number][];
  bugs: [bug: BugType, count: number][];
  guesses: number;
  rightGuesses: number;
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
