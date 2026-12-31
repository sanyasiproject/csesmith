// Copies the C++ compiler and Python into public/vendor so they ship inside the extension.
import { cp, mkdir, readdir, stat } from 'node:fs/promises';

const PYTHON_FILES = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'pyodide-lock.json', 'python_stdlib.zip'];
const RUNTIMES = [
  { from: 'node_modules/@yowasp/clang/gen', to: 'public/vendor/clang', files: await readdir('node_modules/@yowasp/clang/gen') },
  { from: 'node_modules/pyodide', to: 'public/vendor/python', files: PYTHON_FILES },
];

const sizeOf = (path) => stat(path).then((s) => s.size, () => -1);

for (const { from, to, files } of RUNTIMES) {
  await mkdir(to, { recursive: true });
  for (const file of files) {
    if ((await sizeOf(`${to}/${file}`)) !== (await sizeOf(`${from}/${file}`))) await cp(`${from}/${file}`, `${to}/${file}`, { recursive: true });
  }
}
