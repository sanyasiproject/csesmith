import { useEffect, useRef, useState } from 'react';
import { sameOutput } from '../../engine/tokens';
import type { RunnerClient } from '../../runner/RunnerClient';
import type { RunOutcome } from '../../runner/types';
import { LANGUAGES } from '../../languages/constants';
import { languageOf, versionFor } from '../../languages/helpers';
import type { Language, Version } from '../../languages/types';
import { DEFAULT_BRUTE_FORCE, DEFAULT_GENERATOR } from '../../storage/constants';
import { readItem, writeItem } from '../../storage/store';
import type { Source, StressSetup } from '../../storage/types';
import { CodeEditor, type EditorLook } from '../CodeEditor';
import { messageOf, Notice, shorten } from '../common';
import { useDelayedSave } from '../hooks';

interface StressTabProps {
  taskId: string;
  code: string;
  version: Version;
  look: EditorLook;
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

interface SourceBoxProps {
  title: string;
  source: Source;
  starts: Record<Language, string>;
  look: EditorLook;
  onChange: (source: Source) => void;
}

const ROUNDS = 200;

const SourceBox = ({ title, source, starts, look, onChange }: SourceBoxProps) => {
  const { language, code } = source;
  // Text that was never edited is swapped for the same example in the new language.
  const changeLanguage = (next: Language) => onChange({ language: next, code: code === starts[language] ? starts[next] : code });
  return (
    <div className="field">
      <div className="row">
        <h3 className="grow">{title}</h3>
        <select aria-label={`${title}: language`} value={language} onChange={(event) => changeLanguage(event.target.value as Language)}>
          {(Object.keys(LANGUAGES) as Language[]).map((name) => (
            <option key={name} value={name}>
              {LANGUAGES[name].name}
            </option>
          ))}
        </select>
      </div>
      <CodeEditor key={language} className="boxed" label={title} language={language} look={look} value={code} onChange={(next) => onChange({ language, code: next })} />
    </div>
  );
};

export function StressTab({ taskId, code, version, look, runner, timeLimitMs, onAddTest }: StressTabProps) {
  const [setup, setSetup] = useState<StressSetup>(() => {
    const language = languageOf(version);
    return { bruteForce: { language, code: DEFAULT_BRUTE_FORCE[language] }, generator: { language, code: DEFAULT_GENERATOR[language] } };
  });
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
      ['solution', { language: languageOf(version), code }, 'Your code'],
    ] as const;
    for (const [slot, source, name] of programs) {
      const { isOk, message: problem } = await runner.compile(slot, source.code, versionFor(source.language, version));
      if (!isOk) throw new Error(`${name} has an error.\n${problem}`);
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
      <SourceBox title="Slow solution" source={setup.bruteForce} starts={DEFAULT_BRUTE_FORCE} look={look} onChange={(bruteForce) => change({ bruteForce })} />
      <SourceBox title="Random test generator" source={setup.generator} starts={DEFAULT_GENERATOR} look={look} onChange={(generator) => change({ generator })} />
      <div className="row">
        {isRunning ? (
          <button onClick={() => (isStopped.current = true)}>Stop</button>
        ) : (
          <button className="primary" onClick={() => void start()}>
            Start stress test
          </button>
        )}
        {isRunning && <span className="muted">{round ? `Test ${round} of ${ROUNDS}` : 'Preparing three programs…'}</span>}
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
