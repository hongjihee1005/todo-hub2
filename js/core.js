// 화면과 무관한 순수 로직: 날짜 해석, 열 추측, 시트 행 ↔ 할 일 변환, 묶기
const WD = '일월화수목금토';
const pad = n => String(n).padStart(2, '0');
export const FIELDS = ['title', 'date', 'time', 'owner', 'status', 'memo', 'cat', 'dept'];
export const DONE_MARK = '✅ ';

export const toISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (iso, n) => { const d = fromISO(iso); d.setDate(d.getDate() + n); return toISO(d); };
export const dayDiff = (a, b) => Math.round((Date.UTC(...ymd(b)) - Date.UTC(...ymd(a))) / 864e5);
const ymd = iso => { const [y, m, d] = iso.split('-').map(Number); return [y, m - 1, d]; };
export const monthGrid = ym => {
  const first = ym + '-01', start = addDays(first, -fromISO(first).getDay()), d = fromISO(first), last = toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  const out = []; for (let x = start; x <= last || out.length % 7; x = addDays(x, 1)) out.push(x); return out;
};
// 앞말의 받침에 맞춰 조사를 고른다: fit('‘회의’을(를)') → '‘회의’를'
const tail = w => { const c = w.replace(/[^가-힣A-Za-z0-9]+$/, '').at(-1) || ''; if (/[가-힣]/.test(c)) return (c.charCodeAt(0) - 0xac00) % 28; if (/[0-9]/.test(c)) return { 1: 8, 7: 8, 8: 8, 0: 1, 3: 1, 6: 1 }[c] || 0; return /[lr]/i.test(c) ? 8 : /[mn]/i.test(c) ? 1 : 0; };
const JOSA = { '을(를)': ['을', '를'], '은(는)': ['은', '는'], '이(가)': ['이', '가'], '와(과)': ['과', '와'] };
export const fit = s => s.replace(/(\S+?)(을\(를\)|은\(는\)|이\(가\)|와\(과\)|\(으\)로)/g, (_, w, j) => { const t = tail(w); return w + (/[’)]$/.test(w) ? '\u2060' : '') + (JOSA[j] ? JOSA[j][t ? 0 : 1] : t && t !== 8 ? '으로' : '로'); });
export const weekday = iso => WD[fromISO(iso).getDay()];
const valid = (y, m, d) => { const t = new Date(y, m - 1, d); return t.getMonth() === m - 1 && t.getDate() === d ? `${y}-${pad(m)}-${pad(d)}` : ''; };

export function colLetter(i) { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; }

