// 주간 화면: 위는 고른 날의 시간표(day.js), 아래는 밀린 일, 그 주의 할 일 전부, 다가오는 업무
import { S, today, visible, covers, byTime, ensureRange, persist } from '../state.js';
import { addDays, dayDiff, fromISO } from '../core.js';
import { $, esc, wide } from '../ui.js';
import { store } from '../store.js';
import { list, md, dateText, fresh, hello } from './rows.js';
import { quickToggle } from './quick.js';
import { openShare } from './share.js';
import { openBulk } from './bulk.js';
import { tab } from '../info.js';
import { mountDay, drawDay, dayShown, openTimes, isSoon, go } from './day.js';

export function mountWeek(root) {
  root.innerHTML = `<div id="day"></div><div class="head"><h2 id="head"></h2><button class="link" id="find" aria-expanded="false" aria-controls="q">찾기</button><button class="link" id="wmore" aria-expanded="false" aria-controls="wmenu">메뉴</button></div><div id="wmenu" class="foot bar" role="group" aria-label="할 일 메뉴" hidden></div>
    <input type="search" id="q" placeholder="할 일, 담당, 분류, 시트 이름으로 찾기" aria-label="찾기" hidden><div id="board"></div>`;
  S.q = ''; mountDay($('#day'));
  $('#q').oninput = e => { S.q = e.target.value; drawBoard(); };
  $('#find').onclick = () => { const q = $('#q'); q.hidden = !q.hidden; $('#find').setAttribute('aria-expanded', !q.hidden); $('#find').textContent = q.hidden ? '찾기' : '찾기 닫기'; if (q.hidden) { S.q = q.value = ''; drawBoard(); } else q.focus(); };
  const fold = on => { $('#wmenu').hidden = !on; $('#wmore').setAttribute('aria-expanded', on); $('#wmore').textContent = on ? '메뉴 닫기' : '메뉴'; };
  fold(store.get('wmenu', false)); $('#wmore').onclick = () => { const on = $('#wmenu').hidden; fold(on); persist('wmenu', on); };
  $('#wmenu').onclick = $('#board').onclick = e => { const pad = e.target.dataset.add; if (pad) { go(pad); return quickToggle(); } if (e.target.dataset.tt) return openTimes(); if (e.target.id === 'share-week') return openShare(); if (e.target.id === 'bulk') return openBulk({ q: S.q }); if (e.target.id === 'year') { e.target.disabled = true; e.target.textContent = '불러오는 중입니다'; return void ensureRange(yearAgo(), S.to); } if (e.target.id === 'lateall') { const n = document.querySelectorAll('.p-past .open').length; S.lateAll = true; drawBoard(); return void document.querySelectorAll('.p-past .open')[n]?.focus({ preventScroll: true }); } if (e.target.id === 'far') { S.far = true; drawBoard(); } if (e.target.id === 'fdone') { S.done = !S.done; drawWeek(); $('#fdone').focus({ preventScroll: true }); } };
  // 위아래 화살표로 목록을 훑는다
  $('#board').onkeydown = e => { const n = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!n || !e.target.matches('.open')) return; const all = [...$('#board').querySelectorAll('.open')], x = all[all.indexOf(e.target) + n]; if (x) { e.preventDefault(); x.focus(); } };
  drawWeek(); ensureRange(addDays(S.calDay, -7), addDays(S.calDay, 8));
}
const yearAgo = () => addDays(today(), -400);
export function drawWeek() { drawDay(); drawBoard(); }
const order = (a, b) => a.done - b.done || (a.date || '9').localeCompare(b.date || '9') || byTime(a, b);

