import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { FULL_STUDY, HOSTILE_STUDY, NO_ANALYSIS } from '../fixtures/study';
import type { FakeSubmission } from './FakeCses';
import { openEditor } from './editing';
import type { Lab } from './harness';
import { runScenarios, see, until, type Scenario } from './scenarios';

const download = (page: Page) => page.getByRole('button', { name: 'Download PDF' });
const downloadTopic = (page: Page, topic: string) => page.getByRole('button', { name: `${topic}: PDF of the solved problems` });
const save = (page: Page) => page.getByRole('button', { name: 'Save as PDF' });
const bar = (page: Page) => page.locator('.pdf-bar').innerText();
const submission = (id: string, taskId: string, code: string, verdict = 'ACCEPTED'): FakeSubmission => ({ id, taskId, code, verdict, tests: [] });

// Counts print windows instead of opening them, and leaves out the pause between two requests.
async function prepare({ context }: Lab): Promise<void> {
  await context.addInitScript(`if (location.protocol === 'chrome-extension:') {
    const real = window.setTimeout;
    window.prints = 0;
    window.print = () => void window.prints++;
    window.setTimeout = (work, ms) => real(work, ms === 400 ? 0 : ms);
  }`);
}

const prints = (page: Page) => page.evaluate(() => (window as any).prints as number);

