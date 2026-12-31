import { CSES_ORIGIN, LIST_URL, REQUEST_GAP_MS } from './constants';
import { parseList, parseResult, parseStudyPages, parseSubmissionsPage, parseTask, withoutScripts } from './parse';
import type { ProblemList, ResultPage, StudyPages, SubmissionLink, SubmissionsPage, TaskPage } from './types';

export const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function load(url: string): Promise<string> {
  const response = await fetch(new URL(url, CSES_ORIGIN), { credentials: 'include' });
  if (!response.ok) throw new Error(`CSES answered with an error (${response.status}). Please try again.`);
  return response.text();
}

const toDocument = (html: string): Document => new DOMParser().parseFromString(withoutScripts(html), 'text/html');

export const fetchList = async (): Promise<ProblemList> => parseList(toDocument(await load(LIST_URL)));

export const fetchTask = async (id: string): Promise<TaskPage | null> => {
  const path = `/problemset/task/${id}/`;
  return parseTask(toDocument(await load(path)), path);
};

export const fetchResult = async (submissionId: string): Promise<ResultPage | null> => {
  const path = `/problemset/result/${submissionId}/`;
  return parseResult(toDocument(await load(path)), path);
};

const fetchSubmissionsPage = async (taskId: string, page: number): Promise<SubmissionsPage> =>
  parseSubmissionsPage(toDocument(await load(`/problemset/view/${taskId}/${page === 1 ? '' : page}`)));

// Every submission to one problem. CSES splits a long list over several pages.
export async function fetchSubmissions(taskId: string, accountId: string): Promise<SubmissionLink[]> {
  const found = new Map<string, SubmissionLink>();
  const pages = [1];
  let total = 0;
  for (let position = 0; position < pages.length && (position === 0 || found.size < total); position++) {
    if (position > 0) await wait(REQUEST_GAP_MS);
    const page = await fetchSubmissionsPage(taskId, pages[position]!);
    if (page.accountId !== accountId) throw new Error('You are no longer logged in to CSES with this account. Log in and reload this page.');
    if (page.total === null) throw new Error('CSES did not show a list of submissions.');
    total = page.total;
    page.submissions.forEach((item) => found.set(item.id, item));
    pages.push(...page.otherPages.filter((number) => !pages.includes(number)));
  }
  if (found.size < total) throw new Error(`Only ${found.size} of ${total} submissions could be read.`);
  return [...found.values()];
}

// The question and the analysis, which CSES shows only for solved problems.
export async function fetchStudyPages(taskId: string): Promise<StudyPages> {
  const [task, model] = await Promise.all([load(`/problemset/task/${taskId}/`), load(`/problemset/model/${taskId}/`)]);
  return parseStudyPages(toDocument(task), toDocument(model));
}

export const fetchText = (url: string): Promise<string> => load(url);
