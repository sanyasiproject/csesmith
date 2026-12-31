import { describe, expect, it } from 'vitest';
import { judgeGuess } from '../../src/engine/judge';
import type { Finding } from '../../src/engine/types';

const strong = (type: Finding['type']): Finding => ({ type, strength: 'strong' });
const weak = (type: Finding['type']): Finding => ({ type, strength: 'weak' });

describe('judgeGuess', () => {
  it('confirms a guess only with strong evidence', () => {
    expect(judgeGuess('overflow', [strong('overflow')])).toBe('match');
    expect(judgeGuess('overflow', [weak('overflow')])).toBe('possible');
  });
  it('rejects a guess when the evidence proves another bug', () => {
    expect(judgeGuess('off-by-one', [strong('overflow')])).toBe('no-match');
  });
  it('never rejects a bug that leaves the same traces', () => {
    expect(judgeGuess('edge-case', [strong('off-by-one')])).toBe('possible');
    expect(judgeGuess('infinite-loop', [strong('slow-algorithm')])).toBe('possible');
  });
  it('says so when there is no evidence', () => {
    expect(judgeGuess('modulo', [])).toBe('unknown');
    expect(judgeGuess('wrong-algorithm', [])).toBe('possible');
  });
});
