// What a PDF holds. "value" is the number of the problem, the name of the topic, or empty for all solved problems.
export interface PdfScope {
  kind: 'task' | 'topic' | 'all';
  value: string;
}

export const ALL_SOLVED: PdfScope = { kind: 'all', value: '' };

// The end of the PDF page's address: #task=1068, #topic=Graph+Algorithms, or nothing.
export const writeScope = ({ kind, value }: PdfScope): string => (kind === 'all' ? '' : `#${new URLSearchParams({ [kind]: value })}`);

export function readScope(hash: string): PdfScope {
  const address = new URLSearchParams(hash.slice(1));
  for (const kind of ['task', 'topic'] as const) {
    const value = address.get(kind);
    if (value) return { kind, value };
  }
  return ALL_SOLVED;
}
