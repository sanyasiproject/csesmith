import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { CSES_ORIGIN, MAX_CODE_BYTES } from '../../cses/constants';
import type { TaskPage } from '../../cses/types';
import { sameOutput } from '../../engine/tokens';
import { askBackground } from '../../github/askBackground';
import { VERSION_LABELS, VERSIONS } from '../../languages/constants';
import { languageOf } from '../../languages/helpers';
import type { Language, Version } from '../../languages/types';
import { PLAIN_LONG, PLAIN_LONG_NOTE } from '../../runner/constants';
import { RunnerClient } from '../../runner/RunnerClient';
import { readItem, readSettings, removeItem, writeItem, writePending } from '../../storage/store';
import type { Settings } from '../../storage/types';
import { CodeEditor, type EditorHandle } from '../CodeEditor';
import { formatTime, Icon, messageOf, Notice, type Tone } from '../common';
import { useDelayedSave, usePageTheme, useSettings, useStar } from '../hooks';
import { Templates } from '../templates/Templates';
import { CompareTab } from './CompareTab';
import { StressTab } from './StressTab';
import { TestsTab } from './TestsTab';
import type { TestCard, TestOutcome } from './types';
import { useDock } from './useDock';
import { useTimer, type TimerControl } from './useTimer';

const TABS = { tests: 'Tests', stress: 'Stress test', compare: 'Compare', templates: 'Templates' } as const;
type TabId = keyof typeof TABS;

const MIN_LOCAL_LIMIT_MS = 5000;

interface Message {
  tone: Tone;
  text: string;
}

const TimerButton = ({ className, control: { timer, start, pause } }: { className: string; control: TimerControl }) => {
  const name = timer.isRunning ? 'Pause timer' : 'Start timer';
  return (
    <button className={className} onClick={timer.isRunning ? pause : start} aria-label={name} title={name}>
      <Icon name={timer.isRunning ? 'pause' : 'play'} />
      <span className="clock">{formatTime(timer.seconds)}</span>
    </button>
  );
};

