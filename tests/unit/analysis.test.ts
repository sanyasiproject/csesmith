import { beforeAll, describe, expect, it } from 'vitest';
import { countPerGroup, countTries, currentStreak, findSolves, groupPerDay, listSubmissions, longestStreak } from '../../src/analysis/activity';
import { dayOf, formatClock, formatDay, monthsOf, periodsUpTo, weekdayOf } from '../../src/analysis/dates';
import { isOutdated } from '../../src/analysis/history';
import { percent, topicProgress } from '../../src/analysis/progress';
import { parseTime } from '../../src/cses/parse';
import type { CatalogTask, TaskStatus } from '../../src/cses/types';
import type { StoredSubmission, TaskHistory } from '../../src/storage/types';
import { readAddress, START_FILTERS, writeAddress } from '../../src/ui/list/filters';

beforeAll(() => void (process.env.TZ = 'Asia/Kolkata'));

const at = (text: string): number => Date.parse(`${text}+05:30`);
const day = (text: string): number => dayOf(at(`${text}T12:00:00`));
const submission = (id: number, time: string, isAccepted = false): StoredSubmission => ({ id: String(id), submittedAt: at(time), isAccepted });
const history = (submissions: StoredSubmission[], isComplete = true): TaskHistory => ({ submissions, isComplete });
const task = (id: string, section: string, status: TaskStatus): CatalogTask => ({ id, name: id, section, status, solvedBy: 1, triedBy: 1 });

describe('times printed by CSES', () => {
  // Real contests: the page prints the first value, and its own script holds the second.
  it.each([
    ['2026-04-16 10:00:00', '2026-04-16T07:00:00Z'],
    ['2026-01-17 13:00:00', '2026-01-17T11:00:00Z'],
    ['2025-10-27 00:00:00', '2025-10-26T22:00:00Z'],
  ])('%s in Finland is %s', (shown, real) => expect(parseTime(shown)).toBe(Date.parse(real)));

  it('is right on both sides of a clock change', () => {
    expect(parseTime('2026-03-29 02:59:59')).toBe(Date.parse('2026-03-29T00:59:59Z'));
    expect(parseTime('2026-03-29 04:00:00')).toBe(Date.parse('2026-03-29T01:00:00Z'));
    expect(parseTime('2026-10-25 02:30:00')).toBe(Date.parse('2026-10-24T23:30:00Z'));
    expect(parseTime('2026-10-25 04:30:00')).toBe(Date.parse('2026-10-25T02:30:00Z'));
  });

  it('moves a late evening in Finland to the next day in India', () => {
    const time = parseTime('2026-07-07 22:15:00')!;
    expect([formatDay(dayOf(time)), formatClock(time)]).toEqual([formatDay(day('2026-07-08')), '00:45']);
  });

  it('says no to other text', () => expect(parseTime('yesterday')).toBeNull());
});

