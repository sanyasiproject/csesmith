import { readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

// Uses the browser that Playwright already installed. CHROMIUM_PATH can name another one.
export async function findChromium(): Promise<string> {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const cache = join(homedir(), 'Library/Caches/ms-playwright');
  const folder = (await readdir(cache)).filter((name) => /^chromium-\d+$/.test(name)).sort().at(-1);
  if (!folder) throw new Error('No Chromium found. Set CHROMIUM_PATH.');
  const base = join(cache, folder);
  const [build = ''] = (await readdir(base)).filter((name) => name.startsWith('chrome-'));
  const [app = ''] = (await readdir(join(base, build))).filter((name) => name.endsWith('.app'));
  return join(base, build, app, 'Contents/MacOS', app.replace('.app', ''));
}
