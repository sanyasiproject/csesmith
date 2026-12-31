import { DEFAULT_VERSIONS } from './constants';
import type { Language, Version } from './types';

export const languageOf = (version: Version): Language => (version.startsWith('C++') ? 'cpp' : 'python');

// Keeps the chosen version when it fits the language.
export const versionFor = (language: Language, chosen: Version): Version => (languageOf(chosen) === language ? chosen : DEFAULT_VERSIONS[language]);

// CSES writes the language of a submission as "C++ (C++20)" or "Python3 (PyPy3)".
export function languageFromCses(name: string): Language | null {
  if (/^c\+\+/i.test(name)) return 'cpp';
  return /^(python|cpython|pypy)/i.test(name) ? 'python' : null;
}
