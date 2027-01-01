// 예시 모드: 구글 대신 메모리 안에서 같은 주소·같은 모양으로 응답한다
import { repeatDates } from './repeat.js';
import { toISO, addDays, fromISO, weekday } from './core.js';
const today = toISO(new Date()), D = n => addDays(today, n);
const md = n => { const [, m, d] = D(n).split('-').map(Number); return `${m}/${d}`; };
const kd = n => { const [, m, d] = D(n).split('-').map(Number); return `${m}월 ${d}일(${weekday(D(n))})`; };
const serial = iso => Math.round((Date.UTC(...iso.split('-').map((v, i) => i === 1 ? v - 1 : +v)) - Date.UTC(1899, 11, 30)) / 864e5);
const A = 'demo-sheet-team-tasks-0001', B = 'demo-sheet-event-prep-0002', C = 'demo-sheet-deadlines-0003';
const books = {
  [A]: { title: '부서 업무 분담표', gid: 0, tab: '업무', merges: [], rows: [['부서 업무 분담표'], [], ['번호', '업무 내용', '담당자', '마감일', '완료', '비고', '분류', '부서'],
    [1, '예산 요구서 제출', '홍지희', serial(D(-2)), false, '행정실로 제출', '예산', '행정실'], [2, '홈페이지 공지 올리기', '이현서', serial(D(0)), false, '', '홍보', '정보부'],
    [3, '비품 구입 품의', '홍지희', serial(D(3)), false, '견적서 2부', '예산', '행정실'], [4, '회의록 정리', '이현서', serial(D(-1)), true, '', '회의', '교무부'],
    [5, '연수 자료 취합', '이현서', serial(D(9)), false, '', '연수', '연구부'], [6, '출장비 정산', '이현서', serial(D(-4)), false, '', '예산', '행정실'], [7, '주간 업무 보고', '홍지희', serial(D(0)), false, '오후 5시까지', '보고', '교무부'], [8, '소방 점검 일정 회신', '이현서', serial(D(4)), false, '', '안전', '안전부'],
    [9, '내년도 사업 계획 초안', '홍지희', serial(D(14)), false, '', '예산', '교무부'], [10, '게시판 정비', '이현서', serial(D(6)), false, '', '홍보', '정보부']] },
  [B]: { title: '행사 준비 계획', gid: 11, tab: '준비', merges: [{ startRowIndex: 1, endRowIndex: 3, startColumnIndex: 0, endColumnIndex: 1 }], rows: [['날짜', '시간', '할 일', '맡은 사람', '진행 상황'],
    [kd(1), '10:00', '강당 사용 신청', '이현서', '예정'], ['', '', '현수막 문구 확정', '홍지희', '완료'], [kd(5), '14:00', '사전 점검 회의', '', '예정'], [kd(12), '', '안내장 배부', '이현서', '예정']] },
  [C]: { title: '제출 자료 목록', gid: 5, tab: '시트1', merges: [], rows: [['제출 자료', '기한', '담당', '제출 여부'], ['안전 점검표', md(0), '이현서', 'O'], ['비품 구입 품의', md(3), '', ''], ['만족도 조사 결과', '수시', '홍지희', '']] },
};
const cals = [{ id: 'demo-primary', summary: '내 캘린더', accessRole: 'owner', primary: true, selected: true }, { id: 'demo-team', summary: '부서 공유 캘린더', accessRole: 'writer', selected: true }, { id: 'demo-holiday', summary: '대한민국의 휴일', accessRole: 'reader' }];
const at = (n, t) => ({ dateTime: new Date(`${D(n)}T${t}:00`).toISOString() });
const events = {
  'demo-primary': [{ id: 'e1', summary: '치과 예약', start: at(1, '16:30'), end: at(1, '17:00'), extendedProperties: { private: { todohubCat: '개인' } } }, ...[['e5', '주간 회의', '09:30', '10:30', '홍지희', '회의'], ['e6', '강당 대관 상담', '11:00', '12:00', '이현서', '행사'], ['e7', '홍보물 시안 검토', '13:30', '14:30', '이현서', '홍보']].map(([id, summary, a, b, who, cat]) => ({ id, summary, start: at(0, a), end: at(0, b), description: '담당: ' + who, extendedProperties: { private: { todohub: '1', todohubCat: cat } } })), { id: 'e2', summary: '비품 구입 품의', start: { date: D(3) }, end: { date: D(4) }, extendedProperties: { private: { todohub: '1' } } }],
  'demo-team': [{ id: 'e3', summary: '부서 협의회', start: at(0, '15:00'), end: at(0, '16:30'), description: '안건: 다음 달 일정', extendedProperties: { private: { todohubCat: '회의' } } }, { id: 'e4', summary: '사전 점검 회의', start: at(5, '14:00'), end: at(5, '15:00'), extendedProperties: { private: { todohubCat: '회의' } } }],
  'demo-holiday': [],
};
export const demoConfig = () => [
  { id: 'dA', name: '부서 업무 분담표', ssId: A, gid: 0, headerRow: 3, cols: { title: 1, owner: 2, date: 3, status: 4, memo: 5, cat: 6, dept: 7 }, doneVal: 'TRUE', openVal: 'FALSE' },
  { id: 'dB', name: '행사 준비 계획', ssId: B, gid: 11, headerRow: 1, cols: { date: 0, time: 1, title: 2, owner: 3, status: 4 }, doneVal: '완료', openVal: '예정' },
  { id: 'dC', name: '제출 자료 목록', ssId: C, gid: 5, headerRow: 1, cols: { title: 0, date: 1, owner: 2, status: 3 }, doneVal: 'O', openVal: '' },
].map((c, i) => ({ ...c, header: books[c.ssId].rows[c.headerRow - 1].map(String), startYM: toISO(new Date(fromISO(today).setMonth(fromISO(today).getMonth() - 5, 1))).slice(0, 7), on: i === 0 }));
export const demoBooks = books, demoEvents = events;
export const demoFiles = [];
const masters = {}, trash = {};
export const demoFail = { next: null }; // 시험용: 이 글자가 주소에 있으면 한 번 실패