export function Workspace({ task, isLoggedIn, isOpenAtStart }: { task: TaskPage; isLoggedIn: boolean; isOpenAtStart: boolean }) {
  const theme = usePageTheme();
  const dock = useDock(task.id, isOpenAtStart);
  const root = useRef<HTMLDivElement>(null);
  const control = useTimer(task.id);
  const { timer, start, reset } = control;
  const [isStarred, toggleStar] = useStar(task.id);
  const { colors, fontSize } = useSettings();
  const look = { theme, colors, fontSize };
  // The settings from when the page opened, so a new template never replaces code that is on screen.
  const [initial, setInitial] = useState<Settings | null>(null);
  const [codes, setCodes] = useState<Record<Language, string>>({ cpp: '', python: '' });
  const [version, setVersion] = useState<Version>('C++20');
  const [ownTests, setOwnTests] = useState<TestCard[]>([]);
  const [outcomes, setOutcomes] = useState(new Map<string, TestOutcome>());
  const [tab, setTab] = useState<TabId>('tests');
  const [isBusy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [message, setMessage] = useState<Message | null>(null);
  const compiled = useRef('');
  const editor = useRef<EditorHandle>(null);
  const runner = useMemo(() => new RunnerClient(setStatus), []);
  const language = languageOf(version);
  const code = codes[language];
  const timeLimitMs = Math.max(MIN_LOCAL_LIMIT_MS, task.timeLimitSec * 4000);

  const saveDraft = useCallback(() => {
    if (!initial) return;
    const ownCode = (name: Language) => (codes[name] === initial.templates[name] || codes[name].trim() === '' ? null : codes[name]);
    const own = { cpp: ownCode('cpp'), python: ownCode('python') };
    const isUnchanged = own.cpp === null && own.python === null && version === initial.version;
    void (isUnchanged ? removeItem('draft', task.id) : writeItem('draft', task.id, { version, codes: own })).catch(() =>
      setMessage({ tone: 'bad', text: 'Your code could not be saved in this browser. Copy it somewhere safe.' }),
    );
  }, [codes, version, initial, task.id]);
  const draftSave = useDelayedSave(saveDraft, 300);
  const testSave = useDelayedSave(() => {
    const kept = ownTests.map(({ id, input, expected }) => ({ id, input, expected }));
    void (kept.length ? writeItem('tests', task.id, kept) : removeItem('tests', task.id));
  }, 300);

  useEffect(() => {
    void Promise.all([readSettings(), readItem('draft', task.id), readItem('tests', task.id)]).then(([settings, draft, saved]) => {
      setInitial(settings);
      setVersion(draft?.version ?? settings.version);
      setCodes({ cpp: draft?.codes.cpp ?? settings.templates.cpp, python: draft?.codes.python ?? settings.templates.python });
      setOwnTests((saved ?? []).map((test) => ({ ...test, title: '', isSample: false })));
    });
    return () => runner.close();
  }, [task.id, runner]);

  const tests: TestCard[] = [
    ...task.samples.map((sample, index) => ({ id: `sample-${index}`, title: `Example ${index + 1}`, input: sample.input, expected: sample.output, isSample: true })),
    ...ownTests.map((test, index) => ({ ...test, title: `My test ${index + 1}` })),
  ];

  const changeCode = (next: string) => {
    if (next === code) return;
    setCodes((current) => ({ ...current, [language]: next }));
    draftSave.schedule();
    if (timer.seconds === 0 && !timer.isRunning && task.status !== 'solved') start();
  };

  const changeVersion = (next: Version) => {
    setVersion(next);
    setMessage(null);
    draftSave.schedule();
  };

  const changeTests = (next: TestCard[]) => {
    setOwnTests(next);
    testSave.schedule();
  };

  const addTest = (input = '', expected = '') => {
    changeTests([...ownTests, { id: crypto.randomUUID(), title: '', input, expected, isSample: false }]);
    setTab('tests');
  };

  const compile = async (): Promise<boolean> => {
    const key = `${version}\n${code}`;
    if (compiled.current === key) return true;
    const result = await runner.compile('main', code, version);
    compiled.current = result.isOk ? key : '';
    if (!result.isOk) setMessage({ tone: 'bad', text: `${language === 'cpp' ? 'Your code does not compile.' : 'Your code has a syntax error.'}\n${result.message}` });
    return result.isOk;
  };

  const run = async (chosen: TestCard[]) => {
    if (isBusy) return;
    setBusy(true);
    setMessage(null);
    setTab('tests');
    setStatus('Starting…');
    setOutcomes((current) => new Map([...current].filter(([id]) => !chosen.some((test) => test.id === id))));
    try {
      if (!(await compile())) return;
      if (language === 'cpp' && PLAIN_LONG.test(code)) setMessage({ tone: 'warn', text: PLAIN_LONG_NOTE });
      for (const test of chosen) {
        setStatus(`Running ${test.title.toLowerCase()}…`);
        const result = await runner.run('main', test.input, timeLimitMs);
        const isRight = test.expected.trim() ? result.status === 'ok' && sameOutput(test.expected, result.output) : null;
        setOutcomes((current) => new Map(current).set(test.id, { ...result, isRight }));
      }
    } catch (error) {
      setMessage({ tone: 'bad', text: messageOf(error) });
    } finally {
      setBusy(false);
      setStatus('');
    }
  };

  const submit = async () => {
    const problem = !isLoggedIn
      ? 'Log in to CSES first, then submit.'
      : !code.trim()
        ? 'There is no code to submit.'
        : new Blob([code]).size > MAX_CODE_BYTES
          ? 'CSES accepts at most 128 KB of code.'
          : null;
    if (problem) return setMessage({ tone: 'warn', text: problem });
    draftSave.flush();
    await writePending({ taskId: task.id, code, version, createdAt: Date.now() });
    location.assign(`${CSES_ORIGIN}/problemset/submit/${task.id}/`);
  };

  const useTemplate = () => {
    if (!initial || !window.confirm('Replace the code in the editor with your template?')) return;
    changeCode(initial.templates[language]);
  };

  const isSolved = task.status === 'solved';
  const openPdf = () => void askBackground({ type: 'open-pdf', scope: { kind: 'task', value: task.id } });

  // Opening puts the cursor into the code, closing puts it back on the button.
  const moveFocus = (switchView: () => void, target: string) => () => {
    flushSync(switchView);
    root.current?.querySelector<HTMLElement>(target)?.focus();
  };

  if (!dock.isOpen) {
    const hasOwnCode = initial !== null && (Object.keys(codes) as Language[]).some((name) => codes[name] !== initial.templates[name]);
    return (
      <div className="smith corner" data-theme={theme} ref={root}>
        {timer.isRunning && <TimerButton className="" control={control} />}
        {isSolved && (
          <button onClick={openPdf} title="The question with its solution">
            <Icon name="download" /> Download PDF
          </button>
        )}
        {initial && (
          <button className="primary opener" onClick={moveFocus(dock.open, '.cm-content')}>
            <Icon name="code" /> {hasOwnCode ? 'Continue my code' : 'Write code'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="smith dock" data-theme={theme} ref={root}>
      <div className="grip" {...dock.grip} />
      <div className="bar row">
        <span className="brand">CSESmith</span>
        <TimerButton className="plain" control={control} />
        {timer.seconds > 0 && (
          <button className="icon plain" onClick={reset} aria-label="Reset timer" title="Reset timer">
            <Icon name="reset" />
          </button>
        )}
        <span className="grow" />
        <button className={`icon plain ${isStarred ? 'on' : ''}`} onClick={toggleStar} aria-pressed={isStarred} aria-label="Star this problem" title="Star this problem">
          <Icon name="star" isFilled={isStarred} />
        </button>
        {isSolved && (
          <button className="icon plain" onClick={openPdf} aria-label="Download PDF" title="Download the question with its solution as PDF">
            <Icon name="download" />
          </button>
        )}
        <button className="icon plain" onClick={() => void askBackground({ type: 'open-settings' })} aria-label="Settings" title="Settings">
          <Icon name="settings" />
        </button>
        <button className="icon plain" onClick={moveFocus(dock.close, '.opener')} aria-label="Close the editor" title="Close the editor">
          <Icon name="close" />
        </button>
      </div>
      <div className="dock-body">
        {initial && (
          <CodeEditor key={language} ref={editor} className="main" label="Your code" language={language} look={look} value={code} onChange={changeCode} onRun={() => void run(tests)} onSubmit={() => void submit()} />
        )}
        <div className="bar row" style={{ borderTop: '1px solid var(--line)', borderBottom: 0 }}>
          <button className="primary" onClick={() => void run(tests)} disabled={isBusy || tests.length === 0} title="Ctrl or Cmd + Enter">
            <Icon name="play" isFilled /> Run all tests
          </button>
          <button onClick={() => void submit()} title="Ctrl or Cmd + Shift + Enter">
            Submit to CSES
          </button>
          <span className="grow" />
          <button onClick={useTemplate} title="Replace your code with the template for new problems">Use template</button>
          <select aria-label="Language" value={version} disabled={isBusy} onChange={(event) => changeVersion(event.target.value as Version)}>
            {VERSIONS.map((name) => (
              <option key={name} value={name}>
                {VERSION_LABELS[name]}
              </option>
            ))}
          </select>
        </div>
        <div className="lower">
          <div className="tabs" role="tablist">
            {(Object.keys(TABS) as TabId[]).map((id) => (
              <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
                {TABS[id]}
              </button>
            ))}
          </div>
          <div className="tab-body" role="tabpanel" aria-label={TABS[tab]}>
            {(status || message) && (
              <div style={{ marginBottom: 12 }}>
                {status ? (
                  <Notice>{status}</Notice>
                ) : (
                  <Notice tone={message?.tone}>
                    <span style={{ whiteSpace: 'pre-wrap' }}>{message?.text}</span>
                  </Notice>
                )}
              </div>
            )}
            {tab === 'tests' && (
              <TestsTab
                tests={tests}
                outcomes={outcomes}
                isBusy={isBusy}
                onRun={(test) => void run([test])}
                onAdd={() => addTest()}
                onChange={(test) => changeTests(ownTests.map((own) => (own.id === test.id ? test : own)))}
                onDelete={(id) => changeTests(ownTests.filter((own) => own.id !== id))}
              />
            )}
            {tab === 'stress' && <StressTab taskId={task.id} code={code} version={version} look={look} runner={runner} timeLimitMs={timeLimitMs} onAddTest={addTest} />}
            {tab === 'compare' && <CompareTab editorCode={code} submissions={task.submissions} />}
            {/* Stays in place while hidden, so a half-written template is not lost. */}
            <div hidden={tab !== 'templates'}>
              <Templates language={language} look={look} onInsert={(text) => editor.current?.insert(text)} />
            </div>
            {(tab === 'tests' || tab === 'stress') && <p className="muted small" style={{ marginTop: 16 }}>Code runs inside your browser. Speed and language versions differ from CSES, so CSES has the final word.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
