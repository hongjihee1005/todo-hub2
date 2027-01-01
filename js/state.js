// 앱 상태, 불러오기, 저장. 화면 코드는 여기 함수를 부르고 onChange로 다시 그린다
import * as C from './core.js';
import { planLayout, planItems, planTabs } from './plan.js';
import { readBook, bookItems } from './auto.js';
import * as M from './marks.js';
import { readSite, siteSources, siteItems, slim, joinSites, fresh, packSites, openSites } from './site.js';
import * as G from './google.js';
import { store } from './store.js';
import { repeatError } from './repeat.js';
import { diffItems } from './news.js';

export const today = () => C.toISO(new Date());
// 담당자 색. 흰 글자가 잘 읽히는 색만 쓰고, 빨강은 밀린 일에만 쓰려고 뺐다
export const PALETTE = ['#1d5fc4', '#0f7a55', '#b85c00', '#7a3fb8', '#c02a78', '#0b7f99', '#6b6b00', '#8a4b32', '#3f7f1f', '#4b46c8', '#96318f', '#4a6076'];
export const S = {
  demo: false, demoName: '홍지희', sheets: store.get('sheets', []), cals: [], calPick: store.get('calPick'), saveTo: store.get('saveTo'),
  items: [], groups: [], errors: [], loading: false, at: null, needLogin: false,
  from: C.addDays(today(), -31), to: C.addDays(today(), 93),
  view: 'week', by: store.get('by', 'owner'), month: today().slice(0, 7), calDay: today(),
  q: '', done: false, who: store.get('who', store.get('mineOnly') ? store.get('myName', '') : ''), colors: store.get('colors', {}), far: false, full: false, fold: store.get('fold', true), marks: {}, pend: {}, site: [], siteFar: store.get('siteFar', {}), depts: store.get('depts', { add: [], off: [] }), news: store.get('news', []), trash: store.get('trash', []), span: null,
};
const quiet = new Set(); // 방금 이 앱에서 바꾼 곳. 내가 바꾼 것은 ‘바뀐 일’로 알리지 않는다
S.marks = store.get('marks', {}); S.pend = store.get('pend', {});
{ const old = M.upgrade(S.marks, S.sheets); if (Object.keys(old).length) { S.marks = old; S.pend = { ...old, ...S.pend }; store.set('marks', S.marks); store.set('pend', S.pend); } }
const keyOf = i => M.markKey(i, S.sheets.find(s => s.id === i.src)?.ssId), marked = i => keyOf(i) in S.marks;
const keepMarks = (marks, pend) => { S.marks = marks; S.pend = pend; persist('marks', marks); persist('pend', pend); };
let listener = () => {};
export const onChange = f => { listener = f; };
export const changed = () => listener();
export const persist = (k, v) => { if (!S.demo) store.set(k, v); };

