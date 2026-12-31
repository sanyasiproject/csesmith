import type { BrowserContext, Route } from 'playwright-core';
import { listPage, resultPage, submitPage, taskPage, type FakeTest } from '../fixtures/pages';

interface FakeSubmission {
  id: string;
  taskId: string;
  verdict: string;
  code: string;
  tests: FakeTest[];
}

export interface FakeFile {
  content: string;
  sha: string;
}

// Answers for cses.fi and api.github.com, so no test ever touches a real account.
export class FakeCses {
  isLoggedIn = true;
  isDark = false;
  styles = new Map<string, string>();
  submissions: FakeSubmission[] = [];
  received: { language: string; option: string; code: string } | null = null;
  files = new Map<string, FakeFile>();
  commits: { path: string; message: string; branch: string | undefined }[] = [];
  githubStatus = 200;
  extraScores: Record<string, string> = {};

  async install(context: BrowserContext): Promise<void> {
    await context.route(/^https:\/\/cses\.fi\//, (route) => this.answerCses(route));
    await context.route(/^https:\/\/api\.github\.com\//, (route) => this.answerGitHub(route));
  }

  private linksOf(taskId: string): [string, string][] {
    return this.submissions
      .filter((item) => item.taskId === taskId)
      .map((item): [string, string] => [item.id, item.verdict === 'ACCEPTED' ? 'full' : 'zero'])
      .reverse();
  }

  private async answerCses(route: Route): Promise<void> {
    const url = new URL(route.request().url());
    const html = (body: string) =>
      route.fulfill({ contentType: 'text/html; charset=UTF-8', body: this.isDark ? body.replace('id="darkmode-enabled">false', 'id="darkmode-enabled">true').replace('/cses.css" id="styles"', '/cses-dark.css" id="styles"') : body });
    const [, , kind = '', id = ''] = url.pathname.split('/');
    if (url.pathname.startsWith('/problemset')) {
      if (kind === 'task') return html(taskPage(id, this.isLoggedIn ? this.linksOf(id) : [], this.isLoggedIn));
      if (kind === 'submit') return html(submitPage(id, this.isLoggedIn));
      if (kind === 'result') {
        const found = this.submissions.find((item) => item.id === id);
        return found ? html(resultPage(id, found.taskId, found.verdict, found.code, found.tests, this.linksOf(found.taskId))) : route.fulfill({ status: 404, body: 'none' });
      }
      const scores = { ...this.extraScores };
      this.submissions.forEach((item) => (scores[item.taskId] = this.linksOf(item.taskId).some(([, score]) => score === 'full') ? 'full' : 'zero'));
      return html(listPage(scores, this.isLoggedIn));
    }
    if (url.pathname === '/course/send.php') return this.receiveSubmission(route);
    if (url.pathname.startsWith('/save/')) return route.fulfill({ contentType: 'text/plain', body: this.testFile(url.pathname) });
    const style = this.styles.get(url.pathname);
    if (style !== undefined) return route.fulfill({ contentType: 'text/css', body: style });
    return route.fulfill({ status: 404, body: '' });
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
