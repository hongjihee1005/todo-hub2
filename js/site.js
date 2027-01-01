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
export const siteItems = (sources, off = []) => sources.filter(s => !off.includes(s.id)).flatMap(s => s.items.map((x, n) => {
  const p = planLine(String(x.t).replace(/\s+/g, ' '), x.d), time = /^\d\d?:\d\d$/.test(x.tm) ? x.tm.padStart(5, '0') : p.time;
  return { src: s.id, kind: 'sheet', site: true, row: n, raw: '', title: p.title || String(x.t), date: x.d, time, end: p.end > time ? p.end : '', until: ISO.test(x.e) && x.e > x.d ? x.e : p.until, memo: [p.memo, x.m].filter(Boolean).join(' / '),
    dateText: '', dateMerged: false, timeText: '', owner: '', cat: '', done: !!x.ok, canDone: s.task, canEdit: false, own: false };
}));
export function readSite() { try { return JSON.parse(localStorage.getItem('hj-class-v1') || 'null'); } catch { return null; } }
