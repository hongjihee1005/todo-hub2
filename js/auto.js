// 함께 쓰는 시트를 모양에 맞게 스스로 읽기. 탭마다 계획표, 달력, 주간표, 목록 중 무엇인지 알아내 날짜 있는 할 일만 꺼낸다. 읽기만 한다
import { parseDate, parseTime, addDays, weekday, dayDiff, guessCols, guessStatus, isDone, stateOf, defaultStartYM } from './core.js';
import { planLayout, planItems, planLine, monthIn } from './plan.js';
import { findTasks } from './notice.js';

const WD = '일월화수목금토', str = v => String(v ?? '').trim(), tight = v => str(v).replace(/\s/g, ''), wdOf = v => { const m = tight(v).match(/^\(?([일월화수목금토])(?:요일)?\)?$/); return m ? m[1] : ''; };
export const KIND = { plan: '월별 계획표', grid: '달력 모양', week: '주간 계획', across: '날짜가 가로로 적힌 표', list: '목록', text: '글' };

/* ---------- 날짜 칸 ---------- */
const D = String.raw`(?:(?:20)?(\d{2})\s*[.\-/년]\s*)?(\d{1,2})\s*([.\-/월])\s*(\d{1,2})(?!\d)\s*(?:일(?!요일)|\.)?`, W = String.raw`\s*(?:[(（]?\s*([일월화수목금토])(?:요일)?\s*[)）]?(?![가-힣]))?`;
const RANGE = new RegExp(`^[~(\\[]?\\s*${D}${W}\\s*(?:(?:[~∼〜–—-]|부터)\\s*(?:${D}|(\\d{1,2})\\s*일?(?![\\d:시.]))?${W})?`);
// 날짜만 적힌 칸을 읽는다. 다른 말이 섞이면 null → { y, m, d, wd, y2, m2, d2, time, end }
export function dateCell(v) {
  if (typeof v === 'number') { if (v < 36526 || v > 62000) return null; const iso = parseDate(v, ''), t = v % 1 ? parseTime(v % 1) : ''; return { y: +iso.slice(0, 4), m: +iso.slice(5, 7), d: +iso.slice(8), wd: '', time: t, end: '' }; }
  const s = str(v).replace(/\s+/g, ' '); if (!s || s.length > 45) return null;
  const m = s.match(RANGE); if (!m) return null; const [all, y, mo, sep, d, wd, y2, mo2, , d2, only] = m;
  if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31 || (sep === '-' && !y)) return null;
  const rest = s.slice(all.length), ts = [...rest.matchAll(/(오전|오후)?\s*(\d{1,2})\s*(?::\s*([0-5]\d)|시(?:\s*(\d{1,2})\s*분)?)/g)].map(t => parseTime(`${t[1] || ''} ${t[2]}:${t[3] || (t[4] || '00').padStart(2, '0')}`)).filter(Boolean);
  if (/[가-힣A-Za-z\d]/.test(rest.replace(/(오전|오후)?\s*\d{1,2}\s*(?::\s*[0-5]\d|시(?:\s*\d{1,2}\s*분)?)/g, '').replace(/까지|부터|마감|예정|이내|경|중|[일월화수목금토]요일|\(\s*[일월화수목금토]\s*\)/g, ''))) return null;
  return { y: y ? 2000 + +y : 0, m: +mo, d: +d, wd: wd || '', ...(d2 || only ? { y2: y2 ? 2000 + +y2 : 0, m2: +(mo2 || mo), d2: +(d2 || only) } : {}), time: ts[0] || '', end: ts[1] > ts[0] ? ts[1] : '' };
}
const iso = (y, m, d, ym) => { const [sy, sm] = ym.split('-').map(Number); return parseDate(`${y || (m >= sm ? sy : sy + 1)}-${m}-${d}`, ym); };
function solve(p, ym) {
  const date = iso(p.y, p.m, p.d, ym); let until = p.d2 ? iso(p.y2 || p.y, p.m2, p.d2, ym) : ''; if (until && until < date) until = iso(+date.slice(0, 4) + 1, p.m2, p.d2, ym);
  return { date, until: until > date && dayDiff(date, until) < 200 ? until : '', time: p.time, end: p.end };
}
// 연도가 없으면: 적힌 요일이 가장 잘 맞는 해, 그다음 제목의 학년도나 연도, 그다음 올해 학년도
function startOf(ps, words, today) {
  const t = words.match(/(20\d\d)\s*(학년도|년)?/), base = t ? `${t[1]}-${t[2] === '년' || !t[2] ? (/학년/.test(words) ? '03' : '01') : '03'}` : defaultStartYM(today), has = ps.filter(p => !p.y && p.wd);
  const shift = n => `${+base.slice(0, 4) + n}${base.slice(4)}`, fit = ym => has.filter(p => { const x = iso(0, p.m, p.d, ym); return x && weekday(x) === p.wd; }).length;
  return [0, -1, 1, -2, 2].map(shift).reduce((a, ym) => { const n = fit(ym); return n > a.n ? { ym, n } : a; }, { ym: base, n: fit(base) }).ym;
}

