// 앱 데이터·코드를 고치면 이 이름의 버전을 올려 주세요 (예전 캐시 자동 삭제)
const CACHE_NAME = 'pe-ai-sports-talk-v1.7.1';
const CORE_ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/config.js',
  './js/icons.js',
  './js/korean-search.js',
  './js/svg-diagrams.js',
  './js/qr-svg.js',
  './js/classroom-media.js',
  './js/arcade-games.js',
  './js/games.js',
  './js/live-quiz.js',
  './js/app.js',
  './data/sports-wiki.json',
  './data/sports-events.json',
  './data/sports-lab.json',
  './data/qa-database.json',
  './data/quiz-bank.json',
  './data/videos.json',
  './assets/icon.svg',
  './manifest.webmanifest'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// 네트워크 우선: 온라인이면 항상 최신 자료(규칙 수정 등)를 받고, 오프라인일 때만 저장본 사용
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((cached) => cached || caches.match('./index.html')))
  );
});
