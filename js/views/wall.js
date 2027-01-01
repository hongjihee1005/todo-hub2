// PC의 왼쪽 칠판: 고른 날짜, 오늘 남은 일의 수, 달력. 어느 화면에서나 같은 자리에 있다
import { S, today, visible, covers, keysOf, ensureRange, changed } from '../state.js';
import { addDays, weekday, fit } from '../core.js';
import { $, esc, wide } from '../ui.js';
import { md } from './rows.js';
import { miniCal } from './minical.js';

let cal = null;
// 주간과 월간에서는 그 날로 옮기고, 다른 화면에서는 그 날의 주간을 연다
function pick(d) {
  S.calDay = d; S.month = d.slice(0, 7);
  if (!['week', 'month'].includes(S.view)) return void (location.hash = '#week');
  changed(); ensureRange(addDays(d.slice(0, 7) + '-01', -7), addDays(d, 38));
}
// 밀린 일을 누르면 주간 화면의 그 목록으로 간다
function toLate() { S.calDay = today(); S.month = S.calDay.slice(0, 7); if (S.view === 'week') changed(); else location.hash = '#week'; setTimeout(() => $('.p-past')?.scrollIntoView({ block: 'center' }), 60); }
export function mountWall() { $('#wsum').onclick = e => { if (e.target.closest('#wlate')) toLate(); }; cal = miniCal($('#wcal'), pick, d => ['week', 'month'].includes(S.view) ? pick(d) : cal.draw(d)); }
export function drawWall() {
  if (!cal || !wide() || !$('#wdate')) return;
  const t = today(), d = S.calDay, all = visible(''), now = all.filter(g => !g.done && covers(g, t)).length, late = all.filter(g => g.tracked && !g.done && g.date && (g.until || g.date) < t).length;
  $('#wdate').innerHTML = `<b>${md(d)}</b><span>${weekday(d)}요일</span>`;
  $('#wsum').innerHTML = S.at ? `<span class="${!now && S.who ? 'wnone' : ''}">${now ? `오늘 남은 일<b>${now}</b>` : S.who ? esc(fit(S.by === 'cat' ? `‘${S.who}’에는 오늘 남은 일이 없습니다` : `${S.who}은(는) 오늘 남은 일이 없습니다`)) : S.groups.some(g => g.done && covers(g, t)) ? '오늘 할 일을 모두 마쳤습니다' : '오늘은 할 일이 없습니다'}</span>${late ? `<button id="wlate">밀린 일<b>${late}</b></button>` : ''}` : '';
  // 오늘 일 가운데 얼마나 했는지 분필 선으로 보인다
  const mine = S.groups.filter(g => g.canDone && covers(g, t) && (!S.who || keysOf(g).includes(S.who))), did = mine.filter(g => g.done).length, bar = $('#wbar');
  bar.hidden = !S.at || !mine.length; bar.style.setProperty('--p', mine.length ? did / mine.length : 0); bar.setAttribute('aria-label', `오늘 할 일 ${mine.length}개 가운데 ${did}개를 마쳤습니다`); bar.title = bar.getAttribute('aria-label');
  cal.draw(d);
}
