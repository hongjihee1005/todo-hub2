// 담당별 화면: 사람(또는 고른 분류, 부서)마다 한 칸. 밀린 일, 오늘, 이번 주, 다음을 가로로 맞춰 견줘 본다. 좁은 화면에서는 이름표를 눌러 한 사람씩 본다
import { S, today, visible, covers, byTime, names, keysOf, colorOf, ensureRange, persist, changed } from '../state.js';
import { addDays, dayDiff, fromISO } from '../core.js';
import { $, $$, esc, wide } from '../ui.js';
import { store } from '../store.js';
import { list, md, dateText, fresh as none, hello } from './rows.js';
import { openShare } from './share.js';
import { quickWith } from './quick.js';

const NONE = { owner: '담당 없음', cat: '분류 없음', dept: '부서 없음' }, TITLE = { owner: '담당별', cat: '분류별', dept: '부서별' };
const order = (a, b) => a.done - b.done || (a.date || '9').localeCompare(b.date || '9') || byTime(a, b);

export function mountTeam(root) {
  S.calDay = today(); S.month = S.calDay.slice(0, 7);
  root.innerHTML = `<div class="tmh"><h1 id="tname"></h1><button class="chip" hidden></button><span class="tmm"><button id="tdone"></button><button id="tshare">업무 복사</button></span></div><div id="tabs" role="tablist" aria-label="담당 고르기"></div><div id="team"></div>`;
  $('#tdone').onclick = () => { S.done = !S.done; drawTeam(); }; $('#tshare').onclick = openShare;
  const pickTab = n => { S.tab = n; persist('tab', n); drawTeam(); $('#tabs [aria-selected=true]')?.focus({ preventScroll: true }); };
  $('#tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) pickTab(b.dataset.tab); };
  $('#tabs').onkeydown = e => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!n) return; e.preventDefault(); const l = $$('#tabs [data-tab]'), x = l[(l.findIndex(b => b.dataset.tab === S.tab) + n + l.length) % l.length]; pickTab(x.dataset.tab); };
  $('#team').onclick = e => { if (e.target.id === 'tfar') { S.far = true; return drawTeam(); } const n = e.target.closest('[data-new]')?.dataset.new; if (n) quickWith(n); };
  ensureRange(addDays(S.calDay, -7), addDays(S.calDay, 8));
}
export function drawTeam() {
  const t = today(), sat = addDays(t, 6 - fromISO(t).getDay()), by = S.by in TITLE ? S.by : 'owner';
  $('#tname').textContent = `${TITLE[by]} 할 일`; $('#tdone').textContent = S.done ? '완료 숨기기' : '완료 보기';
  if (S.loading && !S.at) { $('#tabs').innerHTML = ''; $('#team').innerHTML = '<p class="none">불러오는 중입니다.</p>'; return; }
  if (none()) { $('#tabs').innerHTML = ''; $('#team').innerHTML = hello(); return; }
  const box = { late: [], now: [], week: [], next: [], old: [] }; let more = 0;
  for (const g of visible('').sort(order)) {
    const last = g.until || g.date;
    if (!g.date) box.next.push(g);
    else if (covers(g, t)) box.now.push(g);
    else if (last < t) { if (g.done) { if (dayDiff(last, t) <= 14) box.old.unshift(g); } else if (g.tracked) box.late.push(g); } // 지난 일반 일정은 할 일이 아니므로 뺀다
    else if (g.date <= sat) box.week.push(g);
    else if (S.far || dayDiff(sat, g.date) <= (g.plan ? 7 : 31)) box.next.push(g); else more++;
  }
  const ROWS = [['late', '밀린 일', ''], ['now', '오늘', dateText(t)], ['week', '이번 주', `${md(sat)}까지`], ['next', '다음', ''], ['old', '끝낸 일', '지난 2주']].filter(([k]) => box[k].length || k === 'now');
  const all = Object.values(box).flat(), mine = (n, xs) => xs.filter(g => n ? keysOf(g).includes(n) : !keysOf(g).filter(Boolean).length), left = n => mine(n, all).filter(g => !g.done).length;
  // 할 일이 있는 이름만 칸을 만든다. 담당이 없는 일은 맨 끝에 둔다
  const cols = (S.who ? [S.who] : [...names().filter(n => n && mine(n, all).length), ...(mine('', all).length ? [''] : [])]), color = n => n ? colorOf(n, by) : '#5d6763';
  if (!cols.length) { $('#tabs').innerHTML = ''; $('#team').innerHTML = '<p class="none">남은 할 일이 없습니다.</p>'; return; }
  const key = { owner: '@', cat: '#' }[by], fresh = n => key && n && !/\s/.test(n) ? `<button class="tnew" data-new="${esc(key + n)}" aria-label="${esc(n)} 할 일 추가" title="${esc(n)} 할 일 추가"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>` : '';
  const far = more ? `<button class="link" id="tfar">그 뒤 업무 ${more}개 더 보기</button>` : '', lines = (k, xs) => list(xs, k === 'now'), el = $('#team'), x = el.scrollLeft;
  el.className = by === 'owner' ? 'own1' : ''; el.style.removeProperty('--c');
  if (wide()) {
    $('#tabs').innerHTML = '';
    el.innerHTML = `<div class="tg" style="--n:${cols.length}"><div class="tl0"></div>${cols.map(n => `<h2 style="--c:${color(n)}"><span>${esc(n || NONE[by])}</span><small>${left(n)}개</small>${fresh(n)}</h2>`).join('')}
      ${ROWS.map(([k, name, sub]) => `<h3 class="t-${k}">${name}${sub ? `<small>${sub}</small>` : ''}</h3>${cols.map(n => { const xs = mine(n, box[k]); return `<div class="t-${k}${k === ROWS.at(-1)[0] ? ' end' : ''}" style="--c:${color(n)}" role="group" aria-label="${esc(n || NONE[by])}, ${name}">${xs.length ? lines(k, xs) : ''}</div>`; }).join('')}`).join('')}</div>${far}`;
    el.scrollLeft = x; return;
  }
  if (S.tab == null) S.tab = store.get('tab', cols[0]); const at = cols.includes(S.tab) ? S.tab : cols[0]; S.tab = at; el.style.setProperty('--c', color(at));
  const was = $('#tabs').scrollLeft;
  $('#tabs').innerHTML = cols.map(n => `<button role="tab" data-tab="${esc(n)}" aria-selected="${n === at}" aria-controls="team" tabindex="${n === at ? 0 : -1}" style="--c:${color(n)}">${esc(n || NONE[by])} <small>${left(n)}</small></button>`).join('');
  $('#tabs').scrollLeft = was; const on = $('#tabs [aria-selected=true]'), T = $('#tabs'); if (on.offsetLeft < T.scrollLeft || on.offsetLeft + on.offsetWidth > T.scrollLeft + T.clientWidth) T.scrollLeft = on.offsetLeft - 20;
  el.innerHTML = ROWS.map(([k, name, sub]) => { const xs = mine(at, box[k]); return xs.length ? `<section class="t-${k}"><h3>${name}${sub ? ` <small>${sub}</small>` : ''}</h3>${lines(k, xs)}</section>` : ''; }).join('') + far || '<p class="none">남은 할 일이 없습니다.</p>';
}
