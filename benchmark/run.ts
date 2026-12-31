import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestResult, Verdict } from '../src/cses/types';
import { GUESSES } from '../src/engine/constants';
import { judgeGuess } from '../src/engine/judge';
import { findBugs } from '../src/engine/rules';
import { sameOutput } from '../src/engine/tokens';
import type { BugType, FailedCase, Judgement } from '../src/engine/types';
import { chooseTests } from '../src/ui/result/failedCases';
import { TASKS } from './tasks';
import type { BenchmarkTask, PlantedBug, Random } from './types';
import { UNSEEN_TASKS } from './unseenTasks';

interface Ran {
  verdict: Verdict;
  output: string;
}

interface Measured {
  task: string;
  bug: BugType;
  verdict: Verdict | null;
  judgements: Partial<Record<BugType, Judgement>>;
}

const WORKERS = 5;
const TIME_LIMIT_MS = 1000;
const WARM_UP_MS = 1500;
const CORRECT_LIMIT_MS = 10_000;
const MAX_OUTPUT = 20_000_000;
const PREVIEW = 300;
const SMALL_INPUT = 1000;
const SIZES = [1, 2, 3, 5, 5, 8, 30, 200, 3000, 100_000];
const FLAGS = ['-std=c++20', '-O2', '-w', '-fwrapv', '-fsanitize=integer-divide-by-zero', '-fsanitize-trap=integer-divide-by-zero'];
const HEADERS = ['algorithm', 'cmath', 'iostream', 'map', 'numeric', 'queue', 'set', 'string', 'vector'];

// Repeatable random numbers, so every run measures the same thing.
function makeRandom(seed: number): Random {
  let state = seed;
  return (low, high) => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return low + Math.floor((((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * (high - low + 1));
  };
}

function execute(command: string, args: string[], input: string, limitMs: number): Promise<Ran> {
  return new Promise((resolve) => {
    // The system's own limit stops an endless program even when this script was closed.
    const limited = `ulimit -t ${Math.ceil(limitMs / 1000) + 1}; exec "$0" "$@"`;
    const child = spawn('/bin/sh', ['-c', limited, command, ...args], { stdio: ['pipe', 'pipe', 'ignore'] });
    const chunks: Buffer[] = [];
    let size = 0;
    let isLate = false;
    const timer = setTimeout(() => {
      isLate = true;
      child.kill('SIGKILL');
    }, limitMs);
    child.stdin.on('error', () => undefined);
    child.stdout.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size <= MAX_OUTPUT) chunks.push(chunk);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ verdict: isLate ? 'time-limit' : code === 0 ? 'accepted' : 'runtime-error', output: Buffer.concat(chunks).toString() });
    });
    child.stdin.end(input);
  });
}

// A busy computer can delay a quick program, so a timeout on a small input is checked twice.
async function executeFairly(program: string, input: string): Promise<Ran> {
  const first = await execute(program, [], input, TIME_LIMIT_MS);
  return first.verdict === 'time-limit' && input.length < SMALL_INPUT ? execute(program, [], input, TIME_LIMIT_MS) : first;
}

async function build(folder: string, name: string, code: string): Promise<string> {
  const source = join(folder, `${name}.cpp`);
  const program = join(folder, name);
  await writeFile(source, code);
  const { verdict } = await execute('clang++', [...FLAGS, '-include', join(folder, 'all.h'), source, '-o', program], '', 60_000);
  if (verdict !== 'accepted') throw new Error(`Could not compile ${name}`);
  // macOS checks a new program on its first start, which must not count as slow code.
  await execute(program, [], '', WARM_UP_MS);
  return program;
}

function plant(task: BenchmarkTask, [, find, replace]: PlantedBug): string {
  const places = task.code.split(find).length - 1;
  if (places !== 1) throw new Error(`${task.name}: "${find}" is in the code ${places} times, not once`);
  return task.code.replace(find, () => replace);
}

