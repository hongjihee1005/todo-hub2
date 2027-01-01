// 주간 화면의 윗부분: 한 주 날짜 줄과 고른 날의 시간표. 빈 시간을 누르면 그 시간이 적힌 채로 입력을 시작한다
import { S, today, visible, covers, byTime, ensureRange, changed, persist } from '../state.js';
import { dayDiff, addDays, fromISO, weekday, time12 } from '../core.js';
import { $, esc, wide } from '../ui.js';
import { list, block, md, dateText, dayClass } from './rows.js';
import { quickToggle, quickAt } from './quick.js';
import { miniCal } from './minical.js';

// 접어 둔 오늘은 아래 목록(밀린 일, 오늘, 내일)이 바로 이어지므로 위에 따로 쓰지 않는다
export const dayShown = () => !(S.fold && !S.full && S.calDay === today());
export const openTimes = () => { S.full = !S.timed; S.fold = false; persist('fold', false); changed(); scrollTo(0, 0); $('#ttbtn button:not([hidden])')?.focus({ preventScroll: true }); };
// 곧 마감: 사흘 안에 끝낼 일. 시간이 정해진 회의 같은 일정은 뺀다
export const isSoon = g => { const n = g.date ? dayDiff(today(), g.date) : 0; return n >= 1 && n <= 3 && g.tracked && !g.done && !g.time && !g.until; };
const H = 3.3; // 한 시간의 높이(rem)
const min = t => +t.slice(0, 2) * 60 + +t.slice(3);
export function go(d, focus) { S.calDay = d; S.month = d.slice(0, 7); changed(); ensureRange(addDays(d, -7), addDays(d, 8)); if (focus) $(`#strip [data-day="${d}"]`)?.focus(); }

let wall = null; // 왼쪽 칠판의 달력
const showCal = on => { const c = $('#dcal'); if (!c) return; c.hidden = !on; $('#dpick').setAttribute('aria-expanded', on); };
document.addEventListener('click', e => { if ($('#dcal')?.hidden === false && !e.composedPath().some(x => x.id === 'dcal' || x.id === 'dpick')) showCal(false); });

