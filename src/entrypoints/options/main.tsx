import { createRoot } from 'react-dom/client';
import { Options } from '../../ui/options/Options';
import '../../ui/styles.css';

const theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
createRoot(document.getElementById('root')!).render(<Options theme={theme} />);
