import test from 'node:test'; import a from 'node:assert';
import { due } from './js/alarm.js'; import { snapshot, guessCols } from './js/core.js';
const g = (title, date, time = '', o = {}) => ({ title, date, time, until: '', done: false, ...o }), at = (h, m) => new Date(2027, 2, 2, h, m);
test('앱 팝업: 아침, 10분 전, 저녁', () => {
  const gs = [g('회의', '2027-03-02', '15:00'), g('제출', '2027-03-02'), g('끝난 일', '2027-03-02', '15:00', { done: true }), g('연수', '2027-03-03')];
  const one = due(gs, at(9, 0)); a.deepEqual(one.map(x => [x.title, x.lines.length]), [['오늘 할 일', 2]]);
  const sent = one.map(x => x.key); a.deepEqual(due(gs, at(14, 49), sent), []); a.deepEqual(due(gs, at(14, 50), sent).map(x => x.title), ['10분 뒤 시작합니다']); a.deepEqual(due(gs, at(15, 1), sent), []);
  a.deepEqual(due(gs, at(18, 0), sent).map(x => [x.title, x.lines[0]]), [['내일 할 일', '연수']]); a.deepEqual(due([], at(18, 0)), []);
});
test('부서 열', () => {
  a.deepEqual(guessCols(['번호', '업무', '담당부서', '담당자', '마감일']), { title: 1, dept: 2, owner: 3, date: 4 });
  a.equal(JSON.parse(snapshot(['가'], { title: 0 })).length, 7); a.equal(JSON.parse(snapshot(['가', '교무부'], { title: 0, dept: 1 })).length, 8);
});
