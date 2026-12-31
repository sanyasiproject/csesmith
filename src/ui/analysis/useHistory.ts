import { useEffect, useMemo, useState } from 'react';
import { isOutdated, loadHistory, readHistory } from '../../analysis/history';
import { REQUEST_GAP_MS } from '../../cses/constants';
import type { CatalogTask } from '../../cses/types';
import type { TaskHistory } from '../../storage/types';
import { useQueue, type Queue } from '../hooks';

// A few new problems are loaded without asking. More than this waits for the button.
const LOAD_WITHOUT_ASKING = 20;

export interface HistoryState {
  // Null until the browser's storage has been read.
  history: Map<string, TaskHistory> | null;
  waiting: CatalogTask[];
  // False while numbers such as the streak could still be too low.
  isComplete: boolean;
  queue: Queue<CatalogTask>;
}

export function useHistory(accountId: string | null, tasks: CatalogTask[], isAnalysisOpen: boolean): HistoryState {
  const [history, setHistory] = useState<Map<string, TaskHistory> | null>(null);
  const [readCount, setReadCount] = useState(0);
  const queue = useQueue<CatalogTask>(async ({ id }) => {
    if (!accountId) return;
    const loaded = await loadHistory(accountId, id);
    setHistory((current) => new Map(current).set(id, loaded));
  }, REQUEST_GAP_MS);
  const waiting = useMemo(() => (history ? tasks.filter((task) => isOutdated(task, history.get(task.id))) : []), [history, tasks]);
  const isUsed = history !== null && (isAnalysisOpen || history.size > 0);

  useEffect(() => {
    if (!accountId) return;
    void readHistory(accountId).then((found) => {
      setHistory(found);
      setReadCount((count) => count + 1);
    });
  }, [accountId, tasks]);

  useEffect(() => {
    if (isUsed && waiting.length <= LOAD_WITHOUT_ASKING) void queue.start(waiting);
  }, [isUsed, readCount]);

  return { history, waiting, isComplete: history !== null && waiting.length === 0, queue };
}
