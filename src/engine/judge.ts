import { LOOK_ALIKES } from './constants';
import type { BugType, Finding, Judgement } from './types';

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
