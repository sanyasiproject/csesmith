import { useEffect, useState } from 'react';
import { countTries } from '../../analysis/activity';
import { findWeakAreas, percent } from '../../analysis/progress';
import type { CatalogTask } from '../../cses/types';
import { BUG_LABELS } from '../../engine/constants';
import { readAll } from '../../storage/store';
import type { FailureRecord, TaskHistory } from '../../storage/types';
import { countOf } from '../common';

const MOST_TRIES_SHOWN = 5;

const Tries = ({ tasks, history }: { tasks: CatalogTask[]; history: Map<string, TaskHistory> }) => {
  const names = new Map(tasks.map((task) => [task.id, task.name]));
  const tries = countTries(history);
  const solved = tries.filter((task) => task.isSolved);
  const atOnce = solved.filter((task) => task.tries === 1).length;
  const average = solved.reduce((sum, task) => sum + task.tries, 0) / solved.length;
  const most = tries.filter((task) => task.tries > 1).sort((a, b) => b.tries - a.tries).slice(0, MOST_TRIES_SHOWN);
  return (
    <>
      <div className="card stack" style={{ gap: 8 }}>
        <h3>First try</h3>
        {solved.length === 0 ? (
          <p className="muted">Solve a problem to see this.</p>
        ) : (
          <>
            <p>
              <span className="big">{percent(atOnce, solved.length)}</span> passed at once
            </p>
            <p className="muted">
              {atOnce} of {countOf(solved.length, 'solved problem')}. On average you need {average.toFixed(1)} submissions.
            </p>
          </>
        )}
      </div>
      <div className="card stack" style={{ gap: 8 }}>
        <h3>Took the most tries</h3>
        {most.length === 0 ? (
          <p className="muted">No problem took more than one try.</p>
        ) : (
          <ul className="ranking">
            {most.map(({ taskId, tries: count, isSolved }) => (
              <li key={taskId} className="row spread">
                <a href={`/problemset/task/${taskId}`}>{names.get(taskId) ?? `Problem ${taskId}`}</a>
                <span className="muted">
                  {count} tries{!isSolved && ', not solved'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
};

const Weak = ({ failures, tasks, hideTopics }: { failures: FailureRecord[]; tasks: CatalogTask[]; hideTopics: boolean }) => {
  const weak = findWeakAreas(failures, tasks);
  return (
    <div className="card stack" style={{ gap: 8 }}>
      <h3>Weak areas</h3>
      {failures.length === 0 ? (
        <p className="muted">Open a failed submission and guess the bug. Your weak topics will appear here.</p>
      ) : (
        <>
          <ul>
            {!hideTopics &&
              weak.topics.map(([section, count]) => (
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

export function Solving({ tasks, history, hideTopics }: { tasks: CatalogTask[]; history: Map<string, TaskHistory> | null; hideTopics: boolean }) {
  const [failures, setFailures] = useState<FailureRecord[]>([]);
  useEffect(() => void readAll('failure').then((found) => setFailures([...found.values()])), [tasks]);
  return (
    <section className="stack">
      <h2>How you solve</h2>
      <div className="overview">
        {history && history.size > 0 && <Tries tasks={tasks} history={history} />}
        <Weak failures={failures} tasks={tasks} hideTopics={hideTopics} />
      </div>
    </section>
  );
}
