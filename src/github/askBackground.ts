import { browser } from 'wxt/browser';
import type { BackgroundReply, BackgroundRequest } from './types';

export async function askBackground(request: BackgroundRequest): Promise<BackgroundReply> {
  try {
    return (await browser.runtime.sendMessage(request)) as BackgroundReply;
  } catch {
    return { ok: false, error: 'CSESmith was updated. Reload this page and try again.' };
  }
}
