// 월 화면: 칸을 누르면 그 자리에서 바로 입력하고, 옆에는 그날과 다가오는 업무를 보여 준다
import { S, today, visible, covers, byTime, ensureRange, colorFor } from '../state.js';
import { addDays, fromISO, toISO, dayDiff, monthGrid } from '../core.js';
import { $, $$, esc } from '../ui.js';
import { list, dayClass, dateText } from './rows.js';
import { makeEntry } from './entry.js';
import { drawWall } from './wall.js';
import { openEditor } from './editor.js';
import { quickToggle, drawQuick, submitEntry, chosen } from './quick.js';

let entry = null, adding = false;
const roomy = () => matchMedia('(min-width:621px)').matches;
const go = () => { const g = monthGrid(S.month); drawCalendar(); drawQuick(); ensureRange(g[0], addDays(g.at(-1), 1)); };
const move = n => { adding = false; const d = fromISO(S.month + '-01'); d.setMonth(d.getMonth() + n); S.month = toISO(d).slice(0, 7); S.calDay = S.month === today().slice(0, 7) ? today() : S.month + '-01'; go(); };
function pick(d, add) {
  S.calDay = d; adding = add; if (d.slice(0, 7) !== S.month) { S.month = d.slice(0, 7); go(); } else { drawCalendar(); drawQuick(); }
  (add && roomy() ? $('#cq') : $(`#grid [data-day="${d}"]`)).focus({ preventScroll: true });
  if (add && roomy()) $('#caladd').scrollIntoView({ block: 'nearest' });
}

export const addHere = () => pick(S.calDay, true);

export function mountCalendar(root) {
  adding = false;
  root.innerHTML = `<div class="month"><div class="mh"><h2 id="mname"></h2><button class="chip" hidden></button><span class="step"><button class="now" id="mnow" hidden>오늘로</button><button class="arrow" id="mprev" aria-label="이전 달" title="이전 달">‹</button><button class="arrow" id="mnext" aria-label="다음 달" title="다음 달">›</button></span></div>
    <div class="wds" aria-hidden="true">${[...'일월화수목금토'].map((w, i) => `<span class="${i ? i === 6 ? 'sat' : '' : 'sun'}">${w}</span>`).join('')}</div><div id="grid"></div>
    <form id="caladd" autocomplete="off"><label for="cq" id="clabel"></label><div class="qline"><input id="cq" maxlength="500" placeholder="예: 오후 3시 예산 회의"><button id="csave">추가</button></div><div id="cread" class="read"></div><button type="button" class="link" id="cmore">자세히 쓰기</button></form><p class="sub hint">날짜를 누르면 입력창이 열리고, 할 일을 끌면 날짜가 바뀝니다.</p></div><div id="picked" aria-live="polite"></div>`;
  entry = makeEntry({ input: $('#cq'), out: $('#cread'), day: () => S.calDay, places: () => chosen().map(t => t.name) });
  $('#mprev').onclick = () => move(-1); $('#mnext').onclick = () => move(1);
  $('#mnow').onclick = () => { adding = false; S.calDay = today(); S.month = S.calDay.slice(0, 7); go(); $('#grid .now').focus({ preventScroll: true }); };
  $('#grid').onclick = e => { const b = e.target.closest('[data-day]'); if (b && !roomy() && b.dataset.day === S.calDay) return quickToggle(); if (b) pick(b.dataset.day, !(adding && roomy() && b.dataset.day === S.calDay)); }; // 같은 날짜를 한 번 더 누르면 입력창을 닫는다
  $('#grid').onkeydown = e => { const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (n) { e.preventDefault(); pick(addDays(S.calDay, n), false); } };
  $('#cmore').onclick = () => openEditor({ draft: entry.read(), picked: chosen().map(x => x.id), onSaved: entry.clear });
  $('#caladd').onsubmit = e => { e.preventDefault(); submitEntry(entry, $('#caladd')); };
  const shut = () => { adding = false; $('#caladd').classList.remove('at'); };
  $('#caladd').onkeydown = e => { if (e.key === 'Escape') { shut(); $(`#grid [data-day="${S.calDay}"]`)?.focus(); } };
  root.onclick = e => { if (adding && $('#cq') && !$('#cq').value && !e.composedPath().some(x => x.id === 'caladd' || x.id === 'grid')) shut(); };
  go();
}
export function drawCalendar() {
  drawWall();
  const t = today(), gs = visible().sort(byTime), [y, m] = S.month.split('-').map(Number), room = 3;
  $('#mnow').hidden = S.calDay === t && S.month === t.slice(0, 7);
  $('#mname').innerHTML = `${y}년 ${m}월`;
  $('#grid').innerHTML = monthGrid(S.month).map(d => {
    const on = gs.filter(g => covers(g, d));
    return `<button data-day="${d}" class="${dayClass(d)} ${d === t ? 'now' : ''} ${d.slice(0, 7) === S.month ? '' : 'out'}" aria-pressed="${d === S.calDay}" tabindex="${d === S.calDay ? 0 : -1}" aria-label="${dateText(d)} 할 일 ${on.length}개. 누르면 이 날짜에 입력"><b>${+d.slice(8)}</b>
      <span class="ev">${on.slice(0, room).map(g => `<span class="tint ${g.done ? 'done' : ''}" data-ev="${esc(g.id)}" style="--c:${colorFor(g)}">${esc(g.title)}</span>`).join('')}${on.length > room ? `<em>외 ${on.length - room}개</em>` : ''}</span></button>`;
  }).join('');
  const f = $('#caladd'), cell = $(`#grid [data-day="${S.calDay}"]`);
  $('#clabel').textContent = `${dateText(S.calDay)}에 할 일 입력`; entry.draw();
  f.classList.toggle('at', adding && roomy());
  if (adding && roomy() && cell) { const w = Math.min(380, f.parentElement.clientWidth); f.style.width = w + 'px'; f.style.left = Math.max(0, Math.min(cell.offsetLeft, f.parentElement.clientWidth - w)) + 'px'; f.style.top = cell.offsetTop + cell.offsetHeight + 4 + 'px'; } else f.removeAttribute('style');
  const on = gs.filter(g => covers(g, S.calDay)), next = gs.filter(g => !g.done && g.date > S.calDay && dayDiff(S.calDay, g.date) <= 31).sort((a, b) => a.date.localeCompare(b.date) || byTime(a, b));
  $('#picked').innerHTML = `<div class="mh"><h2>${dateText(S.calDay)}</h2><a class="link" href="#week">주간으로 보기</a></div>${on.length ? list(on, true) : '<p class="none">이날은 비어 있습니다.</p>'}
    <h2 class="up">다가오는 업무</h2>${next.length ? list(next.slice(0, 6)) : '<p class="none">앞으로 한 달 안에는 없습니다.</p>'}${next.length > 6 ? `<a class="link" href="#week">${next.length}개 모두 보기</a>` : ''}<button class="link" id="lasty">${y - 1}년 ${m}월 보기</button>`;
  $('#lasty').onclick = () => { move(-12); $('#grid [aria-pressed=true]')?.focus({ preventScroll: true }); scrollTo(0, 0); };
}
