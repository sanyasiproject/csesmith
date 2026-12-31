import type { TaskHistory } from '../storage/types';
import { dayOf } from './dates';
import type { Day, Streak, Submission, TaskTries } from './types';

const byTime = (a: { submittedAt: number; id: string }, b: { submittedAt: number; id: string }) => a.submittedAt - b.submittedAt || Number(a.id) - Number(b.id);

// Oldest first.
export const listSubmissions = (history: Map<string, TaskHistory>): Submission[] =>
  [...history].flatMap(([taskId, { submissions }]) => submissions.map((item) => ({ ...item, taskId }))).sort(byTime);

// The submission that solved each problem for the first time.
export function findSolves(submissions: Submission[]): Submission[] {
  const solved = new Set<string>();
  return submissions.filter(({ taskId, isAccepted }) => isAccepted && !solved.has(taskId) && solved.add(taskId));
}

export function groupPerDay(submissions: Submission[]): Map<Day, Submission[]> {
  const days = new Map<Day, Submission[]>();
  submissions.forEach((item) => {
    const day = dayOf(item.submittedAt);
    const found = days.get(day);
    if (found) found.push(item);
    else days.set(day, [item]);
  });
  return days;
}

export function countPerGroup(submissions: Submission[], size: number, groupOf: (submittedAt: number) => number): number[] {
  const counts = new Array<number>(size).fill(0);
  submissions.forEach(({ submittedAt }) => counts[groupOf(submittedAt)]!++);
  return counts;
}

// Runs of days in a row, oldest first.
export function findStreaks(days: Iterable<Day>): Streak[] {
  const streaks: Streak[] = [];
  for (const day of [...new Set(days)].sort((a, b) => a - b)) {
    const last = streaks.at(-1);
    if (last && day === last.to + 1) {
      last.to = day;
      last.length++;
    } else streaks.push({ length: 1, from: day, to: day });
  }
  return streaks;
}

export const longestStreak = (days: Iterable<Day>): Streak | null =>
  findStreaks(days).reduce<Streak | null>((best, streak) => (best && best.length >= streak.length ? best : streak), null);

// A streak is still alive while today has no submission yet.
export function currentStreak(days: Iterable<Day>, today: Day): number {
  const last = findStreaks(days).at(-1);
  return last && last.to >= today - 1 ? last.length : 0;
}

export function countTries(history: Map<string, TaskHistory>): TaskTries[] {
  return [...history].flatMap(([taskId, { submissions }]) => {
    if (submissions.length === 0) return [];
    const position = [...submissions].sort(byTime).findIndex((item) => item.isAccepted);
    return [{ taskId, tries: position < 0 ? submissions.length : position + 1, isSolved: position >= 0 }];
  });
}
