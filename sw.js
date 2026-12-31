const CACHE = 'flashword-v1';
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './assets/icon.svg',
  './src/styles/main.css',
  './src/config.js', './src/errors.js',
  './src/utils/id.js', './src/utils/storage.js', './src/utils/dom.js',
  './src/data/builtin-lists.js', './src/data/semantic-map.js',
  './src/services/image-service.js', './src/services/library-service.js',
  './src/services/mistake-service.js', './src/services/study-service.js',
  './src/ui/widgets.js', './src/ui/views/home.js', './src/ui/views/libraries.js',
  './src/ui/views/mistakes.js', './src/ui/views/settings.js', './src/ui/views/study.js',
  './src/ui/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
  ).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((hit) => hit || fetch(event.request).then((res) => {
      if (res && res.status === 200) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(event.request, copy));
      }
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
