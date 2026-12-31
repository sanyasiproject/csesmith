import type { Language, LanguageInfo, Version } from './types';

export const LANGUAGES: Record<Language, LanguageInfo> = {
  cpp: { name: 'C++', csesName: 'C++', extension: 'cpp' },
  python: { name: 'Python', csesName: 'Python3', extension: 'py' },
};

// The keys are the option names of the CSES submit form.
export const VERSION_LABELS: Record<Version, string> = {
  'C++11': 'C++11',
  'C++17': 'C++17',
  'C++20': 'C++20',
  'C++23': 'C++23',
  CPython3: 'Python (CPython3)',
  PyPy3: 'Python (PyPy3)',
};

export const VERSIONS = Object.keys(VERSION_LABELS) as Version[];
export const DEFAULT_VERSIONS: Record<Language, Version> = { cpp: 'C++20', python: 'CPython3' };