export const myName = () => S.demo ? S.demoName : store.get('myName', '');
export const setMyName = n => { if (S.demo) S.demoName = n; else store.set('myName', n); };
const sorted = xs => [...new Set(xs)].sort((a, b) => a.localeCompare(b, 'ko'));
export const people = () => { const me = myName(), s = sorted([...S.groups.flatMap(owners), me].filter(Boolean)); return me ? [me, ...s.filter(n => n !== me)] : s; };
// 분류: 직접 적은 분류(cats). 안 적은 일은 시트나 캘린더 이름으로 나눈다(catOf)
export const cats = () => sorted(S.groups.map(g => g.cat).filter(Boolean));
export const catOf = g => g.cat || sourceOf((g.items.find(i => i.kind === 'sheet') || g.items[0]).src).name;
export const allCats = () => sorted([...cats(), ...S.groups.map(catOf)]);
// 부서: 할 일에 적힌 이름과 직접 추가한 이름(add)을 합치고, 목록에서 지운 이름(off)은 뺀다
export const deptsOf = g => (g.dept || '').split(/\s*[,/·]\s*/).filter(Boolean);
export const allDepts = () => sorted(S.groups.flatMap(deptsOf));
export const depts = () => sorted([...S.depts.add, ...allDepts()]).filter(n => !S.depts.off.includes(n));
const keepDepts = (add, off) => { S.depts = { add, off }; persist('depts', S.depts); };
const without = (xs, n) => xs.filter(x => x !== n);
export const addDept = n => keepDepts([...without(S.depts.add, n), n], without(S.depts.off, n));
export const dropDept = n => keepDepts(without(S.depts.add, n), [...without(S.depts.off, n), n]);
export function renameDept(was, now) { const c = S.colors['d:' + was]; dropDept(was); addDept(now); if (c && !S.colors['d:' + now]) setColor(now, c, 'dept'); }
// 그 부서가 적힌 할 일. 내 캘린더와 ‘내 문서’의 일만 이름을 함께 바꿀 수 있다
const holdsDept = i => i.kind === 'cal' || S.sheets.find(s => s.id === i.src)?.cols.dept != null, hasDept = (i, n) => deptsOf(i).includes(n);
export const deptTasks = (n, all) => S.groups.filter(g => g.items.some(i => hasDept(i, n) && (all || (canDelete(i) && holdsDept(i)))));
export async function renameDeptTasks(was, now) {
  const errs = [];
  for (const g of deptTasks(was)) for (const i of g.items.filter(i => hasDept(i, was) && canDelete(i) && holdsDept(i))) { const job = newJob(); await runJob(job, { d: {}, ch: { dept: [...new Set(deptsOf(i).map(x => x === was ? now : x))].join(', ') }, edits: [i] }); errs.push(...Object.values(job.errs).map(m => `‘${g.title}’ ${sourceOf(i.src).name}: ${m}`)); }
  await load(); return errs;
}
export const names = () => S.by === 'cat' ? allCats() : S.by === 'dept' ? allDepts() : people();
export const keysOf = g => S.by === 'cat' ? [catOf(g)] : S.by === 'dept' ? deptsOf(g) : owners(g);
const MARK = { cat: 'c:', dept: 'd:' }, groupOf = k => /^[cd]:/.exec(k)?.[0] || '';
// 처음 보는 이름에는 남는 색을 주고 기억해 두어 나중에 바뀌지 않게 한다. 사람과 분류는 따로 센다
export function colorOf(name, by = S.by) {
  const mark = MARK[by] || '', key = mark + name;
  if (!S.colors[key]) {
    const used = Object.keys(S.colors).filter(k => groupOf(k) === mark).map(k => S.colors[k]), count = c => used.filter(x => x === c).length;
    setColor(name, PALETTE.reduce((a, b) => count(b) < count(a) ? b : a), by);
  }
  return S.colors[key];
}
export function setColor(name, c, by) { S.colors = { ...S.colors, [(MARK[by] || '') + name]: c }; persist('colors', S.colors); }
export const colorFor = g => { const k = keysOf(g)[0]; return k ? colorOf(k) : '#77776c'; };
export const writable = c => ['owner', 'writer'].includes(c.accessRole);
export const viewCals = () => S.cals.filter(c => S.calPick ? S.calPick.view.includes(c.id) : c.selected || c.primary);
// 새 할 일을 저장할 곳은 하나다. 정한 곳이 없어졌으면 내 캘린더로 돌아간다. 캘린더 목록을 아직 못 읽었으면 다른 곳에 잘못 넣지 않게 비워 둔다
const places = () => [...S.cals.filter(c => writable(c) && (c.primary || viewCals().includes(c))).map(c => 'cal:' + c.id), ...S.sheets.filter(s => !s.plan).map(s => s.id)];
function saveId() {
  const ids = places(), me = S.cals.find(c => c.primary && writable(c)); if (ids.includes(S.saveTo)) return S.saveTo;
  return me ? 'cal:' + me.id : '';
}
export const setSaveTo = id => { S.saveTo = id; persist('saveTo', id); changed(); };
// 여러 곳을 켜 둘 수 있던 예전 설정을 하나로 옮긴다: 내 캘린더, 다른 캘린더, 시트 차례
function settleSave() {
  if (S.demo || S.saveTo || !S.cals.length) return;
  const on = c => S.calPick ? S.calPick.on?.includes(c.id) : c.primary, ids = places(), cals = S.cals.filter(c => on(c) && ids.includes('cal:' + c.id)).sort((a, b) => !!b.primary - !!a.primary);
  S.saveTo = cals.length ? 'cal:' + cals[0].id : S.sheets.find(s => s.on && !s.plan)?.id || saveId(); persist('saveTo', S.saveTo);
}
// 기본 캘린더는 이름이 메일 주소로 되어 있는 일이 많다. 길고 남에게 보일 수도 있어 ‘내 캘린더’로 적는다
const named = cs => (cs || []).map(c => c.primary && /@/.test(c.name || '') ? { ...c, name: '내 캘린더' } : c);
export function sourceOf(id) {
  const s = S.sheets.findIndex(x => x.id === id); if (s >= 0) return { kind: 'sheet', name: S.sheets[s].name };
  const w = S.site.find(x => x.id === id); if (w || id.startsWith('site:')) return { kind: 'sheet', name: w?.name || '사이트 일정' };
  const c = S.cals.findIndex(x => 'cal:' + x.id === id); return { kind: 'cal', name: S.cals[c]?.name || '캘린더' };
}
export const targets = () => { const to = saveId(); return [
  ...S.cals.filter(c => writable(c) && (c.primary || viewCals().includes(c))).map(c => ({ id: 'cal:' + c.id, name: c.name, kind: 'cal', cal: c, on: to === 'cal:' + c.id })),
  ...S.sheets.filter(s => !s.plan).map(s => ({ id: s.id, name: s.name, kind: 'sheet', cfg: s, on: to === s.id }))]; };
