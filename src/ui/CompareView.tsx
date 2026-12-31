import { Fragment, useMemo } from 'react';
import { compareLines } from '../compare/compareLines';
import type { CompareRow, Side } from '../compare/types';

const CONTEXT_LINES = 3;

const Cell = ({ side, isChanged, tone }: { side: Side | null; isChanged: boolean; tone: 'minus' | 'plus' }) => (
  <>
    <td className="number">{side?.line ?? ''}</td>
    <td className={side ? (isChanged ? tone : '') : 'gap'}>{side?.text ?? ''}</td>
  </>
);

// Equal lines far from any change are folded, so the changes stand out.
function nearChanges(rows: CompareRow[]): boolean[] {
  const visible = rows.map(() => false);
  rows.forEach((row, index) => {
    if (row.kind === 'same') return;
    for (let i = Math.max(0, index - CONTEXT_LINES); i <= Math.min(rows.length - 1, index + CONTEXT_LINES); i++) visible[i] = true;
  });
  return visible;
}

export function CompareView({ left, right }: { left: string; right: string }) {
  const rows = useMemo(() => compareLines(left, right), [left, right]);
  const visible = useMemo(() => nearChanges(rows), [rows]);
  const changes = rows.filter((row) => row.kind !== 'same').length;
  if (changes === 0) return <p>Both codes are the same.</p>;
  return (
    <div className="stack" style={{ gap: 8 }}>
      <p className="muted">
        {changes} {changes === 1 ? 'line is' : 'lines are'} different.
      </p>
      <div className="compare" tabIndex={0} role="region" aria-label="Line by line comparison">
        <table>
          <colgroup>
            <col style={{ width: 40 }} />
            <col />
            <col style={{ width: 40 }} />
            <col />
          </colgroup>
          <tbody>
            {rows.map((row, index) => (
              <Fragment key={index}>
                {visible[index] ? (
                  <tr>
                    <Cell side={row.left} isChanged={row.kind !== 'same'} tone="minus" />
                    <Cell side={row.right} isChanged={row.kind !== 'same'} tone="plus" />
                  </tr>
                ) : (
                  (index === 0 || visible[index - 1]) && (
                    <tr className="fold">
                      <td colSpan={4}>⋯ same lines</td>
                    </tr>
                  )
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
