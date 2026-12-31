import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { parseCatalog, parseResult, parseTask } from '../../src/cses/parse';
import { listPage, resultPage, taskPage } from '../fixtures/pages';

const dom = (html: string) => new JSDOM(html).window.document;

describe('task page', () => {
  it('reads the real public page', () => {
    const task = parseTask(dom(readFileSync('tests/fixtures/task.html', 'utf8')), '/problemset/task/1068');
    expect(task).toMatchObject({ id: '1068', name: 'Weird Algorithm', section: 'Introductory Problems', timeLimitSec: 1, submissions: [], status: 'unknown' });
    expect(task?.samples).toEqual([{ input: '3\n', output: '3 10 5 16 8 4 2 1\n' }]);
  });

  it('reads submissions when logged in', () => {
    const task = parseTask(dom(taskPage('1', [['12', 'full'], ['11', 'zero']])), '/problemset/task/1/');
    expect(task?.status).toBe('solved');
    expect(task?.submissions.map(({ id, accepted }) => [id, accepted])).toEqual([['12', true], ['11', false]]);
  });

  it('returns nothing for another page', () => {
    expect(parseTask(dom(taskPage('1')), '/problemset/list/')).toBeNull();
  });
});

describe('problem list', () => {
  it('reads names, sections, counts and status', () => {
    const tasks = parseCatalog(dom(listPage({ 1068: 'full', 1083: 'zero' })));
    expect(tasks).toHaveLength(6);
    expect(tasks[0]).toEqual({ id: '1068', name: 'Weird Algorithm', section: 'Introductory Problems', solvedBy: 1000, triedBy: 1100, status: 'solved' });
    expect(tasks[1]?.status).toBe('attempted');
    expect(tasks[5]).toMatchObject({ section: 'Graph Algorithms', status: 'none' });
  });

  it('does not guess the status when logged out', () => {
    expect(parseCatalog(dom(listPage({ 1068: 'full' }, false))).every((task) => task.status === 'unknown')).toBe(true);
  });
});

describe('result page', () => {
  const tests = [
    { verdict: 'ACCEPTED', input: '1 1', expected: '2', actual: '2' },
    { verdict: 'WRONG ANSWER', input: '5 5', expected: '10', actual: '11' },
  ];

  it('reads the verdict, code and test files', () => {
    const result = parseResult(dom(resultPage('9', '1', 'WRONG ANSWER', 'int main() {\n  a < b;\n}', tests, [['9', 'zero']])), '/problemset/result/9/');
    expect(result).toMatchObject({ submissionId: '9', taskId: '1', taskName: 'Sum Task', language: 'C++ (C++20)', verdict: 'wrong-answer', code: 'int main() {\n  a < b;\n}' });
    expect(result?.tests[1]).toEqual({ number: 2, verdict: 'wrong-answer', inputPreview: '5 5', inputUrl: '/save/1/92', expectedUrl: '/save/2/92', actualUrl: '/save/3/92' });
  });

  it('reports a submission that is still being judged', () => {
    const html = resultPage('9', '1', '', '', [], []).replace('READY', 'TESTING 3/10');
    expect(parseResult(dom(html), '/problemset/result/9/')?.verdict).toBe('pending');
  });
});
