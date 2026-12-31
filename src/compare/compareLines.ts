import type { CompareRow, Side } from './types';

const toLines = (code: string): string[] => code.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n').map((line) => line.trimEnd());

function commonLengths(left: string[], right: string[]): Uint32Array[] {
  const table = Array.from({ length: left.length + 1 }, () => new Uint32Array(right.length + 1));
  for (let i = left.length - 1; i >= 0; i--) {
    for (let j = right.length - 1; j >= 0; j--) {
      const row = table[i]!;
      const next = table[i + 1]!;
      row[j] = left[i] === right[j] ? next[j + 1]! + 1 : Math.max(next[j]!, row[j + 1]!);
    }
  }
  return table;
}

// Removed and added lines that sit together are shown side by side as "changed".
function pairUp(removed: Side[], added: Side[]): CompareRow[] {
  return Array.from({ length: Math.max(removed.length, added.length) }, (_, index) => {
    const left = removed[index] ?? null;
    const right = added[index] ?? null;
    return { kind: left && right ? 'changed' : left ? 'removed' : 'added', left, right };
  });
}

export function compareLines(leftCode: string, rightCode: string): CompareRow[] {
  const left = toLines(leftCode);
  const right = toLines(rightCode);
  const table = commonLengths(left, right);
  const rows: CompareRow[] = [];
  let removed: Side[] = [];
  let added: Side[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length || j < right.length) {
    if (i < left.length && j < right.length && left[i] === right[j]) {
      rows.push(...pairUp(removed, added), { kind: 'same', left: { line: i + 1, text: left[i]! }, right: { line: j + 1, text: right[j]! } });
      removed = [];
      added = [];
      i++;
      j++;
    } else if (j >= right.length || (i < left.length && table[i + 1]![j]! >= table[i]![j + 1]!)) {
      removed.push({ line: i + 1, text: left[i]! });
      i++;
    } else {
      added.push({ line: j + 1, text: right[j]! });
      j++;
    }
  }
  return [...rows, ...pairUp(removed, added)];
}
