// 되돌리기가 동료의 줄이나 원래 글을 잘못 바꾸지 않는지 가짜 구글로 확인한다
import test from 'node:test'; import a from 'node:assert/strict';
const box = new Map(); globalThis.localStorage ??= { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: k => box.delete(k) };
globalThis.location ??= { origin: 'http://localhost', pathname: '/', search: '', hash: '', href: 'http://localhost/' };
const G = await import('./js/google.js'), D = await import('./js/demo.js'), C = await import('./js/core.js');
G.useTransport(D.demoTransport);
const [team, prep, due] = D.demoConfig(), rows = c => D.demoBooks[c.ssId].rows, items = c => C.rowsToItems(rows(c), D.demoBooks[c.ssId].merges, c), item = (c, t) => items(c).find(i => i.title === t), copy = c => structuredClone(rows(c));
const evs = D.demoEvents['demo-primary'], cal = { id: 'demo-primary', accessRole: 'owner' }, ev = id => evs.find(e => e.id === id);

test('시트: 고친 뒤 줄이 밀려도 내 줄만 되돌린다', async () => {
  const was = copy(team), undo = await G.patchRow(team, item(team, '주간 업무 보고'), { title: '고친 제목', date: '2027-05-05' });
  rows(team).splice(3, 0, [0, '동료가 끼운 줄', '이현서', 46460, false, '', '', '']); await undo();
  a.equal(rows(team).splice(3, 1)[0][1], '동료가 끼운 줄'); a.deepEqual(rows(team), was);
});
test('시트: 동료가 그사이 고친 줄은 되돌리지 않는다', async () => {
  const was = copy(team), undo = await G.patchRow(team, item(team, '출장비 정산'), { date: '2027-05-05' }), r = rows(team).find(x => x[1] === '출장비 정산'); r[3] = 46470;
  await a.rejects(undo, /되돌리지 않았습니다/); a.equal(r[3], 46470); D.demoBooks[team.ssId].rows = was;
});
test('시트: 수시, 3교시 같은 원래 글이 그대로 돌아온다', async () => {
  rows(prep).push([46456, '14:00~15:30', '연습 1', '', '예정'], [46456, '3교시', '연습 2', '', '예정']);
  for (const [c, t, ch] of [[due, '만족도 조사 결과', { date: '2027-05-05' }], [prep, '연습 1', { time: '10:00' }], [prep, '연습 2', { time: '10:00' }]]) { const was = copy(c), undo = await G.patchRow(c, item(c, t), ch); a.notDeepEqual(rows(c), was); await undo(); a.deepEqual(rows(c), was); }
});
test('캘린더: 원래 시간과 설명으로 되돌리고, 남이 고친 일정은 두어 둔다', async () => {
  const was = structuredClone(ev('e6')), go = () => G.patchEvent('demo-primary', C.eventToItem(ev('e6'), cal), { title: '고침', time: '15:00', memo: '메모' });
  let undo = await go(); a.equal(ev('e6').summary, '고침'); await undo();
  a.equal(ev('e6').summary, was.summary); a.equal(ev('e6').description || '', was.description || ''); for (const k of ['start', 'end']) a.equal(+new Date(ev('e6')[k].dateTime), +new Date(was[k].dateTime));
  undo = await go(); ev('e6').summary = '동료가 고침'; await a.rejects(undo, /되돌리지 않았습니다/); a.equal(ev('e6').summary, '동료가 고침');
});

test('시트: 찾은 뒤 쓰기 전에 줄이 끼면 쓰지 않는다', async () => {
  const was = copy(team), it = item(team, '주간 업무 보고');
  G.useTransport(async (m, u, b) => { if (u.includes('FORMULA')) rows(team).splice(3, 0, [0, '동료가 끼운 줄', '이현서', 46460, false, '', '', '']); return D.demoTransport(m, u, b); });
  await a.rejects(G.patchRow(team, it, { date: '2027-05-05' }), /저장하지 않았습니다/); G.useTransport(D.demoTransport); rows(team).splice(3, 1); a.deepEqual(rows(team), was);
});
test('시트: 같은 글이라도 수식과 글자를 구별해 되돌린다', async () => {
  const r = rows(team).find(x => x[1] === '게시판 정비'), sent = []; r[5] = '=가나 문의';
  G.useTransport(async (m, u, b) => { if (b?.data) sent.push(...b.data.map(d => d.values[0][0])); return D.demoTransport(m, u, b); });
  await (await G.patchRow(team, item(team, '게시판 정비'), { memo: '고침' }))(); G.useTransport(D.demoTransport); a.deepEqual(sent, ["'고침", "'=가나 문의"]); a.equal(r[5], '=가나 문의'); r[5] = '';
});
test('캘린더: 알림을 켰다가 되돌려도 구글이 거절하지 않는다', async () => {
  const undo = await G.patchEvent('demo-primary', C.eventToItem(ev('e7'), cal), { remind: true, title: '알림 켬' }); a.ok(ev('e7').reminders.overrides.length); await undo(); a.deepEqual(ev('e7').reminders, { useDefault: true, overrides: [] }); a.equal(ev('e7').summary, '홍보물 시안 검토');
});
