import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import type { FakeSubmission } from './FakeCses';
import { openEditor, SUM, write } from './editing';
import { runScenarios, see, until, type Scenario } from './scenarios';

const submission = (id: string, verdict: string): FakeSubmission => ({ id, taskId: '1068', verdict, code: 'x', tests: [] });
const two = (): FakeSubmission[] => [submission('401', 'WRONG ANSWER'), submission('402', 'ACCEPTED')];
const button = (page: Page, name = 'Write code') => page.getByRole('button', { name, exact: true });
const editor = (page: Page) => page.getByLabel('Your code');
const sidebar = (page: Page) => page.locator('.nav.sidebar');
const isAlone = async (page: Page) => (await editor(page).count()) === 0 && (await sidebar(page).isVisible());

const scenarios: Scenario[] = [
  ['opens alone, with the other questions, the submissions and the analysis', async ({ site, open }) => {
    site.submissions = two();
    const page = await open('/problemset/task/1068/');
    await button(page).waitFor();
    assert.ok(await isAlone(page));
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).paddingRight), '0px', 'the page keeps its full width');
    assert.deepEqual(await page.locator('.title-block .nav a').allInnerTexts(), ['TASK', 'SUBMIT', 'MY ANALYSIS']);
    await sidebar(page).getByRole('link', { name: /2026-12-02/ }).click();
    await page.waitForURL(/\/problemset\/result\/402/);
    await page.goBack();
    await page.getByRole('link', { name: 'My analysis' }).click();
    await page.locator('.hero').waitFor();
  }],
  ['the editor opens on request and leaves the list and the submissions in place', async ({ site, open }) => {
    site.submissions = two();
    const page = await openEditor(await open('/problemset/task/1068/'));
    await page.keyboard.type('// typed at once');
    assert.match(await page.locator('.cm-content').innerText(), /typed at once/, 'the cursor is in the code');
    const [side, dock] = [(await sidebar(page).boundingBox())!, (await page.locator('.dock').boundingBox())!];
    assert.ok(side.x + side.width <= dock.x + 1, `the list ends at ${side.x + side.width}, the editor starts at ${dock.x}`);
    assert.ok(side.y < 250, 'the list is beside the question');
    assert.equal(await sidebar(page).getByRole('link').count(), 4);
    for (const link of await sidebar(page).getByRole('link').all()) assert.ok(await link.isVisible());
  }],
  ['stays open for this question only', async ({ open }) => {
    const page = await openEditor(await open('/problemset/task/1068/'));
    await write(page, SUM);
    await page.waitForTimeout(500);
    await page.reload();
    await editor(page).waitFor();
    await sidebar(page).getByRole('link', { name: 'Missing Number' }).click();
    await page.waitForURL(/\/task\/1083/);
    await button(page).waitFor();
    assert.ok(await isAlone(page), 'the next question opens alone');
    await page.goBack();
    await editor(page).waitFor();
    assert.match(await page.locator('.cm-content').innerText(), /long long a,b/);
    await page.getByRole('button', { name: 'Close the editor' }).click();
    await button(page, 'Continue my code').waitFor();
    assert.ok(await button(page, 'Continue my code').evaluate((el) => (el.getRootNode() as ShadowRoot).activeElement === el), 'the keyboard goes on from the button');
    await page.reload();
    await button(page, 'Continue my code').waitFor();
    assert.ok(await isAlone(page));
    const other = await open('/problemset/task/1068/');
    await button(other, 'Continue my code').waitFor();
    assert.ok(await isAlone(other), 'a new tab starts alone too');
  }],
  ['the way back from a submitted code opens it again', async ({ open }) => {
    const page = await openEditor(await open('/problemset/task/1068/'));
    await write(page, SUM);
    await page.getByRole('button', { name: 'Submit to CSES' }).click();
    await page.waitForURL(/\/problemset\/result\/\d+/, { timeout: 10_000 });
    await page.locator('.summary-table').getByRole('link', { name: 'Sum Task' }).click();
    await editor(page).waitFor();
    assert.match(await page.locator('.cm-content').innerText(), /long long a,b/);
  }],
  ['setting: the editor opens by itself', async ({ open, openSettings }) => {
    const settings = await openSettings();
    const box = settings.getByLabel(/Open the editor by itself/);
    assert.equal(await box.isChecked(), false);
    await box.check();
    await settings.waitForTimeout(200);
    const page = await open('/problemset/task/1068/');
    await editor(page).waitFor();
    assert.equal(await editor(page).evaluate((el) => (el.getRootNode() as ShadowRoot).activeElement === el), false, 'the page keeps the keyboard');
    await page.getByRole('button', { name: 'Close the editor' }).click();
    await button(page).waitFor();
  }],
  ['a running timer is never hidden', async ({ open }) => {
    const page = await openEditor(await open('/problemset/task/1068/'));
    assert.equal(await page.locator('.clock').innerText(), '00:00');
    await write(page, SUM);
    await until('typing starts the timer', async () => (await page.locator('.clock').innerText()) !== '00:00');
    await page.getByRole('button', { name: 'Close the editor' }).click();
    await page.locator('.corner .clock').waitFor();
    await page.getByRole('button', { name: 'Pause timer' }).click();
    await until('a paused timer leaves the question alone', async () => (await page.locator('.clock').count()) === 0);
  }],
  ['the edge of the editor can be dragged beside the code, and the width is kept', async ({ open }) => {
    const page = await openEditor(await open('/problemset/task/1068/'));
    const edge = async (on: Page) => (await on.locator('.dock').boundingBox())!.x;
    const start = await edge(page);
    await page.mouse.move(start + 3, 300);
    await page.mouse.down();
    await page.mouse.move(start - 150, 300, { steps: 5 });
    await page.mouse.up();
    await until('the editor is wider', async () => Math.abs((await edge(page)) - (start - 150)) < 5);
    const next = await openEditor(await open('/problemset/task/1083/'));
    assert.ok(Math.abs((await edge(next)) - (start - 150)) < 5, 'the next question has the same width');
  }],
  ['a wide editor moves the list below the question', async ({ site, open }) => {
    site.submissions = two();
    const page = await openEditor(await open('/problemset/task/1068/'));
    await page.getByRole('separator', { name: 'Resize the editor' }).focus();
    for (let press = 0; press < 6; press++) await page.keyboard.press('ArrowLeft');
    await until('the list is below', async () => {
      const [question, side] = [(await page.locator('.content').boundingBox())!, (await sidebar(page).boundingBox())!];
      return side.y >= question.y + question.height - 1 && side.width > 350;
    });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing is cut off');
  }],
  ['small windows: the editor is below, and the menu of CSES still shows the list', async ({ site, open }) => {
    site.submissions = two();
    const page = await open('/problemset/task/1068/');
    await page.setViewportSize({ width: 800, height: 900 });
    await button(page).waitFor();
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).paddingBottom), '72px', 'the button never covers the last line');
    await openEditor(page);
    const dock = (await page.locator('.dock').boundingBox())!;
    assert.deepEqual([dock.x, Math.round(dock.width), Math.round(dock.y + dock.height)], [0, 800, 900]);
    assert.equal(await sidebar(page).isVisible(), false);
    await page.evaluate(() => document.body.classList.add('menu-open'));
    assert.ok(await sidebar(page).isVisible());
    assert.ok((await sidebar(page).boundingBox())!.width > 700);
  }],
  ['logged out: the editor works, without a tab for the analysis', async ({ site, open }) => {
    site.isLoggedIn = false;
    const page = await openEditor(await open('/problemset/task/1068/'));
    assert.equal(await page.getByRole('link', { name: 'My analysis' }).count(), 0);
  }],
  ['hidden topics: the list stays out, the submissions stay in', async ({ site, open, openSettings }) => {
    site.submissions = two();
    const settings = await openSettings();
    await settings.getByLabel(/Hide topic names/).check();
    await settings.waitForTimeout(200);
    const page = await openEditor(await open('/problemset/task/1068/'));
    assert.equal(await sidebar(page).getByText('Introductory Problems').isVisible(), false);
    assert.equal(await sidebar(page).getByText('Missing Number').isVisible(), false);
    await see(page, 'Your submissions');
    assert.ok(await sidebar(page).getByRole('link', { name: /2026-12-02/ }).isVisible());
  }],
];

await runScenarios('question', scenarios);
