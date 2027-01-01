// 바뀐 일: 지난번에 불러온 내용과 견주어 새로 생긴 일, 날짜·시간·이름이 바뀐 일, 사라진 일을 찾는다
const flat = s => s.replace(/\s+/g, '').toLowerCase();
// old, now: 같은 곳(src)의 할 일. 불러온 기간이 달라졌을 수 있어 겹치는 기간(from~to)의 일만 본다
export function diffItems(old, now, { from, to, today }) {
  let a = [...old], b = [...now]; const out = [];
  const pair = (same, kind) => { a = a.filter(x => { const i = b.findIndex(y => same(x, y)); if (i < 0) return true; const [y] = b.splice(i, 1); if (kind) out.push({ kind, title: y.title, was: kind === '이름' ? x.title : '', old: [x.date, x.time], now: [y.date, y.time] }); return false; }); };
  const id = (x, y) => x.eventId && x.eventId === y.eventId, name = (x, y) => flat(x.title) === flat(y.title), date = (x, y) => x.date === y.date, time = (x, y) => x.time === y.time;
  pair((x, y) => name(x, y) && date(x, y) && time(x, y));
  pair((x, y) => date(x, y) && name(x, y), '시간');
  pair((x, y) => id(x, y) && name(x, y), '날짜'); pair((x, y) => id(x, y), '이름');
  pair((x, y) => !x.eventId && name(x, y), '날짜');
  pair((x, y) => !x.eventId && x.row === y.row && date(x, y), '이름');
  const seen = x => !x.date || (x.date >= from && x.date < to);
  a.filter(seen).forEach(x => out.push({ kind: '사라짐', title: x.title, was: '', old: [x.date, x.time], now: ['', ''] }));
  b.filter(seen).forEach(y => out.push({ kind: '새 일', title: y.title, was: '', old: ['', ''], now: [y.date, y.time] }));
  // 이미 지난 일은 알리지 않는다
  return out.filter(x => (!x.old[0] && !x.now[0]) || x.old[0] >= today || x.now[0] >= today);
}
