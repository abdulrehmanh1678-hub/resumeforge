import { createApp } from './app.js';

createApp({ document, window });

// Offline support. Only on https or localhost, where service workers are allowed.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* Offline mode is optional; the app works without it. */
    });
  });
}
