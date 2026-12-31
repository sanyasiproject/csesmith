import { useEffect, useState } from 'react';
import { fetchResult } from '../../cses/api';
import type { SubmissionLink } from '../../cses/types';
import { messageOf, Notice } from '../common';
import { CompareView } from '../CompareView';
import type { CodeSource } from './types';

interface CompareTabProps {
  editorCode: string;
  submissions: SubmissionLink[];
}

interface PickerProps {
  label: string;
  sources: CodeSource[];
  picked: string;
  pasted: string;
  onPick: (id: string) => void;
  onPaste: (code: string) => void;
}

const EDITOR = 'editor';
const PASTED = 'pasted';

const Picker = ({ label, sources, picked, pasted, onPick, onPaste }: PickerProps) => (
  <div className="field">
    <label className="field">
      <span>{label}</span>
      <select value={picked} onChange={(event) => onPick(event.target.value)}>
        {sources.map((source) => (
          <option key={source.id} value={source.id}>
            {source.label}
          </option>
        ))}
      </select>
    </label>
    {picked === PASTED && (
      <textarea rows={6} spellCheck={false} aria-label={`${label}: paste code`} placeholder="Paste code here" value={pasted} onChange={(event) => onPaste(event.target.value)} />
    )}
  </div>
);

// Submitted code is loaded from CSES once and then kept while the page is open.
function useSubmittedCode(ids: string[]): { codes: Map<string, string>; error: string } {
  const [codes, setCodes] = useState(new Map<string, string>());
  const [error, setError] = useState('');
  const wanted = ids.filter((id) => /^\d+$/.test(id) && !codes.has(id)).join(',');
  useEffect(() => {
    if (!wanted) return;
    setError('');
    Promise.all(wanted.split(',').map(async (id) => [id, (await fetchResult(id))?.code ?? ''] as const))
      .then((loaded) => setCodes((current) => new Map([...current, ...loaded])))
      .catch((problem) => setError(messageOf(problem)));
  }, [wanted]);
  return { codes, error };
}

export function CompareTab({ editorCode, submissions }: CompareTabProps) {
  const sources: CodeSource[] = [
    { id: EDITOR, label: 'Code in the editor' },
    { id: PASTED, label: 'Pasted code' },
    ...submissions.map(({ id, time, accepted }) => ({ id, label: `${time} (${accepted ? 'accepted' : 'not accepted'})` })),
  ];
  const [left, setLeft] = useState(submissions[0]?.id ?? PASTED);
  const [right, setRight] = useState(EDITOR);
  const [pasted, setPasted] = useState({ left: '', right: '' });
  const { codes, error } = useSubmittedCode([left, right]);

  const codeOf = (id: string, side: 'left' | 'right'): string | undefined =>
    id === EDITOR ? editorCode : id === PASTED ? pasted[side] : codes.get(id);
  const leftCode = codeOf(left, 'left');
  const rightCode = codeOf(right, 'right');

  return (
    <div className="stack">
      <div className="columns">
        <Picker label="Left side" sources={sources} picked={left} pasted={pasted.left} onPick={setLeft} onPaste={(code) => setPasted((current) => ({ ...current, left: code }))} />
        <Picker label="Right side" sources={sources} picked={right} pasted={pasted.right} onPick={setRight} onPaste={(code) => setPasted((current) => ({ ...current, right: code }))} />
      </div>
      {error && <Notice tone="bad">{error}</Notice>}
      {leftCode !== undefined && rightCode !== undefined ? <CompareView left={leftCode} right={rightCode} /> : !error && <p className="muted">Loading the submitted code…</p>}
    </div>
  );
}
