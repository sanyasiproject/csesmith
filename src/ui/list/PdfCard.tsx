import { askBackground } from '../../github/askBackground';
import { ALL_SOLVED } from '../../pdf/scope';
import { Icon } from '../common';

// Opens the PDF of every solved problem.
export const PdfCard = ({ solved }: { solved: number }) => (
  <button className="shortcut" onClick={() => void askBackground({ type: 'open-pdf', scope: ALL_SOLVED })}>
    <span className="badge blue">
      <Icon name="download" />
    </span>
    <span className="grow">
      <strong>Download PDF</strong>
      <span className="muted small">{solved} solved, with solutions</span>
    </span>
  </button>
);
