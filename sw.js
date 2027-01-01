// 앱 화면 파일만 저장한다. 구글 데이터는 저장하지 않는다. 온라인이면 항상 새 파일을 먼저 받는다.
const CACHE = 'todohub-v35';
const FILES = ['./', 'app.css', 'config.js', 'manifest.webmanifest', 'icons/board-192.png', 'fonts/Pretendard-Regular.woff2', 'fonts/Pretendard-Bold.woff2', 'js/app.js', 'js/core.js', 'js/demo.js', 'js/google.js', 'js/logo.js', 'js/parse.js', 'js/plan.js', 'js/marks.js', 'js/site.js', 'js/setup-link.js', 'js/state.js', 'js/store.js', 'js/ui.js', 'js/views/calendar.js', 'js/views/drag.js', 'js/views/connect.js', 'js/views/day.js', 'js/views/editor.js', 'js/views/filter.js', 'js/views/entry.js', 'js/views/minical.js', 'js/views/quick.js', 'js/views/rows.js', 'js/views/board.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('todohub-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
