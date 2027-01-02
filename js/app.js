// 시작, 화면 전환, 공통 클릭 처리
import * as G from './google.js';
import { watchDrop, openImporter } from './views/importer.js';
import { store } from './store.js';
import { drawLogo } from './logo.js';
import { addDays } from './core.js';
import { today, syncMarks, syncSites, refreshSite, S, load, onChange, changed, restoreCache, persist } from './state.js';
import { $, $$, esc, toast, openDialog, closeDialog, fitWide } from './ui.js';
import { receiveLink, acceptIncoming } from './setup-link.js';
import { mountQuick, drawQuick, quickToggle } from './views/quick.js';
import { mountFilter, drawFilter, clearWho, settle } from './views/filter.js';
import { mountWeek, drawWeek } from './views/board.js';
import { mountCalendar, drawCalendar, addHere } from './views/calendar.js';
import { mountWall, drawWall } from './views/wall.js';
import { mountTeam, drawTeam } from './views/team.js';
import { mountConnect, drawConnect, openGroup } from './views/connect.js';
import { openEditor } from './views/editor.js';
import { tick } from './views/rows.js';
import { openNews } from './views/news.js';
import { due } from './alarm.js';
import './views/drag.js';

const VIEWS = { week: ['주간', mountWeek, drawWeek], month: ['월간', mountCalendar, drawCalendar], team: ['담당별', mountTeam, drawTeam], connect: ['설정', mountConnect, drawConnect] };
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const GEAR = icon('<path d="M10.2 5.3L10.5 2.8L13.5 2.8L13.8 5.3L15.4 6.0L17.5 4.5L19.5 6.5L18.0 8.5L18.7 10.2L21.2 10.5L21.2 13.5L18.7 13.8L18.0 15.4L19.5 17.5L17.5 19.5L15.4 18.0L13.8 18.7L13.5 21.2L10.5 21.2L10.2 18.7L8.5 18.0L6.5 19.5L4.5 17.5L6.0 15.5L5.3 13.8L2.8 13.5L2.8 10.5L5.3 10.2L6.0 8.5L4.5 6.5L6.5 4.5L8.5 6.0z"/><circle class="h" cx="12" cy="12" r="2.9"/>');
const TURN = icon('<path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5M19.8 3.4v4.4h-4.4"/>');
const WEEK = icon('<path d="M4 5.500h16M4 12h16M4 18.500h10"/>'), MONTH = icon('<path d="M4 5.500h16v14.500H4zM4 10h16M9.300 10v10M14.700 10v10M4 15h16"/>'), TEAM = icon('<path d="M4 4.500h4.300v15H4zM9.900 4.500h4.300v10H9.900zM15.800 4.500h4.200v13h-4.200z"/>');
const link = (k, pic) => `<a href="#${k}" data-nav="${k}" aria-label="${VIEWS[k][0]}" title="${VIEWS[k][0]}">${pic}<em>${VIEWS[k][0]}</em></a>`;

