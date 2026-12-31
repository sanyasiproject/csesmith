import type { CatalogTask } from '../../cses/types';
import { countOf, Meter, Notice } from '../common';
import type { HistoryState } from './useHistory';

// A pause plus the usual answer time of CSES.
const SECONDS_PER_PROBLEM = 0.8;

function timeFor(tasks: CatalogTask[]): string {
  const minutes = Math.round((tasks.length * SECONDS_PER_PROBLEM) / 60);
  return minutes < 1 ? 'less than a minute' : `about ${countOf(minutes, 'minute')}`;
}

// Says what is loaded, what is missing, and what went wrong.
export function LoadPanel({ history, waiting, queue }: HistoryState) {
  if (!history) return null;
  if (queue.isRunning) {
    return (
      <div className="card stack">
        <div className="row spread">
          <p>
            <strong>
              Loading your submissions: {queue.done} of {queue.total}
            </strong>{' '}
            <span className="muted">{queue.current}</span>
          </p>
          <button onClick={queue.stop}>Stop</button>
        </div>
        <Meter value={queue.done} total={queue.total} />
        <p className="muted small">Keep this tab open. Everything that is loaded is saved, so you can stop and go on later.</p>
      </div>
    );
  }
  return (
    <>
      {queue.failures.length > 0 && (
        <Notice tone="bad">
          <p>{countOf(queue.failures.length, 'problem')} could not be loaded.</p>
          <ul>
            {queue.failures.slice(0, 5).map((failure) => (
              <li key={failure}>{failure}</li>
            ))}
          </ul>
        </Notice>
      )}
      {waiting.length > 0 && (
        <div className="card stack">
          <div>
            <h3>{history.size === 0 ? 'See your whole year here' : `${countOf(waiting.length, 'problem')} not loaded yet`}</h3>
            <p className="muted">
              {history.size === 0
                ? `CSES shows submission times one problem at a time. CSESmith opens the Results page of your ${waiting.length} tried problems once, slowly, one after another. After that, only new submissions are loaded.`
                : 'The numbers below are too low until then.'}
            </p>
          </div>
          <div className="row">
            <button className="primary" onClick={() => void queue.start(waiting)}>
              {history.size === 0 ? 'Load my submissions' : 'Load the rest'}
            </button>
            <span className="muted">Takes {timeFor(waiting)}.</span>
          </div>
        </div>
      )}
    </>
  );
}
