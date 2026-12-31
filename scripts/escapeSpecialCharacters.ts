import type { Plugin } from 'vite';

const SPECIAL = /[\ufdd0-\ufdef\ufffe\uffff]/g;

// Chrome refuses content scripts that contain these characters (CodeMirror does), so write them as escapes.
export const escapeSpecialCharacters = (): Plugin => ({
  name: 'csesmith:escape-special-characters',
  generateBundle(_options, bundle) {
    for (const file of Object.values(bundle)) {
      if (file.type === 'chunk') file.code = file.code.replace(SPECIAL, (character) => `\\u${character.charCodeAt(0).toString(16)}`);
    }
  },
});
