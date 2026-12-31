import { useEffect, useState } from 'react';
import { askBackground } from '../../github/askBackground';
import { filePath } from '../../github/files';
import { readToken, saveToken } from '../../github/tokenStore';
import type { Solution } from '../../github/types';
import { LANGUAGES, VERSION_LABELS, VERSIONS } from '../../languages/constants';
import type { Language, Version } from '../../languages/types';
import { COLOR_LABELS, DEFAULT_SETTINGS, DEFAULT_TEMPLATES, FONT_SIZES } from '../../storage/constants';
import { readSettings, writeSettings } from '../../storage/store';
import type { EditorColors, Settings } from '../../storage/types';
import { CodeEditor } from '../CodeEditor';
import { Icon, Notice, type Tone } from '../common';
import type { Theme } from '../hooks';
import { Templates } from '../templates/Templates';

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
  const [language, setLanguage] = useState<Language>('cpp');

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

  const template = settings.templates[language];
  const changeTemplate = (text: string) => change({ templates: { ...settings.templates, [language]: text } });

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
          <Check label="Open the editor by itself with every question" isOn={settings.openEditor} onChange={(openEditor) => change({ openEditor })} />
          <Check label="Hide topic names, because they give away the solution" isOn={settings.hideTopics} onChange={(hideTopics) => change({ hideTopics })} />
          <Check label="Hide test details on failed submissions until I ask for them" isOn={settings.lockResults} onChange={(lockResults) => change({ lockResults })} />
        </section>

        <section className="stack">
          <h2>Editor</h2>
          <div className="columns">
            <label className="field">
              <span>Language</span>
              <select value={settings.version} onChange={(event) => change({ version: event.target.value as Version })}>
                {VERSIONS.map((name) => (
                  <option key={name} value={name}>
                    {VERSION_LABELS[name]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Colours</span>
              <select value={settings.colors} onChange={(event) => change({ colors: event.target.value as EditorColors })}>
                {Object.entries(COLOR_LABELS).map(([name, label]) => (
                  <option key={name} value={name}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Font size</span>
              <select value={settings.fontSize} onChange={(event) => change({ fontSize: Number(event.target.value) })}>
                {FONT_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size} px
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="field">
            <div className="row">
              <h3 className="grow">Template for new problems</h3>
              <select aria-label="Template language" value={language} onChange={(event) => setLanguage(event.target.value as Language)}>
                {(Object.keys(LANGUAGES) as Language[]).map((name) => (
                  <option key={name} value={name}>
                    {LANGUAGES[name].name}
                  </option>
                ))}
              </select>
            </div>
            <CodeEditor key={language} className="boxed tall" label="Template" language={language} look={{ theme, colors: settings.colors, fontSize: settings.fontSize }} value={template} onChange={changeTemplate} />
          </div>
          {template !== DEFAULT_TEMPLATES[language] && (
            <div>
              <button onClick={() => window.confirm('Replace your template with the original one?') && changeTemplate(DEFAULT_TEMPLATES[language])}>Restore the original template</button>
            </div>
          )}
          <p className="muted">
            Shortcuts while you write code: <kbd>Ctrl/Cmd + Enter</kbd> runs all tests, <kbd>Ctrl/Cmd + Shift + Enter</kbd> submits to CSES.
          </p>
        </section>

        <section className="stack">
          <div className="row">
            <h2 className="grow">My templates</h2>
            <select aria-label="Language of my templates" value={language} onChange={(event) => setLanguage(event.target.value as Language)}>
              {(Object.keys(LANGUAGES) as Language[]).map((name) => (
                <option key={name} value={name}>
                  {LANGUAGES[name].name}
                </option>
              ))}
            </select>
          </div>
          <Templates language={language} look={{ theme, colors: settings.colors, fontSize: settings.fontSize }} />
        </section>

        <section className="stack">
          <h2>GitHub</h2>
          <label className="field">
            <span>Repository</span>
            <input value={settings.repo} placeholder="your-name/cses-solutions" onChange={(event) => change({ repo: event.target.value })} onBlur={() => change({ repo: cleanRepo(settings.repo) })} />
          </label>
          <div className="field">
            <div className="row">
              <h3 className="grow">
                <label htmlFor="token">Token</label>
              </h3>
              <a className="button" href={TOKEN_PAGE} target="_blank" rel="noreferrer">
                Create a token <Icon name="external" />
              </a>
            </div>
            <input id="token" type="password" autoComplete="off" value={token} placeholder={hasToken ? 'A token is saved. Paste a new one to replace it.' : 'github_pat_…'} onChange={(event) => setToken(event.target.value)} />
            <p className="muted small">On GitHub, choose “Only select repositories”, pick this repository, and set Contents to “Read and write”.</p>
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