/* ---------- 칸 속 글 ---------- */
// 줄마다 할 일 하나. 괄호가 덜 닫혔거나 괄호로 시작하는 줄은 앞줄에 잇는다
const lines = v => str(v).split(/\n/).map(x => x.trim()).filter(Boolean).reduce((o, l) => { const p = o.at(-1); if (p && (/^[(（]/.test(l) || (p.match(/[(（]/g) || []).length > (p.match(/[)）]/g) || []).length)) o[o.length - 1] = p + ' ' + l; else o.push(l); return o; }, []);
const wordy = s => /[가-힣A-Za-z]{2}/.test(s) && !/^(합계|소계|총계|총합|계|비고|없음|해당 ?없음|미정)$/.test(s.trim());
const DEPT = /(?:부|팀|실|계|학년|위원회)$/, tagOf = label => !label || label.length > 12 ? {} : DEPT.test(label) ? { dept: label } : { cat: label };
const item = (src, row, date, line, more = {}) => { const x = planLine(line, date); return { src, kind: 'sheet', auto: true, plan: true, row, raw: '', owner: '', cat: '', dept: '', done: false, canDone: false, ...x, ...Object.fromEntries(Object.entries(more).filter(([, v]) => v !== '' && v != null)), memo: [x.memo, more.memo].filter(Boolean).join('\n'), date, dateText: '', dateMerged: false, timeText: '', canEdit: false, own: false }; };
const inMerge = (merges, r, c) => (merges || []).find(m => m.startColumnIndex <= c && c < m.endColumnIndex && m.startRowIndex <= r && r < m.endRowIndex);
// 달 이름만 적힌 줄: "3월", "2026년 3월 행사 계획"
const monthLine = row => { const xs = (row || []).map(str).filter(Boolean), hit = xs.length && xs.length <= 3 && xs[0].length <= 30 && !dateCell(xs[0]) && xs[0].match(/(?:(20\d\d)\s*[년.]\s*)?(1[0-2]|0?[1-9])\s*월(?!\s*\d)/); return hit ? { y: +(hit[1] || 0), m: +hit[2] } : null; };

/* ---------- 달력, 주간표, 가로 날짜 ---------- */
const dayHead = v => { if (typeof v === 'number') return v >= 1 && v <= 31 && Number.isInteger(v) ? { d: v, rest: '' } : dateCell(v) && { ...dateCell(v), rest: '' }; const [a, ...b] = str(v).split('\n'), full = dateCell(a), m = a.match(/^(\d{1,2})\s*일?(?:\s*[(（]?[일월화수목금토][)）]?)?(?:\s+(\D.*))?$/); return full ? { ...full, rest: b.join('\n') } : m && +m[1] >= 1 && +m[1] <= 31 ? { d: +m[1], rest: [m[2], ...b].filter(Boolean).join('\n') } : null; };
function readGrid(rows, merges, tab, words, today, src) {
  const out = []; let heads = [], wds = null, kind = '';
  rows.forEach((row, r) => {
    const w = (row || []).map((v, c) => [c, wdOf(v)]).filter(x => x[1]); if (new Set(w.map(x => x[1])).size >= 5) { wds = w.map(([c, wd]) => ({ c, wd })); heads.push({ r, skip: true, wds }); return; }
    const mo = monthLine(row); if (mo) { heads.push({ r, skip: true, month: mo }); return; }
    const cells = (row || []).map((v, c) => ({ c, v, h: str(v) ? dayHead(v) : null })), on = wds ? cells.filter(x => wds.some(w => w.c === x.c)) : cells.filter(x => x.h?.m), full = on.filter(x => str(x.v));
    if (!full.length || full.some(x => !x.h)) return;
    const ds = full.map(x => ({ c: x.c, ...x.h, wd: x.h.wd || wds?.find(w => w.c === x.c)?.wd || '' }));
    if (!wds) { if (ds.length < 4 || ds.some((x, i) => i && x.m === ds[i - 1].m && x.d <= ds[i - 1].d)) return; kind ||= 'across'; heads.push({ r, ds }); return; }
    // 이어지는 날짜인지: 요일 차이만큼 커지거나, 달이 바뀌어 작아진다
    const ok = ds.every((x, i) => { if (!i) return true; const p = ds[i - 1], gap = WD.indexOf(x.wd) - WD.indexOf(p.wd), g = gap > 0 ? gap : gap + 7; return x.d === p.d + g || (x.d < 7 && p.d + g > 28); }), prev = heads.filter(h => h.ds).at(-1);
    if (!ok || (ds.length === 1 && ds[0].d !== 1 && ds[0].d < 28 && !(prev && ds[0].d > prev.ds.at(-1).d))) return;
    kind ||= 'grid'; heads.push({ r, ds });
  });
  const weeks = heads.filter(h => h.ds);
  if (!weeks.length) return wds ? readWeeks(rows, merges, wds, heads, words, today, src) : null;
  // 날짜만 적힌 칸에 달을 붙인다
  let mo = { y: 0, m: monthIn(tab) || 0 }, fresh = true, last = 0;
  for (const h of heads) {
    if (h.month) { if (h.month.m !== mo.m || h.month.y) { mo = { ...h.month }; fresh = true; last = 0; } continue; } if (!h.ds) continue;
    if (h.ds.every(x => x.m)) { mo.m = h.ds.at(-1).m; continue; } if (!mo.m) return null;
    if (fresh && h.ds[0].d > 7) { mo = mo.m === 1 ? { y: mo.y && mo.y - 1, m: 12 } : { ...mo, m: mo.m - 1 }; } fresh = false;
    for (const x of h.ds) { if (x.m) { mo.m = x.m; last = x.d; continue; } if (x.d < last) mo = mo.m === 12 ? { y: mo.y && mo.y + 1, m: 1 } : { ...mo, m: mo.m + 1 }; last = x.d; x.m = mo.m; x.y = mo.y; }
  }
  const all = weeks.flatMap(h => h.ds), ym = startOf(all, words, today);
  weeks.forEach(h => { h.ds.forEach(x => { x.date = iso(x.y || 0, x.m, x.d, ym); }); });
  for (const h of weeks) {
    const end = heads.find(x => x.r > h.r)?.r ?? rows.length, first = h.ds[0].c, slot = h.ds.map((x, i) => ({ ...x, to: h.ds[i + 1]?.c ?? x.c + Math.max(1, ...h.ds.slice(1).map((y, k) => y.c - h.ds[k].c)) }));
    for (let r = h.r; r < end; r++) {
      const label = r === h.r ? '' : (rows[r] || []).slice(0, first).map((v, c) => { const m = inMerge(merges, r, c); return str(m ? rows[m.startRowIndex]?.[m.startColumnIndex] : v); }).filter(wordy).at(-1) || '';
      if (/^(비고|참고|※)/.test(str((rows[r] || []).find(v => str(v)))) && r > h.r) break;
      for (let c = first; c < (rows[r] || []).length; c++) {
        const s = slot.find(x => x.c <= c && c < x.to), head = r === h.r && h.ds.find(x => x.c === c), v = head ? head.rest : r === h.r ? '' : rows[r][c]; if (!s?.date || typeof v === 'number' || !str(v)) continue;
        const m = inMerge(merges, r, c), lastSlot = m && m.endColumnIndex - m.startColumnIndex > 1 && slot.filter(x => x.c < m.endColumnIndex).at(-1), until = lastSlot?.date > s.date ? lastSlot.date : '';
        lines(v).forEach((l, n) => { if (wordy(l) && !dateCell(l)) out.push(item(src, `${r + 1}.${c}.${n}`, s.date, l, { until, ...tagOf(label) })); });
      }
    }
  }
  return { kind, items: out };
}
// 요일이 가로, 주(3.2~3.6)가 세로인 주간 계획
function readWeeks(rows, merges, wds, heads, words, today, src) {
  const h0 = heads.find(h => h.wds).r, ps = []; let cur = null;
  for (let r = h0 + 1; r < rows.length; r++) { const hit = (rows[r] || []).slice(0, wds[0].c).map(v => dateCell(v) || dateCell((str(v).match(/\d{1,2}\s*[./월]\s*\d{1,2}[^)]*/) || [''])[0].trim())).find(Boolean); if (hit) cur = hit; if (cur) ps.push({ r, p: cur }); }
  if (!ps.length) return null; const ym = startOf(ps.map(x => x.p), words, today), out = [];
  for (const { r, p } of ps) { const d0 = solve(p, ym).date; if (!d0) continue; const sun = addDays(d0, -WD.indexOf(weekday(d0)));
    wds.forEach(({ c, wd }) => lines(typeof rows[r][c] === 'number' ? '' : rows[r][c]).forEach((l, n) => { if (wordy(l)) out.push(item(src, `${r + 1}.${c}.${n}`, addDays(sun, WD.indexOf(wd)), l)); })); }
  return { kind: 'week', items: out };
}