export const saveTarget = () => targets().find(t => t.on);
// 예시 틀로 내 드라이브에 시트를 만들고, 연결해서 저장할 곳으로 정한다
export const TEMPLATE = { title: 'T할일모아 할 일', tab: '할 일', head: ['날짜', '시간', '할 일', '담당', '분류', '부서', '메모', '완료'], sample: d => [d, '15:00', '예시: 학년 협의회 자료 준비', '', '회의', '연구부', '예시 줄입니다. 지워도 됩니다.', ''] };
export async function makeTemplate() {
  const serial = iso => Math.round((Date.parse(iso) - Date.UTC(1899, 11, 30)) / 864e5), row = TEMPLATE.sample(C.addDays(today(), 1)); row[0] = serial(row[0]); row[1] = 15 / 24; row[3] = myName();
  const made = await G.createSheet(TEMPLATE.title, TEMPLATE.tab, [TEMPLATE.head, row], [110, 80, 300, 90, 90, 90, 260, 70], { 0: { type: 'DATE', pattern: 'yyyy-mm-dd' }, 1: { type: 'TIME', pattern: 'hh:mm' } });
  const cfg = { ...made, id: 's' + crypto.randomUUID().slice(0, 8), name: TEMPLATE.title, headerRow: 1, header: TEMPLATE.head, startYM: C.defaultStartYM(today()), cols: { date: 0, time: 1, title: 2, owner: 3, cat: 4, dept: 5, memo: 6, status: 7 }, doneVal: '완료', openVal: '', on: false, deptSeen: true, mine: true };
  S.sheets = [...S.sheets, cfg]; persist('sheets', S.sheets); setSaveTo(cfg.id); await load(); return cfg;
}

