import test from 'node:test'; import a from 'node:assert/strict';
import { diffItems } from './js/news.js'; import { split, join, readRoll, writeRoll, freshRoll } from './js/info.js'; import { findTasks } from './js/notice.js'; import { stateOf } from './js/core.js';
const W = { from: '2026-12-01', to: '2027-03-01', today: '2026-12-31' }, r = (row, title, date, time = '') => ({ row, title, date, time }), e = (eventId, title, date, time = '') => ({ eventId, title, date, time });
const d = (o, n, w = W) => diffItems(o, n, w).map(x => [x.kind, x.title, x.old[0], x.now[0]]);
test('바뀐 일 찾기', () => {
  a.deepEqual(d([r(2, '가', '2027-01-05'), r(3, '나', '2027-01-06')], [r(2, '새로', '2027-01-09'), r(3, '가', '2027-01-05'), r(4, '나', '2027-01-08')]), [['날짜', '나', '2027-01-06', '2027-01-08'], ['새 일', '새로', '', '2027-01-09']]);
  a.deepEqual(d([r(2, '가', '2027-01-05')], [r(2, '가 (수정)', '2027-01-05')]), [['이름', '가 (수정)', '2027-01-05', '2027-01-05']]);
  a.deepEqual(d([e('x', '회의', '2027-01-05', '10:00')], [e('x', '회의', '2027-01-05', '11:00')]), [['시간', '회의', '2027-01-05', '2027-01-05']]);
  a.deepEqual(d([e('x', '회의', '2027-01-05')], []), [['사라짐', '회의', '2027-01-05', '']]);
  a.deepEqual(d([r(2, '주간 보고', '2027-01-04'), r(3, '주간 보고', '2027-01-11')], [r(2, '주간보고', '2027-01-04'), r(3, '주간 보고', '2027-01-12')]), [['날짜', '주간 보고', '2027-01-11', '2027-01-12']]);
});
test('지난 일과 불러오지 않은 기간은 알리지 않는다', () => {
  a.deepEqual(d([r(2, '가', '2026-12-05')], []), []); a.deepEqual(d([], [r(2, '먼 일', '2027-03-02')]), []); a.deepEqual(d([r(2, '수시', '')], []), [['사라짐', '수시', '', '']]);
});
test('회수표는 메모 한 줄로 오간다', () => {
  const m = '장소: 교무실\n회수: 24명 중 미제출 3, 12\n동의서', s = split(m); a.equal(s.roll, '24명 중 미제출 3, 12'); a.equal(s.note, '동의서'); a.equal(split(join(s)).roll, s.roll); a.deepEqual(readRoll(s.roll), { n: 24, left: [3, 12] });
  a.equal(writeRoll({ n: 3, left: [] }), '3명 중 미제출 없음'); a.deepEqual(freshRoll(2), { n: 2, left: [1, 2] }); a.equal(split('회수: 내일까지').note, '회수: 내일까지'); a.equal(split('회수: 내일까지').roll, '');
});
test('공문 제목과 문서번호', () => {
  const t = '제목 안전 점검 결과 제출 안내\n제출 기한: 2027. 1. 8.(금)\n시행 생활인권과-88 (2026. 12. 30.)  접수 학교-12';
  a.equal(findTasks(t, W.today).doc, '공문: 안전 점검 결과 제출 안내 (생활인권과-88, 2026. 12. 30.)'); a.equal(findTasks('제목 수시 제출 안내\n붙임 참고', W.today).doc, '공문: 수시 제출 안내'); a.equal(findTasks('내일까지 제출', W.today).doc, '');
});
test('진행 상태', () => a.deepEqual(['진행 중', '완료', '예정', '', true, '검토', 'X'].map(v => stateOf(v, { openVal: '검토', doneVal: '완료' })), ['진행 중', '', '', '', '', '', '']));
