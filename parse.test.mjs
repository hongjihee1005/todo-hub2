import test from 'node:test'; import a from 'node:assert/strict'; import { dropDate, parseQuick, flipHalfDay } from './js/parse.js';
const T = '2026-12-31'; // 목요일
const cases = [
  ['내일 3시 예산 회의 @홍지희', { title: '예산 회의', date: '2027-01-01', time: '15:00', owner: '홍지희' }],
  ['모레까지 안전 점검표 제출', { title: '안전 점검표 제출', date: '2027-01-02' }],
  ['다음 주 화요일 오전 10시 30분 협의회', { title: '협의회', date: '2027-01-05', time: '10:30' }],
  ['이번주 일요일 정리', { title: '정리', date: '2027-01-03' }],
  ['금요일 2시~4시 연수', { title: '연수', date: '2027-01-01', time: '14:00', end: '16:00' }],
  ['1/5 14:00-15:30 점검', { title: '점검', date: '2027-01-05', time: '14:00', end: '15:30' }],
  ['12월 24일 보고서 정리', { title: '보고서 정리', date: '2026-12-24' }],
  ['3일 뒤 9시 반 면담', { title: '면담', date: '2027-01-03', time: '09:30' }],
  ['2027.3.2 입학식', { title: '입학식', date: '2027-03-02' }],
  ['오늘의 식단 올리기', { title: '오늘의 식단 올리기' }],
  ['3시간 연수 이수', { title: '3시간 연수 이수' }],
  ['5/6학년 자료 정리', { title: '5/6학년 자료 정리' }],
  ['내일배움카드 신청', { title: '내일배움카드 신청' }],
  ['2/30 확인', { title: '2/30 확인' }],
  ['오후 11시~1시 당직', { title: '당직', time: '23:00' }],
  ['저녁 7시~9시 모임', { title: '모임', time: '19:00', end: '21:00' }],
];
for (const [s, e] of cases) test(s, () => { const { guess, cat, ...r } = parseQuick(s, T); a.deepEqual(r, { title: '', date: '', time: '', end: '', owner: '', ...e }); });

test('오전·오후를 안 적으면 짐작이라고 알린다', () => {
  for (const [s, t, g] of [['내일 3시 회의', '15:00', true], ['내일 오전 3시 회의', '03:00', false], ['오후 3시 회의', '15:00', false], ['3:00 회의', '15:00', true], ['03:00 점검', '03:00', false], ['9시 회의', '09:00', true], ['12시 점심', '12:00', true], ['15시 회의', '15:00', false], ['15:30 회의', '15:30', false]]) { const p = parseQuick(s, T); a.equal(p.time, t, s); a.equal(p.guess, g, s); }
  const f = flipHalfDay(parseQuick('3시~4시 회의', T)); a.equal(f.time + f.end, '03:0004:00');
  a.equal(flipHalfDay(parseQuick('12시 점심', T)).time, '00:00');
});

test('#분류', () => { const p = parseQuick('내일 3시 회의 #예산 @홍지희', T); a.deepEqual([p.title, p.cat, p.owner], ['회의', '예산', '홍지희']); a.equal(parseQuick('#3 문서 정리', T).title, '#3 문서 정리'); });

test('달력에서 날짜를 고르면 글에 적힌 날짜만 지운다', () => {
  const t = '2026-12-31';
  a.equal(dropDate('내일 3시 회의', t), '3시 회의');
  a.equal(dropDate('회의 1/5까지 @홍지희', t), '회의 @홍지희');
  a.equal(dropDate('2월 30일 이름', t), '2월 30일 이름');
  a.equal(dropDate('회의 준비 ', t), '회의 준비 ');
});