async function openPdf(lab: Lab, scope = ''): Promise<Page> {
  const page = await lab.context.newPage();
  page.on('pageerror', (error) => console.log('   page error:', error.message));
  await page.goto(`chrome-extension://${lab.extensionId}/pdf.html${scope && `#${scope}`}`);
  return page;
}

async function countPages(page: Page): Promise<number> {
  const file = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  return file.match(/\/Type\s*\/Page\b/g)?.length ?? 0;
}

const scenarios: Scenario[] = [
  ['pdf: the button is there for solved problems only', async (lab) => {
    await prepare(lab);
    lab.site.submissions = [submission('201', '1068', 'x'), submission('202', '1083', 'y', 'WRONG ANSWER')];
    for (const id of ['1083', '1069']) {
      const page = await lab.open(`/problemset/task/${id}/`);
      await page.getByRole('button', { name: 'Write code' }).waitFor();
      assert.equal(await download(page).count(), 0, `problem ${id} is not solved`);
      await openEditor(page);
      assert.equal(await download(page).count(), 0, `problem ${id} is not solved, editor open`);
    }
    const solved = await lab.open('/problemset/task/1068/');
    const [fromPage] = await Promise.all([lab.context.waitForEvent('page'), download(solved).click()]);
    await until('it prints by itself', async () => (await prints(fromPage)) === 1);
    assert.equal(await fromPage.title(), 'Weird Algorithm - CSES 1068');
    await openEditor(solved);
    const [fromEditor] = await Promise.all([lab.context.waitForEvent('page'), download(solved).click()]);
    await save(fromEditor).waitFor();
    lab.site.isLoggedIn = false;
    const loggedOut = await lab.open('/problemset/task/1068/');
    await loggedOut.locator('.title-block').waitFor();
    assert.equal(await download(loggedOut).count(), 0, 'logged out');
  }],
  ['pdf: one problem with every solution, without cover and contents', async (lab) => {
    await prepare(lab);
    lab.site.extraScores['1068'] = 'full';
    lab.site.studies.set('1068', FULL_STUDY);
    const page = await openPdf(lab, 'task=1068');
    await until('it prints by itself', async () => (await prints(page)) === 1);
    assert.equal(await page.locator('.cover, .contents, .topic-page').count(), 0);
    assert.equal(await page.locator('.chapter-head h1').innerText(), 'Weird Algorithm', 'one problem alone has no number');
    assert.deepEqual(await page.locator('.band').allInnerTexts(), ['Question', 'Solution']);
    const colours = await page.locator('.band').evaluateAll((bands) => bands.map((band) => getComputedStyle(band).backgroundColor));
    assert.deepEqual(colours, ['rgb(23, 87, 172)', 'rgb(20, 114, 47)'], 'blue question, green solution');
    assert.deepEqual(await page.locator('h3.solution').allInnerTexts(), ['Solution 1 (sorting)', 'Solution 2 (one pass)']);
    assert.equal(await page.locator('.listing').count(), 3);
    await see(page, 'Analysis with 2 solutions');
    assert.doesNotMatch(await bar(page), /could not/);
    await save(page).click();
    assert.equal(await prints(page), 2);
    assert.ok((await countPages(page)) >= 3);
    const file = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
    for (const font of ['IBMPlexSans', 'CharisSIL']) assert.ok(file.includes(font), `${font} comes with the extension`);
    assert.doesNotMatch(file, /\/Type3\b|Charter|HelveticaNeue|SFNS/, 'no letters as shapes, no text fonts of the computer');
  }],
  ['pdf: without an analysis it is the latest accepted code, also an older one', async (lab) => {
    await prepare(lab);
    lab.site.studies.set('1083', NO_ANALYSIS);
    lab.site.submissions = [submission('201', '1083', 'first = 1'), submission('202', '1083', 'second = 2'), ...['203', '204', '205'].map((id) => submission(id, '1083', 'wrong = 3', 'WRONG ANSWER'))];
    for (const shown of [Infinity, 2]) {
      lab.site.shownSubmissions = shown;
      const page = await openPdf(lab, 'task=1083');
      await until('it prints by itself', async () => (await prints(page)) === 1);
      assert.equal(await page.locator('.listing pre').innerText(), 'second = 2');
      await see(page, 'My latest accepted code');
      await see(page, 'My solution');
    }
  }],
  ['pdf: all solved problems, by topic, with links and the right page numbers', async (lab) => {
    await prepare(lab);
    lab.site.extraScores = { 1068: 'full', 1083: 'zero', 1069: 'full', 1633: 'full', 1192: 'full' };
    lab.site.studies.set('1068', FULL_STUDY);
    const list = await lab.open('/problemset/');
    const [page] = await Promise.all([lab.context.waitForEvent('page'), download(list).click()]);
    await save(page).waitFor();
    assert.equal(await prints(page), 0, 'the long PDF waits for a click');
    assert.deepEqual(await page.locator('.contents h2 a span:nth-child(2)').allInnerTexts(), ['Introductory Problems', 'Dynamic Programming', 'Graph Algorithms']);
    assert.deepEqual(await page.locator('.contents li .name').allInnerTexts(), ['Weird Algorithm', 'Repetitions', 'Dice Combinations', 'Counting Rooms']);
    for (const place of ['.contents li', '.topic-page li']) assert.deepEqual(await page.locator(`${place} .numeral`).allTextContents(), ['i', 'ii', 'i', 'i'], `${place}: every topic starts again`);
    assert.deepEqual(await page.locator('.chapter-head h1').allTextContents(), ['i. Weird Algorithm', 'ii. Repetitions', 'i. Dice Combinations', 'i. Counting Rooms']);
    assert.equal(await page.locator('.contents a').evaluateAll((links) => links.filter((link) => !document.querySelector(link.getAttribute('href')!)).length), 0, 'every link has its place');
    const total = Number(/on (\d+) pages/.exec(await bar(page))?.[1]);
    assert.equal(await countPages(page), total, 'the counted pages are the printed pages');
    const last = Number(await page.locator('.contents li .page').last().innerText());
    assert.equal(last, total, 'the last problem has one page');
    await page.getByRole('link', { name: 'Counting Rooms' }).first().click();
    await until('the link moves the page', () => page.evaluate(() => scrollY > 1000));
  }],
  ['pdf: one topic, with a cover of its own and the right page numbers', async (lab) => {
    await prepare(lab);
    const { site } = lab;
    site.extraScores = { 1068: 'full', 1083: 'full', 1069: 'zero', 1633: 'full', 1192: 'zero' };
    site.studies.set('1068', FULL_STUDY).set('1083', NO_ANALYSIS);
    site.submissions = [submission('201', '1083', 'mine = 1')];
    const list = await lab.open('/problemset/');
    await downloadTopic(list, 'Introductory Problems').waitFor();
    assert.equal(await downloadTopic(list, 'Graph Algorithms').count(), 0, 'nothing solved in this topic');
    const [page] = await Promise.all([lab.context.waitForEvent('page'), downloadTopic(list, 'Introductory Problems').click()]);
    await save(page).waitFor();
    await see(page, 'Introductory Problems as PDF');
    assert.equal(await page.title(), 'CSES Introductory Problems - 2 problems');
    assert.equal(await prints(page), 0, 'it waits for a click');
    assert.deepEqual(site.studied, ['1068', '1083'], 'other topics are not loaded');
    assert.equal(await page.locator('.cover, .topic-page').count(), 0);
    assert.deepEqual(await page.locator('.topic-cover .tiles li').allTextContents(), ['i', 'ii', '']);
    assert.deepEqual(await page.locator('.contents li').evaluateAll((lines) => lines.map((line) => Array.from(line.querySelectorAll('.numeral, .name, .kind'), (part) => part.textContent))), [['i', 'Weird Algorithm', 'Analysis with 2 solutions'], ['ii', 'Missing Number', 'My solution']]);
    const total = Number(/2 problems on (\d+) pages/.exec(await bar(page))?.[1]);
    assert.equal(await countPages(page), total, 'the counted pages are the printed pages');
    assert.deepEqual(await page.locator('.contents .page').allTextContents(), ['3', String(total)]);
    await see(await openPdf(lab, 'topic=Graph+Algorithms'), 'You have no solved problems in this topic yet.');
    await see(await openPdf(lab, 'topic=Something+else'), 'You have no solved problems in this topic yet.');
  }],
  ['pdf: failures are named and loaded again, the rest is kept', async (lab) => {
    await prepare(lab);
    const { site } = lab;
    site.extraScores = { 1068: 'full', 1083: 'full', 1069: 'full' };
    site.brokenTasks.add('1083');
    const page = await openPdf(lab);
    await see(page, '1 solved problem is not in this PDF yet.');
    await see(page, /Missing Number: CSES answered with an error \(500\)/);
    assert.match(await bar(page), /2 problems on/);
    site.brokenTasks.clear();
    site.studied = [];
    await page.getByRole('button', { name: 'Load the missing ones' }).click();
    await see(page, /3 problems on/);
    assert.deepEqual(site.studied, ['1083']);
    assert.deepEqual(await page.locator('.contents li .name').allInnerTexts(), ['Weird Algorithm', 'Missing Number', 'Repetitions']);
    site.studied = [];
    await see(await openPdf(lab), /3 problems on/);
    assert.deepEqual(site.studied, [], 'nothing is loaded twice');
  }],
  ['pdf: stop keeps what is loaded', async (lab) => {
    await prepare(lab);
    const { site } = lab;
    site.extraScores = { 1068: 'full', 1083: 'full', 1069: 'full', 1633: 'full', 1634: 'full', 1192: 'full' };
    site.studyDelayMs = 500;
    const page = await openPdf(lab);
    await see(page, '1 of 6: Missing Number');
    await page.getByRole('button', { name: 'Stop' }).click();
    await see(page, /solved problems are not in this PDF yet/);
    await save(page).waitFor();
    const kept = await page.locator('.chapter').count();
    assert.ok(kept > 0 && kept < 6, `${kept} problems`);
    site.studyDelayMs = 0;
    await page.getByRole('button', { name: 'Load the missing ones' }).click();
    await see(page, /6 problems on/);
  }],
  ['pdf: logged out, nothing solved, login lost, CSES down', async (lab) => {
    await prepare(lab);
    const { site } = lab;
    await see(await openPdf(lab), 'You have no solved problems yet.');
    await see(await openPdf(lab, 'task=1068'), 'Solve this problem first.');
    const empty = await lab.open('/problemset/');
    await empty.locator('.tasks').waitFor();
    assert.equal(await download(empty).count(), 0, 'no button without a solved problem');
    site.extraScores = { 1068: 'full', 1083: 'full', 1069: 'full', 1633: 'full' };
    ['1068', '1083', '1069', '1633'].forEach((id) => site.brokenTasks.add(id));
    const down = await openPdf(lab);
    await see(down, 'Nothing could be loaded.');
    assert.equal(site.studied.length, 3, 'it stops after three failures');
    assert.equal(await save(down).count(), 0);
    site.brokenTasks.clear();
    site.isLoggedIn = false;
    await down.getByRole('button', { name: 'Try again' }).click();
    await until('no wrong page is used', async () => /Nothing could be loaded/.test(await bar(down)) && site.studied.length > 3);
    assert.equal(await down.locator('.chapter').count(), 0);
    const loggedOut = await openPdf(lab);
    await see(loggedOut, 'Log in to CSES first');
    await loggedOut.getByRole('link', { name: 'Open CSES' }).waitFor();
    const list = await lab.open('/problemset/');
    await list.locator('.tasks').waitFor();
    assert.equal(await download(list).count(), 0, 'no button when logged out');
    assert.equal(await list.getByRole('button', { name: /: PDF of/ }).count(), 0, 'no topic button either');
  }],
  ['pdf: nothing from a page can run, a lost picture is told', async (lab) => {
    await prepare(lab);
    lab.site.extraScores = { 1068: 'full', 1083: 'full' };
    lab.site.studies.set('1068', HOSTILE_STUDY);
    const hostile = await openPdf(lab, 'task=1068');
    await until('it prints by itself', async () => (await prints(hostile)) === 1);
    await see(hostile, 'Safe answer');
    assert.equal(await hostile.evaluate(() => (window as any).hacked), undefined);
    assert.equal(await hostile.locator('.book :is(script, iframe, form, svg)').count(), 0);
    await lab.context.route(/cses\.fi\/file\//, (route) => route.abort());
    lab.site.studies.set('1083', FULL_STUDY);
    await see(await openPdf(lab, 'task=1083'), '2 pictures could not be loaded.');
  }],
];

await runScenarios('pdf', scenarios);
