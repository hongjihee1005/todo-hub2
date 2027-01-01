// 반복 업무: 캘린더와 시트에 같은 날짜가 들어가도록 날짜를 한곳에서 센다
import { addDays, dayDiff, fromISO, toISO, weekday } from './core.js';
export const MAX = 60; // 시트에는 한 번마다 한 행이 생기므로 넘치지 않게 막는다
export const KINDS = { week: '매주', week2: '2주마다', month: '매달' };
const lastDay = (y, m) => new Date(y, m + 1, 0).getDate();
// rep: { f: 'week' | 'week2' | 'month', until, day } day는 매달의 날짜(31이면 짧은 달에는 말일)
export function repeatDates(date, rep) {
  const out = [], d0 = fromISO(date), day = rep.day || d0.getDate();
  for (let n = 0; out.length <= MAX; n++) {
    let d;
    if (rep.f === 'month') { const m = new Date(d0.getFullYear(), d0.getMonth() + n, 1); d = toISO(new Date(m.getFullYear(), m.getMonth(), Math.min(day, lastDay(m.getFullYear(), m.getMonth())))); }
    else d = addDays(date, n * (rep.f === 'week2' ? 14 : 7));
    if (d > rep.until) break; out.push(d);
  }
  return out;
}
// 따로 정하지 않으면 학년도 끝(2월 말)까지. 한 달이 안 남았으면 다음 학년도 끝까지
export function yearEnd(date) {
  const d = fromISO(date), end = y => toISO(new Date(y, 2, 0)); let y = d.getFullYear() + (d.getMonth() > 1 ? 1 : 0);
  if (dayDiff(date, end(y)) < 30) y++; return end(y);
}
export function rrule(date, time, rep) {
  const last = repeatDates(date, rep).at(-1), day = rep.day || fromISO(date).getDate();
  const until = time ? utc(new Date(`${last}T23:59:59`)) : last.replace(/-/g, '');
  const how = rep.f === 'month' ? 'FREQ=MONTHLY' + (day > 28 ? `;BYMONTHDAY=${Array.from({ length: day - 27 }, (_, i) => 28 + i).join(',')};BYSETPOS=-1` : '') : 'FREQ=WEEKLY' + (rep.f === 'week2' ? ';INTERVAL=2' : '');
  return `RRULE:${how};UNTIL=${until}`;
}
const utc = d => d.toISOString().replace(/[-:]|\.\d+/g, '');
// 이 일정부터 뒤를 잘라 낸 규칙
export const cutRule = (rules, ev) => { const s = ev.originalStartTime || ev.start, until = s.dateTime ? utc(new Date(new Date(s.dateTime) - 1000)) : addDays(s.date, -1).replace(/-/g, ''); return rules.map(r => r.startsWith('RRULE:') ? r.replace(/;?(UNTIL|COUNT)=[^;]*/g, '').replace('RRULE:;', 'RRULE:') + ';UNTIL=' + until : r); };
export function repeatText(date, rep) {
  const day = rep.day || fromISO(date).getDate(), [, m, d] = rep.until.split('-').map(Number), n = repeatDates(date, rep).length;
  return `${KINDS[rep.f]} ${rep.f === 'month' ? (day === 31 ? '말일' : day + '일') : weekday(date) + '요일'}, ${m}월 ${d}일까지 ${n > MAX ? MAX + '번 넘게' : n + '번'}`;
}
export function repeatError(date, rep) {
  if (!date) return '반복하려면 시작 날짜가 필요합니다.';
  if (!rep.until) return '언제까지 반복할지 골라 주세요.';
  const n = repeatDates(date, rep).length;
  return n < 2 ? '반복이 끝나는 날짜를 더 뒤로 골라 주세요.' : n > MAX ? `한 번에 ${MAX}번까지 반복할 수 있습니다. 끝나는 날짜를 당겨 주세요.` : '';
}
