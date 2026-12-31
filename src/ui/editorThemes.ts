import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import type { Extension } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import type { EditorColors } from '../storage/types';
import type { Theme } from './hooks';

interface Palette {
  isDark: boolean;
  background: string;
  ink: string;
  selection: string;
  comment: string;
  keyword: string;
  string: string;
  number: string;
  name: string;
  type: string;
}

// Well-known public colour sets, plus Ember, which is made for CSESmith.
const PALETTES: Record<Exclude<EditorColors, 'auto' | 'light' | 'dark'>, Palette> = {
  ember: { isDark: true, background: '#231a15', ink: '#f5e9df', selection: '#5a3a26', comment: '#a8917f', keyword: '#ff9a56', string: '#ffd479', number: '#ff8a80', name: '#8fd6c9', type: '#f0c35a' },
  dracula: { isDark: true, background: '#282a36', ink: '#f8f8f2', selection: '#44475a', comment: '#8b97c4', keyword: '#ff79c6', string: '#f1fa8c', number: '#bd93f9', name: '#50fa7b', type: '#8be9fd' },
  monokai: { isDark: true, background: '#272822', ink: '#f8f8f2', selection: '#49483e', comment: '#a19c84', keyword: '#ff5c95', string: '#e6db74', number: '#ae81ff', name: '#a6e22e', type: '#66d9ef' },
  nord: { isDark: true, background: '#2e3440', ink: '#d8dee9', selection: '#4c566a', comment: '#94a0b8', keyword: '#81a1c1', string: '#a3be8c', number: '#c9a0c0', name: '#88c0d0', type: '#8fbcbb' },
  solarized: { isDark: false, background: '#fdf6e3', ink: '#475b62', selection: '#e4dcc0', comment: '#5c6a6a', keyword: '#5f6f00', string: '#17756e', number: '#b32a72', name: '#1c6ea8', type: '#8a6800' },
};

function build({ isDark, background, ink, selection, comment, keyword, string, number, name, type }: Palette): Extension {
  const surface = EditorView.theme(
    {
      '&': { color: ink, backgroundColor: background },
      '.cm-content': { caretColor: ink },
      '.cm-cursor, .cm-dropCursor': { borderLeftColor: ink },
      '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: selection },
      '.cm-gutters': { backgroundColor: background, color: comment, border: 'none' },
      '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: `${selection}66` },
      '&.cm-focused .cm-matchingBracket': { backgroundColor: selection },
    },
    { dark: isDark },
  );
  const words = HighlightStyle.define([
    { tag: tags.comment, color: comment, fontStyle: 'italic' },
    { tag: [tags.keyword, tags.operatorKeyword, tags.controlKeyword, tags.modifier, tags.processingInstruction], color: keyword },
    { tag: [tags.string, tags.special(tags.string), tags.character], color: string },
    { tag: [tags.number, tags.bool, tags.null, tags.atom], color: number },
    { tag: [tags.function(tags.variableName), tags.function(tags.propertyName), tags.function(tags.definition(tags.variableName))], color: name },
    { tag: [tags.typeName, tags.className, tags.namespace, tags.standard(tags.typeName)], color: type },
  ]);
  return [surface, syntaxHighlighting(words)];
}

// The standard colours are for a white page, so the background is set here and not taken from CSES.
const LIGHT = EditorView.theme({ '&': { color: '#1f2328', backgroundColor: '#ffffff' }, '.cm-gutters': { backgroundColor: '#f5f5f5', color: '#5f6670' } }, { dark: false });

export function editorTheme(colors: EditorColors, page: Theme): Extension {
  const chosen = colors === 'auto' ? page : colors;
  if (chosen === 'dark') return oneDark;
  return chosen === 'light' ? LIGHT : build(PALETTES[chosen]);
}
