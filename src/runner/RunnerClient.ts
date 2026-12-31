import { browser } from 'wxt/browser';
import type { CppStandard } from '../storage/types';
import { CHANNEL } from './constants';
import type { CompileOutcome, ReplyMessage, RequestMessage, RunnerRequest, RunOutcome, Slot } from './types';

// Talks to the hidden extension page that compiles and runs code.
export class RunnerClient {
  private readonly waiting = new Map<number, (result: CompileOutcome | RunOutcome) => void>();
  private readonly origin = new URL(browser.runtime.getURL('/runner.html')).origin;
  private frame: HTMLIFrameElement | null = null;
  private ready: Promise<void> | null = null;
  private nextId = 1;

  constructor(private readonly onStatus: (text: string) => void) {}

  compile(slot: Slot, code: string, standard: CppStandard): Promise<CompileOutcome> {
    return this.send({ op: 'compile', slot, code, standard }) as Promise<CompileOutcome>;
  }

  run(slot: Slot, input: string, timeLimitMs: number): Promise<RunOutcome> {
    return this.send({ op: 'run', slot, input, timeLimitMs }) as Promise<RunOutcome>;
  }

  close(): void {
    window.removeEventListener('message', this.receive);
    this.frame?.remove();
    this.frame = null;
    this.ready = null;
  }

  private async send(request: RunnerRequest): Promise<CompileOutcome | RunOutcome> {
    await (this.ready ??= this.open());
    const id = this.nextId++;
    const message: RequestMessage = { channel: CHANNEL, id, request };
    return new Promise((resolve) => {
      this.waiting.set(id, resolve);
      this.frame?.contentWindow?.postMessage(message, this.origin);
    });
  }

  private open(): Promise<void> {
    window.addEventListener('message', this.receive);
    const frame = document.createElement('iframe');
    frame.src = browser.runtime.getURL('/runner.html');
    frame.title = 'CSESmith runner';
    frame.style.display = 'none';
    this.frame = frame;
    return new Promise((resolve) => {
      this.onReady = resolve;
      document.documentElement.append(frame);
    });
  }

  private onReady: () => void = () => {};

  private readonly receive = ({ data, origin, source }: MessageEvent<ReplyMessage>): void => {
    if (origin !== this.origin || source !== this.frame?.contentWindow || data?.channel !== CHANNEL) return;
    if (data.type === 'ready') this.onReady();
    if (data.type === 'status') this.onStatus(data.text);
    if (data.type === 'result') {
      this.waiting.get(data.id)?.(data.result);
      this.waiting.delete(data.id);
    }
  };
}
