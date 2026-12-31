import { fetchSubmissions } from '../cses/api';
import { parseTime } from '../cses/parse';
import type { CatalogTask, SubmissionLink } from '../cses/types';
import { readAll, readItem, writeItem } from '../storage/store';
import type { TaskHistory } from '../storage/types';

// CSES judges within minutes. A submission without a result after a day will not get one any more.
const JUDGING_MS = 86_400_000;

const keyOf = (accountId: string, taskId: string): string => `${accountId}/${taskId}`;

export async function readHistory(accountId: string): Promise<Map<string, TaskHistory>> {
  const prefix = keyOf(accountId, '');
  const all = await readAll('history');
  return new Map([...all].filter(([key]) => key.startsWith(prefix)).map(([key, value]) => [key.slice(prefix.length), value]));
}

export async function loadHistory(accountId: string, taskId: string): Promise<TaskHistory> {
  const found = await fetchSubmissions(taskId, accountId);
  const submissions = found.map(({ id, time, accepted }) => {
    const submittedAt = parseTime(time);
    if (submittedAt === null) throw new Error(`CSES showed a time that could not be read: "${time}".`);
    return { id, submittedAt, isAccepted: accepted };
  });
  const isFinal = ({ isJudged }: SubmissionLink, index: number) => isJudged || submissions[index]!.submittedAt < Date.now() - JUDGING_MS;
  const history: TaskHistory = { submissions, isComplete: found.every(isFinal) };
  await writeItem('history', keyOf(accountId, taskId), history);
  return history;
}

// The list of problems only says "solved" or "tried", so that is what can be compared.
export function isOutdated(task: CatalogTask, history: TaskHistory | undefined): boolean {
  if (task.status !== 'solved' && task.status !== 'attempted') return false;
  return !history?.isComplete || (task.status === 'solved' && !history.submissions.some((item) => item.isAccepted));
}

// Problem pages list the latest submissions. An unknown one there means the stored list is out of date.
export async function noteSubmissions(accountId: string, taskId: string, submissions: SubmissionLink[]): Promise<void> {
  const history = await readItem('history', keyOf(accountId, taskId));
  if (!history?.isComplete || submissions.every(({ id }) => history.submissions.some((item) => item.id === id))) return;
  await writeItem('history', keyOf(accountId, taskId), { ...history, isComplete: false });
}