export function mountDay(root) {
  root.innerHTML = `<div class="mh"><h1><button id="dpick" aria-expanded="false" aria-controls="dcal"><span id="dname"></span></button></h1><div id="dcal" class="cal" role="group" aria-label="다른 날짜로 가기" hidden></div><button id="late" hidden></button><button id="soon" hidden></button><button class="chip" hidden></button><span class="step"><button class="now" id="dnow" hidden>오늘로</button><button class="arrow" id="dprev" aria-label="이전 주" title="이전 주">‹</button><button class="arrow" id="dnext" aria-label="다음 주" title="다음 주">›</button></span></div>
    <div id="strip" role="group" aria-label="날짜 고르기"></div><div id="untimed"></div><div id="tt"></div><div id="ttbtn"><button class="link" id="less">시간표 줄이기</button><button class="link" id="full"></button></div>`;
  // 날짜 제목을 누르면 달력이 펼쳐지고, 고른 날로 간다
  const cal = miniCal($('#dcal'), d => { showCal(false); go(d); $('#dpick').focus(); }, d => cal.draw(d));
  wall = miniCal($('#wcal'), d => go(d), d => { go(d); }); wall.draw(S.calDay);
  $('#dpick').onclick = () => { const on = $('#dcal').hidden; if (on) { cal.reset(); cal.draw(S.calDay); } showCal(on); if (on) $('#dcal [aria-pressed=true]').focus({ preventScroll: true }); };
  root.onkeydown = e => { if (e.key === 'Escape' && !$('#dcal').hidden) { showCal(false); $('#dpick').focus(); } };
  $('#dprev').onclick = () => go(addDays(S.calDay, -7)); $('#dnext').onclick = () => go(addDays(S.calDay, 7)); $('#dnow').onclick = () => { go(today()); $('#dpick').focus(); };
  $('#strip').onclick = e => { const b = e.target.closest('[data-day]'); if (b) b.dataset.day === S.calDay ? quickToggle() : go(b.dataset.day, true); };
  $('#strip').onkeydown = e => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (n) { e.preventDefault(); go(addDays(S.calDay, n), true); } };
  $('#tt').onclick = e => { const h = e.target.dataset.hour; if (h) quickAt(time12(h.padStart(2, '0') + ':00')); };
  // 시간표는 세 단계: 접음(목록만) / 일이 있는 시간대만 / 하루 전체. 접어 둔 것은 다음에 열어도 그대로다
  const size = (full, fold) => { S.full = full; S.fold = fold; persist('fold', fold); changed(); (document.activeElement?.closest('#ttbtn') && !document.activeElement.hidden) || (S.fold && !S.full ? $('[data-tt]') : $('#ttbtn button:not([hidden])'))?.focus({ preventScroll: true }); };
  $('#full').onclick = () => size(!(S.fold && S.timed), false);
  $('#less').onclick = () => size(false, S.full && S.timed ? S.fold : true);
  $('#soon').onclick = () => $('.p-soon')?.scrollIntoView({ block: 'start' });
  $('#late').onclick = () => $('.p-past')?.scrollIntoView({ block: 'start' });
}
// 겹치는 일은 옆으로 나란히 놓는다
export function lanes(xs) {
  let group = [], end = -1; const out = [];
  const flush = () => { const n = Math.max(0, ...group.map(x => x.lane)) + 1; group.forEach(x => out.push({ ...x, n })); group = []; };
  for (const x of [...xs].sort((a, b) => a.from - b.from || b.to - a.to)) {
    if (x.from >= end) { flush(); end = -1; }
    let lane = 0; while (group.some(y => y.lane === lane && y.to > x.from)) lane++;
    group.push({ ...x, lane }); end = Math.max(end, x.to);
  }
  flush(); return out;
}
export function drawDay() {
  const t = today(), d = S.calDay, sunday = addDays(d, -fromISO(d).getDay()), all = visible(''), on = all.filter(g => covers(g, d)).sort(byTime);
  $('#dname').innerHTML = esc(`${md(d)} ${weekday(d)}요일`).replace(/요일$/, '<span>요일</span>');
  $('#wdate').innerHTML = `<b>${md(d)}</b> ${weekday(d)}요일`; if (wide()) wall?.draw(d);
  $('#strip').innerHTML = [0, 1, 2, 3, 4, 5, 6].map(i => { const x = addDays(sunday, i), n = all.filter(g => !g.done && covers(g, x)).length;
    return `<button data-day="${x}" class="${dayClass(x)} ${x === t ? 'now' : ''}" aria-pressed="${x === d}" tabindex="${x === d ? 0 : -1}" aria-label="${dateText(x)} 할 일 ${n}개${x === d ? '. 누르면 이 날짜에 입력' : ''}"><span>${weekday(x)}</span><b>${+x.slice(8)}</b><i class="${n ? 'has' : ''}"></i></button>`; }).join('');
  const own = on.filter(g => g.time && g.date === d), folded = S.fold && !S.full, rest = folded ? on : on.filter(g => !own.includes(g)), late = d === t ? all.filter(g => g.tracked && !g.done && g.date && g.date < t && !g.until).length : 0;
  $('#dnow').hidden = d === t; $('#late').hidden = !late; $('#late').textContent = `밀린 일 ${late}`;
  const soon = d === t ? all.filter(isSoon).length : 0; $('#soon').hidden = !soon; $('#soon').textContent = `곧 마감 ${soon}`;
  const every = own.map(g => { const from = min(g.time), to = g.until ? 1440 : g.end ? min(g.end) : from + 60; return { g, from, to: Math.min(1440, Math.max(to, from + 30)) }; });
  const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
  // 오늘은 지난 시간을 감춘다. 끝내지 않은 일이 있으면 그 시간부터 보인다. 완료 표시를 할 수 없는 일정은 지나면 끝난 것으로 본다. '완료한 일도 보기'를 켜면 모두 보인다
  const trim = d === t && !S.done, remain = every.filter(x => !trim || x.to > nowMin || (x.g.canDone && !x.g.done)), xs = folded ? [] : remain;
  $('#untimed').innerHTML = !dayShown() ? '' : wide() ? `<h3>${dateText(d)} 시간표</h3>${xs.length || S.full ? '' : '<p class="none">시간이 정해진 일이 없습니다.</p>'}` : (rest.length ? list(rest, true) : '') + (rest.length || xs.length ? '' : `<p class="none">${on.length || S.groups.some(g => g.done && covers(g, d)) ? '남은 일이 없습니다.' : '이날은 비어 있습니다.'}</p>`);
  const hs = [...xs.map(x => Math.floor(x.from / 60)), ...(S.full ? [trim ? now.getHours() : 8, ...(d === t ? [now.getHours()] : [])] : [])], he = [...xs.map(x => Math.ceil(x.to / 60)), ...(S.full ? [19, ...(d === t ? [now.getHours() + 1] : [])] : [])];
  const a = Math.min(...hs), z = Math.max(...he), y = m => ((m / 60 - a) * H).toFixed(3) + 'rem';
  // 평소에는 일이 있는 시간대만 보여 아래 목록이 멀어지지 않게 한다
  S.timed = remain.length; $('#less').hidden = !S.full && !xs.length; $('#full').hidden = S.full; $('#full').textContent = xs.length ? (trim ? '남은 시간 모두 보기' : '하루 시간 모두 보기') : '시간표 펼치기';
  $('#ttbtn').hidden = folded; $('#day').classList.toggle('bare', !dayShown());
  // 마지막 칸은 일이 끝나는 곳까지만 그려, 아래 버튼과의 사이가 비지 않게 한다
  const nowIn = d === t && nowMin >= a * 60 && nowMin <= z * 60, end = Math.max(...xs.map(x => x.to), nowIn ? nowMin : 0), last = Math.min(H, Math.max(1.5, (end / 60 - z + 1) * H));
  $('#tt').innerHTML = !hs.length ? '' : Array.from({ length: z - a }, (_, i) => `<div class="hr" style="height:${i === z - a - 1 ? last.toFixed(3) : H}rem"><span ${nowIn && Math.abs(nowMin - (a + i) * 60) < 20 ? 'class="off"' : ''}>${time12(String(a + i).padStart(2, '0') + ':00')}</span><button data-hour="${a + i}" tabindex="-1" aria-label="${time12(String(a + i).padStart(2, '0') + ':00')}에 할 일 입력"></button></div>`).join('')
    + `<div class="blks">${lanes(xs).map(x => block(x.g, `top:${y(x.from)};height:calc(${((x.to - x.from) / 60 * H).toFixed(3)}rem - 3px);left:${x.lane / x.n * 100}%;width:calc(${100 / x.n}% - 4px)`, x.to - x.from < 50, x.n > 1 && x.to - x.from < 90)).join('')}</div>`
    + (nowIn ? `<div class="nowline" style="top:${y(nowMin)}"><span>${esc(time12(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`))}</span></div>` : '');
}
setInterval(() => { if (S.view === 'week' && !document.hidden && $('#tt')) drawDay(); }, 60e3);
