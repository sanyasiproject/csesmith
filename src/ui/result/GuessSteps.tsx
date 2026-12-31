import { useState, type ReactNode } from 'react';
import type { ResultPage } from '../../cses/types';
import { BUG_LABELS } from '../../engine/constants';
import { guessesFor, judgeGuess } from '../../engine/judge';
import { findBugs } from '../../engine/rules';
import { firstDifference, sameOutput } from '../../engine/tokens';
import type { BugType, FailureContext, Judgement } from '../../engine/types';
import { languageFromCses } from '../../languages/helpers';
import { readItem, writeItem } from '../../storage/store';
import { Icon, messageOf, Notice, shorten, type Tone } from '../common';
import { loadFailure } from './failedCases';

const ANSWERS: Record<Judgement, { tone: Tone; text: string }> = {
  match: { tone: 'good', text: 'This matches the evidence. You probably found it, so go and fix it.' },
  possible: { tone: 'warn', text: 'This is possible, but the failed test does not prove it. Check that part of your code by hand.' },
  'no-match': { tone: 'bad', text: 'This does not match the failed test. Look at the numbers again and make another guess.' },
  unknown: { tone: 'plain', text: 'The failed test gives no sign for or against this. Trace your code with this input to be sure.' },
};

interface StepProps {
  number: number;
  current: number;
  title: string;
  children?: ReactNode;
}

const Step = ({ number, current, title, children }: StepProps) => {
  const state = number < current ? 'done' : number === current ? 'now' : 'locked';
  return (
    <li className={state} aria-current={state === 'now' ? 'step' : undefined}>
      <span className="mark" aria-hidden="true">
        {state === 'done' ? '✓' : number}
      </span>
      <h3 className={state}>{title}</h3>
      {state !== 'locked' && (
        <div className="stack" style={{ gap: 8, marginTop: 8 }}>
          {children}
        </div>
      )}
    </li>
  );
};

export function GuessSteps({ result, onShowDetails }: { result: ResultPage; onShowDetails: (() => void) | null }) {
  const [step, setStep] = useState(1);
  const [failure, setFailure] = useState<FailureContext | null>(null);
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [ownAnswer, setOwnAnswer] = useState('');
  const [guess, setGuess] = useState<BugType | null>(null);
  const [judgement, setJudgement] = useState<Judgement | null>(null);
  const [smallest] = failure?.cases ?? [];
  const isWrongAnswer = smallest?.verdict === 'wrong-answer';
  const guesses = guessesFor(failure?.verdict ?? result.verdict, languageFromCses(result.language));
  const difference = smallest && isWrongAnswer ? firstDifference(smallest.expected, smallest.actual) : null;

  const open = async () => {
    setLoading(true);
    setError('');
    try {
      setFailure(await loadFailure(result));
      setStep(2);
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setLoading(false);
    }
  };

  const check = async () => {
    if (!guess || !failure || !result.taskId) return;
    const answer = judgeGuess(guess, findBugs(failure));
    setJudgement(answer);
    // Only the first guess counts, so trying every option does not improve the numbers.
    const saved = await readItem('failure', result.submissionId);
    if (saved?.firstGuess) return;
    await writeItem('failure', result.submissionId, {
      taskId: result.taskId,
      verdict: result.verdict,
      firstGuess: guess,
      judgement: answer,
      openedAt: saved?.openedAt ?? Date.now(),
    });
  };

  return (
    <div className="stack">
      <div>
        <h2>Find the bug yourself</h2>
        <p className="muted">Help opens one step at a time, and it never tells you the bug.</p>
      </div>
      <ol className="steps">
        <Step number={1} current={step} title="See the smallest failed test">
          {step === 1 && (
            <div>
              <button className="primary" onClick={() => void open()} disabled={isLoading}>
                {isLoading ? 'Loading…' : 'Show the input'}
              </button>
            </div>
          )}
          {error && <Notice tone="bad">{error}</Notice>}
          {smallest && <pre aria-label="Failed test input">{shorten(smallest.input) || '(empty)'}</pre>}
        </Step>
        <Step number={2} current={step} title="Work out the answer by hand">
          {step === 2 && (
            <>
              <label className="field">
                <span className="muted">Your answer (optional)</span>
                <textarea rows={2} spellCheck={false} value={ownAnswer} onChange={(event) => setOwnAnswer(event.target.value)} />
              </label>
              <div>
                <button className="primary" onClick={() => setStep(3)}>
                  Show the correct output
                </button>
              </div>
            </>
          )}
          {step > 2 && smallest && (
            <>
              {ownAnswer.trim() !== '' && (
                <p>{sameOutput(smallest.expected, ownAnswer) ? 'Your own answer is right, so you understand the problem.' : 'Your own answer is different, so read the problem once more.'}</p>
              )}
              <p className="muted small">Correct output</p>
              <pre aria-label="Correct output">{shorten(smallest.expected) || '(empty)'}</pre>
            </>
          )}
        </Step>
        <Step number={3} current={step} title="Compare it with what your code printed">
          {smallest && (
            <>
              {isWrongAnswer ? (
                <pre aria-label="Your output">{shorten(smallest.actual) || '(nothing printed)'}</pre>
              ) : (
                <p>{smallest.verdict === 'time-limit' ? 'Your code did not finish in time on this test.' : 'Your code crashed on this test.'}</p>
              )}
              {difference && (
                <p>
                  First difference at word {difference.index + 1}: expected <strong>{difference.expected}</strong>, got <strong>{difference.actual}</strong>.
                </p>
              )}
            </>
          )}
          {step === 3 && (
            <div>
              <button className="primary" onClick={() => setStep(4)}>
                I have an idea
              </button>
            </div>
          )}
        </Step>
        <Step number={4} current={step} title="Guess the bug">
          <div className="guesses" role="radiogroup" aria-label="Your guess">
            {guesses.map((type) => (
              <label key={type} className="check">
                <input
                  type="radio"
                  name="guess"
                  checked={guess === type}
                  onChange={() => {
                    setGuess(type);
                    setJudgement(null);
                  }}
                />
                {BUG_LABELS[type]}
              </label>
            ))}
          </div>
          <div className="row">
            <button className="primary" onClick={() => void check()} disabled={!guess}>
              Check my guess
            </button>
            {result.taskId && (
              <a className="button" href={`/problemset/task/${result.taskId}/`}>
                <Icon name="code" /> Back to my code
              </a>
            )}
          </div>
          {judgement && <Notice tone={ANSWERS[judgement].tone}>{ANSWERS[judgement].text}</Notice>}
        </Step>
      </ol>
      {onShowDetails && (
        <div>
          <button onClick={onShowDetails}>Show all test details from CSES</button>
        </div>
      )}
    </div>
  );
}
