import type { BrowserContext, Route } from 'playwright-core';
import { fillList, fillTask, listPage, modelPage, notFoundPage, resultPage, submitPage, taskPage, viewPage, withQuestion, type FakeLink, type FakeTest } from '../fixtures/pages';
import { PICTURE, PICTURE_SVG, PLAIN_STUDY, type FakeStudy } from '../fixtures/study';

export interface FakeSubmission {
  id: string;
  taskId: string;
  verdict: string;
  code: string;
  tests: FakeTest[];
  // As CSES prints it: Finnish time.
  time?: string;
}

export interface FakeFile {
  content: string;
  sha: string;
}

const CONTENT_TYPES: Record<string, string> = { css: 'text/css', js: 'text/javascript', png: 'image/png' };

// Answers for cses.fi and api.github.com, so no test ever touches a real account.
export class FakeCses {
  isLoggedIn = true;
  accountId = '1';
  isDark = false;
  assets = new Map<string, Buffer>();
  submissions: FakeSubmission[] = [];
  received: { language: string; option: string; code: string } | null = null;
  files = new Map<string, FakeFile>();
  commits: { path: string; message: string; branch: string | undefined }[] = [];
  githubStatus = 200;
  extraScores: Record<string, string> = {};
  // The real list of problems, for pictures. Without it a short made-up one is used.
  realList = '';
  // Real problem pages by number, for the same reason.
  realTasks = new Map<string, string>();
  // Loads other public files of CSES, such as its fonts. Only the pictures need them.
  loadFile: ((path: string) => Promise<Buffer>) | null = null;
  pageSize = 100;
  // Problems whose "Results" page answers with an error.
  brokenTasks = new Set<string>();
  viewed: string[] = [];
  // Questions and analyses by problem. The others get a plain one.
  studies = new Map<string, FakeStudy>();
  // Problems whose "Analysis" page was asked for.
  studied: string[] = [];
  studyDelayMs = 0;
  // A problem page lists only this many of the newest submissions.
  shownSubmissions = Infinity;
  viewDelayMs = 0;

