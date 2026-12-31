# CSESmith

A free browser extension that turns the [CSES Problem Set](https://cses.fi/problemset/) into a full practice workspace. It has no server, no account and no AI. CSESmith is not an official CSES product.

![Editor beside a problem](docs/editor.png)

## What it does

- **Write and run C++ beside the problem.** The samples are filled in, and you can add your own tests. Your output is compared with the correct one.
- **Submit from the editor.** CSESmith fills CSES's own submit form, so your login stays with CSES.
- **Find your own bugs.** On a failed submission, help opens one step at a time: the smallest failed test, the correct output, your output, then your guess. It tells you if your guess fits the evidence, and never names the bug.
- **Stress test.** Runs your code against a slow solution on random tests, and stops at the first difference.
- **Compare two codes** line by line, for example your last failed try with the accepted one.
- **Save to GitHub** in the folder and with the file name you choose. Each file starts with a link to the problem. Old accepted solutions can be saved in one go.
- **Search, filter, sort and star** problems, and see your progress, your time per problem and your weak areas.
- **Hide topic names**, because they often give away the solution.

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
| Runner page | A hidden extension page that compiles C++ with Clang (WebAssembly) and runs it in a worker, so an endless loop can be stopped |
| Rule engine | Looks at the failed tests and judges a guess with fixed rules |
| Background worker | The only part that reads the GitHub token and talks to GitHub |

The first run takes about 15 to 40 seconds while the C++ library is prepared. Later runs take a second or two.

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

The tasks and the rules have the same author and the unseen set is small, so treat these numbers as a guide.

## Limits

- The editor runs C++ only. Solutions in other languages can still be saved to GitHub.
- The local runner is not the CSES judge. `long` has 32 bits, recursion stops somewhere between 5,000 and 20,000 levels, and `try`/`throw` and `pb_ds` do not work. CSESmith says so when it matters.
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
