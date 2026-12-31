import { useEffect, useMemo, useState } from 'react';
import { countProgress, percent, topicProgress } from '../../analysis/progress';
import type { TopicProgress } from '../../analysis/types';
import type { CatalogTask, TaskStatus } from '../../cses/types';
import { readAll, removeItem, writeItem } from '../../storage/store';
import type { Timer } from '../../storage/types';
import { countOf, formatTime, Icon, Notice, Split } from '../common';
import { BulkPush } from './BulkPush';
import { applyFilters, SORT_LABELS, START_FILTERS, STATUS_LABELS, successRate, writeAddress, type Filters, type SortOrder, type StatusFilter } from './filters';

const STATUS_TEXT: Record<TaskStatus, string> = { solved: 'Solved', attempted: 'Tried, not solved', none: 'Not tried', unknown: 'Not known' };

interface Props {
  tasks: CatalogTask[];
  isLoggedIn: boolean;
  hideTopics: boolean;
  filters: Filters;
  streak: number;
  onChange: (filters: Filters) => void;
}

const Overview = ({ tasks, isLoggedIn, streak }: { tasks: CatalogTask[]; isLoggedIn: boolean; streak: number }) => {
  const { solved, tried, total } = countProgress(tasks);
  return (
    <div className="card stack" style={{ gap: 8 }}>
      <h3>Progress</h3>
      {isLoggedIn ? (
        <>
          <div className="row spread" style={{ alignItems: 'baseline' }}>
            <p>
              <span className="big">{solved}</span> of {total} solved
            </p>
            <p className="muted">
              {percent(solved, total)} done, {total - solved} left
            </p>
          </div>
          <Split solved={solved} tried={tried} total={total} />
          <div className="row spread">
            <a href={writeAddress('analysis')}>See your analysis</a>
            {streak > 0 && (
              <span className="streak">
                <Icon name="flame" /> {countOf(streak, 'day')} in a row
              </span>
            )}
          </div>
        </>
      ) : (
        <p>
          <a href="/login">Log in to CSES</a> to see your progress.
        </p>
      )}
    </div>
  );
};

const Status = ({ status }: { status: TaskStatus }) => (
  <span className={`status ${status}`} role="img" aria-label={STATUS_TEXT[status]} title={STATUS_TEXT[status]}>
    {status === 'solved' && <Icon name="check" />}
    {status === 'attempted' && <Icon name="cross" />}
  </span>
);

const TopicHeading = ({ topic, isLoggedIn }: { topic: TopicProgress; isLoggedIn: boolean }) => (
  <tr className="group">
    <th colSpan={6} scope="rowgroup">
      <div className="topic">
        <span>{topic.section}</span>
        {isLoggedIn && <Split {...topic} />}
        <span className="muted">{isLoggedIn ? `${topic.solved} of ${topic.total} solved, ${topic.total - topic.solved} left` : countOf(topic.total, 'problem')}</span>
      </div>
    </th>
  </tr>
);

