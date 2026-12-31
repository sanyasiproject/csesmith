import { ConsoleStdout, File, OpenFile, WASI, WASIProcExit } from '@bjorn3/browser_wasi_shim';
import { OutputCollector } from './OutputCollector';
import type { RunJob, RunOutcome, WorkerReply } from './types';

type Start = () => Promise<void>;
type WasiInstance = Parameters<WASI['start']>[0];

const { promising } = WebAssembly as unknown as { promising?: (start: unknown) => Start };

function explainCrash(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/call stack/i.test(message)) return 'The recursion is too deep for the browser (about 10,000 levels). CSES allows much more, so this may still pass there.';
  if (/out of bounds/i.test(message)) return 'The program used memory outside its arrays.';
  if (/divide|remainder/i.test(message)) return 'The program divided by zero.';
  if (/unreachable/i.test(message)) return 'The program stopped itself, for example through a failed assert.';
  return message;
}

async function execute({ program, input }: RunJob): Promise<WorkerReply<RunOutcome>> {
  const output = new OutputCollector();
  const errors = new OutputCollector();
  const wasi = new WASI([], [], [new OpenFile(new File(new TextEncoder().encode(input))), new ConsoleStdout((bytes) => output.add(bytes)), new ConsoleStdout((bytes) => errors.add(bytes))]);
  const instance = await WebAssembly.instantiate(program, { wasi_snapshot_preview1: wasi.wasiImport });
  const started = performance.now();
  let message = '';
  try {
    // A promising call runs on its own stack, which allows deeper recursion.
    if (promising) {
      wasi.inst = instance as unknown as typeof wasi.inst;
      await promising(instance.exports._start)();
    } else {
      const code = wasi.start(instance as unknown as WasiInstance);
      if (code !== 0) message = `The program ended with exit code ${code}.`;
    }
  } catch (error) {
    if (!(error instanceof WASIProcExit)) message = explainCrash(error);
    else if (error.code !== 0) message = `The program ended with exit code ${error.code}.`;
  }
  const timeMs = Math.round(performance.now() - started);
  return { status: message ? 'crash' : 'ok', output: output.text(), errorOutput: errors.text(), message, timeMs, isBroken: false };
}

self.onmessage = async ({ data }: MessageEvent<RunJob>) => self.postMessage(await execute(data));
self.postMessage('ready');
