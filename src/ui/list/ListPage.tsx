import { useEffect, useMemo, useState } from 'react';
import type { CatalogTask } from '../../cses/types';
import { BUG_LABELS } from '../../engine/constants';
import { askBackground } from '../../github/askBackground';
import { readAll, removeItem, writeItem } from '../../storage/store';
import type { FailureRecord, Timer } from '../../storage/types';
import { formatTime, Icon, Meter, Notice } from '../common';
import { usePageTheme, useSettings } from '../hooks';
import { BulkPush } from './BulkPush';
import { applyFilters, SORT_LABELS, STATUS_LABELS, successRate, type Filters, type SortOrder, type StatusFilter } from './filters';
import { findWeakAreas } from './weakAreas';

const START_FILTERS: Filters = { search: '', section: '', status: 'all', isStarredOnly: false, sort: 'cses' };
const STATUS_TEXT = { solved: 'Solved', attempted: 'Tried, not solved', none: 'Not tried', unknown: 'Not known' };

const Overview = ({ tasks, isLoggedIn }: { tasks: CatalogTask[]; isLoggedIn: boolean }) => {
  const solved = tasks.filter((task) => task.status === 'solved').length;
  return (
    <div className="stack" style={{ gap: 8 }}>
      <h3>Progress</h3>
      {isLoggedIn ? (
        <>
          <p>
            <span className="big">{solved}</span> of {tasks.length} solved
          </p>
          <Meter value={solved} total={tasks.length} />
        </>
      ) : (
        <p>
          <a href="/login">Log in to CSES</a> to see your progress.
        </p>
      )}
    </div>
  );
};

const Topics = ({ tasks, sections }: { tasks: CatalogTask[]; sections: string[] }) => (
  <details>
    <summary>Progress by topic</summary>
    <ul className="stack" style={{ gap: 6, marginTop: 8 }}>
      {sections.map((section) => {
        const all = tasks.filter((task) => task.section === section);
        const solved = all.filter((task) => task.status === 'solved').length;
        return (
          <li key={section} className="topic">
            <span>{section}</span>
            <Meter value={solved} total={all.length} />
            <span className="count">
              {solved}/{all.length}
            </span>
          </li>
        );
      })}
    </ul>
  </details>
);

const Weak = ({ failures, tasks }: { failures: FailureRecord[]; tasks: CatalogTask[] }) => {
  const weak = findWeakAreas(failures, tasks);
  return (
    <div className="stack" style={{ gap: 8 }}>
      <h3>Weak areas</h3>
      {failures.length === 0 ? (
        <p className="muted">Open a failed submission and guess the bug. Your weak topics will appear here.</p>
      ) : (
        <>
          <ul>
            {weak.topics.map(([section, count]) => (
              <li key={section} className="row spread">
                <span>{section}</span>
                <span className="muted">{count} failed</span>
              </li>
            ))}
            {weak.bugs.map(([bug, count]) => (
              <li key={bug} className="row spread">
                <span>{BUG_LABELS[bug]}</span>
                <span className="muted">found {count === 1 ? 'once' : `${count} times`}</span>
              </li>
            ))}
          </ul>
          {weak.guesses > 0 && (
            <p>
              Your first guess was right in {weak.rightGuesses} of {weak.guesses}.
            </p>
          )}
        </>
      )}
    </div>
  );
};

export function ListPage({ tasks, isLoggedIn }: { tasks: CatalogTask[]; isLoggedIn: boolean }) {
  const theme = usePageTheme();
  const { hideTopics } = useSettings();
  const [filters, setFilters] = useState(START_FILTERS);
  const [stars, setStars] = useState(new Set<string>());
  const [timers, setTimers] = useState(new Map<string, Timer>());
  const [failures, setFailures] = useState<FailureRecord[]>([]);
  const [isOriginal, setOriginal] = useState(false);
  const sections = useMemo(() => [...new Set(tasks.map((task) => task.section))], [tasks]);

  useEffect(() => {
    void readAll('star').then((found) => setStars(new Set(found.keys())));
    void readAll('timer').then(setTimers);
    void readAll('failure').then((found) => setFailures([...found.values()]));
  }, []);

  useEffect(() => void document.documentElement.classList.toggle('csesmith-original', isOriginal), [isOriginal]);

  const change = (part: Partial<Filters>) => setFilters((current) => ({ ...current, ...part }));
  // The CSES order groups problems by topic, which would give a hidden topic away.
  const sort = hideTopics && filters.sort === 'cses' ? 'name' : filters.sort;
  const shown = applyFilters(tasks, { ...filters, sort }, stars);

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

  if (isOriginal) {
    return (
      <div className="smith list stack" data-theme={theme}>
        <div>
          <button onClick={() => setOriginal(false)}>Back to CSESmith</button>
        </div>
      </div>
    );
  }

  return (
    <div className="smith list stack" data-theme={theme}>
      <div className="row">
        <h2 className="brand grow">CSESmith</h2>
        <button className="plain" onClick={() => setOriginal(true)}>
          Original list
        </button>
        <button className="plain" onClick={() => void askBackground({ type: 'open-settings' })}>
          <Icon name="settings" /> Settings
        </button>
      </div>
      <div className="overview">
        <div className="stack">
          <Overview tasks={tasks} isLoggedIn={isLoggedIn} />
          {isLoggedIn && !hideTopics && <Topics tasks={tasks} sections={sections} />}
        </div>
        <Weak failures={failures} tasks={tasks} />
        {isLoggedIn && <BulkPush tasks={tasks} />}
      </div>
      <div className="row">
        <input className="grow" type="search" placeholder="Search by name or number" aria-label="Search problems" style={{ flexBasis: 200 }} value={filters.search} onChange={(event) => change({ search: event.target.value })} />
        {!hideTopics && (
          <select aria-label="Topic" value={filters.section} onChange={(event) => change({ section: event.target.value })}>
            <option value="">All topics</option>
            {sections.map((section) => (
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
      <p className="muted small" role="status">
        {shown.length} {shown.length === 1 ? 'problem' : 'problems'}
      </p>
      {shown.length === 0 ? (
        <Notice>
          No problem matches.{' '}
          <button className="link" onClick={() => setFilters(START_FILTERS)}>
            Clear all filters
          </button>
        </Notice>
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
              {!hideTopics && <th className="wide-only">Topic</th>}
              <th className="number wide-only">Your time</th>
              <th className="number">Solved by</th>
              <th className="number wide-only">Success</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((task) => {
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
                    <div className={`dot ${task.status}`} role="img" aria-label={STATUS_TEXT[task.status]} title={STATUS_TEXT[task.status]} />
                  </td>
                  <td>
                    <a href={`/problemset/task/${task.id}`}>{task.name}</a>
                  </td>
                  {!hideTopics && <td className="wide-only muted">{task.section}</td>}
                  <td className="number wide-only">{seconds > 0 ? formatTime(seconds) : ''}</td>
                  <td className="number">{task.solvedBy?.toLocaleString() ?? ''}</td>
                  <td className="number wide-only">{rate === null ? '' : `${Math.round(rate * 100)}%`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
