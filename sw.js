// Service worker: caches the app shell so ResumeForge works offline.
// Bump CACHE when files change so visitors get the new version.
const CACHE = 'resumeforge-v2';
const FILES = [
  './',
  './index.html',
  './favicon.svg',
  './manifest.webmanifest',
  './css/app.css',
  './css/resume.css',
  './js/main.js',
  './js/app.js',
  './js/ats.js',
  './js/editor.js',
  './js/format.js',
  './js/history.js',
  './js/insights.js',
  './js/io.js',
  './js/model.js',
  './js/path.js',
  './js/render.js',
  './js/sample.js',
  './js/store.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// Network first, so updates arrive at once; the cache is the offline fallback.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((hit) => hit || caches.match('./index.html'))),
  );
});
