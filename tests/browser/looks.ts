import type { Page } from 'playwright-core';
import { withLab } from './harness';

// Takes pictures of every screen and measures how far each icon is from the middle of its text.
const CODE = '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    int a, b;\n    cin >> a >> b;\n    cout << a + b << "\\n";\n}\n';
const failedTest = { verdict: 'WRONG ANSWER', input: '2000000000 2000000000', expected: '4000000000', actual: '-294967296' };
const passed = { verdict: 'ACCEPTED', input: '1 1', expected: '2', actual: '2' };

async function measure(page: Page, name: string): Promise<void> {
  const problems = await page.evaluate(() => {
    const found: string[] = [];
    const roots: (Document | ShadowRoot)[] = [document, ...Array.from(document.querySelectorAll('*')).flatMap((el) => el.shadowRoot ?? [])];
    for (const root of roots) {
      for (const button of Array.from(root.querySelectorAll('.smith button'))) {
        const icon = button.querySelector('svg')?.getBoundingClientRect();
        if (!icon) continue;
        const range = document.createRange();
        const words = Array.from(button.childNodes).filter((node) => node.nodeName !== 'svg' && node.textContent?.trim());
        const box = words[0] ? (range.selectNodeContents(words[0]), range.getBoundingClientRect()) : button.getBoundingClientRect();
        const off = Math.abs(icon.top + icon.height / 2 - (box.top + box.height / 2));
        if (off > 1) found.push(`${button.textContent || button.getAttribute('aria-label')}: ${off.toFixed(1)} px`);
      }
      for (const el of Array.from(root.querySelectorAll('.smith *'))) {
        const box = el.getBoundingClientRect();
        if (box.width && box.right > innerWidth + 1 && !el.closest('.editor, .compare, pre')) found.push(`too wide: ${el.tagName}.${el.className} by ${Math.round(box.right - innerWidth)} px`);
      }
    }
    return [...new Set(found)].slice(0, 6);
  });
  console.log(name, problems.length ? problems : 'aligned, nothing too wide');
}

async function tour(width: number, isDark: boolean): Promise<void> {
  const tag = `${isDark ? 'dark' : 'light'}-${width}`;
  await withLab(async ({ site, open, openSettings, shot }) => {
    site.isDark = isDark;
    site.extraScores = { '1068': 'full', '1083': 'zero', '1633': 'full' };
    site.submissions = [
      { id: '201', taskId: '1068', verdict: 'WRONG ANSWER', code: CODE, tests: [passed, failedTest] },
      { id: '202', taskId: '1068', verdict: 'ACCEPTED', code: CODE.replace('int a', 'long long a'), tests: [passed] },
    ];
    const settings = await openSettings();
    await settings.emulateMedia({ colorScheme: isDark ? 'dark' : 'light' });
    await settings.reload();
    await settings.getByLabel('Repository').waitFor();
    await settings.evaluate(() => (globalThis as any).chrome.storage.local.set({ 'timer:1068': { seconds: 754, isRunning: false }, 'star:1083': true, 'failure:201': { taskId: '1068', verdict: 'wrong-answer', firstGuess: 'overflow', judgement: 'match', openedAt: 1 } }));
    const seen: [string, Page][] = [['settings', settings]];
    const list = await open('/problemset/');
    await list.locator('.problems').waitFor();
    seen.push(['list', list]);
    const guess = await open('/problemset/result/201/');
    await guess.getByRole('button', { name: 'Show the input' }).click();
    await guess.getByRole('button', { name: 'Show the correct output' }).click();
    await guess.getByRole('button', { name: 'I have an idea' }).click();
    await guess.getByLabel('Number overflow').check();
    await guess.getByRole('button', { name: 'Check my guess' }).click();
    await guess.locator('.notice').waitFor();
    seen.push(['guess', guess]);
    const accepted = await open('/problemset/result/202/');
    await accepted.getByRole('button', { name: 'What fixed it?' }).click();
    await accepted.locator('.compare').waitFor();
    seen.push(['accepted', accepted]);
    const task = await open('/problemset/task/1068/');
    await task.getByLabel('Your code').waitFor();
    await task.getByRole('button', { name: 'Add my own test' }).click();
    seen.push(['task', task]);
    for (const [name, page] of seen) {
      await page.bringToFront();
      await page.waitForTimeout(150);
      await shot(page, `look-${name}-${tag}`);
      await measure(page, `${name} ${tag}`);
    }
  }, width);
}

await Promise.all([tour(1440, true), tour(390, false)]);
await tour(1440, false);
