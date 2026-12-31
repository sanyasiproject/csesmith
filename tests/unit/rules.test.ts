import { describe, expect, it } from 'vitest';
import { judgeGuess } from '../../src/engine/judge';
import { findBugs } from '../../src/engine/rules';
import { firstDifference, sameOutput } from '../../src/engine/tokens';
import type { FailedCase, FailureContext } from '../../src/engine/types';

const wrong = (input: string, expected: string, actual: string): FailedCase => ({ verdict: 'wrong-answer', input, expected, actual });
const context = (cases: FailedCase[], extra: Partial<FailureContext> = {}): FailureContext => ({
  verdict: cases[0]?.verdict ?? 'wrong-answer',
  cases,
  failedTests: 6,
  totalTests: 10,
  code: 'int main() {}',
  language: 'cpp',
  ...extra,
});
const top = (value: FailureContext) => findBugs(value)[0];

describe('outputs', () => {
  it('ignores spaces and line breaks', () => {
    expect(sameOutput('1 2\n3\n', '1\n2 3')).toBe(true);
    expect(sameOutput('1 2', '1 2 3')).toBe(false);
  });

  it('finds the first difference', () => {
    expect(firstDifference('1 2 3', '1 5 3')).toEqual({ index: 1, expected: '2', actual: '5' });
    expect(firstDifference('1 2', '1')).toEqual({ index: 1, expected: '2', actual: '(nothing)' });
    expect(firstDifference('1 2', '1  2')).toBeNull();
  });
});

describe('bug rules', () => {
  it.each([
    ['overflow by 2^32', [wrong('2 1500000000 1500000000', '3000000000', '-1294967296')], 'overflow'],
    ['missing modulo', [wrong('50', '596970424', '2597596988603')], 'modulo'],
    ['negative modulo', [wrong('4', '1000000004', '-3')], 'modulo'],
    ['one too few', [wrong('5 1', '5', '4'), wrong('9 1', '9', '8')], 'off-by-one'],
    ['wrong letter case', [wrong('3', 'YES', 'Yes')], 'output-format'],
    ['debug text in the output', [wrong('3', '7', 'sum: 7')], 'output-format'],
  ])('%s', (_name, cases, type) => {
    expect(top(context(cases))).toEqual({ type, strength: 'strong' });
  });

  it('sees a rare failure on the smallest input as an edge case', () => {
    expect(top(context([wrong('1', '0', '7')], { failedTests: 1 }))).toEqual({ type: 'edge-case', strength: 'strong' });
  });

  it('tells an endless loop from a slow algorithm', () => {
    const late = (input: string): FailedCase => ({ verdict: 'time-limit', input, expected: '1', actual: '' });
    expect(top(context([late('3')]))?.type).toBe('infinite-loop');
    expect(top(context([late('200000000')], { code: 'sync_with_stdio' }))).toEqual({ type: 'slow-algorithm', strength: 'strong' });
  });

  it('finds nothing certain in an ordinary wrong answer', () => {
    expect(findBugs(context([wrong('8 3', '41', '17')])).some((item) => item.strength === 'strong')).toBe(false);
  });
});

describe('judging a guess', () => {
  it('covers every answer', () => {
    expect(judgeGuess('overflow', [{ type: 'overflow', strength: 'strong' }])).toBe('match');
    expect(judgeGuess('modulo', [{ type: 'overflow', strength: 'strong' }])).toBe('no-match');
    expect(judgeGuess('edge-case', [{ type: 'edge-case', strength: 'weak' }])).toBe('possible');
    expect(judgeGuess('overflow', [])).toBe('unknown');
    expect(judgeGuess('wrong-algorithm', [])).toBe('possible');
  });
});
