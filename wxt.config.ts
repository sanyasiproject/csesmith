import { defineConfig } from 'wxt';
import { escapeSpecialCharacters } from './scripts/escapeSpecialCharacters';

export default defineConfig({
  srcDir: 'src',
  publicDir: 'public',
  modules: ['@wxt-dev/module-react'],
  manifestVersion: 3,
  manifest: ({ browser }) => ({
    name: 'CSESmith',
    description: 'Practice workspace for the CSES Problem Set: write, test, debug and save your solutions. Not an official CSES product.',
    permissions: ['storage'],
    host_permissions: ['https://cses.fi/*', 'https://api.github.com/*'],
    action: { default_title: 'CSESmith settings' },
    content_security_policy: {
      extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'; connect-src 'self' https://api.github.com https://cses.fi",
    },
    web_accessible_resources: [{ resources: ['runner.html'], matches: ['https://cses.fi/*'] }],
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          id: 'csesmith@csesmith.extension',
          strict_min_version: '140.0',
          data_collection_permissions: { required: ['none'] },
        },
      },
    }),
  }),
  vite: () => ({
    plugins: [escapeSpecialCharacters()],
    worker: { format: 'es' },
    build: { chunkSizeWarningLimit: 2000 },
  }),
});
