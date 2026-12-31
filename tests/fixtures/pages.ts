// Made-up pages in the layout of cses.fi, so tests need no login and no real test data.
export interface FakeTest {
  verdict: string;
  input: string;
  expected: string;
  actual: string;
}

export interface FakeLink {
  id: string;
  score: string;
  // As CSES prints it: Finnish time.
  time: string;
}

const page = (title: string, body: string, { loggedIn = true, tabs = '' } = {}): string => `<!DOCTYPE html><html><head><title>CSES - ${title}</title>
<script type="application/json" id="darkmode-enabled">false</script>
<link rel="stylesheet" type="text/css" href="/cses.css" id="styles"><link rel="stylesheet alternate" type="text/css" href="/cses-dark.css" id="styles-dark"></head>
<body class="with-sidebar norm-width"><div class="header"><div><a href="/" class="logo">CSES</a><div class="controls">
<a class="account" href="${loggedIn ? '/user/1' : '/login'}">${loggedIn ? 'tester' : 'Login'}</a></div></div></div>
<div class="skeleton"><div class="navigation"><div class="title-block"><h3><a href="/problemset/list/">CSES Problem Set</a></h3><h1>${title}</h1>
<ul class="nav">${tabs}</ul></div></div><div class="content-wrapper">${body}</div></div></body></html>`;

const submissionLinks = (submissions: FakeLink[]): string =>
  submissions.map(({ id, score, time }) => `<a href="/problemset/result/${id}/">${time} <span class="task-score icon ${score}"></span></a>`).join('');

const sidebar = (current: string, submissions: FakeLink[]): string => `<div class="nav sidebar"><h4>Introductory Problems</h4>
<a class="current" href="/problemset/task/${current}">Sum Task<span class="task-score icon ${submissions.some(({ score }) => score === 'full') ? 'full' : submissions.length ? 'zero' : ''}"></span></a>
<a href="/problemset/task/1083">Missing Number<span class="task-score icon "></span></a><hr/><h4>Your submissions</h4>
${submissionLinks(submissions)}</div>`;

export const taskPage = (id: string, submissions: FakeLink[] = [], loggedIn = true): string =>
  page(
    'Sum Task',
    `<div class="content"><ul class="task-constraints"><li><b>Time limit:</b> 1.00 s</li><li><b>Memory limit:</b> 512 MB</li></ul>
<div class="md"><p>You are given two integers. Print their sum.</p><h1 id="input">Input</h1><p>Two integers.</p><h1 id="output">Output</h1><p>Their sum.</p>
<h1 id="example">Example</h1><p>Input:</p><pre>2 3
</pre><p>Output:</p><pre>5
</pre></div></div>${sidebar(id, submissions)}`,
    { loggedIn, tabs: `<li><a href="/problemset/task/${id}/" class="current">Task</a></li><li><a href="/problemset/submit/${id}/">Submit</a></li>` },
  );

// Another question in the same page.
export const withQuestion = (html: string, question: string): string => html.replace(/<div class="md">[\s\S]*?<\/div>/, () => `<div class="md">${question}</div>`);

// The "Analysis" tab of a solved problem. CSES leaves the text empty when there is none.
export const modelPage = (id: string, analysis: string, submissions: FakeLink[]): string =>
  page('Sum Task', `<div class="content"><link rel="stylesheet" href="/lib/katex/katex.min.css"><script>window.fromCses = 1</script><style>.x{}</style><div class="md">${analysis}</div></div>${sidebar(id, submissions)}`);

