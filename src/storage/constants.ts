import type { CppStandard, Settings, StressSetup, Timer } from './types';

export const STANDARDS: CppStandard[] = ['C++11', 'C++17', 'C++20', 'C++23'];

export const DEFAULT_TEMPLATE = `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    return 0;
}
`;

export const DEFAULT_SETTINGS: Settings = {
  hideTopics: false,
  lockResults: true,
  standard: 'C++20',
  template: DEFAULT_TEMPLATE,
  repo: '',
  branch: '',
  folder: '',
  filePattern: '{topic}/{number}-{name}.{ext}',
  addLink: true,
  autoPush: false,
};

export const EMPTY_TIMER: Timer = { seconds: 0, isRunning: false };

export const DEFAULT_STRESS: StressSetup = {
  bruteForce: `// A slow solution that you are sure is correct.\n${DEFAULT_TEMPLATE}`,
  generator: `// Prints one random test. The seed arrives on standard input.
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
};
