// 공문·안내문·메시지의 글에서 할 일을 찾는다: 제출 기한, 행사 일시
import { toISO, dayDiff } from './core.js';
import { parseQuick } from './parse.js';
const pad = n => String(n).padStart(2, '0');
const WD = '(?:\\s*\\(?\\s*[월화수목금토일](?:요일)?\\s*\\)|\\s*[월화수목금토일]요일)';
const FULL = `(?<![\\d.\\-])(?:(?<y4>\\d{4})|['’‘]?(?<y2>\\d{2}))\\s*(?:년|[.\\/-])\\s*(?<fm>\\d{1,2})\\s*(?:월|[.\\/-])\\s*(?<fd>\\d{1,2})(?!\\d|\\s*[.-]\\s*\\d)\\s*(?:일|\\.)?${WD}?`;
const SHORT = `(?<![\\d.\\-/,])(?<m>\\d{1,2})\\s*(?<sep>월|[.\\/])\\s*(?<d>\\d{1,2})(?![\\d/%]|\\.\\d|\\s*(?:학년|반|교시|점|배|억|만|명|개|km|cm|kg|[~-]\\s*\\d+\\s*(?:학년|반)))\\s*(?<dot>일|\\.)?(?<wd>${WD})?`;
const DATE = new RegExp(`${FULL}|${SHORT}`, 'g');
const TIME = /(?:(오전|오후)\s*)?(\d{1,2})\s*(?::\s*([0-5]\d)|시(?!\s*간)(?:\s*(\d{1,2})\s*분|\s*(반))?)(?!\d)/g;
const BULLET = /^\s*(?:(?:\d{1,2}|[가-하])\s*[.)]\s+|(?:\d{1,2}|[가-하])\)\s*|[가-하]\.\s*|\(\s*(?:\d{1,2}|[가-하])\s*\)\s*|[①-⑳㉠-㉿]\s*|[-–—·•∙●○◦■□◆◇◈▶▷►※*ㅇo❍❏✓✔☞☑]+\s*)+/;
const SKIP = /^(?:수신|\(?경유|관련|시행|접수|전화|전송|우\s*\d|주소|발신|기안|협조자|검토|결재|붙임|첨부|끝\.)/, DOCNO = /(?:-\s*\d+\s*(?:호)?|제\s*\d+\s*호|개정|공포|법률|고시|훈령|예규|시행)\s*[,(\[]?\s*$/;
const DUE = /까지|기한|마감|제출|회신|신청|접수|등록|입력|보고|회수|납부|응답/, EVENT = /일시|일정|기간|날짜|일자|행사일|연수일|개최|운영일|때$/;
const PLACE = /^(?:장\s*소|곳)\s*[:：]?\s*(.{2,60})$/, PLAIN = /^(?:일\s*시|일\s*정|기\s*간|날\s*짜|일\s*자|행사\s*일\s*[시정]?|연수\s*일\s*[시정]?|운영\s*일\s*[시정]?|운영\s*기간|교육\s*일\s*시|시행\s*일\s*시|연수\s*기간|행사\s*기간|교육\s*기간|언제|때)$/;

const clean = s => s.replace(/[～∼〜˜]/g, '~').replace(/[．]/g, '.').replace(/[：]/g, ':').replace(/[（]/g, '(').replace(/[）]/g, ')').replace(/[․]/g, '·').replace(/[ \t\u00a0\u3000]+/g, ' ').trim();
const real = (y, m, d) => { const t = new Date(y, m - 1, d); return m >= 1 && m <= 12 && t.getMonth() === m - 1 && t.getDate() === d ? toISO(t) : ''; };
// 해가 없는 날짜는 공문을 보낸 날(없으면 오늘)에서 두 달 전부터 열 달 뒤 사이로 본다
const near = (m, d, base) => { const y = +base.slice(0, 4); return [y, y + 1, y - 1].map(x => real(x, m, d)).find(x => x && dayDiff(base, x) >= -60 && dayDiff(base, x) <= 305) || ''; };

function findDates(line, base) {
  const out = [];
  for (const m of line.matchAll(DATE)) {
    const g = m.groups, full = g.fm != null, after = line.slice(m.index + m[0].length), before = line.slice(0, m.index);
    // '3.5'처럼 소수일 수 있는 것은 날짜라는 표시가 있을 때만
    if (!full && g.sep !== '월' && !g.dot && !g.wd && !/^\s*(?:~|까지|부터|에\s|\()/.test(after) && !/[~:]\s*$/.test(before)) continue;
    const iso = full ? real(g.y4 ? +g.y4 : 2000 + +g.y2, +g.fm, +g.fd) : near(+g.m, +g.d, base);
    if (iso) out.push({ iso, full, at: m.index, end: m.index + m[0].length, before });
  }
  // '12. 7.(월)~11.(금)'처럼 달을 빼고 적은 끝 날짜
  for (const [i, x] of out.entries()) {
    const m = line.slice(x.end).match(new RegExp(`^[^~\\d]{0,6}~\\s*(\\d{1,2})\\s*(?:일|\\.)?\\s*${WD}`)) || line.slice(x.end).match(/^\s*~\s*(\d{1,2})일/);
    if (!m || out[i + 1]?.at < x.end + m[0].length) continue;
    const iso = real(+x.iso.slice(0, 4), +x.iso.slice(5, 7), +m[1]); if (iso > x.iso) { out.splice(i + 1, 0, { iso, full: x.full, at: x.end + m[0].search(/\d/), end: x.end + m[0].length, before: line.slice(0, x.end) + '~' }); break; }
  }
  return out;
}
function findTimes(s) {
  const out = []; let ap = '';
  for (const m of s.matchAll(TIME)) {
    let h = +m[2]; const mi = +(m[3] || m[4] || (m[5] ? 30 : 0)); ap = m[1] || (out.length ? ap : '');
    if (ap === '오후' && h < 12) h += 12; else if (ap === '오전' && h === 12) h = 0; else if (!ap && !m[3] && h >= 1 && h <= 6) h += 12;
    if (h < 24 && mi < 60) out.push(`${pad(h)}:${pad(mi)}`);
  }
  return out;
}
const polite = s => s.replace(/\s*(?:해\s*주시기\s*바랍니다|하여\s*주시기\s*바랍니다|바랍니다|부탁\s*드립니다|부탁\s*드려요|부탁해요|해\s*주세요|주세요|하시면\s*됩니다|입니다)[.!~^]*\s*$/, '');
const tidy = s => polite(s.replace(/\(\s*[~,]?\s*\)|\[\s*\]/g, ' ').replace(/\s+/g, ' ')).replace(/^[\s:,.~\-–)\]]+|[\s:,~\-–(\[]+$/g, '').replace(/^(?:까지|부터|에|은|는|로)\s+/, '').replace(/([가-힣]{2})(?:은|는)$/, '$1').replace(/보내$/, '보내기').trim();
const core = s => s.replace(/\s*(?:안내|알림|요청|협조|통보|송부|홍보|공고)(?:\s*(?:및|[,·])\s*(?:안내|알림|요청|협조|통보|송부|홍보))*\s*(?:\(.*\))?\s*$/, '').replace(/\s*(?:에\s*따른|관련)$/, '').trim() || s;

function findSubject(lines) {
  const i = lines.findIndex(l => /^제\s*목\s*[:：]?\s*\S/.test(l)); if (i < 0) return { subject: '', from: 0 };
  let s = lines[i].replace(/^제\s*목\s*[:：]?\s*/, '');
  if (s.length > 22 && lines[i + 1] && lines[i + 1].length < 40 && !BULLET.test(lines[i + 1]) && !SKIP.test(lines[i + 1]) && !/다\.?$|[:]/.test(lines[i + 1])) s += ' ' + lines[i + 1];
  return { subject: s.trim(), from: i + 1 };
}
// 결과: [{ title, date, time, end, memo, on }] on: 기한이나 일시가 분명해 미리 골라 둘 것
export function findTasks(text, today) {
  const lines = clean(String(text).replace(/\r/g, '\n').replace(/[ \t]*\n/g, '\n')).split('\n').map(clean).filter(Boolean), { subject, from } = findSubject(lines), out = [];
  const sent = lines.find(l => /^시행\s/.test(l)) || '', base = findDates(sent, today).find(d => d.full)?.iso || lines.flatMap(l => findDates(l, today)).find(d => d.full && Math.abs(dayDiff(d.iso, today)) < 400)?.iso || today;
  const place = lines.map(l => l.replace(BULLET, '').match(PLACE)?.[1]).find(Boolean) || '', about = core(subject);
  lines.forEach((raw, n) => {
    if (subject && n < from) return;
    const line = raw.replace(BULLET, '').trim(); if (SKIP.test(line)) return;
    let ds = findDates(line, base).filter(d => !DOCNO.test(d.before)); if (!ds.length) return;
    // 한 줄에 여러 날짜: '~'로 이어진 둘은 한 기간으로 묶는다
    for (let i = 0; i < ds.length; i++) {
      const a = ds[i], b = ds[i + 1], gap = b && line.slice(a.end, b.at), range = b && /~|부터/.test(gap) && gap.length < 24 && b.iso >= a.iso, last = range ? b : a; if (range) i++;
      const head = line.slice(i > (range ? 1 : 0) ? ds[i - (range ? 2 : 1)].end : 0, a.at), stop = ds[i + 1]?.at ?? line.length, tail = line.slice(last.end, stop);
      const label = tidy(head.split(/[,/]/).at(-1).replace(/[(\[]\s*~?\s*$/, '')).replace(/\s*[:]$/, ''), open = /~\s*$/.test(head), labeled = /:\s*~?\s*$/.test(head) || /^(?:\S+\s){0,3}\S{2,12}$/.test(label) && PLAIN.test(label);
      const due = open || /^\s*\)?\s*(?:\(?\s*(?:오전|오후)?\s*\d{1,2}\s*(?::\d\d|시)[^가-힣]*\)?\s*)?까지/.test(tail) || DUE.test(label) && !EVENT.test(label) || /(?:신청|접수|제출|등록|입력|모집|납부|응답)\s*(?:기간|일정|기한|마감)/.test(label), event = !due && (EVENT.test(label) || labeled);
      const date = due ? last.iso : a.iso, ts = findTimes(range ? line.slice(a.end, stop) : tail), time = (due ? ts.at(-1) : ts[0]) || '', end = !due && ts[1] > time ? ts[1] : '';
      const rest = tidy((i > 1 ? '' : line.slice(0, a.at).replace(/~\s*$/, '')) + ' ' + line.slice(last.end).replace(TIME, ' ').replace(/^\s*~\s*/, ' ').replace(/~\s*(?=[,)\s]|$)/g, ' ').replace(/^\s*\)?\s*까지/, ' '));
      let title;
      if (subject) {
        const verb = (label.match(/제출|회신|신청|접수|등록|입력|보고|회수|납부|응답/) || tail.match(/제출|회신|신청|접수|등록|입력|보고|회수|납부|응답/) || [''])[0];
        title = due ? (about.includes(verb) ? about : `${about} ${verb}`) : !label || PLAIN.test(label) || label.length > 25 ? about : `${label} (${about})`;
      } else title = rest && !PLAIN.test(rest) && !/^(?:제출|신청|접수)?\s*(?:기한|기간|마감)$/.test(rest) ? rest : tidy(lines.slice(0, n).reverse().find(l => !findDates(l, base).length && l.replace(BULLET, '').length > 3)?.replace(BULLET, '') || label || rest);
      title = tidy(title).slice(0, 120); if (!title) continue;
      const on = (due || event || !subject) && date >= today;
      if (out.some(x => x.title === title && x.date === date)) continue;
      out.push({ title, date, time, end, on, memo: [line.slice(0, 200), !due && place && !line.includes(place) && `장소: ${place}`].filter(Boolean).join(' / ') });
    }
  });
  // 날짜가 숫자로 없으면 '내일까지', '다음 주 금요일' 같은 말을 찾는다
  if (!out.length) for (const l of lines) { const p = parseQuick(l.replace(BULLET, '').replace(/[,.!?]/g, ' '), today); if (p.date && p.title) out.push({ title: tidy(p.title).slice(0, 120), date: p.date, time: p.time, end: p.end, memo: '', on: true }); }
  return { subject, tasks: out.sort((a, b) => b.on - a.on || a.date.localeCompare(b.date)).slice(0, 60) };
}