  async install(context: BrowserContext): Promise<void> {
    await context.route(/^https:\/\/cses\.fi\//, (route) => this.answerCses(route));
    await context.route(/^https:\/\/api\.github\.com\//, (route) => this.answerGitHub(route));
  }

  private linksOf(taskId: string): FakeLink[] {
    const scoreOf = (verdict: string) => (verdict === 'ACCEPTED' ? 'full' : verdict === 'PENDING' ? 'pending' : 'zero');
    return this.submissions
      .filter((item) => item.taskId === taskId)
      .map((item) => ({ id: item.id, score: scoreOf(item.verdict), time: item.time ?? `2026-12-0${item.id.slice(-1)} 10:00:00` }))
      .reverse();
  }

  private scores(): Record<string, string> {
    const scores = { ...this.extraScores };
    this.submissions.forEach((item) => (scores[item.taskId] = this.linksOf(item.taskId).some(({ score }) => score === 'full') ? 'full' : 'zero'));
    return scores;
  }

  private async answerCses(route: Route): Promise<void> {
    const url = new URL(route.request().url());
    const html = (body: string, status = 200) => route.fulfill({ status, contentType: 'text/html; charset=UTF-8', body: this.dress(body) });
    const [, , kind = '', id = '', part = ''] = url.pathname.split('/');
    if (url.pathname.startsWith('/problemset')) {
      const realTask = this.realTasks.get(id);
      if (kind === 'task' && realTask) return html(fillTask(realTask, id, this.scores(), this.linksOf(id)));
      const study = this.studies.get(id) ?? PLAIN_STUDY;
      if (kind === 'task') {
        const plain = taskPage(id, this.isLoggedIn ? this.linksOf(id).slice(0, this.shownSubmissions) : [], this.isLoggedIn);
        return html(study.question === undefined ? plain : withQuestion(plain, study.question));
      }
      if (kind === 'model') {
        this.studied.push(id);
        await new Promise((resolve) => setTimeout(resolve, this.studyDelayMs));
        if (this.brokenTasks.has(id)) return route.fulfill({ status: 500, body: 'no' });
        return this.isLoggedIn && this.scores()[id] === 'full' ? html(modelPage(id, study.analysis ?? '', this.linksOf(id))) : html(notFoundPage(), 404);
      }
      if (kind === 'submit') return this.isLoggedIn ? html(submitPage(id)) : html(notFoundPage(), 404);
      if (kind === 'result') {
        const found = this.submissions.find((item) => item.id === id);
        return found ? html(resultPage(id, found.taskId, found.verdict, found.code, found.tests, this.linksOf(found.taskId))) : route.fulfill({ status: 404, body: 'none' });
      }
      if (kind === 'view') {
        this.viewed.push(part ? `${id}/${part}` : id);
        await new Promise((resolve) => setTimeout(resolve, this.viewDelayMs));
        return this.brokenTasks.has(id) ? route.fulfill({ status: 500, body: 'no' }) : html(viewPage(id, this.isLoggedIn ? this.linksOf(id) : [], Number(part || 1), this.pageSize, this.isLoggedIn));
      }
      return html(this.realList ? fillList(this.realList, this.scores()) : listPage(this.scores(), this.isLoggedIn));
    }
    if (url.pathname === '/course/send.php') return this.receiveSubmission(route);
    if (url.pathname.startsWith('/save/')) return route.fulfill({ contentType: 'text/plain', body: this.testFile(url.pathname) });
    if (url.pathname === PICTURE) return route.fulfill({ contentType: 'image/svg+xml', body: PICTURE_SVG });
    const asset = this.assets.get(url.pathname) ?? (await this.loadFile?.(url.pathname));
    if (asset) return route.fulfill({ contentType: CONTENT_TYPES[url.pathname.split('.').at(-1) ?? ''] ?? 'application/octet-stream', body: asset });
    return route.fulfill({ status: 404, body: '' });
  }

  private dress(body: string): string {
    const page = body.replace('href="/user/1">', `href="/user/${this.accountId}">`);
    if (!this.isDark) return page;
    return page.replace('id="darkmode-enabled">false', 'id="darkmode-enabled">true').replace('/cses.css" id="styles"', '/cses-dark.css" id="styles"');
  }

  private testFile(path: string): string {
    const [, , kind, name = ''] = path.split('/');
    const submission = this.submissions.find((item) => name.startsWith(item.id));
    const test = submission?.tests[Number(name.slice(submission.id.length)) - 1];
    return (kind === '1' ? test?.input : kind === '2' ? test?.expected : test?.actual) ?? '';
  }

  private receiveSubmission(route: Route): Promise<void> {
    const body = route.request().postDataBuffer()?.toString('utf8') ?? '';
    const field = (name: string) => new RegExp(`name="${name}"[^\\r\\n]*\\r\\n(?:Content-Type:[^\\r\\n]*\\r\\n)?\\r\\n([\\s\\S]*?)\\r\\n--`).exec(body)?.[1] ?? '';
    this.received = { language: field('lang'), option: field('option'), code: field('file').replace(/\r\n/g, '\n') };
    const id = String(500 + this.submissions.length);
    this.submissions.push({ id, taskId: field('task'), verdict: 'ACCEPTED', code: this.received.code, tests: [{ verdict: 'ACCEPTED', input: '1 1', expected: '2', actual: '2' }] });
    // Playwright does not catch real redirects, so the page moves on by itself.
    return route.fulfill({ contentType: 'text/html', body: `<script>location.replace('/problemset/result/${id}/')</script>` });
  }

  private answerGitHub(route: Route): Promise<void> {
    const request = route.request();
    const url = new URL(request.url());
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (this.githubStatus !== 200) return json(this.githubStatus, { message: 'no' });
    const [, repo = '', path] = /^\/repos\/([^/]+\/[^/]+)(?:\/contents\/(.+))?$/.exec(url.pathname) ?? [];
    if (!path) return json(200, { html_url: `https://github.com/${repo}`, permissions: { push: true } });
    const name = decodeURIComponent(path);
    const link = `https://github.com/${repo}/blob/main/${name}`;
    const existing = this.files.get(name);
    if (request.method() === 'GET') return existing ? json(200, { sha: existing.sha, html_url: link, content: Buffer.from(existing.content).toString('base64') }) : json(404, {});
    const body = request.postDataJSON() as { message: string; content: string; branch?: string; sha?: string };
    if (existing && body.sha !== existing.sha) return json(409, {});
    this.files.set(name, { content: Buffer.from(body.content, 'base64').toString('utf8'), sha: String(this.commits.length + 1) });
    this.commits.push({ path: name, message: body.message, branch: body.branch });
    return json(201, { content: { sha: 'x', html_url: link, content: '' } });
  }
}