/* ---------- 목록 ---------- */
const NOT_TASK = /^(?:no\.?|연번|순번|번호|순|요일|주|주차|교시|학년|반|대상|인원|예산|금액|시수|링크|주소|url|등록일|작성일|수정일)$/i, PLACE = /장소|곳$/, PHONE = /전화|연락처/;
const LATE = /마감|기한|까지|제출/, MADE = /등록|작성|접수일|배부|발송|수정|시행/, FROM = /시작|부터|개시/, TO = /종료|끝|까지/;
const plainTitle = h => /할일|업무|행사|일정|제목|과제|항목|todo|task|title/i.test(h) && !/담당|부서|구분|분류/.test(h), DETAIL = /내용|세부|상세|비고|메모|참고/;
function readList(rows, merges, tab, words, today, src) {
  const at = (r, c) => { const m = inMerge(merges, r, c), v = rows[r]?.[c]; return m && m.startRowIndex < r ? rows[m.startRowIndex]?.[c] ?? '' : v ?? ''; };
  const width = Math.max(0, ...rows.map(r => r?.length || 0)), cols = [...Array(Math.min(width, 40)).keys()];
  let head = -1, best = 0; rows.slice(0, 20).forEach((r, i) => { const hs = (r || []).map(tight), n = Object.keys(guessCols(r || [])).length + (hs.includes('월') && hs.includes('일') ? 2 : 0) + hs.filter(h => FROM.test(h) || TO.test(h) || DEPT.test(h)).filter(h => h.length < 9).length; if (hs.filter(Boolean).length >= 2 && n > best && n >= 2) { best = n; head = i; } });
  let body = rows.map((_, r) => r).filter(r => r > head && (rows[r] || []).some(v => str(v)));
  const labels = cols.map(c => head < 0 ? '' : str(rows[head][c]).replace(/\s+/g, ' ')), tl = labels.map(tight), stats = cols.map(c => { const vs = body.map(r => rows[r][c]).filter(v => str(v)), ds = vs.filter(v => dateCell(v)); return { c, n: ds.length, ok: ds.length >= 1 && ds.length >= vs.length * .6 }; }).filter(x => x.ok && !/예산|금액|번호/.test(tl[x.c]));
  // 날짜: 한 칸에 적혔거나, 월과 일이 나뉘어 있다
  const rank = x => (LATE.test(tl[x.c]) ? 400 : MADE.test(tl[x.c]) ? -400 : /날짜|일자|일시|월일|date|기간/i.test(tl[x.c]) ? 200 : FROM.test(tl[x.c]) ? 300 : 0) + x.n / body.length * 100;
  let date = stats.sort((a, b) => rank(b) - rank(a))[0]?.c ?? -1, month = -1, end = -1;
  const from = stats.find(x => FROM.test(tl[x.c]))?.c, to = stats.find(x => TO.test(tl[x.c]) && x.c !== from)?.c; if (from != null && to != null) { date = from; end = to; }
  if (date < 0) { const mi = tl.indexOf('월'), di = tl.findIndex(h => h === '일' || h === '날짜' || h === '일자'); const day = di >= 0 && body.filter(r => /^\d{1,2}일?$/.test(tight(rows[r][di]))).length >= 2; if (!day || (mi < 0 && !monthIn(tab) && !rows.some(monthLine))) return null; date = di; month = mi; }
  const wdc = tl.indexOf('요일'), g = head < 0 ? {} : guessCols(rows[head]), taken = new Set([date, end, month, wdc]);
  const texts = cols.filter(c => !taken.has(c) && body.filter(r => typeof rows[r][c] === 'string' && wordy(rows[r][c])).length);
  const k = Object.fromEntries(['time', 'owner', 'status', 'cat', 'dept', 'memo'].map(f => [f, g[f] != null && !taken.has(g[f]) && !(f === 'dept' && /^(?!담당|주관|소속).{1,8}부$/.test(tl[g[f]]) && tl[g[f]] !== '부') ? g[f] : null]));
  const used = new Set(Object.values(k).filter(c => c != null)); let titles = texts.filter(c => !used.has(c) && plainTitle(tl[c])), details = titles.length || texts.some(c => DETAIL.test(tl[c])) ? texts.filter(c => !titles.includes(c) && DETAIL.test(tl[c]) && c !== k.memo) : [];
  if (titles.length > 1) { const d = titles.filter(c => /내용|세부/.test(tl[c])); if (d.length < titles.length) { details = [...details, ...d]; titles = titles.filter(c => !d.includes(c)); } }
  if (!titles.length && details.length) { titles = [details.shift()]; }
  const teams = texts.filter(c => !used.has(c) && !titles.includes(c) && DEPT.test(tl[c]) && !/^(부서|담당부서|주관부서|학년|실)$/.test(tl[c]));
  const many = teams.length > 0 || titles.length > 1; titles = [...titles, ...teams];
  if (!titles.length) { const free = texts.filter(c => !used.has(c) && !NOT_TASK.test(tl[c]) && !PLACE.test(tl[c]) && !PHONE.test(tl[c])), len = c => body.reduce((n, r) => n + str(rows[r][c]).length, 0); titles = free.sort((a, b) => len(b) - len(a)).slice(0, 1); }
  if (!titles.length) return null;
  const st = k.status == null ? null : guessStatus(rows, head + 1, k.status), place = cols.find(c => PLACE.test(tl[c])), phone = cols.find(c => PHONE.test(tl[c]) && !used.has(c));
  // 날짜 읽기: 빈 칸은 병합이나, 날짜가 차례로 적힌 표일 때만 윗줄 날짜를 잇는다
  let mo = { y: 0, m: monthIn(tab) }; const got = [];
  for (const r of body) { const ml = month < 0 && monthLine(rows[r]); if (ml) { mo = ml; got.push({ r, skip: true }); continue; } if (month >= 0) { const v = tight(at(r, month)).match(/^(\d{1,2})월?$/); if (v && +v[1] <= 12) mo = { y: 0, m: +v[1] }; }
    const raw = at(r, date), d = /^\d{1,2}일?$/.test(tight(raw)) && mo.m && (month >= 0 || !stats.length) ? { y: mo.y, m: mo.m, d: +tight(raw).match(/\d+/)[0], wd: '', time: '', end: '' } : dateCell(raw); if (d && !d.wd && wdc >= 0) d.wd = wdOf(at(r, wdc)); got.push({ r, d, blank: !str(raw) }); }
  const ym = startOf(got.filter(x => x.d).map(x => x.d), words, today); got.forEach(x => { if (x.d) Object.assign(x, solve(x.d, ym)); });
  const ds = got.filter(x => x.date), rising = ds.filter((x, i) => !i || x.date >= ds[i - 1].date).length >= ds.length * .85 && ds.length > 1; let left = 0, prev = null; const out = [];
  for (const x of got) {
    if (x.skip) { prev = null; continue; } const { r } = x; if (!x.date && x.blank && rising && prev) Object.assign(x, prev); else prev = x.date ? { date: x.date, until: x.until, time: x.time, end: x.end } : null;
    const cells = titles.map(c => [c, rows[r][c]]).filter(([c, v]) => typeof v === 'string' && wordy(v) && tight(v) !== tl[c]); if (!cells.length) continue; if (!x.date) { left += cells.length; continue; }
    const get = f => k[f] == null ? '' : str(at(r, k[f])), tm = k.time == null ? '' : parseTime(rows[r][k.time]), e2 = end < 0 ? null : dateCell(at(r, end)), until = e2 ? solve(e2, ym).date : x.until;
    const te = k.time != null && typeof rows[r][k.time] === 'string' && rows[r][k.time].match(/[~∼-]\s*((?:오전|오후)?\s*\d{1,2}\s*(?::\s*\d{2}|시))/), tend = te ? parseTime(te[1]) : '';
    const memo = [get('memo'), ...details.map(c => str(rows[r][c])), place != null && str(rows[r][place]) && !/^장소/.test(str(rows[r][place])) ? '장소: ' + str(rows[r][place]) : '', phone != null && str(rows[r][phone]) ? '전화: ' + str(rows[r][phone]) : ''].filter(Boolean).join('\n');
    const done = !!st && isDone(rows[r][k.status], st), base = { until: until > x.date ? until : '', time: tm || x.time, end: tm ? (tend > tm ? tend : '') : x.end, owner: get('owner').replace(/\s*\n\s*/g, ', '), cat: get('cat').replace(/\s+/g, ' '), dept: get('dept').replace(/\s+/g, ' '), memo };
    for (const [c, v] of cells) { const ls = many || /\n\s*(?:[-•·∙○●▶▷■□*※]|\d+[.)])/.test(v) ? lines(v) : [str(v).replace(/\s*\n\s*/g, ' ')];
      ls.forEach((l, n) => { if (wordy(l)) out.push({ ...item(src, `${r + 1}.${c}.${n}`, x.date, l, { ...base, ...(teams.includes(c) ? tagOf(tl[c]) : {}) }), plan: many, done, state: st ? stateOf(rows[r][k.status], st) : '', canDone: !!st && x.date >= addDays(today, -14) }); }); }
  }
  return { kind: 'list', items: out, left };
}

