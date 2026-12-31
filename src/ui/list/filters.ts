import type { CatalogTask, TaskStatus } from '../../cses/types';

export type SortOrder = 'cses' | 'name' | 'most-solved' | 'least-solved' | 'hardest';
export type StatusFilter = 'all' | 'solved' | 'attempted' | 'todo';

export interface Filters {
  search: string;
  section: string;
  status: StatusFilter;
  isStarredOnly: boolean;
  sort: SortOrder;
}

export const SORT_LABELS: Record<SortOrder, string> = {
  cses: 'CSES order',
  name: 'Name',
  'most-solved': 'Most solved',
  'least-solved': 'Least solved',
  hardest: 'Lowest success rate',
};

export const STATUS_LABELS: Record<StatusFilter, string> = { all: 'All problems', solved: 'Solved', attempted: 'Tried, not solved', todo: 'Not tried' };

const STATUS_OF: Record<Exclude<StatusFilter, 'all'>, TaskStatus> = { solved: 'solved', attempted: 'attempted', todo: 'none' };

export const successRate = (task: CatalogTask): number | null => (task.solvedBy !== null && task.triedBy ? task.solvedBy / task.triedBy : null);

const COMPARE: Record<Exclude<SortOrder, 'cses'>, (a: CatalogTask, b: CatalogTask) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  'most-solved': (a, b) => (b.solvedBy ?? 0) - (a.solvedBy ?? 0),
  'least-solved': (a, b) => (a.solvedBy ?? 0) - (b.solvedBy ?? 0),
  hardest: (a, b) => (successRate(a) ?? 1) - (successRate(b) ?? 1),
};

export function applyFilters(tasks: CatalogTask[], filters: Filters, stars: Set<string>): CatalogTask[] {
  const words = filters.search.toLowerCase().split(/\s+/).filter(Boolean);
  const found = tasks.filter((task) => {
    const name = `${task.id} ${task.name}`.toLowerCase();
    return (
      words.every((word) => name.includes(word)) &&
      (!filters.section || task.section === filters.section) &&
      (filters.status === 'all' || task.status === STATUS_OF[filters.status]) &&
      (!filters.isStarredOnly || stars.has(task.id))
    );
  });
  return filters.sort === 'cses' ? found : found.sort(COMPARE[filters.sort]);
}
