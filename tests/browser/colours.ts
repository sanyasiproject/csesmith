import assert from 'node:assert/strict';
import { COLOR_LABELS } from '../../src/storage/constants';
import { write } from './editing';
import { runScenarios } from './scenarios';

const CODE = '// count the pairs\n#include <bits/stdc++.h>\nusing namespace std;\n\nint count(vector<int>& a) {\n    string s = "text";\n    for (int i = 0; i < 100; i++) a.push_back(i);\n    return a.size();\n}\n';
const PYTHON = '# count the pairs\nimport sys\n\ndef count(a):\n    s = "text"\n    return len([x for x in a if x > 100 and True])\n';
// The editor library's own colours start at 3.8.
const MIN_CONTRAST = 3.5;

function brightness(color: string): number {
  const [red = 0, green = 0, blue = 0] = (color.match(/[\d.]+/g) ?? []).map((value) => {
    const part = Number(value) / 255;
    return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

const contrast = (one: string, two: string): number => {
  const [dark = 0, light = 0] = [brightness(one), brightness(two)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
};

await runScenarios('colours', [
  ['every word is readable in every colour set', async ({ openSettings }) => {
    const page = await openSettings();
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.reload();
      for (const [language, code] of [['cpp', CODE], ['python', PYTHON]] as const) {
        await page.getByLabel('Template language').selectOption(language);
        await write(page, code, 'Template');
        await page.locator('h2').first().click();
        for (const name of Object.keys(COLOR_LABELS)) {
          await page.getByLabel('Colours').selectOption(name);
          await page.waitForTimeout(80);
          const back = await page.locator('.cm-editor').evaluate((el) => getComputedStyle(el).backgroundColor);
          const words = await page.locator('.cm-content, .cm-line span').evaluateAll((all) => all.map((el) => [el.textContent ?? '', getComputedStyle(el).color] as const));
          const low = words.map(([text, color]) => [text.slice(0, 20), contrast(color, back)] as const).filter(([, value]) => value < MIN_CONTRAST);
          if (scheme === 'dark' && language === 'cpp') await page.locator('.editor').screenshot({ path: `tests/browser/.out/colours-${name}.png` });
          assert.ok(!/, 0\)$/.test(back), `${name}: the background must be set`);
          assert.deepEqual(low, [], `${name}, ${scheme} page, ${language}`);
        }
      }
    }
  }],
]);
