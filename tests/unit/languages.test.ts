import { describe, expect, it } from 'vitest';
import { guessesFor, judgeGuess } from '../../src/engine/judge';
import { findBugs } from '../../src/engine/rules';
import type { FailureContext } from '../../src/engine/types';
import { fileContent, filePath } from '../../src/github/files';
import { languageFromCses, languageOf, versionFor } from '../../src/languages/helpers';
import { DEFAULT_TEMPLATES } from '../../src/storage/constants';
import { upgradeValue } from '../../src/storage/upgrade';

const context = (part: Partial<FailureContext>): FailureContext => ({ verdict: 'wrong-answer', cases: [], failedTests: 1, totalTests: 10, code: '', language: 'python', ...part });
const RECURSIVE = 'def dfs(v):\n    for u in g[v]:\n\n        dfs(u)\n\ndfs(1)\n';

describe('languages', () => {
  it('knows the language of a version and of a CSES submission', () => {
    expect([languageOf('C++11'), languageOf('PyPy3')]).toEqual(['cpp', 'python']);
    expect([versionFor('cpp', 'C++17'), versionFor('cpp', 'PyPy3'), versionFor('python', 'C++17')]).toEqual(['C++17', 'C++20', 'CPython3']);
    expect(['C++ (C++20)', 'Python3 (PyPy3)', 'Java', 'C'].map(languageFromCses)).toEqual(['cpp', 'python', null, null]);
  });
  it('saves Python as .py with # comments', () => {
    const solution = { taskId: '1083', taskName: 'Missing Number', section: 'Introductory Problems', language: 'Python3 (PyPy3)', submissionId: '1', code: 'print(1)' };
    expect(filePath(solution, { folder: '', filePattern: '{number}.{ext}' })).toBe('1083.py');
    expect(fileContent(solution, { addLink: true })).toMatch(/^# Problem: Missing Number\n# Link: https:\/\/cses\.fi\/problemset\/task\/1083\n/);
  });
});

describe('guesses for Python', () => {
  it('never talks about overflow, because Python numbers have no limit', () => {
    expect(guessesFor('wrong-answer', 'python')).not.toContain('overflow');
    expect(guessesFor('wrong-answer', 'cpp')).toContain('overflow');
    expect(findBugs(context({ cases: [{ verdict: 'wrong-answer', input: '9', expected: '4294967301', actual: '5' }] })).map(({ type }) => type)).not.toContain('overflow');
  });
  it('sees slow input() and deep recursion', () => {
    const late = { verdict: 'time-limit' as const, input: '1 '.repeat(30_000), expected: '1', actual: '' };
    expect(findBugs(context({ verdict: 'time-limit', cases: [late], code: 'for _ in range(9): x = input()' })).map(({ type }) => type)).toContain('slow-io');
    expect(findBugs(context({ verdict: 'time-limit', cases: [late], code: 'import sys\ninput = sys.stdin.readline\ninput()' })).map(({ type }) => type)).not.toContain('slow-io');
    const crashed = { verdict: 'runtime-error' as const, input: '5000\n1 2', expected: '1', actual: '' };
    expect(judgeGuess('recursion', findBugs(context({ verdict: 'runtime-error', cases: [crashed], code: RECURSIVE })))).toBe('possible');
    expect(judgeGuess('recursion', findBugs(context({ verdict: 'runtime-error', cases: [crashed], code: 'def f(x):\n    return x\nf(1)\nf(2)' })))).toBe('unknown');
  });
});

describe('data saved by version 0.1.0', () => {
  it('keeps the code, template and stress test', () => {
    expect(upgradeValue('draft:1', { code: 'mine' }, 'C++17')).toEqual({ version: 'C++17', codes: { cpp: 'mine', python: null } });
    expect(upgradeValue('settings', { template: 'T', standard: 'C++17', repo: 'a/b' }, 'C++20')).toEqual({ repo: 'a/b', version: 'C++17', templates: { cpp: 'T', python: DEFAULT_TEMPLATES.python } });
    expect(upgradeValue('stress:1', { bruteForce: 'b', generator: 'g' }, 'C++20')).toEqual({ bruteForce: { language: 'cpp', code: 'b' }, generator: { language: 'cpp', code: 'g' } });
  });
  it('leaves new data and other items alone', () => {
    expect(upgradeValue('draft:1', { version: 'PyPy3', codes: { cpp: null, python: 'x' } }, 'C++20')).toBeNull();
    expect(upgradeValue('timer:1', { seconds: 1, isRunning: false }, 'C++20')).toBeNull();
  });
});
