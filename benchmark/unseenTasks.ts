import type { BenchmarkTask, Random } from './types';

// Written after the rules were finished and never used to change them, so this result is the fair one.
const list = (random: Random, count: number, low: number, high: number): string => Array.from({ length: count }, () => random(low, high)).join(' ');
const program = (body: string): string => `#include "all.h"\nusing namespace std;\nint main() {\n  ios::sync_with_stdio(false); cin.tie(nullptr);\n${body}\n}\n`;

export const UNSEEN_TASKS: BenchmarkTask[] = [
  {
    name: 'grid paths',
    code: program('  int n; cin >> n; vector<string> g(n); for (auto &r : g) cin >> r; vector<vector<long long>> d(n, vector<long long>(n)); d[0][0] = g[0][0] == \'.\'; for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) { if (g[i][j] == \'*\') { d[i][j] = 0; continue; } if (i) d[i][j] += d[i - 1][j]; if (j) d[i][j] += d[i][j - 1]; d[i][j] %= 1000000007; } cout << d[n - 1][n - 1];'),
    makeInput: (random, size) => {
      const n = Math.min(size, 700);
      return `${n}\n${Array.from({ length: n }, () => Array.from({ length: n }, () => (random(0, 9) ? '.' : '*')).join('')).join('\n')}\n`;
    },
    bugs: [
      ['modulo', ' d[i][j] %= 1000000007;', ''],
      ['edge-case', "d[0][0] = g[0][0] == '.'", 'd[0][0] = n > 1'],
      ['wrong-algorithm', 'if (j) d[i][j] += d[i][j - 1];', 'if (i && j) d[i][j] += d[i - 1][j - 1];'],
      ['array-size', 'vector<vector<long long>> d(n, vector<long long>(n));', 'static long long d[100][100];'],
      ['off-by-one', 'cout << d[n - 1][n - 1]', 'cout << (n > 1 ? d[n - 2][n - 1] : d[0][0])'],
    ],
  },
  {
    name: 'nearest smaller',
    code: program('  int n; cin >> n; vector<int> a(n + 1), s; for (int i = 1; i <= n; i++) { cin >> a[i]; while (!s.empty() && a[s.back()] >= a[i]) s.pop_back(); cout << (s.empty() ? 0 : s.back()) << " "; s.push_back(i); }'),
    makeInput: (random, size) => `${size}\n${list(random, size, 1, size * 2)}\n`,
    bugs: [
      ['off-by-one', 'a[s.back()] >= a[i]', 'a[s.back()] > a[i]'],
      ['off-by-one', '0 : s.back())', '0 : s.back() - 1)'],
      ['wrong-algorithm', 's.pop_back()', 's.clear()'],
      ['output-format', '<< " ";', ';'],
      ['slow-algorithm', 'while (!s.empty() && a[s.back()] >= a[i]) s.pop_back(); cout << (s.empty() ? 0 : s.back()) << " "; s.push_back(i);', 'int k = i - 1; volatile int w = 0; for (int j = 1; j < i; j++) w = w + a[j]; while (k && a[k] >= a[i]) k--; cout << k << " ";'],
      ['infinite-loop', 's.pop_back()', 's.back() = s.back()'],
    ],
  },
  {
    name: 'best window',
    code: program('  int n, k; cin >> n >> k; vector<long long> a(n); for (auto &x : a) cin >> x; long long s = 0, best = -4e18; for (int i = 0; i < n; i++) { s += a[i]; if (i >= k) s -= a[i - k]; if (i >= k - 1) best = max(best, s); } cout << best;'),
    makeInput: (random, size) => `${size} ${random(1, size)}\n${list(random, size, -1_000_000_000, 1_000_000_000)}\n`,
    bugs: [
      ['overflow', 'long long s = 0, best = -4e18', 'int s = 0, best = -2147483647'],
      ['edge-case', 'best = -4e18', 'best = 0'],
      ['off-by-one', 'if (i >= k - 1)', 'if (i >= k)'],
      ['off-by-one', 'if (i >= k) s', 'if (i > k) s'],
      ['slow-algorithm', 's += a[i]; if (i >= k) s -= a[i - k];', 's = 0; for (int j = max(0, i - k + 1); j <= i; j++) { volatile long long t = a[j]; s += t; }'],
    ],
  },
  {
    name: 'divisor count',
    code: program('  int n; cin >> n; while (n--) { long long x; cin >> x; int c = 0; for (long long d = 1; d * d <= x; d++) if (x % d == 0) c += d * d == x ? 1 : 2; cout << c << "\\n"; }'),
    makeInput: (random, size) => {
      const n = Math.min(size, 5000);
      return `${n}\n${list(random, n, 1, 1_000_000)}\n`;
    },
    bugs: [
      ['edge-case', 'c += d * d == x ? 1 : 2', 'c += 2'],
      ['off-by-one', 'd * d <= x', 'd * d < x'],
      ['divide-by-zero', 'long long d = 1;', 'long long d = 0;'],
      ['slow-algorithm', 'd * d <= x; d++) if (x % d == 0) c += d * d == x ? 1 : 2;', 'd <= x; d++) c += x % d == 0;'],
      ['output-format', 'cout << c << "\\n"', 'cout << "divisors: " << c << "\\n"'],
    ],
  },
  {
    name: 'polynomial hash',
    code: program('  string s; cin >> s; long long h = 0; for (char c : s) h = (h * 911 + c) % 998244353; cout << h;'),
    makeInput: (random, size) => `${Array.from({ length: size }, () => String.fromCharCode(random(97, 122))).join('')}\n`,
    bugs: [
      ['modulo', '998244353', '1000000007'],
      ['modulo', 'h * 911 + c) % 998244353', 'h * 911 % 998244353 + c)'],
      ['overflow', 'long long h = 0', 'int h = 0'],
      ['off-by-one', '911 + c', '911 + c - 96'],
    ],
  },
];
