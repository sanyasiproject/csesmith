import type { Language } from '../languages/types';
import type { EditorColors, Settings, Timer } from './types';

const CPP_TEMPLATE = `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    return 0;
}
`;

const PYTHON_TEMPLATE = `import sys
input = sys.stdin.readline


def main():
    pass


main()
`;

export const DEFAULT_TEMPLATES: Record<Language, string> = { cpp: CPP_TEMPLATE, python: PYTHON_TEMPLATE };

export const COLOR_LABELS: Record<EditorColors, string> = {
  auto: 'Same as CSES',
  light: 'Light',
  dark: 'Dark',
  ember: 'Ember',
  dracula: 'Dracula',
  monokai: 'Monokai',
  nord: 'Nord',
  solarized: 'Solarized light',
};

export const FONT_SIZES = [12, 13, 14, 15, 16, 18, 20, 22];

export const DEFAULT_SETTINGS: Settings = {
  hideTopics: false,
  lockResults: true,
  openEditor: false,
  version: 'C++20',
  templates: DEFAULT_TEMPLATES,
  fontSize: 14,
  colors: 'auto',
  repo: '',
  branch: '',
  folder: '',
  filePattern: '{topic}/{number}-{name}.{ext}',
  addLink: true,
  autoPush: false,
};

export const EMPTY_TIMER: Timer = { seconds: 0, isRunning: false };

export const DEFAULT_BRUTE_FORCE: Record<Language, string> = {
  cpp: `// A slow solution that you are sure is correct.\n${CPP_TEMPLATE}`,
  python: `# A slow solution that you are sure is correct.\n${PYTHON_TEMPLATE}`,
};

export const DEFAULT_GENERATOR: Record<Language, string> = {
  cpp: `// Prints one random test. The seed arrives on standard input.
#include <bits/stdc++.h>
using namespace std;

int main() {
    unsigned seed;
    cin >> seed;
    mt19937 rng(seed);
    auto pick = [&](int low, int high) { return uniform_int_distribution<int>(low, high)(rng); };

    int n = pick(1, 6);
    cout << n << "\\n";
    for (int i = 0; i < n; i++) cout << pick(1, 10) << " ";
}
`,
  python: `# Prints one random test. The seed arrives on standard input.
import random

random.seed(int(input()))

n = random.randint(1, 6)
print(n)
print(*[random.randint(1, 10) for _ in range(n)])
`,
};
