import { useEffect, useState } from 'react';
import { fetchResult } from '../../cses/api';
import { ANALYSIS_URL } from '../../cses/constants';
import type { ResultPage, SubmissionLink } from '../../cses/types';
import { saveSolution } from '../../github/saveSolution';
import { readItem, readSettings, writeItem } from '../../storage/store';
import { formatTime, Icon, messageOf, Notice } from '../common';
import { CompareView } from '../CompareView';

type PushState = { kind: 'idle' | 'busy' } | { kind: 'done'; url: string } | { kind: 'failed'; error: string };

export function AcceptedCard({ result, submissions }: { result: ResultPage; submissions: SubmissionLink[] }) {
  const [seconds, setSeconds] = useState(0);
  const [push, setPush] = useState<PushState>({ kind: 'idle' });
  const [earlier, setEarlier] = useState<string | null>(null);
  const [error, setError] = useState('');
  // Submissions are listed newest first, so the next failed one is the last failure before this success.
  const position = submissions.findIndex((item) => item.id === result.submissionId);
  const lastFailure = submissions.slice(position + 1).find((item) => !item.accepted);

  const save = async () => {
    setPush({ kind: 'busy' });
    const reply = await saveSolution(result);
    setPush(reply.ok ? { kind: 'done', url: reply.url } : { kind: 'failed', error: reply.error });
  };

  useEffect(() => {
    const { taskId } = result;
    if (!taskId) return;
    void Promise.all([readItem('timer', taskId), readItem('pushed', taskId), readSettings()]).then(([timer, pushed, settings]) => {
      if (timer) setSeconds(timer.seconds);
      if (timer?.isRunning) void writeItem('timer', taskId, { ...timer, isRunning: false });
      if (pushed?.submissionId === result.submissionId) setPush({ kind: 'done', url: pushed.url });
      else if (settings.autoPush && settings.repo) void save();
    });
  }, [result]);

  const compare = async () => {
    if (!lastFailure) return;
    setError('');
    try {
      setEarlier((await fetchResult(lastFailure.id))?.code ?? '');
    } catch (problem) {
      setError(messageOf(problem));
    }
  };

  return (
    <div className="stack">
      <div>
        <h2>Solved{seconds > 0 && ` in ${formatTime(seconds)}`}</h2>
        {lastFailure && <p className="muted">See what you changed since your last failed try.</p>}
      </div>
      <div className="row">
        {push.kind === 'done' ? (
          <a className="button" href={push.url} target="_blank" rel="noreferrer">
            Open on GitHub <Icon name="external" />
          </a>
        ) : (
          <button className="primary" onClick={() => void save()} disabled={push.kind === 'busy'}>
            {push.kind === 'busy' ? 'Saving…' : 'Save to GitHub'}
          </button>
        )}
        {lastFailure && earlier === null && <button onClick={() => void compare()}>What fixed it?</button>}
        <a className="button" href={ANALYSIS_URL}>
          <Icon name="chart" /> My analysis
        </a>
      </div>
      {push.kind === 'failed' && <Notice tone="bad">{push.error}</Notice>}
      {error && <Notice tone="bad">{error}</Notice>}
      {earlier !== null && <CompareView left={earlier} right={result.code} />}
    </div>
  );
}