/* ---------- 불러오기 ---------- */
let loadNo = 0;
export async function load() {
  const no = ++loadNo, errors = [], mute = [...quiet], range = [S.from, S.to]; S.loading = true; changed();
  const fail = (name, e) => { if (e instanceof G.AuthError) S.needLogin = true; else errors.push((name ? name + ': ' : '') + e.message); return []; };
  try {
    S.cals = named(await G.listCalendars()); settleSave();
    const me = S.cals.find(c => c.primary); if (me && !S.demo) store.set('email', me.id);
    const jobs = viewCals().map(c => G.listEvents(c.id, S.from, S.to).then(es => es.map(e => C.eventToItem(e, c))).catch(e => fail(c.name, e)));
    jobs.push(syncMarks().then(() => []).catch(e => fail('완료 체크 맞추기', e)));
    jobs.push(syncSites().then(() => []).catch(e => fail('사이트 일정 맞추기', e)));
    const books = new Map(); for (const s of S.sheets) books.set(s.ssId, [...(books.get(s.ssId) || []), s]);
    for (const [ssId, cfgs] of books) jobs.push(loadBook(ssId, cfgs, fail));
    const items = (await Promise.all(jobs)).flat();
    if (no !== loadNo) return;
    addNews(items, mute, range); mute.forEach(s => quiet.delete(s));
    S.items = items.concat(fromSite()); S.at = Date.now(); S.span = range;
    if (!S.demo) store.set('cache', { items, cals: S.cals, at: S.at, span: range });
  } catch (e) { if (no !== loadNo) return; fail('', e); }
  S.errors = errors; S.loading = false; S.groups = C.groupItems(S.items, marked); changed();
}
// 함께 쓰는 시트와 캘린더에서 지난번과 달라진 일을 모아 둔다. 내 캘린더와 ‘내 문서’는 내가 바꾼 것이라 뺀다
function addNews(items, mute, range) {
  if (!S.span) return;
  const mine = new Set([...S.sheets.filter(s => s.mine).map(s => s.id), ...S.cals.filter(c => c.primary).map(c => 'cal:' + c.id), ...mute]), of = (xs, s) => xs.filter(i => i.src === s), srcs = [...new Set(items.map(i => i.src))].filter(s => !mine.has(s));
  const from = range[0] > S.span[0] ? range[0] : S.span[0], to = range[1] < S.span[1] ? range[1] : S.span[1];
  const add = srcs.flatMap(src => { const old = of(S.items, src); return old.length ? diffItems(old, of(items, src), { from, to, today: today() }).map(x => ({ ...x, src })) : []; });
  if (add.length) { S.news = [...add, ...S.news].slice(0, 50); persist('news', S.news); }
}
export const clearNews = () => { S.news = []; persist('news', []); changed(); };
// 파일의 보이는 탭을 모두 읽어 모양을 알아낸다. 새로 생긴 탭도 다음에 읽을 때 저절로 들어온다
export async function readAuto(ssId, info, id) {
  const tabs = info.tabs.filter(t => !t.hidden).slice(0, 40); return readBook({ title: info.title, tabs }, await G.readTabs(ssId, tabs.map(t => t.name)), { id, today: today() });
}
async function loadBook(ssId, cfgs, fail) {
  const every = cfgs;
  try {
    const info = await G.sheetInfo(ssId), live = [], autos = cfgs.filter(c => c.auto); cfgs = cfgs.filter(c => !c.auto);
    const read = autos.length ? await readAuto(ssId, info, autos[0].id) : null, auto = autos.slice(0, 1).flatMap(c => bookItems(read, c.auto, today()));
    for (const c of cfgs) { const t = info.tabs.find(t => t.gid === c.gid); if (t) live.push([c, t]); else fail(c.name, new Error('탭이 삭제되었습니다. 연결 화면에서 다시 연결해 주세요.')); }
    if (!live.length) return auto;
    const data = await G.readTabs(ssId, live.map(([, t]) => t.name)), plans = [];
    // 일반 표로 연결했어도 월별 계획표 모양이면 그렇게 읽는다
    const rest = live.map(([c, t], i) => [c, t, data[i]]).filter(([c, t, rows]) => {
      if (!c.plan && c.plan !== false && planLayout(rows, t.name)) { Object.assign(c, { plan: {}, on: false }); persist('sheets', S.sheets); }
      if (c.plan) plans.push(c); return !c.plan;
    });
    // ‘부서’ 칸이 생기기 전에 연결한 시트: 제목 줄에 부서 열이 있으면 한 번 이어 준다
    for (const [c, , rows] of rest) if (!c.deptSeen && !G.headerChanged(rows, c)) { const at = C.guessCols(rows[c.headerRow - 1]).dept; if (at != null && c.cols.dept == null && !Object.values(c.cols).includes(at)) { c.cols = { ...c.cols, dept: at }; c.header = rows[c.headerRow - 1].map(String); } c.deptSeen = true; persist('sheets', S.sheets); }
    const items = (await Promise.all(plans.map(async c => { const ts = planTabs(info.tabs, c.gid), all = await G.readTabs(ssId, ts.map(t => t.name)); return ts.flatMap((t, i) => planItems(all[i], t.merges, c, t)); }))).flat();
    return auto.concat(items, rest.flatMap(([c, t, rows]) => G.headerChanged(rows, c) ? fail(c.name, new Error('열 구성이 바뀌었습니다. 연결 화면에서 열을 다시 연결해 주세요.')) : C.rowsToItems(rows, t.merges, c)));
  } catch (e) { return every.flatMap(c => fail(c.name, e)); }
}
export function restoreCache() { const c = store.get('cache'); if (c && store.get('email')) { S.items = c.items; S.cals = named(c.cals); settleSave(); S.at = c.at; S.span = c.span || null; S.groups = C.groupItems(S.items, marked); } }
export function ensureRange(from, to) { if (from >= S.from && to <= S.to) return Promise.resolve(); if (from < S.from) S.from = from; if (to > S.to) S.to = to; return load(); }

