import type { Version } from '../languages/types';

export type Slot = 'main' | 'brute' | 'generator' | 'solution';

export interface CompileOutcome {
  isOk: boolean;
  message: string;
}

export interface RunOutcome {
  status: 'ok' | 'timeout' | 'crash';
  output: string;
  errorOutput: string;
  message: string;
  timeMs: number;
}

// What a runner worker answers. A broken one cannot be used again.
export type WorkerReply<T> = T & { isBroken: boolean };

export interface CompileRequest {
  op: 'compile';
  slot: Slot;
  code: string;
  version: Version;
}

export interface RunRequest {
  op: 'run';
  slot: Slot;
  input: string;
  timeLimitMs: number;
}

export type RunnerRequest = CompileRequest | RunRequest;

export interface RequestMessage {
  channel: 'csesmith-runner';
  id: number;
  request: RunnerRequest;
}

export type ReplyMessage =
  | { channel: 'csesmith-runner'; type: 'ready' }
  | { channel: 'csesmith-runner'; type: 'status'; text: string }
  | { channel: 'csesmith-runner'; type: 'result'; id: number; result: CompileOutcome | RunOutcome };

export interface CompileJob {
  code: string;
  version: Version;
}

export type CompileReply = { type: 'status'; text: string } | { type: 'done'; program: Uint8Array | null; message: string };

export interface RunJob {
  program: WebAssembly.Module;
  input: string;
}

export type PythonJob = { op: 'check'; code: string } | { op: 'run'; code: string; input: string };

export interface PythonReady {
  isReady: boolean;
  error: string;
}

export type Program = { language: 'cpp'; module: WebAssembly.Module } | { language: 'python'; code: string };
