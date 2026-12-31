import { indentWithTab } from '@codemirror/commands';
import { cpp } from '@codemirror/lang-cpp';
import { Compartment, EditorState, Prec } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView, keymap } from '@codemirror/view';
import { basicSetup } from 'codemirror';
import { useEffect, useRef } from 'react';
import type { Theme } from './hooks';

interface CodeEditorProps {
  value: string;
  label: string;
  theme: Theme;
  className?: string;
  onChange: (value: string) => void;
  onRun?: () => void;
}

const themeOf = (theme: Theme) => (theme === 'dark' ? oneDark : []);

export function CodeEditor({ value, label, theme, className = '', onChange, onRun }: CodeEditorProps) {
  const holder = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const colors = useRef(new Compartment());
  const handlers = useRef({ onChange, onRun });
  handlers.current = { onChange, onRun };

  useEffect(() => {
    const parent = holder.current;
    if (!parent) return;
    const run = Prec.highest(
      keymap.of([
        {
          key: 'Mod-Enter',
          run: () => {
            handlers.current.onRun?.();
            return true;
          },
        },
      ]),
    );
    const state = EditorState.create({
      doc: value,
      extensions: [
        run,
        basicSetup,
        keymap.of([indentWithTab]),
        cpp(),
        EditorState.tabSize.of(4),
        colors.current.of(themeOf(theme)),
        EditorView.contentAttributes.of({ 'aria-label': label }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) handlers.current.onChange(update.state.doc.toString());
        }),
      ],
    });
    const editor = new EditorView({ state, parent, root: parent.getRootNode() as ShadowRoot });
    view.current = editor;
    return () => editor.destroy();
    // The editor is created once; later changes arrive through the effects below.
  }, []);

  useEffect(() => {
    const editor = view.current;
    if (editor && editor.state.doc.toString() !== value) {
      editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } });
    }
  }, [value]);

  useEffect(() => view.current?.dispatch({ effects: colors.current.reconfigure(themeOf(theme)) }), [theme]);

  return <div ref={holder} className={`editor ${className}`} />;
}
