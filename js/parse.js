// 한 줄 입력("내일 오후 3시 예산 회의 @홍지희")에서 날짜·시간·담당을 뽑는다
import { addDays, fromISO, toISO, dayDiff } from './core.js';
import { toMin, toTime } from './times.js';
const pad = n => String(n).padStart(2, '0');
const B = '(?<=^|\\s)', E = '(?:까지|부터|에)?(?=\\s|$)';
const WD = '일월화수목금토';
const real = (y, m, d) => { const t = new Date(y, m - 1, d); return t.getMonth() === m - 1 && t.getDate() === d ? toISO(t) : ''; };

const DATES = [
  [`(\\d{4})[.\\-/년]\\s*(\\d{1,2})[.\\-/월]\\s*(\\d{1,2})[.일]?`, m => real(+m[1], +m[2], +m[3])],
  [`(\\d{1,2})(?:월\\s*|/)(\\d{1,2})일?`, (m, t) => {
    const y = +t.slice(0, 4), d = real(y, +m[1], +m[2]);
    return d && dayDiff(d, t) > 60 ? real(y + 1, +m[1], +m[2]) : d; // 두 달 넘게 지난 날짜면 내년으로 본다
  }],
  [`(오늘|내일|모레|글피)`, (m, t) => addDays(t, ['오늘', '내일', '모레', '글피'].indexOf(m[1]))],
  [`(\\d{1,3})일\\s*(?:뒤|후)`, (m, t) => addDays(t, +m[1])],
  [`(?:(이번|다음|다다음)\\s*주\\s*)([월화수목금토일])(?:요일)?`, (m, t) => {
    const monday = addDays(t, -((fromISO(t).getDay() + 6) % 7));
    return addDays(monday, { 이번: 0, 다음: 7, 다다음: 14 }[m[1]] + (WD.indexOf(m[2]) + 6) % 7);
  }],
  [`([월화수목금토일])요일`, (m, t) => addDays(t, (WD.indexOf(m[1]) - fromISO(t).getDay() + 7) % 7)],
];
// 반복: "매주 월요일", "격주 금요일", "매달 25일", "매달 말일"
const REPEAT = new RegExp(`${B}(?:(매주|격주|2주마다)(?:\\s*([월화수목금토](?:요일)?|일요일))?|(매달|매월)(?:\\s*(?:(\\d{1,2})일|(말일|마지막\\s?날)))?)(?:마다|에|까지)?(?=\\s|$)`);
function readRepeat(m, t) {
  if (m[1]) return { f: m[1] === '매주' ? 'week' : 'week2', date: m[2] ? addDays(t, (WD.indexOf(m[2][0]) - fromISO(t).getDay() + 7) % 7) : '' };
  const day = m[5] ? 31 : +m[4] || 0; if (!day) return m[4] ? null : { f: 'month', date: '' }; if (day > 31) return null;
  const d = fromISO(t), on = n => { const e = new Date(d.getFullYear(), d.getMonth() + n + 1, 0); return toISO(new Date(e.getFullYear(), e.getMonth(), Math.min(day, e.getDate()))); };
  return { f: 'month', day, date: on(0) >= t ? on(0) : on(1) };
}
const AP = '(?:(오전|오후|아침|저녁|밤)\\s*)?', HM = '(\\d{1,2})(?::(\\d{2})|시(?:\\s*(\\d{1,2})분|\\s*(반))?)';
const TIME = new RegExp(`${B}${AP}${HM}(?:\\s*(?:[~-]|부터|에서)\\s*${AP}${HM})?${E}`);
function clock(ap, h, colon, min, half) {
  h = +h; const m = colon ? +colon : half ? 30 : +(min || 0);
  if (/오후|저녁|밤/.test(ap || '') && h < 12) h += 12;
  else if (/오전|아침/.test(ap || '') && h === 12) h = 0;
  else if (!ap && h >= 1 && h <= 6) h += 12; // 그냥 "3시"는 오후 3시로 짐작한다(guess로 알린다)
  return h < 24 && m < 60 ? `${pad(h)}:${pad(m)}` : '';
}
export function parseQuick(text, today) {
  let s = ' ' + String(text).trim().replace(/\s+/g, ' ') + ' ';
  const out = { title: '', date: '', time: '', end: '', owner: '', cat: '', guess: false };
  const cut = m => { s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length); };
  let m = s.match(/(?<=\s)@([^\s@]+)/); if (m) { out.owner = m[1]; cut(m); }
  m = s.match(/(?<=\s)#([^\s#]*[^\s#\d][^\s#]*)/); if (m) { out.cat = m[1]; cut(m); } // #3 같은 번호는 분류가 아니다
  m = s.match(REPEAT); const rep = m && readRepeat(m, today);
  if (rep) { out.repeat = { f: rep.f, ...(rep.day && { day: rep.day }) }; out.date = rep.date; cut(m); }
  if (!out.date) for (const [re, f] of DATES) { m = s.match(new RegExp(B + re + E)); const d = m && f(m, today); if (d) { out.date = d; cut(m); break; } }
  m = s.match(TIME);
  if (m) {
    const pad0 = m[2][0] === '0'; // 03:00처럼 0을 붙이면 24시간제로 본다
    out.time = pad0 && m[3] ? clock('오전', m[2], m[3]) : clock(m[1], m[2], m[3], m[4], m[5]);
    out.guess = !!out.time && !m[1] && !pad0 && +m[2] >= 1 && +m[2] <= 12;
    if (out.time && m[7]) { const e = clock(m[6] || (+m[7] >= +m[2] ? m[1] : ''), m[7], m[8], m[9], m[10]); if (e > out.time) out.end = e; }
    if (out.time) cut(m);
    // "3시부터 40분간", "2시 1시간 30분 동안"
    const span = out.time && !out.end && s.match(/(?<=\s)(?:(\d{1,2})시간(?:\s*(\d{1,2})분)?|(\d{1,3})분)\s*(?:간|동안)(?=\s)/), n = span ? (+span[1] || 0) * 60 + +(span[2] || span[3] || 0) : 0;
    if (n && toMin(out.time) + n < 1440) { out.end = toTime(toMin(out.time) + n); cut(span); }
  }
  out.title = s.replace(/\s+/g, ' ').trim();
  return out;
}
// 글에 적힌 날짜만 지운다(달력에서 날짜를 고르면 그쪽을 따르도록)
export function dropDate(text, today) {
  const s = ' ' + text.replace(/(매달|매월)\s*(\d{1,2}일|말일|마지막\s?날)(?=\s|$)/, '$1') + ' ';
  for (const [re, f] of DATES) { const m = s.match(new RegExp(B + re + E)); if (m && f(m, today)) return (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim() + (/\s$/.test(text) ? ' ' : ''); }
  return s.slice(1, -1);
}
// 짐작한 오전/오후를 뒤집는다
export function flipHalfDay(p) {
  const f = t => t && `${pad((+t.slice(0, 2) + 12) % 24)}${t.slice(2)}`, time = f(p.time), end = f(p.end);
  return { ...p, time, end: end > time ? end : '' };
}
