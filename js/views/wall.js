// PC의 왼쪽 칠판: 고른 날짜, 오늘 남은 일의 수, 달력. 어느 화면에서나 같은 자리에 있다
import { S, today, visible, covers, ensureRange, changed } from '../state.js';
import { addDays, weekday } from '../core.js';
import { $, wide } from '../ui.js';
import { md } from './rows.js';
import { miniCal } from './minical.js';

let cal = null;
// 주간과 월간에서는 그 날로 옮기고, 다른 화면에서는 그 날의 주간을 연다
function pick(d) {
  S.calDay = d; S.month = d.slice(0, 7);
  if (!['week', 'month'].includes(S.view)) return void (location.hash = '#week');
  changed(); ensureRange(addDays(d.slice(0, 7) + '-01', -7), addDays(d, 38));
}
export function mountWall() { cal = miniCal($('#wcal'), pick, d => ['week', 'month'].includes(S.view) ? pick(d) : cal.draw(d)); }
export function drawWall() {
  if (!cal || !wide() || !$('#wdate')) return;
  const t = today(), d = S.calDay, all = visible(''), now = all.filter(g => !g.done && covers(g, t)).length, late = all.filter(g => g.tracked && !g.done && g.date && (g.until || g.date) < t).length;
  $('#wdate').innerHTML = `<b>${md(d)}</b><span>${weekday(d)}요일</span>`;
  $('#wsum').innerHTML = S.at ? `<span>오늘 남은 일<b>${now}</b></span>${late ? `<i>밀린 일<b>${late}</b></i>` : ''}` : '';
  cal.draw(d);
}