export const listPage = (scores: Record<string, string>, loggedIn = true): string => {
  const item = (id: string, name: string, solved: number, tried: number) =>
    `<li class="task"><a href="/problemset/task/${id}">${name}</a><span class="detail">${solved} / ${tried}</span> <span class="task-score icon ${scores[id] ?? ''}"></span></li>`;
  return page(
    'CSES Problem Set',
    `<div class="content"><h2>General</h2><ul class="task-list"><li class="link"><a href="/problemset/text/2433">Introduction</a></li></ul>
<h2>Introductory Problems</h2><ul class="task-list">${item('1068', 'Weird Algorithm', 1000, 1100)}${item('1083', 'Missing Number', 900, 1000)}${item('1069', 'Repetitions', 800, 810)}</ul>
<h2>Dynamic Programming</h2><ul class="task-list">${item('1633', 'Dice Combinations', 500, 700)}${item('1634', 'Minimizing Coins', 400, 600)}</ul>
<h2>Graph Algorithms</h2><ul class="task-list">${item('1192', 'Counting Rooms', 300, 310)}</ul></div>`,
    { loggedIn },
  );
};

const verdictClass: Record<string, string> = { ACCEPTED: 'ac', 'WRONG ANSWER': 'wa', 'TIME LIMIT EXCEEDED': 'tle', 'RUNTIME ERROR': 'rte' };

