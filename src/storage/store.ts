import { browser } from 'wxt/browser';
import { DEFAULT_SETTINGS } from './constants';
import type { PendingSubmission, Settings, StoredItems } from './types';

const area = () => browser.storage.local;
const keyOf = (kind: keyof StoredItems, id: string): string => `${kind}:${id}`;

export async function readItem<K extends keyof StoredItems>(kind: K, id: string): Promise<StoredItems[K] | null> {
  const key = keyOf(kind, id);
  const found = await area().get(key);
  return (found[key] as StoredItems[K] | undefined) ?? null;
}

export async function readAll<K extends keyof StoredItems>(kind: K): Promise<Map<string, StoredItems[K]>> {
  const everything = await area().get(null);
  const prefix = `${kind}:`;
  const entries = Object.entries(everything).filter(([key]) => key.startsWith(prefix));
  return new Map(entries.map(([key, value]) => [key.slice(prefix.length), value as StoredItems[K]]));
}

export const writeItem = <K extends keyof StoredItems>(kind: K, id: string, value: StoredItems[K]): Promise<void> =>
  area().set({ [keyOf(kind, id)]: value });

export const removeItem = (kind: keyof StoredItems, id: string): Promise<void> => area().remove(keyOf(kind, id));

export async function readSettings(): Promise<Settings> {
  const { settings } = await area().get('settings');
  return { ...DEFAULT_SETTINGS, ...(settings as Partial<Settings> | undefined) };
}

export function watchSettings(onChange: () => void): () => void {
  const listener = (changes: Record<string, unknown>) => {
    if ('settings' in changes) onChange();
  };
  area().onChanged.addListener(listener);
  return () => area().onChanged.removeListener(listener);
}

export function watchItems(kind: keyof StoredItems, onChange: () => void): () => void {
  const listener = (changes: Record<string, unknown>) => {
    if (Object.keys(changes).some((key) => key.startsWith(`${kind}:`))) onChange();
  };
  area().onChanged.addListener(listener);
  return () => area().onChanged.removeListener(listener);
}

export const writeSettings = (settings: Settings): Promise<void> => area().set({ settings });

export const writePending = (pending: PendingSubmission): Promise<void> => area().set({ pending });

// Removed as it is read, so the same code can never be submitted twice.
export async function takePending(): Promise<PendingSubmission | null> {
  const { pending } = await area().get('pending');
  await area().remove('pending');
  return (pending as PendingSubmission | undefined) ?? null;
}
