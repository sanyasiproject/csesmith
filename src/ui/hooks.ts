import { useCallback, useEffect, useRef, useState } from 'react';
import { SELECTORS } from '../cses/constants';
import { DEFAULT_SETTINGS } from '../storage/constants';
import { readItem, readSettings, removeItem, writeItem } from '../storage/store';
import type { Settings } from '../storage/types';

export type Theme = 'light' | 'dark';

const readTheme = (): Theme => (document.querySelector(SELECTORS.darkFlag)?.textContent?.trim() === 'true' ? 'dark' : 'light');

// Follows CSES's own dark mode switch.
export function usePageTheme(): Theme {
  const [theme, setTheme] = useState(readTheme);
  useEffect(() => {
    const flag = document.querySelector(SELECTORS.darkFlag);
    if (!flag) return;
    const observer = new MutationObserver(() => setTheme(readTheme()));
    observer.observe(flag, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return theme;
}

export function useSettings(): Settings {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  useEffect(() => void readSettings().then(setSettings), []);
  return settings;
}

export function useStar(id: string): [isStarred: boolean, toggle: () => void] {
  const [isStarred, setStarred] = useState(false);
  useEffect(() => void readItem('star', id).then((found) => setStarred(!!found)), [id]);
  const toggle = useCallback(() => {
    setStarred((current) => {
      void (current ? removeItem('star', id) : writeItem('star', id, true));
      return !current;
    });
  }, [id]);
  return [isStarred, toggle];
}

// Runs the latest version of a save function shortly after the last change.
export function useDelayedSave(save: () => void, delayMs: number): { schedule: () => void; flush: () => void } {
  const latest = useRef(save);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  latest.current = save;
  const flush = useCallback(() => {
    if (timer.current === null) return;
    clearTimeout(timer.current);
    timer.current = null;
    latest.current();
  }, []);
  const schedule = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(flush, delayMs);
  }, [delayMs, flush]);
  useEffect(() => {
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [flush]);
  return { schedule, flush };
}
