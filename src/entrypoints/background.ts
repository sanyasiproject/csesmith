import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import { checkRepository, pushSolution } from '../github/client';
import { readToken } from '../github/tokenStore';
import type { BackgroundReply, BackgroundRequest } from '../github/types';
import { writeScope } from '../pdf/scope';
import { readSettings } from '../storage/store';
import { upgradeStorage } from '../storage/upgrade';

async function answer(request: BackgroundRequest, tabIndex: number | undefined): Promise<string> {
  if (request.type === 'open-settings') {
    await browser.runtime.openOptionsPage();
    return '';
  }
  if (request.type === 'open-pdf') {
    const url = `${browser.runtime.getURL('/pdf.html')}${writeScope(request.scope)}`;
    await browser.tabs.create({ url, ...(tabIndex !== undefined && { index: tabIndex + 1 }) });
    return url;
  }
  const [token, settings] = await Promise.all([readToken(), readSettings()]);
  if (!token || !settings.repo) throw new Error('Connect your GitHub repository in the CSESmith settings first.');
  return request.type === 'check' ? checkRepository(token, settings.repo) : pushSolution(token, settings, request.solution);
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(() => void upgradeStorage());
  browser.action.onClicked.addListener(() => void browser.runtime.openOptionsPage());

  browser.runtime.onMessage.addListener((request: BackgroundRequest, sender, sendResponse: (reply: BackgroundReply) => void) => {
    if (sender.id !== browser.runtime.id) return false;
    answer(request, sender.tab?.index).then(
      (url) => sendResponse({ ok: true, url }),
      (error: unknown) => sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) }),
    );
    return true;
  });
});
