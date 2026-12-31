import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { countProgress, topicProgress } from '../../analysis/progress';
import type { TopicProgress } from '../../analysis/types';
import type { CatalogTask, TaskStatus } from '../../cses/types';
import { askBackground } from '../../github/askBackground';
import { readAll, removeItem, writeItem } from '../../storage/store';
import type { Timer } from '../../storage/types';
import { countOf, formatTime, Icon, Mark, Notice, Split } from '../common';
import { BulkPush } from './BulkPush';
import { PdfCard } from './PdfCard';
import { applyFilters, SORT_LABELS, START_FILTERS, STATUS_HINTS, STATUS_LABELS, STATUS_MARKS, writeAddress, type Filters, type SortOrder, type StatusFilter } from './filters';

const STATUS_TEXT: Record<TaskStatus, string> = { solved: 'Solved', attempted: 'Tried, not solved', none: 'Not tried', unknown: 'Not known' };

interface Props {
  tasks: CatalogTask[];
  isLoggedIn: boolean;
  hideTopics: boolean;
  filters: Filters;
  streak: number;
  onChange: (filters: Filters) => void;
}

const openTopicPdf = (section: string) => void askBackground({ type: 'open-pdf', scope: { kind: 'topic', value: section } });

const Overview = ({ tasks, isLoggedIn, streak }: { tasks: CatalogTask[]; isLoggedIn: boolean; streak: number }) => {
  const { solved, tried, total } = countProgress(tasks);
  if (!isLoggedIn) {
    return (
      <section className="stack" style={{ gap: 8 }}>
        <p>Log in to see your progress.</p>
        <div>
          <a className="button primary" href="/login">
            Log in to CSES
          </a>
        </div>
      </section>
    );
  }
  return (
    <section className="stack" style={{ gap: 10 }}>
      <div className="row spread" style={{ alignItems: 'baseline' }}>
        <p>
          <span className="big">{solved}</span> of {total} solved
        </p>
        <p className="muted">{total - solved} left</p>
      </div>
      <Split solved={solved} tried={tried} total={total} />
      <a className="shortcut" href={writeAddress('analysis')}>
        <span className="badge orange">
          <Icon name="chart" />
        </span>
        <span className="grow">
          <strong>My analysis</strong>
          {streak > 0 ? (
            <span className="streak small">
              <Icon name="flame" /> {countOf(streak, 'day')} in a row
            </span>
          ) : (
            <span className="muted small">Your year and topics</span>
          )}
        </span>
        <Icon name="chevron" />
      </a>
      {solved > 0 && <PdfCard solved={solved} />}
    </section>
  );
};

const TopicLinks = ({ topics, isLoggedIn, picked, onPick }: { topics: TopicProgress[]; isLoggedIn: boolean; picked: string; onPick: (section: string) => void }) => (
  <nav className="topic-links" aria-label="Topics">
    <button aria-pressed={picked === ''} onClick={() => onPick('')}>
      All topics
    </button>
    {topics.map(({ section, solved, total }) => (
      <button key={section} className={isLoggedIn && solved === total ? 'done' : ''} aria-pressed={picked === section} onClick={() => onPick(section)}>
        <span className="grow">{section}</span>
        <span className="number">{isLoggedIn ? `${solved} / ${total}` : total}</span>
      </button>
    ))}
  </nav>
);

