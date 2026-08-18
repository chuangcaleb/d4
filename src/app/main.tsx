import { createRoot } from 'react-dom/client';

// Phase 0 is a headless library; this shell exists so `vite build` has an entry.
// Phase 1 replaces it with the real app shell (05 §5.1).
const root = document.getElementById('root');
if (root) createRoot(root).render(<p>d4</p>);
