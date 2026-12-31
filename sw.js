const CACHE = 'flashword-v10';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
  './assets/character/corner-480.png',
  './assets/character/preview.png',
  './src/styles/main.css',
  './src/config.js',
  './src/errors.js',
  './src/utils/id.js',
  './src/utils/storage.js',
  './src/utils/theme.js',
  './src/utils/dom.js',
  './src/data/vocab-extra.js',
  './src/data/builtin-lists.js',
  './src/data/semantic-map.js',
  './src/data/pose-catalog.js',
  './src/services/image-service.js',
  './src/services/library-service.js',
  './src/services/mistake-service.js',
  './src/services/article-service.js',
  './src/services/study-service.js',
  './src/ui/widgets.js',
  './src/ui/views/home.js',
  './src/ui/views/articles.js',
  './src/ui/views/study-articles.js',
  './src/ui/views/libraries.js',
  './src/ui/views/mistakes.js',
  './src/ui/views/settings.js',
  './src/ui/views/study.js',
  './src/ui/app.js'
];
const POSE_ASSETS = [
  './assets/character/poses-soft/hide_sad_low.webp',
  './assets/character/poses-soft/hide_sad_mid.webp',
  './assets/character/poses-soft/hide_smile_low.webp',
  './assets/character/poses-soft/hide_stern_low.webp',
  './assets/character/poses-soft/hide_wink_low.webp',
  './assets/character/poses-soft/hold_open_mid.webp',
  './assets/character/poses-soft/hold_smile_low.webp',
  './assets/character/poses-soft/hold_smile_mid.webp',
  './assets/character/poses-soft/hold_smile_tall.webp',
  './assets/character/poses-soft/hold_stern_mid.webp',
  './assets/character/poses-soft/jump_open_mid.webp',
  './assets/character/poses-soft/jump_open_tall.webp',
  './assets/character/poses-soft/jump_smile_tall.webp',
  './assets/character/poses-soft/jump_wink_tall.webp',
  './assets/character/poses-soft/point_open_mid.webp',
  './assets/character/poses-soft/point_smile_mid.webp',
  './assets/character/poses-soft/point_stern_low.webp',
  './assets/character/poses-soft/point_stern_mid.webp',
  './assets/character/poses-soft/point_stern_tall.webp',
  './assets/character/poses-soft/run_open_mid.webp',
  './assets/character/poses-soft/run_smile_mid.webp',
  './assets/character/poses-soft/run_smile_tall.webp',
  './assets/character/poses-soft/run_stern_mid.webp',
  './assets/character/poses-soft/serious_open_mid.webp',
  './assets/character/poses-soft/serious_sad_mid.webp',
  './assets/character/poses-soft/serious_stern_low.webp',
  './assets/character/poses-soft/serious_stern_mid.webp',
  './assets/character/poses-soft/serious_stern_tall.webp',
  './assets/character/poses-soft/squat_open_low.webp',
  './assets/character/poses-soft/squat_sad_low.webp',
  './assets/character/poses-soft/squat_smile_low.webp',
  './assets/character/poses-soft/squat_stern_low.webp',
  './assets/character/poses-soft/stand_sad_low.webp',
  './assets/character/poses-soft/stand_smile_mid.webp',
  './assets/character/poses-soft/stand_smile_tall.webp',
  './assets/character/poses-soft/stand_stern_mid.webp',
  './assets/character/poses-soft/stand_wink_tall.webp',
  './assets/character/poses-soft/surprise_open_low.webp',
  './assets/character/poses-soft/surprise_open_mid.webp',
  './assets/character/poses-soft/surprise_open_tall.webp',
  './assets/character/poses-soft/surprise_smile_mid.webp',
  './assets/character/poses-soft/think_sad_low.webp',
  './assets/character/poses-soft/think_smile_mid.webp',
  './assets/character/poses-soft/think_stern_mid.webp',
  './assets/character/poses-soft/think_stern_tall.webp',
  './assets/character/poses-soft/tired_sad_low.webp',
  './assets/character/poses-soft/tired_sad_mid.webp',
  './assets/character/poses-soft/tired_smile_low.webp',
  './assets/character/poses-soft/tired_stern_low.webp',
  './assets/character/poses-soft/wave_open_mid.webp',
  './assets/character/poses-soft/wave_smile_low.webp',
  './assets/character/poses-soft/wave_smile_mid.webp',
  './assets/character/poses-soft/wave_smile_tall.webp',
  './assets/character/poses-soft/wave_wink_mid.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS))
      .then((c) => { c.addAll(POSE_ASSETS).catch(() => {}); })
      .then(() => self.skipWaiting())
  );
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
