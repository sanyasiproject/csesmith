import { useEffect, useLayoutEffect, useState } from 'react';
import { currentStreak, groupPerDay, listSubmissions } from '../../analysis/activity';
import { dayOf } from '../../analysis/dates';
import { fetchList } from '../../cses/api';
import type { ProblemList } from '../../cses/types';
import { askBackground } from '../../github/askBackground';
import { AnalysisTab } from '../analysis/AnalysisTab';
import { useHistory } from '../analysis/useHistory';
import { Icon } from '../common';
import { useDelayedSave, usePageTheme, useSettings } from '../hooks';
import { readAddress, START_FILTERS, writeAddress, type Filters, type View } from './filters';
import { ProblemsTab } from './ProblemsTab';

const REFRESH_AFTER_MS = 30_000;

// Coming back to this tab shows what was solved in another one.
function useProblemList(start: ProblemList): ProblemList {
  const [list, setList] = useState(start);
  useEffect(() => {
    let loadedAt = Date.now();
    const refresh = () => {
      if (document.hidden || Date.now() - loadedAt < REFRESH_AFTER_MS) return;
      loadedAt = Date.now();
      // Without a connection the list on screen simply stays.
      fetchList().then((next) => next.tasks.length > 0 && setList(next), () => undefined);
    };
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);
  return list;
}

interface Place {
  scroll?: number;
}

const cameBack = (): boolean => (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'back_forward';

// The view and the filters are part of the address, so Back, reload and bookmarks keep them.
function useAddress(): [view: View, filters: Filters, changeFilters: (filters: Filters) => void] {
  const [view, setView] = useState<View>(() => readAddress(location.hash).view);
  const [filters, setFilters] = useState(() => readAddress(location.hash).filters ?? START_FILTERS);
  const [visits, setVisits] = useState(0);
  const { schedule, flush } = useDelayedSave(() => history.replaceState(history.state, '', writeAddress(view, filters)), 300);

  useEffect(() => {
    const read = () => {
      const address = readAddress(location.hash);
      setView(address.view);
      if (address.filters) setFilters(address.filters);
      setVisits((count) => count + 1);
    };
    // Before a link is followed, the last letters typed and the scroll position are saved with this page.
    const leave = (event: MouseEvent) => {
      if (!event.composedPath().some((node) => node instanceof HTMLAnchorElement)) return;
      flush();
      history.replaceState({ ...history.state, scroll: scrollY } satisfies Place, '');
    };
    window.addEventListener('hashchange', read);
    window.addEventListener('click', leave, true);
    return () => {
      window.removeEventListener('hashchange', read);
      window.removeEventListener('click', leave, true);
    };
  }, [flush]);

  // A link starts at the top, Back returns to the old place.
  useLayoutEffect(() => {
    if (visits > 0 || cameBack()) scrollTo(0, (history.state as Place | null)?.scroll ?? 0);
  }, [visits]);

  const changeFilters = (next: Filters) => {
    setFilters(next);
    schedule();
  };
  return [view, filters, changeFilters];
}

export function ListPage({ start }: { start: ProblemList }) {
  const theme = usePageTheme();
  const { hideTopics } = useSettings();
  const { accountId, tasks } = useProblemList(start);
  const [view, filters, changeFilters] = useAddress();
  const [isOriginal, setOriginal] = useState(false);
  const isAnalysis = view === 'analysis';
  const [wasOpened, setWasOpened] = useState(isAnalysis);
  if (isAnalysis && !wasOpened) setWasOpened(true);
  const state = useHistory(accountId, tasks, isAnalysis);
  const streak = !state.isComplete ? 0 : currentStreak(groupPerDay(listSubmissions(state.history ?? new Map())).keys(), dayOf(Date.now()));

  useEffect(() => void document.documentElement.classList.toggle('csesmith-original', isOriginal), [isOriginal]);

  // A page that is not on screen stays in place, so a running save goes on and no choice is lost.
  return (
    <div className="smith list" data-theme={theme}>
      {isOriginal && <button onClick={() => setOriginal(false)}>Back to CSESmith</button>}
      <div className="stack" hidden={isOriginal} style={{ gap: 20 }}>
        <div className="head row">
          <h2 className="brand">CSESmith</h2>
          <nav className="tabs" aria-label="CSESmith">
            <a href={writeAddress('problems', filters)} aria-current={isAnalysis ? undefined : 'page'}>
              Problems
            </a>
            <a href={writeAddress('analysis')} aria-current={isAnalysis ? 'page' : undefined}>
              Analysis{state.queue.isRunning && ` (${state.queue.done} of ${state.queue.total})`}
            </a>
          </nav>
          <span className="grow" />
          <button className="plain" onClick={() => setOriginal(true)}>
            <Icon name="list" /> Original list
          </button>
          <button className="plain" onClick={() => void askBackground({ type: 'open-settings' })}>
            <Icon name="settings" /> Settings
          </button>
        </div>
        <div className="stack" hidden={isAnalysis} style={{ gap: 20 }}>
          <ProblemsTab tasks={tasks} isLoggedIn={accountId !== null} hideTopics={hideTopics} filters={filters} streak={streak} onChange={changeFilters} />
        </div>
        {wasOpened && (
          <div hidden={!isAnalysis}>
            <AnalysisTab tasks={tasks} isLoggedIn={accountId !== null} hideTopics={hideTopics} state={state} />
          </div>
        )}
      </div>
    </div>
  );
}