function shell() {
  $('#app').innerHTML = `<header><div class="in top"><a class="brand" href="#week"><img id="logo" alt="">T할일모아</a><button id="turn" data-act="refresh">${TURN}</button><div id="wday"><p id="wdate"></p><p id="wsum"></p><div id="wbar" role="img" hidden></div><div id="wcal" class="cal" role="group" aria-label="날짜 고르기"></div></div><div id="filter"></div><div class="menu"><nav class="views" aria-label="보기">${link('week', WEEK)}${link('month', MONTH)}${link('team', TEAM)}</nav><span class="tools">${link('connect', GEAR)}</span></div></div></header>
    <main class="in"><div id="qbox"></div><div id="notes"></div><div id="view"></div></main>`;
  mountWall(); mountQuick($('#qbox')); mountFilter($('#filter')); onChange(draw); drawLogo(); route();
}
function route() {
  if (!$('#view')) return;
  const k = location.hash.slice(1); S.view = [k, store.get('view'), 'week'].find(x => VIEWS[x]);
  if (S.view !== 'connect') persist('view', S.view); // 다음에 열 때 마지막 보기로
  if (S.view !== 'week') S.q = '';
  $$('[data-nav]').forEach(a => a.dataset.nav === S.view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#qbox').hidden = S.view === 'connect'; $('#filter').hidden = S.view === 'connect'; $('header').className = 'h-' + S.view; $('#view').className = 'v-' + S.view; $('main').className = 'in m-' + S.view;
  VIEWS[S.view][1]($('#view')); settle(); draw(); scrollTo(0, 0);
}
// 창 크기나 글자 크기가 바뀌어 PC 화면과 좁은 화면이 갈리면 다시 그린다. 쓰던 글은 두고 화면만 바꾼다
const refit = () => { if (fitWide() && $('#view')) S.view === 'connect' ? drawConnect() : route(); else if ($('#view')) settle(); };
addEventListener('resize', refit); addEventListener('textsize', refit);
function draw() {
  $('#notes').innerHTML = [
    S.demo && G.configured() && `<p class="demo">예시 데이터입니다. <button class="btn" data-act="exitdemo">예시 끝내기</button></p>`,
    S.needLogin && `<p class="warn">구글 로그인 시간이 끝났습니다. ${S.at ? '마지막으로 불러온 내용을 보여 드리고 있습니다. ' : ''}<button class="btn" data-act="login">다시 로그인</button></p>`,
    S.errors.length && `<p class="warn">불러오지 못한 곳이 있습니다.<br>${S.errors.map(esc).join('<br>')}</p>`,
    S.news.length && S.view !== 'connect' && `<p class="news"><button class="btn" data-act="news">함께 쓰는 곳에서 바뀐 일 ${S.news.length}건 보기</button></p>`,
  ].filter(Boolean).join('');
  const b = $('[data-act=refresh]'); b.disabled = S.loading; b.title = S.loading ? '불러오는 중' : '새로고침'; b.setAttribute('aria-label', b.title);
  drawFilter(); drawQuick(); drawWall(); VIEWS[S.view][2]();
}
function offerIncoming() {
  const list = store.get('incoming'); if (!list) return;
  const el = openDialog(`<h2>받은 설정을 추가할까요?</h2><p>스프레드시트 ${list.length}개가 연결됩니다. 아는 사람이 보낸 링크일 때만 추가하세요.</p><ul>${list.map(s => `<li>${esc(s.name)}</li>`).join('')}</ul>${list.some(s => s.on) ? '<label class="check"><input type="checkbox" id="inon"><span>새 할 일을 이 시트에 저장</span></label><p class="sub">내 PC와 폰에서 똑같이 쓰려면 켜세요. 동료의 시트라면 꺼 두는 편이 안전합니다.</p>' : ''}<button class="btn main" id="yes">추가</button> <button class="btn" id="no">추가 안 함</button>`);
  $('#yes', el).onclick = () => { acceptIncoming(list, !!$('#inon', el)?.checked); closeDialog(); load(); };
  $('#no', el).onclick = () => { store.del('incoming'); closeDialog(); };
}
async function startDemo() {
  const d = await import('./demo.js'); G.useTransport(d.demoTransport);
  Object.assign(S, { demo: true, sheets: d.demoConfig(), calPick: null, saveTo: null, siteFar: {}, marks: {}, pend: {}, news: [], trash: [], span: null, items: [], groups: [], at: null, needLogin: false, who: '', colors: {} }); shell(); return load();
}
function welcome(err) {
  $('#app').innerHTML = `<div class="welcome"><div class="wl"><p class="wname"><img src="icons/board-192.png" alt="">T할일모아</p><h1>캘린더와 여러 시트의 할&nbsp;일을 한&nbsp;화면에 모아 봅니다</h1><p>새로 쓴 일은 내가 정한 한 곳에 저장하고, 완료 표시까지 한 번에 합니다.</p>${err ? `<p class="warn">${esc(err)}</p>` : ''}
    <button class="btn main" data-act="login">구글로 로그인</button> <button class="btn" data-act="demo">예시로 둘러보기</button>
    <p class="wlinks"><a href="https://hongjihee1005.github.io/hong_teacher/work/todo/index.html">처음 사용 안내</a><a href="privacy.html">개인정보 안내</a></p></div><img class="wpic" src="icons/week.webp" width="1440" height="900" alt="이번 주 할 일이 날짜마다 한 칸씩 놓인 주간 화면"></div>`;
}
// 켜 둔 채 자정이 지나면 오늘로 넘어간다. 다른 날을 보고 있었으면 그대로 둔다
let day = today();
function newDay() { const t = today(); if (t === day) return false; if (S.calDay === day) { S.calDay = t; S.month = t.slice(0, 7); } if (addDays(t, 93) > S.to) S.to = addDays(t, 93); day = t; return true; }
setInterval(() => { if (!document.hidden && $('#view') && newDay()) { changed(); if (!S.demo && G.loggedIn()) load(); } }, 60e3);
// 앱으로 돌아오면: 로그인이 끝났으면 화면 없이 갱신하고, 5분이 지났으면 다시 읽고, 아니면 체크만 맞춘다. 쓰던 글이 있으면 건드리지 않는다
const typing = () => $('#dialog').open || $$('input:not([type=checkbox],[type=file]),textarea', $('#app')).some(x => x.value && x.id !== 'myname');
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !$('#view')) return;
  const next = newDay(); if (next) changed();
  if (S.demo || !S.at || typing()) return;
  if (!G.loggedIn()) { if (!S.needLogin && navigator.onLine && store.get('email')) G.login(true); return; }
  refreshSite(); if (next || Date.now() - S.at > 3e5) load(); else { syncMarks().catch(() => {}); syncSites().catch(() => {}); }
});
// 이 앱의 팝업: 화면을 보고 있으면 앱 안의 창으로, 다른 창을 보고 있으면 기기 알림으로 띄운다
let sent = store.get('popSent', []), busy = false;
async function alarm() {
  if (busy || !store.get('pop') || !S.at || S.loading || !$('#view')) return;
  const seen = document.visibilityState === 'visible', now = new Date(), list = due(S.groups, now, sent); if (!list.length || (seen && $('#dialog').open)) return;
  busy = true; sent = [...sent.filter(k => k.startsWith(today())), ...list.map(x => x.key)]; if (!S.demo) store.set('popSent', sent);
  try {
    if (!seen && 'Notification' in window && Notification.permission === 'granted') { const r = await navigator.serviceWorker?.getRegistration(); for (const x of list) { const o = { body: x.lines.slice(0, 5).join('\n'), icon: 'icons/board-192.png', tag: x.key }; if (r) await r.showNotification(x.title, o); else new Notification(x.title, o); } }
    if (!$('#dialog').open) { const el = openDialog(`${list.map(x => `<h2>${esc(x.title)}</h2><ul class="newsl">${x.lines.slice(0, 12).map(l => `<li>${esc(l)}</li>`).join('')}${x.lines.length > 12 ? `<li>그 밖에 ${x.lines.length - 12}개</li>` : ''}</ul>`).join('')}<div class="askb"><button type="button" class="btn main" data-act="close">확인</button></div>`, 'small'); $('.main', el).focus(); }
  } catch { /* 기기 알림이 막혀 있으면 앱 안의 창만 쓴다 */ } finally { busy = false; }
}
setInterval(alarm, 15e3); setTimeout(alarm, 3e3);
watchDrop();
const actions = { tolink: () => { openGroup('link'); location.hash = '#connect'; }, write: quickToggle, refresh: load, news: openNews, close: closeDialog, login: () => G.login(), demo: startDemo, exitdemo: () => location.reload() };
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.target.closest('input,textarea,select,dialog')) return;
  if (e.key === 'n' || e.key === 'ㅜ') { e.preventDefault(); S.view === 'month' && matchMedia('(min-width:621px)').matches ? addHere() : S.view !== 'connect' && quickToggle(); } else if (e.key === '/' && $('#q')) { e.preventDefault(); if ($('#q').hidden) $('#find').click(); else $('#q').focus(); }
});
document.addEventListener('click', e => {
  // PC에는 전화 앱이 없을 수 있으니 번호를 복사해 둔다
  const tel = e.target.closest('a[href^="tel:"]'); if (tel && matchMedia('(pointer:fine)').matches) { const n = tel.dataset.tel || tel.getAttribute('href').slice(4); navigator.clipboard?.writeText(n).then(() => toast(`전화번호 ${n}을(를) 복사했습니다.`), () => toast(`전화번호는 ${n}입니다.`)); }
  const b = e.target.closest('[data-act]'); if (b) return void actions[b.dataset.act]();
  if (e.target.closest('.chip')) return clearWho();
  const o = e.target.closest('[data-open]'), g = o && S.groups.find(x => x.id === o.dataset.open); if (g) openEditor({ g });
});
document.addEventListener('change', e => { if (e.target.dataset?.done) tick(e.target.dataset.done, e.target.checked, e.target); });
addEventListener('hashchange', route);

