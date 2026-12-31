import type { ReactNode } from 'react';
import type { TaskStatus } from '../cses/types';

const PATHS = {
  play: 'M5 3.5v9l7-4.5z',
  star: 'M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z',
  close: 'M4 4l8 8M12 4l-8 8',
  plus: 'M8 3v10M3 8h10',
  settings: 'M2 4.5h7M12 4.5h2M2 11.5h2M7 11.5h7M10.5 3v3M5.5 10v3',
  pause: 'M5.5 3.5v9M10.5 3.5v9',
  reset: 'M13 8a5 5 0 1 1-1.6-3.7M13 2v3h-3',
  check: 'M3.5 8.5l3 3 6-7',
  cross: 'M4.5 4.5l7 7M11.5 4.5l-7 7',
  flame: 'M8.2 1.8c.3 2.7 3.6 3.9 3.6 7.5a3.8 3.8 0 0 1-7.6 0c0-1.5.7-2.5 1.5-3.3.2 1 .7 1.5 1.3 1.7-.3-2 .2-4.4 1.2-5.9z',
  trophy: 'M5 2.5h6v4a3 3 0 0 1-6 0zM5 3.8H2.7c0 2 .8 3 2.5 3.2M11 3.8h2.3c0 2-.8 3-2.5 3.2M8 9.5v2.5M5.5 13.5h5',
  calendar: 'M2.8 4h10.4v9.2H2.8zM2.8 7h10.4M5.5 2.5v2.8M10.5 2.5v2.8',
  send: 'M8 10.5V2.8M4.8 6L8 2.8 11.2 6M2.8 10.5v2.7h10.4v-2.7',
  download: 'M8 2.5v7.7M4.8 7L8 10.2 11.2 7M2.8 10.5v2.7h10.4v-2.7',
  code: 'M5 4.5L1.8 8 5 11.5M11 4.5L14.2 8 11 11.5M9.2 3L6.8 13',
  chart: 'M3 13.5V8M8 13.5V2.5M13 13.5V5.5',
  list: 'M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01',
  chevron: 'M6 3.5L10.5 8 6 12.5',
  external: 'M6.5 3.5h6v6M12.5 3.5L4 12',
  clock: 'M8 2.2a5.8 5.8 0 1 0 0 11.6A5.8 5.8 0 0 0 8 2.2zM8 5v3.2l2 1.3',
};

export type IconName = keyof typeof PATHS;
export type Tone = 'plain' | 'good' | 'bad' | 'warn';

export const Icon = ({ name, isFilled = false }: { name: IconName; isFilled?: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill={isFilled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);

export const Notice = ({ tone = 'plain', children }: { tone?: Tone; children: ReactNode }) => (
  <div className={`notice ${tone}`} role={tone === 'bad' ? 'alert' : 'status'}>
    {children}
  </div>
);

export const Pill = ({ tone = 'plain', children }: { tone?: Tone; children: ReactNode }) => <span className={`pill ${tone}`}>{children}</span>;

export const Meter = ({ value, total }: { value: number; total: number }) => (
  <div className="meter" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuenow={value} aria-valuemax={total}>
    <span style={{ width: `${total ? (value / total) * 100 : 0}%` }} />
  </div>
);

export const Tile = ({ icon, color, label, value, note }: { icon: IconName; color: string; label: string; value: string; note: string }) => (
  <div className="tile">
    <span className={`badge ${color}`}>
      <Icon name={icon} />
    </span>
    <div>
      <p className="muted small">{label}</p>
      <p className="value">{value}</p>
      <p className="muted small">{note}</p>
    </div>
  </div>
);

// Rows and filter buttons share this mark, so the buttons also explain the colours.
export const Mark = ({ status }: { status: TaskStatus }) => (
  <span className={`status ${status}`}>
    {status === 'solved' && <Icon name="check" />}
    {status === 'attempted' && <Icon name="cross" />}
  </span>
);

// Solved, tried and not tried in one bar. The numbers always stand beside it as text.
export const Split = ({ solved, tried, total }: { solved: number; tried: number; total: number }) => (
  <div className="split" aria-hidden="true">
    {solved > 0 && <span className="solved" style={{ flexGrow: solved }} />}
    {tried > 0 && <span className="tried" style={{ flexGrow: tried }} />}
    {total > solved + tried && <span style={{ flexGrow: total - solved - tried }} />}
  </div>
);

export const SplitLegend = () => (
  <ul className="legend small muted">
    <li>
      <span className="key solved" /> Solved
    </li>
    <li>
      <span className="key tried" /> Tried, not solved
    </li>
    <li>
      <span className="key" /> Not tried
    </li>
  </ul>
);

export const countOf = (count: number, one: string, many = `${one}s`): string => `${count.toLocaleString('en')} ${count === 1 ? one : many}`;

export function formatTime(seconds: number): string {
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  const [hours = 0, ...rest] = parts;
  return [...(hours ? [hours] : []), ...rest].map((part) => String(part).padStart(2, '0')).join(':');
}

const SHOWN_CHARACTERS = 4000;

export const shorten = (value: string): string =>
  value.length > SHOWN_CHARACTERS ? `${value.slice(0, SHOWN_CHARACTERS)}\n… ${value.length - SHOWN_CHARACTERS} more characters` : value;

export const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));
