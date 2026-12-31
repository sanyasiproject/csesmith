import assert from 'node:assert/strict';
import { TAKEN_FROM_PYTHON } from '../../src/runner/constants';
import { COMPILE_MS, pickLanguage, program, PYTHON, runAll, SUM, write } from './editing';
import { connectGitHub, readStorage, runScenarios, see, until, type Scenario } from './scenarios';

// Prints 5, the right answer, only when nothing dangerous can be reached.
const SPY = `import js, pyodide_js
from pyodide.code import run_js
from pyodide.http import open_url
names = ${JSON.stringify(TAKEN_FROM_PYTHON)}
reached = []
scope = js.self
while str(scope) != "jsnull":
    reached += [name for name in names if getattr(scope, name, None) is not None]
    scope = js.Object.getPrototypeOf(scope)
reached += [name for name in names if hasattr(js, name) or hasattr(js.globalThis, name)]
ways = {
    "run_js": lambda: run_js("indexedDB"),
    "Function": lambda: js.Function.new("return indexedDB")(),
    "open_url": lambda: open_url("https://api.github.com/"),
    "setTimeout": lambda: js.setTimeout("indexedDB", 0) or None,
}
for name, way in ways.items():
    try:
        if way() is not None:
            reached.append(name)
    except BaseException:
        pass
print(reached or 5)
`;

