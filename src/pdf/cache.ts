import type { CachedChapter, Chapter } from './types';

// Questions with their analysis are kept for a while, so a stopped or repeated PDF does not load them all again.
// A new number starts an empty cache. Change it when a chapter or its HTML changes.
const DATABASE = 'csesmith-pdf-1';
const STORE = 'chapters';
const KEPT_MS = 30 * 86_400_000;

let opened: Promise<IDBDatabase> | null = null;

const open = (): Promise<IDBDatabase> =>
  (opened ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const store = (await open()).transaction(STORE, mode).objectStore(STORE);
  return new Promise((resolve, reject) => {
    const request = action(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Without the cache everything is simply loaded again.
export async function readCached(accountId: string, taskId: string): Promise<Chapter | null> {
  const found = (await run('readonly', (store) => store.get(`${accountId}/${taskId}`)).catch(() => undefined)) as CachedChapter | undefined;
  return found && Date.now() - found.savedAt < KEPT_MS ? found.chapter : null;
}

export async function writeCached(accountId: string, chapter: Chapter): Promise<void> {
  const entry: CachedChapter = { chapter, savedAt: Date.now() };
  await run('readwrite', (store) => store.put(entry, `${accountId}/${chapter.taskId}`)).catch(() => undefined);
}