const escape = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export const resultPage = (id: string, taskId: string, verdict: string, code: string, tests: FakeTest[], submissions: FakeLink[]): string => {
  const file = (kind: number, test: number, label: string, value: string) => `<table class="wide"><thead><tr><th>${label}
<span class="samp-actions"><a class="view" href="/view/${kind}/${id}${test}">view</a><a class="save" href="/save/${kind}/${id}${test}">save</a></span></th></tr></thead>
<tbody><tr><td><samp>${escape(value.slice(0, 200))}</samp></td></tr></tbody></table>`;
  return page(
    'Sum Task',
    `<div class="content"><table class="summary-table"><colgroup><col><col></colgroup><tr><td>Task:</td><td><a href="/problemset/task/${taskId}">Sum Task</a></td></tr>
<tr><td>Sender:</td><td><a href="/user/1">tester</a></td></tr><tr><td>Submission time:</td><td>2026-12-01 10:00:00 +0200</td></tr>
<tr><td>Language:</td><td>C++ (C++20)</td></tr><tr><td>Status:</td><td id="status">READY</td></tr>
<tr><td>Result:</td><td><span class="inline-score verdict ${verdictClass[verdict] ?? ''}">${verdict}</span></td></tr></table>
<div class="closeable"><h3 class="caption close-trigger">Test results</h3><div><table class="narrow"><thead><tr><th>test</th><th>verdict</th><th>time</th></tr></thead><tbody>
${tests.map((test, i) => `<tr><td>#${i + 1}</td><td class="verdict ${verdictClass[test.verdict] ?? ''}">${test.verdict}</td><td>0.00 s</td><td><a class="details-link" href="#test${i + 1}">details</a></td></tr>`).join('')}
</tbody></table></div></div><div class="closeable"><h3 class="caption close-trigger">Code</h3><div><pre class="prettyprint linenums">${escape(code)}</pre></div></div>
<div class="closeable" id="details"><h3 class="caption close-trigger">Test details</h3><div>${tests
      .map((test, i) => `<h4 id="test${i + 1}">Test ${i + 1}</h4><p><b>Verdict:</b> <span class="verdict">${test.verdict}</span></p>
${file(1, i + 1, 'input', test.input)}${file(2, i + 1, 'correct output', test.expected)}${file(3, i + 1, 'user output', test.actual)}`)
      .join('')}</div></div></div>${sidebar(taskId, submissions)}`,
  );
};

// Without login CSES has no submit page at all, only this one with status 404.
export const notFoundPage = (): string => page('CSES', '<div class="content">Not Found</div>', { loggedIn: false });

export const submitPage = (id: string): string =>
  page(
    'Sum Task',
    `<div class="content"><form action="/course/send.php" method="post" enctype="multipart/form-data"><input type="hidden" name="csrf_token" value="test-token">
<p>Task: Sum Task<input type="hidden" name="task" value="${id}"></p><p>Code: <input type="file" name="file"></p>
<p>Language: <select name="lang" id="lang"><option value="">?</option><option value="C">C</option><option value="C++">C++</option><option value="Python3">Python3</option></select>
<span id="optionInput" style="display:none">Option: <select name="option" id="option" disabled></select></span></p><p><input type="submit" value="Submit"></p>
<input type="hidden" name="type" value="course"><input type="hidden" name="target" value="problemset"></form>
<script>var options={"C++":["C++11","C++17","C++20","C++23"],"Python3":["CPython3","PyPy3"]};function checkSelects(){var o=document.getElementById("option"),l=document.getElementById("lang");
if(l.value in options){o.innerHTML="";options[l.value].forEach(function(v){var e=document.createElement("option");e.text=v;o.add(e)});o.value=l.value=="C++"?"C++20":"PyPy3";document.getElementById("optionInput").style.display="";o.disabled=false}else{o.disabled=true}}
window.addEventListener("load",function(){checkSelects();document.getElementById("lang").addEventListener("change",checkSelects)});</script></div>`,
  );

// The "Results" tab of a problem. The real one was only seen with a single page; further pages follow its links.
export const viewPage = (taskId: string, submissions: FakeLink[], current: number, pageSize: number, loggedIn = true): string => {
  const pages = Math.ceil(submissions.length / pageSize);
  const link = (name: string, number: number, text: string) => `<a class="${name}"${number > 0 && number <= pages ? ` href="https://cses.fi/problemset/view/${taskId}/${number}"` : ''}>${text}</a>`;
  const numbers = Array.from({ length: pages }, (_, index) => link(index + 1 === current ? 'current' : '', index + 1, String(index + 1))).join('');
  const rows = submissions.slice((current - 1) * pageSize, current * pageSize).map(({ id, score, time }) => `<tr><td>${time}</td><td>C++</td><td>0.01 s</td><td>200 ch.</td>
<td class="task-score icon ${score}"></td><td><a class="details-link" href="https://cses.fi/problemset/result/${id}/">details</a></td></tr>`);
  const table = `<div class="pager wide">${link('prev', current - 1, '&lt;')}${numbers}${link('next', current + 1, '&gt;')}</div>
<table class="wide"><thead><tr><th>time</th><th>lang</th><th>code time</th><th>code size</th><th>result</th><th></th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
  return page(
    'Sum Task',
    `<div class="content">${loggedIn ? `<p>Number of submissions: ${submissions.length}</p>${submissions.length ? table : ''}` : '<p>Please login to see this page.</p>'}</div>${sidebar(taskId, submissions)}`,
    { loggedIn },
  );
};

// Puts a login, results and submissions into a real public problem page.
export const fillTask = (html: string, id: string, scores: Record<string, string>, submissions: FakeLink[]): string =>
  html
    .replaceAll('.css?1', '.css')
    .replace('logo.png?1', 'logo.png')
    .replace('href="/login">Login', 'href="/user/1">tester')
    .replace('<li><a href="/problemset/stats/', `<li><a href="/problemset/submit/${id}/">Submit</a></li>\n<li><a href="/problemset/view/${id}/">Results</a></li>\n<li><a href="/problemset/stats/`)
    .replace(/(href="\/problemset\/task\/(\d+)">[^<]*<span class="task-score icon )/g, (_, start: string, task: string) => `${start}${scores[task] ?? ''}`)
    .replace('<h4>Your submissions</h4>', `<h4>Your submissions</h4>${submissionLinks(submissions)}`);

// Puts results into the real public list of problems.
export const fillList = (html: string, scores: Record<string, string>): string =>
  html
    .replaceAll('.css?1', '.css')
    .replace(/(<a class="account" href=")\/login(">)Login/, '$1/user/1$2tester')
    .replace(/(\/problemset\/task\/(\d+)">.*?class="task-score icon )/g, (_, start: string, id: string) => `${start}${scores[id] ?? ''}`);
