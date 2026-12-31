import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { findChromium } from '../tests/browser/findChromium';

// Draws assets/icon.svg in the sizes that browsers ask for.
const svg = await readFile('assets/icon.svg', 'utf8');
const browser = await chromium.launch({ executablePath: await findChromium(), args: ['--headless=new'] });
const page = await browser.newPage();
for (const size of [16, 32, 48, 96, 128]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({ path: `public/icon/${size}.png`, omitBackground: true });
}
await browser.close();