function drawBoard() {
  const t = today(), sun = addDays(S.calDay, -fromISO(S.calDay).getDay()), sat = addDays(sun, 6), now = sun <= t && t <= sat;
  const title = now ? '이번 주 할 일' : `${sun.slice(0, 7) === sat.slice(0, 7) ? `${md(sun).slice(0, -1)}~${+sat.slice(8)}일` : `${+sun.slice(5, 7)}/${+sun.slice(8)}~${+sat.slice(5, 7)}/${+sat.slice(8)}`} 할 일`, gs = visible().sort(order), part = (k, h, xs) => xs.length ? `<section class="p-${k}"><h3>${h}</h3>${list(xs)}</section>` : '';
  $('#head').textContent = S.q.trim() ? '찾은 할 일' : title;
  if (S.loading && !S.at) return void ($('#board').innerHTML = '<p class="none">불러오는 중입니다.</p>');
  $('#view').classList.toggle('fresh', fresh() && !S.q.trim()); if (fresh() && !S.q.trim()) return void ($('#board').innerHTML = hello());
  let html = '', more = 0;
  $('#view').classList.toggle('finding', !!S.q.trim());
  if (S.q.trim()) html = `<p class="sub">완료한 일도 함께 찾습니다. 캘린더는 ${S.from.slice(0, 4) < t.slice(0, 4) ? S.from.slice(0, 4) + '년 ' : ''}${md(S.from)}부터 ${md(S.to)}까지 불러온 일정에서 찾습니다.${S.who ? ` 지금은 ‘${esc(S.who)}’만 봅니다.` : ''}</p>` + (gs.length ? list(gs) : '<p class="none">찾는 할 일이 없습니다. 다른 말로 찾아 보세요.</p>') + (S.from > yearAgo() ? `<button class="link" id="year" ${S.loading ? 'disabled' : ''}>지난 1년에서도 찾기</button>` : '');
  else if (wide()) {
    // 일곱 칸 주간판. 지나간 빈 날은 좁게, 오늘은 넓게 두어 남은 일이 잘 보이게 한다
    const days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(sun, i)), past = g => now && g.date && (g.until || g.date) < t && !g.done, late = gs.filter(g => past(g) && g.tracked), next = [], soon = [];
    const on = days.map(d => gs.filter(g => covers(g, d))); // 지난 날의 일도 그 날짜 칸에 남긴다. 밀린 일은 아래에도 모은다
    for (const g of gs) if (!g.date) next.push(g); else if (g.date > sat) { if (now && isSoon(g)) soon.push(g); else if (S.far || dayDiff(sat, g.date) <= (g.plan ? 7 : 31)) next.push(g); else more++; }
    $('#view').style.setProperty('--cols', days.map((d, i) => d === t ? (on[i].length > 8 ? '2.7fr' : '1.55fr') : d < t && !on[i].length && now ? 'minmax(5rem,.38fr)' : !on[i].length && (i === 0 || i === 6) ? 'minmax(5rem,.62fr)' : '1fr').join(' '));
    html = `<div class="plan">${days.map((d, i) => `<section data-d="${d}" class="${d === t ? `now${on[i].length > 8 ? ' two' : ''}` : d < t ? 'gone' : ''} ${d === S.calDay ? 'on' : ''}">${on[i].length ? list(on[i], true) : d === t ? `<p class="rest">${S.who ? '남은 일이 없습니다' : '오늘은 남은 할 일이 없습니다.'}</p>` : ''}<button class="pad" data-add="${d}" tabindex="-1" aria-label="${dateText(d)}에 할 일 추가"></button></section>`).join('')}</div>
      <div class="low">${part('past', `밀린 일 <b>${late.length}</b>`, late)}${soon.length ? `<section class="p-soon"><h3>곧 마감</h3>${list(soon, 'soon')}</section>` : ''}${next.length || more ? `<section class="p-next"><h3>다가오는 업무</h3>${list(next)}${more ? `<button class="link" id="far">그 뒤 업무 ${more}개 더 보기</button>` : ''}</section>` : ''}</div>`; more = 0;
  } else {
    const late = [], soon = [], days = new Map(), next = [];
    for (const g of gs) {
      const last = g.until || g.date;
      if (now && g.date && last < t && !g.done) { if (g.tracked) late.push(g); } // 이미 끝난 일반 일정은 할 일이 아니므로 뺀다
      else if (now && isSoon(g) && !(dayShown() && g.date === S.calDay)) soon.push(g);
      else if (g.date && g.date <= sat && last >= sun) { const d = g.date < sun ? sun : g.date; if (dayShown() && (d === S.calDay || (g.date <= S.calDay && last >= S.calDay))) continue; days.set(d, [...(days.get(d) || []), g]); }
      else if (!g.date) next.push(g);
      else if (g.date > sat) { if (S.far || dayDiff(sat, g.date) <= (g.plan ? 7 : 31)) next.push(g); else more++; }
    }
    if (now && S.who && !days.has(t) && !(dayShown() && S.calDay === t)) days.set(t, []); // 골라 보는 중에는 오늘 일이 없다는 것도 알려 준다
    const show = xs => xs.map(([d, xs]) => `<section class="p-day" data-d="${d}"><h3>${dateText(d)}${d === t ? ' <b>오늘</b>' : d === addDays(t, 1) ? ' 내일' : ''}</h3>${xs.length ? list(xs, true) : '<p class="rest">남은 일이 없습니다</p>'}</section>`).join('');
    const all = [...days].sort(([a], [b]) => a.localeCompare(b)), near = soon.length ? `<section class="p-soon"><h3>곧 마감</h3>${list(soon, 'soon')}</section>` : '', week = show(all.filter(([d]) => d <= t)) + near + show(all.filter(([d]) => d > t));
    const few = late.length > 4 && !S.lateAll; // 밀린 일이 많아도 오늘이 멀어지지 않게 세 개만 먼저 보인다
    html = (late.length ? `<section class="p-past"><h3>밀린 일 <b>${late.length}</b></h3>${list(few ? late.slice(0, 3) : late)}${few ? `<button class="link" id="lateall">밀린 일 ${late.length - 3}개 더 보기</button>` : ''}</section>` : '') + (week || `<p class="none">이 주에는 ${dayShown() ? '다른 날' : '남은'} 할 일이 없습니다.</p>`) + (next.length || more ? '<h2 class="up">다가오는 업무</h2>' : '') + (next.length ? `<div class="p-next">${list(next)}</div>` : '');
  }
  $('#board').innerHTML = html + `${more ? `<button class="link" id="far">그 뒤 업무 ${more}개 더 보기</button>` : ''}`;
  $('#wmenu').innerHTML = `<button id="fdone">${tab('done', S.done ? '완료 숨기기' : '완료 보기')}</button><button id="share-week">${tab('copy', '업무 복사')}</button><button id="bulk">${tab('move', '함께 옮기기')}</button>${S.fold && !S.full && !S.q.trim() ? `<button data-tt="1">${tab('time', '시간표')}</button>` : ''}`;
}
