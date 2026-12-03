/* RR Engineer Preview Lab Service Worker — STRICTLY SCOPED TO /lab/ ONLY */
const LAB_VER = "v2.0-lab-w4-sheets2";
const CACHE_NAME = 'rr-lab-shell-' + LAB_VER;
const SHELL_ASSETS = ['./', './index.html', './lab_app.html', './masterbook.html'];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.indexOf('rr-lab-shell-') === 0 && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

async function checkLabVersion() {
  try {
    const res = await fetch('./version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return;
    const j = await res.json();
    if (j && j.v && j.v !== LAB_VER) {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.indexOf('rr-lab-shell-') === 0).map((k) => caches.delete(k)));
      await self.registration.update();
    }
  } catch (e) {}
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Never touch anything outside our /lab/ scope directory!
  const swDir = self.location.pathname.replace(/[^/]*$/, '');
  if (!url.pathname.startsWith(swDir)) return;
  if (url.pathname.endsWith('/version.json')) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      // Match ignoring ?mob=1 query string so Desktop and Phone mode share cached lab_app.html!
      const cleanUrl = url.origin + url.pathname;
      const cached = await cache.match(cleanUrl) || await cache.match(req);
      if (cached) {
        event.waitUntil(checkLabVersion());
        return cached;
      }
      try {
        const net = await fetch(req);
        if (net && net.status === 200) {
          cache.put(cleanUrl, net.clone()).catch(() => {});
        }
        return net;
      } catch (err) {
        return cached || Response.error();
      }
    })()
  );
});
