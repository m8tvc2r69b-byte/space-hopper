// Offline cache. VERSION is rewritten by tools/stamp-version.mjs on every
// deploy, so a redeploy installs a fresh cache and the page reloads itself.
const VERSION = '13765818e2af';
const CACHE = 'space-hopper-' + VERSION;
const FILES = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './js/main.js',
  './js/config.js',
  './js/physics.js',
  './js/world.js',
  './js/game.js',
  './js/palette.js',
  './js/render.js',
  './js/input.js',
  './js/storage.js',
  './js/ui.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('space-hopper-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(caches.match('./index.html').then((r) => r || fetch(req)));
    return;
  }
  event.respondWith(caches.match(req, { ignoreSearch: true }).then((r) => r || fetch(req)));
});
