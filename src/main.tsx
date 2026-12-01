import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { syncStoresBetweenTabs } from './state/sync';
import './ui/theme.css';

const root = document.getElementById('root');
if (!root) throw new Error('Element #root ontbreekt in index.html');

// Loadouts, bank en inventaris blijven gelijk als de app in meer tabbladen openstaat.
syncStoresBetweenTabs();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
