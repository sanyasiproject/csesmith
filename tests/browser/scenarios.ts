import type { Page } from 'playwright-core';
import { withLab, type Lab } from './harness';

export type Scenario = [name: string, body: (lab: Lab) => Promise<void>];

const WAIT_MS = 8000;

export async function runScenarios(group: string, scenarios: Scenario[], isShared = false): Promise<void> {
  const only = process.argv[2];
  const chosen = scenarios.filter(([name]) => !only || name.includes(only));
  let failed = 0;
  const attempt = async ([name, body]: Scenario, lab: Lab) => {
    const started = Date.now();
    try {
      await body(lab);
      console.log(`ok    ${group}: ${name} (${Date.now() - started} ms)`);
    } catch (error) {
      failed++;
      const page = lab.context.pages().at(-1);
      if (page) await lab.shot(page, `failed-${group}-${name.replace(/\W+/g, '-')}`).catch(() => undefined);
      console.log(`FAIL  ${group}: ${name}\n      ${String(error instanceof Error ? error.message : error).split('\n').slice(0, 6).join('\n      ')}`);
    }
  };
  if (isShared) await withLab(async (lab) => { for (const scenario of chosen) await attempt(scenario, lab); });
  else for (const scenario of chosen) await withLab((lab) => attempt(scenario, lab));
  console.log(`${group}: ${chosen.length - failed} of ${chosen.length} passed`);
  if (failed) process.exitCode = 1;
}

export const see = (page: Page, text: string | RegExp) => page.getByText(text).filter({ visible: true }).first().waitFor({ timeout: WAIT_MS });

export async function until(what: string, isTrue: () => Promise<boolean> | boolean, timeoutMs = WAIT_MS): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (!(await isTrue())) {
    if (Date.now() > end) throw new Error(`Not true in time: ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

// The buttons above the list, and the topics beside it.
export const choice = (page: Page, name: string) => page.locator('.choices').getByRole('button', { name: new RegExp(`^${name} \\d`) });
export const topicLink = (page: Page, name: string) => page.getByRole('navigation', { name: 'Topics' }).getByRole('button', { name: new RegExp(`^${name}`) });

export const readStorage = (settingsPage: Page): Promise<Record<string, any>> =>
  settingsPage.evaluate(() => (globalThis as any).chrome.storage.local.get(null));

export async function connectGitHub(lab: Lab, repo = 'tester/cses'): Promise<Page> {
  const page = await lab.openSettings();
  await page.getByLabel('Repository').fill(repo);
  await page.getByLabel('Token').fill('fake-token-for-tests');
  await page.getByRole('button', { name: 'Save and check' }).click();
  return page;
}

const INDIA = '+05:30';

// A moment some days ago, on the clock of the test browser.
export function indiaTime(daysAgo: number, clock: string): number {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(Date.now());
  return Date.parse(`${today}T${clock}:00${INDIA}`) - daysAgo * 86_400_000;
}

// The same moment as CSES prints it.
export const finnishTime = (at: number): string => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Helsinki', dateStyle: 'short', timeStyle: 'medium' }).format(at);
