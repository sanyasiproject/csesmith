import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

if (!existsSync('.output/chrome-mv3/manifest.json')) throw new Error('Run "npm run build" first.');

// Two browsers at most, so the tests stay quick without filling the memory.
const run = (file: string): Promise<number> =>
  new Promise((resolve) => {
    const child = spawn('npx', ['tsx', `tests/browser/${file}.ts`], { stdio: 'inherit', env: { ...process.env, PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS: '1' } });
    child.on('close', (code) => resolve(code ?? 1));
  });

const codes = await Promise.all(['pages', 'coding'].map(run));
process.exitCode = codes.some((code) => code !== 0) ? 1 : 0;
