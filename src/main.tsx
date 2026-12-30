import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router';
import { App } from './App';
import { UpdatePrompt } from './components/UpdatePrompt';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('The #root element is missing from index.html');

// GitHub Pages has no server-side routing, so routes live after the # sign.
createRoot(root).render(
  <StrictMode>
    <HashRouter>
      <App />
      <UpdatePrompt />
    </HashRouter>
  </StrictMode>,
);
