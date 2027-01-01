import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from './js/plan.js';
import { parseDate } from './js/core.js';
const D = ['일', '월', '화', '수', '목', '금', '토'];
const head = ['일', '요일', '행사, 계기교육', '추진업무', '비고'];
const sheet = (y, m, put = {}) => [[`${m}월 행사 계획`], head, ...Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => [i + 1, D[new Date(y, m - 1, i + 1).getDay()], ...(put[i + 1] || [])])];
const cfg = { id: 's1', startYM: '2026-03', plan: {} };
const dec = sheet(2026, 12, { 1: ['', "교원 연수비 지원 증빙서류 제출(~12/7)\n남부문화예술네트워크 '스톱모션 영상만들기'(10:30~12:00 4-5반, 교실)\n\n다문화교육(1~2교시 3-1,5 / 3~4교시 3-2,6)", '메모'], 9: ['동일유치원 유초 연계\n학교 둘러보기(13:10~13:40)', '다면평가관리위원회(14:40, 교무실)'] });

test('월별 계획표를 알아본다', () => {
  const p = P.planLayout(dec, '12월'); assert.equal(p.headerRow, 2); assert.equal(p.month, 12); assert.deepEqual(p.cols.map(c => c.on), [true, true, false]);
  assert.equal(P.planLayout(dec, '행사').month, 12, '탭 이름에 달이 없으면 제목에서');
  assert.equal(P.planLayout([['날짜', '할 일'], ['3/5', '가']], '3월'), null);
  assert.equal(P.planLayout([['날짜', '요일', '할 일'], ...[1, 2, 3, 4, 5, 6].map(n => [`3/${n}`, '월', '가'])], '3월'), null, '날짜가 다 적힌 일반 표');
});
test('한 칸의 여러 줄을 하나씩 읽는다', () => {
  const x = P.planItems(dec, [], cfg, { gid: 1, name: '12월' }), pick = i => [i.date, i.title, i.time, i.end, i.until, i.memo];
  assert.deepEqual(x.map(pick), [
    ['2026-12-01', '교원 연수비 지원 증빙서류 제출', '', '', '2026-12-07', '~12/7'],
    ['2026-12-01', "남부문화예술네트워크 '스톱모션 영상만들기'", '10:30', '12:00', '', '10:30~12:00 4-5반, 교실'],
    ['2026-12-01', '다문화교육', '', '', '', '1~2교시 3-1,5 / 3~4교시 3-2,6'],
    ['2026-12-09', '동일유치원 유초 연계 학교 둘러보기', '13:10', '13:40', '', '13:10~13:40'],
    ['2026-12-09', '다면평가관리위원회', '14:40', '', '', '14:40, 교무실']]);
  assert.equal(new Set(x.map(i => i.row)).size, x.length); assert.ok(x.every(i => !i.canEdit && !i.canDone));
  assert.equal(P.planItems(dec, [], { ...cfg, plan: { skip: ['추진업무', '비고'] } }, { gid: 1, name: '12월' }).length, 1);
});
test('연도는 요일에 맞춘다', () => {
  const at = (y, m, name) => P.planItems(sheet(y, m, { 1: ['', '가'] }), [], cfg, { gid: 1, name })[0].date;
  assert.equal(at(2027, 1, '1월'), '2027-01-01'); assert.equal(at(2026, 3, '3월'), '2026-03-01'); assert.equal(at(2025, 9, '9월'), '2025-09-01');
});
test('병합된 날짜, 글자로 적힌 일, 없는 날', () => {
  const r = [head, ['1일', '화', '', '가'], ['', '', '', '나'], ...[2, 3, 4, 5, 31].map(n => [String(n), '', '', '다'])], m = [{ startRowIndex: 1, endRowIndex: 3, startColumnIndex: 0, endColumnIndex: 1 }];
  const x = P.planItems(r, m, cfg, { gid: 1, name: '2월' }); assert.deepEqual(x.map(i => i.date.slice(5)), ['02-01', '02-01', '02-02', '02-03', '02-04', '02-05']);
});
test('줄 해석', () => {
  const t = s => P.planLine(s, '2026-12-10');
  assert.deepEqual([t('예술수업(08:50~10:20 4-1반 / 10:30~12:00 4-3반)').time, t('예술수업(08:50~10:20 4-1반 / 10:30~12:00 4-3반)').end], ['08:50', '12:00']);
  assert.equal(t('기초학력 향상도 검사(3차)(~12/31)').title, '기초학력 향상도 검사(3차)'); assert.equal(t('- 기름걸레 교체(14:00)').title, '기름걸레 교체');
  assert.equal(t('극단 호랑(2교시, 강당) - 강당 사용 안됨(공연 준비)').title, '극단 호랑(2교시, 강당) - 강당 사용 안됨(공연 준비)'); assert.equal(t('접수(~1/5)').until, '2027-01-05');
  assert.ok(parseDate('2026-12-10', '2026-03'));
});
