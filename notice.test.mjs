import test from 'node:test';
import a from 'node:assert/strict';
import { findTasks } from './js/notice.js';
import { xmlText, officeText } from './js/hwp.js';
const f = (t, d = '2026-12-20') => findTasks(t, d).tasks.map(x => [x.on, x.date, x.time, x.title]);
test('공문: 기한, 일시, 관련 문서 번호 빼기', () => {
  a.deepEqual(f(`수신 수신자 참조\n제목 2027학년도 예방교육 담당자 연수 안내\n1. 관련: 생활인권과-12(2026. 11. 20.)\n가. 일시: 2027. 1. 15.(금) 14:00 ~ 16:30\n나. 장소: 대회의실\n다. 대상: 3-1반, 3.5만원\n라. 신청 기간: 2027. 1. 4.(월) ~ 1. 8.(금)\n시행 생활인권과-88 (2026. 12. 30.)`),
    [[true, '2027-01-08', '', '2027학년도 예방교육 담당자 연수 신청'], [true, '2027-01-15', '14:00', '2027학년도 예방교육 담당자 연수']]);
});
test('메시지와 계획표', () => {
  a.deepEqual(f('12/29까지 학급경영록 제출 부탁드려요.\n성적 입력은 1월 8일(금) 오후 4시까지입니다.\n참고로 1/2 정도 남았고 평균 3.5점'), [[true, '2026-12-29', '', '학급경영록 제출'], [true, '2027-01-08', '16:00', '성적 입력']]);
  a.deepEqual(f("겨울방학: 2027. 1. 1.(금) ~ 2. 28.(일)\n돌봄교실 운영 1. 4.(월)~29.(금) 09:00~13:00\n개학식 '27. 3. 2.(화)"), [[true, '2027-01-01', '', '겨울방학'], [true, '2027-01-04', '09:00', '돌봄교실 운영'], [true, '2027-03-02', '', '개학식']]);
  a.deepEqual(f('다음 주 금요일까지 교실 사진 보내주세요'), [[true, '2026-12-25', '', '교실 사진 보내기']]); a.deepEqual(f('전화 051-123-4567 / 총 1,234명 / 2026'), []);
});
test('지난 기한은 골라 두지 않는다', () => a.equal(f('제목 자료 제출\n제출 기한: 2026. 12. 1.(화)')[0][0], false));
test('표는 행마다 한 줄', () => a.equal(xmlText('<hp:p><hp:run><hp:t>앞</hp:t><hp:tbl><hp:tr><hp:tc><hp:p><hp:t>제출 기한</hp:t></hp:p></hp:tc><hp:tc><hp:p><hp:t>1. 8.&lt;금&gt;</hp:t></hp:p></hp:tc></hp:tr><hp:tr><hp:tc><hp:p><hp:t>비고</hp:t></hp:p></hp:tc></hp:tr></hp:tbl></hp:run></hp:p><hp:p><hp:t>뒤</hp:t></hp:p>'), '앞\n제출 기한 1. 8.<금>\n비고\n뒤'));
test('엉뚱한 파일은 알린다', async () => { await a.rejects(officeText(new Uint8Array(100)), /읽을 수 없는/); await a.rejects(officeText(new Uint8Array([0x50, 0x4b, 3, 4, ...Array(60).fill(0)])), /깨져/); });
