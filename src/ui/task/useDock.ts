import { useEffect, useState, type KeyboardEvent, type PointerEvent } from 'react';

const WIDTH_KEY = 'csesmith-width';
const CLOSED_KEY = 'csesmith-closed';
const STEP = 4;
const DOCKED_CLASS = 'csesmith-docked';

const clamp = (percent: number): number => Math.min(72, Math.max(32, percent));

export interface Dock {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  grip: object;
}

// Keeps the workspace beside the problem and makes room for it on the page.
export function useDock(): Dock {
  const [width, setWidth] = useState(() => clamp(Number(localStorage.getItem(WIDTH_KEY)) || 50));
  const [isOpen, setOpen] = useState(() => localStorage.getItem(CLOSED_KEY) !== 'yes');

  useEffect(() => {
    const page = document.documentElement;
    page.classList.toggle(DOCKED_CLASS, isOpen);
    page.style.setProperty('--csesmith-width', `${width}vw`);
    return () => page.classList.remove(DOCKED_CLASS);
  }, [isOpen, width]);

  const resize = (percent: number) => {
    const next = clamp(percent);
    setWidth(next);
    localStorage.setItem(WIDTH_KEY, String(next));
  };

  const show = (isShown: boolean) => () => {
    setOpen(isShown);
    localStorage.setItem(CLOSED_KEY, isShown ? 'no' : 'yes');
  };

  return {
    isOpen,
    open: show(true),
    close: show(false),
    grip: {
      role: 'separator',
      tabIndex: 0,
      'aria-orientation': 'vertical',
      'aria-label': 'Resize CSESmith',
      'aria-valuenow': Math.round(width),
      onPointerDown: (event: PointerEvent<HTMLElement>) => event.currentTarget.setPointerCapture(event.pointerId),
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) resize(100 - (event.clientX / window.innerWidth) * 100);
      },
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        if (event.key === 'ArrowLeft') resize(width + STEP);
        if (event.key === 'ArrowRight') resize(width - STEP);
      },
    },
  };
}
