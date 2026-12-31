// Made-up questions and analyses with every kind of content seen on CSES. No text here comes from CSES.
export interface FakeStudy {
  question?: string;
  // Empty means that CSES has no analysis.
  analysis?: string;
}

export const PICTURE = '/file/0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
export const PICTURE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="348" height="70"><rect width="348" height="70" fill="#fff"/>${[3, 9, -2, 7, 1]
  .map((value, index) => `<g transform="translate(${14 + index * 64} 10)"><rect width="56" height="50" fill="${value > 6 ? '#ddd' : '#fff'}" stroke="#000"/><text x="28" y="32" text-anchor="middle" font-size="20" font-family="sans-serif">${value}</text></g>`)
  .join('')}</svg>`;
const math = (text: string) => `<span class="math math-inline">${text}</span>`;
const block = (text: string) => `<span class="math math-display">${text}</span>`;
const code = (text: string, language = 'cpp') => `<pre class="resize-horizontal prettyprint lang-${language}">\n${text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre>`;

const SHORT = `#include <iostream>
using namespace std;

int main() {
    long long a, b;
    cin >> a >> b;
    // the sum can be larger than an int
    cout << a + b << "\\n";
}
`;

const LONG = `#include <bits/stdc++.h>
using namespace std;

const int N = 200005;
vector<int> graph[N];
long long best[N];

${Array.from({ length: 14 }, (_, index) => `void step${index}(int node, int parent) {
    for (int next : graph[node]) {
        if (next == parent) continue;
        best[node] = max(best[node], best[next] + ${index});
    }
}
`).join('\n')}
int main() {
    cout << "a very long line of text that does not fit into the width of the page " << "so it has to continue on the next line without being cut" << endl;
}
`;

export const FULL_STUDY: FakeStudy = {
  question: `<p>You are given a list of ${math('n')} integers. Find the largest sum of two <em>different</em> elements.</p>
<h1 id="input">Input</h1><p>The first line has an integer ${math('n')}: the size of the list.</p><p>The second line has ${math('n')} integers ${math('x_1,x_2,\\ldots,x_n')}.</p>
<h1 id="output">Output</h1><p>Print one integer: the largest sum.</p>
<h1 id="constraints">Constraints</h1><ul><li>${math('2 \\le n \\le 2 \\cdot 10^5')}</li><li>${math('-10^9 \\le x_i \\le 10^9')}</li></ul>
<h1 id="example">Example</h1><p>Input:</p><pre>5
3 9 -2 7 1
</pre><p>Output:</p><pre>16
</pre><p>Explanation: the elements are ${math('9')} and ${math('7')}.</p><center><img class="invertible" src="${PICTURE}" alt="the list"></center>`,
  analysis: `<p>Only the two largest elements matter, because ${math('a+b')} grows when either of them grows. This gives two easy ways.</p>
<h2 id="solution-1">Solution 1 (sorting)</h2><p>Sort the list and add its last two elements. This takes ${math('O(n \\log n)')} time.</p>${code(SHORT)}
<h2 id="solution-2">Solution 2 (one pass)</h2><p>Keep the two largest elements seen so far:</p>${block('s_i = \\max(s_{i-1},\\; x_i + \\max_{j &lt; i} x_j) \\tag{1}')}
<ul><li>Use <code>long long</code>, since the sum can be ${math('2 \\cdot 10^9')}.</li><li>The time is ${math('O(n)')}.</li></ul>
<center><img class="invertible" src="${PICTURE}" alt="the two largest"></center>${code(LONG)}
<h3 id="python">The same in Python</h3>${code('n = int(input())\nvalues = sorted(map(int, input().split()))\nprint(values[-1] + values[-2])  # the two largest\n', 'py')}
<h2 id="references">References</h2><ul><li><a href="https://en.wikipedia.org/wiki/Sorting_algorithm">Sorting algorithm</a></li><li><a href="#solution-1">Back to the first solution</a></li><li><a href="/problemset/task/1068">Another problem</a></li></ul>`,
};

// Things that must never reach the page of the extension.
export const HOSTILE_STUDY: FakeStudy = {
  question: '<p onclick="window.hacked = 1">Safe question<script>window.hacked = 2</script><img src="x" onerror="window.hacked = 3"><img src="javascript:window.hacked = 4"></p><iframe src="https://example.com"></iframe>',
  analysis: `<p style="position: fixed" id="root">Safe answer <a href="javascript:window.hacked = 5">press</a> <a href="http://example.com">plain</a></p><form action="https://example.com"><input name="q"></form><svg onload="window.hacked = 6"></svg>${math('\\href{javascript:alert(1)}{x} \\unknowncommand')}`,
};

export const PLAIN_STUDY: FakeStudy = { analysis: `<p>Add the two numbers. Their sum fits into ${math('64')} bits.</p>${code(SHORT)}` };
export const NO_ANALYSIS: FakeStudy = { analysis: '' };
