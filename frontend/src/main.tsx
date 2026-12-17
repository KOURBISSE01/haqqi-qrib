import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import MvpDemo from './MvpDemo';
import './styles.css';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // L’application et son cache local restent utilisables sans service worker.
    });
  });
}

// L’application complète est la page principale, protégée par l’authentification Firebase.
// La lettre de démonstration reste accessible sur /mvp (démo publique, sans données utilisateur).
const legacyDemo = window.location.pathname.startsWith('/mvp');
createRoot(document.getElementById('root')!).render(
  <StrictMode>{legacyDemo ? <MvpDemo /> : <App />}</StrictMode>,
);
