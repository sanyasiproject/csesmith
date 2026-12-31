import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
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
  shot: (page: Page, name: string, isWholePage?: boolean) => Promise<void>;
}

const EXTENSION = resolve('.output/chrome-mv3');
const SHOTS = resolve('tests/browser/.out');

// Public files of CSES make the test pages look right. They are fetched once and never committed.
async function loadOnce(name: string, address = name): Promise<Buffer> {
  await mkdir(SHOTS, { recursive: true });
  const saved = join(SHOTS, name);
  const found = await readFile(saved).catch(() => null);
  if (found?.length) return found;
  const content = Buffer.from(await (await fetch(`https://cses.fi/${address}`)).arrayBuffer());
  // Written under another name first, because two test groups may do this at the same time.
  await writeFile(`${saved}.${process.pid}`, content);
  await rename(`${saved}.${process.pid}`, saved);
  return content;
}

const loadAssets = async (): Promise<Map<string, Buffer>> =>
  new Map(await Promise.all(['cses.css', 'cses-dark.css', 'logo.png'].map(async (name): Promise<[string, Buffer]> => [`/${name}`, await loadOnce(name)])));

// The public list of all problems, for pictures.
export const loadRealList = async (): Promise<string> => (await loadOnce('problemset.html', 'problemset/')).toString('utf8');

// One public problem page, and the fonts and scripts it uses.
export const loadRealTask = async (id: string): Promise<string> => (await loadOnce(`task-${id}.html`, `problemset/task/${id}`)).toString('utf8');
export const loadFile = (path: string): Promise<Buffer> => loadOnce(path.slice(1).replaceAll('/', '_'), path.slice(1));

export async function withLab(body: (lab: Lab) => Promise<void>, width = 1440): Promise<void> {
  const profile = await mkdtemp(join(tmpdir(), 'csesmith-'));
  const context = await chromium.launchPersistentContext(profile, {
    executablePath: await findChromium(),
    headless: false,
    viewport: { width, height: 900 },
    // Not Finland and not a round number of hours away from it, so mixed-up time zones are noticed.
    timezoneId: 'Asia/Kolkata',
    // The real sites cannot be reached: every answer must come from FakeCses.
    args: ['--headless=new', '--host-resolver-rules=MAP * ~NOTFOUND', `--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
  });
  try {
    context.setDefaultTimeout(8000);
    const site = new FakeCses();
    site.assets = await loadAssets();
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
      shot: async (page, name, fullPage = false) => void (await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage })),
    });
  } finally {
    await context.close();
    await rm(profile, { recursive: true, force: true });
  }
}
