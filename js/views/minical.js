// 날짜를 고르는 작은 달력. 입력 창과 주간 화면의 날짜 제목이 함께 쓴다
import { today } from '../state.js';
import { addDays, fromISO, toISO, monthGrid } from '../core.js';
import { $ } from '../ui.js';
import { dateText, dayClass } from './rows.js';

// onPick: 눌러서 고를 때, onKey: 화살표 키로 옮길 때
export function miniCal(el, onPick, onKey = onPick) {
  let month = '', shown = '';
  const draw = d => {
    if (d !== shown) { shown = d; month = d.slice(0, 7); }
    const at = el.contains(document.activeElement) && document.activeElement.dataset, had = at && (at.step || 'day');
    const t = today(), grid = monthGrid(month), tab = grid.includes(d) ? d : month + '-01';
    el.innerHTML = `<div class="ch"><button type="button" class="arrow" data-step="-1" aria-label="이전 달">‹</button><b aria-live="polite">${+month.slice(0, 4)}년 ${+month.slice(5)}월</b><button type="button" class="arrow" data-step="1" aria-label="다음 달">›</button></div>
      <div class="cg">${[...'일월화수목금토'].map(w => `<small aria-hidden="true">${w}</small>`).join('')}${grid.map(x => `<button type="button" data-pickday="${x}" class="${dayClass(x)} ${x === t ? 'now' : ''} ${x.slice(0, 7) === month ? '' : 'out'}" aria-pressed="${x === d}" tabindex="${x === tab ? 0 : -1}" aria-label="${dateText(x)}${x === t ? ' 오늘' : ''}">${+x.slice(8)}</button>`).join('')}</div>`;
    if (had) $(had === 'day' ? `[data-pickday="${tab}"]` : `[data-step="${had}"]`, el).focus({ preventScroll: true });
  };
  el.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (!b.dataset.step) return onPick(b.dataset.pickday);
    const m = fromISO(month + '-01'); m.setMonth(m.getMonth() + +b.dataset.step); month = toISO(m).slice(0, 7); draw(shown);
  };
  el.onkeydown = e => { const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], x = e.target.dataset.pickday; if (n && x) { e.preventDefault(); onKey(addDays(x, n)); } };
  return { draw, reset() { shown = ''; } };
}
