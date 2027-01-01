// 구글 로그인과 캘린더·시트 API 호출. 서버를 거치지 않고 브라우저에서 구글로 바로 보낸다.
import { CLIENT_ID } from '../config.js';
import { store } from './store.js';
import { repeatDates, rrule, cutRule } from './repeat.js';
import { snapshot, appendSpot, locateRow, cellValue, colLetter, eventTimes, joinDesc, parseDate, FIELDS, DONE_MARK } from './core.js';

const SCOPES = ['calendar.events', 'calendar.calendarlist.readonly', 'spreadsheets'].map(s => 'https://www.googleapis.com/auth/' + s);
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'; // 이 앱이 올린 파일만 다루는 권한. 설정에서 켠 사람에게만 묻는다
const DRIVE = 'https://www.googleapis.com/drive/v3/files', UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files', FOLDER = 'application/vnd.google-apps.folder';
const CAL = 'https://www.googleapis.com/calendar/v3', SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';
export class AuthError extends Error {}

let transport = null; // 예시 모드에서 가짜 구글로 바꿔 끼운다
export const useTransport = t => { transport = t; };
export const configured = () => !!CLIENT_ID;
export const loggedIn = () => !!transport || (store.get('token')?.exp || 0) > Date.now() + 60e3;

// ask: 설정에서 ‘파일 저장’을 켤 때
export function login(silent = false, ask = false) {
  const state = crypto.randomUUID(), scopes = ask || store.get('drive') ? [...SCOPES, DRIVE_SCOPE] : SCOPES; store.set('oauth', { state, silent, ask });
  const q = new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: location.origin + location.pathname, response_type: 'token', scope: scopes.join(' '), state });
  if (silent) q.set('prompt', 'none');
  const hint = store.get('email'); if (hint) q.set('login_hint', hint);
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + q);
}
// 로그인 후 주소 끝에 붙어 돌아온 값을 처리한다. 결과: null | {ok} | {error}
export function finishLogin() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (!q.has('state') || !(q.has('access_token') || q.has('error'))) return null;
  history.replaceState(null, '', location.pathname);
  const o = store.get('oauth'); store.del('oauth');
  if (!o || o.state !== q.get('state')) return { error: '로그인 확인 값이 맞지 않습니다. 다시 로그인해 주세요.' };
  if (q.has('error')) return { silent: o.silent, ask: o.ask, error: o.ask ? '권한을 허용하지 않아 파일 저장을 켜지 않았습니다.' : q.get('error') === 'access_denied' ? '구글 권한을 허용하지 않아 로그인하지 못했습니다.' : '구글 로그인이 필요합니다. (' + q.get('error') + ')' };
  const got = (q.get('scope') || '').split(' ');
  if (SCOPES.some(s => !got.includes(s))) return { ask: o.ask, error: '캘린더와 스프레드시트 권한이 모두 필요합니다. 다시 로그인해서 모든 항목에 체크해 주세요.' };
  store.set('token', { t: q.get('access_token'), exp: Date.now() + Number(q.get('expires_in') || 3600) * 1000 });
  const drive = got.includes(DRIVE_SCOPE); store.set('drive', drive);
  return { ok: true, ask: o.ask, ...(o.ask && !drive && { error: '드라이브 항목에 체크하지 않아 파일 저장을 켜지 않았습니다.' }) };
}
export function logout() { ['token', 'email', 'cache', 'marks', 'drive', 'folder', 'news', 'trash', 'shareSrc', 'popSent', 'depts', 'ringTest', 'siteFar'].forEach(k => store.del(k)); }

