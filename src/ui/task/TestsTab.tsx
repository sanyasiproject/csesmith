import { firstDifference } from '../../engine/tokens';
import { Icon, Pill, shorten, type Tone } from '../common';
import type { TestCard, TestOutcome } from './types';

interface TestsTabProps {
  tests: TestCard[];
  outcomes: Map<string, TestOutcome>;
  isBusy: boolean;
  onRun: (test: TestCard) => void;
  onAdd: () => void;
  onChange: (test: TestCard) => void;
  onDelete: (id: string) => void;
}

function pillOf(outcome: TestOutcome): { tone: Tone; text: string } {
  if (outcome.status === 'timeout') return { tone: 'warn', text: 'Too slow' };
  if (outcome.status === 'crash') return { tone: 'bad', text: 'Crashed' };
  if (outcome.isRight === null) return { tone: 'plain', text: 'Finished' };
  return outcome.isRight ? { tone: 'good', text: 'Passed' } : { tone: 'bad', text: 'Wrong output' };
}

function Outcome({ outcome, expected }: { outcome: TestOutcome; expected: string }) {
  const difference = outcome.isRight === false && outcome.status === 'ok' ? firstDifference(expected, outcome.output) : null;
  return (
    <div className="stack" style={{ gap: 6, marginTop: 8 }}>
      {outcome.message && <p>{outcome.message}</p>}
      <div className="field">
        <span>Your output</span>
        <pre>{shorten(outcome.output) || '(nothing printed)'}</pre>
      </div>
      {outcome.errorOutput && (
        <div className="field">
          <span>Debug output (cerr)</span>
          <pre>{shorten(outcome.errorOutput)}</pre>
        </div>
      )}
      {difference && (
        <p>
          First difference at word {difference.index + 1}: expected <strong>{difference.expected}</strong>, got <strong>{difference.actual}</strong>.
        </p>
      )}
    </div>
  );
}

export function TestsTab({ tests, outcomes, isBusy, onRun, onAdd, onChange, onDelete }: TestsTabProps) {
  return (
    <div>
      {tests.map((test) => {
        const outcome = outcomes.get(test.id);
        const pill = outcome && pillOf(outcome);
        return (
          <section key={test.id} className="test" aria-label={test.title}>
            <div className="row" style={{ marginBottom: 8 }}>
              <h3>{test.title}</h3>
              {pill && <Pill tone={pill.tone}>{pill.text}</Pill>}
              {outcome && <span className="muted small">{outcome.timeMs} ms</span>}
              <span className="grow" />
              <button onClick={() => onRun(test)} disabled={isBusy} aria-label={`Run ${test.title}`}>
                Run
              </button>
              {!test.isSample && (
                <button className="icon plain" onClick={() => onDelete(test.id)} aria-label={`Delete ${test.title}`} title="Delete this test">
                  <Icon name="close" />
                </button>
              )}
            </div>
            <div className="columns">
              <label className="field">
                <span>Input</span>
                <textarea rows={3} spellCheck={false} readOnly={test.isSample} value={test.input} onChange={(event) => onChange({ ...test, input: event.target.value })} />
              </label>
              <label className="field">
                <span>{test.isSample ? 'Correct output' : 'Correct output (optional)'}</span>
                <textarea rows={3} spellCheck={false} readOnly={test.isSample} value={test.expected} onChange={(event) => onChange({ ...test, expected: event.target.value })} />
              </label>
            </div>
            {outcome && <Outcome outcome={outcome} expected={test.expected} />}
          </section>
        );
      })}
      <button onClick={onAdd} style={{ marginTop: 4 }}>
        <Icon name="plus" /> Add my own test
      </button>
    </div>
  );
}
