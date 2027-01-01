// 월간과 PC 주간판: 할 일을 끌어 다른 날짜에 놓으면 날짜가 바뀐다. 마우스는 바로, 손가락은 길게 눌러서 끈다(그냥 밀면 화면이 움직인다)
import { S, others, sourceOf, covers, canMove, moveTo, same } from '../state.js';
import { addDays, dayDiff } from '../core.js';
import { $, $$, esc, toast, ask, wide } from '../ui.js';
import { dateText } from './rows.js';

const HOLD = 350, EDGE = 70;
let d = null; // { g, from, el, x, y, on, ghost, to, hold, flip }
const dayOf = c => c.dataset.day || c.dataset.d, CELL = '#grid [data-day], .plan section, #strip [data-day]';
const at = (x, y, q) => document.elementsFromPoint(x, y).map(e => e.closest(q)).find(Boolean);

function find(e) {
  const week = S.view === 'week' && wide(); if (!(S.view === 'month' || week) || e.button || e.target.closest?.('input,label,dialog,#caladd')) return null;
  const el = at(e.clientX, e.clientY, week ? '.plan .item' : '#grid [data-ev], #picked .item'); if (!el) return null;
  const g = S.groups.find(x => x.id === (el.dataset.ev || $('.open', el)?.dataset.open)); if (!g?.date) return null;
  const cell = el.closest('[data-day],.plan section');
  return { g, el, from: cell ? dayOf(cell) : covers(g, S.calDay) ? S.calDay : g.date };
}
function begin() {
  if (!canMove(d.g)) { toast('이 일은 끌어서 옮길 수 없습니다. 완료했거나, 보기 전용이거나, 시트의 날짜 칸이 병합된 일입니다.'); return end(); }
  d.on = true; document.body.classList.add('dragging');
  d.ghost = Object.assign(document.createElement('div'), { className: 'ghost tint' });
  d.ghost.innerHTML = '<b></b><span></span>'; $('b', d.ghost).textContent = d.g.title; d.ghost.style.setProperty('--c', d.el.style.getPropertyValue('--c')); document.body.append(d.ghost);
  navigator.vibrate?.(15); hover();
}
function hover() {
  const cell = at(d.x, d.y, CELL), arrow = at(d.x, d.y, '#mprev, #mnext, #dprev, #dnext');
  d.to = cell ? addDays(d.g.date, dayDiff(d.from, dayOf(cell))) : null; d.cell = cell && dayOf(cell);
  $$('.drop').forEach(x => x.classList.remove('drop')); if (cell) $$(CELL).filter(c => dayOf(c) === d.cell).forEach(c => c.classList.add('drop'));
  $('span', d.ghost).textContent = cell ? `${dateText(d.cell)}${d.cell === d.from ? '' : '로 옮기기'}` : '날짜 위에 놓으세요';
  d.ghost.style.transform = `translate(${Math.max(4, Math.min(d.x + 12, innerWidth - d.ghost.offsetWidth - 4))}px,${Math.max(4, Math.min(d.y - d.ghost.offsetHeight - 10, innerHeight - d.ghost.offsetHeight - 4))}px)`;
  // 화살표 위에 잠깐 머물면 달이 넘어가 다른 달에도 놓을 수 있다
  if (!arrow) { clearTimeout(d.flip); d.flip = 0; } else if (!d.flip) d.flip = setTimeout(() => { if (d?.on) { arrow.click(); d.flip = 0; hover(); } }, 700);
}
// 화면 끝 가까이로 끌면 그쪽으로 천천히 움직인다(폰에서는 목록이 달력보다 아래에 있다)
function scroll() {
  if (!d?.on) return;
  const v = d.y < EDGE ? d.y - EDGE : d.y > innerHeight - EDGE ? d.y - innerHeight + EDGE : 0;
  if (v) { scrollBy(0, v / 5); hover(); }
  requestAnimationFrame(scroll);
}
function end() {
  if (!d) return; clearTimeout(d.hold); clearTimeout(d.flip); d.ghost?.remove(); document.body.classList.remove('dragging');
  $$('.drop').forEach(x => x.classList.remove('drop')); d = null;
}
async function drop({ g, to }) {
  // 함께 쓰는 시트의 날짜는 묻고 나서 바꾼다
  const shared = others(g.items); if (shared.length && !await ask('원본 날짜도 바꿀까요?', `<p>${esc(shared.map(n => `‘${n}’`).join(', '))} 시트의 ‘${esc(g.title)}’ 날짜가 ${esc(dateText(g.date))}에서 ${esc(dateText(to))}로 바뀝니다. 함께 쓰는 동료에게도 그렇게 보입니다.</p><p class="sub">나만 쓰는 시트라면 설정에서 ‘내 문서’를 켜 두세요. 그러면 묻지 않습니다.</p>`, '옮기기')) return;
  const old = g.date; toast('날짜를 옮기는 중입니다.');
  const errs = await moveTo(g, to); if (errs.length) return toast(errs.join(' / '));
  toast(`‘${g.title}’을(를) ${dateText(to)}로 옮겼습니다. 바뀐 곳: ${[...new Set(g.items.map(i => sourceOf(i.src).name))].join(', ')}`, { label: '되돌리기', run: async () => { const n = same(g), e = n ? await moveTo(n, old) : ['항목을 찾지 못했습니다. 새로고침 후 다시 해 주세요.']; toast(e.length ? e.join(' / ') : '되돌렸습니다.'); } });
}
const noClick = () => { const f = e => { e.preventDefault(); e.stopPropagation(); }; addEventListener('click', f, { capture: true, once: true }); setTimeout(() => removeEventListener('click', f, true), 50); };

document.addEventListener('pointerdown', e => {
  if (d) return void end(); // 두 번째 손가락이 닿으면 그만둔다
  const f = e.isPrimary && find(e); if (!f) return;
  d = { ...f, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, id: e.pointerId, touch: e.pointerType === 'touch' };
  if (d.touch) d.hold = setTimeout(() => { begin(); if (d) scroll(); }, HOLD);
});
document.addEventListener('pointermove', e => {
  if (!d || e.pointerId !== d.id) return; d.x = e.clientX; d.y = e.clientY;
  if (d.on) return hover();
  if (Math.hypot(d.x - d.x0, d.y - d.y0) < (d.touch ? 10 : 6)) return;
  if (d.touch) end(); else { begin(); if (d) scroll(); }
});
document.addEventListener('pointerup', e => { if (!d || e.pointerId !== d.id) return; const x = d; end(); if (x.on) { noClick(); if (x.to && x.to !== x.g.date) drop(x); } });
document.addEventListener('pointercancel', end);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && d?.on) { e.preventDefault(); e.stopPropagation(); end(); noClick(); } }, true);
document.addEventListener('touchmove', e => { if (d?.on) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { if (d?.touch) e.preventDefault(); });
document.addEventListener('dragstart', e => { if (d) e.preventDefault(); });