async function call(method, url, body, tried) {
  let status, data;
  if (transport) ({ status, data } = await transport(method, url, body));
  else {
    const tk = store.get('token'); if (!tk) throw new AuthError('구글 로그인이 필요합니다.');
    let r;
    try { r = await fetch(url, { method, headers: { Authorization: 'Bearer ' + tk.t, ...(body && !(body instanceof Blob) && { 'Content-Type': 'application/json' }) }, body: body && !(body instanceof Blob) ? JSON.stringify(body) : body }); }
    catch { throw new Error('인터넷 연결을 확인해 주세요.'); }
    status = r.status; data = await r.json().catch(() => ({}));
  }
  if (status < 300) return data;
  const msg = data?.error?.message || '';
  if (status === 401) { store.del('token'); throw new AuthError('로그인 시간이 끝났습니다. 다시 로그인해 주세요.'); }
  if ((status === 429 || status >= 500) && method === 'GET' && !tried) { await new Promise(r => setTimeout(r, 2000)); return call(method, url, body, true); }
  throw problem(status, msg);
}
function problem(status, msg) {
  const e = new Error(
    status === 429 ? '구글 사용량이 잠시 넘쳤습니다. 1분 뒤 다시 해 주세요.' :
    /protected/i.test(msg) ? '보호된 칸이라 쓸 수 없습니다. 시트 주인에게 편집 권한을 요청해 주세요.' :
    /storage quota/i.test(msg) ? '구글 드라이브 저장 공간이 꽉 찼습니다.' :
    /Drive API/i.test(msg) ? '구글 클라우드 콘솔에서 Google Drive API를 켜야 합니다.' :
    /has not been used|is disabled/i.test(msg) ? '구글 클라우드 콘솔에서 Calendar API와 Sheets API를 켜야 합니다.' :
    status === 403 ? '이 계정에는 권한이 없습니다.' + (msg ? ` (${msg})` : '') :
    status === 404 ? '찾을 수 없습니다. 삭제됐거나 공유받지 않은 항목입니다.' : `구글 오류 ${status}: ${msg}`);
  e.status = status; return e;
}
const qs = o => '?' + new URLSearchParams(o);
const range = (tab, a = '') => `'${tab.replace(/'/g, "''")}'${a && '!' + a}`;

