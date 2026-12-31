import { useEffect, useState } from 'react';
import { fetchResult } from '../../cses/api';
import { parseResult } from '../../cses/parse';
import type { ResultPage, SubmissionLink } from '../../cses/types';
import { GUESSES } from '../../engine/constants';
import { readItem, writeItem } from '../../storage/store';
import { messageOf, Notice } from '../common';
import { usePageTheme, useSettings } from '../hooks';
import { AcceptedCard } from './AcceptedCard';
import { GuessSteps } from './GuessSteps';

const CHECK_EVERY_MS = 1500;
const LOCKED_CLASS = 'csesmith-locked';

// CSES updates this page while it judges, so the verdict is read from the page until it is final.
function useResult(submissionId: string): { result: ResultPage | null; error: string } {
  const [result, setResult] = useState<ResultPage | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      const live = parseResult(document, location.pathname);
      if (!live || live.verdict === 'pending' || live.verdict === 'unknown') {
        timer = setTimeout(() => void check(), CHECK_EVERY_MS);
        return;
      }
      try {
        setResult(await fetchResult(submissionId));
      } catch (problem) {
        setError(messageOf(problem));
      }
    };
    void check();
    return () => clearTimeout(timer);
  }, [submissionId]);
  return { result, error };
}

export function ResultPanel({ submissionId, submissions }: { submissionId: string; submissions: SubmissionLink[] }) {
  const theme = usePageTheme();
  const { lockResults } = useSettings();
  const { result, error } = useResult(submissionId);
  const [isUnlocked, setUnlocked] = useState(false);
  const isFailed = !!result && !!GUESSES[result.verdict];
  const isLocked = isFailed && lockResults && !isUnlocked;

  useEffect(() => {
    document.documentElement.classList.toggle(LOCKED_CLASS, isLocked);
  }, [isLocked]);

  useEffect(() => {
    if (!isFailed || !result?.taskId) return;
    const { taskId, verdict } = result;
    void readItem('failure', submissionId).then((saved) => {
      if (!saved) void writeItem('failure', submissionId, { taskId, verdict, firstGuess: null, judgement: null, openedAt: Date.now() });
    });
  }, [isFailed, result, submissionId]);

  if (error) {
    return (
      <div className="smith card" data-theme={theme}>
        <Notice tone="bad">{error}</Notice>
      </div>
    );
  }
  if (!result || (!isFailed && result.verdict !== 'accepted')) return null;
  return (
    <div className="smith card" data-theme={theme}>
      {isFailed ? <GuessSteps result={result} onShowDetails={isLocked ? () => setUnlocked(true) : null} /> : <AcceptedCard result={result} submissions={submissions} />}
    </div>
  );
}
