export type RowKind = 'same' | 'changed' | 'added' | 'removed';

export interface Side {
  line: number;
  text: string;
}

export interface CompareRow {
  kind: RowKind;
  left: Side | null;
  right: Side | null;
}
