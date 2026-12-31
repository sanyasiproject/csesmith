import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { parseAccount, parseCatalog, parseList, parseResult, parseSubmissionsPage, parseTask, withoutScripts } from '../../src/cses/parse';
import { listPage, resultPage, taskPage, viewPage, type FakeLink } from '../fixtures/pages';

const dom = (html: string) => new JSDOM(html).window.document;
const link = (id: string, score: string, time = '2026-07-07 09:36:07'): FakeLink => ({ id, score, time });

describe('withoutScripts', () => {
  it('removes scripts and handlers, and nothing else', () => {
    const html = `<body class="a" onload="go('>')"><script>if (1 < 2) run();</script><a class="menu" onclick='x("1")' href="/?q= onclick=1">M</a><img onerror=go() src="x"><pre>&lt;p onclick="a()"&gt; if (a < b) on = "c";</pre></body>`;
    expect(withoutScripts(html)).toBe(`<body class="a"><a class="menu" href="/?q= onclick=1">M</a><img src="x"><pre>&lt;p onclick="a()"&gt; if (a < b) on = "c";</pre></body>`);
  });

  it('keeps everything the extension reads from the real page', () => {
    const html = readFileSync('tests/fixtures/task.html', 'utf8');
    const clean = withoutScripts(html);
    expect(html).toMatch(/onclick=/);
    expect(clean).not.toMatch(/<script|\son[a-z]+="/i);
    expect(parseTask(dom(clean), '/problemset/task/1068')).toEqual(parseTask(dom(html), '/problemset/task/1068'));
  });
});

describe('task page', () => {
  it('reads the real public page', () => {
    const task = parseTask(dom(readFileSync('tests/fixtures/task.html', 'utf8')), '/problemset/task/1068');
    expect(task).toMatchObject({ id: '1068', name: 'Weird Algorithm', section: 'Introductory Problems', timeLimitSec: 1, submissions: [], status: 'unknown' });
    expect(task?.samples).toEqual([{ input: '3\n', output: '3 10 5 16 8 4 2 1\n' }]);
  });

  it('reads submissions when logged in', () => {
    const task = parseTask(dom(taskPage('1', [link('12', 'full'), link('11', 'zero')])), '/problemset/task/1/');
    expect(task?.status).toBe('solved');
    expect(task?.submissions).toEqual([
      { id: '12', time: '2026-07-07 09:36:07', accepted: true, isJudged: true },
      { id: '11', time: '2026-07-07 09:36:07', accepted: false, isJudged: true },
    ]);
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

describe('account', () => {
  it('is the last part of the profile link', () => {
    expect(parseAccount(dom(taskPage('1')))).toBe('1');
    expect(parseList(dom(listPage({}))).accountId).toBe('1');
    expect(parseAccount(dom(taskPage('1', [], false)))).toBeNull();
    expect(parseAccount(dom('<p>Something else</p>'))).toBeNull();
  });
});

describe('results page of a problem', () => {
  // Copied from a real page, with other numbers and shortened.
  const REAL = `<div class="header"><a class="account" href="https://cses.fi/user/77">me</a></div><div class="content-wrapper"><div class="content"><p>Number of submissions: 2</p>
<div class="pager wide"><a class="prev">&lt;</a><a class="current" href="https://cses.fi/problemset/view/1635/1">1</a><a class="next">&gt;</a></div>
<table class="wide"><thead><tr><th>time</th><th>lang</th></tr></thead><tbody>
<tr><td>2026-07-07 09:36:07</td><td>C++</td><td>0.76 s</td><td>744 ch.</td><td class="task-score icon full"></td><td><a class="details-link" href="https://cses.fi/problemset/result/178/">details</a></td></tr>
<tr><td>2026-07-07 09:30:00</td><td>C++</td><td>--</td><td>744 ch.</td><td class="task-score icon pending"></td><td><a class="details-link" href="https://cses.fi/problemset/result/177/">details</a></td></tr>
</tbody></table></div></div>`;

  it('reads the times, the result and whether CSES is still judging', () => {
    expect(parseSubmissionsPage(dom(REAL))).toEqual({
      accountId: '77',
      total: 2,
      submissions: [
        { id: '178', time: '2026-07-07 09:36:07', accepted: true, isJudged: true },
        { id: '177', time: '2026-07-07 09:30:00', accepted: false, isJudged: false },
      ],
      otherPages: [],
    });
  });

  it('finds further pages, an empty list and a missing list', () => {
    const five = ['5', '4', '3', '2', '1'].map((id) => link(id, 'zero'));
    const middle = parseSubmissionsPage(dom(viewPage('1068', five, 2, 2)));
    expect([middle.total, middle.submissions.map(({ id }) => id), middle.otherPages]).toEqual([5, ['3', '2'], [1, 3]]);
    expect(parseSubmissionsPage(dom(viewPage('1068', [], 1, 2)))).toMatchObject({ total: 0, submissions: [], otherPages: [] });
    expect(parseSubmissionsPage(dom(viewPage('1068', [], 1, 2, false)))).toMatchObject({ accountId: null, total: null });
  });
});

describe('result page', () => {
  const tests = [
    { verdict: 'ACCEPTED', input: '1 1', expected: '2', actual: '2' },
    { verdict: 'WRONG ANSWER', input: '5 5', expected: '10', actual: '11' },
  ];

  it('reads the verdict, code and test files', () => {
    const result = parseResult(dom(resultPage('9', '1', 'WRONG ANSWER', 'int main() {\n  a < b;\n}', tests, [link('9', 'zero')])), '/problemset/result/9/');
    expect(result).toMatchObject({ submissionId: '9', taskId: '1', taskName: 'Sum Task', language: 'C++ (C++20)', verdict: 'wrong-answer', code: 'int main() {\n  a < b;\n}' });
    expect(result?.tests[1]).toEqual({ number: 2, verdict: 'wrong-answer', inputPreview: '5 5', inputUrl: '/save/1/92', expectedUrl: '/save/2/92', actualUrl: '/save/3/92' });
  });

  it('reports a submission that is still being judged', () => {
    const html = resultPage('9', '1', '', '', [], []).replace('READY', 'TESTING 3/10');
    expect(parseResult(dom(html), '/problemset/result/9/')?.verdict).toBe('pending');
  });
});
