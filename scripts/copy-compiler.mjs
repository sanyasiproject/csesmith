// Copies the C++ compiler into public/vendor so it ships inside the extension.
import { cp, mkdir, stat } from 'node:fs/promises';

const from = 'node_modules/@yowasp/clang/gen';
const to = 'public/vendor/clang';

const sizeOf = (path) => stat(path).then((s) => s.size, () => 0);

if ((await sizeOf(`${to}/bundle.js`)) !== (await sizeOf(`${from}/bundle.js`))) {
  await mkdir(to, { recursive: true });
  await cp(from, to, { recursive: true });
  console.log('Compiler copied to public/vendor/clang');
}
