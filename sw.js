// Caches the app itself so it opens without internet.
// Rates are NOT cached here: the page saves the last rate in localStorage.
// Bump VERSION whenever you change any file so phones pick up the update.
const VERSION = 'conversor-v16';
// The price reader (Tesseract.js from jsDelivr) is kept in its own cache so it
// survives app updates and works offline after the first scan.
const OCR_CACHE = 'ocr-v1';
const FILES = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  // cache: 'reload' skips the browser's HTTP cache, so an update never stores an old page
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== OCR_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('tesseract')) {
    // cache first: these files never change for a pinned version
    e.respondWith(caches.open(OCR_CACHE).then(c => c.match(e.request).then(hit => hit ||
      // scripts loaded by the reader's worker come back opaque (unreadable status); keep those too
      fetch(e.request).then(res => { if (res.ok || res.type === 'opaque') c.put(e.request, res.clone()); return res; }))));
    return;
  }
  if (url.origin !== self.location.origin) return;
  // Network first (so updates arrive), fall back to cache when offline.
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const copy = res.clone();
        caches.open(VERSION).then(c => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
