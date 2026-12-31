import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { openEditor, pickLanguage, write } from './editing';
import { readStorage, runScenarios, see, until, type Scenario } from './scenarios';

const code = async (page: Page) => (await page.getByLabel('Your code').locator('.cm-line').allInnerTexts()).map((line) => line.replace(/\n$/, '')).join('\n');

async function add(page: Page, name: string, shortcut: string, text: string): Promise<void> {
  await page.getByRole('button', { name: 'Add template' }).click();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Shortcut', { exact: true }).fill(shortcut);
  await write(page, text, 'Template code');
  await page.getByRole('button', { name: 'Save template' }).click();
}

const typeInCode = async (page: Page, text: string) => {
  await write(page, '');
  await page.keyboard.insertText(text);
  await page.keyboard.press('Tab');
};

const scenarios: Scenario[] = [
  ['templates: add with +, insert by shortcut and by button, edit, delete', async ({ open, openSettings }) => {
    const page = await openEditor(await open('/problemset/task/41/'));
    await page.getByRole('tab', { name: 'Templates' }).click();
    await add(page, 'Union find', 'dsu', 'struct DSU {\n    int n;\n};\n');
    await see(page, '1 of 100 C++ templates');
    await typeInCode(page, 'dsu');
    assert.equal(await code(page), 'struct DSU {\n    int n;\n};');
    await page.keyboard.insertText('!');
    assert.match(await code(page), /};!$/, 'the cursor stands after the code');
    await page.keyboard.press('ControlOrMeta+z');
    await page.keyboard.press('ControlOrMeta+z');
    assert.equal(await code(page), 'dsu', 'Undo brings the word back');
    await typeInCode(page, '    dsu');
    assert.equal(await code(page), '    struct DSU {\n        int n;\n    };', 'the code keeps the indentation');
    await typeInCode(page, 'mydsu');
    assert.match(await code(page), /^\s*mydsu\s*$/, 'part of a longer word stays');
    await write(page, 'A');
    await page.getByRole('button', { name: 'Insert Union find' }).click();
    assert.equal(await code(page), 'Astruct DSU {\n    int n;\n};');
    await page.getByRole('button', { name: 'Edit Union find' }).click();
    await page.getByLabel('Shortcut', { exact: true }).fill('uf');
    await page.getByRole('button', { name: 'Save template' }).click();
    await page.locator('.templates kbd', { hasText: 'uf' }).waitFor();
    await typeInCode(page, 'dsu');
    assert.match(await code(page), /^\s*dsu\s*$/, 'the old shortcut is gone');
    await typeInCode(page, 'uf');
    assert.match(await code(page), /^struct DSU/);
    const settings = await openSettings();
    await settings.getByRole('button', { name: 'Edit Union find' }).waitFor();
    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByRole('button', { name: 'Delete Union find' }).click();
    await until('it is gone everywhere', async () => (await settings.locator('.templates li').count()) === 0 && !Object.keys(await readStorage(settings)).some((key) => key.startsWith('template:')));
  }],
  ['templates: languages stay apart, a half-written one is kept', async ({ open }) => {
    const page = await openEditor(await open('/problemset/task/42/'));
    await page.getByRole('tab', { name: 'Templates' }).click();
    await add(page, 'Sort C++', 'srt', 'sort(all(v));');
    await see(page, '1 of 100 C++ templates');
    await pickLanguage(page, 'PyPy3');
    await see(page, '0 of 100 Python templates');
    await typeInCode(page, 'srt');
    assert.match(await code(page), /^\s*srt\s*$/, 'a C++ template does not enter Python');
    await add(page, 'Sort Python', 'srt', 'v.sort()');
    await see(page, '1 of 100 Python templates');
    await typeInCode(page, 'srt');
    assert.equal(await code(page), 'v.sort()');
    await page.getByRole('button', { name: 'Add template' }).click();
    await page.getByLabel('Name', { exact: true }).fill('Half');
    await page.getByRole('tab', { name: 'Tests' }).click();
    await pickLanguage(page, 'C++20');
    await page.getByRole('tab', { name: 'Templates' }).click();
    await see(page, 'New Python template');
    assert.equal(await page.getByLabel('Name', { exact: true }).inputValue(), 'Half');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByLabel('Language', { exact: true }).selectOption('PyPy3');
    await see(page, '1 of 100 Python templates');
  }],
  ['templates: settings page, wrong input, search, the limit of 100', async ({ open, openSettings }) => {
    const settings = await openSettings();
    await settings.evaluate(async () => {
      const area = (globalThis as any).chrome.storage.local;
      await area.remove(Object.keys(await area.get(null)).filter((key) => key.startsWith('template:')));
    });
    await see(settings, '0 of 100 C++ templates');
    await settings.getByRole('button', { name: 'Add template' }).click();
    await settings.getByRole('button', { name: 'Save template' }).click();
    await see(settings, 'Give the template a name.');
    await settings.getByLabel('Name', { exact: true }).fill('Graph');
    await settings.getByLabel('Shortcut', { exact: true }).fill('my graph');
    await settings.getByRole('button', { name: 'Save template' }).click();
    await see(settings, 'A shortcut is one word');
    await settings.getByRole('button', { name: 'Cancel' }).click();
    await add(settings, 'Graph', 'graph', 'vector<vector<int>> g;');
    await see(settings, '1 of 100 C++ templates');
    const page = await openEditor(await open('/problemset/task/43/'));
    await typeInCode(page, 'graph');
    assert.equal(await code(page), 'vector<vector<int>> g;');
    await settings.bringToFront();
    await add(settings, 'Other', 'graph', 'x');
    await see(settings, '“Graph” already uses the shortcut graph.');
    await settings.getByRole('button', { name: 'Cancel' }).click();
    await settings.evaluate(async () => {
      const many = Array.from({ length: 99 }, (_, index) => [`template:t${index}`, { name: `Piece ${index}`, shortcut: `p${index}`, language: 'cpp', code: `// ${index}` }]);
      await (globalThis as any).chrome.storage.local.set(Object.fromEntries(many));
    });
    await see(settings, '100 of 100 C++ templates');
    assert.equal(await settings.getByRole('button', { name: 'Add template' }).isDisabled(), true);
    await settings.getByLabel('Search templates').fill('p57');
    assert.deepEqual(await settings.locator('.templates kbd').allInnerTexts(), ['p57']);
    await settings.getByRole('button', { name: 'Edit Piece 57' }).click();
    await settings.getByLabel('Name', { exact: true }).fill('Changed');
    await settings.getByRole('button', { name: 'Save template' }).click();
    await see(settings, 'Changed');
    await settings.getByLabel('Search templates').fill('nothing here');
    await see(settings, 'No template matches “nothing here”.');
    await page.bringToFront();
    await typeInCode(page, 'p98');
    assert.equal(await code(page), '// 98', 'the hundredth works too');
  }],
];

await runScenarios('templates', scenarios);
