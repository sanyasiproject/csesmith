import { useMemo, useState } from 'react';
import { countPerGroup, currentStreak, findSolves, groupPerDay, listSubmissions, longestStreak } from '../../analysis/activity';
import { LEVELS, MEASURE_LABELS, WEEKDAYS } from '../../analysis/constants';
import { dayOf, formatClock, formatDay, formatMonth, formatShortDay, monthsOf, periodsUpTo, weekdayOf } from '../../analysis/dates';
import { percent } from '../../analysis/progress';
import type { Day, Measure, Period, Submission } from '../../analysis/types';
import type { CatalogTask } from '../../cses/types';
import { countOf, Icon, Pill, Tile } from '../common';
import { Columns } from './Columns';
import { LoadPanel } from './LoadPanel';
import type { HistoryState } from './useHistory';
import { YearGraph } from './YearGraph';

const UNITS: Record<Measure, [one: string, many: string]> = { submissions: ['submission', 'submissions'], solved: ['problem solved', 'problems solved'] };
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const HOURS_PER_TICK = 3;

const clock = (hour: number): string => `${String(hour % 24).padStart(2, '0')}:00`;
const hourOf = (submittedAt: number): number => new Date(submittedAt).getHours();
const weekdayAt = (submittedAt: number): number => weekdayOf(dayOf(submittedAt));

interface Counted {
  name: string;
  submissions: number;
  solved: number;
}

