// 이 앱의 팝업. 서버가 없어 앱이 열려 있는 동안만 알린다(설정에서 켠다)
import { addDays, toISO, span12 } from './core.js';
const LEAD = 10, EVE = 18 * 60;
// 지금 알릴 것. sent: 이미 알린 것의 이름표
export function due(groups, now, sent = []) {
  const t = toISO(now), m = now.getHours() * 60 + now.getMinutes(), open = groups.filter(g => !g.done && g.date), out = [], on = d => open.filter(g => g.date === d || (g.until && g.date <= d && d <= g.until)).sort((a, b) => a.time.localeCompare(b.time));
  const add = (key, title, list) => { if (list.length && !sent.includes(key)) out.push({ key, title, lines: list.map(g => [g.time && span12(g.time), g.title].filter(Boolean).join(' ')) }); };
  add(`${t} 아침`, '오늘 할 일', on(t));
  for (const g of on(t)) { if (!g.time || g.date !== t) continue; const left = +g.time.slice(0, 2) * 60 + +g.time.slice(3) - m; if (left >= 0 && left <= LEAD) add(`${t} ${g.time} ${g.title}`, left ? `${left}분 뒤 시작합니다` : '지금 시작합니다', [g]); }
  if (m >= EVE) add(`${t} 저녁`, '내일 할 일', on(addDays(t, 1)));
  return out;
}
