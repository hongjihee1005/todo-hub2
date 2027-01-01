// 월별 계획표: 탭이 달마다 있고, 날짜 칸에는 '일'만, 한 칸에 여러 업무가 줄바꿈으로 적힌 표. 읽기만 한다
import { parseDate, addDays, weekday, guessCols } from './core.js';

const clean = v => String(v ?? '').replace(/\s/g, '');
const dayOf = v => { const m = clean(v).match(/^(\d{1,2})일?$/); return m && +m[1] >= 1 && +m[1] <= 31 ? +m[1] : 0; };
export const monthIn = s => { const m = String(s ?? '').match(/(?:^|\D)(1[0-2]|0?[1-9])\s*월/); return m ? +m[1] : 0; };
export const isMonthTab = name => /^\s*(1[0-2]|0?[1-9])\s*월\s*$/.test(name);

// 월별 계획표이면 { headerRow, day, wd, cols: [{ i, name, on }], month }, 아니면 null
export function planLayout(rows, tabName) {
  for (let r = 0; r < Math.min(rows.length, 12); r++) {
    const h = (rows[r] || []).map(clean), wd = h.indexOf('요일'), day = h.findIndex(x => x === '일' || (wd >= 0 && /^(날짜|일자)$/.test(x)));
    if (day < 0) continue;
    const month = monthIn(tabName) || monthIn(rows.slice(0, r).flat().join(' '));
    if (!month || rows.slice(r + 1).filter(x => dayOf(x[day])).length < 5) continue;
    const cols = h.map((name, i) => ({ i, name: String(rows[r][i] ?? '').replace(/\s+/g, ' ').trim() })).filter(c => c.name && c.i !== day && c.i !== wd)
      .map(c => { const k = guessCols([c.name]); return { ...c, on: k.owner == null && k.memo == null && k.status == null && k.time == null }; });
    if (cols.length) return { headerRow: r + 1, day, wd, cols, month };
  }
  return null;
}
// 연도: 적힌 요일과 가장 잘 맞는 해. 요일이 없으면 시작 달 기준
function yearOf(rows, p, startYM) {
  const [sy, sm] = startYM.split('-').map(Number), base = p.month >= sm ? sy : sy + 1;
  const fit = y => p.wd < 0 ? 0 : rows.slice(p.headerRow).filter(r => { const d = dayOf(r[p.day]), iso = d && parseDate(`${y}-${p.month}-${d}`, startYM); return iso && clean(r[p.wd])[0] === weekday(iso); }).length;
  return [base, base - 1, base + 1, base - 2, base + 2].reduce((a, y) => { const n = fit(y); return n > a.n ? { y, n } : a; }, { y: base, n: fit(base) }).y;
}
// 한 줄 → 제목, 시간, 끝나는 날, 괄호 속 내용. 예: 다면평가관리위원회(14:40, 교무실)
export function planLine(line, date) {
  const s = line.replace(/^\s*(?:[-•·∙○●▶▷■□*※]|\d{1,2}[.)](?=\s))\s*/, '').trim(), ts = [...s.matchAll(/(?<!\d)(\d{1,2}):([0-5]\d)/g)].filter(m => +m[1] < 24).map(m => m[1].padStart(2, '0') + ':' + m[2]);
  const time = ts[0] || '', last = ts.at(-1) || '', u = !time && s.match(/~\s*(\d{1,2})\s*[/.월]\s*(\d{1,2})/);
  let until = '';
  if (u) { const y = +date.slice(0, 4); until = [y, y + 1].map(x => parseDate(`${x}-${u[1]}-${u[2]}`, '2000-01')).find(d => d > date && d <= addDays(date, 100)) || ''; }
  const m = s.match(/^(.*\S)\s*\(([^()]*)\)$/), cut = m && /\d:\d\d|교시|~\s*\d{1,2}\s*[/.월]/.test(m[2]);
  return { title: cut ? m[1] : s, memo: cut ? m[2].trim() : '', time, end: last > time ? last : '', until };
}
export function planItems(rows, merges, cfg, tab) {
  const p = planLayout(rows, tab.name); if (!p) return [];
  const y = yearOf(rows, p, cfg.startYM), skip = cfg.plan?.skip, out = [];
  const use = p.cols.filter(c => skip ? !skip.includes(c.name) : c.on);
  for (let r = p.headerRow; r < rows.length; r++) {
    // 날짜 칸이 여러 줄에 걸쳐 병합돼 있으면 맨 윗줄의 날짜를 쓴다
    const m = (merges || []).find(m => m.startColumnIndex <= p.day && p.day < m.endColumnIndex && m.startRowIndex <= r && r < m.endRowIndex);
    const d = dayOf((rows[m ? m.startRowIndex : r] || [])[p.day]), date = d && parseDate(`${y}-${p.month}-${d}`, cfg.startYM); if (!date) continue;
    for (const c of use) {
      const cell = String(rows[r][c.i] ?? '').trim(); if (!cell) continue;
      // '행사' 칸은 좁아서 줄을 바꿔 쓰는 일이 많으므로 한 칸을 한 가지로 본다
      const lines = /행사/.test(c.name) ? [cell.replace(/\s*\n\s*/g, ' ')] : cell.split(/\n/);
      lines.forEach((line, n) => {
        const x = planLine(line, date); if (!x.title) return;
        out.push({ src: cfg.id, kind: 'sheet', plan: true, row: `${tab.gid}.${r + 1}.${c.i}.${n}`, raw: '', ...x, date, dateText: '', dateMerged: false, timeText: '', owner: '', cat: '', done: false, canDone: false, canEdit: false, own: false });
      });
    }
  }
  return out;
}
export const planTabs = (tabs, gid) => tabs.filter(t => t.gid === gid || (isMonthTab(t.name) && isMonthTab(tabs.find(x => x.gid === gid)?.name || '')));
