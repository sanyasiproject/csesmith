import { fetchText } from '../../cses/api';
import type { ResultPage, TestResult } from '../../cses/types';
import type { FailedCase, FailureContext } from '../../engine/types';
import { languageFromCses } from '../../languages/helpers';

const MAX_CASES = 3;
const SHORT_INPUT = 600;

const isShort = (test: TestResult): boolean => test.inputPreview.length <= SHORT_INPUT && !/(\.\.\.|…)\s*$/.test(test.inputPreview);

// The smallest failed test first, plus up to two more small ones as extra evidence.
export function chooseTests(failed: TestResult[]): TestResult[] {
  const [smallest, ...others] = [...failed].sort((a, b) => a.inputPreview.length - b.inputPreview.length || a.number - b.number);
  return smallest ? [smallest, ...others.filter(isShort).slice(0, MAX_CASES - 1)] : [];
}

async function loadCase(test: TestResult): Promise<FailedCase> {
  const read = (url: string | null) => (url ? fetchText(url) : Promise.resolve(''));
  const [input, expected, actual] = await Promise.all([read(test.inputUrl), read(test.expectedUrl), read(test.actualUrl)]);
  return { verdict: test.verdict, input, expected, actual };
}

export async function loadFailure(result: ResultPage): Promise<FailureContext> {
  const failed = result.tests.filter((test) => test.verdict !== 'accepted' && test.verdict !== 'pending');
  const chosen = chooseTests(failed);
  const [smallest] = chosen;
  if (!smallest?.inputUrl) throw new Error('CSES did not show the failed tests of this submission.');
  const cases: FailedCase[] = [];
  for (const test of chosen) cases.push(await loadCase(test));
  return { verdict: smallest.verdict, cases, failedTests: failed.length, totalTests: result.tests.length, code: result.code, language: languageFromCses(result.language) };
}
