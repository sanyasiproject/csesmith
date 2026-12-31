import type { KeyboardEvent, SyntheticEvent } from 'react';
import { formatDay, monthsOf, weekdayOf } from '../../analysis/dates';
import type { Day, Period } from '../../analysis/types';
import { useTip } from './useTip';

const MOVES: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 };

const startRow = (day: Day) => ({ gridRowStart: weekdayOf(day) + 1 });

interface Props {
  period: Period;
  countOn: (day: Day) => number;
  levels: number[];
  today: Day;
  chosen: Day | null;
  describe: (day: Day) => string;
  // The first and last submission time of a day.
  hoursOf: (day: Day) => string;
  onChoose: (day: Day) => void;
}

const Legend = ({ levels }: { levels: number[] }) => (
  <ul className="legend small muted">
    {[0, ...levels].map((from, index) => {
      const next = levels[index];
      return (
        <li key={from}>
          <span className={`heat level-${index}`} />
          {next === undefined ? `${from} or more` : next - from > 1 ? `${from}–${next - 1}` : from}
        </li>
      );
    })}
  </ul>
);

export function YearGraph({ period, countOn, levels, today, chosen, describe, hoursOf, onChoose }: Props) {
  const { frame, tip, show, hide } = useTip();
  // One stop for the Tab key; the arrow keys move from day to day.
  const tabStop = chosen ?? period.to;

  const point = (event: SyntheticEvent) => {
    const cell = (event.target as Element).closest<HTMLElement>('[data-day]');
    if (!cell) return hide();
    const day = Number(cell.dataset.day);
    show(cell, describe(day), ...[formatDay(day), hoursOf(day)].filter(Boolean));
  };

  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = MOVES[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const day = Number((event.target as HTMLElement).dataset.day) + step;
    event.currentTarget.querySelector<HTMLElement>(`[data-day="${Math.min(period.to, Math.max(period.from, day))}"]`)?.focus();
  };

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="year" ref={frame} role="group" aria-label={`${period.label}, one box for each day`} onKeyDown={move} onPointerOver={point} onPointerLeave={hide} onFocus={point} onBlur={hide}>
        {monthsOf(period).map(({ label, days, ahead }) => (
          <div key={label} className="month">
            <span className="small muted">{label}</span>
            <div className="days">
              {days.map((day, index) => {
                const count = countOn(day);
                return (
                  <button
                    key={day}
                    data-day={day}
                    className={`heat level-${levels.filter((from) => count >= from).length} ${day === today ? 'today' : ''}`}
                    style={index === 0 ? startRow(day) : undefined}
                    tabIndex={day === tabStop ? 0 : -1}
                    aria-pressed={day === chosen}
                    aria-label={`${formatDay(day)}: ${describe(day)}`}
                    onClick={() => onChoose(day)}
                  />
                );
              })}
              {ahead.map((day, index) => (
                <span key={day} className="heat ahead" style={index === 0 ? startRow(day) : undefined} />
              ))}
            </div>
          </div>
        ))}
        {tip}
      </div>
      <div className="row spread">
        <Legend levels={levels} />
        <p className="muted small">Each column is a week, Monday at the top.</p>
      </div>
    </div>
  );
}
