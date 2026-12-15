/* The hub's own files only. The worker is registered at the root, so its scope
   reaches every app on the origin; it must therefore never touch another app's
   page or asset, and activate removes only the caches this worker made. */
const CACHE = 'hub-v10';
const ASSETS = [
  './', './index.html', './assets/site.css', './assets/ring.css', './assets/ring.js',
  './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'
];

function mine(pathname) {
  return pathname === '/' || pathname === '/index.html' ||
    pathname === '/manifest.webmanifest' ||
    pathname.indexOf('/assets/') === 0 ||
    pathname.indexOf('/p/') === 0 ||
    /^\/(icon-|og-)/.test(pathname);
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k.indexOf('hub-') === 0 && k !== CACHE).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== location.origin) return;
  if (!mine(u.pathname)) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
