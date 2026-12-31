import { useEffect, useState } from 'react';
import { fetchResult, fetchTask, wait } from '../../cses/api';
import { REQUEST_GAP_MS } from '../../cses/constants';
import type { CatalogTask } from '../../cses/types';
import { askBackground } from '../../github/askBackground';
import { saveSolution } from '../../github/saveSolution';
import { readAll, readSettings } from '../../storage/store';
import { Meter, Notice } from '../common';
import { useQueue } from '../hooks';

// GitHub allows about 80 new files a minute.
const PUSH_GAP_MS = 1000;

async function pushLatest(task: CatalogTask): Promise<void> {
  const page = await fetchTask(task.id);
  const accepted = page?.submissions.find((submission) => submission.accepted);
  if (!accepted) throw new Error('No accepted submission was found on the problem page.');
  await wait(REQUEST_GAP_MS);
  const result = await fetchResult(accepted.id);
  if (!result) throw new Error('CSES did not show this submission.');
  const reply = await saveSolution({ ...result, taskId: task.id, taskName: task.name, section: task.section });
  if (!reply.ok) throw new Error(reply.error);
}

export function BulkPush({ tasks }: { tasks: CatalogTask[] }) {
  const solved = tasks.filter((task) => task.status === 'solved');
  const [waiting, setWaiting] = useState<CatalogTask[] | null>(null);
  const [repo, setRepo] = useState('');
  const { isRunning, done, total, current, failures, start, stop } = useQueue(pushLatest, PUSH_GAP_MS);

  const refresh = async () => {
    const [pushed, settings] = await Promise.all([readAll('pushed'), readSettings()]);
    setRepo(settings.repo);
    setWaiting(solved.filter((task) => !pushed.has(task.id)));
  };
  useEffect(() => void refresh(), [tasks]);

  const saveAll = async () => {
    await start(waiting ?? []);
    await refresh();
  };

  if (!waiting) return null;
  return (
    <div className="stack" style={{ gap: 8 }}>
      <h3>Save old solutions to GitHub</h3>
      {!repo ? (
        <>
          <p className="muted">Connect a GitHub repository first.</p>
          <div>
            <button onClick={() => void askBackground({ type: 'open-settings' })}>Open settings</button>
          </div>
        </>
      ) : isRunning ? (
        <>
          <Meter value={done} total={total} />
          <p>
            {done} of {total}: {current}
          </p>
          <p className="muted small">Keep this tab open.</p>
          <div>
            <button onClick={stop}>Stop</button>
          </div>
        </>
      ) : waiting.length > 0 ? (
        <>
          <p className="muted">
            {waiting.length} solved {waiting.length === 1 ? 'problem is' : 'problems are'} not in {repo} yet.
          </p>
          <div>
            <button className="primary" onClick={() => void saveAll()}>
              Save {waiting.length} to GitHub
            </button>
          </div>
        </>
      ) : (
        <p className="muted">{solved.length ? `All ${solved.length} solved problems are saved in ${repo}.` : 'Solve a problem and it can be saved here.'}</p>
      )}
      {failures.length > 0 && (
        <Notice tone="bad">
          <p>
            {failures.length} could not be saved. {!isRunning && 'You can start again; saved ones are skipped.'}
          </p>
          <ul>
            {failures.slice(0, 5).map((failure) => (
              <li key={failure}>{failure}</li>
            ))}
          </ul>
        </Notice>
      )}
    </div>
  );
}
