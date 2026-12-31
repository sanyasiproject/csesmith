import type { Settings } from '../storage/types';
import { fileContent, filePath } from './files';
import type { Solution } from './types';

const API = 'https://api.github.com';

type Target = Pick<Settings, 'repo' | 'branch' | 'folder' | 'filePattern' | 'addLink'>;

interface RemoteFile {
  sha: string;
  content: string;
  html_url: string;
}

const MESSAGES: Record<number, string> = {
  401: 'GitHub did not accept the token. It may be wrong or expired.',
  403: 'GitHub refused. The token needs "Contents: Read and write" for this repository.',
  404: 'GitHub could not find the repository or branch, or the token has no access to it.',
  409: 'The file changed on GitHub at the same moment. Please try again.',
  422: 'GitHub did not accept the file. Check the branch and the file name pattern.',
  429: 'Too many requests to GitHub. Please wait a few minutes.',
};

const toBase64 = (value: string): string => {
  const bytes = new TextEncoder().encode(value);
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
};

const fromBase64 = (value: string): string =>
  new TextDecoder().decode(Uint8Array.from(atob(value.replace(/\s/g, '')), (char) => char.charCodeAt(0)));

async function call(token: string, path: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(`${API}${path}`, {
      ...init,
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' },
    });
  } catch {
    throw new Error('Could not reach GitHub. Check your internet connection.');
  }
}

async function readBody<T>(response: Response): Promise<T> {
  if (response.ok) return response.json() as Promise<T>;
  const isLimited = response.headers.get('x-ratelimit-remaining') === '0' || response.headers.has('retry-after');
  throw new Error(MESSAGES[isLimited ? 429 : response.status] ?? `GitHub answered with an error (${response.status}).`);
}

export async function checkRepository(token: string, repo: string): Promise<string> {
  const found = await readBody<{ html_url: string; permissions?: { push: boolean } }>(await call(token, `/repos/${repo}`));
  if (found.permissions && !found.permissions.push) throw new Error(MESSAGES[403]);
  return found.html_url;
}

export async function pushSolution(token: string, target: Target, solution: Solution): Promise<string> {
  const path = filePath(solution, target).split('/').map(encodeURIComponent).join('/');
  const content = fileContent(solution, target);
  const url = `/repos/${target.repo}/contents/${path}`;
  const query = target.branch ? `?ref=${encodeURIComponent(target.branch)}` : '';

  const current = await call(token, url + query);
  const existing = current.status === 404 ? null : await readBody<RemoteFile>(current);
  if (existing && fromBase64(existing.content) === content) return existing.html_url;

  const body = {
    message: `Add ${solution.taskName} (CSES ${solution.taskId})`,
    content: toBase64(content),
    ...(target.branch && { branch: target.branch }),
    ...(existing && { sha: existing.sha }),
  };
  const saved = await readBody<{ content: RemoteFile }>(await call(token, url, { method: 'PUT', body: JSON.stringify(body) }));
  return saved.content.html_url;
}
