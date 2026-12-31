import { browser } from 'wxt/browser';
import type { Version } from '../languages/types';
import { DEFAULT_SETTINGS, DEFAULT_TEMPLATES } from './constants';

type Stored = Record<string, any>;

export function upgradeValue(key: string, value: Stored, version: Version): Stored | null {
  if (key === 'settings' && 'template' in value) {
    const { template, standard, ...rest } = value;
    return { ...rest, version: standard ?? version, templates: { ...DEFAULT_TEMPLATES, cpp: template } };
  }
  if (key.startsWith('draft:') && 'code' in value) return { version, codes: { cpp: value.code, python: null } };
  if (key.startsWith('stress:') && typeof value.bruteForce === 'string') {
    return { bruteForce: { language: 'cpp', code: value.bruteForce }, generator: { language: 'cpp', code: value.generator } };
  }
  return null;
}

// Version 0.1.0 stored C++ only. Its data moves to the new shape once, when the extension updates.
export async function upgradeStorage(): Promise<void> {
  const everything: Stored = await browser.storage.local.get(null);
  const version: Version = everything.settings?.version ?? everything.settings?.standard ?? DEFAULT_SETTINGS.version;
  const changed = Object.entries(everything).flatMap(([key, value]) => {
    const next = value && typeof value === 'object' ? upgradeValue(key, value as Stored, version) : null;
    return next ? [[key, next]] : [];
  });
  if (changed.length) await browser.storage.local.set(Object.fromEntries(changed));
}
