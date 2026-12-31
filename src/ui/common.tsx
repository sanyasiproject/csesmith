import type { ReactNode } from 'react';

const PATHS = {
  play: 'M5 3.5v9l7-4.5z',
  star: 'M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z',
  close: 'M4 4l8 8M12 4l-8 8',
  plus: 'M8 3v10M3 8h10',
  settings: 'M2 4.5h7M12 4.5h2M2 11.5h2M7 11.5h7M10.5 3v3M5.5 10v3',
  pause: 'M5.5 3.5v9M10.5 3.5v9',
  reset: 'M13 8a5 5 0 1 1-1.6-3.7M13 2v3h-3',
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
  <div className="meter" aria-hidden="true">
    <span style={{ width: `${total ? (value / total) * 100 : 0}%` }} />
  </div>
);

export function formatTime(seconds: number): string {
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  const [hours = 0, ...rest] = parts;
  return [...(hours ? [hours] : []), ...rest].map((part) => String(part).padStart(2, '0')).join(':');
}

const SHOWN_CHARACTERS = 4000;

export const shorten = (value: string): string =>
  value.length > SHOWN_CHARACTERS ? `${value.slice(0, SHOWN_CHARACTERS)}\n… ${value.length - SHOWN_CHARACTERS} more characters` : value;

export const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));