export function ProblemsTab({ tasks, isLoggedIn, hideTopics, filters, streak, onChange }: Props) {
  const [stars, setStars] = useState(new Set<string>());
  const [timers, setTimers] = useState(new Map<string, Timer>());
  const topics = useMemo(() => topicProgress(tasks), [tasks]);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void readAll('star').then((found) => setStars(new Set(found.keys())));
    void readAll('timer').then(setTimers);
  }, [tasks]);

  // A shorter list is shown from its first row, also when the filter was changed far down the page.
  useLayoutEffect(() => {
    if (list.current && list.current.getBoundingClientRect().top < 0) list.current.scrollIntoView();
  }, [filters]);

  const change = (part: Partial<Filters>) => onChange({ ...filters, ...part });
  // The CSES order groups problems by topic, which would give a hidden topic away.
  const sort = hideTopics && filters.sort === 'cses' ? 'name' : filters.sort;
  const section = hideTopics ? '' : filters.section;
  const count = (status: StatusFilter) => applyFilters(tasks, { ...filters, section, status }, stars).length;
  const shown = applyFilters(tasks, { ...filters, sort, section }, stars);
  const isGrouped = sort === 'cses';
  const isFiltered = filters.search !== '' || section !== '' || filters.status !== 'all' || filters.isStarredOnly;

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
    const isStarred = stars.has(task.id);
    const seconds = timers.get(task.id)?.seconds ?? 0;
    return (
      <tr key={task.id} className={task.status}>
        <td className="tight">
          <span role="img" aria-label={STATUS_TEXT[task.status]} title={STATUS_TEXT[task.status]}>
            <Mark status={task.status} />
          </span>
        </td>
        <td className="name">
          <a href={`/problemset/task/${task.id}`}>{task.name}</a>
        </td>
        {!hideTopics && !isGrouped && <td className="wide-only muted">{task.section}</td>}
        <td className="number wide-only">
          {seconds > 0 && (
            <span className="time" title="Your time">
              <Icon name="clock" /> {formatTime(seconds)}
            </span>
          )}
        </td>
        <td className="number muted">{task.solvedBy?.toLocaleString() ?? ''}</td>
        <td className="tight">
          <button className={`icon plain star ${isStarred ? 'on' : ''}`} onClick={() => toggleStar(task.id)} aria-pressed={isStarred} aria-label={`Star ${task.name}`}>
            <Icon name="star" isFilled={isStarred} />
          </button>
        </td>
      </tr>
    );
  };

  return (
    <div className="board">
      <div ref={list}>
        <div className="stack filters" style={{ gap: 8 }}>
          <div className="row">
            <input className="grow" type="search" placeholder="Search by name or number" aria-label="Search problems" style={{ flexBasis: 200 }} value={filters.search} onChange={(event) => change({ search: event.target.value })} />
            {!hideTopics && (
              <select className="narrow-only" aria-label="Topic" value={section} onChange={(event) => change({ section: event.target.value })}>
                <option value="">All topics</option>
                {topics.map((topic) => (
                  <option key={topic.section}>{topic.section}</option>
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
          <div className="row choices">
            {isLoggedIn &&
              (Object.keys(STATUS_LABELS) as StatusFilter[]).map((status) => (
                <button key={status} className="chip" aria-pressed={filters.status === status} title={STATUS_HINTS[status]} onClick={() => change({ status })}>
                  {STATUS_MARKS[status] && <Mark status={STATUS_MARKS[status]} />}
                  {STATUS_LABELS[status]} <strong>{count(status)}</strong>
                </button>
              ))}
            {isFiltered && (
              <button className="chip soft" aria-label="Clear all filters" title="Clear all filters" onClick={() => onChange({ ...START_FILTERS, sort: filters.sort })}>
                <Icon name="cross" /> Clear
              </button>
            )}
            <p className="hidden-text" role="status">
              {countOf(shown.length, 'problem')}
            </p>
          </div>
        </div>
        {shown.length === 0 ? (
          <Notice>No problem matches these filters.</Notice>
        ) : (
          <table className="tasks">
            <thead>
              <tr>
                <th className="tight">
                  <span className="hidden-text">Status</span>
                </th>
                <th>Problem</th>
                {!hideTopics && !isGrouped && <th className="wide-only">Topic</th>}
                <th className="wide-only">
                  <span className="hidden-text">Your time</span>
                </th>
                <th className="number">Solved by</th>
                <th className="tight">
                  <span className="hidden-text">Star</span>
                </th>
              </tr>
            </thead>
            {isGrouped ? (
              topics.map((topic) => {
                const own = shown.filter((task) => task.section === topic.section);
                return own.length === 0 ? null : (
                  <tbody key={topic.section}>
                    <tr className="group">
                      <th colSpan={5} scope="rowgroup">
                        <div className="row spread">
                          <h3>{topic.section}</h3>
                          <span className="row">
                            {isLoggedIn ? (
                              <span className="muted">
                                {topic.solved} of {topic.total}
                                <span className="wide-only"> solved</span>
                              </span>
                            ) : (
                              <span className="muted">{countOf(topic.total, 'problem')}</span>
                            )}
                            {isLoggedIn && topic.solved > 0 && (
                              <button className="chip" aria-label={`${topic.section}: PDF of the solved problems`} title="Questions and solutions of this topic as PDF" onClick={() => openTopicPdf(topic.section)}>
                                <Icon name="download" /> PDF
                              </button>
                            )}
                          </span>
                        </div>
                      </th>
                    </tr>
                    {own.map(row)}
                  </tbody>
                );
              })
            ) : (
              <tbody>{shown.map(row)}</tbody>
            )}
          </table>
        )}
      </div>
      <aside className="side">
        <Overview tasks={tasks} isLoggedIn={isLoggedIn} streak={streak} />
        {!hideTopics && <TopicLinks topics={topics} isLoggedIn={isLoggedIn} picked={section} onPick={(picked) => change({ section: picked })} />}
        {isLoggedIn && <BulkPush tasks={tasks} />}
      </aside>
    </div>
  );
}