/* ---------- 탭과 파일 ---------- */
export function readTab(rows, tab, { id = 'x', today, title = '', plan = true }) {
  rows = rows.slice(0, 2000); const words = [tab.name, ...rows.slice(0, 4).map(r => (r || []).filter(v => typeof v === 'string' && v.length < 60).join(' ')), title].join(' ');
  const done = (kind, items, left = 0) => ({ kind, left, items: items.map(i => ({ ...i, row: `${tab.gid}.${i.row}` })) });
  if (plan && planLayout(rows, tab.name)) { const ym = startOf([], words, today), xs = planItems(rows, tab.merges, { id, startYM: ym }, { ...tab, gid: 0 }).map(i => ({ ...i, auto: true })); if (xs.length) return done('plan', xs); }
  const grid = readGrid(rows, tab.merges, tab.name, words, today, id); if (grid?.items.length >= 2) return done(grid.kind, grid.items);
  const list = readList(rows, tab.merges, tab.name, words, today, id); if (list?.items.length) return done('list', list.items, list.left);
  if (grid?.items.length) return done(grid.kind, grid.items);
  const note = rows.slice(0, 300).map(r => (r || []).filter(v => typeof v === 'string').join(' ')).join('\n'), ts = findTasks(note, today).tasks.filter(t => t.on);
  return done(ts.length ? 'text' : '', ts.map((t, n) => item(id, 't.' + n, t.date, t.title, { time: t.time, end: t.end, memo: t.memo })));
}
// 탭을 가져올지: 날짜 있는 일이 둘 이상이고 아주 지난 자료가 아니면 켠다. 사람이 바꾼 것(on, off)이 먼저다
export const wants = (t, auto, today) => auto?.on?.includes(t.gid) || (!auto?.off?.includes(t.gid) && t.items.length >= 2 && t.kind !== 'text' && t.items.some(i => (i.until || i.date) >= addDays(today, -60)));
export const readBook = (info, data, o) => info.tabs.map((t, i) => ({ gid: t.gid, name: t.name.trim(), ...readTab(data[i] || [], t, { ...o, title: info.title }) }));
// 같은 일이 여러 탭에 있으면(월별 탭과 연간 탭) 한 번만
export function bookItems(tabs, auto, today) { const seen = new Set(); return tabs.filter(t => wants(t, auto, today)).flatMap(t => t.items).filter(i => { const k = [i.date, i.title.replace(/\s/g, ''), i.owner].join('|'); return seen.has(k) ? false : seen.add(k); }); }