// 안드로이드에서 다른 앱의 글이나 파일을 이 앱으로 공유하면 서비스 워커가 기기 안에 받아 둔다(sw.js)
const INBOX = 'share-inbox';
async function takeShared() {
  if (!('caches' in window) || $('#dialog').open || !await caches.has(INBOX)) return;
  const c = await caches.open(INBOX), text = await (await c.match('share-text'))?.text() || '', files = [];
  for (const k of await c.keys()) { const r = await c.match(k), n = r.headers.get('x-name'); if (n) files.push(new File([await r.blob()], decodeURIComponent(n), { type: r.headers.get('content-type') || '' })); }
  await caches.delete(INBOX); if (text.trim() || files.length) openImporter({ text, files });
}
function start() {
  if (location.hash === '#shared') history.replaceState(null, '', location.pathname);
  if (!G.configured()) return startDemo().then(takeShared); // 구글 연결 설정 전에는 예시로 연다
  const linkError = receiveLink(), r = G.finishLogin(), email = store.get('email');
  if (r?.error && !((r.silent || r.ask) && email)) return welcome(r.error);
  if (!G.loggedIn() && email && !r && navigator.onLine) return G.login(true); // 로그인했던 기기는 화면 없이 갱신
  restoreCache(); if (r?.ask) { openGroup('link'); location.hash = '#connect'; }
  if (G.loggedIn()) { shell(); offerIncoming(); load().then(takeShared); } else if (email) { S.needLogin = true; shell(); } else welcome();
  if (linkError) toast(linkError);
  if (r?.ask) { if (r.error) toast(r.error); else G.driveFolder().then(() => { toast('파일 저장을 켰습니다.'); changed(); }).catch(e => { S.driveErr = e.message; changed(); }); }
}
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
document.documentElement.dataset.size = store.get('size') || ''; fitWide();
start();
