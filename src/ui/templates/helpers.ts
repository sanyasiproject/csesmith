import type { Template } from '../../storage/types';

export const MAX_TEMPLATES = 100;
export const MAX_SHORTCUT = 20;
const SHORTCUT_PATTERN = /^[A-Za-z_]\w*$/;

// Returns what is wrong, or null when the template can be saved. "others" are the other templates of its language.
export function problemWith({ name, shortcut, code }: Template, others: Template[]): string | null {
  if (!name) return 'Give the template a name.';
  if (!shortcut) return 'Give the template a shortcut, for example dsu.';
  if (!SHORTCUT_PATTERN.test(shortcut) || shortcut.length > MAX_SHORTCUT) return `A shortcut is one word of up to ${MAX_SHORTCUT} letters, digits or _, and does not start with a digit.`;
  const owner = others.find((other) => other.shortcut === shortcut);
  if (owner) return `“${owner.name}” already uses the shortcut ${shortcut}.`;
  if (!code.trim()) return 'Write the code of the template.';
  return others.length >= MAX_TEMPLATES ? `You have ${MAX_TEMPLATES} templates in this language. Delete one first.` : null;
}

export const wordBefore = (text: string): string => /\w+$/.exec(text)?.[0] ?? '';

// Every line after the first gets the indentation of the line where the code goes.
export function fitInto(code: string, textBefore: string): string {
  const indent = /^\s*/.exec(textBefore)?.[0] ?? '';
  return code
    .trimEnd()
    .split('\n')
    .map((line, index) => (index === 0 || line === '' ? line : indent + line))
    .join('\n');
}
