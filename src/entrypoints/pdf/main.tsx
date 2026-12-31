import { createRoot } from 'react-dom/client';
import '@fontsource/charis-sil/latin-400.css';
import '@fontsource/charis-sil/latin-400-italic.css';
import '@fontsource/charis-sil/latin-700.css';
import '@fontsource/charis-sil/latin-700-italic.css';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-700.css';
import '@fontsource/ibm-plex-sans/latin-700-italic.css';
import 'katex/dist/katex.min.css';
import { readScope } from '../../pdf/scope';
import { PdfPage } from '../../ui/pdf/PdfPage';
import '../../ui/styles.css';
import '../../ui/pdf/book.css';

createRoot(document.getElementById('root')!).render(<PdfPage scope={readScope(location.hash)} />);