const ok = data => ({ status: 200, data: structuredClone(data) }), err = (status, message) => ({ status, data: { error: { message } } });
export async function demoTransport(method, url, body) {
  await new Promise(r => setTimeout(r, 60));
  if (demoFail.next && method !== 'GET' && url.includes(demoFail.next)) { demoFail.next = null; return err(403, '시험용 실패'); }
  const u = new URL(url), p = decodeURIComponent(u.pathname);
  let m;
  if (p.endsWith('/calendarList')) return ok({ items: cals });
  if ((m = p.match(/\/calendars\/([^/]+)\/events(?:\/(.+))?$/))) {
    const list = events[m[1]], key = m[1] + '/' + m[2];
    // 반복 일정은 규칙을 읽어 날짜마다 펼쳐 둔다
    const spread = e => { const r = e.recurrence[0], u = r.match(/UNTIL=(\d{4})(\d\d)(\d\d)/), d0 = e.start.date || e.start.dateTime.slice(0, 10), days = r.match(/BYMONTHDAY=([\d,]+)/)?.[1].split(',').map(Number), to = toISO(new Date(+u[1], u[2] - 1, +u[3]));
      for (let i = list.length; i--;) if (list[i].recurringEventId === e.id) list.splice(i, 1);
      for (const d of repeatDates(d0, { f: /MONTHLY/.test(r) ? 'month' : /INTERVAL=2/.test(r) ? 'week2' : 'week', until: to, day: days && Math.max(...days) })) { const { recurrence, ...x } = structuredClone(e), mv = t => t.date ? { date: addDays(d, t === x.end ? 1 : 0) } : { ...t, dateTime: d + t.dateTime.slice(10) }; list.push({ ...x, id: `${e.id}_${d}`, recurringEventId: e.id, start: mv(x.start), end: mv(x.end), originalStartTime: mv(x.start) }); } };
    if (m[2] && masters[key]) { const e = masters[key]; if (method === 'GET') return ok(e); if (method === 'PATCH') { Object.assign(e, structuredClone(body)); spread(e); return ok(e); } for (let i = list.length; i--;) if (list[i].recurringEventId === e.id) list.splice(i, 1); return { status: 204, data: null }; }
    if (method === 'GET' && m[2]) { const e = list?.find(e => e.id === m[2]); return e ? ok(e) : err(404, ''); }
    if (method === 'PATCH' && body.status === 'confirmed' && trash[key]) { list.push(trash[key]); delete trash[key]; return ok({}); }
    if (method === 'GET') { const a = new Date(u.searchParams.get('timeMin')), b = new Date(u.searchParams.get('timeMax')); const t = x => new Date(x.dateTime || x.date + 'T00:00:00'); return ok({ items: list.filter(e => t(e.end) > a && t(e.start) < b) }); }
    if (method === 'POST') { if (list.some(e => e.id === body.id)) return err(409, 'exists'); if (body.recurrence) { const e = masters[m[1] + '/' + body.id] = structuredClone(body); spread(e); } else list.push({ id: crypto.randomUUID(), ...structuredClone(body) }); return ok(body); }
    const e = list.find(e => e.id === m[2]); if (!e) return err(404, '');
    if (method === 'DELETE') { trash[key] = e; list.splice(list.indexOf(e), 1); return { status: 204, data: null }; }
    for (const k of ['start', 'end']) if (body[k]) body[k] = Object.fromEntries(Object.entries(body[k]).filter(([, v]) => v !== null));
    if (body.reminders) { const r = { ...e.reminders, ...body.reminders }; if (r.useDefault && r.overrides?.length) return err(400, 'cannotUseDefaultRemindersAndSpecifyOverride'); body = { ...body, reminders: r }; }
    return ok(Object.assign(e, structuredClone(body)));
  }
  if (p.includes('/drive/v3/files')) { if (method === 'GET') return ok({ files: demoFiles.filter(f => f.folder) }); const id = 'demo' + (demoFiles.length + 1); demoFiles.push({ id, folder: !(body instanceof Blob), text: body instanceof Blob ? (await body.text()).slice(0, 2000) : body.name }); return ok({ id, webViewLink: `https://drive.google.com/file/d/${id}/view` }); }
  if (method === 'POST' && p.endsWith('/spreadsheets')) { const id = 'demo-sheet-made-' + String(Object.keys(books).length).padStart(8, '0'), t = body.sheets[0]; books[id] = { title: body.properties.title, tab: t.properties.title, gid: 0, merges: [], rows: t.data[0].rowData.map(r => r.values.map(c => c.userEnteredValue?.numberValue ?? c.userEnteredValue?.stringValue ?? '')).filter(r => r.some(v => v !== '')) }; return ok({ spreadsheetId: id, sheets: [{ properties: { sheetId: 0 } }] }); }
  m = p.match(/\/spreadsheets\/([^/:]+)(.*)$/); const b = books[m[1]]; if (!b) return err(404, '');
  if (u.searchParams.has('includeGridData')) return ok({ sheets: [{ data: u.searchParams.getAll('ranges').map(x => { const n = +x.match(/(\d+):\d+$/)[1]; return { startRow: n - 1, rowData: [{ values: b.rows[n - 1].map(v => ({ userEnteredValue: v })) }] }; }) }] });
  if (method === 'GET' && !m[2]) return ok({ properties: { title: b.title }, sheets: [{ properties: { sheetId: b.gid, title: b.tab, gridProperties: { rowCount: 100 } }, merges: b.merges }] });
  if (m[2] === '/values:batchGet') return ok({ valueRanges: u.searchParams.getAll('ranges').map(x => { const n = x.match(/!(\d+):\d+$/)?.[1]; return { values: n ? [b.rows[n - 1] || []] : b.rows }; }) });
  if (m[2] === ':batchUpdate') { for (const r of body.requests) if (r.insertDimension) b.rows.splice(r.insertDimension.range.startIndex, 0, ...Array.from({ length: r.insertDimension.range.endIndex - r.insertDimension.range.startIndex }, () => [])); else if (r.updateCells) b.rows[r.updateCells.start.rowIndex] = r.updateCells.rows[0].values.map(c => c.userEnteredValue); else if (r.deleteDimension) b.rows.splice(r.deleteDimension.range.startIndex, 1); return ok({}); }
  if (m[2] === '/values:batchUpdate') {
    for (const d of body.data) {
      const [, col, row] = d.range.match(/!([A-Z]+)(\d+)$/); const c = [...col].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      let v = d.values[0][0];
      if (typeof v === 'string') { if (v[0] === "'") v = v.slice(1); else if (/^\d{4}-\d\d-\d\d$/.test(v)) v = serial(v); else if (/^\d\d:\d\d$/.test(v)) { const [h, i] = v.split(':'); v = (h * 60 + +i) / 1440; } }
      while (b.rows.length < row) b.rows.push([]);
      const r = b.rows[row - 1]; while (r.length < c) r.push(''); r[c] = v;
    }
    return ok({});
  }
  return err(400, '예시 모드에서 지원하지 않는 요청');
}
