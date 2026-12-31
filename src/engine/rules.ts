import { INT_MAX, MODULI, TWO_32, TWO_64 } from './constants';
import { tokenize, toInteger } from './tokens';
import type { FailedCase, FailureContext, Finding, Strength } from './types';

const TINY_INPUT = 24;
const LARGE_INPUT = 20_000;
const HUGE_VALUE = 1_000_000n;
// Python stops at 1,000 levels of recursion unless the code raises the limit.
const PYTHON_DEPTH = 900;

type NumberPair = [expected: bigint, actual: bigint];

const abs = (value: bigint): bigint => (value < 0n ? -value : value);
const strengthOf = (isStrong: boolean): Strength => (isStrong ? 'strong' : 'weak');

function wrongNumbers(failed: FailedCase): NumberPair[] {
  const expected = tokenize(failed.expected);
  const actual = tokenize(failed.actual);
  if (expected.length !== actual.length) return [];
  return expected.flatMap((token, index): NumberPair[] => {
    const left = toInteger(token);
    const right = toInteger(actual[index]);
    return left !== null && right !== null && left !== right ? [[left, right]] : [];
  });
}

const largestInput = (failed: FailedCase): bigint =>
  tokenize(failed.input).reduce((max, token) => {
    const value = abs(toInteger(token) ?? 0n);
    return value > max ? value : max;
  }, 0n);

const usesWideNumbers = (code: string): boolean => /long\s+long|int64|\bll\b|__int128/.test(code);

function isModuloMiss([expected, actual]: NumberPair): boolean {
  return MODULI.some((mod) => {
    if (expected < 0n || expected >= mod) return false;
    const wrapped = ((actual % mod) + mod) % mod;
    return wrapped === expected && (actual >= mod || actual < 0n);
  });
}

function checkModulo(context: FailureContext): Finding[] {
  const missed = context.cases.some((failed) => wrongNumbers(failed).some(isModuloMiss));
  return missed ? [{ type: 'modulo', strength: 'strong' }] : [];
}

function checkOverflow(context: FailureContext): Finding[] {
  if (context.language === 'python') return [];
  const pairs = context.cases.flatMap(wrongNumbers);
  const wraps = pairs.some(([expected, actual]) => {
    const gap = expected - actual;
    return gap % TWO_32 === 0n || gap % TWO_64 === 0n;
  });
  if (wraps) return [{ type: 'overflow', strength: 'strong' }];
  const narrow = !usesWideNumbers(context.code);
  const tooBig = pairs.some(([expected, actual]) => expected > INT_MAX && abs(actual) <= INT_MAX + 1n);
  const wentNegative = pairs.some(([expected, actual]) => expected >= 0n && actual < 0n);
  if (tooBig && (narrow || wentNegative)) return [{ type: 'overflow', strength: 'strong' }];
  return tooBig || wentNegative ? [{ type: 'overflow', strength: 'weak' }] : [];
}

function sameCase(expected: string[], actual: string[]): boolean {
  return expected.length === actual.length && expected.every((token, index) => token.toLowerCase() === actual[index]?.toLowerCase());
}

function hasExtraWords(expected: string[], actual: string[]): boolean {
  if (expected.length === 0 || actual.length <= expected.length) return false;
  const extra = actual.length - expected.length;
  const fits = (offset: number) => expected.every((token, index) => token === actual[index + offset]);
  const isWords = actual.some((token) => /[a-z:=]/i.test(token)) && !expected.some((token) => /[a-z]/i.test(token));
  return (fits(0) || fits(extra)) && (isWords || extra > 1);
}

function checkFormat(context: FailureContext): Finding[] {
  const wrong = context.cases.filter((failed) => failed.verdict === 'wrong-answer');
  if (wrong.length === 0) return [];
  const matches = wrong.filter((failed) => {
    const expected = tokenize(failed.expected);
    const actual = tokenize(failed.actual);
    const glued = expected.length > 1 && actual.length === 1 && expected.join('') === actual[0];
    return sameCase(expected, actual) || hasExtraWords(expected, actual) || glued;
  });
  return matches.length ? [{ type: 'output-format', strength: strengthOf(matches.length === wrong.length) }] : [];
}

function isOneAway(failed: FailedCase): boolean {
  const expected = tokenize(failed.expected);
  const actual = tokenize(failed.actual);
  if (expected.length === actual.length) {
    const pairs = wrongNumbers(failed);
    return pairs.length > 0 && pairs.every(([left, right]) => abs(left - right) === 1n);
  }
  if (Math.abs(expected.length - actual.length) !== 1) return false;
  const [short, long] = expected.length < actual.length ? [expected, actual] : [actual, expected];
  return short.length > 0 && (short.every((token, i) => token === long[i]) || short.every((token, i) => token === long[i + 1]));
}

