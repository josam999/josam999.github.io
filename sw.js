/* The hub had no service worker, so a reload with the network cut fell through
   to the browser's error page. The page and its icons are cached; the HTML is
   fetched first so a new deploy is picked up, and the cache answers when the
   network does not.

   This worker is registered at the root, so its scope covers every app on the
   origin. It therefore touches only the hub's own files: another app's page or
   asset is left to that app's worker, and activate removes only the caches this
   worker made, so an update here never empties an app's offline copy. */
const CACHE = 'hub-v2';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

/* true only for a path the hub itself owns */
function mine(pathname) {
  return ASSETS.some((a) => {
    const p = a === './' ? '/' : a.replace(/^\./, '');
    return pathname === p;
  });
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.indexOf('hub-') === 0 && k !== CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== location.origin) return;
  if (!mine(u.pathname)) return;          // every other app on this origin keeps its own files
  e.respondWith((async () => {
    if (req.mode === 'navigate') {
      try {
        const res = await fetch(req);
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        return res;
      } catch (err) {
        return (await caches.match(req)) || (await caches.match('./index.html'));
      }
    }
    const hit = await caches.match(req);
    return hit || fetch(req);
  })());
});
