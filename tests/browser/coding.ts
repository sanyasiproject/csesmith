import assert from 'node:assert/strict';
import { COMPILE_MS, openEditor, pickLanguage, program, PYTHON, runAll, SUM, write } from './editing';
import { readStorage, runScenarios, see, until, type Scenario } from './scenarios';

const scenarios: Scenario[] = [
  ['run: passes, then shows the first difference', async ({ open, shot }) => {
    const page = await openEditor(await open('/problemset/task/1/'));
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
    const page = await openEditor(await open('/problemset/task/2/'));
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
    const page = await openEditor(await open('/problemset/task/3/'));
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
    const page = await openEditor(await open('/problemset/task/4/'));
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
  ['stress test: C++ code against a slow Python solution', async ({ open }) => {
    const page = await openEditor(await open('/problemset/task/26/'));
    await write(page, program('int main(){ int a,b; cin>>a>>b; cout<<(a==b?0:a+b); }'));
    await page.getByRole('tab', { name: 'Stress test' }).click();
    await page.getByLabel('Slow solution: language').selectOption('python');
    await write(page, PYTHON, 'Slow solution');
    await page.getByLabel('Random test generator: language').selectOption('python');
    assert.match(await page.getByLabel('Random test generator', { exact: true }).innerText(), /random\.seed/);
    await write(page, 'import random\nrandom.seed(int(input()))\nprint(random.randint(1, 5), random.randint(1, 5))', 'Random test generator');
    await page.getByRole('button', { name: 'Start stress test' }).click();
    await page.getByText(/^Different on test \d+/).waitFor({ timeout: COMPILE_MS });
  }],
  ['compare: pasted code beside the editor', async ({ open, shot }) => {
    const page = await openEditor(await open('/problemset/task/5/'));
    await write(page, SUM);
    await page.getByRole('tab', { name: 'Compare' }).click();
    await page.getByLabel('Left side: paste code').fill(SUM.replace('a+b', 'a-b'));
    await see(page, '1 line is different.');
    await shot(page, 'compare');
  }],
  ['submit: fills the CSES form and opens the result', async ({ site, open, openSettings }) => {
    const page = await openEditor(await open('/problemset/task/6/'));
    await pickLanguage(page, 'C++17');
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
  ['submit: a shortcut right after a paste sends the pasted code', async ({ site, open }) => {
    const page = await openEditor(await open('/problemset/task/9/'));
    await write(page, '// old');
    await page.waitForTimeout(300);
    // Both events arrive in one go, as on a computer that is busy.
    await page.locator('.cm-content').evaluate((el, code) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', code);
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
      const isMac = navigator.platform.startsWith('Mac');
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, metaKey: isMac, ctrlKey: !isMac, shiftKey: true, bubbles: true, cancelable: true }));
    }, SUM);
    await page.waitForURL(/\/problemset\/result\/\d+/, { timeout: 10_000 });
    assert.equal(site.received?.code, `// old${SUM}`);
    const again = await openEditor(await open('/problemset/task/9/'));
    assert.match(await again.locator('.cm-content').innerText(), /long long a,b/, 'the pasted code is saved too');
  }],
  ['submit: refuses when logged out', async ({ site, open }) => {
    site.isLoggedIn = false;
    const page = await openEditor(await open('/problemset/task/7/'));
    await write(page, SUM);
    await page.getByRole('button', { name: 'Submit to CSES' }).click();
    await see(page, 'Log in to CSES first');
    site.isLoggedIn = true;
  }],
  ['submit: when the login ended meanwhile, it says so and leads back to the code', async ({ site, open }) => {
    const page = await openEditor(await open('/problemset/task/7/'));
    await write(page, SUM);
    site.isLoggedIn = false;
    site.isDark = true;
    await page.getByRole('button', { name: 'Submit to CSES' }).click();
    await see(page, /^Nothing was submitted\./);
    assert.equal(await page.locator('.smith.card').getAttribute('data-theme'), 'dark');
    await page.getByRole('link', { name: 'Back to my code' }).click();
    await page.waitForURL(/\/problemset\/task\/7\/$/);
    assert.match(await page.locator('.cm-content').innerText(), /long long a,b/);
    site.isLoggedIn = true;
    site.isDark = false;
  }],
];

await runScenarios('coding', scenarios, true);