function checkOffByOne(context: FailureContext): Finding[] {
  const near = context.cases.filter(isOneAway).length;
  if (near === 0) return [];
  return [{ type: 'off-by-one', strength: strengthOf(near === context.cases.length && near > 1) }];
}

const isSmallest = (failed: FailedCase): boolean => {
  const tokens = tokenize(failed.input);
  const size = toInteger(tokens[0]);
  return size !== null && size <= 1n;
};

function checkEdgeCase(context: FailureContext): Finding[] {
  const small = context.cases.filter(isSmallest).length;
  const isRare = context.totalTests >= 4 && context.failedTests / context.totalTests <= 0.35;
  if (small > 0 && isRare) return [{ type: 'edge-case', strength: 'strong' }];
  return small > 0 || isRare ? [{ type: 'edge-case', strength: 'weak' }] : [];
}

const usesSlowIo = ({ code, language }: FailureContext): boolean => {
  if (language === 'python') return /\binput\s*\(/.test(code) && !/sys\.stdin|open\(0/.test(code);
  return (/\bcin\b|\bcout\b/.test(code) && !/sync_with_stdio/.test(code)) || /<<\s*(std::)?endl/.test(code);
};

function checkTooSlow(context: FailureContext): Finding[] {
  const late = context.cases.filter((failed) => failed.verdict === 'time-limit');
  if (late.length === 0) return [];
  const words = (failed: FailedCase) => tokenize(failed.input).length + tokenize(failed.expected).length;
  const isTiny = late.some((failed) => words(failed) <= TINY_INPUT && largestInput(failed) <= 1000n);
  if (isTiny) return [{ type: 'infinite-loop', strength: 'strong' }];
  const isHeavyIo = late.some((failed) => words(failed) >= LARGE_INPUT) && usesSlowIo(context);
  const isLarge = late.some((failed) => words(failed) >= LARGE_INPUT || largestInput(failed) >= HUGE_VALUE);
  const slow: Finding = { type: 'slow-algorithm', strength: strengthOf(isLarge && !isHeavyIo) };
  return isHeavyIo ? [{ type: 'slow-io', strength: 'weak' }, slow] : [slow];
}

const callsItself = (code: string): boolean =>
  Array.from(code.matchAll(/\b([a-z_]\w*)\s*\([^;{}()]*\)\s*\{/gi)).some((match) => {
    const name = match[1] ?? '';
    if (/^(if|for|while|switch|main)$/.test(name)) return false;
    return new RegExp(`\\b${name}\\s*\\(`).test(code.slice((match.index ?? 0) + match[0].length));
  });

// In Python the body of a function is everything indented deeper than its "def".
const callsItselfInPython = (code: string): boolean =>
  Array.from(code.matchAll(/^([ \t]*)def\s+(\w+)\s*\(.*$/gm)).some((match) => {
    const [line, indent = '', name = ''] = match;
    const rest = code.slice((match.index ?? 0) + line.length + 1).split('\n');
    const end = rest.findIndex((text) => text.trim() !== '' && text.search(/\S/) <= indent.length);
    const body = (end === -1 ? rest : rest.slice(0, end)).join('\n');
    return new RegExp(`(?<![\\w.])${name}\\s*\\(`).test(body);
  });

function mayRecurseTooDeep({ code, language }: FailureContext, crashed: FailedCase[]): boolean {
  const reaches = (size: number, value: bigint) => crashed.some((failed) => tokenize(failed.input).length >= size || largestInput(failed) >= value);
  if (language !== 'python') return reaches(LARGE_INPUT, HUGE_VALUE) && callsItself(code);
  return reaches(PYTHON_DEPTH, BigInt(PYTHON_DEPTH)) && callsItselfInPython(code);
}

function checkCrash(context: FailureContext): Finding[] {
  const crashed = context.cases.filter((failed) => failed.verdict === 'runtime-error' || failed.verdict === 'memory-limit');
  if (crashed.length === 0) return [];
  const findings: Finding[] = [{ type: 'array-size', strength: 'weak' }];
  if (mayRecurseTooDeep(context, crashed)) findings.push({ type: 'recursion', strength: 'weak' });
  const hasZero = crashed.some((failed) => tokenize(failed.input).includes('0') || isSmallest(failed));
  if (hasZero && /[/%]\s*\(?\s*[a-z_]/i.test(context.code)) findings.push({ type: 'divide-by-zero', strength: 'weak' });
  return findings;
}

const RULES = [checkModulo, checkOverflow, checkFormat, checkOffByOne, checkTooSlow, checkCrash, checkEdgeCase];

// Strong findings first; the order of RULES decides between equals.
export function findBugs(context: FailureContext): Finding[] {
  const findings = RULES.flatMap((rule) => rule(context));
  return [...findings.filter((item) => item.strength === 'strong'), ...findings.filter((item) => item.strength === 'weak')];
}
