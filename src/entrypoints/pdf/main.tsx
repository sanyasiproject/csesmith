import { createRoot } from 'react-dom/client';
import 'katex/dist/katex.min.css';
import { readScope } from '../../pdf/scope';
import { PdfPage } from '../../ui/pdf/PdfPage';
import '../../ui/styles.css';
import '../../ui/pdf/book.css';

createRoot(document.getElementById('root')!).render(<PdfPage scope={readScope(location.hash)} />);
