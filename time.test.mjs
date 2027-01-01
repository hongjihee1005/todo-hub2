import test from 'node:test'; import a from 'node:assert/strict';
import { parseQuick } from './js/parse.js'; import { long, lengths, lengthOf, addTo } from './js/times.js';
const p = s => { const x = parseQuick(s, '2026-12-31'); return [x.title, x.time, x.end]; };
test('짧은 회의 시간을 글로 적기', () => {
  a.deepEqual(p('내일 3시부터 3시 15분까지 회의'), ['회의', '15:00', '15:15']); a.deepEqual(p('오후 3시부터 3시 40분 회의'), ['회의', '15:00', '15:40']);
  a.deepEqual(p('오전 11시부터 오후 1시까지 연수'), ['연수', '11:00', '13:00']); a.deepEqual(p('3시부터 40분간 협의'), ['협의', '15:00', '15:40']); a.deepEqual(p('오후 2시 1시간 30분 동안 연수'), ['연수', '14:00', '15:30']);
  a.deepEqual(p('오후 3시 15분 회의'), ['회의', '15:15', '']); a.deepEqual(p('오후 3시부터 회의'), ['회의', '15:00', '']); a.deepEqual(p('15시간 연수 신청'), ['15시간 연수 신청', '', '']);
  a.deepEqual(p('오후 11시 50분 30분간 점검'), ['30분간 점검', '23:50', '']);
});
test('길이로 끝 시각 맞추기', () => {
  a.equal(addTo('15:00', 15), '15:15'); a.equal(addTo('15:00', 40), '15:40'); a.equal(addTo('23:30', 40), ''); a.equal(lengthOf('15:00', '15:25'), 25); a.equal(lengthOf('15:00', '14:00'), 0); a.equal(lengthOf('', '14:00'), 0);
  a.ok(lengths('15:00', '15:25').includes(25)); a.ok(!lengths('15:00', '').includes(25)); a.deepEqual(lengths('23:30', ''), [10, 15, 20]); a.deepEqual([long(15), long(60), long(80)], ['15분', '1시간', '1시간 20분']);
});
