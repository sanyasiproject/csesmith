import { languageOf } from '../languages/helpers';
import { STARTUP_GRACE_MS } from './constants';
import CompileWorker from './compile.worker?worker';
import PythonWorker from './python.worker?worker';
import RunWorker from './run.worker?worker';
import type { CompileOutcome, CompileReply, CompileRequest, Program, PythonJob, PythonReady, RunnerRequest, RunOutcome, RunRequest, Slot, WorkerReply } from './types';

const crash = (message: string): RunOutcome => ({ status: 'crash', output: '', errorOutput: '', message, timeMs: 0 });

// Lives in the extension's own page. A program that never ends is stopped by closing its worker.
export class RunnerHost {
  private readonly programs = new Map<Slot, Program>();
  private readonly runners = new Map<Program['language'], Worker>();
  private compiler: Worker | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly onStatus: (text: string) => void) {}

  handle(request: RunnerRequest): Promise<CompileOutcome | RunOutcome> {
    const next = this.queue.then((): Promise<CompileOutcome | RunOutcome> => (request.op === 'compile' ? this.compile(request) : this.run(request)));
    this.queue = next.catch(() => undefined);
    return next;
  }

  private compile(request: CompileRequest): Promise<CompileOutcome> {
    this.programs.delete(request.slot);
    return languageOf(request.version) === 'python' ? this.checkPython(request) : this.compileCpp(request);
  }

  private async checkPython({ slot, code }: CompileRequest): Promise<CompileOutcome> {
    const worker = await this.runnerOf('python');
    const outcome = await new Promise<WorkerReply<CompileOutcome>>((resolve) => {
      worker.onmessage = ({ data }: MessageEvent<WorkerReply<CompileOutcome>>) => resolve(data);
      worker.postMessage({ op: 'check', code } satisfies PythonJob);
    });
    if (outcome.isBroken) this.drop('python');
    if (outcome.isOk) this.programs.set(slot, { language: 'python', code });
    return outcome;
  }

  private async compileCpp({ slot, code, version }: CompileRequest): Promise<CompileOutcome> {
    if (!this.compiler) this.onStatus('Loading the C++ compiler…');
    const worker = (this.compiler ??= new CompileWorker());
    const { program, message } = await new Promise<Extract<CompileReply, { type: 'done' }>>((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<CompileReply>) => (data.type === 'status' ? this.onStatus(data.text) : resolve(data));
      worker.onerror = () => {
        this.compiler = null;
        reject(new Error('The C++ compiler could not start. Reload the page and try again.'));
      };
      worker.postMessage({ code, version });
    });
    if (program) this.programs.set(slot, { language: 'cpp', module: await WebAssembly.compile(program as BufferSource) });
    return { isOk: !!program, message };
  }

  private async run({ slot, input, timeLimitMs }: RunRequest): Promise<RunOutcome> {
    const program = this.programs.get(slot);
    if (!program) throw new Error('Compile the code first.');
    const worker = await this.runnerOf(program.language);
    return new Promise((resolve) => {
      const stop = (outcome: RunOutcome) => {
        clearTimeout(timer);
        resolve(outcome);
      };
      const timer = setTimeout(() => {
        this.drop(program.language);
        stop({ status: 'timeout', output: '', errorOutput: '', message: `Stopped after ${timeLimitMs / 1000} seconds.`, timeMs: timeLimitMs });
      }, timeLimitMs);
      worker.onmessage = ({ data }: MessageEvent<WorkerReply<RunOutcome>>) => {
        if (data.isBroken) this.drop(program.language);
        stop(data);
      };
      worker.onerror = (event) => stop(crash(event.message || 'The program crashed.'));
      worker.postMessage(program.language === 'cpp' ? { program: program.module, input } : ({ op: 'run', code: program.code, input } satisfies PythonJob));
    });
  }

  private drop(language: Program['language']): void {
    this.runners.get(language)?.terminate();
    this.runners.delete(language);
  }

  private async runnerOf(language: Program['language']): Promise<Worker> {
    const running = this.runners.get(language);
    if (running) return running;
    const worker = await (language === 'cpp' ? this.startCpp() : this.startPython());
    this.runners.set(language, worker);
    return worker;
  }

  private startCpp(): Promise<Worker> {
    const worker = new RunWorker();
    return new Promise((resolve) => {
      worker.onmessage = () => resolve(worker);
      setTimeout(() => resolve(worker), STARTUP_GRACE_MS);
    });
  }

  private startPython(): Promise<Worker> {
    this.onStatus('Loading Python…');
    const worker = new PythonWorker();
    return new Promise((resolve, reject) => {
      const fail = (reason: string) => reject(new Error(`Python could not start. Reload the page and try again. (${reason})`));
      worker.onmessage = ({ data }: MessageEvent<PythonReady>) => (data.isReady ? resolve(worker) : fail(data.error));
      worker.onerror = (event) => fail(event.message);
    });
  }
}
