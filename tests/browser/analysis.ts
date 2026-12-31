import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import type { FakeSubmission } from './FakeCses';
import { loadRealList } from './harness';
import { choice, connectGitHub, finnishTime, indiaTime, readStorage, runScenarios, see, topicLink, until, type Scenario } from './scenarios';

const passed = { verdict: 'ACCEPTED', input: '1 1', expected: '2', actual: '2' };
let nextId = 700;

const submit = (taskId: string, at: number, verdict = 'WRONG ANSWER'): FakeSubmission => ({ id: String(nextId++), taskId, verdict, code: 'x', tests: [passed], time: finnishTime(at) });

const tile = (page: Page, name: string) => page.locator('.tile', { hasText: name }).locator('.value').innerText();
const topicRow = async (page: Page, name: string) => (await page.locator('.topics tbody tr', { hasText: name }).locator('td').allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim());
const names = (page: Page) => page.locator('.tasks tbody td a').filter({ visible: true }).allInnerTexts();
const loaded = async (page: Page) => {
  await page.locator('.year').waitFor();
  await until('loading is over', async () => (await page.getByText('Loading your submissions').count()) === 0, 20_000);
};
const entries = async (page: Page) => (await page.locator('.entries li').allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim());
const dayBox = (page: Page, daysAgo: number) => page.locator(`.days button[data-day="${Math.floor((indiaTime(daysAgo, '12:00') + 19_800_000) / 86_400_000)}"]`);

// Three days in a row up to yesterday, and one lonely day before them.
const usual = (): FakeSubmission[] => [
  submit('1068', indiaTime(5, '10:00')),
  submit('1068', indiaTime(3, '21:00')),
  submit('1068', indiaTime(3, '21:30'), 'ACCEPTED'),
  submit('1083', indiaTime(2, '22:15'), 'ACCEPTED'),
  submit('1083', indiaTime(1, '09:05'), 'ACCEPTED'),
  submit('1633', indiaTime(1, '22:40')),
];

