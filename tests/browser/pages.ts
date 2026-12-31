import assert from 'node:assert/strict';
import { openEditor, pickLanguage, write } from './editing';
import { loadRealList } from './harness';
import { choice, connectGitHub, readStorage, runScenarios, see, topicLink, until, type Scenario } from './scenarios';

const CODE = '#include <bits/stdc++.h>\nusing namespace std;\nint main(){ int a,b; cin>>a>>b; cout<<a+b; }';
const FIXED = CODE.replace('int a,b', 'long long a,b');
const overflowTest = { verdict: 'WRONG ANSWER', input: '2000000000 2000000000', expected: '4000000000', actual: '-294967296' };
const passed = { verdict: 'ACCEPTED', input: '1 1', expected: '2', actual: '2' };
const names = (page: import('playwright-core').Page) => page.locator('.tasks tbody a').allInnerTexts();

const SAVED = '// saved before the update\nint main() {}';

const scenarios: Scenario[] = [
  ['list: search, filters, sort', async ({ site, open, shot }) => {
    site.extraScores = { '1068': 'full', '1083': 'zero', '1633': 'full' };
    const page = await open('/problemset/');
    await see(page, 'of 6 solved');
    assert.equal(await page.locator('.big').innerText(), '2');
    assert.equal((await names(page)).length, 6);
    await shot(page, 'list-light');
    await page.getByLabel('Search problems').fill('coin min');
    assert.deepEqual(await names(page), ['Minimizing Coins']);
    await page.getByLabel('Search problems').fill('1083');
    assert.deepEqual(await names(page), ['Missing Number']);
    await page.getByLabel('Search problems').fill('zzz');
    await page.getByRole('button', { name: 'Clear all filters' }).click();
    assert.equal((await names(page)).length, 6);
    assert.deepEqual((await page.locator('.choices button').allInnerTexts()).map((text) => text.replace(/\s+/g, ' ')), ['All 6', 'Solved 2', 'Left 4', 'Tried 1', 'Not tried 3']);
    await choice(page, 'Tried').click();
    assert.deepEqual(await names(page), ['Missing Number']);
    await choice(page, 'Not tried').click();
    assert.equal((await names(page)).length, 3);
    await topicLink(page, 'Dynamic Programming').click();
    assert.deepEqual(await names(page), ['Minimizing Coins'], 'the topic and the status work together');
    assert.equal(await choice(page, 'All').innerText().then((text) => text.replace(/\s+/g, ' ')), 'All 2', 'the counts follow the topic');
    await choice(page, 'All').click();
    assert.deepEqual(await names(page), ['Dice Combinations', 'Minimizing Coins']);
    await topicLink(page, 'All topics').click();
    await page.getByLabel('Sort by').selectOption('least-solved');
    assert.equal((await names(page))[0], 'Counting Rooms');
    assert.match(await page.locator('.tasks tbody tr').first().innerText(), /Graph Algorithms/, 'without groups each row names its topic');
    await page.getByLabel('Sort by').selectOption('hardest');
    assert.equal((await names(page))[0], 'Minimizing Coins');
    await page.getByRole('button', { name: 'Original list' }).click();
    await until('the CSES list is back', () => page.locator('ul.task-list').first().isVisible());
    await page.getByRole('button', { name: 'Back to CSESmith' }).click();
    await until('the CSES list is hidden', async () => !(await page.locator('ul.task-list').first().isVisible()));
  }],
  ['list: solved rows have their own colour, and no percentages', async ({ site, open }) => {
    site.extraScores = { '1068': 'full', '1083': 'zero', '1192': 'full' };
    const page = await open('/problemset/');
    await see(page, 'of 6 solved');
    const colour = (name: string) => page.locator('.tasks tbody tr', { hasText: name }).evaluate((row) => getComputedStyle(row).backgroundColor);
    const [solved, tried, open_] = [await colour('Weird Algorithm'), await colour('Missing Number'), await colour('Repetitions')];
    assert.equal(new Set([solved, tried, open_]).size, 3, `${solved}, ${tried}, ${open_}`);
    assert.equal(await colour('Counting Rooms'), solved);
    assert.equal(await page.locator('.tasks').getByRole('img', { name: 'Solved', exact: true }).count(), 2, 'not only a colour');
    assert.doesNotMatch(await page.locator('.smith').innerText(), /%|success/i);
    assert.match(await topicLink(page, 'Introductory Problems').innerText(), /1 \/ 3/);
    assert.equal(await page.locator('.topic-links .done').innerText().then((text) => text.replace(/\s+/g, ' ')), 'Graph Algorithms 1 / 1');
    // The whole name cell opens the question, as on CSES itself.
    const cell = (await page.locator('.tasks tbody tr', { hasText: 'Repetitions' }).locator('.name').boundingBox())!;
    await page.mouse.click(cell.x + cell.width - 10, cell.y + cell.height / 2);
    await page.waitForURL(/\/problemset\/task\/1069/);
  }],
  ['list: a filter far down the page starts at its first row', async ({ site, open }) => {
    site.realList = await loadRealList();
    const page = await open('/problemset/');
    await see(page, 'of 400 solved');
    await page.evaluate(() => scrollTo(0, 6000));
    await topicLink(page, 'Geometry').click();
    assert.equal((await names(page)).length, 16);
    const first = page.locator('.tasks tbody a').first();
    const isInView = async () => ((y) => y > 100 && y < 450)((await first.boundingBox())!.y);
    await until('a short list starts on screen', isInView);
    await topicLink(page, 'All topics').click();
    await page.evaluate(() => scrollTo(0, 6000));
    await choice(page, 'Not tried').click();
    await until('a long list starts on screen too', isInView);
    assert.ok((await page.evaluate(() => scrollY)) > 100, 'only as far up as needed');
    await topicLink(page, 'Geometry').click();
    await page.setViewportSize({ width: 800, height: 900 });
    await page.getByLabel('Topic', { exact: true }).selectOption('Mathematics');
    assert.equal(await topicLink(page, 'Mathematics').isVisible(), false, 'small windows have a menu in place of the side list');
    assert.equal((await names(page)).length, 37);
  }],
  ['list: a star stays after reload', async ({ open }) => {
    const page = await open('/problemset/list/');
    await page.getByRole('button', { name: 'Star Repetitions' }).click();
    await page.waitForTimeout(200);
    await page.reload();
    await page.getByLabel('Starred only').check();
    await until('only the starred problem', async () => (await names(page)).join() === 'Repetitions');
    const task = await openEditor(await open('/problemset/task/1069/'));
    await until('star is on in the workspace', async () => (await task.getByRole('button', { name: 'Star this problem' }).getAttribute('aria-pressed')) === 'true');
  }],
  ['list: logged out', async ({ site, open }) => {
    site.isLoggedIn = false;
    const page = await open('/problemset/');
    await see(page, 'Log in to CSES');
    assert.equal(await page.locator('.choices button').count(), 0);
    assert.equal(await page.locator('.topic-links').innerText().then((text) => /\d \/ \d/.test(text)), false);
    assert.equal(await page.getByText('Save old solutions').count(), 0);
  }],
  ['list: hidden topics leave no hint', async ({ open, openSettings }) => {
    const settings = await openSettings();
    await settings.getByLabel(/Hide topic names/).check();
    await settings.waitForTimeout(200);
    const page = await open('/problemset/');
    await until('list is shown', async () => (await names(page)).length === 6);
    await until('no topic text', async () => !/Dynamic Programming|Graph Algorithms/.test(await page.locator('.smith').innerText()));
    assert.equal((await names(page))[0], 'Counting Rooms');
    assert.equal(await page.locator('.topic-links').count(), 0);
    const task = await open('/problemset/task/1/');
    assert.equal(await task.getByText('Introductory Problems').isVisible(), false);
  }],
  ['guess: locked steps, first guess counts, weak areas', async ({ site, open, openSettings, shot }) => {
    site.submissions = [{ id: '101', taskId: '1068', verdict: 'WRONG ANSWER', code: CODE, tests: [passed, overflowTest] }];
    const page = await open('/problemset/result/101/');
    await see(page, 'Find the bug yourself');
    await until('CSES test details are hidden', async () => !(await page.locator('#details').isVisible()));
    assert.equal(await page.getByText('2000000000 2000000000').count(), 1, 'only the hidden CSES copy exists');
    await shot(page, 'guess-start');
    await page.getByRole('button', { name: 'Show the input' }).click();
    await page.getByLabel('Failed test input').waitFor();
    assert.equal(await page.getByLabel('Correct output', { exact: true }).count(), 0);
    await page.getByLabel('Your answer (optional)').fill('4000000000');
    await page.getByRole('button', { name: 'Show the correct output' }).click();
    await see(page, 'Your own answer is right');
    await page.getByRole('button', { name: 'I have an idea' }).click();
    await page.getByLabel('Off by one').check();
    await page.getByRole('button', { name: 'Check my guess' }).click();
    await see(page, 'does not match the failed test');
    assert.doesNotMatch(await page.locator('.notice').innerText(), /overflow/i);
    await page.getByLabel('Number overflow').check();
    await page.getByRole('button', { name: 'Check my guess' }).click();
    await see(page, 'This matches the evidence');
    await shot(page, 'guess-end');
    const saved = await readStorage(await openSettings());
    assert.deepEqual([saved['failure:101'].firstGuess, saved['failure:101'].judgement], ['off-by-one', 'no-match']);
    await page.getByRole('button', { name: 'Show all test details' }).click();
    await until('details are visible', () => page.locator('#details').isVisible());
    const analysis = await open('/problemset/#analysis');
    await see(analysis, 'Your first guess was right in 0 of 1.');
  }],
  ['guess: slow and crashed submissions', async ({ site, open }) => {
    site.submissions = [
      { id: '102', taskId: '1068', verdict: 'TIME LIMIT EXCEEDED', code: 'int main(){ while(true){} }', tests: [passed, { verdict: 'TIME LIMIT EXCEEDED', input: '3 4', expected: '7', actual: '' }] },
      { id: '103', taskId: '1068', verdict: 'RUNTIME ERROR', code: CODE, tests: [{ verdict: 'RUNTIME ERROR', input: '3 0', expected: '7', actual: '' }] },
    ];
    for (const [id, text, option] of [['102', 'did not finish in time', 'Endless loop'], ['103', 'crashed on this test', 'Division by zero']] as const) {
      const page = await open(`/problemset/result/${id}/`);
      await page.getByRole('button', { name: 'Show the input' }).click();
      await page.getByRole('button', { name: 'Show the correct output' }).click();
      await see(page, text);
      await page.getByRole('button', { name: 'I have an idea' }).click();
      await page.getByLabel(option).check();
    }
  }],
  ['result: compile error shows no guess steps', async ({ site, open }) => {
    site.submissions = [{ id: '104', taskId: '1068', verdict: 'COMPILE ERROR', code: 'x', tests: [] }];
    const page = await open('/problemset/result/104/');
    await page.waitForTimeout(1500);
    assert.equal(await page.getByText('Find the bug yourself').count(), 0);
    assert.equal(await page.getByText('Save to GitHub').count(), 0);
  }],
  ['result: waits while CSES is judging', async ({ site, open }) => {
    site.submissions = [{ id: '105', taskId: '1068', verdict: 'PENDING', code: CODE, tests: [] }];
    const page = await open('/problemset/result/105/');
    await page.waitForTimeout(2000);
    assert.equal(await page.locator('.smith.card').count(), 0);
    site.submissions = [{ id: '105', taskId: '1068', verdict: 'WRONG ANSWER', code: CODE, tests: [overflowTest] }];
    await page.evaluate(() => (document.querySelector('.inline-score')!.textContent = 'WRONG ANSWER'));
    await see(page, 'Find the bug yourself');
  }],
  ['accepted: compare, save to GitHub, timer stops', async (lab) => {
    const { site, open, openSettings, shot } = lab;
    await see(await connectGitHub(lab), 'Connected to tester/cses.');
    site.submissions = [
      { id: '106', taskId: '1068', verdict: 'WRONG ANSWER', code: CODE, tests: [overflowTest] },
      { id: '107', taskId: '1068', verdict: 'ACCEPTED', code: FIXED, tests: [passed] },
    ];
    const settings = await openSettings();
    await settings.evaluate(() => (globalThis as any).chrome.storage.local.set({ 'timer:1068': { seconds: 125, isRunning: true } }));
    const page = await open('/problemset/result/107/');
    await see(page, 'Solved in 02:05');
    await page.getByRole('button', { name: 'What fixed it?' }).click();
    await see(page, '1 line is different.');
    await page.getByRole('button', { name: 'Save to GitHub' }).click();
    await page.getByRole('link', { name: 'Open on GitHub' }).waitFor();
    await shot(page, 'accepted');
    const [path, file] = [...site.files][0]!;
    assert.equal(path, 'introductory-problems/1068-sum-task.cpp');
    assert.match(file.content, /^\/\/ Problem: Sum Task\n\/\/ Link: https:\/\/cses\.fi\/problemset\/task\/1068\n/);
    assert.ok(file.content.includes('long long a,b'));
    const saved = await readStorage(settings);
    assert.equal(saved['timer:1068'].isRunning, false);
    assert.ok(!JSON.stringify(saved).includes('fake-token'), 'the token must not be in storage that pages can reach');
    await page.reload();
    await page.getByRole('link', { name: 'Open on GitHub' }).waitFor();
    assert.equal(site.commits.length, 1);
  }],
  ['accepted: own file name, branch, no link, automatic save', async (lab) => {
    const typing = await lab.openSettings();
    const repository = typing.getByLabel('Repository');
    for (const name of ['tester/cses', 'tester/cses.github.io']) {
      await repository.fill('');
      await repository.pressSequentially(name);
      await repository.blur();
      assert.equal(await repository.inputValue(), name);
    }
    const settings = await connectGitHub(lab, 'https://github.com/tester/cses.git');
    await see(settings, 'Connected to tester/cses.');
    await settings.getByLabel('Folder (optional)').fill('my solutions/cpp');
    await settings.getByLabel('Branch (optional)').fill('practice');
    await settings.getByLabel('File name').fill('{Topic}/{Name}.{ext}');
    await see(settings, 'my solutions/cpp/Introductory Problems/Missing Number.cpp');
    await settings.getByLabel(/Write the problem name/).uncheck();
    await settings.getByLabel(/automatically/).check();
    await lab.shot(settings, 'settings-light');
    await settings.waitForTimeout(200);
    lab.site.submissions = [{ id: '108', taskId: '1068', verdict: 'ACCEPTED', code: FIXED, tests: [passed] }];
    const page = await lab.open('/problemset/result/108/');
    await page.getByRole('link', { name: 'Open on GitHub' }).waitFor();
    assert.deepEqual(lab.site.commits.map(({ path, branch }) => [path, branch]), [['my solutions/cpp/Introductory Problems/Sum Task.cpp', 'practice']]);
    assert.equal(lab.site.files.get('my solutions/cpp/Introductory Problems/Sum Task.cpp')?.content, `${FIXED}\n`);
  }],
  ['GitHub: clear messages when it is not connected or refused', async (lab) => {
    lab.site.submissions = [{ id: '109', taskId: '1068', verdict: 'ACCEPTED', code: FIXED, tests: [passed] }];
    const page = await lab.open('/problemset/result/109/');
    await page.getByRole('button', { name: 'Save to GitHub' }).click();
    await see(page, 'Connect your GitHub repository in the CSESmith settings first.');
    lab.site.githubStatus = 401;
    await see(await connectGitHub(lab), 'GitHub did not accept the token');
  }],
  ['bulk: saves old solutions once, then skips them', async (lab) => {
    const { site, open, shot } = lab;
    await see(await connectGitHub(lab), 'Connected to tester/cses.');
    site.submissions = [
      { id: '111', taskId: '1068', verdict: 'ACCEPTED', code: 'old accepted', tests: [passed] },
      { id: '112', taskId: '1068', verdict: 'ACCEPTED', code: 'new accepted', tests: [passed] },
      { id: '113', taskId: '1068', verdict: 'WRONG ANSWER', code: 'later mistake', tests: [overflowTest] },
      { id: '114', taskId: '1633', verdict: 'ACCEPTED', code: 'dice', tests: [passed] },
      { id: '115', taskId: '1083', verdict: 'WRONG ANSWER', code: 'never solved', tests: [overflowTest] },
    ];
    const page = await open('/problemset/');
    await page.getByRole('button', { name: 'Save 2 to GitHub' }).click();
    await see(page, 'All 2 solved problems are saved in tester/cses.');
    await shot(page, 'bulk-done');
    assert.deepEqual([...site.files.keys()].sort(), ['dynamic-programming/1633-dice-combinations.cpp', 'introductory-problems/1068-weird-algorithm.cpp']);
    assert.ok(site.files.get('introductory-problems/1068-weird-algorithm.cpp')?.content.includes('new accepted'));
    await page.reload();
    await see(page, 'All 2 solved problems are saved');
  }],
  ['update: a page that was open says so and stops without errors', async ({ open, openSettings, shot }) => {
    // Without developer mode Chrome keeps an unpacked extension switched off after its reload.
    const extensions = await open('chrome://extensions');
    await extensions.evaluate(() => (globalThis as any).chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true }));
    const settings = await openSettings();
    const list = await open('/problemset/');
    await list.locator('.tasks').waitFor();
    const alone = await open('/problemset/task/1069/');
    await alone.getByRole('button', { name: 'Write code' }).waitFor();
    const page = await openEditor(await open('/problemset/task/1068/'));
    const errors: string[] = [];
    for (const tab of [list, alone, page]) tab.on('pageerror', (error) => errors.push(error.message));
    await write(page, SAVED);
    await page.waitForTimeout(600);
    assert.equal(await page.locator('.outdated').count(), 0);
    await settings.evaluate(() => (globalThis as any).chrome.runtime.reload()).catch(() => undefined);
    await see(page, 'CSESmith was updated.');
    await write(page, 'int main() { return 1; }');
    // Longer than the timer needs to save itself.
    await page.waitForTimeout(6000);
    await shot(page, 'outdated');
    await pickLanguage(page, 'PyPy3');
    await page.getByLabel('Your code').waitFor();
    await pickLanguage(page, 'C++20');
    assert.match(await page.locator('.cm-content').innerText(), /return 1/, 'the code stays, so it can be copied');
    await list.bringToFront();
    await list.locator('.star').first().click();
    await see(list, 'CSESmith was updated.');
    await alone.bringToFront();
    await openEditor(alone);
    await see(alone, 'CSESmith was updated.');
    assert.deepEqual(errors, []);
    await page.bringToFront();
    await page.getByRole('button', { name: 'Reload', exact: true }).click();
    await page.getByLabel('Your code').waitFor();
    assert.equal(await page.locator('.outdated').count(), 0);
    assert.match(await page.locator('.cm-content').innerText(), /saved before the update/);
  }],
];

await runScenarios('pages', scenarios);
