// '초등교사 홍지희' 사이트가 이 브라우저에 남겨 둔 일정 읽기. 주소 앞부분이 같아 저장 공간을 함께 쓴다.
// 업무(work) 칸의 일정만 꺼내고, 같은 곳에 있는 학급 자료는 쓰지 않는다. 사이트 쪽 값은 바꾸지 않는다
import { parseSheetUrl } from './core.js';
import { planLine } from './plan.js';
const ISO = /^\d{4}-\d\d-\d\d$/, arr = x => Array.isArray(x) ? x.filter(y => y && typeof y === 'object') : [];

// books: 앱에 이미 연결한 시트 번호. 같은 시트가 두 번 나오지 않게 뺀다. 캘린더 일정도 앱이 직접 읽으므로 뺀다
export function siteSources(data, books = []) {
  const W = data?.work, out = []; if (!W || typeof W !== 'object') return out;
  const hide = W.hideS || {}, add = (id, name, at, xs, task) => { const items = arr(xs).filter(x => ISO.test(x.d) && String(x.t ?? '').trim()); if (items.length) out.push({ id: 'site:' + id, name, at: at || 0, items, task: !!task }); };
  const sheets = arr(W.sheets).slice(); if (W.url && W.cache) sheets.unshift({ url: W.url, cache: W.cache, name: '학교 일정' });
  for (const s of sheets) {
    const id = parseSheetUrl(s?.url || '')?.ssId;
    if (s.on === false || !s.url || s.cache?.src !== s.url || books.includes(id)) continue;
    add('s:' + (id || s.id || s.name), s.name || '학교 일정', s.cache.at, arr(s.cache.items).filter(x => !hide[`s|${x.d}|${x.t}`]));
  }
  add('pdf', '학교 일정 PDF', 0, arr(W.pdf).filter(x => !hide[`p|${x.d}|${x.t}`]));
  const N = data.neis || {}, n = W.neis || {};
  if (!n.off && N.office && n.cache?.src === N.office + '/' + N.school) add('neis', '나이스 학사일정', n.cache.at, arr(n.cache.items).filter(x => !hide[`n|${x.d}|${x.t}`]));
  const C = W.cal || {}, on = arr(C.list).filter(c => c.on && c.task).map(c => c.id);
  if (C.on) add('tasks', '구글 할 일', C.cache?.at, arr(C.cache?.items).filter(x => x.task && on.includes(x.cid) && !C.hide?.[`${x.cid}|${x.eid}`]), true);
  add('my', '사이트에 적은 할 일', 0, W.my, true);
  return out;
}
export const siteItems = sources => sources.flatMap(s => s.items.map((x, n) => {
  const p = planLine(String(x.t).replace(/\s+/g, ' '), x.d), time = /^\d\d?:\d\d$/.test(x.tm) ? x.tm.padStart(5, '0') : p.time;
  return { src: s.id, kind: 'sheet', site: true, row: n, raw: '', title: p.title || String(x.t), date: x.d, time, end: p.end > time ? p.end : '', until: ISO.test(x.e) && x.e > x.d ? x.e : p.until, memo: [p.memo, x.m].filter(Boolean).join(' / '),
    dateText: '', dateMerged: false, timeText: '', owner: '', cat: '', done: !!x.ok, canDone: s.task, canEdit: false, own: false };
}));
export function readSite() { try { return JSON.parse(localStorage.getItem('hj-class-v1') || 'null'); } catch { return null; } }

/* ---------- 다른 기기와 맞추기 ---------- */
// 기기마다 읽어 둔 업무 일정을 한 묶음씩 둔다: { 기기: { at, sources } }. 사이트를 열지 않은 기기에서도 나오게 한다
const KEEP_DAYS = 120, PART = 1000, MAX_PARTS = 24; // 일정 하나에 넣을 수 있는 크기(값 1,024자, 모두 32KB) 안에서
export const slim = (sources, from, to) => sources.map(s => ({ id: s.id, name: s.name, at: s.at, task: s.task, items: s.items.filter(x => (x.e || x.d) >= from && x.d <= to).map(x => ({ d: x.d, t: String(x.t).slice(0, 200), ...(x.tm && { tm: x.tm }), ...(x.e && { e: x.e }), ...(x.m && { m: String(x.m).slice(0, 300) }), ...(x.ok && { ok: 1 }) })) })).filter(s => s.items.length);
// 이 기기에서 읽은 것이 먼저다. 같은 시트는 더 최근에 읽은 쪽을, 직접 적은 일은 모두 보여 준다. books: 앱에 이미 연결한 시트
export function joinSites(local, devs = {}, books = []) {
  const skip = books.map(b => 'site:s:' + b), out = local.filter(s => !skip.includes(s.id)).map(s => ({ ...s }));
  for (const { sources } of Object.values(devs).sort((a, b) => b.at - a.at)) for (const s of sources) {
    if (skip.includes(s.id)) continue;
    const old = out.find(o => o.id === s.id), key = x => x.d + '|' + x.t;
    if (!old) out.push({ ...s }); else if (s.at || old.at) { if (s.at > old.at) Object.assign(old, s); } else { const has = new Set(old.items.map(key)); old.items = [...old.items, ...s.items.filter(x => !has.has(key(x)))]; }
  }
  return out;
}
export const fresh = (devs, now) => Object.fromEntries(Object.entries(devs).filter(([, v]) => now - v.at < KEEP_DAYS * 864e5));
const pipe = async (bytes, S) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(S)).arrayBuffer());
export async function packSites(devs) { // 너무 크면 null
  const z = await pipe(new TextEncoder().encode(JSON.stringify(devs)), new CompressionStream('deflate-raw')); let b = ''; for (const c of z) b += String.fromCharCode(c);
  const t = btoa(b), out = { todohubSite: '1' }; if (t.length > PART * MAX_PARTS) return null;
  for (let n = 0; n * PART < t.length; n++) out['s' + n] = t.slice(n * PART, (n + 1) * PART);
  return out;
}
export async function openSites(p) {
  let t = ''; for (let n = 0; p?.['s' + n]; n++) t += p['s' + n];
  try { const got = JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(atob(t), c => c.charCodeAt(0)), new DecompressionStream('deflate-raw'))));
    return Object.fromEntries(Object.entries(got).filter(([, v]) => Number.isFinite(v?.at)).map(([k, v]) => [k, { at: v.at, sources: arr(v.sources).filter(s => /^site:/.test(s.id)).map(s => ({ id: String(s.id), name: String(s.name), at: +s.at || 0, task: !!s.task, items: arr(s.items).filter(x => ISO.test(x.d) && x.t) })) }]));
  } catch { return {}; }
}
