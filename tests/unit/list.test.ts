import { describe, expect, it } from 'vitest';
import type { CatalogTask } from '../../src/cses/types';
import { PLAIN_LONG } from '../../src/runner/constants';
import type { FailureRecord } from '../../src/storage/types';
import { applyFilters, type Filters } from '../../src/ui/list/filters';
import { findWeakAreas } from '../../src/analysis/progress';

const task = (id: string, name: string, section: string, solvedBy: number, triedBy: number): CatalogTask => ({ id, name, section, solvedBy, triedBy, status: 'none' });
const tasks = [task('1', 'Beta Sum', 'Graphs', 90, 100), task('2', 'Alpha', 'Trees', 10, 50), task('3', 'Gamma Sum', 'Graphs', 50, 60)];
const filters: Filters = { search: '', section: '', status: 'all', isStarredOnly: false, sort: 'cses' };
const failure = (taskId: string, firstGuess: FailureRecord['firstGuess'], judgement: FailureRecord['judgement']): FailureRecord => ({ taskId, verdict: 'wrong-answer', firstGuess, judgement, openedAt: 1 });
const ids = (part: Partial<Filters>, stars: string[] = []) => applyFilters(tasks, { ...filters, ...part }, new Set(stars)).map(({ id }) => id).join('');

describe('problem list', () => {
  it('searches, filters and sorts together', () => {
    expect(ids({ search: 'sum' })).toBe('13');
    expect(ids({ section: 'Graphs', sort: 'least-solved' })).toBe('31');
    expect(ids({ sort: 'hardest' })).toBe('231');
    expect(ids({ isStarredOnly: true }, ['2'])).toBe('2');
  });
  it('counts weak topics from failures and bugs only from right first guesses', () => {
    const weak = findWeakAreas([failure('1', 'overflow', 'match'), failure('3', 'modulo', 'no-match'), failure('2', null, null)], tasks);
    expect(weak).toEqual({ topics: [['Graphs', 2], ['Trees', 1]], bugs: [['overflow', 1]], guesses: 2, rightGuesses: 1 });
  });
});

describe('note about long', () => {
  it.each([['long x;', true], ['vector<long> a;', true], ['long long x;', false], ['unsigned long long x;', false], ['long double d;', false], ['int longest;', false]])('%s → %s', (code, isNoted) => {
    expect(PLAIN_LONG.test(code)).toBe(isNoted);
  });
});
