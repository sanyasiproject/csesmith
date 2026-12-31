import type { Page } from 'playwright-core';
import { FULL_STUDY, NO_ANALYSIS } from '../fixtures/study';
import { makeYear, type PastSubmission } from '../fixtures/year';
import { openEditor } from './editing';
import { loadFile, loadRealList, loadRealTask, withLab, type Lab } from './harness';
import { indiaTime } from './scenarios';

// Takes pictures of every screen and measures how far icons and texts of one line are from each other.
const CODE = '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    int a, b;\n    cin >> a >> b;\n    cout << a + b << "\\n";\n}\n';
const failedTest = { verdict: 'WRONG ANSWER', input: '2000000000 2000000000', expected: '4000000000', actual: '-294967296' };
const passed = { verdict: 'ACCEPTED', input: '1 1', expected: '2', actual: '2' };

async function measure(page: Page, name: string): Promise<void> {
  const problems = await page.evaluate(() => {
    const found: string[] = [];
    const roots: (Document | ShadowRoot)[] = [document, ...Array.from(document.querySelectorAll('*')).flatMap((el) => el.shadowRoot ?? [])];
    for (const root of roots) {
      for (const button of Array.from(root.querySelectorAll('.smith :is(button, a.button, summary, .shortcut, .badge, .streak, .pill, .time)'))) {
        const icon = button.querySelector('svg')?.getBoundingClientRect();
        if (!icon) continue;
        const range = document.createRange();
        const words = Array.from(button.childNodes).filter((node) => node.nodeName !== 'svg' && node.textContent?.trim());
        const box = words[0] ? (range.selectNodeContents(words[0]), range.getBoundingClientRect()) : button.getBoundingClientRect();
        const off = Math.abs(icon.top + icon.height / 2 - (box.top + box.height / 2));
        if (off > 1) found.push(`${button.textContent || button.getAttribute('aria-label')}: ${off.toFixed(1)} px`);
      }
      for (const row of Array.from(root.querySelectorAll('.tasks tbody tr:not(.group)')).slice(0, 40)) {
        const middles = Array.from(row.querySelectorAll('svg, .name a, .time, td.muted')).flatMap((el) => {
          const range = document.createRange();
          const words = el.nodeName === 'svg' ? null : Array.from(el.childNodes).find((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
          if (words) range.selectNodeContents(words);
          const box = (words ? range : el).getBoundingClientRect();
          return box.height ? [box.top + box.height / 2] : [];
        });
        const off = Math.max(...middles) - Math.min(...middles);
        if (off > 0.5) found.push(`row ${row.textContent}: ${off.toFixed(1)} px`);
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

function storedYear(year: PastSubmission[]): Record<string, unknown> {
  const stored: Record<string, { submissions: object[]; isComplete: boolean }> = {};
  year.forEach(({ id, taskId, at, isAccepted }) => (stored[`history:1/${taskId}`] ??= { submissions: [], isComplete: true }).submissions.push({ id, submittedAt: at, isAccepted }));
  return stored;
}

// The page of the PDF: one problem, one without an analysis, stopped, and still loading.
async function openPdfScreens({ context, site, extensionId }: Lab, isDark: boolean): Promise<[string, Page][]> {
  await context.addInitScript('window.print = () => undefined');
  const open = async (scope = '') => {
    const page = await context.newPage();
    await page.emulateMedia({ colorScheme: isDark ? 'dark' : 'light' });
    await page.goto(`chrome-extension://${extensionId}/pdf.html${scope && `#${scope}`}`);
    return page;
  };
  const save = (page: Page) => page.locator('button:enabled', { hasText: 'Save as PDF' }).waitFor();
  site.studies.set('1068', FULL_STUDY).set('1635', NO_ANALYSIS);
  site.brokenTasks.add('1083').add('1069');
  const single = await open('task=1068');
  const own = await open('task=1635');
  await Promise.all([save(single), save(own)]);
  const topic = await open('topic=Interactive+Problems');
  await save(topic);
  const stopped = await open();
  await stopped.getByText(/^[3-9] of/).waitFor();
  await stopped.getByRole('button', { name: 'Stop' }).click();
  await save(stopped);
  site.studyDelayMs = 60_000;
  const loading = await open();
  await loading.getByRole('button', { name: 'Stop' }).waitFor();
  return [['pdf-single', single], ['pdf-own', own], ['pdf-topic', topic], ['pdf-stopped', stopped], ['pdf-loading', loading]];
}

async function tour(width: number, isDark: boolean): Promise<void> {
  const tag = `${isDark ? 'dark' : 'light'}-${width}`;
  await withLab(async (lab) => {
    const { site, open, openSettings, shot, context, extensionId } = lab;
    site.isDark = isDark;
    site.loadFile = loadFile;
    site.realList = await loadRealList();
    site.realTasks.set('1635', await loadRealTask('1635'));
    const taskIds = [...site.realList.matchAll(/problemset\/task\/(\d+)/g)].map((found) => found[1]!).filter((id) => id !== '1068');
    const year = makeYear(taskIds, indiaTime(0, '00:00'), 420);
    year.forEach(({ taskId, isAccepted }) => (site.extraScores[taskId] = isAccepted ? 'full' : 'zero'));
    site.submissions = [
      { id: '201', taskId: '1068', verdict: 'WRONG ANSWER', code: CODE, tests: [passed, failedTest] },
      { id: '202', taskId: '1068', verdict: 'ACCEPTED', code: CODE.replace('int a', 'long long a'), tests: [passed] },
      { id: '203', taskId: '1635', verdict: 'TIME LIMIT EXCEEDED', code: CODE, tests: [], time: '2026-12-29 18:20:40' },
      { id: '204', taskId: '1635', verdict: 'ACCEPTED', code: CODE, tests: [], time: '2026-12-29 18:41:05' },
    ];
    const settings = await openSettings();
    await settings.emulateMedia({ colorScheme: isDark ? 'dark' : 'light' });
    await settings.reload();
    await settings.getByLabel('Repository').waitFor();
    await settings.evaluate(() => (globalThis as any).chrome.storage.local.set({ 'timer:1068': { seconds: 754, isRunning: false }, 'timer:1070': { seconds: 3754, isRunning: false }, 'star:1083': true, 'failure:201': { taskId: '1068', verdict: 'wrong-answer', firstGuess: 'overflow', judgement: 'match', openedAt: 1 } }));
    const seen: [string, Page][] = [['settings', settings]];
    const before = await open('/problemset/#analysis');
    await before.getByRole('button', { name: 'Load my submissions' }).waitFor();
    seen.push(['before-loading', before]);
    await settings.evaluate((stored) => (globalThis as any).chrome.storage.local.set(stored), storedYear(year));
    const list = await open('/problemset/');
    await list.locator('.tasks').waitFor();
    seen.push(['list', list]);
    const analysis = await open('/problemset/#analysis');
    await analysis.locator('.year').waitFor();
    seen.push(['analysis', analysis]);
    const scrolled = await open('/problemset/#problems?status=left');
    await scrolled.locator('.tasks').waitFor();
    await scrolled.evaluate(() => scrollTo(0, 900));
    seen.push(['scrolled', scrolled]);
    const tip = await open('/problemset/#analysis');
    await tip.locator('.year').waitFor();
    await tip.locator('.days .level-3').last().scrollIntoViewIfNeeded();
    await tip.locator('.days .level-3').last().hover();
    seen.push(['tip', tip]);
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
    const question = await open('/problemset/task/1635');
    await question.getByRole('button', { name: 'Write code' }).waitFor();
    seen.push(['question', question]);
    const beside = await openEditor(await open('/problemset/task/1635'));
    seen.push(['beside', beside]);
    if (width > 928) {
      const wide = await openEditor(await open('/problemset/task/1635'));
      await wide.getByRole('separator', { name: 'Resize the editor' }).focus();
      for (let press = 0; press < 6; press++) await wide.keyboard.press('ArrowLeft');
      seen.push(['wide-editor', wide]);
    }
    const task = await openEditor(await open('/problemset/task/1068/'));
    await task.getByRole('button', { name: 'Add my own test' }).click();
    seen.push(['task', task]);
    await settings.evaluate(() => {
      const names = ['Union find', 'Segment tree with lazy updates', 'Fast input', 'Sieve', 'Dijkstra', 'Binary search on the answer', 'Modular power', 'Trie', 'Topological sort'];
      const words = ['dsu', 'segtree', 'fast', 'sieve', 'dij', 'bs', 'modpow', 'a_very_long_shortcut', 'topo'];
      return (globalThis as any).chrome.storage.local.set(Object.fromEntries(names.map((name, index) => [`template:t${index}`, { name, shortcut: words[index], language: 'cpp', code: 'struct DSU {\n    int n;\n};' }])));
    });
    const templates = await openEditor(await open('/problemset/task/1068/'));
    await templates.getByRole('tab', { name: 'Templates' }).click();
    await templates.getByRole('button', { name: 'Insert Sieve' }).waitFor();
    seen.push(['templates', templates]);
    const form = await openEditor(await open('/problemset/task/1068/'));
    await form.getByRole('tab', { name: 'Templates' }).click();
    await form.getByRole('button', { name: 'Edit Sieve' }).click();
    await form.getByLabel('Name', { exact: true }).fill('');
    await form.getByRole('button', { name: 'Save template' }).click();
    await form.getByRole('button', { name: 'Save template' }).scrollIntoViewIfNeeded();
    seen.push(['template-form', form]);
    const mine = await openSettings();
    await mine.emulateMedia({ colorScheme: isDark ? 'dark' : 'light' });
    await mine.reload();
    await mine.getByRole('button', { name: 'Edit Sieve' }).waitFor();
    await mine.getByRole('heading', { name: 'My templates' }).evaluate((heading) => heading.scrollIntoView());
    seen.push(['my-templates', mine]);
    const python = await openEditor(await open('/problemset/task/1069/'));
    await python.getByLabel('Language', { exact: true }).selectOption('CPython3');
    await python.getByRole('tab', { name: 'Stress test' }).click();
    seen.push(['python', python]);
    seen.push(...(await openPdfScreens(lab, isDark)));
    const message = await openEditor(await open('/problemset/task/1068/'));
    site.isLoggedIn = false;
    await message.getByRole('button', { name: 'Submit to CSES' }).click();
    await message.getByText('Nothing was submitted').first().waitFor();
    seen.push(['message', message]);
    // The real list always comes with a login.
    site.realList = '';
    const loggedOut = await context.newPage();
    await loggedOut.emulateMedia({ colorScheme: isDark ? 'dark' : 'light' });
    await loggedOut.goto(`chrome-extension://${extensionId}/pdf.html`);
    await loggedOut.getByText('Log in to CSES first').waitFor();
    seen.push(['pdf-logged-out', loggedOut]);
    for (const [name, page] of seen) {
      await page.bringToFront();
      await page.waitForTimeout(150);
      await shot(page, `look-${name}-${tag}`, name === 'analysis');
      await measure(page, `${name} ${tag}`);
    }
  }, width);
}

await Promise.all([tour(1440, true), tour(390, false)]);
await Promise.all([tour(1440, false), tour(720, true)]);
