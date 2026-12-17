const CACHE_NAME = 'al-khatmati-v37';
const APP_SHELL = ['./', './index.html', './date-utils.js', './student-ranking.js', './attendance-student-link.js', './manifest.webmanifest', './assets/Qu.png', './assets/Kh.png', './assets/navy-geometric-tile.jpg', './assets/Screenshot_٢٠٢٦١٢١٨_٠٠١٥٢٩_ChatGPT.jpg', './premium-frame.css', './premium-frame.js', './assets/markazi-text-fonts/fonts.css'];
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