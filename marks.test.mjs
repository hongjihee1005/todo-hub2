import test from 'node:test';
import a from 'node:assert/strict';
import * as M from './js/marks.js';
const i = { src: 's1', row: '1.3', date: '2027-01-04', time: '', title: '정보기자재 관리대장 정리' };
test('기기가 달라도 같은 일로 본다', () => {
  a.equal(M.markKey(i, 'BOOK'), M.markKey({ ...i, src: 's2', row: '9.9' }, 'BOOK')); a.notEqual(M.markKey(i, 'BOOK'), M.markKey({ ...i, date: '2027-01-05' }, 'BOOK'));
  const seen = new Set(Array.from({ length: 50000 }, (_, n) => M.markKey({ ...i, title: '업무 ' + n }))); a.equal(seen.size, 50000); a.ok([...seen].every(h => /^[0-9a-z]{8}$/.test(h)));
});
test('담고 꺼내기와 크기', () => {
  const m = Object.fromEntries(Array.from({ length: 3000 }, (_, n) => [M.markKey({ ...i, title: 'x' + n }), 20000 + n])), p = M.pack(m), u = M.unpack(p);
  a.equal(Object.keys(u).length, 2500); a.ok(Object.entries(u).every(([k, d]) => m[k] === d && d >= 20500), '오래된 것부터 버린다');
  a.ok(Object.values(p).every(v => v.length <= 1024)); a.ok(JSON.stringify(p).length < 32000); a.deepEqual(M.unpack(undefined), {});
});
test('합치기와 예전 기록 옮기기', () => {
  a.deepEqual(M.merge({ a: 1, b: 2 }, { b: 0, c: 3 }), { a: 1, c: 3 });
  const h = 'cal:ko.south_korea#holiday@group.v.calendar.google.com', u = M.upgrade({ ['s1#2027-01-04||' + i.title]: 864e5 * 20000, [h + '#ev1']: 864e5 * 20001 }, [{ id: 's1', ssId: 'BOOK' }]);
  a.deepEqual(u, { [M.markKey(i, 'BOOK')]: 20000, [M.markKey({ src: h, eventId: 'ev1' })]: 20001 }); a.deepEqual(M.upgrade(u, []), {});
});
