import type { BenchmarkTask, Random } from './types';

const list = (random: Random, count: number, low: number, high: number): number[] => Array.from({ length: count }, () => random(low, high));
const lines = (...parts: (number | string | number[])[]): string => `${parts.map((part) => (Array.isArray(part) ? part.join(' ') : part)).join('\n')}\n`;
const rows = (count: number, make: () => string): string => Array.from({ length: count }, make).join('\n');
const program = (body: string): string => `#include "all.h"\nusing namespace std;\nint main() {\n  ios::sync_with_stdio(false); cin.tie(nullptr);\n${body}\n}\n`;

// Size goes from 1 (smallest case) to about 200000.
export const TASKS: BenchmarkTask[] = [
  {
    name: 'sum',
    code: program('  int n; cin >> n; long long s = 0; for (int i = 0; i < n; i++) { long long x; cin >> x; s += x; } cout << s;'),
    makeInput: (random, size) => lines(size, list(random, size, 1, 1_000_000_000)),
    bugs: [
      ['overflow', 'long long s = 0', 'int s = 0'],
      ['off-by-one', 'cout << s', 'cout << s + 1'],
      ['output-format', 'cout << s', 'cout << "Sum: " << s'],
      ['output-format', 'cout << s', 'cout << "answer = " << s'],
      ['slow-io', '  ios::sync_with_stdio(false); cin.tie(nullptr);\n', ''],
    ],
  },
  {
    name: 'dice ways',
    code: program('  int n; cin >> n; vector<long long> d(n + 1); d[0] = 1; for (int i = 1; i <= n; i++) for (int k = 1; k <= 6 && k <= i; k++) d[i] = (d[i] + d[i - k]) % 1000000007; cout << d[n];'),
    makeInput: (_random, size) => lines(size * 5),
    bugs: [
      ['modulo', ' % 1000000007', ''],
      ['modulo', '1000000007', '1000000006'],
      ['modulo', '1000000007', '998244353'],
      ['off-by-one', 'k <= 6', 'k < 6'],
      ['overflow', 'd[i] = (d[i] + d[i - k]) % 1000000007', 'd[i] = (int)((unsigned)d[i] + (unsigned)d[i - k]) % 1000000007'],
      ['wrong-algorithm', 'd[i - k]) %', 'd[i - k] * k) %'],
      ['off-by-one', 'cout << d[n]', 'cout << d[n - 1]'],
    ],
  },
  {
    name: 'best subarray',
    code: program('  int n; cin >> n; long long best = -4e18, now = 0; for (int i = 0; i < n; i++) { long long x; cin >> x; now = max(x, now + x); best = max(best, now); } cout << best;'),
    makeInput: (random, size) => lines(size, list(random, size, -1_000_000_000, size < 4 ? -1 : 1_000_000_000)),
    bugs: [
      ['edge-case', 'best = -4e18', 'best = 0'],
      ['overflow', 'long long best = -4e18, now = 0', 'int best = -2147483647, now = 0'],
      ['wrong-algorithm', 'now = max(x, now + x)', 'now = now + x'],
      ['wrong-algorithm', 'now = max(x, now + x)', 'now = max(0LL, x) + (x > 0 ? now : 0)'],
      ['off-by-one', 'i < n', 'i < n - 1'],
    ],
  },
  {
    name: 'missing number',
    code: program('  long long n; cin >> n; long long s = n * (n + 1) / 2; for (int i = 1; i < n; i++) { long long x; cin >> x; s -= x; } cout << s;'),
    makeInput: (random, size) => {
      const n = size + 1;
      const gone = random(1, n);
      return lines(n, Array.from({ length: n }, (_, i) => i + 1).filter((x) => x !== gone));
    },
    bugs: [
      ['overflow', 'long long s = n * (n + 1) / 2', 'long long s = (int)((unsigned)n * (unsigned)(n + 1)) / 2'],
      ['off-by-one', 'n * (n + 1) / 2', 'n * (n - 1) / 2'],
      ['off-by-one', 'cout << s', 'cout << s - 1'],
      ['slow-algorithm', 'long long s = n * (n + 1) / 2; for (int i = 1; i < n; i++) { long long x; cin >> x; s -= x; } cout << s;', 'vector<int> a(n - 1); for (auto &x : a) cin >> x; for (int v = 1; v <= n; v++) { bool f = false; for (int i = 0; i < n - 1; i++) f |= a[i] == v; if (!f) { cout << v; } }'],
    ],
  },
  {
    name: 'pairs up to limit',
    code: program('  int n; long long x; cin >> n >> x; vector<long long> a(n); for (auto &v : a) cin >> v; sort(a.begin(), a.end()); long long c = 0; int j = n - 1; for (int i = 0; i < n; i++) { while (j >= 0 && a[i] + a[j] > x) j--; c += max(0, j - i); } cout << c;'),
    makeInput: (random, size) => lines(`${size} ${Math.max(10, size)}`, list(random, size, 1, Math.max(5, size))),
    bugs: [
      ['off-by-one', 'a[j] > x', 'a[j] >= x'],
      ['off-by-one', 'j - i)', 'j - i + 1)'],
      ['wrong-algorithm', 'sort(a.begin(), a.end());', ''],
      ['overflow', 'long long c = 0', 'int c = 0'],
      ['slow-algorithm', 'int j = n - 1; for (int i = 0; i < n; i++) { while (j >= 0 && a[i] + a[j] > x) j--; c += max(0, j - i); }', 'for (int i = 0; i < n; i++) for (int j = i + 1; j < n; j++) { volatile long long t = a[i] + a[j]; c += t <= x; }'],
    ],
  },
  {
    name: 'distinct numbers',
    code: program('  int n; cin >> n; vector<int> a(n); for (auto &v : a) cin >> v; sort(a.begin(), a.end()); int c = 1; for (int i = 1; i < n; i++) c += a[i] != a[i - 1]; cout << c;'),
    makeInput: (random, size) => lines(size, list(random, size, 1, Math.max(2, Math.floor(size / 2)))),
    bugs: [
      ['wrong-algorithm', 'sort(a.begin(), a.end());', ''],
      ['off-by-one', 'int c = 1', 'int c = 0'],
      ['edge-case', 'cout << c', 'cout << (n == 1 ? 0 : c)'],
      ['array-size', 'vector<int> a(n); for (auto &v : a) cin >> v; sort(a.begin(), a.end());', 'static int a[1000]; for (int i = 0; i < n; i++) cin >> a[i]; sort(a, a + n);'],
      ['slow-algorithm', 'sort(a.begin(), a.end()); int c = 1; for (int i = 1; i < n; i++) c += a[i] != a[i - 1];', 'int c = 0; for (int i = 0; i < n; i++) { bool f = false; for (int j = 0; j < i; j++) { volatile int t = a[j]; f |= t == a[i]; } c += !f; }'],
    ],
  },
  {
    name: 'power',
    code: program('  int n; cin >> n; while (n--) { long long a, b, r = 1; cin >> a >> b; const long long b0 = b; (void)b0; a %= 1000000007; while (b > 0) { if (b & 1) r = r * a % 1000000007; a = a * a % 1000000007; b >>= 1; } cout << r << "\\n"; }'),
    makeInput: (random, size) => lines(size, rows(size, () => `${random(0, 1_000_000_000)} ${random(0, 3) ? random(0, 1_000_000_000) : 0}`)),
    bugs: [
      ['edge-case', 'cout << r', 'cout << (b0 == 0 ? 0 : r)'],
      ['modulo', '1000000007; b >>= 1', '1000000009; b >>= 1'],
      ['overflow', 'r = r * a % 1000000007', 'r = (int)((unsigned)r * (unsigned)a) % 1000000007'],
      ['off-by-one', 'b > 0', 'b > 1'],
      ['slow-algorithm', 'while (b > 0) { if (b & 1) r = r * a % 1000000007; a = a * a % 1000000007; b >>= 1; }', 'while (b > 0) { r = r * a % 1000000007; b--; }'],
      ['infinite-loop', 'b >>= 1', 'b = b > 1 ? b / 2 : b'],
      ['output-format', '"\\n"', '""'],
    ],
  },
  {
    name: 'palindrome check',
    code: program('  string s; cin >> s; int odd = 0; vector<int> c(26); for (char x : s) c[x - \'A\']++; for (int v : c) odd += v % 2; cout << (odd <= 1 ? "YES" : "NO");'),
    makeInput: (random, size) => {
      const half = list(random, size, 0, Math.min(25, size)).map((x) => String.fromCharCode(65 + x)).join('');
      return lines(half + (random(0, 1) ? half : ''));
    },
    bugs: [
      ['output-format', '"YES" : "NO"', '"Yes" : "No"'],
      ['output-format', '"YES" : "NO"', '"yes" : "no"'],
      ['edge-case', 'odd <= 1', 'odd <= 1 && s.size() > 1'],
      ['wrong-algorithm', 'odd <= 1', 's == string(s.rbegin(), s.rend())'],
      ['off-by-one', 'odd <= 1', 'odd < 1'],
    ],
  },
  {
    name: 'range sums',
    code: program('  int n, q; cin >> n >> q; vector<long long> p(n + 1); for (int i = 1; i <= n; i++) { cin >> p[i]; p[i] += p[i - 1]; } while (q--) { int l, r; cin >> l >> r; cout << p[r] - p[l - 1] << "\\n"; }'),
    makeInput: (random, size) =>
      lines(`${size} ${size}`, list(random, size, 1, 1_000_000_000), rows(size, () => [random(1, size), random(1, size)].sort((a, b) => a - b).join(' '))),
    bugs: [
      ['off-by-one', 'p[l - 1]', 'p[l]'],
      ['off-by-one', 'p[r]', 'p[r - 1]'],
      ['overflow', 'cout << p[r] - p[l - 1]', 'cout << (int)(p[r] - p[l - 1])'],
      ['slow-io', '"\\n"', 'endl'],
      ['output-format', ' << "\\n"', ''],
      ['output-format', 'cout << p[r]', 'cout << "Case: " << p[r]'],
      ['slow-algorithm', 'cout << p[r] - p[l - 1]', 'long long s = 0; for (int i = l; i <= r; i++) { volatile long long t = p[i] - p[i - 1]; s += t; } cout << s'],
      ['array-size', 'vector<long long> p(n + 1);', 'static long long p[1001];'],
    ],
  },
  {
    name: 'division queries',
    code: program('  int n; cin >> n; while (n--) { int a, b; cin >> a >> b; if (b == 0) cout << "-1\\n"; else cout << a / b << "\\n"; }'),
    makeInput: (random, size) => lines(size, rows(size, () => `${random(1, 1000)} ${random(0, 3)}`)),
    bugs: [
      ['divide-by-zero', 'if (b == 0) cout << "-1\\n"; else ', ''],
      ['edge-case', '"-1\\n"', '"0\\n"'],
      ['off-by-one', 'a / b', 'a / b + 1'],
      ['wrong-algorithm', 'a / b', 'b / a'],
    ],
  },
  {
    name: 'count primes',
    code: program('  int n; cin >> n; vector<char> c(n + 2); int r = 0; for (long long i = 2; i <= n; i++) { if (c[i]) continue; r++; for (long long j = i * i; j <= n; j += i) c[j] = 1; } cout << r;'),
    makeInput: (_random, size) => lines(size * 10 - 9),
    bugs: [
      ['off-by-one', 'long long i = 2; i <= n', 'long long i = 2; i < n'],
      ['edge-case', 'cout << r', 'cout << max(r, 1)'],
      ['array-size', 'vector<char> c(n + 2)', 'static char c[2000]; vector<int> keep(n + 2)'],
      ['infinite-loop', 'i <= n; i++) { if (c[i]) continue;', 'i <= n; ) { if (c[i]) continue; i++;'],
      ['slow-algorithm', 'if (c[i]) continue; r++; for (long long j = i * i; j <= n; j += i) c[j] = 1;', 'bool f = true; for (long long k = 2; k < i; k++) { volatile long long t = i % k; if (t == 0) f = false; } r += f;'],
      ['wrong-algorithm', 'j += i', 'j += 2 * i'],
    ],
  },
  {
    name: 'fewest coins',
    code: program('  int n, x; cin >> n >> x; vector<int> c(n); for (auto &v : c) cin >> v; vector<int> d(x + 1, 1000000000); d[0] = 0; for (int i = 1; i <= x; i++) for (int v : c) if (v <= i) d[i] = min(d[i], d[i - v] + 1); cout << (d[x] >= 1000000000 ? -1 : d[x]);'),
    makeInput: (random, size) => {
      const coins = Math.min(100, size);
      return lines(`${coins} ${random(1, size)}`, list(random, coins, Math.min(size, 2), Math.max(3, Math.floor(size / 4))));
    },
    bugs: [
      ['edge-case', '(d[x] >= 1000000000 ? -1 : d[x])', 'd[x]'],
      ['off-by-one', 'v <= i', 'v < i'],
      ['off-by-one', 'd[0] = 0', 'd[0] = 1'],
      ['wrong-algorithm', 'vector<int> d(x + 1, 1000000000); d[0] = 0; for (int i = 1; i <= x; i++) for (int v : c) if (v <= i) d[i] = min(d[i], d[i - v] + 1); cout << (d[x] >= 1000000000 ? -1 : d[x]);', 'sort(c.rbegin(), c.rend()); int k = 0; for (int v : c) { k += x / v; x %= v; } cout << (x ? -1 : k);'],
      ['array-size', 'vector<int> d(x + 1, 1000000000);', 'static int d[1000]; fill(d, d + 1000, 1000000000);'],
    ],
  },
  {
    name: 'steps to one',
    code: program('  long long n; cin >> n; while (true) { cout << n << " "; if (n == 1) break; n = n % 2 ? n * 3 + 1 : n / 2; }'),
    makeInput: (random, size) => lines(size < 6 ? size : random(100_000, 1_000_000)),
    bugs: [
      ['overflow', 'long long n', 'int n'],
      ['edge-case', 'cout << n << " "; if (n == 1) break;', 'if (n == 1) break; cout << n << " ";'],
      ['infinite-loop', 'n * 3 + 1', 'n * 3 + 2'],
      ['output-format', '" "', '""'],
      ['output-format', 'cout << n << " "', 'cout << n << " -> "'],
    ],
  },
  {
    name: 'tree sizes',
    code: `#include "all.h"\nusing namespace std;\nvector<int> g[200005]; int s[200005];\nvoid dfs(int v, int p) { s[v] = 1; for (int u : g[v]) if (u != p) { dfs(u, v); s[v] += s[u]; } }\nint main() { int n; cin >> n; for (int i = 2; i <= n; i++) { int p; cin >> p; g[p].push_back(i); g[i].push_back(p); } dfs(1, 0); for (int i = 1; i <= n; i++) cout << s[i] - 1 << " "; }\n`,
    makeInput: (random, size) => lines(size, Array.from({ length: size - 1 }, (_, i) => random(1, i + 1))),
    bugs: [
      ['off-by-one', 's[i] - 1', 's[i]'],
      ['recursion', 'if (u != p)', 'if (u != v)'],
      ['array-size', 'g[200005]; int s[200005]', 'g[2000]; int s[2000]'],
      ['wrong-algorithm', 's[v] += s[u]', 's[v]++'],
    ],
  },
  {
    name: 'fibonacci',
    code: '#include "all.h"\nusing namespace std;\nmap<long long, long long> m;\nlong long f(long long n) { if (n <= 1) return n; if (m.count(n)) return m[n]; long long k = n / 2, a = f(k), b = f(k + 1), r = n % 2 ? (a * a + b * b) % 1000000007 : a * ((2 * b - a + 1000000007) % 1000000007) % 1000000007; return m[n] = r; }\nint main() { long long n; cin >> n; cout << (n == 2 ? 1 : f(n)); }\n'.replace('if (n <= 1) return n;', 'if (n <= 1) return n; if (n == 2) return 1;'),
    makeInput: (random, size) => lines(size < 6 ? size - 1 : random(1, size) * 5),
    bugs: [
      ['edge-case', 'if (n <= 1) return n;', 'if (n <= 1) return 1;'],
      ['modulo', '(2 * b - a + 1000000007) % 1000000007', '(2 * b - a)'],
      ['modulo', '(a * a + b * b) % 1000000007', '(a * a + b * b)'],
      ['slow-algorithm', 'if (m.count(n)) return m[n]; long long k = n / 2, a = f(k), b = f(k + 1), r = n % 2 ? (a * a + b * b) % 1000000007 : a * ((2 * b - a + 1000000007) % 1000000007) % 1000000007; return m[n] = r;', 'return (f(n - 1) + f(n - 2)) % 1000000007;'],
      ['recursion', 'if (n == 2) return 1;', ''],
      ['off-by-one', 'cout << (n == 2 ? 1 : f(n))', 'cout << f(n + 1)'],
    ],
  },
];
