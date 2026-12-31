import { useCallback, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';

interface Tip {
  value: string;
  labels: string[];
  left: number;
  top: number;
}

export interface TipTools {
  frame: RefObject<HTMLDivElement | null>;
  tip: ReactNode;
  show: (target: Element, value: string, ...labels: string[]) => void;
  hide: () => void;
}

// A small box above a chart mark. It repeats what the page also shows as text or in a table.
export function useTip(): TipTools {
  const frame = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState<Tip | null>(null);
  const show = useCallback((target: Element, value: string, ...labels: string[]) => {
    if (!frame.current) return;
    const area = frame.current.getBoundingClientRect();
    const mark = target.getBoundingClientRect();
    setCurrent({ value, labels, left: mark.left + mark.width / 2 - area.left, top: mark.top - area.top });
  }, []);
  const hide = useCallback(() => setCurrent(null), []);
  const tip = current && (
    <div className="tip" style={{ '--left': `${current.left}px`, top: current.top } as CSSProperties} aria-hidden="true">
      <strong>{current.value}</strong>
      {current.labels.map((label) => (
        <span key={label}>{label}</span>
      ))}
    </div>
  );
  return { frame, tip, show, hide };
}
