import { COMPILER_VERSION, NOTES } from './constants';
import { readHeader, saveHeader } from './headerCache';
import gccHeader from './shim/gcc.h?raw';
import standardHeader from './shim/bits/stdc++.h?raw';
import type { CompileJob, CompileReply } from './types';

interface Files {
  [name: string]: Files | string | Uint8Array;
}

interface ClangResult {
  files: Files | null;
  message: string;
}

type RunClang = (args: string[], files: Files, options: { stdout: () => void; stderr: (bytes: Uint8Array | null) => void }) => Promise<Files>;

const FLAGS = ['-O2', '-Wall', '-Wno-unused-variable', '-fno-exceptions', '-Ishim', '-D_WASI_EMULATED_SIGNAL'];
const LINK = ['-lwasi-emulated-signal', '-Wl,-z,stack-size=67108864'];
const PREFIX = '#include "gcc.h"\n#include <bits/stdc++.h>\n';
const SHIM: Files = { bits: { 'stdc++.h': standardHeader }, 'gcc.h': gccHeader };

const reply = (message: CompileReply): void => self.postMessage(message);
const decoder = new TextDecoder();

// The compiler is 100 MB, so it stays a separate file instead of being bundled.
// Not awaited here: a job sent before the listener below exists would be lost.
const compiler = import(/* @vite-ignore */ new URL('/vendor/clang/bundle.js', self.location.origin).href) as Promise<{ runClang: RunClang }>;

async function clang(args: string[], files: Files): Promise<ClangResult> {
  let message = '';
  const stderr = (bytes: Uint8Array | null) => {
    if (bytes) message += decoder.decode(bytes);
  };
  const { runClang } = await compiler;
  try {
    return { files: await runClang(args, files, { stdout: () => {}, stderr }), message };
  } catch (error) {
    return { files: null, message: message || String(error) };
  }
}

async function preparedHeader(standard: string): Promise<Uint8Array | null> {
  const key = [COMPILER_VERSION, standard, standardHeader.length, gccHeader.length].join('|');
  const saved = await readHeader(key).catch(() => null);
  if (saved) return saved;
  reply({ type: 'status', text: 'Preparing C++ for the first time. This takes about 30 seconds, only once…' });
  const args = ['clang++', `-std=${standard}`, ...FLAGS, '-x', 'c++-header', 'prefix.h', '-o', 'prefix.pch'];
  const result = await clang(args, { 'prefix.h': PREFIX, shim: SHIM });
  const header = result.files?.['prefix.pch'];
  if (!(header instanceof Uint8Array)) return null;
  await saveHeader(key, header).catch(() => undefined);
  return header;
}

function explain(message: string): string {
  const clean = message.replace(/\/tmp\/[\w.-]+\.o: /g, '').trim();
  const note = NOTES.find(([pattern]) => pattern.test(clean))?.[1];
  return note ? `${note}\n\n${clean}` : clean;
}

async function compile({ code, standard }: CompileJob): Promise<CompileReply> {
  const flag = standard.toLowerCase();
  const files: Files = { 'main.cpp': code, shim: SHIM };
  const header = /#\s*include\s*<bits\/stdc\+\+\.h>/.test(code) ? await preparedHeader(flag) : null;
  if (header) Object.assign(files, { 'prefix.h': PREFIX, 'prefix.pch': header });
  const include = header ? ['-include-pch', 'prefix.pch'] : ['-include', 'shim/gcc.h'];
  reply({ type: 'status', text: 'Compiling…' });
  const result = await clang(['clang++', `-std=${flag}`, ...FLAGS, ...include, 'main.cpp', ...LINK, '-o', 'main.wasm'], files);
  const program = result.files?.['main.wasm'];
  return { type: 'done', program: program instanceof Uint8Array ? program : null, message: explain(result.message) };
}

self.onmessage = async ({ data }: MessageEvent<CompileJob>) => {
  try {
    reply(await compile(data));
  } catch (error) {
    reply({ type: 'done', program: null, message: `The C++ compiler could not start. Reload the page and try again. (${String(error)})` });
  }
};
