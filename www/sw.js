const CACHE_NAME = 'al-khatmati-v129';
const APP_SHELL = ['./', './index.html', './assets/design-system.css?v=136', './assets/heart-backup-ui.css?v=10', './date-utils.js', './student-ranking.js', './attendance-student-link.js', './mushaf-reader.js', './assets/quran-pages.json', './assets/uthmanic-hafs-v22.ttf', './assets/quran-uthmani-kitab.txt', './manifest.webmanifest', './assets/Qu.png', './assets/Kh.png', './assets/markazi-text-fonts/fonts.css'];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request).then((response) => {
    if (response && response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
    }
    return response;
  }).catch(() => caches.match('./index.html'))));
});