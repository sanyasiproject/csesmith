import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchList } from '../../cses/api';
import { LIST_URL } from '../../cses/constants';
import type { CatalogTask } from '../../cses/types';
import { groupTopics, numberPages, type PageNumbers } from '../../pdf/book';
import { collectChapter } from '../../pdf/collect';
import type { PdfScope } from '../../pdf/scope';
import type { Chapter } from '../../pdf/types';
import { countOf, Icon, messageOf, Meter, Notice } from '../common';
import { useQueue } from '../hooks';
import { Book } from './Book';
import { preparePages } from './preparePages';

interface Source {
  accountId: string;
  // Every problem of CSES, for the order and the squares on the cover.
  tasks: CatalogTask[];
  wanted: CatalogTask[];
}

const SHOWN_FAILURES = 5;
const theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
const today = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

const NOTHING_SOLVED: Record<PdfScope['kind'], string> = {
  task: 'Solve this problem first. CSES shows the analysis only after that.',
  topic: 'You have no solved problems in this topic yet.',
  all: 'You have no solved problems yet.',
};

async function loadSource({ kind, value }: PdfScope): Promise<Source> {
  const { accountId, tasks } = await fetchList();
  if (!accountId) throw new Error('Log in to CSES first, then reload this page.');
  const solved = tasks.filter(({ status }) => status === 'solved');
  const wanted = solved.filter(({ id, section }) => kind === 'all' || value === (kind === 'task' ? id : section));
  if (wanted.length === 0) throw new Error(NOTHING_SOLVED[kind]);
  return { accountId, tasks, wanted };
}

const headingOf = ({ kind, value }: PdfScope): string =>
  kind === 'task' ? 'Question and solution as PDF' : kind === 'topic' ? `${value} as PDF` : 'All solved problems as PDF';

// The print window uses the title as the name of the file.
function titleOf({ kind, value }: PdfScope, chapters: Chapter[]): string {
  if (kind === 'task') return `${chapters[0]?.name ?? 'Problem'} - CSES ${value}`;
  return `CSES ${kind === 'topic' ? value : 'questions and solutions'} - ${countOf(chapters.length, 'problem')}`;
}

export function PdfPage({ scope }: { scope: PdfScope }) {
  const isSingle = scope.kind === 'task';
  const [source, setSource] = useState<Source | null>(null);
  const [error, setError] = useState('');
  const chapters = useRef(new Map<string, Chapter>());
  const [collected, setCollected] = useState<Chapter[]>([]);
  const [numbers, setNumbers] = useState<PageNumbers | null>(null);
  const [missingPictures, setMissingPictures] = useState(0);
  const book = useRef<HTMLDivElement>(null);
  const wasPrinted = useRef(false);

  // collectChapter waits by itself, but not for a problem that is already kept in this browser.
  const queue = useQueue<CatalogTask>(async (task) => void chapters.current.set(task.id, await collectChapter(task, source!.accountId)), 0);
  const { start } = queue;

  const collect = useCallback(
    async (wanted: CatalogTask[]) => {
      setNumbers(null);
      setCollected([]);
      await start(wanted.filter(({ id }) => !chapters.current.has(id)));
      setCollected([...chapters.current.values()]);
    },
    [start],
  );

  useEffect(() => {
    loadSource(scope).then(setSource, (reason: unknown) => setError(messageOf(reason)));
  }, [scope]);
  useEffect(() => void (source && collect(source.wanted)), [source, collect]);

  const topics = useMemo(() => groupTopics(collected, source?.tasks ?? []), [collected, source]);

  useEffect(() => {
    document.title = titleOf(scope, collected);
    if (!book.current || topics.length === 0) return;
    let isCurrent = true;
    void preparePages(book.current).then(({ lengths, missingPictures: missing }) => {
      if (!isCurrent) return;
      setMissingPictures(missing);
      setNumbers(numberPages(topics, lengths, scope.kind === 'all'));
    });
    return () => void (isCurrent = false);
  }, [topics, scope, collected]);

  // One problem is ready within a moment, so its print window opens by itself.
  useEffect(() => {
    if (!isSingle || !numbers || wasPrinted.current) return;
    wasPrinted.current = true;
    window.print();
  }, [isSingle, numbers]);

  const missing = source && !queue.isRunning && collected.length > 0 ? source.wanted.length - collected.length : 0;
  const isEmptyHanded = source !== null && !queue.isRunning && collected.length === 0 && queue.failures.length > 0;
  const retry = () => source && void collect(source.wanted);

  return (
    <>
      <div className="smith pdf-bar no-print" data-theme={theme}>
        <div className="row">
          <span className="brand">CSESmith</span>
          <strong className="grow">{headingOf(scope)}</strong>
          {collected.length > 0 && (
            <button className="primary" disabled={!numbers} onClick={() => window.print()}>
              <Icon name="download" /> {numbers ? 'Save as PDF' : 'Preparing the pages…'}
            </button>
          )}
        </div>
        {numbers && (
          <p className="muted">
            {isSingle ? '' : `${countOf(collected.length, 'problem')} on ${countOf(numbers.total, 'page')}. `}In the print window, choose <strong>Save as PDF</strong> as the destination. Leave the scale as it is.
          </p>
        )}
        {error && (
          <>
            <Notice tone="warn">{error}</Notice>
            <div className="row">
              <a className="button" href={LIST_URL}>
                Open CSES
              </a>
              <button onClick={() => location.reload()}>
                <Icon name="reset" /> Reload
              </button>
            </div>
          </>
        )}
        {!error && !source && <p className="muted">Reading your list of problems…</p>}
        {source && queue.isRunning && (
          <>
            <Meter value={queue.done} total={queue.total} />
            <div className="row">
              <p className="grow">
                {queue.done} of {queue.total}: {queue.current}
              </p>
              {!isSingle && <button onClick={queue.stop}>Stop</button>}
            </div>
            {!isSingle && <p className="muted small">This takes {scope.kind === 'all' ? 'a few minutes' : 'a moment'} the first time, because CSES gets only a few requests at once. What is loaded stays in this browser.</p>}
          </>
        )}
        {(missing > 0 || isEmptyHanded) && (
          <>
            <Notice tone="warn">
              <p>{collected.length === 0 ? 'Nothing could be loaded.' : `${countOf(missing, 'solved problem')} ${missing === 1 ? 'is' : 'are'} not in this PDF yet.`}</p>
              {queue.failures.length > 0 && (
                <ul>
                  {queue.failures.slice(0, SHOWN_FAILURES).map((failure) => (
                    <li key={failure}>{failure}</li>
                  ))}
                </ul>
              )}
            </Notice>
            <div>
              <button onClick={retry}>
                <Icon name="reset" /> {collected.length === 0 ? 'Try again' : 'Load the missing ones'}
              </button>
            </div>
          </>
        )}
        {numbers && missingPictures > 0 && <Notice tone="warn">{countOf(missingPictures, 'picture')} could not be loaded. Reload this page to try again.</Notice>}
      </div>
      <div ref={book}>{topics.length > 0 && <Book topics={topics} kind={scope.kind} numbers={numbers} date={today} />}</div>
    </>
  );
}