const NumberTable = ({ title, rows }: { title: string; rows: Counted[] }) => (
  <table className="problems numbers">
    <thead>
      <tr>
        <th>{title}</th>
        <th className="number">Submissions</th>
        <th className="number">Solved</th>
      </tr>
    </thead>
    <tbody>
      {rows.map((row) => (
        <tr key={row.name}>
          <td>{row.name}</td>
          <td className="number">{row.submissions}</td>
          <td className="number">{row.solved}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

const DayPanel = ({ day, text, submissions, solves, names }: { day: Day; text: string; submissions: Submission[]; solves: Submission[]; names: Map<string, string> }) => (
  <section className="card stack" style={{ gap: 8 }} aria-live="polite">
    <div className="row spread">
      <h3>{formatDay(day)}</h3>
      <p className="muted">{text}</p>
    </div>
    {submissions.length > 0 && (
      <ol className="entries">
        {submissions.map((item) => (
          <li key={item.id}>
            <span className="clock">{formatClock(item.submittedAt)}</span>
            <a href={`/problemset/task/${item.taskId}`}>{names.get(item.taskId) ?? `Problem ${item.taskId}`}</a>
            <a href={`/problemset/result/${item.id}/`} title="Open this submission">
              <Pill tone={solves.includes(item) ? 'good' : 'plain'}>
                {solves.includes(item) ? 'Solved' : item.isAccepted ? 'Accepted again' : 'Not accepted'} <Icon name="chevron" />
              </Pill>
            </a>
          </li>
        ))}
      </ol>
    )}
  </section>
);

const Tiles = ({ all, submissions, solved, period, today }: { all: Submission[]; submissions: Submission[]; solved: Submission[]; period: Period; today: Day }) => {
  const days = groupPerDay(submissions);
  const everyDay = groupPerDay(all);
  const streak = currentStreak(everyDay.keys(), today);
  const longest = longestStreak(days.keys());
  // A first year that began in July is measured from July.
  const first = all[0] ? Math.max(period.from, dayOf(all[0].submittedAt)) : period.from;
  const length = period.to - first + 1;
  const perWeek = solved.length / Math.max(1, length / 7);
  return (
    <div className="tiles">
      {period.to === today && (
        <Tile icon="flame" color="orange" label="Streak now" value={countOf(streak, 'day')} note={everyDay.has(today) ? 'Today is counted' : streak ? 'Submit today to keep it' : 'Submit today to start one'} />
      )}
      <Tile
        icon="trophy"
        color="amber"
        label="Longest streak"
        value={countOf(longest?.length ?? 0, 'day')}
        note={!longest ? 'Days in a row with a submission' : longest.length === 1 ? formatShortDay(longest.from) : `${formatShortDay(longest.from)} to ${formatShortDay(longest.to)}`}
      />
      <Tile icon="calendar" color="blue" label="Active days" value={`${days.size} of ${length}`} note={`${percent(days.size, length)} of the days${first > period.from ? ` since ${formatShortDay(first)}` : ''}`} />
      <Tile icon="send" color="violet" label="Submissions" value={submissions.length.toLocaleString('en')} note={`${percent(submissions.filter((item) => item.isAccepted).length, submissions.length)} accepted`} />
      <Tile icon="check" color="green" label="Problems solved" value={solved.length.toLocaleString('en')} note={`${perWeek.toFixed(1)} a week`} />
    </div>
  );
};

export function Practice({ tasks, state }: { tasks: CatalogTask[]; state: HistoryState }) {
  const today = dayOf(Date.now());
  const [periodId, setPeriodId] = useState('recent');
  const [measure, setMeasure] = useState<Measure>('submissions');
  const [picked, setPicked] = useState<Day | null>(null);
  const names = useMemo(() => new Map(tasks.map((task) => [task.id, task.name])), [tasks]);
  const all = useMemo(() => listSubmissions(state.history ?? new Map()), [state.history]);
  const solves = useMemo(() => findSolves(all), [all]);

  const periods = periodsUpTo(today, all[0] ? dayOf(all[0].submittedAt) : today);
  const period = periods.find(({ id }) => id === periodId) ?? periods[0]!;
  const isInside = (day: Day) => day >= period.from && day <= period.to;
  const submissions = all.filter((item) => isInside(dayOf(item.submittedAt)));
  const solved = solves.filter((item) => isInside(dayOf(item.submittedAt)));
  const perDay = { submissions: groupPerDay(submissions), solved: groupPerDay(solved) };
  const countOn = (name: Measure, day: Day): number => perDay[name].get(day)?.length ?? 0;
  const lastDay = submissions.at(-1);
  const chosen = picked !== null && isInside(picked) ? picked : lastDay ? dayOf(lastDay.submittedAt) : null;

  const count = (names: string[], groupOf: (submittedAt: number) => number): Counted[] => {
    const tried = countPerGroup(submissions, names.length, groupOf);
    const done = countPerGroup(solved, names.length, groupOf);
    return names.map((name, index) => ({ name, submissions: tried[index]!, solved: done[index]! }));
  };
  const months = monthsOf(period).filter((month) => month.days.length > 0);
  const byMonth = count(months.map((month) => formatMonth(month.days[0]!)), (at) => months.findIndex((month) => month.days.includes(dayOf(at))));
  const byWeekday = count(WEEKDAYS, weekdayAt);
  const byHour = count(HOURS.map((hour) => `${clock(hour)} to ${clock(hour + 1)}`), hourOf);
  const tried = tasks.filter((task) => task.status === 'solved' || task.status === 'attempted');

  const describe = (day: Day): string => {
    const total = countOn('submissions', day);
    return total ? `${countOf(total, 'submission')}, ${countOn('solved', day)} solved` : 'No submissions';
  };
  const hoursOf = (day: Day): string => {
    const times = [...new Set((perDay.submissions.get(day) ?? []).map((item) => formatClock(item.submittedAt)))];
    return times.length > 1 ? `${times[0]} to ${times.at(-1)}` : (times[0] ?? '');
  };
  const titleOf = (group: string): string => `${MEASURE_LABELS[measure]} by ${group}`;

  return (
    <section className="stack">
      <div className="row spread">
        <h2>Your practice</h2>
        {all.length > 0 && (
          <div className="row">
            <select aria-label="Period" value={period.id} onChange={(event) => setPeriodId(event.target.value)}>
              {periods.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            <div className="switch" role="group" aria-label="Count">
              {(Object.keys(MEASURE_LABELS) as Measure[]).map((name) => (
                <button key={name} aria-pressed={measure === name} onClick={() => setMeasure(name)}>
                  {MEASURE_LABELS[name]}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <LoadPanel {...state} />
      {state.history && tried.length === 0 && <p className="muted">Submit your first solution, and your year graph starts here.</p>}
      {all.length > 0 && (
        <>
          <Tiles all={all} submissions={submissions} solved={solved} period={period} today={today} />
          <YearGraph period={period} countOn={(day) => countOn(measure, day)} levels={LEVELS[measure]} today={today} chosen={chosen} describe={describe} hoursOf={hoursOf} onChoose={setPicked} />
          {chosen === null ? <p className="muted">No submissions in this period.</p> : <DayPanel day={chosen} text={describe(chosen)} submissions={perDay.submissions.get(chosen) ?? []} solves={perDay.solved.get(chosen) ?? []} names={names} />}
          <div className="charts" style={{ marginTop: 16 }}>
            <Columns title={titleOf('month')} unit={UNITS[measure]} columns={byMonth.map((row, index) => ({ name: row.name, value: row[measure], tick: months[index]!.label.slice(0, 3) }))} describeTop={(name) => `Most in ${name}`} />
            <Columns title={titleOf('weekday')} unit={UNITS[measure]} columns={byWeekday.map((row) => ({ name: row.name, value: row[measure], tick: row.name.slice(0, 3) }))} describeTop={(name) => `Most on ${name}s`} />
            <Columns
              title={titleOf('hour')}
              unit={UNITS[measure]}
              columns={byHour.map((row, hour) => ({ name: row.name, value: row[measure], tick: hour % HOURS_PER_TICK === 0 ? String(hour).padStart(2, '0') : undefined }))}
              describeTop={(name) => `Most from ${name}`}
            />
          </div>
          <details>
            <summary>
              <Icon name="chevron" /> Show the numbers in tables
            </summary>
            <div className="charts" style={{ marginTop: 12 }}>
              <NumberTable title="Month" rows={byMonth} />
              <NumberTable title="Weekday" rows={byWeekday} />
              <NumberTable title="Time of day" rows={byHour} />
            </div>
          </details>
          <div className="row spread">
            <p className="muted small">Times are in your own time zone. CSES itself shows Finnish time.</p>
            {!state.queue.isRunning && (
              <button onClick={() => void state.queue.start(tried)} title="Use this after submitting from another computer">
                <Icon name="reset" /> Load everything again
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
