import type { Verdict } from '../cses/types';
import type { Language } from '../languages/types';
import { GUESSES, LOOK_ALIKES } from './constants';
import type { BugType, Finding, Judgement } from './types';

// Whole numbers in Python have no limit, so overflow is not a possible bug there.
export const guessesFor = (verdict: Verdict, language: Language | null): BugType[] =>
  (GUESSES[verdict] ?? []).filter((type) => !(language === 'python' && type === 'overflow'));

// Compares the user's guess with the evidence. It never says which bug it found.
export function judgeGuess(guess: BugType, findings: Finding[]): Judgement {
  const strong = findings.filter((finding) => finding.strength === 'strong');
  if (strong.some((finding) => finding.type === guess)) return 'match';
  const looksAlike = LOOK_ALIKES.some((group) => group.includes(guess) && strong.some((finding) => group.includes(finding.type)));
  if (looksAlike) return 'possible';
  if (strong.length > 0) return 'no-match';
  if (findings.some((finding) => finding.type === guess)) return 'possible';
  return guess === 'wrong-algorithm' ? 'possible' : 'unknown';
}