const scenarios: Scenario[] = [
  ['numbers, tiles, days and topics are right', async ({ site, open, shot }) => {
    site.submissions = usual();
    const page = await open('/problemset/');
    await page.getByRole('link', { name: 'Analysis', exact: true }).click();
    await loaded(page);
    assert.match(page.url(), /#analysis$/);
    assert.equal(await page.locator('.hero').innerText(), '2');
    await see(page, '33% done, 4 left');
    assert.deepEqual((await page.locator('.hero').locator('xpath=ancestor::section').getByRole('link').allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim()), ['Solved 2', 'Tried 1', 'Not tried 3']);
    assert.deepEqual([await tile(page, 'Streak now'), await tile(page, 'Longest streak'), await tile(page, 'Active days'), await tile(page, 'Submissions'), await tile(page, 'Problems solved')], ['3 days', '3 days', '4 of 6', '6', '2']);
    await see(page, 'Submit today to keep it');
    await see(page, '50% accepted');
    await see(page, 'In the last 4 weeks you solved 2.');

    // The last active day is open at first, with local times: 22:40 in India is still the same evening in Finland.
    assert.deepEqual(await entries(page), ['09:05 Missing Number Accepted again', '22:40 Dice Combinations Not accepted']);
    await dayBox(page, 3).click();
    assert.deepEqual(await entries(page), ['21:00 Weird Algorithm Not accepted', '21:30 Weird Algorithm Solved']);
    await dayBox(page, 4).click();
    await until('the empty day says so', async () => /No submissions/.test(await page.locator('[aria-live]').innerText()));

    assert.deepEqual(await topicRow(page, 'Introductory Problems'), ['Introductory Problems', '2 of 3', '0', '1', '67%']);
    assert.deepEqual(await topicRow(page, 'Dynamic Programming'), ['Dynamic Programming', '0 of 2', '1', '2', '0%']);
    assert.deepEqual(await topicRow(page, 'Graph Algorithms'), ['Graph Algorithms', '0 of 1', '0', '1', '0%']);
    await page.getByLabel('Sort topics by').selectOption('left');
    assert.match((await page.locator('.topics tbody tr').first().innerText()), /Dynamic Programming/);

    await see(page, '1 of 2 solved problems. On average you need 2.0 submissions.');
    await see(page, '3 tries');
    await shot(page, 'analysis-small', true);
  }],
  ['the hover box, the keyboard and the two counts', async ({ site, open }) => {
    site.submissions = usual();
    const page = await open('/problemset/#analysis');
    await loaded(page);
    await dayBox(page, 3).hover();
    await see(page, '2 submissions, 1 solved');
    assert.deepEqual((await page.locator('.tip').innerText()).split('\n').slice(-1), ['21:00 to 21:30']);
    assert.equal(await page.locator('.days button[tabindex="0"]').count(), 1, 'one stop for the Tab key');
    await page.locator('.days button[tabindex="0"]').focus();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    assert.match(await page.locator('.tip').innerText(), /2 submissions, 1 solved/);
    await page.keyboard.press('Enter');
    assert.equal((await entries(page)).length, 2);
    for (let press = 0; press < 5; press++) await page.keyboard.press('ArrowDown');
    assert.equal(await page.locator('.days button:focus').getAttribute('data-day'), await dayBox(page, 0).getAttribute('data-day'), 'today is the last day');

    const levels = () => page.locator('.days button:not(.level-0)').count();
    assert.equal(await levels(), 4);
    await page.getByRole('button', { name: 'Problems solved' }).click();
    assert.equal(await levels(), 2);
    await see(page, 'Problems solved by month');
    await page.getByText('Show the numbers in tables').click();
    const hours = await page.locator('.numbers', { hasText: '21:00 to 22:00' }).locator('tr', { hasText: '21:00 to 22:00' }).innerText();
    assert.deepEqual(hours.split(/\s+/).slice(-2), ['2', '1']);
  }],
  ['older years have their own numbers', async ({ site, open }) => {
    const year = new Date(indiaTime(0, '12:00')).getUTCFullYear();
    const at = (day: string) => Date.parse(`${day}+05:30`);
    site.submissions = [
      submit('1068', at(`${year - 2}-12-31T23:50:00`), 'ACCEPTED'),
      submit('1083', at(`${year - 1}-01-01T00:10:00`)),
      submit('1083', at(`${year - 1}-01-02T00:10:00`), 'ACCEPTED'),
      submit('1083', indiaTime(0, '00:01'), 'ACCEPTED'),
    ];
    const page = await open('/problemset/#analysis');
    await loaded(page);
    assert.deepEqual(await page.getByLabel('Period', { exact: true }).locator('option').allInnerTexts(), ['Last 12 months', ...[0, 1, 2].map((ago) => String(year - ago))]);
    assert.deepEqual([await tile(page, 'Submissions'), await tile(page, 'Problems solved')], ['1', '0'], 'solved long ago does not count again');
    await page.getByLabel('Period', { exact: true }).selectOption(String(year - 1));
    assert.equal(await page.locator('.tile', { hasText: 'Streak now' }).count(), 0, 'an old year has no streak now');
    assert.deepEqual([await tile(page, 'Longest streak'), await tile(page, 'Submissions'), await tile(page, 'Problems solved')], ['2 days', '2', '1']);
    assert.deepEqual(await entries(page), ['00:10 Missing Number Solved']);
    assert.match(await tile(page, 'Active days'), /^2 of 36[56]$/);
    await page.getByLabel('Period', { exact: true }).selectOption(String(year - 2));
    assert.deepEqual([await tile(page, 'Submissions'), await tile(page, 'Active days')], ['1', '1 of 1']);
    await see(page, 'Most from 23:00 to 00:00');
  }],
  ['numbers open the filtered list, and Back returns', async ({ site, open }) => {
    site.submissions = usual();
    const page = await open('/problemset/#analysis');
    await loaded(page);
    await page.locator('.topics tr', { hasText: 'Dynamic Programming' }).getByRole('link', { name: '2', exact: true }).click();
    await until('the list is filtered', async () => (await names(page)).join() === 'Dice Combinations,Minimizing Coins');
    assert.equal(await choice(page, 'Left').getAttribute('aria-pressed'), 'true');
    await see(page, '2 problems');
    await page.goBack();
    await loaded(page);
    await page.goForward();
    await until('the filters are still there', async () => (await names(page)).length === 2);
    await page.reload();
    await until('the filters survive a reload', async () => (await names(page)).length === 2);
    await topicLink(page, 'All topics').click();
    await page.getByLabel('Search problems').fill('count');
    await page.waitForTimeout(500);
    assert.match(page.url(), /#problems\?search=count&status=left$/);
    await page.getByRole('link', { name: 'Counting Rooms' }).click();
    await page.waitForURL(/\/task\/1192/);
    await page.goBack();
    await until('Back keeps the search', async () => (await names(page)).join() === 'Counting Rooms');
    await choice(page, 'Solved').click();
    await page.getByRole('button', { name: 'Clear all filters' }).click();
    assert.equal((await names(page)).length, 6);
  }],
  ['new, logged-out and empty users', async ({ site, open, shot }) => {
    const page = await open('/problemset/#analysis');
    await see(page, 'Submit your first solution');
    assert.equal(await page.locator('.hero').innerText(), '0');
    assert.equal(await page.locator('.year').count(), 0);
    assert.deepEqual(site.viewed, [], 'nothing to load');
    await shot(page, 'analysis-new-user', true);
    site.isLoggedIn = false;
    await page.reload();
    await see(page, 'to see your analysis');
    assert.equal(await page.locator('.hero').count(), 0);
    assert.equal(await page.getByLabel('Problems', { exact: true }).count(), 0);
  }],
  ['new submissions: only the changed problem is loaded', async ({ site, open, openSettings }) => {
    site.submissions = usual();
    const page = await open('/problemset/#analysis');
    await loaded(page);
    await until('all three are loaded', () => site.viewed.length === 3);
    await page.waitForTimeout(700);
    await page.reload();
    await loaded(page);
    await page.waitForTimeout(700);
    assert.equal(site.viewed.length, 3, 'a reload loads nothing');

    // Solved: the list says so. Failed again: only the problem page shows it.
    site.viewed = [];
    site.submissions.push(submit('1633', indiaTime(0, '00:01'), 'ACCEPTED'), submit('1068', indiaTime(0, '00:02')));
    await (await open('/problemset/task/1068/')).getByRole('button', { name: 'Write code' }).waitFor();
    const settings = await openSettings();
    await until('the change is noted', async () => (await readStorage(settings))['history:1/1068'].isComplete === false);
    await page.reload();
    await until('both are loaded again', () => site.viewed.length === 2);
    assert.deepEqual([...site.viewed].sort(), ['1068', '1633']);
    await until('the streak counts today', async () => (await tile(page, 'Streak now')) === '4 days');
    await see(page, 'Today is counted');
    assert.equal(await tile(page, 'Submissions'), '8');
  }],
  ['a submission that CSES is still judging is asked for again', async ({ site, open }) => {
    site.submissions = [submit('1068', indiaTime(0, '00:01')), submit('1068', indiaTime(0, '00:02'), 'PENDING')];
    const page = await open('/problemset/#analysis');
    await loaded(page);
    site.submissions[1]!.verdict = 'ACCEPTED';
    await page.reload();
    await until('it was loaded twice', () => site.viewed.length === 2);
    await until('it is solved now', async () => (await tile(page, 'Problems solved')) === '1');
  }],
  ['a submission that was never judged is not asked for again and again', async ({ site, open }) => {
    site.submissions = [submit('1068', indiaTime(4, '10:00'), 'PENDING'), submit('1068', indiaTime(3, '10:00'), 'ACCEPTED')];
    const page = await open('/problemset/#analysis');
    await loaded(page);
    await page.reload();
    await loaded(page);
    await page.waitForTimeout(700);
    assert.equal(site.viewed.length, 1);
    assert.equal(await page.getByText('not loaded yet').count(), 0);
  }],
  ['a link starts at the top, Back returns to the old place and the chosen year', async ({ site, open }) => {
    site.realList = await loadRealList();
    site.submissions = [submit('1068', indiaTime(1, '10:00'), 'ACCEPTED')];
    const page = await open('/problemset/#analysis');
    await loaded(page);
    const year = (await page.getByLabel('Period', { exact: true }).locator('option').allInnerTexts())[1]!;
    await page.getByLabel('Period', { exact: true }).selectOption(year);
    await page.locator('.topics tr', { hasText: 'Additional Problems II' }).getByRole('link', { name: '30', exact: true }).scrollIntoViewIfNeeded();
    const place = () => page.evaluate(() => Math.round(scrollY));
    const before = await place();
    assert.ok(before > 400, `the page is scrolled (${before})`);
    await page.locator('.topics tr', { hasText: 'Additional Problems II' }).getByRole('link', { name: '30', exact: true }).click();
    await until('the 30 problems are shown', async () => (await names(page)).length === 30);
    assert.equal(await place(), 0);
    await page.goBack();
    await until('the old place is back', async () => Math.abs((await place()) - before) < 3);
    assert.equal(await page.getByLabel('Period', { exact: true }).locator('option:checked').innerText(), year);

    await page.getByRole('link', { name: 'Problems', exact: true }).click();
    assert.equal((await names(page)).length, 30, 'the filters are still set');
    await page.getByRole('button', { name: 'Clear all filters' }).click();
    const problem = page.getByRole('link', { name: 'Shortest Routes I', exact: true });
    await problem.scrollIntoViewIfNeeded();
    const inList = await place();
    assert.ok(inList > 1500, `far down the list (${inList})`);
    await problem.click();
    await page.waitForURL(/\/problemset\/task\//);
    await page.goBack();
    await until('the list is where it was', async () => (await problem.isVisible()) && Math.abs((await place()) - inList) < 3);
  }],
  ['long lists on several pages', async ({ site, open }) => {
    site.pageSize = 3;
    site.submissions = Array.from({ length: 8 }, (_, index) => submit('1068', indiaTime(8 - index, '12:00'), index === 7 ? 'ACCEPTED' : 'WRONG ANSWER'));
    const page = await open('/problemset/#analysis');
    await loaded(page);
    assert.deepEqual(site.viewed, ['1068', '1068/2', '1068/3']);
    assert.equal(await tile(page, 'Submissions'), '8');
    await see(page, '8 tries');
  }],
  ['many problems wait for the button, Stop keeps what is there', async ({ site, open, shot }) => {
    site.realList = await loadRealList();
    const taskIds = [...site.realList.matchAll(/problemset\/task\/(\d+)/g)].map((found) => found[1]!).slice(0, 25);
    site.submissions = taskIds.map((id, index) => submit(id, indiaTime(index + 1, '20:00'), 'ACCEPTED'));
    site.viewDelayMs = 60;
    const page = await open('/problemset/#analysis');
    await see(page, 'Takes less than a minute.');
    await page.waitForTimeout(800);
    assert.deepEqual(site.viewed, [], 'nothing is loaded without asking');
    await page.getByRole('button', { name: 'Load my submissions' }).click();
    await see(page, /Loading your submissions: [2-9] of 25/);
    assert.equal(await page.getByText('At this pace').count(), 0, 'no guess from half of the numbers');
    await shot(page, 'analysis-loading');
    await page.getByRole('link', { name: 'Problems', exact: true }).click();
    await see(page, /Analysis \([3-9] of 25\)/);
    await page.getByRole('link', { name: /^Analysis/ }).click();
    await page.getByRole('button', { name: 'Stop' }).click();
    await see(page, /\d+ problems not loaded yet/);
    const before = site.viewed.length;
    await page.reload();
    await loaded(page);
    // Fewer than 21 are left now, or the button is pressed again.
    const more = page.getByRole('button', { name: 'Load the rest' });
    if (await more.isVisible()) await more.click();
    await until('everything is loaded', async () => (await tile(page, 'Submissions')) === '25', 25_000);
    assert.equal(new Set(site.viewed).size, 25);
    assert.equal(site.viewed.length, 25, `nothing is loaded twice (${before} before Stop)`);
  }],
  ['errors: names, stop after three, logged out in between', async ({ site, open, shot }) => {
    site.submissions = usual();
    site.brokenTasks = new Set(['1083']);
    const page = await open('/problemset/#analysis');
    await see(page, '1 problem could not be loaded.');
    await see(page, 'Missing Number: CSES answered with an error (500).');
    await loaded(page);
    await see(page, '1 problem not loaded yet');
    await shot(page, 'analysis-error', true);
    site.brokenTasks.clear();
    await page.getByRole('button', { name: 'Load the rest' }).click();
    await until('nothing is missing', async () => (await tile(page, 'Submissions')) === '6');
    await loaded(page);
    assert.equal(await page.getByText('not loaded yet').count(), 0);

    site.viewed = [];
    site.isLoggedIn = false;
    await page.getByRole('button', { name: 'Load everything again' }).click();
    await see(page, 'You are no longer logged in to CSES');
    assert.equal(site.viewed.length, 3);
    assert.equal(await tile(page, 'Submissions'), '6', 'the stored numbers stay');
  }],
  ['another account on the same computer starts from zero', async ({ site, open }) => {
    site.submissions = usual();
    await loaded(await open('/problemset/#analysis'));
    site.accountId = '2';
    site.submissions = [submit('1192', indiaTime(1, '08:00'), 'ACCEPTED')];
    const page = await open('/problemset/#analysis');
    await loaded(page);
    await until('only the own submission counts', async () => (await tile(page, 'Submissions')) === '1');
  }],
  ['hidden topics stay hidden until asked', async ({ site, open, openSettings }) => {
    site.submissions = usual();
    const settings = await openSettings();
    await settings.getByLabel(/Hide topic names/).check();
    await settings.waitForTimeout(200);
    const page = await open('/problemset/#analysis');
    await loaded(page);
    assert.doesNotMatch(await page.locator('.smith').innerText(), /Dynamic Programming|Graph Algorithms/);
    await page.getByRole('button', { name: 'Show them on this page' }).click();
    assert.equal(await page.locator('.topics tbody tr').count(), 3);
    assert.equal(await page.locator('.topics a').count(), 0, 'no link that shows which problems belong to a topic');
  }],
  ['coming back to the tab shows what was solved elsewhere', async ({ context, site, open }) => {
    const page = await open('/problemset/');
    await until('nothing is solved', async () => (await page.locator('.big').innerText()) === '0');
    site.submissions = [submit('1068', indiaTime(0, '00:01'), 'ACCEPTED')];
    const comeBack = () => page.evaluate(() => void document.dispatchEvent(new Event('visibilitychange')));
    await comeBack();
    await page.waitForTimeout(400);
    assert.equal(await page.locator('.big').innerText(), '0', 'not more than twice a minute');

    // Moves the clock of the extension's own part of the page.
    const session = await context.newCDPSession(page);
    const worlds: number[] = [];
    session.on('Runtime.executionContextCreated', ({ context: world }) => void (world.name === 'CSESmith' && worlds.push(world.id)));
    await session.send('Runtime.enable');
    await until('the extension is found', () => worlds.length > 0);
    await session.send('Runtime.evaluate', { contextId: worlds[0], expression: 'const real = Date.now; Date.now = () => real() + 31_000;' });
    await comeBack();
    await until('the new number is shown', async () => (await page.locator('.big').innerText()) === '1');
  }],
  ['saving to GitHub goes on while the analysis is open', async (lab) => {
    const { site, open } = lab;
    await see(await connectGitHub(lab), 'Connected to tester/cses.');
    site.submissions = [submit('1068', indiaTime(2, '10:00'), 'ACCEPTED'), submit('1083', indiaTime(1, '10:00'), 'ACCEPTED'), submit('1633', indiaTime(1, '11:00'), 'ACCEPTED')];
    const page = await open('/problemset/');
    await page.getByRole('button', { name: 'Save 3 to GitHub' }).click();
    await page.getByRole('link', { name: 'Analysis', exact: true }).click();
    await loaded(page);
    await until('all are saved', () => site.files.size === 3, 12_000);
    await page.getByRole('link', { name: 'Problems', exact: true }).click();
    await see(page, 'All 3 solved problems are saved in tester/cses.');
  }],
  ['the way to the analysis from a problem and a result', async ({ site, open }) => {
    site.submissions = usual();
    const task = await open('/problemset/task/1068/');
    await task.getByRole('link', { name: 'My analysis' }).click();
    await loaded(task);
    const result = await open(`/problemset/result/${site.submissions[2]!.id}/`);
    await result.locator('csesmith-result').getByRole('link', { name: 'My analysis' }).click();
    await loaded(result);
  }],
];

await runScenarios('analysis', scenarios);
