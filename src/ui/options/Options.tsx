import { useEffect, useState } from 'react';
import { askBackground } from '../../github/askBackground';
import { filePath } from '../../github/files';
import { readToken, saveToken } from '../../github/tokenStore';
import type { Solution } from '../../github/types';
import { DEFAULT_SETTINGS, DEFAULT_TEMPLATE, STANDARDS } from '../../storage/constants';
import { readSettings, writeSettings } from '../../storage/store';
import type { CppStandard, Settings } from '../../storage/types';
import { Notice, type Tone } from '../common';
import type { Theme } from '../hooks';

const EXAMPLE: Solution = { taskId: '1083', taskName: 'Missing Number', section: 'Introductory Problems', language: 'C++', submissionId: '', code: '' };
const REPO_PATTERN = /^[\w.-]+\/[\w.-]+$/;
const TOKEN_PAGE = 'https://github.com/settings/personal-access-tokens/new';

const cleanRepo = (value: string): string =>
  value
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$|\/$/g, '');

const Check = ({ label, isOn, onChange }: { label: string; isOn: boolean; onChange: (isOn: boolean) => void }) => (
  <label className="check">
    <input type="checkbox" checked={isOn} onChange={(event) => onChange(event.target.checked)} />
    {label}
  </label>
);

export function Options({ theme }: { theme: Theme }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [token, setToken] = useState('');
  const [hasToken, setHasToken] = useState(false);
  const [message, setMessage] = useState<{ tone: Tone; text: string } | null>(null);
  const [isChecking, setChecking] = useState(false);

  useEffect(() => {
    void readSettings().then(setSettings);
    void readToken().then((saved) => setHasToken(!!saved));
  }, []);

  if (!settings) return null;
  const change = (part: Partial<Settings>) => {
    const next = { ...settings, ...part };
    setSettings(next);
    void writeSettings(next);
  };

  const connect = async () => {
    if (!REPO_PATTERN.test(settings.repo)) return setMessage({ tone: 'warn', text: 'Write the repository as your-name/repository-name.' });
    if (!token.trim() && !hasToken) return setMessage({ tone: 'warn', text: 'Paste your GitHub token first.' });
    setChecking(true);
    if (token.trim()) await saveToken(token.trim());
    setToken('');
    setHasToken(true);
    const reply = await askBackground({ type: 'check' });
    setMessage(reply.ok ? { tone: 'good', text: `Connected to ${settings.repo}.` } : { tone: 'bad', text: reply.error });
    setChecking(false);
  };

  const forget = async () => {
    await saveToken('');
    setHasToken(false);
    setMessage({ tone: 'plain', text: 'The token was removed from this browser.' });
  };

  return (
    <div className="smith page" data-theme={theme}>
      <main>
        <h2 className="brand" style={{ fontSize: 26 }}>
          CSESmith settings
        </h2>
        <p className="muted" style={{ marginBottom: 24 }}>
          Changes are saved as you make them. Everything stays in this browser.
        </p>

        <section className="stack">
          <h2>Practice</h2>
          <Check label="Hide topic names, because they give away the solution" isOn={settings.hideTopics} onChange={(hideTopics) => change({ hideTopics })} />
          <Check label="Hide test details on failed submissions until I ask for them" isOn={settings.lockResults} onChange={(lockResults) => change({ lockResults })} />
        </section>

        <section className="stack">
          <h2>Editor</h2>
          <label className="field" style={{ maxWidth: 200 }}>
            <span>C++ version</span>
            <select value={settings.standard} onChange={(event) => change({ standard: event.target.value as CppStandard })}>
              {STANDARDS.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Template for new problems</span>
            <textarea rows={12} spellCheck={false} value={settings.template} onChange={(event) => change({ template: event.target.value })} />
          </label>
          {settings.template !== DEFAULT_TEMPLATE && (
            <div>
              <button onClick={() => window.confirm('Replace your template with the original one?') && change({ template: DEFAULT_TEMPLATE })}>Restore the original template</button>
            </div>
          )}
        </section>

        <section className="stack">
          <h2>GitHub</h2>
          <label className="field">
            <span>Repository</span>
            <input value={settings.repo} placeholder="your-name/cses-solutions" onChange={(event) => change({ repo: cleanRepo(event.target.value) })} />
          </label>
          <div className="field">
            <label className="field">
              <span>Token</span>
              <input type="password" autoComplete="off" value={token} placeholder={hasToken ? 'A token is saved. Paste a new one to replace it.' : 'github_pat_…'} onChange={(event) => setToken(event.target.value)} />
            </label>
            <p className="muted small">
              <a href={TOKEN_PAGE} target="_blank" rel="noreferrer">
                Create a token on GitHub
              </a>
              : choose “Only select repositories”, pick this repository, and set Contents to “Read and write”.
            </p>
          </div>
          <div className="row">
            <button className="primary" onClick={() => void connect()} disabled={isChecking}>
              {isChecking ? 'Checking…' : 'Save and check'}
            </button>
            {hasToken && <button onClick={() => void forget()}>Remove token</button>}
          </div>
          {message && <Notice tone={message.tone}>{message.text}</Notice>}
          <div className="columns">
            <label className="field">
              <span>Branch (optional)</span>
              <input value={settings.branch} placeholder="main branch" onChange={(event) => change({ branch: event.target.value.trim() })} />
            </label>
            <label className="field">
              <span>Folder (optional)</span>
              <input value={settings.folder} placeholder="solutions" onChange={(event) => change({ folder: event.target.value })} />
            </label>
          </div>
          <div className="field">
            <label className="field">
              <span>File name</span>
              <input value={settings.filePattern} placeholder={DEFAULT_SETTINGS.filePattern} onChange={(event) => change({ filePattern: event.target.value })} />
            </label>
            <p className="muted small">You can use {'{topic} {Topic} {number} {name} {Name} {ext}'}. A slash makes a folder.</p>
          </div>
          <p>
            Example: <code>{filePath(EXAMPLE, settings) || 'The file name is empty.'}</code>
          </p>
          <Check label="Write the problem name and CSES link at the top of each file" isOn={settings.addLink} onChange={(addLink) => change({ addLink })} />
          <Check label="Save to GitHub automatically when a submission is accepted" isOn={settings.autoPush} onChange={(autoPush) => change({ autoPush })} />
        </section>
      </main>
    </div>
  );
}
