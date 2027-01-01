import test from 'node:test';
import a from 'node:assert/strict';
import { siteSources, siteItems, slim, joinSites, packSites, openSites, fresh } from './js/site.js';
const A = 'A'.repeat(30), B = 'B'.repeat(30), url = x => `https://docs.google.com/spreadsheets/d/${x}/edit`, sheet = (x, items, o) => ({ id: 'k' + x[0], name: '시트' + x[0], url: url(x), on: true, cache: { src: url(x), at: 5, items }, ...o });
const data = { roster: ['비밀'], neis: { office: 'C10', school: '1' }, work: {
  sheets: [sheet(A, [{ d: '2027-01-04', t: '다면평가관리위원회(14:40, 교무실)', tm: '14:40' }, { d: '2027-01-04', t: '숨긴 일' }, { d: '엉뚱', t: 'x' }]), sheet(B, [{ d: '2027-01-04', t: '겹침' }]), sheet('C'.repeat(30), [{ d: '2027-01-04', t: '끔' }], { on: false })],
  hideS: { 's|2027-01-04|숨긴 일': 1 }, pdf: [{ d: '2027-01-05', e: '2027-01-08', t: '겨울 캠프' }], neis: { cache: { src: 'C10/1', at: 9, items: [{ d: '2027-01-01', t: '신정' }] } },
  cal: { on: true, list: [{ id: '@t:1', on: true, task: 1 }, { id: 'me', on: true }], cache: { at: 1, items: [{ cid: '@t:1', eid: 'e1', d: '2027-01-03', t: '장보기', task: 1, ok: 1 }, { cid: 'me', eid: 'e2', d: '2027-01-03', t: '캘린더 일정' }] } },
  my: [{ d: '2027-01-02', t: '성적 입력', ok: false }] } };
test('사이트 일정 읽기', () => {
  const s = siteSources(data, [B]); a.deepEqual(s.map(x => x.name), ['시트A', '학교 일정 PDF', '나이스 학사일정', '구글 할 일', '사이트에 적은 할 일']);
  const x = siteItems(s); a.deepEqual(x.map(i => [i.date, i.title, i.time, i.until, i.done, i.canDone]), [['2027-01-04', '다면평가관리위원회', '14:40', '', false, false], ['2027-01-05', '겨울 캠프', '', '2027-01-08', false, false], ['2027-01-01', '신정', '', '', false, false], ['2027-01-03', '장보기', '', '', true, true], ['2027-01-02', '성적 입력', '', '', false, true]]);
  a.ok(!JSON.stringify(x).includes('비밀'));
});
test('사이트 자료가 없거나 깨져도 괜찮다', () => { for (const d of [null, {}, { work: 1 }, { work: { sheets: [null, {}], my: 'x', pdf: [null] } }]) a.deepEqual(siteSources(d), []); });
test('기기끼리 맞추기: 묶고 풀어도 같고, 학급 자료는 들어가지 않는다', async () => {
  const mine = slim(siteSources(data), '2026-12-01', '2027-12-31'), devs = { pc: { at: 10, sources: mine } }, p = await packSites(devs); a.deepEqual(await openSites(p), devs); a.ok(!JSON.stringify(mine).includes('비밀')); a.ok(Object.values(p).every(v => v.length <= 1000));
  a.deepEqual(joinSites([], devs, [B]).map(s => s.name), ['시트A', '학교 일정 PDF', '나이스 학사일정', '구글 할 일', '사이트에 적은 할 일']);
  const my = { id: 'site:my', name: 'x', at: 0, task: true, items: [{ d: '2027-01-02', t: '성적 입력' }, { d: '2027-01-02', t: '폰에서 적은 일' }] }, neis = { id: 'site:neis', name: '나이스', at: 20, task: false, items: [{ d: '2027-01-01', t: '새로 읽음' }] };
  const j = joinSites([my, neis], devs); a.equal(j.find(s => s.id === 'site:my').items.length, 2); a.equal(j.find(s => s.id === 'site:neis').items[0].t, '새로 읽음');
  a.deepEqual(await openSites({ s0: '깨진 값' }), {}); a.deepEqual(fresh({ old: { at: 0 }, now: { at: 200 * 864e5 } }, 201 * 864e5), { now: { at: 200 * 864e5 } });
  const big = { pc: { at: 1, sources: [{ id: 'site:pdf', name: 'p', at: 0, task: false, items: Array.from({ length: 6000 }, (_, i) => ({ d: '2027-01-01', t: crypto.randomUUID() + i })) }] } }; a.equal(await packSites(big), null);
});
