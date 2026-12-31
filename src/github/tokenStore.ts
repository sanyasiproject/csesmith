// The token lives in the extension's own database, which web pages and page scripts cannot read.
const DATABASE = 'csesmith-private';
const STORE = 'secrets';
const KEY = 'github-token';

const open = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await open();
  try {
    return await new Promise((resolve, reject) => {
      const request = action(database.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

export const readToken = async (): Promise<string> => ((await run('readonly', (store) => store.get(KEY))) as string | undefined) ?? '';

export const saveToken = async (token: string): Promise<void> => {
  await run('readwrite', (store) => (token ? store.put(token, KEY) : store.delete(KEY)) as IDBRequest<unknown>);
};
