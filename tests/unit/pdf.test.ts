import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import { parseStudyPages } from '../../src/cses/parse';
import type { CatalogTask, TaskStatus } from '../../src/cses/types';
import { CONTENTS_KEY, groupTopics, numberPages, toRoman } from '../../src/pdf/book';
import { cleanAnalysis, cleanOwnCode, cleanQuestion } from '../../src/pdf/clean';
import { ALL_SOLVED, readScope, writeScope, type PdfScope } from '../../src/pdf/scope';
import type { Chapter } from '../../src/pdf/types';
import { modelPage, notFoundPage, taskPage } from '../fixtures/pages';
import { FULL_STUDY, HOSTILE_STUDY } from '../fixtures/study';

const { window } = new JSDOM('');
const dom = (html: string) => new JSDOM(html).window.document;
const element = (html: string) => {
  const holder = window.document.createElement('div');
  holder.innerHTML = html;
  return holder;
};

beforeAll(() => {
  Object.assign(globalThis, { document: window.document, Node: window.Node, Element: window.Element });
});

describe('pages of a solved problem', () => {
  it('reads the question, the limits, the submissions and the analysis', () => {
    const links = [{ id: '12', score: 'full', time: '2026-07-07 09:36:07' }];
    const pages = parseStudyPages(dom(taskPage('7', links)), dom(modelPage('7', '<p>Add them.</p>', links)));
    expect(pages).toMatchObject({ accountId: '1', limits: ['Time limit: 1.00 s', 'Memory limit: 512 MB'], submissions: [{ id: '12', accepted: true }] });
    expect(pages.question?.textContent).toContain('Print their sum');
    expect(pages.analysis?.textContent).toBe('Add them.');
  });

  it('does not take a page without the analysis tab for an empty analysis', () => {
    expect(() => parseStudyPages(dom(taskPage('7')), dom(notFoundPage()))).toThrow('analysis');
  });
});