async function measure(program: string, code: string, task: BenchmarkTask, bug: BugType, inputs: string[], expected: string[]): Promise<Measured> {
  const cases: FailedCase[] = [];
  for (const [index, input] of inputs.entries()) {
    const { verdict, output } = await executeFairly(program, input);
    const right = expected[index] ?? '';
    cases.push({ verdict: verdict === 'accepted' && !sameOutput(right, output) ? 'wrong-answer' : verdict, input, expected: right, actual: verdict === 'time-limit' ? '' : output });
  }
  const failed = cases.flatMap((item, index): TestResult[] =>
    item.verdict === 'accepted' ? [] : [{ number: index + 1, verdict: item.verdict, inputPreview: item.input.length > PREVIEW ? `${item.input.slice(0, PREVIEW)}...` : item.input, inputUrl: '', expectedUrl: '', actualUrl: '' }],
  );
  const chosen = chooseTests(failed).flatMap((test) => cases[test.number - 1] ?? []);
  const verdict = chosen[0]?.verdict;
  if (!verdict) return { task: task.name, bug, verdict: null, judgements: {} };
  const findings = findBugs({ verdict, cases: chosen, failedTests: failed.length, totalTests: inputs.length, code, language: 'cpp' });
  const judgements = Object.fromEntries((GUESSES[verdict] ?? []).map((guess) => [guess, judgeGuess(guess, findings)]));
  return { task: task.name, bug, verdict, judgements };
}

function report(title: string, all: Measured[]): void {
  const found = all.filter((item) => item.verdict !== null);
  const right = (answer: Judgement | undefined) => found.filter((item) => item.judgements[item.bug] === answer);
  const wrongGuesses = found.flatMap((item) => Object.entries(item.judgements).filter(([guess]) => guess !== item.bug));
  const wronglyConfirmed = wrongGuesses.filter(([, answer]) => answer === 'match');
  const show = (part: number, total: number) => `${part} of ${total} (${Math.round((part / total) * 100)}%)`;
  console.log(`\n${title}: ${all.length} planted bugs, ${all.length - found.length} never failed a test and are left out.`);
  console.log(`  Right guess: "matches"         ${show(right('match').length, found.length)}`);
  console.log(`  Right guess: "possible"        ${show(right('possible').length, found.length)}`);
  console.log(`  Right guess: "no sign"         ${show(right('unknown').length, found.length)}`);
  console.log(`  Right guess: wrongly rejected  ${show(right('no-match').length, found.length)}`);
  console.log(`  Right guess: not in the list   ${show(right(undefined).length, found.length)}`);
  console.log(`  Wrong guess: wrongly confirmed ${show(wronglyConfirmed.length, wrongGuesses.length)}`);
  if (!process.argv.includes('--details')) return;
  for (const item of [...right('no-match'), ...right(undefined)]) console.log(`  - ${item.task}: ${item.bug} (${item.verdict}) → ${item.judgements[item.bug] ?? 'not in the list'}`);
}

const folder = await mkdtemp(join(tmpdir(), 'csesmith-benchmark-'));
try {
  await writeFile(join(folder, 'all.h'), ['#pragma once', ...HEADERS.map((name) => `#include <${name}>`)].join('\n'));
  await execute('clang++', [...FLAGS, '-x', 'c++-header', join(folder, 'all.h'), '-o', join(folder, 'all.h.pch')], '', 60_000);
  const jobs = [...TASKS, ...UNSEEN_TASKS].flatMap((task, taskIndex) => {
    const random = makeRandom(taskIndex + 1);
    const inputs = SIZES.map((size) => task.makeInput(random, size));
    let answers: Promise<string[]> | null = null;
    const solve = async (): Promise<string[]> => {
      const program = await build(folder, `task${taskIndex}`, task.code);
      const outputs: string[] = [];
      for (const input of inputs) {
        const { verdict, output } = await execute(program, [], input, CORRECT_LIMIT_MS);
        if (verdict !== 'accepted') throw new Error(`${task.name}: the correct code failed (${verdict})`);
        outputs.push(output);
      }
      return outputs;
    };
    return task.bugs.map((planted, bugIndex) => async () => {
      const expected = await (answers ??= solve());
      const code = plant(task, planted);
      const program = await build(folder, `task${taskIndex}-bug${bugIndex}`, code);
      return measure(program, code, task, planted[0], inputs, expected);
    });
  });
  const all: Measured[] = [];
  const work = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) all.push(await job());
  };
  await Promise.all(Array.from({ length: WORKERS }, work));

  const unseen = new Set(UNSEEN_TASKS.map((task) => task.name));
  report('Tasks used while writing the rules', all.filter((item) => !unseen.has(item.task)));
  report('Unseen tasks (the fair result)', all.filter((item) => unseen.has(item.task)));
} finally {
  await rm(folder, { recursive: true, force: true });
}
