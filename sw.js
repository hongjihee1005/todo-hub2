// 앱 화면 파일만 저장한다. 구글 데이터는 저장하지 않는다. 온라인이면 항상 새 파일을 먼저 받는다.
const CACHE = 'todohub-v63';
const LIB = 'todohub-lib-1';
const FILES = ['./', 'app.css', 'config.js', 'manifest.webmanifest', 'privacy.html', 'icons/board-192.png', 'icons/maker.webp', 'icons/ask-qr.png', 'js/auto.js', 'fonts/Pretendard-Regular.woff2', 'fonts/Pretendard-Bold.woff2', 'fonts/Title.woff2', 'js/app.js', 'js/core.js', 'js/demo.js', 'js/google.js', 'js/logo.js', 'js/parse.js', 'js/plan.js', 'js/marks.js', 'js/site.js', 'js/info.js', 'js/repeat.js', 'js/views/share.js', 'js/views/timebox.js', 'js/times.js', 'js/alarm.js', 'js/views/depts.js', 'js/news.js', 'js/views/news.js', 'js/views/bulk.js', 'js/hwp.js', 'js/notice.js', 'js/read-file.js', 'js/views/importer.js', 'js/setup-link.js', 'js/state.js', 'js/store.js', 'js/ui.js', 'js/views/calendar.js', 'js/views/drag.js', 'js/views/connect.js', 'js/views/day.js', 'js/views/editor.js', 'js/views/filter.js', 'js/views/entry.js', 'js/views/minical.js', 'js/views/quick.js', 'js/views/rows.js', 'js/views/board.js', 'js/views/team.js', 'js/views/wall.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('todohub-') && k !== CACHE && k !== LIB).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  // 다른 앱에서 공유한 글과 파일: 인터넷으로 보내지 않고 기기 안에 받아 두었다가 앱이 연다
  if (e.request.method === 'POST' && new URL(e.request.url).origin === location.origin && new URL(e.request.url).pathname.endsWith('/share')) return e.respondWith((async () => {
    const d = await e.request.formData(); await caches.delete('share-inbox'); const c = await caches.open('share-inbox');
    await c.put('share-text', new Response(['title', 'text', 'url'].map(k => d.get(k)).filter(x => typeof x === 'string' && x).join('\n')));
    for (const [i, f] of d.getAll('files').filter(f => f.size).slice(0, 20).entries()) await c.put('share-file' + i, new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || '공유한 파일') } }));
    return Response.redirect('./#shared', 303);
  })());
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // 파일 읽는 도구(lib/)는 크고 거의 바뀌지 않아, 한 번 받은 것을 계속 쓴다
  if (new URL(e.request.url).pathname.includes('/lib/')) return e.respondWith(caches.open(LIB).then(async c => await c.match(e.request) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })));
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
// 팝업 알림을 누르면 열려 있는 앱으로 간다
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs[0] ? cs[0].focus() : self.clients.openWindow('./'))); });
