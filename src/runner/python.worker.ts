import type { PyodideInterface, loadPyodide } from 'pyodide';
import { PYTHON_NOTES, TAKEN_FROM_PYTHON } from './constants';
import { OutputCollector } from './OutputCollector';
import driver from './python/driver.py?raw';
import type { CompileOutcome, PythonJob, RunOutcome, WorkerReply } from './types';

interface Driver {
  check: (code: string) => string;
  run: (code: string) => string;
}

interface Python {
  core: PyodideInterface;
  driver: Driver;
}

const FOLDER = new URL('/vendor/python/', self.location.origin).href;

// Runs before any program does. Python does not start at all when something is still within reach.
function lockDown(): void {
  for (let scope: object | null = self; scope; scope = Object.getPrototypeOf(scope) as object | null) {
    for (const name of TAKEN_FROM_PYTHON) Reflect.deleteProperty(scope, name);
  }
  const left = TAKEN_FROM_PYTHON.filter((name) => name in self);
  if (left.length > 0) throw new Error(`This browser does not let CSESmith switch off: ${left.join(', ')}.`);
}

// Python is a separate file of 14 MB, so it is loaded by address instead of being bundled.
async function start(): Promise<Python> {
  const { loadPyodide: load } = (await import(/* @vite-ignore */ `${FOLDER}pyodide.mjs`)) as { loadPyodide: typeof loadPyodide };
  const core = await load({ indexURL: FOLDER });
  core.runPython(driver);
  lockDown();
  return { core, driver: { check: core.globals.get('check'), run: core.globals.get('run') } };
}

const python = start();

function withNote(message: string): string {
  const note = PYTHON_NOTES.find(([pattern]) => pattern.test(message))?.[1];
  return note ? `${note}\n\n${message}` : message;
}

// Python itself broke, usually from recursion that is too deep, so the next program needs a new worker.
const explainBreak = (error: unknown): string => `Python stopped working on this. The recursion may be too deep for the browser. (${String(error).slice(0, 200)})`;

async function check(code: string): Promise<WorkerReply<CompileOutcome>> {
  const { driver: program } = await python;
  try {
    const message = program.check(code);
    return { isOk: message === '', message, isBroken: false };
  } catch (error) {
    return { isOk: false, message: explainBreak(error), isBroken: true };
  }
}

async function run(code: string, input: string): Promise<WorkerReply<RunOutcome>> {
  const { core, driver: program } = await python;
  const output = new OutputCollector();
  const errors = new OutputCollector();
  const bytes = new TextEncoder().encode(input);
  let position = 0;
  const read = (target: Uint8Array): number => {
    const part = bytes.subarray(position, position + target.length);
    target.set(part);
    position += part.length;
    return part.length;
  };
  const writer = (collector: OutputCollector) => (part: Uint8Array): number => {
    collector.add(part);
    return part.length;
  };
  // Setting the streams again also reopens an input that the last program closed.
  core.setStdin({ read });
  core.setStdout({ write: writer(output) });
  core.setStderr({ write: writer(errors) });
  const started = performance.now();
  let message: string;
  let isBroken = false;
  try {
    message = withNote(program.run(code));
  } catch (error) {
    message = explainBreak(error);
    isBroken = true;
  }
  return { status: message ? 'crash' : 'ok', output: output.text(), errorOutput: errors.text(), message, timeMs: Math.round(performance.now() - started), isBroken };
}

self.onmessage = async ({ data }: MessageEvent<PythonJob>) => self.postMessage(data.op === 'check' ? await check(data.code) : await run(data.code, data.input));

python.then(
  () => self.postMessage({ isReady: true, error: '' }),
  (error: unknown) => self.postMessage({ isReady: false, error: String(error) }),
);
