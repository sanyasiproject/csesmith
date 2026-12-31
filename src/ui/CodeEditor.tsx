import { indentWithTab, isolateHistory } from '@codemirror/commands';
import { cpp } from '@codemirror/lang-cpp';
import { python } from '@codemirror/lang-python';
import { indentUnit } from '@codemirror/language';
import { Compartment, EditorState, Prec, type Extension } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { basicSetup } from 'codemirror';
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { flushSync } from 'react-dom';
import type { Language } from '../languages/types';
import type { EditorColors } from '../storage/types';
import { editorTheme } from './editorThemes';
import { useTemplates, type Theme } from './hooks';
import { fitInto, wordBefore } from './templates/helpers';

export interface EditorLook {
  theme: Theme;
  colors: EditorColors;
  fontSize: number;
}

export interface EditorHandle {
  insert: (code: string) => void;
}

interface CodeEditorProps {
  ref?: Ref<EditorHandle>;
  value: string;
  label: string;
  language: Language;
  look: EditorLook;
  className?: string;
  onChange: (value: string) => void;
  onRun?: () => void;
  onSubmit?: () => void;
}

const SYNTAX: Record<Language, () => Extension> = { cpp, python };

const lookOf = ({ theme, colors, fontSize }: EditorLook): Extension => [editorTheme(colors, theme), EditorView.theme({ '&': { fontSize: `${fontSize}px` } })];

// Puts code at the cursor, in place of the selection and of "replaced" characters before it. Undo takes it back alone.
function insertCode(editor: EditorView, code: string, replaced = 0): void {
  const { from, to } = editor.state.selection.main;
  const start = from - replaced;
  const line = editor.state.doc.lineAt(start);
  const insert = fitInto(code, line.text.slice(0, start - line.from));
  editor.dispatch({ changes: { from: start, to, insert }, selection: { anchor: start + insert.length }, scrollIntoView: true, userEvent: 'input.paste', annotations: isolateHistory.of('full') });
}

// Give it key={language}: each language needs its own editor, or Undo would bring back the other code.
export function CodeEditor({ ref, value, label, language, look, className = '', onChange, onRun, onSubmit }: CodeEditorProps) {
  const holder = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const appearance = useRef(new Compartment());
  const templates = useTemplates();
  const latest = useRef({ value, onChange, onRun, onSubmit, templates });
  latest.current = { value, onChange, onRun, onSubmit, templates };

  useImperativeHandle(ref, () => ({
    insert: (code) => {
      if (!view.current) return;
      insertCode(view.current, code);
      view.current.focus();
    },
  }));

  useEffect(() => {
    const parent = holder.current;
    if (!parent) return;
    const press = (key: string, action: 'onRun' | 'onSubmit') => ({
      key,
      run: () => {
        latest.current[action]?.();
        return true;
      },
    });
    // False lets Tab indent as usual.
    const expand = (editor: EditorView): boolean => {
      const { main, ranges } = editor.state.selection;
      if (!main.empty || ranges.length > 1) return false;
      const line = editor.state.doc.lineAt(main.head);
      const word = wordBefore(line.text.slice(0, main.head - line.from));
      const found = [...latest.current.templates.values()].find((template) => template.language === language && template.shortcut === word);
      if (found) insertCode(editor, found.code, word.length);
      return !!found;
    };
    const state = EditorState.create({
      doc: value,
      extensions: [
        Prec.highest(keymap.of([press('Mod-Shift-Enter', 'onSubmit'), press('Mod-Enter', 'onRun'), { key: 'Tab', run: expand }])),
        basicSetup,
        keymap.of([indentWithTab]),
        SYNTAX[language](),
        EditorState.tabSize.of(4),
        indentUnit.of('    '),
        appearance.current.of(lookOf(look)),
        EditorView.contentAttributes.of({ 'aria-label': label }),
        EditorView.updateListener.of((update) => {
          if (!update.docChanged) return;
          const text = update.state.doc.toString();
          // Applied at once: a run or submit right after a paste must never use the old code.
          if (text !== latest.current.value) flushSync(() => latest.current.onChange(text));
        }),
      ],
    });
    const editor = new EditorView({ state, parent, root: parent.getRootNode() as ShadowRoot | Document });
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

  useEffect(() => view.current?.dispatch({ effects: appearance.current.reconfigure(lookOf(look)) }), [look.theme, look.colors, look.fontSize]);

  return <div ref={holder} className={`editor ${className}`} />;
}
