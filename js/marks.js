// 앱 안에서만 하는 완료 체크. 내용 대신 짧은 지문과 체크한 날만 적어 두고, 내 캘린더의 숨은 칸을 거쳐 기기끼리 맞춘다
const MAX = 2500, PER = 90; // 일정 하나에 넣을 수 있는 크기(값 1,024자) 안에서
const hash = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (const ch of s) { const c = ch.codePointAt(0); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36).padStart(8, '0').slice(-8); };
export const day = () => Math.floor(Date.now() / 864e5);
// 시트는 줄이 밀릴 수 있어 내용으로, 기기마다 연결 번호가 달라 파일 번호(book)로 기억한다
export const markKey = (i, book) => hash((book || i.src) + '#' + (i.eventId || [i.date, i.time, i.title].join('|')));
export function pack(marks) {
  const all = Object.entries(marks).sort((a, b) => b[1] - a[1]).slice(0, MAX).map(([h, d]) => h + d.toString(36).padStart(3, '0')), out = { todohubMarks: '1' };
  for (let n = 0; n * PER < all.length; n++) out['m' + n] = all.slice(n * PER, (n + 1) * PER).join('');
  return out;
}
export const unpack = p => Object.fromEntries(Object.entries(p || {}).filter(([k]) => /^m\d+$/.test(k)).flatMap(([, v]) => v.match(/[0-9a-z]{11}/g) || []).map(x => [x.slice(0, 8), parseInt(x.slice(8), 36)]));
// pend: 아직 올리지 못한 변경 { 지문: 체크한 날, 체크를 풀었으면 0 }
export const merge = (base, pend) => Object.fromEntries(Object.entries({ ...base, ...pend }).filter(([, d]) => d));
// 처음 만든 판(기기별 저장)의 표시를 옮긴다
export const upgrade = (old, sheets) => Object.fromEntries(Object.entries(old).filter(([k]) => k.includes('#')).map(([k, t]) => { const s = sheets.find(s => k.startsWith(s.id + '#')); return [hash(s ? s.ssId + k.slice(s.id.length) : k), Math.floor(t / 864e5)]; }));
