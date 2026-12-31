import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { createShadowRootUi } from 'wxt/utils/content-script-ui/shadow-root';
import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { noteSubmissions } from '../../analysis/history';
import { SELECTORS } from '../../cses/constants';
import { fillSubmitForm } from '../../cses/fillSubmitForm';
import { isLoggedIn, parseAccount, parseList, parseResult, parseSubmissions, parseTask } from '../../cses/parse';
import { readSettings, takePending } from '../../storage/store';
import { messageOf, Notice } from '../../ui/common';
import { ListPage } from '../../ui/list/ListPage';
import { ResultPanel } from '../../ui/result/ResultPanel';
import { Workspace } from '../../ui/task/Workspace';
import '../../ui/styles.css';
import pageStyles from './page.css?inline';

interface Place {
  name: string;
  anchor: string;
  append: 'first' | 'last' | 'after';
}

async function show(ctx: ContentScriptContext, { name, anchor, append }: Place, content: ReactNode): Promise<void> {
  const ui = await createShadowRootUi<Root>(ctx, {
    name,
    position: 'inline',
    anchor,
    append,
    onMount: (container) => {
      const root = createRoot(container);
      root.render(content);
      return root;
    },
    onRemove: (root) => root?.unmount(),
  });
  ui.mount();
}

function addPageStyles(): void {
  const style = document.createElement('style');
  style.textContent = pageStyles;
  document.head.append(style);
}

async function showList(ctx: ContentScriptContext): Promise<void> {
  const list = parseList(document);
  if (list.tasks.length === 0) return;
  await show(ctx, { name: 'csesmith-list', anchor: SELECTORS.content, append: 'first' }, <ListPage start={list} />);
  document.documentElement.classList.add('csesmith-list');
}

// Tells the analysis that this problem has submissions it does not know yet.
async function noteThisPage(taskId: string | null | undefined): Promise<void> {
  const accountId = parseAccount(document);
  if (accountId && taskId) await noteSubmissions(accountId, taskId, parseSubmissions(document));
}

async function showTask(ctx: ContentScriptContext): Promise<void> {
  const task = parseTask(document, location.pathname);
  if (!task) return;
  await show(ctx, { name: 'csesmith-workspace', anchor: 'body', append: 'last' }, <Workspace task={task} isLoggedIn={isLoggedIn(document)} />);
  await noteThisPage(task.id);
}

async function showResult(ctx: ContentScriptContext, submissionId: string): Promise<void> {
  const hasSummary = !!document.querySelector('.content > .summary-table');
  const place: Place = { name: 'csesmith-result', anchor: hasSummary ? '.content > .summary-table' : SELECTORS.content, append: hasSummary ? 'after' : 'first' };
  await show(ctx, place, <ResultPanel submissionId={submissionId} submissions={parseSubmissions(document)} />);
  await noteThisPage(parseResult(document, location.pathname)?.taskId);
}

async function submitPending(ctx: ContentScriptContext, taskId: string): Promise<void> {
  const pending = await takePending();
  if (pending?.taskId !== taskId) return;
  try {
    await fillSubmitForm(pending);
  } catch (error) {
    const text = `Nothing was submitted. ${messageOf(error)} Your code is still in the editor.`;
    await show(
      ctx,
      { name: 'csesmith-message', anchor: SELECTORS.content, append: 'first' },
      <div className="smith card">
        <Notice tone="bad">
          {text} <a href={`/problemset/task/${taskId}/`}>Back to my code</a>
        </Notice>
      </div>,
    );
  }
}

export default defineContentScript({
  matches: ['https://cses.fi/problemset*'],
  cssInjectionMode: 'ui',
  async main(ctx) {
    const [, page = '', id = ''] = /^\/problemset(?:\/(task|submit|result|list)?)?\/?(\d*)/.exec(location.pathname) ?? [];
    addPageStyles();
    const { hideTopics } = await readSettings();
    document.documentElement.classList.toggle('csesmith-hide-topics', hideTopics);
    if (page === 'task' && id) await showTask(ctx);
    else if (page === 'submit' && id) await submitPending(ctx, id);
    else if (page === 'result' && id) await showResult(ctx, id);
    else if (page === 'list' || page === '') await showList(ctx);
  },
});
