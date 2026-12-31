export const CSES_ORIGIN = 'https://cses.fi';
export const LIST_URL = `${CSES_ORIGIN}/problemset/`;

// Every CSES selector lives here, so a change on the site is fixed in one file.
export const SELECTORS = {
  account: '.header a.account',
  darkFlag: '#darkmode-enabled',
  content: '.content-wrapper > .content',
  title: '.title-block h1',
  sidebar: '.nav.sidebar',
  listSections: '.content > h2',
  taskList: 'ul.task-list',
  statement: '.content > .md',
  constraints: 'ul.task-constraints li',
  summaryRows: '.content table.summary-table tr, .content table:first-of-type tr',
  code: 'pre.prettyprint, pre.linenums',
  testHeading: 'h4[id^="test"]',
  submitLanguage: 'select[name="lang"]',
  submitOption: 'select[name="option"]',
  submitFile: 'input[type="file"][name="file"]',
  submitToken: 'input[name="csrf_token"]',
} as const;

export const MAX_CODE_BYTES = 128 * 1024;
export const REQUEST_GAP_MS = 400;
