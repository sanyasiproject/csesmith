import { useEffect, useRef, useState } from 'react';
import { sameOutput } from '../../engine/tokens';
import type { RunnerClient } from '../../runner/RunnerClient';
import type { RunOutcome } from '../../runner/types';
import { DEFAULT_STRESS } from '../../storage/constants';
import { readItem, writeItem } from '../../storage/store';
import type { CppStandard } from '../../storage/types';
import { CodeEditor } from '../CodeEditor';
import { messageOf, Notice, shorten } from '../common';
import { useDelayedSave, type Theme } from '../hooks';

interface StressTabProps {
  taskId: string;
  code: string;
  standard: CppStandard;
  theme: Theme;
  runner: RunnerClient;
  timeLimitMs: number;
  onAddTest: (input: string, expected: string) => void;
}

interface Mismatch {
  number: number;
  input: string;
  slow: RunOutcome;
  mine: RunOutcome;
}

const ROUNDS = 200;

export function StressTab({ taskId, code, standard, theme, runner, timeLimitMs, onAddTest }: StressTabProps) {
  const [setup, setSetup] = useState(DEFAULT_STRESS);
  const [round, setRound] = useState(0);
  const [isRunning, setRunning] = useState(false);
  const [mismatch, setMismatch] = useState<Mismatch | null>(null);
  const [message, setMessage] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null);
  const isStopped = useRef(false);
  const { schedule } = useDelayedSave(() => void writeItem('stress', taskId, setup), 400);

  useEffect(() => void readItem('stress', taskId).then((found) => found && setSetup(found)), [taskId]);
  useEffect(() => () => void (isStopped.current = true), []);

  const change = (part: Partial<typeof setup>) => {
    setSetup((current) => ({ ...current, ...part }));
    schedule();
  };

  const compileAll = async () => {
    const programs = [
      ['generator', setup.generator, 'The test generator'],
      ['brute', setup.bruteForce, 'The slow solution'],
      ['solution', code, 'Your code'],
    ] as const;
    for (const [slot, source, name] of programs) {
      const { isOk, message: problem } = await runner.compile(slot, source, standard);
      if (!isOk) throw new Error(`${name} does not compile.\n${problem}`);
    }
  };

  const playRound = async (seed: number): Promise<Mismatch | null> => {
    const made = await runner.run('generator', `${seed}\n`, timeLimitMs);
    if (made.status !== 'ok') throw new Error(`The test generator failed. ${made.message}`);
    const slow = await runner.run('brute', made.output, timeLimitMs);
    if (slow.status !== 'ok') throw new Error(`The slow solution failed on test ${seed}. ${slow.message}\nInput:\n${shorten(made.output)}`);
    const mine = await runner.run('solution', made.output, timeLimitMs);
    const isSame = mine.status === 'ok' && sameOutput(slow.output, mine.output);
    return isSame ? null : { number: seed, input: made.output, slow, mine };
  };

  const start = async () => {
    isStopped.current = false;
    setRunning(true);
    setMismatch(null);
    setMessage(null);
    setRound(0);
    try {
      await compileAll();
      for (let seed = 1; seed <= ROUNDS && !isStopped.current; seed++) {
        setRound(seed);
        const found = await playRound(seed);
        if (found) return setMismatch(found);
      }
      if (!isStopped.current) setMessage({ tone: 'good', text: `No difference in ${ROUNDS} random tests.` });
    } catch (error) {
      setMessage({ tone: 'bad', text: messageOf(error) });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="stack">
      <p className="muted">Runs your code and a simple slow solution on random tests, and stops at the first difference.</p>
      <div className="field">
        <span>Slow solution you trust</span>
        <CodeEditor className="boxed" label="Slow solution" theme={theme} value={setup.bruteForce} onChange={(bruteForce) => change({ bruteForce })} />
      </div>
      <div className="field">
        <span>Random test generator</span>
        <CodeEditor className="boxed" label="Random test generator" theme={theme} value={setup.generator} onChange={(generator) => change({ generator })} />
      </div>
      <div className="row">
        {isRunning ? (
          <button onClick={() => (isStopped.current = true)}>Stop</button>
        ) : (
          <button className="primary" onClick={() => void start()}>
            Start stress test
          </button>
        )}
        {isRunning && <span className="muted">{round ? `Test ${round} of ${ROUNDS}` : 'Compiling three programs…'}</span>}
      </div>
      {message && (
        <Notice tone={message.tone}>
          <span style={{ whiteSpace: 'pre-wrap' }}>{message.text}</span>
        </Notice>
      )}
      {mismatch && (
        <div className="stack">
          <Notice tone="bad">Different on test {mismatch.number}.</Notice>
          <div className="field">
            <span>Input</span>
            <pre>{shorten(mismatch.input)}</pre>
          </div>
          <div className="columns">
            <div className="field">
              <span>Slow solution</span>
              <pre>{shorten(mismatch.slow.output)}</pre>
            </div>
            <div className="field">
              <span>Your code</span>
              <pre>{mismatch.mine.message || shorten(mismatch.mine.output) || '(nothing printed)'}</pre>
            </div>
          </div>
          <div>
            <button onClick={() => onAddTest(mismatch.input, mismatch.slow.output)}>Add this to my tests</button>
          </div>
        </div>
      )}
    </div>
  );
}
