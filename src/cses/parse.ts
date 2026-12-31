import { SELECTORS } from './constants';
import type { CatalogTask, ProblemList, ResultPage, Sample, StudyPages, SubmissionLink, SubmissionsPage, TaskPage, TaskStatus, TestResult, Verdict } from './types';

const text = (el: Element | null | undefined): string => (el?.textContent ?? '').replace(/\u00a0/g, ' ').trim();

const idFrom = (href: string | null | undefined, kind: 'task' | 'result'): string | null =>
  new RegExp(`/problemset/${kind}/(\\d+)`).exec(href ?? '')?.[1] ?? null;

// Extension pages may not hold inline scripts, and Chrome reports those of a CSES page as errors.
export const withoutScripts = (html: string): string =>
  html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<[a-z](?:"[^"]*"|'[^']*'|[^'">])*>/gi, (tag) => tag.replace(/("[^"]*"|'[^']*')|\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, (_, value?: string) => value ?? ''));

// The number at the end of the profile link, or null when logged out.
export function parseAccount(doc: Document): string | null {
  const href = doc.querySelector(SELECTORS.account)?.getAttribute('href') ?? '';
  const last = href.split('/').filter(Boolean).at(-1) ?? '';
  return last === '' || last === 'login' ? null : last;
}

export const isLoggedIn = (doc: Document): boolean => parseAccount(doc) !== null;

const FINNISH_CLOCK = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Helsinki',
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

function finnishOffset(at: number): number {
  const part = Object.fromEntries(FINNISH_CLOCK.formatToParts(at).map(({ type, value }) => [type, Number(value)])) as Record<string, number>;
  return Date.UTC(part.year!, part.month! - 1, part.day, part.hour, part.minute, part.second) - at;
}

// CSES prints Finnish time and does not say so. The second look at the clock corrects the hours around a clock change.
export function parseTime(raw: string): number | null {
  const found = /(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d)/.exec(raw);
  if (!found) return null;
  const [year = 0, month = 0, day = 0, hour = 0, minute = 0, second = 0] = found.slice(1).map(Number);
  const shown = Date.UTC(year, month - 1, day, hour, minute, second);
  return shown - finnishOffset(shown - finnishOffset(shown));
}

export function parseStatus(el: Element | null | undefined, loggedIn: boolean): TaskStatus {
  if (!loggedIn || !el) return 'unknown';
  if (el.classList.contains('full')) return 'solved';
  if (['zero', 'partial', 'compile-err'].some((name) => el.classList.contains(name))) return 'attempted';
  return 'none';
}

export function parseVerdict(raw: string): Verdict {
  const value = raw.toUpperCase();
  if (value.includes('ACCEPTED')) return 'accepted';
  if (value.includes('WRONG ANSWER') || value.includes('OUTPUT LIMIT')) return 'wrong-answer';
  if (value.includes('TIME LIMIT')) return 'time-limit';
  if (value.includes('MEMORY LIMIT')) return 'memory-limit';
  if (value.includes('RUNTIME ERROR')) return 'runtime-error';
  if (value.includes('COMPILE ERROR') || value.includes('COMPILATION ERROR')) return 'compile-error';
  if (/PENDING|TESTING|COMPILING|QUEUE/.test(value)) return 'pending';
  return 'unknown';
}

export function parseCatalog(doc: Document): CatalogTask[] {
  const loggedIn = isLoggedIn(doc);
  return Array.from(doc.querySelectorAll(SELECTORS.listSections)).flatMap((heading) => {
    const list = heading.nextElementSibling;
    if (!list?.matches(SELECTORS.taskList)) return [];
    return Array.from(list.querySelectorAll('li.task')).flatMap((item) => {
      const link = item.querySelector('a');
      const id = idFrom(link?.getAttribute('href'), 'task');
      if (!id) return [];
      const counts = /(\d+)\s*\/\s*(\d+)/.exec(text(item.querySelector('.detail')));
      return [
        {
          id,
          name: text(link),
          section: text(heading),
          solvedBy: counts ? Number(counts[1]) : null,
          triedBy: counts ? Number(counts[2]) : null,
          status: parseStatus(item.querySelector('.task-score'), loggedIn),
        },
      ];
    });
  });
}

function parseSamples(statement: Element | null): Sample[] {
  const samples: Sample[] = [];
  let input: string | null = null;
  statement?.querySelectorAll('pre').forEach((pre) => {
    const label = text(pre.previousElementSibling).toLowerCase();
    if (label.startsWith('input')) input = pre.textContent ?? '';
    else if (label.startsWith('output') && input !== null) {
      samples.push({ input, output: pre.textContent ?? '' });
      input = null;
    }
  });
  return samples;
}

export const parseList = (doc: Document): ProblemList => ({ accountId: parseAccount(doc), tasks: parseCatalog(doc) });

const JUDGED_ICONS = ['full', 'zero', 'partial', 'compile-err', 'system-err', 'skipped'];

const toSubmission = (id: string, time: string, icon: Element | null): SubmissionLink => ({
  id,
  time,
  accepted: !!icon?.classList.contains('full'),
  isJudged: JUDGED_ICONS.some((name) => icon?.classList.contains(name)),
});

export function parseSubmissions(doc: Document): SubmissionLink[] {
  const links = Array.from(doc.querySelectorAll(`${SELECTORS.sidebar} a[href*="/problemset/result/"]`));
  return links.flatMap((link) => {
    const id = idFrom(link.getAttribute('href'), 'result');
    return id ? [toSubmission(id, text(link), link.querySelector('.task-score'))] : [];
  });
}

export function parseSubmissionsPage(doc: Document): SubmissionsPage {
  const count = /number of submissions:\s*(\d+)/i.exec(text(doc.querySelector(SELECTORS.content)))?.[1];
  const numbers = Array.from(doc.querySelectorAll(SELECTORS.otherPages)).map((link) => Number(/\/view\/\d+\/(\d+)/.exec(link.getAttribute('href') ?? '')?.[1]));
  return {
    accountId: parseAccount(doc),
    total: count === undefined ? null : Number(count),
    submissions: Array.from(doc.querySelectorAll(SELECTORS.submissionRows)).flatMap((row) => {
      const id = idFrom(row.querySelector('a[href*="/problemset/result/"]')?.getAttribute('href'), 'result');
      return id ? [toSubmission(id, text(row.children[0]), row.querySelector('.task-score'))] : [];
    }),
    otherPages: [...new Set(numbers)].filter((page) => page > 0),
  };
}

export function parseTask(doc: Document, path: string): TaskPage | null {
  const id = idFrom(path, 'task');
  const name = text(doc.querySelector(SELECTORS.title));
  if (!id || !name) return null;
  const statement = doc.querySelector(SELECTORS.statement);
  const limit = Array.from(doc.querySelectorAll(SELECTORS.constraints)).map(text).find((line) => /time limit/i.test(line));
  return {
    id,
    name,
    section: text(doc.querySelector(`${SELECTORS.sidebar} h4`)),
    timeLimitSec: Number(/[\d.]+/.exec(limit ?? '')?.[0] ?? 1),
    statement: text(statement),
    samples: parseSamples(statement),
    submissions: parseSubmissions(doc),
    status: parseStatus(doc.querySelector(`${SELECTORS.sidebar} a.current .task-score`), isLoggedIn(doc)),
  };
}

export function parseStudyPages(task: Document, model: Document): StudyPages {
  const analysis = model.querySelector(SELECTORS.statement);
  if (!analysis) throw new Error('CSES did not show the analysis page.');
  return {
    accountId: parseAccount(task),
    limits: Array.from(task.querySelectorAll(SELECTORS.constraints)).map((item) => text(item).replace(/\s+/g, ' ')),
    question: task.querySelector(SELECTORS.statement),
    analysis,
    submissions: parseSubmissions(task),
  };
}

function summaryValue(doc: Document, label: string): Element | null {
  const row = Array.from(doc.querySelectorAll(SELECTORS.summaryRows)).find((item) =>
    text(item.children[0]).toLowerCase().startsWith(label),
  );
  return row?.children[1] ?? null;
}

// The three files of a test always come in this order: input, correct output, user output.
function parseTest(heading: Element, verdicts: Map<number, Verdict>): TestResult {
  const number = Number(/\d+/.exec(heading.id)?.[0] ?? 0);
  const urls: string[] = [];
  let verdict = verdicts.get(number) ?? 'unknown';
  let inputPreview: string | null = null;
  for (let node = heading.nextElementSibling; node && node.tagName !== 'H4'; node = node.nextElementSibling) {
    if (verdict === 'unknown' && /verdict/i.test(text(node))) verdict = parseVerdict(text(node));
    node.querySelectorAll('a[href*="/save/"], a[href*="/view/"]').forEach((link) => {
      const url = (link.getAttribute('href') ?? '').replace('/view/', '/save/');
      if (!/\/save\/\d+\//.test(url) || urls.includes(url)) return;
      urls.push(url);
    });
    inputPreview ??= node.querySelector('samp, pre')?.textContent ?? null;
  }
  const [inputUrl = null, expectedUrl = null, actualUrl = null] = urls;
  return { number, verdict, inputPreview: inputPreview ?? '', inputUrl, expectedUrl, actualUrl };
}

function parseTestVerdicts(doc: Document): Map<number, Verdict> {
  const verdicts = new Map<number, Verdict>();
  doc.querySelectorAll('.content table tr').forEach((row) => {
    const number = /^#(\d+)$/.exec(text(row.children[0]))?.[1];
    const cell = row.querySelector('.verdict') ?? row.children[1];
    if (number && cell) verdicts.set(Number(number), parseVerdict(text(cell)));
  });
  return verdicts;
}

export function parseResult(doc: Document, path: string): ResultPage | null {
  const submissionId = idFrom(path, 'result');
  if (!submissionId) return null;
  const taskCell = summaryValue(doc, 'task');
  const taskLink = taskCell?.querySelector('a') ?? doc.querySelector(`${SELECTORS.sidebar} a.current`);
  const verdicts = parseTestVerdicts(doc);
  const status = text(summaryValue(doc, 'status'));
  const result = parseVerdict(text(summaryValue(doc, 'result')));
  const summary = result === 'unknown' ? parseVerdict(status) : result;
  const code = doc.querySelector(SELECTORS.code)?.textContent ?? '';
  return {
    submissionId,
    taskId: idFrom(taskLink?.getAttribute('href'), 'task'),
    taskName: text(taskCell) || text(doc.querySelector(SELECTORS.title)),
    section: text(doc.querySelector(`${SELECTORS.sidebar} h4`)),
    language: text(summaryValue(doc, 'language')),
    verdict: summary,
    code: code.replace(/\r\n/g, '\n').replace(/^\n/, ''),
    tests: Array.from(doc.querySelectorAll(SELECTORS.testHeading)).map((heading) => parseTest(heading, verdicts)),
  };
}
