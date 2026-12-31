import type { Page } from 'playwright-core';
import { until } from './scenarios';

export const program = (body: string) => `#include <bits/stdc++.h>\nusing namespace std;\n${body}`;
export const SUM = program('int main(){ long long a,b; cin>>a>>b; cout<<a+b<<"\\n"; }');
export const COMPILE_MS = 45_000;
export const PYTHON = 'a, b = map(int, input().split())\nprint(a + b)\n';
export const pickLanguage = (page: Page, version: string) => page.getByLabel('Language', { exact: true }).selectOption(version);

// A question opens alone, so the editor has to be asked for.
export async function openEditor(page: Page): Promise<Page> {
  await page.getByRole('button', { name: /^(Write|Continue my) code$/ }).click();
  await page.getByLabel('Your code').waitFor();
  return page;
}

export async function write(page: Page, code: string, label = 'Your code'): Promise<void> {
  await page.getByLabel(label, { exact: true }).click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText(code);
}

export async function runAll(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Run all tests' }).click();
  await page.getByText(/^(Passed|Wrong output|Crashed|Too slow|Finished)$/).or(page.getByText(/does not compile|syntax error/)).first().waitFor({ timeout: COMPILE_MS });
  await until('the run is over', () => page.getByRole('button', { name: 'Run all tests' }).isEnabled(), 20_000);
  return page.locator('.tab-body').innerText();
}
