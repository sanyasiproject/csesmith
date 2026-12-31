import { STARTUP_GRACE_MS } from './constants';
import CompileWorker from './compile.worker?worker';
import RunWorker from './run.worker?worker';
import type { CompileOutcome, CompileReply, CompileRequest, RunnerRequest, RunOutcome, RunRequest, Slot } from './types';

// Lives in the extension's own page. A program that never ends is stopped by closing its worker.
export class RunnerHost {
  private readonly programs = new Map<Slot, WebAssembly.Module>();
  private compiler: Worker | null = null;
  private runner: Worker | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly onStatus: (text: string) => void) {}

  handle(request: RunnerRequest): Promise<CompileOutcome | RunOutcome> {
    const next = this.queue.then((): Promise<CompileOutcome | RunOutcome> => (request.op === 'compile' ? this.compile(request) : this.run(request)));
    this.queue = next.catch(() => undefined);
    return next;
  }

  private async compile({ slot, code, standard }: CompileRequest): Promise<CompileOutcome> {
    if (!this.compiler) this.onStatus('Loading the C++ compiler…');
    const worker = (this.compiler ??= new CompileWorker());
    const { program, message } = await new Promise<Extract<CompileReply, { type: 'done' }>>((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<CompileReply>) => (data.type === 'status' ? this.onStatus(data.text) : resolve(data));
      worker.onerror = () => {
        this.compiler = null;
        reject(new Error('The C++ compiler could not start. Reload the page and try again.'));
      };
      worker.postMessage({ code, standard });
    });
    this.programs.delete(slot);
    if (program) this.programs.set(slot, await WebAssembly.compile(program as BufferSource));
    return { isOk: !!program, message };
  }

  private async run({ slot, input, timeLimitMs }: RunRequest): Promise<RunOutcome> {
    const program = this.programs.get(slot);
    if (!program) throw new Error('Compile the code first.');
    const worker = (this.runner ??= await this.startRunner());
    return new Promise((resolve) => {
      const stop = (outcome: RunOutcome) => {
        clearTimeout(timer);
        resolve(outcome);
      };
      const timer = setTimeout(() => {
        worker.terminate();
        this.runner = null;
        stop({ status: 'timeout', output: '', errorOutput: '', message: `Stopped after ${timeLimitMs / 1000} seconds.`, timeMs: timeLimitMs });
      }, timeLimitMs);
      worker.onmessage = ({ data }: MessageEvent<RunOutcome>) => stop(data);
      worker.onerror = (event) => stop({ status: 'crash', output: '', errorOutput: '', message: event.message || 'The program crashed.', timeMs: 0 });
      worker.postMessage({ program, input });
    });
  }

  private startRunner(): Promise<Worker> {
    const worker = new RunWorker();
    return new Promise((resolve) => {
      worker.onmessage = () => resolve(worker);
      setTimeout(() => resolve(worker), STARTUP_GRACE_MS);
    });
  }
}
