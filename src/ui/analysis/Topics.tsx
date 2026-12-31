import { useState } from 'react';
import { percent, topicProgress } from '../../analysis/progress';
import type { TopicProgress } from '../../analysis/types';
import type { CatalogTask } from '../../cses/types';
import { Notice, Split, SplitLegend } from '../common';
import { writeAddress, type StatusFilter } from '../list/filters';

type TopicSort = 'cses' | 'left' | 'most' | 'least';

const SORT_LABELS: Record<TopicSort, string> = { cses: 'CSES order', left: 'Most left', most: 'Most done', least: 'Least done' };

const share = ({ solved, total }: TopicProgress): number => solved / total;

const COMPARE: Record<Exclude<TopicSort, 'cses'>, (a: TopicProgress, b: TopicProgress) => number> = {
  left: (a, b) => b.total - b.solved - (a.total - a.solved),
  most: (a, b) => share(b) - share(a),
  least: (a, b) => share(a) - share(b),
};

export function Topics({ tasks, isHidden }: { tasks: CatalogTask[]; isHidden: boolean }) {
  const [sort, setSort] = useState<TopicSort>('cses');
  const [isShownAnyway, setShownAnyway] = useState(false);
  const topics = topicProgress(tasks);
  if (sort !== 'cses') topics.sort(COMPARE[sort]);

  // While topics are hidden, the links stay out too: they would show which problems belong to a topic.
  const count = (value: number, section: string, status: StatusFilter) =>
    value > 0 && !isHidden ? <a href={writeAddress('problems', { section, status })}>{value}</a> : <span className={value ? '' : 'muted'}>{value}</span>;

  return (
    <section className="stack">
      <div className="row spread">
        <h2>Topics</h2>
        {(!isHidden || isShownAnyway) && (
          <select aria-label="Sort topics by" value={sort} onChange={(event) => setSort(event.target.value as TopicSort)}>
            {Object.entries(SORT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        )}
      </div>
      {isHidden && !isShownAnyway ? (
        <Notice>
          Topic names are hidden in your settings.{' '}
          <button className="link" onClick={() => setShownAnyway(true)}>
            Show them on this page
          </button>
        </Notice>
      ) : (
        <>
          <div className="row spread">
            <SplitLegend />
            {!isHidden && <p className="muted small">Select a topic or a number to open those problems.</p>}
          </div>
          <table className="problems topics">
            <thead>
              <tr>
                <th>Topic</th>
                <th className="number">Solved</th>
                <th className="number wide-only">Tried</th>
                <th className="number">Left</th>
                <th className="number">Done</th>
              </tr>
            </thead>
            <tbody>
              {topics.map((topic) => (
                <tr key={topic.section}>
                  <td>
                    <div className="topic">
                      {isHidden ? <span>{topic.section}</span> : <a href={writeAddress('problems', { section: topic.section })}>{topic.section}</a>}
                      <Split {...topic} />
                    </div>
                  </td>
                  <td className="number">
                    {count(topic.solved, topic.section, 'solved')}
                    <span className="muted"> of {topic.total}</span>
                  </td>
                  <td className="number wide-only">{count(topic.tried, topic.section, 'attempted')}</td>
                  <td className="number">{count(topic.total - topic.solved, topic.section, 'left')}</td>
                  <td className="number">{percent(topic.solved, topic.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
