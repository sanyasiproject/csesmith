import { fetchResult, fetchStudyPages, fetchSubmissions, wait } from '../cses/api';
import { REQUEST_GAP_MS } from '../cses/constants';
import type { CatalogTask, SubmissionLink } from '../cses/types';
import { readCached, writeCached } from './cache';
import { cleanAnalysis, cleanOwnCode, cleanQuestion } from './clean';
import type { Chapter, OwnSolution } from './types';

async function latestAccepted(shown: SubmissionLink[], taskId: string, accountId: string): Promise<SubmissionLink> {
  // The problem page lists only the newest submissions.
  const found = shown.find(({ accepted }) => accepted) ?? (await fetchSubmissions(taskId, accountId)).find(({ accepted }) => accepted);
  if (!found) throw new Error('No accepted submission was found.');
  return found;
}

async function readOwnSolution(shown: SubmissionLink[], taskId: string, accountId: string): Promise<OwnSolution> {
  const { id, time } = await latestAccepted(shown, taskId, accountId);
  await wait(REQUEST_GAP_MS);
  const result = await fetchResult(id);
  if (!result?.code.trim()) throw new Error('CSES did not show your code.');
  return { language: result.language, date: time.slice(0, 10), code: cleanOwnCode(result.code, result.language) };
}

export async function collectChapter({ id, name, section }: CatalogTask, accountId: string): Promise<Chapter> {
  const cached = await readCached(accountId, id);
  if (cached) return cached;
  const { limits, question, analysis, submissions, accountId: shownAccount } = await fetchStudyPages(id);
  if (shownAccount !== accountId) throw new Error('You are no longer logged in to CSES. Log in and try again.');
  if (!question) throw new Error('CSES did not show the question.');
  const clean = analysis && cleanAnalysis(analysis);
  const chapter: Chapter = {
    taskId: id,
    name,
    topic: section,
    limits,
    question: cleanQuestion(question),
    analysis: clean ? clean.html : null,
    solutions: clean ? clean.solutions : 1,
    own: clean ? null : await readOwnSolution(submissions, id, accountId),
  };
  // Without an analysis the own code may change, or CSES may add an analysis later.
  if (clean) await writeCached(accountId, chapter);
  await wait(REQUEST_GAP_MS);
  return chapter;
}
