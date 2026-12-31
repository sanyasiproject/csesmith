import type { Day, Month, Period } from './types';

const DAY_MS = 86_400_000;
const MONTHS_SHOWN = 12;

export const dayOf = (at: number): Day => {
  const date = new Date(at);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;
};

const firstDay = (year: number, month: number): Day => Date.UTC(year, month, 1) / DAY_MS;

const yearAndMonth = (day: Day): [year: number, month: number] => {
  const date = new Date(day * DAY_MS);
  return [date.getUTCFullYear(), date.getUTCMonth()];
};

// Monday is 0. The first of January 1970 was a Thursday.
export const weekdayOf = (day: Day): number => (day + 3) % 7;

const formatter = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' });
  return (day: Day): string => format.format(day * DAY_MS);
};

export const formatDay = formatter({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const formatShortDay = formatter({ day: 'numeric', month: 'short' });
export const formatMonth = formatter({ month: 'long', year: 'numeric' });
const formatMonthName = (day: Day): string => formatMonth(day).slice(0, 3);

const CLOCK = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
export const formatClock = (at: number): string => CLOCK.format(at);

export function periodsUpTo(today: Day, first: Day): Period[] {
  const [year, month] = yearAndMonth(today);
  const [firstYear] = yearAndMonth(first);
  const years = Array.from({ length: year - firstYear + 1 }, (_, index) => year - index);
  return [
    { id: 'recent', label: 'Last 12 months', from: firstDay(year, month - MONTHS_SHOWN + 1), to: today },
    ...years.map((name) => ({ id: String(name), label: String(name), from: firstDay(name, 0), to: Math.min(today, firstDay(name + 1, 0) - 1) })),
  ];
}

export function monthsOf({ from, to }: Period): Month[] {
  const [year, month] = yearAndMonth(from);
  return Array.from({ length: MONTHS_SHOWN }, (_, index) => {
    const start = firstDay(year, month + index);
    const all = Array.from({ length: firstDay(year, month + index + 1) - start }, (_, position) => start + position);
    const isNewYear = index > 0 && (month + index) % 12 === 0;
    return {
      label: isNewYear ? `${formatMonthName(start)} ${year + 1}` : formatMonthName(start),
      days: all.filter((day) => day <= to),
      ahead: all.filter((day) => day > to),
    };
  });
}
