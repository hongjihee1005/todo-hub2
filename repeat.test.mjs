import test from 'node:test'; import a from 'node:assert/strict';
import { repeatDates, rrule, yearEnd, cutRule, repeatError } from './js/repeat.js'; import { parseQuick, dropDate } from './js/parse.js'; import { appendSpot } from './js/core.js';
const T = '2026-12-31';
test('반복 날짜', () => {
  a.deepEqual(repeatDates('2027-01-04', { f: 'week', until: '2027-01-25' }), ['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25']);
  a.deepEqual(repeatDates('2027-01-04', { f: 'week2', until: '2027-02-01' }), ['2027-01-04', '2027-01-18', '2027-02-01']);
  a.deepEqual(repeatDates('2027-01-31', { f: 'month', until: '2027-04-30' }), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  a.deepEqual(repeatDates('2027-02-28', { f: 'month', day: 31, until: '2027-03-31' }), ['2027-02-28', '2027-03-31']);
  a.equal(repeatDates('2027-01-31', { f: 'month', until: '2028-02-29' }).at(-1), '2028-02-29');
});
test('구글 반복 규칙', () => {
  a.equal(rrule('2027-01-04', '', { f: 'week', until: '2027-01-30' }), 'RRULE:FREQ=WEEKLY;UNTIL=20270125');
  a.equal(rrule('2027-01-31', '', { f: 'month', until: '2027-03-31' }), 'RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1;UNTIL=20270331');
  a.match(rrule('2027-01-04', '09:00', { f: 'week2', until: '2027-01-30' }), /^RRULE:FREQ=WEEKLY;INTERVAL=2;UNTIL=\d{8}T\d{6}Z$/);
  a.deepEqual(cutRule(['RRULE:FREQ=WEEKLY;COUNT=9;BYDAY=MO', 'EXDATE:x'], { start: { date: '2027-01-11' } }), ['RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20270110', 'EXDATE:x']);
  a.deepEqual(cutRule(['RRULE:UNTIL=20280101;FREQ=WEEKLY'], { start: { date: '2027-01-11' } }), ['RRULE:FREQ=WEEKLY;UNTIL=20270110']);
});
test('기본 끝 날짜와 막기', () => {
  a.deepEqual(['2027-01-04', '2027-02-10', '2027-03-02', '2026-12-31'].map(yearEnd), ['2027-02-28', '2028-02-29', '2028-02-29', '2027-02-28']);
  a.match(repeatError('2027-01-04', { f: 'week', until: '2029-01-04' }), /60번/); a.match(repeatError('2027-01-04', { f: 'week', until: '2027-01-05' }), /뒤로/); a.equal(repeatError('2027-02-02', { f: 'week', until: yearEnd('2027-02-02') }), '');
});
test('한 줄에서 반복 읽기', () => {
  for (const [s, title, date, rep, time = ''] of [['매주 월요일 주간 보고', '주간 보고', '2027-01-04', { f: 'week' }], ['매주 목요일 3시 협의회', '협의회', T, { f: 'week' }, '15:00'], ['격주 금 안전 점검', '안전 점검', '2027-01-01', { f: 'week2' }], ['매달 25일 출장비 정산', '출장비 정산', '2027-01-25', { f: 'month', day: 25 }],
    ['매월 말일 마감', '마감', T, { f: 'month', day: 31 }], ['매주 주간 보고', '주간 보고', '', { f: 'week' }], ['내일부터 매주 청소', '청소', '2027-01-01', { f: 'week' }], ['매주 일 정리', '일 정리', '', { f: 'week' }]]) {
    const p = parseQuick(s, T); a.deepEqual([p.title, p.date, p.repeat, p.time], [title, date, rep, time], s);
  }
  for (const s of ['매달 40일 확인', '매주간 보고', '매일우유 신청']) a.equal(parseQuick(s, T).repeat, undefined, s);
  a.equal(dropDate('매달 25일 정산', T), '매달 정산'); a.equal(dropDate('매주 월요일 보고', T), '매주 보고'); a.equal(dropDate('보고', T), '보고');
});
test('여러 행을 넣을 자리', () => {
  const cfg = { headerRow: 1, cols: { title: 0 } };
  a.deepEqual(appendSpot([['일'], ['가'], [''], ['합계']].slice(0, 3), cfg, 3), { row: 3, insert: false });
  a.deepEqual(appendSpot([['일', ''], ['가', ''], ['', ''], ['', '합계 1']], cfg, 3), { row: 3, insert: true }); a.deepEqual(appendSpot([['일', ''], ['가', ''], ['', ''], ['', '합계 1']], cfg), { row: 3, insert: false });
});
