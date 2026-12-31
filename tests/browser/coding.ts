import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { readStorage, runScenarios, see, until, type Scenario } from './scenarios';

const program = (body: string) => `#include <bits/stdc++.h>\nusing namespace std;\n${body}`;
const SUM = program('int main(){ long long a,b; cin>>a>>b; cout<<a+b<<"\\n"; }');
const COMPILE_MS = 45_000;

async function write(page: Page, code: string, label = 'Your code'): Promise<void> {
  await page.getByLabel(label, { exact: true }).click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText(code);
}

async function runAll(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Run all tests' }).click();
  await page.getByText(/^(Passed|Wrong output|Crashed|Too slow|Finished)$/).or(page.getByText('does not compile')).first().waitFor({ timeout: COMPILE_MS });
  await until('the run is over', () => page.getByRole('button', { name: 'Run all tests' }).isEnabled(), 20_000);
  return page.locator('.tab-body').innerText();
}

const scenarios: Scenario[] = [
  ['run: passes, then shows the first difference', async ({ open, shot }) => {
    const page = await open('/problemset/task/1/');
    await page.getByLabel('Your code').waitFor();
    assert.match(await page.locator('.cm-content').innerText(), /sync_with_stdio/, 'the template is loaded');
    await write(page, SUM);
    await until('the timer starts with typing', async () => (await page.getByRole('button', { name: 'Pause timer' }).count()) === 1);
    assert.match(await runAll(page), /Passed/);
    await shot(page, 'task-light');
    await write(page, SUM.replace('a+b', 'a*b'));
    const text = await runAll(page);
    assert.match(text, /Wrong output/);
    assert.match(text, /expected 5, got 6/);
  }],
  ['run: own tests stay after reload', async ({ open }) => {
    const page = await open('/problemset/task/2/');
    await write(page, SUM);
    await page.getByRole('button', { name: 'Add my own test' }).click();
    const own = page.getByRole('region', { name: 'My test 1' });
    await own.getByLabel('Input').fill('4000000000 4000000000');
    await own.getByLabel(/Correct output/).fill('8000000000');
    await page.waitForTimeout(600);
    await page.reload();
    await page.getByRole('region', { name: 'My test 1' }).waitFor();
    assert.match(await page.locator('.cm-content').innerText(), /long long a,b/, 'the code is kept');
    assert.equal((await runAll(page)).match(/Passed/g)?.length, 2);
    await page.getByRole('button', { name: 'Delete My test 1' }).click();
    assert.equal(await page.getByRole('region', { name: 'My test 1' }).count(), 0);
  }],
  ['run: compile errors, crashes, endless loops', async ({ open }) => {
    const page = await open('/problemset/task/3/');
    await write(page, program('int main(){ int x = ; }'));
    assert.match(await runAll(page), /does not compile[\s\S]*main\.cpp:3/);
    await write(page, program('int main(){ int a,b; cin>>a>>b; b-=3; cout<<a/b; }'));
    assert.match(await runAll(page), /divided by zero/);
    await write(page, program('int main(){ volatile int x=0; while(true) x=x+1; }'));
    assert.match(await runAll(page), /Too slow/);
    await write(page, program('#include <ext/pb_ds/assoc_container.hpp>\nint main(){}'));
    assert.match(await runAll(page), /do work on CSES/);
    await write(page, SUM.replace('long long a', 'long a'));
    const text = await runAll(page);
    assert.match(text, /Passed/, 'the runner works again after an endless loop');
    assert.match(text, /only 32 bits in this local runner/);
  }],
  ['stress test finds the overflow and saves it', async ({ open, shot }) => {
    const page = await open('/problemset/task/4/');
    await write(page, program('int main(){ int a,b; cin>>a>>b; cout<<(int)((unsigned)a+(unsigned)b); }'));
    await page.getByRole('tab', { name: 'Stress test' }).click();
    await write(page, SUM, 'Slow solution');
    await write(page, program('int main(){ unsigned s; cin>>s; mt19937 r(s); cout<<r()%2000000000<<" "<<r()%2000000000; }'), 'Random test generator');
    await page.getByRole('button', { name: 'Start stress test' }).click();
    await page.getByText(/^Different on test \d+/).waitFor({ timeout: COMPILE_MS });
    await shot(page, 'stress');
    await page.getByRole('button', { name: 'Add this to my tests' }).click();
    assert.match(await page.getByRole('region', { name: 'My test 1' }).getByLabel('Input').inputValue(), /\d+ \d+/);
  }],
  ['compare: pasted code beside the editor', async ({ open, shot }) => {
    const page = await open('/problemset/task/5/');
    await write(page, SUM);
    await page.getByRole('tab', { name: 'Compare' }).click();
    await page.getByLabel('Left side: paste code').fill(SUM.replace('a+b', 'a-b'));
    await see(page, '1 line is different.');
    await shot(page, 'compare');
  }],
  ['submit: fills the CSES form and opens the result', async ({ site, open, openSettings }) => {
    const page = await open('/problemset/task/6/');
    await page.getByLabel('C++ version').selectOption('C++17');
    await write(page, SUM);
    await page.getByRole('button', { name: 'Submit to CSES' }).click();
    await page.waitForURL(/\/problemset\/result\/\d+/, { timeout: 10_000 });
    assert.deepEqual(site.received, { language: 'C++', option: 'C++17', code: SUM });
    await see(page, /^Solved/);
    const count = site.submissions.length;
    await open('/problemset/submit/6/').then((submitPage) => submitPage.waitForTimeout(800));
    assert.equal(site.submissions.length, count, 'opening the submit page by hand must not submit again');
    assert.ok(!('pending' in (await readStorage(await openSettings()))));
  }],
  ['submit: refuses when logged out', async ({ site, open }) => {
    site.isLoggedIn = false;
    const page = await open('/problemset/task/7/');
    await write(page, SUM);
    await page.getByRole('button', { name: 'Submit to CSES' }).click();
    await see(page, 'Log in to CSES first');
    site.isLoggedIn = true;
  }],
  ['workspace hides and opens again', async ({ open }) => {
    const page = await open('/problemset/task/8/');
    await page.getByRole('button', { name: 'Hide CSESmith' }).click();
    await until('the CSES sidebar is back', () => page.locator('.nav.sidebar').isVisible());
    await page.getByRole('button', { name: 'Open CSESmith' }).click();
    await page.getByLabel('Your code').waitFor();
  }],
];

await runScenarios('coding', scenarios, true);