export function ProblemsTab({ tasks, isLoggedIn, hideTopics, filters, streak, onChange }: Props) {
  const [stars, setStars] = useState(new Set<string>());
  const [timers, setTimers] = useState(new Map<string, Timer>());
  const topics = useMemo(() => topicProgress(tasks), [tasks]);

  useEffect(() => {
    void readAll('star').then((found) => setStars(new Set(found.keys())));
    void readAll('timer').then(setTimers);
  }, [tasks]);

  const change = (part: Partial<Filters>) => onChange({ ...filters, ...part });
  // The CSES order groups problems by topic, which would give a hidden topic away.
  const sort = hideTopics && filters.sort === 'cses' ? 'name' : filters.sort;
  const shown = applyFilters(tasks, { ...filters, sort, section: hideTopics ? '' : filters.section }, stars);
  const solved = shown.filter((task) => task.status === 'solved').length;
  const isGrouped = sort === 'cses';
  const isFiltered = filters.search !== '' || (filters.section !== '' && !hideTopics) || filters.status !== 'all' || filters.isStarredOnly;

  const toggleStar = (id: string) => {
    const isStarred = stars.has(id);
    void (isStarred ? removeItem('star', id) : writeItem('star', id, true));
    setStars((current) => {
      const next = new Set(current);
      if (isStarred) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const row = (task: CatalogTask) => {
    const rate = successRate(task);
    const isStarred = stars.has(task.id);
    const seconds = timers.get(task.id)?.seconds ?? 0;
    return (
      <tr key={task.id}>
        <td className="tight">
          <button className={`icon plain ${isStarred ? 'on' : ''}`} onClick={() => toggleStar(task.id)} aria-pressed={isStarred} aria-label={`Star ${task.name}`}>
            <Icon name="star" isFilled={isStarred} />
          </button>
        </td>
        <td className="tight">
          <Status status={task.status} />
        </td>
        <td>
          <a href={`/problemset/task/${task.id}`}>{task.name}</a>
        </td>
        {!hideTopics && !isGrouped && <td className="wide-only muted">{task.section}</td>}
        <td className="number wide-only">{seconds > 0 ? formatTime(seconds) : ''}</td>
        <td className="number">{task.solvedBy?.toLocaleString() ?? ''}</td>
        <td className="number wide-only">{rate === null ? '' : `${Math.round(rate * 100)}%`}</td>
      </tr>
    );
  };

  return (
    <>
      <div className="overview">
        <Overview tasks={tasks} isLoggedIn={isLoggedIn} streak={streak} />
        {isLoggedIn && (
          <div className="card">
            <BulkPush tasks={tasks} />
          </div>
        )}
      </div>
      <div className="stack filters" style={{ gap: 8 }}>
        <div className="row">
          <input className="grow" type="search" placeholder="Search by name or number" aria-label="Search problems" style={{ flexBasis: 200 }} value={filters.search} onChange={(event) => change({ search: event.target.value })} />
          {!hideTopics && (
            <select aria-label="Topic" value={filters.section} onChange={(event) => change({ section: event.target.value })}>
              <option value="">All topics</option>
              {topics.map(({ section }) => (
                <option key={section}>{section}</option>
              ))}
            </select>
          )}
          {isLoggedIn && (
            <select aria-label="Status" value={filters.status} onChange={(event) => change({ status: event.target.value as StatusFilter })}>
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
          <select aria-label="Sort by" value={sort} onChange={(event) => change({ sort: event.target.value as SortOrder })}>
            {Object.entries(SORT_LABELS)
              .filter(([value]) => !(hideTopics && value === 'cses'))
              .map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
          </select>
          <label className="check">
            <input type="checkbox" checked={filters.isStarredOnly} onChange={(event) => change({ isStarredOnly: event.target.checked })} />
            Starred only
          </label>
        </div>
        <div className="row small">
          <p className="muted" role="status">
            {countOf(shown.length, 'problem')}
            {isLoggedIn && filters.status === 'all' && shown.length > 0 && `: ${solved} solved, ${shown.length - solved} left`}
          </p>
          {isFiltered && (
            <button className="link" onClick={() => onChange({ ...START_FILTERS, sort: filters.sort })}>
              Clear all filters
            </button>
          )}
        </div>
      </div>
      {shown.length === 0 ? (
        <Notice>No problem matches these filters.</Notice>
      ) : (
        <table className="problems">
          <thead>
            <tr>
              <th className="tight">
                <span className="hidden-text">Star</span>
              </th>
              <th className="tight">
                <span className="hidden-text">Status</span>
              </th>
              <th>Problem</th>
              {!hideTopics && !isGrouped && <th className="wide-only">Topic</th>}
              <th className="number wide-only">Your time</th>
              <th className="number">Solved by</th>
              <th className="number wide-only">Success</th>
            </tr>
          </thead>
          {isGrouped ? (
            topics.map((topic) => {
              const own = shown.filter((task) => task.section === topic.section);
              return own.length === 0 ? null : (
                <tbody key={topic.section}>
                  <TopicHeading topic={topic} isLoggedIn={isLoggedIn} />
                  {own.map(row)}
                </tbody>
              );
            })
          ) : (
            <tbody>{shown.map(row)}</tbody>
          )}
        </table>
      )}
    </>
  );
}
