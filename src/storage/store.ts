import { browser } from 'wxt/browser';
import { DEFAULT_SETTINGS } from './constants';
import type { PendingSubmission, Settings, StoredItems } from './types';

// True in a page that was open while the extension was updated: it can no longer reach the storage.
export const isOutdated = (): boolean => !browser.runtime?.id;

// An outdated page waits for its reload instead of failing again and again; OutdatedNote tells the user.
async function use<T>(work: (area: typeof browser.storage.local) => Promise<T>): Promise<T> {
  try {
    if (!isOutdated()) return await work(browser.storage.local);
  } catch (error) {
    if (!isOutdated()) throw error;
  }
  return new Promise<T>(() => {});
}

function watch(isWanted: (key: string) => boolean, onChange: () => void): () => void {
  if (isOutdated()) return () => {};
  const listener = (changes: Record<string, unknown>) => {
    if (Object.keys(changes).some(isWanted)) onChange();
  };
  browser.storage.local.onChanged.addListener(listener);
  return () => {
    if (!isOutdated()) browser.storage.local.onChanged.removeListener(listener);
  };
}

const keyOf = (kind: keyof StoredItems, id: string): string => `${kind}:${id}`;

export async function readItem<K extends keyof StoredItems>(kind: K, id: string): Promise<StoredItems[K] | null> {
  const key = keyOf(kind, id);
  const found = await use((area) => area.get(key));
  return (found[key] as StoredItems[K] | undefined) ?? null;
}

export async function readAll<K extends keyof StoredItems>(kind: K): Promise<Map<string, StoredItems[K]>> {
  const everything = await use((area) => area.get(null));
  const prefix = `${kind}:`;
  const entries = Object.entries(everything).filter(([key]) => key.startsWith(prefix));
  return new Map(entries.map(([key, value]) => [key.slice(prefix.length), value as StoredItems[K]]));
}

export const writeItem = <K extends keyof StoredItems>(kind: K, id: string, value: StoredItems[K]): Promise<void> =>
  use((area) => area.set({ [keyOf(kind, id)]: value }));

export const removeItem = (kind: keyof StoredItems, id: string): Promise<void> => use((area) => area.remove(keyOf(kind, id)));

export async function readSettings(): Promise<Settings> {
  const { settings } = await use((area) => area.get('settings'));
  return { ...DEFAULT_SETTINGS, ...(settings as Partial<Settings> | undefined) };
}

export const watchSettings = (onChange: () => void): (() => void) => watch((key) => key === 'settings', onChange);

export const watchItems = (kind: keyof StoredItems, onChange: () => void): (() => void) => watch((key) => key.startsWith(`${kind}:`), onChange);

export const writeSettings = (settings: Settings): Promise<void> => use((area) => area.set({ settings }));

export const writePending = (pending: PendingSubmission): Promise<void> => use((area) => area.set({ pending }));

// Removed as it is read, so the same code can never be submitted twice.
export async function takePending(): Promise<PendingSubmission | null> {
  const { pending } = await use((area) => area.get('pending'));
  await use((area) => area.remove('pending'));
  return (pending as PendingSubmission | undefined) ?? null;
}
