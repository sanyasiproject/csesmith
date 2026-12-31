export const CHANNEL = 'csesmith-runner';
export const COMPILER_VERSION = 'clang-22.0.0-git20695-13';
export const MAX_OUTPUT_BYTES = 4 * 1024 * 1024;
export const STARTUP_GRACE_MS = 1500;

// "long" alone, not "long long" or "long double".
export const PLAIN_LONG = /(?<!\blong\s+)\blong\b(?!\s+(?:long|double)\b)/;
export const PLAIN_LONG_NOTE = 'Your code uses "long". It holds 64 bits on CSES but only 32 bits in this local runner, so large numbers can come out wrong here. "long long" works the same in both.';

// Python code can use the browser's functions through its "js" module. These could read the GitHub token or send it away.
export const TAKEN_FROM_PYTHON = [
  'indexedDB',
  'caches',
  'cookieStore',
  'navigator',
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'WebSocketStream',
  'EventSource',
  'WebTransport',
  'BroadcastChannel',
  'Worker',
  'SharedWorker',
  'importScripts',
  'chrome',
  'browser',
];

export const PYTHON_NOTES: [RegExp, string][] = [
  [/can't start new thread/, 'Threads do not work in the local runner. They do work on CSES, so you can still submit.'],
  [/ModuleNotFoundError/, "The local runner has only Python's standard library."],
  [/RecursionError/, 'Python stops at 1,000 levels of recursion. Raise the limit with sys.setrecursionlimit, or use a loop.'],
];

export const NOTES: [RegExp, string][] = [
  [/exceptions disabled/, 'try, catch and throw do not work in the local runner. They do work on CSES, so you can still submit.'],
  [/ext\/pb_ds|ext\/rope|__gnu_pbds/, 'GNU extras such as pb_ds do not work in the local runner. They do work on CSES, so you can still submit.'],
];
