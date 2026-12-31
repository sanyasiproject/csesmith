import { CSES_ORIGIN } from '../cses/constants';
import type { Settings } from '../storage/types';
import type { Solution } from './types';

const EXTENSIONS: [RegExp, string][] = [
  [/^c\+\+/i, 'cpp'],
  [/^python|^pypy|^cpython/i, 'py'],
  [/^java\b/i, 'java'],
  [/^node/i, 'js'],
  [/^rust/i, 'rs'],
  [/^c\b/i, 'c'],
  [/^haskell/i, 'hs'],
  [/^ruby/i, 'rb'],
  [/^scala/i, 'scala'],
  [/^pascal/i, 'pas'],
  [/^assembly/i, 'asm'],
];

const COMMENT_MARKS: Record<string, string> = { py: '#', rb: '#', hs: '--', asm: ';' };

export const extensionOf = (language: string): string => EXTENSIONS.find(([pattern]) => pattern.test(language))?.[1] ?? 'txt';

const slug = (value: string): string =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const safeWords = (value: string): string => value.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();

export function filePath(solution: Solution, settings: Pick<Settings, 'folder' | 'filePattern'>): string {
  const values: Record<string, string> = {
    '{topic}': slug(solution.section),
    '{name}': slug(solution.taskName),
    '{Topic}': safeWords(solution.section),
    '{Name}': safeWords(solution.taskName),
    '{number}': solution.taskId,
    '{ext}': extensionOf(solution.language),
  };
  const name = settings.filePattern.replace(/\{(topic|name|Topic|Name|number|ext)\}/g, (token) => values[token] ?? token);
  return `${settings.folder}/${name}`
    .split('/')
    .map(safeWords)
    .filter((part) => part !== '' && part !== '.' && part !== '..')
    .join('/');
}

export function fileContent(solution: Solution, settings: Pick<Settings, 'addLink'>): string {
  const code = `${solution.code.trimEnd()}\n`;
  const link = `${CSES_ORIGIN}/problemset/task/${solution.taskId}`;
  if (!settings.addLink || code.includes(link)) return code;
  const mark = COMMENT_MARKS[extensionOf(solution.language)] ?? '//';
  const header = [`Problem: ${solution.taskName}`, `Link: ${link}`, `Topic: ${solution.section}`];
  return `${header.map((line) => `${mark} ${line}`).join('\n')}\n\n${code}`;
}