/* ---------- 드라이브: 원본 파일 저장 ---------- */
export const canDrive = () => !!transport || !!store.get('drive');
export const driveOff = () => { store.set('drive', false); };
export const folderLink = () => store.get('folder') && !transport ? 'https://drive.google.com/drive/folders/' + store.get('folder') : '';
// 저장할 폴더. 이름을 바꾸거나 옮겨도 찾도록 표시를 붙여 두고, 휴지통에 버렸으면 새로 만든다
export async function driveFolder() {
  const d = await call('GET', DRIVE + qs({ q: `mimeType='${FOLDER}' and trashed=false and appProperties has { key='todohub' and value='files' }`, fields: 'files(id)', pageSize: 1 }));
  const id = d.files?.[0]?.id || (await call('POST', DRIVE + '?fields=id', { name: 'T할일모아 파일', mimeType: FOLDER, appProperties: { todohub: 'files' } })).id;
  if (!transport) store.set('folder', id); return id;
}
const sent = new Map(); // 같은 파일을 다시 저장해도 두 번 올리지 않는다
export async function saveFile(file) {
  const key = [file.name, file.size, file.lastModified].join('|'); if (sent.has(key)) return sent.get(key);
  if (file.size > 50e6) throw new Error('50MB가 넘는 파일은 저장할 수 없습니다.');
  const p = n => String(n).padStart(2, '0'), t = new Date(), type = /^[\w.+-]+\/[\w.+-]+$/.test(file.type) ? file.type : 'application/octet-stream';
  // 찍은 사진과 붙여 넣은 화면은 이름이 모두 같아 날짜로 바꾼다
  const name = file.name.replace(/^(?:image|blob)(?=\.\w+$)/i, `사진 ${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())} ${p(t.getHours())}${p(t.getMinutes())}${p(t.getSeconds())}`);
  const meta = { name, parents: [await driveFolder()] }, want = '&fields=id,webViewLink';
  let d;
  if (file.size <= 5e6 || transport) {
    const b = 'todohub' + crypto.randomUUID().replace(/-/g, '');
    d = await call('POST', UPLOAD + '?uploadType=multipart' + want, new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`, file, `\r\n--${b}--`], { type: 'multipart/related; boundary=' + b }));
  } else {
    const go = async (url, o) => { let r; try { r = await fetch(url, o); } catch { throw new Error('인터넷 연결을 확인해 주세요.'); } if (r.ok) return r; const m = (await r.json().catch(() => ({})))?.error?.message || ''; if (r.status === 401) { store.del('token'); throw new AuthError('로그인 시간이 끝났습니다. 다시 로그인해 주세요.'); } throw problem(r.status, m); };
    const r = await go(UPLOAD + '?uploadType=resumable' + want, { method: 'POST', headers: { Authorization: 'Bearer ' + store.get('token')?.t, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': type }, body: JSON.stringify(meta) }), to = r.headers.get('Location');
    if (!to?.startsWith('https://www.googleapis.com/')) throw new Error('큰 파일을 올리지 못했습니다. 드라이브에 직접 올린 뒤 주소를 붙여 넣어 주세요.');
    d = await (await go(to, { method: 'PUT', headers: { 'Content-Type': type }, body: file })).json();
  }
  const link = d.webViewLink || `https://drive.google.com/file/d/${d.id}/view`; sent.set(key, link); return link;
}

/* ---------- 캘린더 ---------- */
export async function listCalendars() {
  const out = []; let pageToken;
  do { const d = await call('GET', CAL + '/users/me/calendarList' + qs({ maxResults: 250, ...(pageToken && { pageToken }) })); out.push(...(d.items || [])); pageToken = d.nextPageToken; } while (pageToken);
  return out.map(c => ({ id: c.id, name: c.summaryOverride || c.summary, accessRole: c.accessRole, primary: !!c.primary, selected: !!c.selected, defaults: c.defaultReminders || [] }));
}
export async function listEvents(calId, fromISO, toISO) {
  const out = []; let pageToken;
  do {
    const d = await call('GET', `${CAL}/calendars/${encodeURIComponent(calId)}/events` + qs({ singleEvents: true, orderBy: 'startTime', maxResults: 2500,
      timeMin: new Date(fromISO + 'T00:00:00').toISOString(), timeMax: new Date(toISO + 'T00:00:00').toISOString(), ...(pageToken && { pageToken }) }));
    out.push(...(d.items || []).filter(e => e.status !== 'cancelled')); pageToken = d.nextPageToken;
  } while (pageToken);
  return out;
}
const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const clean = t => Object.fromEntries(Object.entries(t).filter(([, v]) => v !== null));
// 전날 오후 6시 알림. 구글은 시작 몇 분 전인지로 적는다(종일 일정은 0시가 시작)
const before = time => 360 + (time ? +time.slice(0, 2) * 60 + +time.slice(3) : 0), ours = (r, time) => ['popup', 'email'].includes(r.method) && [before(time), ...wanted(time)].includes(r.minutes);
// 언제 알릴지: eve(전날 오후 6시), m60·m10(시간이 있는 일의 1시간 전·10분 전). 시간이 없는 일은 늘 전날 오후 6시
const LEAD = { m60: 60, m10: 10 };
export const remindAt = () => { const xs = (store.get('remindAt') || []).filter(k => k === 'eve' || LEAD[k]); return xs.length ? xs : ['eve']; };
const wanted = time => { const xs = remindAt().map(k => k === 'eve' ? before(time) : time ? LEAD[k] : null).filter(n => n != null); return (xs.length ? xs : [before(time)]).sort((a, b) => b - a); };
// 알림을 받는 방법: popup(구글 캘린더 알림), email(메일)
export const remindBy = () => { const xs = (store.get('remindBy') || []).filter(m => ['popup', 'email'].includes(m)); return xs.length ? xs : ['popup']; };
export const hasRemind = i => !i.ev?.reminders?.useDefault && !!i.ev?.reminders?.overrides?.some(r => ours(r, i.time));
// 메일은 가장 이른 때 한 번만, 캘린더 알림은 고른 때마다
const rings = time => remindBy().flatMap(method => (method === 'email' ? wanted(time).slice(0, 1) : wanted(time)).map(minutes => ({ method, minutes })));
// 회의 30분 전 같은 그 캘린더의 평소 알림은 그대로 두고 더한다
const withRemind = (time, others) => ({ useDefault: false, overrides: [...rings(time), ...(time ? others.filter(r => !ours(r, time)) : [])].slice(0, 5) });
// eventId를 앱이 정하므로 같은 저장을 다시 눌러도 일정이 두 개 생기지 않는다
export async function createEvent(calId, f, eventId, defaults = []) {
  const t = eventTimes(f, tz());
  try {
    await call('POST', `${CAL}/calendars/${encodeURIComponent(calId)}/events`, { id: eventId, summary: (f.done ? DONE_MARK : '') + f.title,
      description: joinDesc(f.owner, f.memo), start: clean(t.start), end: clean(t.end), ...(f.repeat && { recurrence: [rrule(f.date, f.time, f.repeat)] }), ...(f.remind && { reminders: withRemind(f.time, defaults) }), extendedProperties: { private: { todohub: '1', ...(f.cat && { todohubCat: f.cat }), ...(f.dept && { todohubDept: f.dept }) } } });
  } catch (e) { if (e.status !== 409) throw e; }
}
export async function patchEvent(calId, item, ch, defaults = []) {
  const b = {};
  if ('title' in ch || 'done' in ch) b.summary = ((ch.done ?? item.done) ? DONE_MARK : '') + (ch.title ?? item.title);
  if ('memo' in ch || ('owner' in ch && item.own)) b.description = item.own ? joinDesc(ch.owner ?? item.owner, ch.memo ?? item.memo) : ch.memo;
  if ('cat' in ch || 'dept' in ch) b.extendedProperties = { private: { ...item.ev.extendedProperties?.private, ...('cat' in ch && { todohubCat: ch.cat }), ...('dept' in ch && { todohubDept: ch.dept }) } };
  if ('date' in ch || 'time' in ch || 'end' in ch) Object.assign(b, eventTimes({ date: ch.date ?? item.date, time: ch.time ?? item.time, end: 'end' in ch ? ch.end : 'time' in ch ? item.end : '' }, tz(), item.ev));
  const time = ch.time ?? item.time, had = hasRemind(item), want = ch.remind ?? had;
  if (want !== had || (had && time !== item.time)) {
    const r = item.ev.reminders, rest = r?.useDefault === false ? (r.overrides || []).filter(x => !ours(x, item.time)) : defaults;
    b.reminders = want ? withRemind(time, rest) : r?.useDefault === false && rest.length ? { useDefault: false, overrides: rest } : { useDefault: true, overrides: [] };
  }
  if (!Object.keys(b).length) return;
  const url = `${CAL}/calendars/${encodeURIComponent(calId)}/events/${encodeURIComponent(item.eventId)}`, old = 'done' in ch ? null : await call('GET', url).catch(e => { if (e instanceof AuthError) throw e; return null; });
  const mine = await call('PATCH', url, b); if ('done' in ch) return;
  // 되돌리기: 내가 바꾼 칸이 아직 내가 쓴 그대로일 때만, 고치기 직전의 원래 값으로 되돌린다
  return async () => {
    if (!old || !mine) throw new Error('고치기 전 내용을 알 수 없어 되돌리지 않았습니다. 캘린더에서 직접 확인해 주세요.');
    const now = await call('GET', url).catch(e => { if (e.status === 404 || e.status === 410) return null; throw e; });
    if (!now || now.status === 'cancelled' || Object.keys(b).some(k => k !== 'reminders' && eventPart(now, k) !== eventPart(mine, k))) throw new Error('그 사이 일정이 바뀌어 되돌리지 않았습니다. 캘린더에서 직접 확인해 주세요.');
    const whole = t => t?.dateTime ? { dateTime: t.dateTime, timeZone: t.timeZone || tz(), date: null } : { date: t?.date, dateTime: null, timeZone: null }, was = old.extendedProperties?.private || {};
    await call('PATCH', url, Object.fromEntries(Object.keys(b).map(k => [k, k === 'start' || k === 'end' ? whole(old[k]) : k === 'reminders' ? { useDefault: old.reminders?.useDefault ?? true, overrides: old.reminders?.overrides || [] } : k === 'extendedProperties' ? { private: { ...now.extendedProperties?.private, todohubCat: was.todohubCat || '', todohubDept: was.todohubDept || '' } } : old[k] || ''])));
  };
}
// 일정의 한 칸을 견줄 수 있는 글자로 바꾼다
const eventPart = (e, k) => k === 'start' || k === 'end' ? (e[k]?.dateTime ? String(+new Date(e[k].dateTime)) : e[k]?.date || '') : k === 'extendedProperties' ? JSON.stringify(['todohubCat', 'todohubDept'].map(x => e.extendedProperties?.private?.[x] || '')) : e[k] || '';

// 알림 시험: 5분 뒤 일정을 만들고 3분 전에 울리게 해, 2분쯤 뒤 폰이 울리는지 본다
export async function testRemind(calId) {
  const at = new Date(Date.now() + 3e5), end = new Date(+at + 6e5), id = crypto.randomUUID().replace(/-/g, '');
  await call('POST', `${CAL}/calendars/${encodeURIComponent(calId)}/events`, { id, summary: '알림 시험 (지워도 됩니다)', start: { dateTime: at.toISOString() }, end: { dateTime: end.toISOString() }, transparency: 'transparent', reminders: { useDefault: false, overrides: remindBy().map(method => ({ method, minutes: 3 })) } });
  return id;
}
export const endTest = (calId, id) => deleteEvent(calId, { eventId: id });
export async function deleteEvent(calId, item) {
  try { await call('DELETE', `${CAL}/calendars/${encodeURIComponent(calId)}/events/${encodeURIComponent(item.eventId)}`); } catch (e) { if (e.status !== 404 && e.status !== 410) throw e; }
}
// 지운 일정 되살리기. 지운 일정은 한동안 ‘취소’ 상태로 남아 있어 상태만 되돌린다. 안 되면 같은 내용으로 새로 만든다
export async function restoreEvent(calId, item) {
  const url = `${CAL}/calendars/${encodeURIComponent(calId)}/events`;
  try { await call('PATCH', `${url}/${encodeURIComponent(item.eventId)}`, { status: 'confirmed' }); }
  catch (e) { if (e instanceof AuthError || item.ev.recurringEventId || !e.status) throw e; const { summary, description, location, start, end, reminders, extendedProperties, colorId } = item.ev; await call('POST', url, { summary, description, location, start, end, reminders, extendedProperties, colorId }); }
}
// 반복 일정에서 이날부터 뒤를 모두 지운다. 되살리는 함수를 돌려준다
export async function cutSeries(calId, item) {
  const url = `${CAL}/calendars/${encodeURIComponent(calId)}/events/${encodeURIComponent(item.ev.recurringEventId)}`, m = await call('GET', url), at = item.ev.originalStartTime || item.ev.start;
  const first = m.start.dateTime ? +new Date(m.start.dateTime) >= +new Date(at.dateTime) : m.start.date >= at.date;
  if (first) { await call('DELETE', url); return () => call('PATCH', url, { status: 'confirmed' }); }
  await call('PATCH', url, { recurrence: cutRule(m.recurrence, item.ev) }); return () => call('PATCH', url, { recurrence: m.recurrence });
}

// 완료 체크 기록: 내 캘린더의 2000년 1월 1일 일정 하나에 앱 전용 값으로 둔다. 번호가 정해져 있어 어느 기기에서나 찾는다
const NOTES = CAL + '/calendars/primary/events';
const noteBox = (id, flag, summary, description) => ({
  async read() {
    try { const e = await call('GET', `${NOTES}/${id}`), props = e.extendedProperties?.private; return { exists: true, found: e.status !== 'cancelled' && !!props?.[flag], props }; }
    catch (e) { if (e.status === 404 || e.status === 410) return { exists: false, found: false }; throw e; }
  },
  write(props, exists) {
    const b = { summary, description, start: { date: '2000-01-01' }, end: { date: '2000-01-02' }, status: 'confirmed', transparency: 'transparent', visibility: 'private', reminders: { useDefault: false }, extendedProperties: { private: props } };
    return exists ? call('PUT', `${NOTES}/${id}`, b) : call('POST', NOTES, { id, ...b });
  },
});
export const { read: readMarks, write: writeMarks } = noteBox('todohubmarks', 'todohubMarks', '할일모아 완료 체크 기록 (지우지 마세요)', '할일모아 앱이 PC와 폰의 완료 체크를 맞추는 데 씁니다.');
export const { read: readSites, write: writeSites } = noteBox('todohubsite', 'todohubSite', '할일모아 사이트 일정 기록 (지우지 마세요)', '할일모아 앱이 사이트의 업무 일정을 PC와 폰에서 똑같이 보여 주는 데 씁니다.');

/* ---------- 시트 ---------- */
export async function sheetInfo(ssId) {
  const d = await call('GET', `${SHEETS}/${ssId}` + qs({ fields: 'properties.title,sheets(properties(sheetId,title,sheetType,hidden,gridProperties(rowCount,columnCount)),merges)' }));
  return { title: d.properties.title, tabs: d.sheets.filter(s => (s.properties.sheetType || 'GRID') === 'GRID').map(s => ({ gid: s.properties.sheetId, name: s.properties.title, hidden: !!s.properties.hidden, rowCount: s.properties.gridProperties.rowCount,
    merges: (s.merges || []).map(m => ({ startRowIndex: 0, startColumnIndex: 0, ...m })) })) };
}
// 예시 틀로 새 시트를 만든다. rows[0]은 제목 줄, 숫자는 날짜나 시간
export async function createSheet(title, tab, rows, widths, formats) {
  const cell = (v, r, c) => ({ userEnteredValue: typeof v === 'number' ? { numberValue: v } : { stringValue: v }, userEnteredFormat: { verticalAlignment: 'MIDDLE', wrapStrategy: 'WRAP', ...(r ? formats[c] && { numberFormat: formats[c] } : { textFormat: { bold: true }, backgroundColor: { red: .93, green: .93, blue: .91 } }) } });
  const body = rows.map((xs, r) => ({ values: xs.map((v, c) => cell(v, r, c)) })); while (body.length < 200) body.push({ values: rows[0].map((_, c) => formats[c] ? { userEnteredFormat: { numberFormat: formats[c] } } : {}) });
  const d = await call('POST', SHEETS, { properties: { title, locale: 'ko_KR', timeZone: 'Asia/Seoul' }, sheets: [{ properties: { title: tab, gridProperties: { rowCount: 200, columnCount: rows[0].length, frozenRowCount: 1 } }, data: [{ startRow: 0, startColumn: 0, rowData: body, columnMetadata: widths.map(pixelSize => ({ pixelSize })) }] }] });
  return { ssId: d.spreadsheetId, gid: d.sheets[0].properties.sheetId };
}
export async function readTabs(ssId, names) {
  const q = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER' });
  names.forEach(n => q.append('ranges', range(n)));
  const d = await call('GET', `${SHEETS}/${ssId}/values:batchGet?${q}`);
  return d.valueRanges.map(v => v.values || []);
}
async function fresh(cfg) {
  const tab = (await sheetInfo(cfg.ssId)).tabs.find(t => t.gid === cfg.gid);
  if (!tab) throw new Error('시트의 탭이 삭제되었습니다. 설정에서 다시 연결해 주세요.');
  const [rows] = await readTabs(cfg.ssId, [tab.name]);
  const now = (rows[cfg.headerRow - 1] || []).map(String);
  if (cfg.header && FIELDS.some(f => cfg.cols[f] != null && (now[cfg.cols[f]] ?? '') !== (cfg.header[cfg.cols[f]] ?? '')))
    throw new Error('시트의 열 구성이 바뀌었습니다. 설정에서 열을 다시 연결해 주세요.');
  return { tab, rows };
}
export const headerChanged = (rows, cfg) => !!cfg.header && FIELDS.some(f => cfg.cols[f] != null && String(rows[cfg.headerRow - 1]?.[cfg.cols[f]] ?? '') !== (cfg.header[cfg.cols[f]] ?? ''));
const write = (cfg, tab, list) => call('POST', `${SHEETS}/${cfg.ssId}/values:batchUpdate`, { valueInputOption: 'USER_ENTERED',
  data: list.flatMap(([row, cells]) => cells.map(([f, v]) => ({ range: range(tab.name, colLetter(cfg.cols[f]) + row), values: [[v]] }))) });

export async function appendRow(cfg, f, retry) {
  const { tab, rows } = await fresh(cfg);
  // 반복 업무는 한 번마다 한 행씩, 한 번에 적는다
  let dates = f.repeat && cfg.cols.date != null ? repeatDates(f.date, f.repeat) : [f.date];
  if (retry) dates = dates.filter(d => !rows.slice(cfg.headerRow).some(r => String(r[cfg.cols.title] ?? '').trim() === f.title && (cfg.cols.date == null || parseDate(r[cfg.cols.date], cfg.startYM) === d)));
  const n = dates.length, whole = !retry, unsure = async () => { throw new Error('앱이 쓴 행을 확실히 알 수 없어 되돌리지 않았습니다. 시트에서 직접 지워 주세요.'); }; if (!n) return unsure;
  const { row, insert } = appendSpot(rows, cfg, n);
  const dim = insert ? { insertDimension: { range: { sheetId: cfg.gid, dimension: 'ROWS', startIndex: row - 1, endIndex: row - 1 + n }, inheritFromBefore: row - 1 > cfg.headerRow } }
    : row + n - 1 > tab.rowCount ? { appendDimension: { sheetId: cfg.gid, dimension: 'ROWS', length: row + n - 1 - tab.rowCount + 20 } } : null;
  if (dim) await call('POST', `${SHEETS}/${cfg.ssId}:batchUpdate`, { requests: [dim] });
  const cells = date => FIELDS.filter(k => cfg.cols[k] != null).map(k => [k, cellValue(k, k === 'status' ? f.done : k === 'date' ? date : f[k], cfg, rows)]).filter(([, v]) => v !== '');
  const put = dates.map((d, i) => [row + i, cells(d)]); await write(cfg, tab, put);
  // 되돌리기: 방금 쓴 그대로인 행만 되돌린다. 끼워 넣은 행은 지우고, 빈 행에 쓴 것은 원래 값으로 되돌린다
  // 쓰는 사이 동료가 행을 끼워 넣었으면 남의 행일 수 있으므로, 이름이 같은지 보고 아니면 되돌리지 않는다
  let mine; try { const [now] = await readTabs(cfg.ssId, [tab.name]); if (!whole || put.some(([r]) => String(now[r - 1]?.[cfg.cols.title] ?? '').trim() !== f.title)) return unsure; mine = put.map(([r]) => ({ row: r, raw: snapshot(now[r - 1], cfg.cols) })); } catch { return unsure; }
  return async () => {
    if (insert) { await deleteRows(cfg, mine); return; }
    const f = await fresh(cfg), at = mine.map(i => locateRow(f.rows, i, cfg.cols, cfg.headerRow));
    if (at.includes(0) || new Set(at).size < at.length) throw new Error('그 사이 시트 내용이 바뀌어 되돌리지 않았습니다. 시트에서 직접 확인해 주세요.');
    await write(cfg, f.tab, put.map(([r, cs], i) => [at[i], cs.map(([k]) => [k, rows[r - 1]?.[cfg.cols[k]] ?? ''])]));
  };
}
// 행을 지우고, 내용과 서식을 그대로 되살리는 함수를 돌려준다
const KEEP = 'userEnteredValue,userEnteredFormat,note,dataValidation';
export async function deleteRows(cfg, items) {
  const { tab, rows } = await fresh(cfg), at = [...new Set(items.map(i => locateRow(rows, i, cfg.cols, cfg.headerRow)))].sort((a, b) => a - b);
  if (at.includes(0) || at.length !== items.length) throw new Error('그 사이 시트 내용이 바뀌어 지우지 않았습니다. 새로고침 후 다시 해 주세요.');
  if (tab.merges.some(m => m.endRowIndex - m.startRowIndex > 1 && at.some(row => m.startRowIndex < row && row <= m.endRowIndex))) throw new Error('여러 행이 병합된 칸이 있어 시트에서 직접 지워야 합니다.');
  const q = new URLSearchParams({ includeGridData: true, fields: `sheets(data(startRow,rowData(values(${KEEP}))))` }); at.forEach(r => q.append('ranges', range(tab.name, `${r}:${r}`)));
  const data = (await call('GET', `${SHEETS}/${cfg.ssId}?${q}`)).sheets?.[0]?.data || [], kept = at.map(r => data.find(d => (d.startRow || 0) === r - 1)?.rowData?.[0]?.values);
  if (kept.some(v => !v)) throw new Error('되살릴 내용을 읽지 못해 지우지 않았습니다. 잠시 뒤 다시 해 주세요.');
  const span = r => ({ sheetId: cfg.gid, dimension: 'ROWS', startIndex: r - 1, endIndex: r }), run = requests => call('POST', `${SHEETS}/${cfg.ssId}:batchUpdate`, { requests });
  await run([...at].reverse().map(r => ({ deleteDimension: { range: span(r) } })));
  return () => run(at.flatMap((r, i) => [{ insertDimension: { range: span(r), inheritFromBefore: r - 1 > cfg.headerRow } }, { updateCells: { start: { sheetId: cfg.gid, rowIndex: r - 1, columnIndex: 0 }, rows: [{ values: kept[i] }], fields: KEEP } }]));
}
export async function patchRow(cfg, item, ch) {
  const { tab, rows } = await fresh(cfg);
  const row = locateRow(rows, item, cfg.cols, cfg.headerRow);
  if (!row) throw new Error('그 사이 시트 내용이 바뀌어 저장하지 않았습니다. 새로고침 후 다시 해 주세요.');
  if ('date' in ch && item.dateMerged) throw new Error('날짜 칸이 병합되어 있어 날짜는 시트에서 직접 바꿔야 합니다.');
  const v = { ...ch }; if ('done' in ch) v.status = ch.done;
  const cells = FIELDS.filter(k => k in v && cfg.cols[k] != null).map(k => [k, cellValue(k, v[k], cfg, rows, row)]);
  if (!cells.length) return;
  if ('done' in ch) { await write(cfg, tab, [[row, cells]]); return; }
  // 고치기 직전에 그 행을 한 번 더 읽어, 그 사이 행이 밀렸으면 쓰지 않는다. 수식인 칸은 수식째 기억해 둔다
  const raw = await rawRow(cfg, tab, row), had = k => rows[row - 1]?.[cfg.cols[k]] ?? '', formula = k => { const x = raw[cfg.cols[k]]; return typeof x === 'string' && x[0] === '=' && x !== had(k); };
  if (['title', 'owner', 'memo', 'cat', 'dept'].some(k => cfg.cols[k] != null && !formula(k) && String(raw[cfg.cols[k]] ?? '') !== String(had(k)))) throw new Error('그 사이 시트 내용이 바뀌어 저장하지 않았습니다. 새로고침 후 다시 해 주세요.');
  await write(cfg, tab, [[row, cells]]);
  const unsure = async () => { throw new Error('앱이 고친 행을 확실히 알 수 없어 되돌리지 않았습니다. 시트에서 직접 확인해 주세요.'); };
  // 쓰는 사이 동료가 행을 끼워 넣었을 수 있으므로, 손대지 않은 칸이 그대로인지 보고 내 행임을 확인한다
  let mine; try { const [now] = await readTabs(cfg.ssId, [tab.name]), same = f => String(now[row - 1]?.[cfg.cols[f]] ?? '') === String(had(f)); if (FIELDS.some(f => cfg.cols[f] != null && !(f in v) && !same(f)) || ('title' in v && String(now[row - 1]?.[cfg.cols.title] ?? '').trim() !== v.title)) return Object.assign(unsure, { moved: true }); mine = { row, raw: snapshot(now[row - 1], cfg.cols) }; } catch { return unsure; }
  return async () => {
    const f = await fresh(cfg), at = locateRow(f.rows, mine, cfg.cols, cfg.headerRow);
    if (!at) throw new Error('그 사이 시트 내용이 바뀌어 되돌리지 않았습니다. 시트에서 직접 확인해 주세요.');
    await write(cfg, f.tab, [[at, cells.map(([k]) => [k, formula(k) ? raw[cfg.cols[k]] : asText(had(k))])]]);
  };
}
// 한 행을 수식은 수식대로 읽는다
async function rawRow(cfg, tab, row) { const d = await call('GET', `${SHEETS}/${cfg.ssId}/values:batchGet?${new URLSearchParams({ valueRenderOption: 'FORMULA', dateTimeRenderOption: 'SERIAL_NUMBER', ranges: range(tab.name, `${row}:${row}`) })}`); return d.valueRanges[0].values?.[0] || []; }
// 글자는 날짜나 숫자, 수식으로 다시 해석되지 않도록 글자로 고정해 되쓴다
const asText = v => typeof v === 'string' && v !== '' ? "'" + v : v;
