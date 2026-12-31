import { cppLanguage } from '@codemirror/lang-cpp';
import { pythonLanguage } from '@codemirror/lang-python';
import { classHighlighter, highlightCode } from '@lezer/highlight';
import katex from 'katex';
import { CSES_ORIGIN } from '../cses/constants';
import { languageFromCses } from '../languages/helpers';
import type { CodeLanguage } from './types';

const KEPT = new Set('p br hr ul ol li pre code em strong b i u s sub sup a span div center blockquote h1 h2 h3 h4 h5 h6 img table thead tbody tr th td'.split(' '));
const DROPPED = new Set('script style link meta iframe object embed form input button select textarea template noscript'.split(' '));
const PARSERS = { cpp: cppLanguage.parser, python: pythonLanguage.parser };
const LABELS = { cpp: 'C++', python: 'Python' };
// Samples with longer lines stand below each other instead of side by side.
const SIDE_BY_SIDE_MAX = 34;
// Code up to this many lines is never cut by the end of a page.
const WHOLE_CODE_MAX = 32;

const make = (tag: string, className = '', ...children: (Node | string)[]): HTMLElement => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...children);
  return element;
};

function drawMath(source: Element, macros: Record<string, string>): HTMLElement {
  const isBlock = source.classList.contains('math-display');
  const holder = make(isBlock ? 'div' : 'span', isBlock ? 'math block' : 'math');
  holder.innerHTML = katex.renderToString(source.textContent ?? '', { displayMode: isBlock, throwOnError: false, globalGroup: true, macros, output: 'html', trust: false });
  return holder;
}

export function drawCode(code: string, language: CodeLanguage, title: string): HTMLElement {
  const pre = make('pre', 'code');
  const text = code.replace(/\r\n/g, '\n').trimEnd();
  if (language) {
    highlightCode(text, PARSERS[language].parse(text), classHighlighter, (part, classes) => pre.append(classes ? make('span', classes, part) : part), () => pre.append('\n'));
  } else pre.append(text);
  return make('div', text.split('\n').length > WHOLE_CODE_MAX ? 'listing' : 'listing whole', make('div', 'listing-title', title), pre);
}

function languageOfBlock(pre: Element): CodeLanguage {
  const name = /\blang-(\S+)/.exec(pre.className)?.[1] ?? '';
  // CSES writes lang-cpp and lang-py.
  return name === 'cpp' ? 'cpp' : name === 'py' ? 'python' : null;
}

// Copies only what is known to be harmless: this text ends up in a page of the extension.
function copy(source: Node, macros: Record<string, string>): Node[] {
  if (source.nodeType === Node.TEXT_NODE) return [document.createTextNode(source.textContent ?? '')];
  if (!(source instanceof Element)) return [];
  const tag = source.tagName.toLowerCase();
  if (DROPPED.has(tag)) return [];
  if (source.classList.contains('math')) return [drawMath(source, macros)];
  if (tag === 'pre' && source.classList.contains('prettyprint')) {
    const language = languageOfBlock(source);
    return [drawCode(source.textContent?.replace(/^\n/, '') ?? '', language, language ? LABELS[language] : 'Code')];
  }
  const children = Array.from(source.childNodes).flatMap((child) => copy(child, macros));
  if (!KEPT.has(tag)) return children;
  const target = make(tag, '', ...children);
  if (tag === 'a' || tag === 'img') {
    const name = tag === 'a' ? 'href' : 'src';
    const address = URL.parse(source.getAttribute(name) ?? '', CSES_ORIGIN);
    // Links inside the page, such as #references, would lead nowhere in the PDF.
    if (address?.protocol !== 'https:' || (address.hash && address.origin === CSES_ORIGIN)) return children;
    target.setAttribute(name, address.href);
    if (tag === 'img') target.setAttribute('alt', source.getAttribute('alt') ?? '');
  }
  for (const name of ['colspan', 'rowspan', 'start']) if (source.hasAttribute(name)) target.setAttribute(name, source.getAttribute(name)!);
  return [target];
}

function cleanCopy(source: Element): HTMLElement {
  // CSES lets one formula define short names for the later ones.
  const macros = {};
  return make('div', '', ...Array.from(source.childNodes).flatMap((child) => copy(child, macros)));
}

const isPre = (element: Element | undefined, label: RegExp, before: Element | undefined): boolean => element?.tagName === 'PRE' && label.test(before?.textContent?.trim() ?? '');
const longestLine = (element: Element): number => Math.max(...(element.textContent ?? '').split('\n').map((line) => line.length));

// "Input:", its text, "Output:", its text become two boxes with titles.
function pairSamples(part: HTMLElement): void {
  const items = Array.from(part.children);
  items.forEach((label, at) => {
    const [input, outputLabel, output] = items.slice(at + 1, at + 4);
    if (!isPre(input, /^input:?$/i, label) || !isPre(output, /^output:?$/i, outputLabel)) return;
    const pair = make('div', longestLine(input!) > SIDE_BY_SIDE_MAX || longestLine(output!) > SIDE_BY_SIDE_MAX ? 'samples' : 'samples beside');
    label.before(pair);
    pair.append(make('div', 'sample', make('div', 'sample-title', 'Input'), input!), make('div', 'sample', make('div', 'sample-title', 'Output'), output!));
    label.remove();
    outputLabel!.remove();
  });
}

// Every heading of the question starts a part of its own: input, output, constraints, example.
export function cleanQuestion(source: Element): string {
  const flat = cleanCopy(source);
  const whole = make('div');
  let part = make('div', 'part');
  whole.append(part);
  for (const node of Array.from(flat.childNodes)) {
    if (node instanceof Element && /^H[1-6]$/.test(node.tagName)) {
      const name = node.textContent?.trim() ?? '';
      part = make('div', `part ${/^(constraints|examples?)\b/i.exec(name)?.[0].toLowerCase().replace(/s$/, '') ?? ''}`.trim(), make('h3', '', ...Array.from(node.childNodes)));
      whole.append(part);
    } else part.append(node);
  }
  whole.querySelectorAll<HTMLElement>('.part').forEach((element) => (element.textContent?.trim() || element.querySelector('img') ? pairSamples(element) : element.remove()));
  return whole.innerHTML;
}

// "Solution 2 (hashing)", "Second approach: Sparse table", "Python solution"
const SOLUTION_HEADING = /^(solution\b|(first|second|third|fourth|fifth) approach\b|.*\bsolution$)/i;

export interface CleanAnalysis {
  html: string;
  solutions: number;
}

// Null when the page is there but empty: CSES has no analysis for some problems.
export function cleanAnalysis(source: Element): CleanAnalysis | null {
  const whole = cleanCopy(source);
  if (!whole.textContent?.trim() && !whole.querySelector('img')) return null;
  let solutions = 0;
  whole.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((heading) => {
    const isSolution = SOLUTION_HEADING.test(heading.textContent?.trim() ?? '');
    if (isSolution) solutions++;
    heading.replaceWith(make(isSolution ? 'h3' : 'h4', isSolution ? 'solution' : '', ...Array.from(heading.childNodes)));
  });
  return { html: whole.innerHTML, solutions: Math.max(solutions, 1) };
}

export const cleanOwnCode = (code: string, language: string): string => drawCode(code, languageFromCses(language), language || 'Code').outerHTML;