export function parseSheetUrl(url) {
  const m = String(url).match(/\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{20,})/) || String(url).trim().match(/^([\w-]{30,})$/);
  if (!m) return null;
  const g = String(url).match(/[#?&]gid=(\d+)/);
  return { ssId: m[1], gid: g ? Number(g[1]) : null };
}

/* ---------- 날짜 ---------- */
const FULL = /^(\d{4})(\s*[.\-\/년]\s*)(\d{1,2})(\s*[.\-\/월]\s*)(\d{1,2})(?!\d)/;
const SHORT_Y = /^['’]?(\d{2})(\s*([.\-\/])\s*)(\d{1,2})(\s*\3\s*)(\d{1,2})(?!\d)/;
const MD = /^(\d{1,2})(\s*[.\-\/월]\s*)(\d{1,2})(?![\d주차학교명회반])/;

// startYM: 연도가 없는 날짜가 속하는 12개월의 시작 달 (예: 2026-03)
export function parseDate(v, startYM) {
  if (typeof v === 'number') {
    if (v < 20000 || v > 80000) return '';
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  const s = String(v ?? '').trim();
  let m;
  if ((m = s.match(FULL))) return valid(+m[1], +m[3], +m[5]);
  if ((m = s.match(SHORT_Y))) return valid(2000 + +m[1], +m[4], +m[6]);
  if ((m = s.match(MD))) {
    const [sy, sm] = startYM.split('-').map(Number);
    return valid(+m[1] >= sm ? sy : sy + 1, +m[1], +m[3]);
  }
  return '';
}

export function defaultStartYM(today) {
  const [y, m] = today.split('-').map(Number);
  return `${m >= 3 ? y : y - 1}-03`;
}

// 시트에 글자로 적힌 날짜 모양(예: "3월 5일(목)")을 본떠 새 날짜를 적는다. 본뜰 수 없으면 null
export function formatLike(sample, iso) {
  const s = String(sample ?? '').trim();
  const [y, mo, d] = iso.split('-').map(Number);
  const n = (v, like) => like.length === 2 && like[0] === '0' ? pad(v) : String(v);
  let m, head;
  if ((m = s.match(FULL))) head = y + m[2] + n(mo, m[3]) + m[4] + n(d, m[5]);
  else if ((m = s.match(SHORT_Y))) head = pad(y % 100) + m[2] + n(mo, m[4]) + m[5] + n(d, m[6]);
  else if ((m = s.match(MD))) head = n(mo, m[1]) + m[2] + n(d, m[3]);
  else return null;
  const tail = s.slice(m[0].length);
  if (!/^\s*[.일]?\s*(\(?[일월화수목금토]\)?|\([일월화수목금토]요일\))?\s*$/.test(tail)) return null;
  const hasIl = /^\s*일/.test(tail);
  const cut = hasIl ? tail.indexOf('일') + 1 : 0;
  return head + tail.slice(0, cut) + tail.slice(cut).replace(/[일월화수목금토](?=\)|$|요일)/, weekday(iso));
}

// 15:00 → 오후 3시, 15:30 → 오후 3:30
export function time12(t) { const [h, m] = t.split(':').map(Number); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}${m ? ':' + pad(m) : '시'}`; }
export function span12(a, b) { if (!b) return time12(a); const x = time12(a), y = time12(b); return x + '~' + (x.slice(0, 2) === y.slice(0, 2) ? y.slice(3) : y); }

export function parseTime(v) {
  if (typeof v === 'number') {
    const f = v % 1; if (v >= 1 && f === 0) return '';
    const t = Math.round(f * 1440) % 1440; return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
  }
  const m = String(v ?? '').trim().match(/^(오전|오후|AM|PM)?\s*(\d{1,2})\s*(?::|시)\s*(\d{1,2})?/i);
  if (!m) return '';
  let h = +m[2]; const mi = +(m[3] || 0);
  if (/오후|pm/i.test(m[1] || '') && h < 12) h += 12;
  if (/오전|am/i.test(m[1] || '') && h === 12) h = 0;
  return h < 24 && mi < 60 ? `${pad(h)}:${pad(mi)}` : '';
}

/* ---------- 열 추측 ---------- */
const WORDS = {
  title: ['할일', '업무', '업무명', '업무내용', '내용', '제목', '과제', '항목', '행사', '행사명', '일정', 'task', 'title', 'todo'],
  date: ['날짜', '일자', '월일', '일시', '마감', '마감일', '기한', '제출일', 'date', 'due'],
  time: ['시간', '시각', 'time'],
  owner: ['담당', '담당자', '책임자', '이름', '작성자', 'owner'],
  status: ['완료', '완료여부', '상태', '진행', '진행상황', '확인', '체크', '처리', 'done', 'status'],
  cat: ['분류', '구분', '업무분류', '업무구분', '카테고리', '종류', '영역', 'category'],
  dept: ['부서', '부서명', '담당부서', '주관부서', '소속', '소속부서', '팀명', 'department'],
  memo: ['비고', '메모', '참고', '세부', '세부내용', '상세', 'note', 'memo'],
};
function score(field, header) {
  const h = String(header ?? '').replace(/\s/g, '').toLowerCase();
  if (!h || h.length > 15) return 0;
  if (field === 'status' && /(일|날짜|일자)$/.test(h)) return 0;
  return Math.max(...WORDS[field].map(w => h === w ? 3 : h.endsWith(w) ? 2 : h.includes(w) ? 1 : 0));
}
function assign(header) {
  const all = [];
  for (const f of FIELDS) (header || []).forEach((h, c) => { const s = score(f, h); if (s) all.push({ f, c, s }); });
  all.sort((a, b) => b.s - a.s || FIELDS.indexOf(a.f) - FIELDS.indexOf(b.f) || a.c - b.c);
  const cols = {}, used = new Set(); let total = 0;
  for (const { f, c, s } of all) if (!(f in cols) && !used.has(c)) { cols[f] = c; used.add(c); total += s; }
  return { cols, total };
}
export function guessMapping(rows) {
  let best = { headerRow: 1, cols: {}, total: 0 };
  rows.slice(0, 15).forEach((r, i) => { const a = assign(r); if (a.total > best.total) best = { headerRow: i + 1, ...a }; });
  return { headerRow: best.headerRow, cols: best.cols };
}
export const guessCols = header => assign(header).cols;

const DONE_WORDS = ['완료', '완', 'o', '○', 'ㅇ', 'v', '✓', '✔', '✅', '☑', 'done', 'yes', 'y', '제출', '처리완료', '끝'];
export function guessStatus(rows, headerRow, col) {
  if (col == null) return { doneVal: '완료', openVal: '' };
  const vals = rows.slice(headerRow).map(r => r[col]).filter(v => v !== undefined && v !== '');
  if (vals.some(v => typeof v === 'boolean')) return { doneVal: 'TRUE', openVal: 'FALSE' };
  const count = {}; vals.forEach(v => { const s = String(v).trim(); count[s] = (count[s] || 0) + 1; });
  const top = Object.keys(count).sort((a, b) => count[b] - count[a]);
  return {
    doneVal: top.find(s => DONE_WORDS.includes(s.toLowerCase())) || '완료',
    openVal: top.find(s => /^(미완료|예정|대기|진행 ?전|시작 ?전|x|미제출)$/i.test(s)) || '',
  };
}
export function isDone(v, cfg) {
  if (v === true) return true;
  const s = String(v ?? '').trim();
  return s !== '' && s !== cfg.openVal && (s === cfg.doneVal || DONE_WORDS.includes(s.toLowerCase()));
}

// ‘진행 중’, ‘결재 중’처럼 완료도 시작 전도 아닌 글자는 그대로 보여 준다
export const stateOf = (v, cfg) => { const s = typeof v === 'string' ? v.trim() : ''; return !s || s === cfg.openVal || isDone(v, cfg) || s.length > 20 || /^(미완료|예정|대기|진행 ?전|시작 ?전|미제출|x|-|false)$/i.test(s) ? '' : s; };

/* ---------- 시트 행 → 할 일 ---------- */
export function rowsToItems(rows, merges, cfg) {
  const { cols } = cfg, out = [];
  const topOf = (r, c) => {
    const m = (merges || []).find(m => m.startColumnIndex <= c && c < m.endColumnIndex && m.startRowIndex <= r && r < m.endRowIndex);
    return m && m.endRowIndex - m.startRowIndex > 1 ? { r: m.startRowIndex, c: m.startColumnIndex } : null;
  };
  for (let i = cfg.headerRow; i < rows.length; i++) {
    const cell = f => cols[f] == null ? '' : rows[i][cols[f]] ?? '';
    const title = String(cell('title')).trim();
    if (!title) continue;
    const top = cols.date == null ? null : topOf(i, cols.date);
    const rawDate = top ? rows[top.r]?.[top.c] ?? '' : cell('date');
    const date = parseDate(rawDate, cfg.startYM);
    out.push({
      src: cfg.id, kind: 'sheet', row: i + 1, raw: snapshot(rows[i], cols), title, date,
      dateText: date ? '' : String(rawDate).trim(), dateMerged: !!top,
      time: parseTime(cell('time')), end: '', timeText: String(typeof cell('time') === 'string' ? cell('time') : '').trim(),
      owner: String(cell('owner')).trim(), memo: String(cell('memo')).trim(), cat: String(cell('cat')).trim(), dept: String(cell('dept')).trim(),
      done: isDone(cell('status'), cfg), state: stateOf(cell('status'), cfg), canDone: cols.status != null, canEdit: true, own: false,
    });
  }
  return out;
}
export const snapshot = (row, cols) => JSON.stringify(FIELDS.filter(f => f !== 'dept' || cols.dept != null).map(f => cols[f] == null ? null : row?.[cols[f]] ?? ''));

// 저장 직전, 다른 사람이 행을 옮겼는지 확인한다. 찾을 수 없으면 0
export function locateRow(rows, item, cols, headerRow) {
  if (snapshot(rows[item.row - 1], cols) === item.raw) return item.row;
  const hits = [];
  for (let i = headerRow; i < rows.length; i++) if (snapshot(rows[i], cols) === item.raw) hits.push(i + 1);
  return hits.length === 1 ? hits[0] : 0;
}

// 새 할 일을 적을 행. 아래쪽에 합계 같은 글이 있으면 insert=true
export function appendSpot(rows, cfg, n = 1) {
  let last = cfg.headerRow;
  for (let i = cfg.headerRow; i < rows.length; i++) if (String(rows[i][cfg.cols.title] ?? '').trim()) last = i + 1;
  const after = rows.slice(last, last + n);
  const mapped = new Set(FIELDS.filter(f => f !== 'status').map(f => cfg.cols[f]).filter(c => c != null));
  const busy = after.some(next => next.some((v, c) => (typeof v === 'string' && v.trim() !== '') || (mapped.has(c) && v !== '' && typeof v !== 'boolean')));
  return { row: last + 1, insert: busy };
}

const text = s => s === '' ? '' : "'" + s; // 수식으로 해석되지 않도록 글자로 고정
export function cellValue(field, value, cfg, rows, ownRow) {
  if (field === 'status') { const v = value ? cfg.doneVal : cfg.openVal; return /^(TRUE|FALSE)$/.test(v) ? v === 'TRUE' : text(v); }
  if (field === 'date') {
    if (!value) return '';
    const col = rows.slice(cfg.headerRow).map(r => r[cfg.cols.date]).filter(v => v !== undefined && v !== '');
    const own = ownRow ? rows[ownRow - 1]?.[cfg.cols.date] : undefined;
    if (typeof own === 'number') return value;
    const texts = col.filter(v => typeof v === 'string');
    if (typeof own === 'string' && own) { const f = formatLike(own, value); if (f) return text(f); }
    if (texts.length > col.length / 2) for (const t of texts.reverse()) { const f = formatLike(t, value); if (f) return text(f); }
    return value;
  }
  if (field === 'time') return value;
  return text(value);
}

/* ---------- 캘린더 ---------- */
// 캘린더에는 담당 칸이 없어 설명 첫 줄에 적는다. 이 앱이 만든 일정만 다시 담당으로 읽는다
export const joinDesc = (owner, memo) => [owner && '담당: ' + owner, memo].filter(Boolean).join('\n');
// 구글 캘린더 화면에서 고친 설명에는 줄바꿈과 링크가 HTML로 들어 있어 글자로 바꾼다
export const plainDesc = s => !/<\/?(br|a|p|b|i|u|ul|ol|li|span|div|strong|em|html-blob)\b[^>]*>|&(amp|lt|gt|quot|nbsp|#39);/i.test(s) ? s : s
  .replace(/<a\b[^>]*?href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (m, u, t) => { const x = t.replace(/<[^>]*>/g, '').trim(); return !x || x === u || u.startsWith('mailto:') ? x || u : `${x} ${u}`; })
  .replace(/<br\s*\/?>|<\/(p|div|li|ul|ol)>/gi, '\n').replace(/<\/?(a|p|b|i|u|ul|ol|li|span|div|strong|em|html-blob)\b[^>]*>/gi, '')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();
const splitDesc = (s, own) => { const m = own && s.match(/^담당: ([^\n]+)(?:\n([\s\S]*))?$/); return m ? { owner: m[1].trim(), memo: m[2] || '' } : { owner: '', memo: s }; };
export function eventToItem(ev, cal) {
  const timed = !!ev.start?.dateTime;
  const local = s => { const d = new Date(s); return { date: toISO(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` }; };
  const s = timed ? local(ev.start.dateTime) : { date: ev.start?.date || '', time: '' };
  const e = timed ? local(ev.end.dateTime) : null;
  const sum = ev.summary || '(제목 없음)';
  const lastDay = timed ? e.date : addDays(ev.end?.date || addDays(s.date, 1), -1);
  const canEdit = ['owner', 'writer'].includes(cal.accessRole) && (!ev.eventType || ev.eventType === 'default');
  const own = ev.extendedProperties?.private?.todohub === '1';
  return {
    src: 'cal:' + cal.id, kind: 'cal', eventId: ev.id, ev, title: sum.replace(/^✅\s*/, ''), date: s.date, dateText: '', time: s.time,
    end: e && e.date === s.date ? e.time : '', until: lastDay > s.date ? lastDay : '',
    ...splitDesc(plainDesc(ev.description || ''), own), cat: ev.extendedProperties?.private?.todohubCat || '', dept: ev.extendedProperties?.private?.todohubDept || '', done: /^✅/.test(sum),
    canDone: canEdit, canEdit, own,
  };
}
const plusHour = t => { const [h, m] = t.split(':').map(Number); return h >= 23 ? '23:59' : `${pad(h + 1)}:${pad(m)}`; };
export function eventTimes(f, tz, old) {
  if (!f.time) {
    const len = old?.start?.date ? Math.max(1, dayDiff(old.start.date, old.end.date)) : 1;
    return { start: { date: f.date, dateTime: null, timeZone: null }, end: { date: addDays(f.date, len), dateTime: null, timeZone: null } };
  }
  const start = `${f.date}T${f.time}:00`;
  let end;
  if (f.end && f.end > f.time) end = `${f.date}T${f.end}:00`;
  else if (old?.start?.dateTime && !f.end) {
    const e = new Date(new Date(start).getTime() + (new Date(old.end.dateTime) - new Date(old.start.dateTime)));
    end = `${toISO(e)}T${pad(e.getHours())}:${pad(e.getMinutes())}:00`;
  } else end = `${f.date}T${plusHour(f.time)}:00`;
  return { start: { dateTime: start, timeZone: tz, date: null }, end: { dateTime: end, timeZone: tz, date: null } };
}