/* ---------- 고르기 ---------- */
export const covers = (g, day) => !!g.date && (g.date === day || (!!g.until && g.date <= day && day <= g.until));
export function visible(find = S.q) {
  const q = find.trim().toLowerCase();
  return S.groups.filter(g => (S.done || q || !g.done) && (!S.who || keysOf(g).includes(S.who))
    && (!q || `${g.title} ${g.owner} ${g.cat} ${g.dept || ''} ${g.memo} ${g.items.map(i => sourceOf(i.src).name).join(' ')}`.toLowerCase().includes(q)));
}
export const owners = g => g.owner.split(/\s*[,/·]\s*/).filter(Boolean);
export const byTime = (a, b) => a.time.localeCompare(b.time) || a.title.localeCompare(b.title);

/* ---------- 저장 ---------- */
// 새 할 일을 캘린더에 넣을 때 전날 오후 6시 알림을 함께 넣을지
export const remindOn = () => store.get('remind', true);
// 저장 작업 하나. 실패하면 같은 job을 다시 돌려 실패한 곳만 저장한다
export const newJob = () => ({ eventId: crypto.randomUUID().replace(/-/g, ''), ok: new Set(), tries: 0, errs: {}, undo: [] });
export async function runJob(job, { d, ch = {}, edits = [], to = [] }, onStatus = () => {}) {
  job.errs = {};
  const run = async (id, f) => {
    if (job.ok.has(id)) return; onStatus(id, '저장 중');
    try { const u = await f(); if (u) job.undo.unshift([id, u]); quiet.add(id); job.ok.add(id); onStatus(id, '저장됨'); }
    catch (e) { if (e instanceof G.AuthError) S.needLogin = true; job.errs[id] = e.message; onStatus(id, '실패'); }
  };
  // 같은 파일의 두 탭에 동시에 쓰지 않도록 차례로 저장한다
  for (const i of edits) await run(i.src, () => patchItem(i, ch));
  for (const t of to) await run(t.id, async () => { if (t.kind === 'cal') { await G.createEvent(t.cal.id, { ...d, remind: d.remind ?? remindOn() }, job.eventId, t.cal.defaults); return () => G.deleteEvent(t.cal.id, { eventId: job.eventId }); } return G.appendRow(t.cfg, d, job.tries > 0); });
  job.tries++;
  return !Object.keys(job.errs).length;
}
// 되돌리는 함수들을 차례로 부르고, 하지 못한 까닭을 돌려준다
async function undoAll(list) { const bad = []; for (const [src, u] of list) try { await u(); quiet.add(src); } catch (e) { if (e instanceof G.AuthError) S.needLogin = true; bad.push(`${sourceOf(src).name}: ${e.message}`); } await load(); return bad; }
// 방금 추가한 것을 되돌린다
export const undoJobs = jobs => undoAll([...jobs].reverse().flatMap(j => j.undo.splice(0)));
export function validate(d, hasCal) {
  if (!d.title) return '할 일을 적어 주세요.';
  if (!d.date && hasCal) return '캘린더에 저장하려면 날짜가 필요합니다.';
  if (d.end && (!d.time || d.end <= d.time)) return '끝 시간은 시작 시간보다 늦어야 합니다.';
  return d.repeat ? repeatError(d.date, d.repeat) : '';
}
// 적었지만 그 시트에 열이 없어 저장되지 않을 내용을 미리 알린다
const LABEL = { date: '날짜', time: '시간', owner: '담당', cat: '분류', dept: '부서', memo: '메모' };
// 시트에는 시작 시간만 적는다. 끝 시간은 적을 열이 없다
const missing = (cfg, has) => { const ks = Object.keys(LABEL).filter(k => cfg.cols[k] == null && has(k)); return has('end') && !ks.includes('time') ? [...ks, 'end'] : ks; };
const lostLine = (n, all, tail) => { const ks = all.filter(k => k !== 'end'); return [ks.length && `‘${n}’ 시트에는 ${ks.map(k => LABEL[k]).join(', ')} 열이 없어 ${tail}`, all.includes('end') && `‘${n}’ 시트에는 시작 시간만 저장됩니다.`].filter(Boolean).join(' '); };
export const lostNote = (to, ds) => to.filter(t => t.kind === 'sheet').map(t => [t.name, missing(t.cfg, k => ds.some(d => d[k]))]).filter(([, ks]) => ks.length)
  .map(([n, ks]) => `${lostLine(n, ks, '그 내용은 저장되지 않습니다.')}${ks.includes('memo') ? ' 장소, 전화, 링크, 파일 주소는 메모 열에 함께 저장됩니다.' : ''}`).join(' ');
