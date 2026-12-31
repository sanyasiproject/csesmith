# CSESmith

A free browser extension that turns the [CSES Problem Set](https://cses.fi/problemset/) into a full practice workspace. It has no server, no account and no AI. CSESmith is not an official CSES product.

![The editor beside a problem, with the other problems and your submissions still in view](docs/editor.png)

## What it does

- **See what is solved at a glance.** Solved problems have a green row and tried ones a yellow row. Buttons above the list show only the solved, tried or untried ones, with a count for each topic beside it.
- **Practise without distraction.** A problem opens alone, as CSES shows it. **Write code** opens the editor beside it, and the other problems of the topic and your submissions stay in view. A setting opens the editor by itself.
- **See your practice.** The Analysis page shows how many problems you solved and how many are left, as numbers and in percent, for each topic. A year graph shows every day you submitted, your streaks, and the months, weekdays and hours you practise most. Select a day to see its submissions with their exact times.
- **Write and run C++ and Python.** The samples are filled in, and you can add your own tests. Your output is compared with the correct one. Each problem keeps its C++ and Python code apart.
- **Submit from the editor.** CSESmith fills CSES's own submit form, so your login stays with CSES.
- **Find your own bugs.** On a failed submission, help opens one step at a time: the smallest failed test, the correct output, your output, then your guess. It tells you if your guess fits the evidence, and never names the bug.
- **Stress test.** Runs your code against a slow solution on random tests, and stops at the first difference. The slow solution can be in the other language.
- **Compare two codes** line by line, for example your last failed try with the accepted one.
- **Save to GitHub** in the folder and with the file name you choose. Each file starts with a link to the problem. Old accepted solutions can be saved in one go.
- **Questions and solutions as PDF.** One solved problem, the solved problems of one topic, or all of them as a book: a cover, a table of contents by topic, with numbered problems, links and page numbers, then each question with every solution and explanation of the CSES Analysis page. Where CSES has no analysis, your latest accepted code is used.
- **Search, sort and star** problems, and see your time per problem. The filters stay in the address, so Back and reload keep them.
- **Your own templates:** up to 100 for each language, added with a **+** button. Type a template's shortcut in the editor and press `Tab` to insert its code.
- **Hide topic names**, because they often give away the solution.
- **Make the editor yours:** eight colour sets, font size, and a start template for each language. `Ctrl/Cmd + Enter` runs all tests and `Ctrl/Cmd + Shift + Enter` submits.

![The problem list with solved and tried rows](docs/list.png)

![The Analysis page](docs/analysis.png)

![Guessing the bug](docs/guess.png)

## Install

1. Run the commands below, or unzip a release file.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and pick the folder `.output/chrome-mv3`.

```bash
npm install
npm run build
```

For Firefox, run `npm run build:firefox`, open `about:debugging#/runtime/this-firefox`, and load `.output/firefox-mv3/manifest.json`.

## Connect GitHub

1. Create a repository for your solutions.
2. Create a [fine-grained token](https://github.com/settings/personal-access-tokens/new). Give it access to **only that repository**, with **Contents: Read and write**, and an expiry date.
3. Click the CSESmith icon, paste both, and press **Save and check**.

## How it works

| Part | Job |
| --- | --- |
| Content script (React) | Draws the interface on cses.fi, inside a shadow DOM so styles do not mix |
| Runner page | A hidden extension page that compiles C++ with Clang and runs Python with Pyodide (both WebAssembly). Programs run in a worker, so an endless loop can be stopped, and they cannot reach the network or your GitHub token |
| Rule engine | Looks at the failed tests and judges a guess with fixed rules |
| Analysis | Reads the times of your submissions once from CSES, keeps them in your browser, and works out days, streaks and topics from them |
| PDF page | Loads the questions and analyses you may see, one problem at a time, keeps only harmless HTML, draws the formulas and counts the pages. Chrome's print window saves the file |
| Background worker | The only part that reads the GitHub token and talks to GitHub |

The first C++ run takes about 15 to 40 seconds while the C++ library is prepared, once for each C++ version. Later runs take a second or two. Python needs a second or two to start.

## How good is the guess check?

`npm run accuracy` plants known bugs in small programs, runs them, and asks the engine to judge every possible guess.

| Result | Tasks used while writing the rules (75 bugs) | Unseen tasks (24 bugs) |
| --- | --- | --- |
| Right guess: "matches" | 40% | 29% |
| Right guess: "possible" | 37% | 46% |
| Right guess: "no sign for or against" | 21% | 21% |
| Right guess wrongly rejected | 0% | 0% |
| Right guess not offered as a choice | 1% | 4% |
| Wrong guess wrongly confirmed | 1% (6 of 405) | 0% (0 of 129) |

The planted bugs are in C++ only; the Python rules have unit tests but were not measured this way. The tasks and the rules have the same author and the unseen set is small, so treat these numbers as a guide.

## Limits

- The editor runs C++ and Python 3. Solutions in other languages can still be saved to GitHub.
- The local runner is not the CSES judge. CSESmith says so when it matters:
  - **C++:** `long` has 32 bits, recursion stops somewhere between 5,000 and 20,000 levels, and `try`/`throw` and `pb_ds` do not work.
  - **Python:** it is about 2 to 3 times slower than normal Python, has only the standard library, and has no threads. PyPy3 code also runs with CPython here; the choice counts when you submit.
- **Analysis:**
  - CSES has no list of all your submissions, so CSESmith opens the Results page of every problem you tried, about one a second. This happens once, and after that only for problems that changed.
  - A failed submission from another computer is noticed when you open that problem. "Load everything again" finds all of them at once.
  - CSES shows Finnish time. CSESmith turns it into your own time zone.
  - It counts the Problem Set only, not contests or courses.
- **PDF:**
  - It covers solved problems only, because CSES shows the analysis only after you solved a problem.
  - A topic has the same colour in every PDF. Questions are always blue and solutions always green.
  - The first PDF of all problems takes about a second for each problem. Later ones use what this browser kept, for 30 days.
  - Questions and analyses belong to CSES (CC BY-NC-SA 4.0): keep the credit, and do not sell them.
- If CSES changes its pages, the selectors in `src/cses/constants.ts` need an update.

## Tests

```bash
npm run typecheck
npm test
npm run build
npm run test:browser
npm run accuracy
```

The browser tests use made-up pages, and the test browser cannot reach cses.fi or GitHub.

## Licence

[MIT](LICENSE). Other people's work is listed in [THIRD_PARTY.md](THIRD_PARTY.md). See also [PRIVACY.md](PRIVACY.md).
