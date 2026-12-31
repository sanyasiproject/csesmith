import { CSES_ORIGIN, LIST_URL } from './constants';
import { parseCatalog, parseResult, parseTask } from './parse';
import type { CatalogTask, ResultPage, TaskPage } from './types';

async function load(url: string): Promise<string> {
  const response = await fetch(new URL(url, CSES_ORIGIN), { credentials: 'include' });
  if (!response.ok) throw new Error(`CSES answered with an error (${response.status}). Please try again.`);
  return response.text();
}

const toDocument = (html: string): Document => new DOMParser().parseFromString(html, 'text/html');

export const fetchCatalog = async (): Promise<CatalogTask[]> => parseCatalog(toDocument(await load(LIST_URL)));

export const fetchTask = async (id: string): Promise<TaskPage | null> => {
  const path = `/problemset/task/${id}/`;
  return parseTask(toDocument(await load(path)), path);
};

export const fetchResult = async (submissionId: string): Promise<ResultPage | null> => {
  const path = `/problemset/result/${submissionId}/`;
  return parseResult(toDocument(await load(path)), path);
};

export const fetchText = (url: string): Promise<string> => load(url);
