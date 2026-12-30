import React from 'react';
import ReactDOM from 'react-dom/client';
import './theme/tokens.css';
import { applyThemePreferences, loadThemePreferences } from './theme/m3Theme';
import { App } from './App';

// Apply Material 3 tokens before first paint to prevent theme flash
applyThemePreferences(loadThemePreferences());

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // ignore registration failure in dev/sandboxed iframes
    });
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
