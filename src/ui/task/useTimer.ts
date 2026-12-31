import { useCallback, useEffect, useRef, useState } from 'react';
import { EMPTY_TIMER } from '../../storage/constants';
import { readItem, writeItem } from '../../storage/store';
import type { Timer } from '../../storage/types';

const SAVE_EVERY_SECONDS = 5;

export interface TimerControl {
  timer: Timer;
  start: () => void;
  pause: () => void;
  reset: () => void;
}

// Counts only while the tab is visible.
export function useTimer(taskId: string): TimerControl {
  const [timer, setTimer] = useState(EMPTY_TIMER);
  const latest = useRef(timer);

  const update = useCallback(
    (next: Timer, isSaved: boolean) => {
      latest.current = next;
      setTimer(next);
      if (isSaved) void writeItem('timer', taskId, next);
    },
    [taskId],
  );

  useEffect(() => void readItem('timer', taskId).then((found) => found && update(found, false)), [taskId, update]);

  useEffect(() => {
    if (!timer.isRunning) return;
    const tick = setInterval(() => {
      if (document.hidden) return;
      const seconds = latest.current.seconds + 1;
      update({ seconds, isRunning: true }, seconds % SAVE_EVERY_SECONDS === 0);
    }, 1000);
    return () => clearInterval(tick);
  }, [timer.isRunning, update]);

  return {
    timer,
    start: useCallback(() => update({ ...latest.current, isRunning: true }, true), [update]),
    pause: useCallback(() => update({ ...latest.current, isRunning: false }, true), [update]),
    reset: useCallback(() => update(EMPTY_TIMER, true), [update]),
  };
}