describe('question', () => {
  it('is split into parts, with the samples beside each other', () => {
    const clean = element(cleanQuestion(element(FULL_STUDY.question!)));
    expect([...clean.querySelectorAll('.part > h3')].map((heading) => heading.textContent)).toEqual(['Input', 'Output', 'Constraints', 'Example']);
    expect(clean.querySelectorAll('.part.constraint li')).toHaveLength(2);
    expect([...clean.querySelectorAll('.samples.beside pre')].map((pre) => pre.textContent)).toEqual(['5\n3 9 -2 7 1\n', '16\n']);
    expect(clean.textContent).not.toContain('Input:');
    expect(clean.querySelector('img')?.getAttribute('src')).toMatch(/^https:\/\/cses\.fi\/file\//);
    expect(clean.querySelectorAll('.katex').length).toBeGreaterThan(5);
  });

  it('puts wide samples below each other and leaves a single block alone', () => {
    const wide = element(cleanQuestion(element(`<h1>Example</h1><p>Input:</p><pre>${'1 '.repeat(40)}</pre><p>Output:</p><pre>1</pre>`)));
    expect(wide.querySelector('.samples')?.className).toBe('samples');
    const interactive = element(cleanQuestion(element('<h1>Example</h1><pre>3\n? 1 2\n</pre>')));
    expect(interactive.querySelector('.samples')).toBeNull();
    expect(interactive.querySelector('pre')?.textContent).toBe('3\n? 1 2\n');
  });

  it('keeps every sample of a problem with several', () => {
    const sample = (name: string) => `<h1>${name}</h1><p>Input:</p><pre>1</pre><p>Output:</p><pre>2</pre>`;
    expect(element(cleanQuestion(element(sample('Example 1') + sample('Example 2')))).querySelectorAll('.samples.beside')).toHaveLength(2);
  });
});

describe('analysis', () => {
  it('keeps every solution, its text and its code', () => {
    const { html, solutions } = cleanAnalysis(element(FULL_STUDY.analysis!))!;
    const clean = element(html);
    expect(solutions).toBe(2);
    expect([...clean.querySelectorAll('h3.solution')].map((heading) => heading.textContent)).toEqual(['Solution 1 (sorting)', 'Solution 2 (one pass)']);
    expect([...clean.querySelectorAll('.listing-title')].map((title) => title.textContent)).toEqual(['C++', 'C++', 'Python']);
    const original = [...element(FULL_STUDY.analysis!).querySelectorAll('pre')].map((pre) => pre.textContent!.trim());
    expect([...clean.querySelectorAll('.listing pre')].map((pre) => pre.textContent)).toEqual(original);
    expect([...clean.querySelectorAll('.listing')].map((listing) => listing.classList.contains('whole'))).toEqual([true, false, true]);
    expect(clean.querySelector('.tok-keyword')).not.toBeNull();
    expect([...clean.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual(['https://en.wikipedia.org/wiki/Sorting_algorithm', 'https://cses.fi/problemset/task/1068']);
    expect(clean.textContent).toContain('Back to the first solution');
  });

  it('finds solutions that are named in another way', () => {
    const named = (...names: string[]) => cleanAnalysis(element(names.map((name) => `<h1>${name}</h1><p>text</p>`).join('')))!.solutions;
    expect(named('C++ solution', 'Python solution', 'References')).toBe(2);
    expect(named('First approach: Segment tree', 'Additional resources', 'Second approach')).toBe(2);
    expect(named('Solution 1: O(n ^ 4) approach', 'Solution 2 (hashing)', 'Proof')).toBe(2);
    expect(named('Faulty greedy approaches', 'References')).toBe(1);
  });

  it('is null when CSES has none', () => {
    expect(cleanAnalysis(element(' \n '))).toBeNull();
    expect(cleanAnalysis(element('<p> </p>'))).toBeNull();
    expect(cleanAnalysis(element('<center><img src="/file/1"></center>'))).not.toBeNull();
  });

  it('lets one formula define a short name for the next', () => {
    const { html } = cleanAnalysis(element('<p><span class="math math-inline">\\gdef\\d{\\mathrm{dist}}</span><span class="math math-inline">\\d + 1</span></p>'))!;
    expect(element(html).textContent).toContain('dist');
    expect(html).not.toContain('katex-error');
  });
});

describe('safety', () => {
  it('drops scripts, handlers, forms, styles and other addresses', () => {
    for (const html of [cleanQuestion(element(HOSTILE_STUDY.question!)), cleanAnalysis(element(HOSTILE_STUDY.analysis!))!.html]) {
      const clean = element(html);
      expect(clean.textContent).toContain('Safe');
      expect(clean.querySelectorAll('script, iframe, form, input, svg[onload], [id]')).toHaveLength(0);
      expect([...clean.querySelectorAll('*')].flatMap((el) => [...el.attributes]).filter(({ name, value }) => name.startsWith('on') || /^\s*(javascript|http):/i.test(value))).toEqual([]);
      expect(clean.querySelectorAll('p[style]')).toHaveLength(0);
    }
  });

  it('writes own code as text', () => {
    const clean = element(cleanOwnCode('cout << "<img src=x onerror=alert(1)>";\n', 'C++20'));
    expect(clean.querySelector('img')).toBeNull();
    expect(clean.querySelector('pre')?.textContent).toBe('cout << "<img src=x onerror=alert(1)>";');
  });
});

describe('address of the PDF page', () => {
  it('keeps what the PDF holds', () => {
    const scopes: PdfScope[] = [ALL_SOLVED, { kind: 'task', value: '1068' }, { kind: 'topic', value: 'Sorting & Searching #2' }];
    expect(scopes.map((scope) => readScope(writeScope(scope)))).toEqual(scopes);
    expect(writeScope(ALL_SOLVED)).toBe('');
    expect(readScope('#anything')).toEqual(ALL_SOLVED);
  });
});

describe('book', () => {
  const task = (id: string, section: string, status: TaskStatus): CatalogTask => ({ id, name: `Task ${id}`, section, status, solvedBy: null, triedBy: null });
  const chapter = (taskId: string, topic: string): Chapter => ({ taskId, topic, name: `Task ${taskId}`, limits: [], question: '', analysis: '', solutions: 1, own: null });
  const tasks = [task('1', 'First', 'solved'), task('2', 'First', 'none'), task('3', 'Empty', 'none'), task('4', 'Last', 'solved'), task('5', 'First', 'solved')];
  const topics = groupTopics([chapter('4', 'Last'), chapter('5', 'First'), chapter('1', 'First')], tasks);

  it('keeps the order of CSES and leaves out empty topics', () => {
    expect(topics.map(({ name, number, chapters, problems }) => [name, number, chapters.map(({ taskId }) => taskId), problems.map(({ isSolved }) => isSolved)])).toEqual([
      ['First', 1, ['1', '5'], [true, false, true]],
      ['Last', 2, ['4'], [true]],
    ]);
  });

  it('numbers problems with roman numerals', () => {
    expect([1, 2, 3, 4, 5, 6, 9, 10, 14, 19, 24, 37, 40, 49, 99, 100].map(toRoman)).toEqual(['i', 'ii', 'iii', 'iv', 'v', 'vi', 'ix', 'x', 'xiv', 'xix', 'xxiv', 'xxxvii', 'xl', 'xlix', 'xcix', 'c']);
  });

  it('counts cover, contents, topic pages and long problems', () => {
    const numbers = numberPages(topics, new Map([[CONTENTS_KEY, 2], ['1', 3], ['5', 1], ['4', 2]]), true);
    expect([...numbers.topics.values()]).toEqual([4, 9]);
    expect(Object.fromEntries(numbers.chapters)).toEqual({ 1: 5, 5: 8, 4: 10 });
    expect(numbers.total).toBe(11);
  });

  it('leaves out the topic page when there is one topic only', () => {
    const numbers = numberPages(topics.slice(0, 1), new Map([[CONTENTS_KEY, 1], ['1', 3], ['5', 1]]), false);
    expect(Object.fromEntries(numbers.chapters)).toEqual({ 1: 3, 5: 6 });
    expect([numbers.total, numbers.topics.size]).toEqual([6, 0]);
  });

  it('gives a topic the same colour in every PDF', () => {
    expect(groupTopics([chapter('4', 'Last')], tasks)[0]?.color).toEqual(topics[1]?.color);
    expect(topics[0]?.color).not.toEqual(topics[1]?.color);
  });
});
