import { useState } from 'react';
import { LANGUAGES } from '../../languages/constants';
import type { Language } from '../../languages/types';
import { removeItem, writeItem } from '../../storage/store';
import type { Template } from '../../storage/types';
import { CodeEditor, type EditorLook } from '../CodeEditor';
import { Icon, Notice } from '../common';
import { useTemplates } from '../hooks';
import { MAX_SHORTCUT, MAX_TEMPLATES, problemWith } from './helpers';

const SEARCH_FROM = 8;

interface Draft extends Template {
  id: string;
  isNew: boolean;
}

interface TemplatesProps {
  language: Language;
  look: EditorLook;
  // Missing on the settings page, where there is no code to insert into.
  onInsert?: (code: string) => void;
}

export function Templates({ language, look, onInsert }: TemplatesProps) {
  const templates = useTemplates();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [problem, setProblem] = useState('');
  const [search, setSearch] = useState('');

  const inLanguage = (wanted: Language) => [...templates].filter(([, template]) => template.language === wanted);
  const own = inLanguage(language);
  const words = search.trim().toLowerCase();
  const isSearching = own.length > SEARCH_FROM && words !== '';
  const shown = isSearching ? own.filter(([, { name, shortcut }]) => `${name} ${shortcut}`.toLowerCase().includes(words)) : own;
  const isFull = own.length >= MAX_TEMPLATES;

  const open = (next: Draft | null) => {
    setDraft(next);
    setProblem('');
  };
  const change = (part: Partial<Template>) => setDraft((current) => current && { ...current, ...part });

  const save = async () => {
    if (!draft) return;
    const { id, isNew, ...rest } = draft;
    const template = { ...rest, name: rest.name.trim(), shortcut: rest.shortcut.trim() };
    const others = inLanguage(template.language).flatMap(([otherId, other]) => (otherId === id ? [] : [other]));
    const wrong = problemWith(template, others);
    if (wrong) return setProblem(wrong);
    try {
      await writeItem('template', id, template);
      open(null);
    } catch {
      setProblem('The template could not be saved in this browser.');
    }
  };

  const remove = (id: string, name: string) => {
    if (window.confirm(`Delete the template “${name}”?`)) void removeItem('template', id);
  };

  if (draft) {
    return (
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <h3>
          {draft.isNew ? 'New' : 'Edit'} {LANGUAGES[draft.language].name} template
        </h3>
        <div className="columns">
          <label className="field">
            <span>Name</span>
            <input autoFocus value={draft.name} maxLength={60} placeholder="Union find" onChange={(event) => change({ name: event.target.value })} />
          </label>
          <label className="field">
            <span>Shortcut</span>
            <input value={draft.shortcut} maxLength={MAX_SHORTCUT} placeholder="dsu" autoComplete="off" autoCapitalize="off" spellCheck={false} onChange={(event) => change({ shortcut: event.target.value })} />
          </label>
        </div>
        <CodeEditor className="boxed" label="Template code" language={draft.language} look={look} value={draft.code} onChange={(code) => change({ code })} />
        {problem && <Notice tone="warn">{problem}</Notice>}
        <div className="row">
          <button type="submit" className="primary">
            Save template
          </button>
          <button type="button" onClick={() => open(null)}>
            Cancel
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="stack">
      <div className="row">
        <button className="primary" disabled={isFull} onClick={() => open({ id: crypto.randomUUID(), isNew: true, name: '', shortcut: '', language, code: '' })}>
          <Icon name="plus" /> Add template
        </button>
        <span className="muted small">
          {own.length} of {MAX_TEMPLATES} {LANGUAGES[language].name} templates
        </span>
        {own.length > SEARCH_FROM && <input className="grow" type="search" aria-label="Search templates" placeholder="Search templates" value={search} onChange={(event) => setSearch(event.target.value)} />}
      </div>
      <p className="muted">
        Type a shortcut in the editor and press <kbd>Tab</kbd> to insert its code.
      </p>
      {shown.length > 0 && (
        <ul className="templates">
          {shown.map(([id, template]) => (
            <li key={id} className="row">
              <kbd>{template.shortcut}</kbd>
              <strong className="grow">{template.name}</strong>
              <span className="actions">
                {onInsert && (
                  <button onClick={() => onInsert(template.code)} aria-label={`Insert ${template.name}`}>
                    Insert
                  </button>
                )}
                <button onClick={() => open({ ...template, id, isNew: false })} aria-label={`Edit ${template.name}`}>
                  Edit
                </button>
                <button className="icon" onClick={() => remove(id, template.name)} aria-label={`Delete ${template.name}`} title="Delete">
                  <Icon name="close" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {isSearching && shown.length === 0 && <p className="muted">No template matches “{search.trim()}”.</p>}
    </div>
  );
}
