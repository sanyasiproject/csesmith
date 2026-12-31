import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright-core';
import { FakeCses } from './FakeCses';
import { findChromium } from './findChromium';

export interface Lab {
  context: BrowserContext;
  site: FakeCses;
  extensionId: string;
  open: (path: string) => Promise<Page>;
  openSettings: () => Promise<Page>;
  shot: (page: Page, name: string) => Promise<void>;
}

const EXTENSION = resolve('.output/chrome-mv3');
const SHOTS = resolve('tests/browser/.out');

// CSES's public style files make the test pages look right. They are fetched once and never committed.
async function loadStyles(): Promise<Map<string, string>> {
  await mkdir(SHOTS, { recursive: true });
  const names = ['cses.css', 'cses-dark.css'];
  const load = async (name: string): Promise<[string, string]> => {
    const saved = join(SHOTS, name);
    const text = await readFile(saved, 'utf8').catch(async () => (await fetch(`https://cses.fi/${name}`)).text());
    await writeFile(saved, text);
    return [`/${name}`, text];
  };
  return new Map(await Promise.all(names.map(load)));
}

export async function withLab(body: (lab: Lab) => Promise<void>, width = 1440): Promise<void> {
  const profile = await mkdtemp(join(tmpdir(), 'csesmith-'));
  const context = await chromium.launchPersistentContext(profile, {
    executablePath: await findChromium(),
    headless: false,
    viewport: { width, height: 900 },
    // The real sites cannot be reached: every answer must come from FakeCses.
    args: ['--headless=new', '--host-resolver-rules=MAP * ~NOTFOUND', `--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
  });
  try {
    const site = new FakeCses();
    site.styles = await loadStyles();
    await site.install(context);
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker', { timeout: 15_000 }));
    const extensionId = new URL(worker.url()).host;
    const open = async (path: string) => {
      const page = await context.newPage();
      page.on('pageerror', (error) => console.log('   page error:', error.message));
      await page.goto(path.startsWith('chrome-extension') ? path : `https://cses.fi${path}`);
      return page;
    };
    await body({
      context,
      site,
      extensionId,
      open,
      openSettings: () => open(`chrome-extension://${extensionId}/options.html`),
      shot: async (page, name) => void (await page.screenshot({ path: join(SHOTS, `${name}.png`) })),
    });
  } finally {
    await context.close();
    await rm(profile, { recursive: true, force: true });
  }
}