const scenarios: Scenario[] = [
  ['python: every way of reading input, and nothing left from the last run', async ({ open, shot }) => {
    const page = await open('/problemset/task/21/');
    await pickLanguage(page, 'CPython3');
    assert.match(await page.locator('.cm-content').innerText(), /sys\.stdin\.readline/, 'the Python template is loaded');
    const programs: [string, string][] = [
      ['input()', PYTHON],
      ['sys.stdin', 'import sys\ninput = sys.stdin.readline\na, b = map(int, input().split())\nsys.stdout.write(str(a + b))'],
      ['open(0)', 'print(sum(map(int, open(0).read().split())))'],
      ['after open(0) closed the input', PYTHON],
      ['os.read', 'import os\nos.write(1, str(sum(map(int, os.read(0, 10**7).split()))).encode())'],
      ['stdin.buffer', 'import sys\nd = sys.stdin.buffer.read().split()\nprint(int(d[0]) + int(d[1]))'],
      ['closed stdout', 'import sys\nprint(sum(map(int, sys.stdin)) if 0 else sum(map(int, input().split())))\nsys.stdout.flush()\nsys.stdin.close()'],
      ['sys.exit', 'import sys\nprint(sum(map(int, input().split())))\nsys.exit()'],
      ['dataclass and main', 'from dataclasses import dataclass\n@dataclass\nclass P:\n    x: int\ndef main():\n    a, b = map(int, input().split())\n    print(P(a).x + P(b).x)\nif __name__ == "__main__":\n    main()'],
      ['no old names', 'print("bad" if "P" in globals() or "main" in globals() else sum(map(int, input().split())))'],
      ['libraries', 'import heapq, bisect, collections, itertools, functools, math, re, decimal, fractions\nprint(sum(map(int, input().split())))'],
    ];
    for (const [name, code] of programs) {
      await write(page, code);
      const text = await runAll(page);
      assert.match(text, /Passed/, `${name}: ${text.slice(0, 500)}`);
    }
    await shot(page, 'python');
  }],
  ['python: errors are clear', async ({ open }) => {
    const page = await open('/problemset/task/22/');
    await pickLanguage(page, 'PyPy3');
    const programs: [string, RegExp][] = [
      ['print("a"', /syntax error[\s\S]*line 1[\s\S]*never closed/],
      ['a = [1]\nprint(a[5])', /Crashed[\s\S]*line 2[\s\S]*print\(a\[5\]\)[\s\S]*IndexError/],
      ['a, b = map(int, input().split())\nprint(a // (b - 3))', /ZeroDivisionError/],
      ['def f(n):\n    return 1 + f(n - 1) if n else 0\nprint(f(5000))', /1,000 levels[\s\S]*RecursionError/],
      ['import threading\nthreading.Thread(target=print).start()', /Threads do not work in the local runner/],
      ['import numpy', /only Python's standard library/],
      ['print(a_b)', /NameError/],
      ['while True: pass', /Too slow/],
      [PYTHON, /Passed/],
      ['import sys\nsys.setrecursionlimit(10**6)\ndef f(n):\n    return 1 + f(n - 1) if n else 0\nprint(f(50000))', /got 50000/],
      [PYTHON, /Passed/],
    ];
    for (const [code, expected] of programs) {
      await write(page, code);
      const text = await runAll(page);
      assert.match(text, expected, `${code}\n${text.slice(0, 600)}`);
      assert.doesNotMatch(text, /driver\.py|<exec>|_pyodide/, 'no inner details in messages');
    }
  }],
  ['python: a program cannot reach the GitHub token or the network', async (lab) => {
    await see(await connectGitHub(lab), 'Connected to tester/cses.');
    const page = await lab.open('/problemset/task/31/');
    await pickLanguage(page, 'CPython3');
    await write(page, SPY);
    const text = await runAll(page);
    assert.match(text, /Passed/, text.replace(/\s+/g, ' ').slice(0, 600));
  }],
  ['python: starts again after recursion that breaks it', async ({ open }) => {
    const page = await open('/problemset/task/32/');
    await pickLanguage(page, 'CPython3');
    await write(page, 'import sys\nsys.setrecursionlimit(10**9)\nclass A:\n    def __repr__(self):\n        return repr([self])\nprint(repr(A()))');
    assert.match(await runAll(page), /Python stopped working on this/);
    await write(page, PYTHON);
    assert.match(await runAll(page), /Passed/);
    await write(page, `print(${'-'.repeat(3000)}1)`);
    assert.match(await runAll(page), /Python stopped working on this/);
    await write(page, PYTHON);
    assert.match(await runAll(page), /Passed/);
  }],
  ['both languages keep their own code', async ({ open, openSettings }) => {
    const page = await open('/problemset/task/23/');
    await write(page, SUM);
    await pickLanguage(page, 'CPython3');
    await write(page, PYTHON);
    await page.waitForTimeout(500);
    await page.reload();
    await page.getByLabel('Your code').waitFor();
    assert.equal(await page.getByLabel('Language', { exact: true }).inputValue(), 'CPython3');
    assert.match(await page.locator('.cm-content').innerText(), /print\(a \+ b\)/);
    await pickLanguage(page, 'C++20');
    assert.match(await page.locator('.cm-content').innerText(), /cout<<a\+b/);
    await page.getByLabel('Your code').click();
    await page.keyboard.press('ControlOrMeta+z');
    assert.doesNotMatch(await page.locator('.cm-content').innerText(), /print\(/, 'Undo must not bring back the other language');
    const saved = (await readStorage(await openSettings()))['draft:23'];
    assert.deepEqual([saved.version.slice(0, 1), !!saved.codes.cpp, !!saved.codes.python], ['C', true, true]);
  }],
  ['settings: colours and size change an open page, submit shortcut works', async ({ site, open, openSettings, shot }) => {
    const page = await open('/problemset/task/24/');
    await page.getByLabel('Your code').waitFor();
    const look = () => page.locator('.cm-editor').first().evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).fontSize].join(' '));
    assert.match(await look(), /14px$/);
    const settings = await openSettings();
    await settings.getByLabel('Colours').selectOption('dracula');
    await settings.getByLabel('Font size').selectOption('18');
    await settings.getByLabel('Template language').selectOption('python');
    await write(settings, '# my python template\n', 'Template');
    await settings.getByRole('combobox', { name: 'Language', exact: true }).selectOption('PyPy3');
    await until('the open page changed', async () => (await look()) === 'rgb(40, 42, 54) 18px');
    await shot(settings, 'settings-editor');
    const next = await open('/problemset/task/25/');
    await until('the new template is used', async () => /my python template/.test(await next.locator('.cm-content').innerText()));
    await write(next, PYTHON);
    await next.keyboard.press('ControlOrMeta+Shift+Enter');
    await next.waitForURL(/\/problemset\/result\/\d+/, { timeout: 10_000 });
    assert.deepEqual(site.received, { language: 'Python3', option: 'PyPy3', code: PYTHON });
    await settings.getByRole('combobox', { name: 'Language', exact: true }).selectOption('C++20');
    await settings.getByLabel('Colours').selectOption('auto');
    await settings.getByLabel('Font size').selectOption('14');
    await settings.waitForTimeout(200);
  }],
  ['stress test: C++ code against a slow Python solution', async ({ open }) => {
    const page = await open('/problemset/task/26/');
    await write(page, program('int main(){ int a,b; cin>>a>>b; cout<<(a==b?0:a+b); }'));
    await page.getByRole('tab', { name: 'Stress test' }).click();
    await page.getByLabel('Slow solution: language').selectOption('python');
    await write(page, PYTHON, 'Slow solution');
    await page.getByLabel('Random test generator: language').selectOption('python');
    assert.match(await page.getByLabel('Random test generator', { exact: true }).innerText(), /random\.seed/);
    await write(page, 'import random\nrandom.seed(int(input()))\nprint(random.randint(1, 5), random.randint(1, 5))', 'Random test generator');
    await page.getByRole('button', { name: 'Start stress test' }).click();
    await page.getByText(/^Different on test \d+/).waitFor({ timeout: COMPILE_MS });
  }],
];

await runScenarios('languages', scenarios, true);