describe('periods and months', () => {
  const lengths = (today: string, id: string) => {
    const period = periodsUpTo(day(today), day('2024-05-01')).find((item) => item.id === id)!;
    return { period, months: monthsOf(period) };
  };

  it('offers the last 12 months and every year since the first submission', () => {
    expect(periodsUpTo(day('2027-01-15'), day('2025-06-01')).map(({ label }) => label)).toEqual(['Last 12 months', '2027', '2026', '2025']);
  });

  it('covers every day once and stops today', () => {
    const { period, months } = lengths('2027-01-15', 'recent');
    expect(months.map(({ label }) => label)).toEqual(['Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan 2027']);
    const days = months.flatMap((month) => month.days);
    expect(days).toEqual(Array.from({ length: period.to - period.from + 1 }, (_, index) => period.from + index));
    expect(days.at(-1)).toBe(day('2027-01-15'));
  });

  it('knows leap years and the months that have not come yet', () => {
    expect(lengths('2028-12-31', '2028').months.flatMap((month) => month.days)).toHaveLength(366);
    expect(lengths('2027-01-15', '2027').months.map((month) => month.days.length)).toEqual([15, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('starts the week on Monday', () => {
    expect([weekdayOf(day('2026-12-28')), weekdayOf(day('2027-01-03')), weekdayOf(day('2024-02-29'))]).toEqual([0, 6, 3]);
  });
});

describe('streaks', () => {
  const today = day('2027-01-02');
  it.each([
    ['nothing', [], 0, 0],
    ['only today', [0], 1, 1],
    ['nothing today yet', [-1, -2], 2, 2],
    ['a missed day', [-2, -3, -4], 0, 3],
    ['over New Year, in any order, days twice', [-1, 0, -2, -3, -3, 0], 4, 4],
    ['the longest one is old', [0, -10, -11, -12], 1, 3],
  ])('%s', (_, offsets, current, longest) => {
    const days = offsets.map((offset) => today + offset);
    expect([currentStreak(days, today), longestStreak(days)?.length ?? 0]).toEqual([current, longest]);
  });
});

describe('submissions', () => {
  const stored = new Map([
    ['1', history([submission(12, '2026-07-07T00:10:00', true), submission(11, '2026-07-06T23:50:00'), submission(13, '2026-07-08T10:00:00', true)])],
    ['2', history([submission(14, '2026-07-07T09:00:00')])],
    ['3', history([submission(15, '2026-07-07T10:00:00', true)])],
    ['4', history([])],
  ]);
  const all = listSubmissions(stored);

  it('puts them in order and finds the first solve of each problem', () => {
    expect(all.map(({ id }) => id)).toEqual(['11', '12', '14', '15', '13']);
    expect(findSolves(all).map(({ taskId, id }) => [taskId, id])).toEqual([['1', '12'], ['3', '15']]);
  });
  it('counts them per day and per hour', () => {
    expect([...groupPerDay(all)].map(([key, items]) => [key, items.length])).toEqual([[day('2026-07-06'), 1], [day('2026-07-07'), 3], [day('2026-07-08'), 1]]);
    const hours = countPerGroup(all, 24, (time) => new Date(time).getHours());
    expect([hours[0], hours[9], hours[10], hours[23]]).toEqual([1, 1, 2, 1]);
  });
  it('counts the tries until the first success only', () => {
    expect(countTries(stored)).toEqual([{ taskId: '1', tries: 2, isSolved: true }, { taskId: '2', tries: 1, isSolved: false }, { taskId: '3', tries: 1, isSolved: true }]);
  });
});

describe('what must be loaded again', () => {
  const accepted = submission(1, '2026-07-07T10:00:00', true);
  const failed = submission(2, '2026-07-07T10:00:00');
  it.each([
    ['never tried', 'none', undefined, false],
    ['logged out', 'unknown', undefined, false],
    ['tried, nothing stored', 'attempted', undefined, true],
    ['tried and stored', 'attempted', history([failed]), false],
    ['solved since then', 'solved', history([failed]), true],
    ['solved and stored', 'solved', history([failed, accepted]), false],
    ['something newer on CSES', 'solved', history([accepted], false), true],
  ] as const)('%s', (_, status, found, expected) => expect(isOutdated(task('1', 'A', status), found)).toBe(expected));
});

describe('progress', () => {
  it('counts each topic', () => {
    const tasks = [task('1', 'Graphs', 'solved'), task('2', 'Graphs', 'attempted'), task('3', 'Trees', 'none'), task('4', 'Graphs', 'none')];
    expect(topicProgress(tasks)).toEqual([{ section: 'Graphs', total: 3, solved: 1, tried: 1 }, { section: 'Trees', total: 1, solved: 0, tried: 0 }]);
  });
  it.each([[0, 400, '0%'], [1, 400, '<1%'], [123, 400, '31%'], [230, 400, '58%'], [399, 400, '99%'], [400, 400, '100%'], [0, 0, '0%']])('%i of %i is %s', (part, whole, text) => {
    expect(percent(part, whole)).toBe(text);
  });
});

describe('the address', () => {
  it('keeps the view and every filter', () => {
    const filters = { search: 'c++ & coins', section: 'Dynamic Programming', status: 'left', isStarredOnly: true, sort: 'hardest' } as const;
    expect(readAddress(writeAddress('problems', filters))).toEqual({ view: 'problems', filters });
    expect(writeAddress('problems')).toBe('#problems');
    expect(readAddress('#problems')).toEqual({ view: 'problems', filters: START_FILTERS });
    expect(readAddress(writeAddress('analysis'))).toEqual({ view: 'analysis', filters: null });
  });
  it('ignores what it does not know', () => {
    expect(readAddress('')).toEqual({ view: 'problems', filters: null });
    expect(readAddress('#other?status=left')).toEqual({ view: 'problems', filters: null });
    expect(readAddress('#problems?status=wrong&sort=toString').filters).toEqual(START_FILTERS);
  });
});
