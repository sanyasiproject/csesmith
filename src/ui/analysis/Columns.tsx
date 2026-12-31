import { countOf } from '../common';
import { useTip } from './useTip';

export interface Column {
  name: string;
  value: number;
  // Written under the column. Left out where there is no room.
  tick?: string;
}

interface Props {
  title: string;
  // What is counted, for one and for many.
  unit: [one: string, many: string];
  columns: Column[];
  // Says where the highest column is, for example "Most on Sunday".
  describeTop: (name: string) => string;
}

const STEPS = [1, 1.5, 2, 3, 4, 5, 6, 8, 10];

// The next round number whose half is a whole number too.
function roundUp(value: number): number {
  const size = 10 ** Math.floor(Math.log10(Math.max(1, value)));
  return STEPS.map((step) => step * size).find((step) => step >= value && step % 2 === 0) ?? value;
}

export function Columns({ title, unit, columns, describeTop }: Props) {
  const { frame, tip, show, hide } = useTip();
  const highest = Math.max(...columns.map(({ value }) => value));
  const top = roundUp(highest);
  const best = columns.find(({ value }) => value === highest);
  return (
    <figure className="chart">
      <figcaption>
        <h3>{title}</h3>
        <p className="muted small">{highest > 0 && best ? describeTop(best.name) : 'Nothing yet'}</p>
      </figcaption>
      <div className="plot" ref={frame} onPointerLeave={hide} role="img" aria-label={`${title}: ${columns.map(({ name, value }) => `${name} ${value}`).join(', ')}`}>
        {[top, top / 2].map((line) => (
          <div key={line} className="line" style={{ bottom: `${(line / top) * 100}%` }}>
            <span className="small muted">{line.toLocaleString('en')}</span>
          </div>
        ))}
        {columns.map((column) => (
          <div key={column.name} className="column" onPointerEnter={(event) => show(event.currentTarget.querySelector('.fill') ?? event.currentTarget, countOf(column.value, ...unit), column.name)}>
            {column === best && highest > 0 && <span className="cap small" style={{ bottom: `${(column.value / top) * 100}%` }}>{column.value.toLocaleString('en')}</span>}
            <span className="fill" style={{ height: `${(column.value / top) * 100}%`, minHeight: column.value > 0 ? 2 : 0 }} />
            {column.tick !== undefined && <span className="tick small muted">{column.tick}</span>}
          </div>
        ))}
        {tip}
      </div>
    </figure>
  );
}
