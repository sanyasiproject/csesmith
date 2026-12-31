import type { CatalogTask, TaskStatus } from '../../cses/types';

export type SortOrder = 'cses' | 'name' | 'most-solved' | 'least-solved' | 'hardest';
export type StatusFilter = 'all' | 'solved' | 'left' | 'attempted' | 'todo';
export type View = 'problems' | 'analysis';

export interface Filters {
  search: string;
  section: string;
  status: StatusFilter;
  isStarredOnly: boolean;
  sort: SortOrder;
}

// What the address after # says. Filters are missing when the address does not mention them.
export interface Address {
  view: View;
  filters: Filters | null;
}

export const START_FILTERS: Filters = { search: '', section: '', status: 'all', isStarredOnly: false, sort: 'cses' };

export const SORT_LABELS: Record<SortOrder, string> = {
  cses: 'CSES order',
  name: 'Name',
  'most-solved': 'Most solved',
  'least-solved': 'Least solved',
  hardest: 'Hardest first',
};

export const STATUS_LABELS: Record<StatusFilter, string> = {
  all: 'All',
  solved: 'Solved',
  left: 'Left',
  attempted: 'Tried',
  todo: 'Not tried',
};

// What a status button says in full, and the mark it shows.
export const STATUS_HINTS: Record<StatusFilter, string> = { all: 'All problems', solved: 'Solved', left: 'Left to solve: tried or not tried', attempted: 'Tried, not solved', todo: 'Not tried' };
export const STATUS_MARKS: Partial<Record<StatusFilter, TaskStatus>> = { solved: 'solved', attempted: 'attempted', todo: 'none' };

const STATUS_OF: Record<Exclude<StatusFilter, 'all'>, TaskStatus[]> = { solved: ['solved'], left: ['attempted', 'none'], attempted: ['attempted'], todo: ['none'] };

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
      (filters.status === 'all' || STATUS_OF[filters.status].includes(task.status)) &&
      (!filters.isStarredOnly || stars.has(task.id))
    );
  });
  return filters.sort === 'cses' ? found : found.sort(COMPARE[filters.sort]);
}

export function writeAddress(view: View, filters: Partial<Filters> = {}): string {
  const { search, section, status, sort, isStarredOnly } = { ...START_FILTERS, ...filters };
  const parts = { search, topic: section, status: status === 'all' ? '' : status, sort: sort === 'cses' ? '' : sort, starred: isStarredOnly ? 'yes' : '' };
  const query = new URLSearchParams(Object.entries(parts).filter(([, value]) => value)).toString();
  return `#${view}${query && `?${query}`}`;
}

export function readAddress(hash: string): Address {
  const [view, query] = hash.slice(1).split('?');
  if (view === 'analysis') return { view, filters: null };
  if (view !== 'problems') return { view: 'problems', filters: null };
  const parts = new URLSearchParams(query);
  const status = parts.get('status') ?? '';
  const sort = parts.get('sort') ?? '';
  return {
    view,
    filters: {
      search: parts.get('search') ?? '',
      section: parts.get('topic') ?? '',
      status: Object.hasOwn(STATUS_LABELS, status) ? (status as StatusFilter) : 'all',
      isStarredOnly: parts.get('starred') === 'yes',
      sort: Object.hasOwn(SORT_LABELS, sort) ? (sort as SortOrder) : 'cses',
    },
  };
}