// 이미 있는 할 일을 고칠 때: 바꾼 칸(keys)을 그 항목에 적을 수 있는지, 적지 못하는 것이 있으면 무엇인지
export const stores = (i, k) => i.kind === 'cal' || (k !== 'end' && k !== 'remind' && S.sheets.find(s => s.id === i.src)?.cols[k] != null);
export const lostEdit = (items, keys, tail = '그 내용은 저장되지 않습니다.') => [...new Set(items.filter(i => i.kind === 'sheet').map(i => { const cfg = S.sheets.find(s => s.id === i.src), ks = cfg ? missing(cfg, k => keys.includes(k)) : []; return ks.length ? lostLine(sourceOf(i.src).name, ks, tail) : ''; }).filter(Boolean))].join(' ');
// 파일 주소는 메모에 적으므로, 메모를 적을 곳이 하나라도 있어야 올린다
export const keepsMemo = (to, edits = []) => to.some(t => t.kind === 'cal' || t.cfg.cols.memo != null) || edits.some(i => i.kind === 'cal' || S.sheets.find(s => s.id === i.src)?.cols.memo != null);
const patchItem = (i, ch) => i.kind === 'cal' ? G.patchEvent(i.src.slice(4), i, ch, S.cals.find(c => 'cal:' + c.id === i.src)?.defaults) : G.patchRow(S.sheets.find(s => s.id === i.src), i, ch);
// 날짜만 옮기기. 되돌릴 때 같은 항목을 찾도록 저장 위치로 찾는다
export const same = g => S.groups.find(x => x.items.some(i => g.items.some(j => i.src === j.src && (i.eventId ? i.eventId === j.eventId : i.row === j.row))));
export const canMove = g => !!g.date && !g.done && g.items.every(i => i.canEdit && !i.dateMerged);
export async function moveTo(g, date) { const job = newJob(); await runJob(job, { d: {}, ch: { date }, edits: g.items }); await load(); return Object.entries(job.errs).map(([id, m]) => `${sourceOf(id).name}: ${m}`); }
// 수정한 항목들을 고치기 전 값으로 되돌리는 함수를 만든다. 저장 위치로 다시 찾고, 그사이 같은 값이 된 칸은 건드리지 않는다
export function undoEdit(edits, ch) {
  const old = edits.map(i => ({ ...i })), keys = Object.keys(ch);
  return async () => {
    await load(); const errs = [];
    for (const i of old) {
      const x = S.items.find(j => j.src === i.src && (i.eventId ? i.eventId === j.eventId : i.row === j.row)); if (!x) { errs.push(`‘${i.title}’ 항목을 찾지 못했습니다.`); continue; }
      const back = Object.fromEntries(keys.filter(k => (i[k] || '') !== (x[k] || '')).map(k => [k, i[k] || ''])); if (!Object.keys(back).length) continue;
      const job = newJob(); await runJob(job, { d: {}, ch: back, edits: [x] }); errs.push(...Object.entries(job.errs).map(([id, m]) => `${sourceOf(id).name}: ${m}`));
    }
    await load(); return errs;
  };
}
// 여러 일의 날짜를 차례로 옮긴다. plan: [[할 일, 새 날짜]]
export async function moveMany(plan, step = () => {}) {
  const errs = [], done = []; let n = 0;
  const run = async (g, date) => { const job = newJob(); await runJob(job, { d: {}, ch: { date }, edits: g.items }); if (job.ok.size) done.push([g, g.date]); errs.push(...Object.entries(job.errs).map(([id, m]) => `‘${g.title}’ ${sourceOf(id).name}: ${m}`)); };
  for (const [g, date] of plan) { step(++n); await run(g, date); }
  await load(); const back = done.splice(0);
  return { errs: errs.splice(0), undo: back.length ? async () => { for (const [g, old] of back) for (const i of g.items) { const x = S.items.find(j => j.src === i.src && (i.eventId ? i.eventId === j.eventId : i.row === j.row)); if (!x) errs.push(`‘${g.title}’ 항목을 찾지 못했습니다.`); else if (x.date !== i.date && i.date) await run({ ...g, items: [x] }, i.date); } await load(); return errs; } : null };
}
// 내 것이 아닌 시트의 이름들. 원본을 바꾸기 전에 알리는 데 쓴다
export const others = items => [...new Set(items.filter(i => i.kind === 'sheet' && !S.sheets.find(s => s.id === i.src)?.mine).map(i => sourceOf(i.src).name))];
// 지우기는 내 것에서만: 내가 주인인 캘린더와 ‘내 문서’로 켠 시트
export const canDelete = i => i.kind === 'cal' ? i.canEdit && S.cals.find(c => 'cal:' + c.id === i.src)?.accessRole === 'owner' : i.canEdit && !i.plan && !i.site && !!S.sheets.find(s => s.id === i.src)?.mine;
// 이날부터 뒤의 반복: 캘린더는 반복 일정, 시트는 같은 시트에서 제목이 같은 행
const flat = t => t.replace(/\s+/g, '').toLowerCase();
export function seriesOf(g) {
  const mine = g.items.filter(canDelete), cals = mine.filter(i => i.ev?.recurringEventId), rows = mine.filter(i => i.kind === 'sheet' && g.date).flatMap(j => { const xs = S.items.filter(i => i.src === j.src && i.date >= g.date && flat(i.title) === flat(j.title)); return xs.length > 1 ? xs : []; });
  return cals.length || rows.length ? { cals, rows, rest: mine.filter(i => !cals.includes(i) && !rows.includes(i)) } : null;
}
// 지우고 { errs, undo }를 돌려준다. undo를 부르면 지운 것을 되살린다
export async function removeTask(items, series, g) {
  const errs = [], undos = [], run = async (src, f) => { try { const u = await f(); if (u) undos.unshift([src, u]); } catch (e) { if (e instanceof G.AuthError) S.needLogin = true; errs.push(`${sourceOf(src).name}: ${e.message}`); } };
  const books = new Map(), list = series ? [...series.rest, ...series.rows] : items;
  for (const i of series?.cals || []) await run(i.src, () => G.cutSeries(i.src.slice(4), i));
  for (const i of list) if (i.kind === 'cal') await run(i.src, async () => { await G.deleteEvent(i.src.slice(4), i); return () => G.restoreEvent(i.src.slice(4), i); }); else books.set(i.src, [...(books.get(i.src) || []), i]);
  for (const [src, xs] of books) await run(src, () => G.deleteRows(S.sheets.find(s => s.id === src), xs));
  undos.forEach(([src]) => quiet.add(src));
  // 나중에 다시 쓸 수 있게 이 기기에 내용을 남긴다
  const kept = undos.length && g && { title: g.title, date: g.date, time: g.time, end: g.end, owner: g.owner, cat: g.cat, dept: g.dept, memo: g.memo, where: undos.map(([s]) => sourceOf(s).name), at: Date.now() }, setTrash = xs => { S.trash = xs; persist('trash', xs); };
  if (kept) setTrash([kept, ...S.trash].slice(0, 20));
  await load();
  return { errs, undo: undos.length ? async () => { const bad = await undoAll(undos); if (!bad.length) setTrash(S.trash.filter(x => x !== kept)); return bad; } : null };
}
// ‘내 문서’로 켠 시트의 일인지. 주인은 앱이 알 수 없어 쓰는 사람이 설정에서 켠다
export const writesDone = i => i.kind === 'sheet' && i.canDone && !!S.sheets.find(s => s.id === i.src)?.mine;
export async function setDone(g, done) {
  const mine = g.items.filter(writesDone);
  if (!done && g.closed && g.items.some(i => i.canDone && !mine.includes(i))) return ['원본에 완료로 적혀 있는 일이라 시트나 캘린더에서 고쳐야 합니다.'];
  const errs = [], todo = mine.filter(i => i.done !== done);
  for (const i of todo) try { await patchItem(i, { done }); } catch (e) { if (e instanceof G.AuthError) S.needLogin = true; errs.push(`${sourceOf(i.src).name}: ${e.message}`); }
  if (errs.length) { await load(); return errs; }
  // 못 올렸으면 다음에 불러올 때 다시 올린다
  const ch = Object.fromEntries(g.items.filter(i => !done || !mine.includes(i)).map(i => [keyOf(i), done ? M.day() : 0]));
  keepMarks(M.merge(S.marks, ch), { ...S.pend, ...ch }); if (todo.length) await load(); else { regroup(); syncMarks().catch(() => {}); }
  return [];
}
function fromSite() { S.site = S.demo ? [] : joinSites(siteSources(readSite()), S.siteFar, S.sheets.map(s => s.ssId)); return siteItems(S.site); }
// 이 기기에서 읽은 사이트 일정을 올리고, 다른 기기에서 읽은 것을 받는다
let turn = Promise.resolve();
export const syncSites = () => (turn = turn.catch(() => {}).then(async () => {
  if (S.demo || !('CompressionStream' in window)) return;
  let me = store.get('dev'); if (!me) store.set('dev', me = crypto.randomUUID().slice(0, 8));
  const now = Date.now(), data = readSite(), mine = slim(siteSources(data), C.addDays(today(), -60), C.addDays(today(), 370)), sig = JSON.stringify(mine), box = await G.readSites(), devs = box.found ? fresh(await openSites(box.props), now) : {}, was = devs[me];
  if (mine.length ? !was || JSON.stringify(was.sources) !== sig || now - was.at > 7 * 864e5 : was && data?.work) {
    if (mine.length) devs[me] = { at: now, sources: mine }; else delete devs[me];
    let props = await packSites(devs); // 너무 크면 먼 날짜부터 줄인다
    for (const d of [180, 90, 45]) { if (props) break; devs[me] = { at: now, sources: slim(mine, C.addDays(today(), -14), C.addDays(today(), d)) }; props = await packSites(devs); }
    if (props) await G.writeSites(props, box.exists);
  }
  delete devs[me]; if (JSON.stringify(devs) !== JSON.stringify(S.siteFar)) { S.siteFar = devs; persist('siteFar', devs); refreshSite(); }
}));
export function refreshSite() { if (S.demo) return; const next = [...S.items.filter(i => !i.site), ...fromSite()]; if (JSON.stringify(next) !== JSON.stringify(S.items)) { S.items = next; regroup(); } }
const regroup = () => { S.groups = C.groupItems(S.items, marked); changed(); };
// 다른 기기에서 한 체크를 받고, 이 기기에서 한 체크를 올린다. 한 번에 하나씩 돌린다
let line = Promise.resolve();
export const syncMarks = () => (line = line.catch(() => {}).then(async () => {
  if (S.demo) return;
  const far = await G.readMarks(), sent = { ...S.pend }, base = far.found ? M.unpack(far.props) : S.marks, next = M.merge(base, sent);
  if (Object.keys(sent).length || (!far.found && Object.keys(next).length)) await G.writeMarks(M.pack(next), far.exists);
  const pend = Object.fromEntries(Object.entries(S.pend).filter(([k, v]) => sent[k] !== v)), now = M.merge(next, pend), diff = JSON.stringify(Object.keys(now).sort()) !== JSON.stringify(Object.keys(S.marks).sort());
  keepMarks(now, pend); if (diff) regroup();
}));