/* ---------- 여러 곳의 같은 일 묶기 ---------- */
const norm = s => s.replace(/\s+/g, '').toLowerCase();
// 완료 체크는 앱 안에만 적는다(marks.js). ‘내 문서’로 켠 시트만 원본에도 적는다(state.js의 setDone). 원본에 이미 완료로 적힌 일(closed)도 완료로 본다
export function groupItems(items, marked = () => false) {
  const groups = [], index = new Map();
  for (const it of items) {
    const key = it.date && norm(it.title) + '|' + it.date;
    const g = key && (index.get(key) || []).find(g =>
      !g.items.some(x => x.src === it.src) && g.items.every(x => x.kind === 'cal' || it.kind === 'cal' || !x.owner || !it.owner || x.owner === it.owner));
    if (g) g.items.push(it);
    else {
      const n = { items: [it] }; groups.push(n);
      if (key) index.set(key, [...(index.get(key) || []), n]);
    }
  }
  return groups.map(({ items }) => {
    const pick = f => items.map(i => i[f]).find(Boolean) || '';
    const track = items.filter(i => i.canDone), nDone = track.filter(i => i.done).length, closed = track.length > 0 && nDone === track.length, done = closed || items.some(marked);
    return {
      plan: items.every(i => i.plan),
      id: items.map(i => i.src + '#' + (i.eventId || i.row)).join('+'), items,
      title: items[0].title, date: pick('date'), dateText: pick('dateText'), time: pick('time'), end: pick('end'), timeText: pick('timeText'),
      until: pick('until'), owner: items.find(i => i.kind === 'sheet' && i.owner)?.owner || pick('owner'), memo: pick('memo'), cat: pick('cat'), dept: pick('dept'),
      state: pick('state'), canDone: true, closed, done, partial: !done && nDone > 0,
      // 지난 일을 '밀린 업무'로 볼지: 완료 열이 있는 시트이거나 이 앱에서 넣은 일정일 때만
      tracked: items.some(i => i.own || (i.kind === 'sheet' && i.canDone)),
    };
  });
}
