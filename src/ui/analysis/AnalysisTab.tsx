import { useMemo } from 'react';
import { findSolves, listSubmissions } from '../../analysis/activity';
import { PACE_MAX_DAYS, PACE_WEEKS } from '../../analysis/constants';
import { dayOf, formatMonth } from '../../analysis/dates';
import { countProgress, percent } from '../../analysis/progress';
import type { CatalogTask } from '../../cses/types';
import { Mark, Split } from '../common';
import { STATUS_HINTS, STATUS_LABELS, STATUS_MARKS, writeAddress, type StatusFilter } from '../list/filters';
import { Practice } from './Practice';
import { Solving } from './Solving';
import { Topics } from './Topics';
import type { HistoryState } from './useHistory';

// When the last problem would be solved, if the last weeks go on like this.
function usePace({ history, isComplete }: HistoryState, left: number): string {
  return useMemo(() => {
    if (!history || !isComplete || left === 0) return '';
    const today = dayOf(Date.now());
    const recent = findSolves(listSubmissions(history)).filter((item) => dayOf(item.submittedAt) > today - PACE_WEEKS * 7).length;
    if (recent === 0) return '';
    const days = Math.ceil((left / recent) * PACE_WEEKS * 7);
    const end = days > PACE_MAX_DAYS ? '' : ` At this pace you would finish the other ${left} around ${formatMonth(today + days)}.`;
    return `In the last ${PACE_WEEKS} weeks you solved ${recent}.${end}`;
  }, [history, isComplete, left]);
}

const Overall = ({ tasks, state }: { tasks: CatalogTask[]; state: HistoryState }) => {
  const { solved, tried, total } = countProgress(tasks);
  const pace = usePace(state, total - solved);
  const counts: Partial<Record<StatusFilter, number>> = { solved, attempted: tried, todo: total - solved - tried };
  return (
    <section className="card stack">
      <div className="row spread" style={{ alignItems: 'flex-end' }}>
        <p>
          <span className="hero">{solved}</span> of {total} problems solved
        </p>
        <p>
          <strong>{percent(solved, total)}</strong> done, <strong>{total - solved}</strong> left
        </p>
      </div>
      <Split solved={solved} tried={tried} total={total} />
      <div className="row choices">
        {(Object.keys(counts) as StatusFilter[]).map((status) => (
          <a key={status} className="button chip" href={writeAddress('problems', { status })} title={STATUS_HINTS[status]}>
            <Mark status={STATUS_MARKS[status] ?? 'none'} /> {STATUS_LABELS[status]} <strong>{counts[status]}</strong>
          </a>
        ))}
      </div>
      {pace && <p className="muted">{pace}</p>}
    </section>
  );
};

export function AnalysisTab({ tasks, isLoggedIn, hideTopics, state }: { tasks: CatalogTask[]; isLoggedIn: boolean; hideTopics: boolean; state: HistoryState }) {
  if (!isLoggedIn) {
    return (
      <section className="card stack">
        <p>Log in to see your analysis.</p>
        <div>
          <a className="button primary" href="/login">
            Log in to CSES
          </a>
        </div>
      </section>
    );
  }
  return (
    <div className="stack parts">
      <Overall tasks={tasks} state={state} />
      <Practice tasks={tasks} state={state} />
      <Topics tasks={tasks} isHidden={hideTopics} />
      <Solving tasks={tasks} history={state.history} hideTopics={hideTopics} />
    </div>
  );
}
