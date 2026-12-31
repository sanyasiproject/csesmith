import { useCallback, useEffect, useRef, useState } from 'react';
import { wait } from '../cses/api';
import { SELECTORS } from '../cses/constants';
import { DEFAULT_SETTINGS } from '../storage/constants';
import { readAll, readItem, readSettings, removeItem, watchItems, watchSettings, writeItem } from '../storage/store';
import type { Settings, Template } from '../storage/types';
import { messageOf } from './common';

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

// Changes made on the settings page show up here at once.
export function useSettings(): Settings {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  useEffect(() => {
    const load = () => void readSettings().then(setSettings);
    load();
    return watchSettings(load);
  }, []);
  return settings;
}

// All templates by id, sorted by name.
export function useTemplates(): Map<string, Template> {
  const [templates, setTemplates] = useState(new Map<string, Template>());
  useEffect(() => {
    const load = () => void readAll('template').then((found) => setTemplates(new Map([...found].sort(([, a], [, b]) => a.name.localeCompare(b.name)))));
    load();
    return watchItems('template', load);
  }, []);
  return templates;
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

const MAX_FAILURES_IN_A_ROW = 3;

export interface QueueState {
  isRunning: boolean;
  done: number;
  total: number;
  current: string;
  failures: string[];
}

export interface Queue<T> extends QueueState {
  start: (items: T[]) => Promise<void>;
  stop: () => void;
}

const IDLE: QueueState = { isRunning: false, done: 0, total: 0, current: '', failures: [] };

// Works through a list one item at a time, with a pause after each, so no site gets many requests at once.
export function useQueue<T extends { name: string }>(work: (item: T) => Promise<void>, gapMs: number): Queue<T> {
  const [state, setState] = useState(IDLE);
  const latest = useRef(work);
  const isBusy = useRef(false);
  const isStopped = useRef(false);
  latest.current = work;

  const start = useCallback(
    async (items: T[]) => {
      if (isBusy.current || items.length === 0) return;
      isBusy.current = true;
      isStopped.current = false;
      setState({ ...IDLE, isRunning: true, total: items.length });
      let inARow = 0;
      for (const item of items) {
        setState((now) => ({ ...now, current: item.name }));
        try {
          await latest.current(item);
          inARow = 0;
          setState((now) => ({ ...now, done: now.done + 1 }));
        } catch (error) {
          inARow++;
          setState((now) => ({ ...now, failures: [...now.failures, `${item.name}: ${messageOf(error)}`] }));
        }
        if (isStopped.current || inARow >= MAX_FAILURES_IN_A_ROW) break;
        await wait(gapMs);
      }
      isBusy.current = false;
      setState((now) => ({ ...now, isRunning: false, current: '' }));
    },
    [gapMs],
  );
  const stop = useCallback(() => void (isStopped.current = true), []);
  useEffect(() => stop, [stop]);
  return { ...state, start, stop };
}
