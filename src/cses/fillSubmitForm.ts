import { LANGUAGES } from '../languages/constants';
import { languageOf } from '../languages/helpers';
import type { PendingSubmission } from '../storage/types';
import { SELECTORS } from './constants';

const MAX_AGE_MS = 2 * 60 * 1000;

const pageLoaded = (): Promise<unknown> =>
  document.readyState === 'complete' ? Promise.resolve() : new Promise((resolve) => window.addEventListener('load', resolve, { once: true }));

const nextTick = (): Promise<unknown> => new Promise((resolve) => setTimeout(resolve, 0));

function choose(select: HTMLSelectElement, value: string): boolean {
  const option = Array.from(select.options).find((item) => item.value === value || item.text.trim() === value);
  if (option) select.value = option.value;
  return !!option;
}

// Fills CSES's own form, so login and safety checks stay exactly as CSES made them.
export async function fillSubmitForm(pending: PendingSubmission): Promise<void> {
  if (Date.now() - pending.createdAt > MAX_AGE_MS) throw new Error('This submission waited too long.');
  const { name, csesName, extension } = LANGUAGES[languageOf(pending.version)];
  await pageLoaded();
  await nextTick();
  const language = document.querySelector<HTMLSelectElement>(SELECTORS.submitLanguage);
  const file = document.querySelector<HTMLInputElement>(SELECTORS.submitFile);
  const form = language?.form;
  if (!language || !file || !form?.querySelector(SELECTORS.submitToken)) throw new Error('CSES did not show the submit form. Check that you are logged in.');

  if (!language.disabled) {
    if (!choose(language, csesName)) throw new Error(`CSES does not accept ${name} for this problem.`);
    language.dispatchEvent(new Event('change', { bubbles: true }));
    await nextTick();
  }
  const version = document.querySelector<HTMLSelectElement>(SELECTORS.submitOption);
  if (version && !version.disabled && !choose(version, pending.version)) throw new Error(`CSES does not offer ${pending.version}.`);

  const files = new DataTransfer();
  files.items.add(new File([pending.code], `${pending.taskId}.${extension}`, { type: 'text/plain' }));
  file.files = files.files;
  form.requestSubmit(form.querySelector<HTMLInputElement>('input[type="submit"], button[type="submit"]'));
}
