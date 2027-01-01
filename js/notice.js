// 공문·안내문·메시지의 글에서 할 일을 찾는다: 제출 기한, 행사 일시
import { findPhone, findUrl } from './info.js';
import { toISO, fromISO, addDays, weekday, dayDiff } from './core.js';
const pad = n => String(n).padStart(2, '0');
const WD = '(?:\\s*\\(?\\s*[월화수목금토일](?:요일)?\\s*\\)|\\s*[월화수목금토일]요일)';
const FULL = `(?<![\\d.\\-/])(?:(?<y4>\\d{4})|['’‘]?(?<y2>\\d{2}))\\s*(?:년|[.,\\/-])\\s*(?<fm>\\d{1,2})\\s*(?:월|[.,\\/-])\\s*(?<fd>\\d{1,2})(?!\\d|\\s*[.-]\\s*\\d|/\\d)\\s*(?:일|\\.)?${WD}?`;
const SHORT = `(?<![\\d.\\-/,])(?<m>\\d{1,2})\\s*(?<sep>월|[.\\/-])\\s*(?<d>\\d{1,2})(?![\\d/%]|\\.\\d|\\s*(?:학년|반|교시|점|배|억|만|명|개|km|cm|kg|[~-]\\s*\\d+\\s*(?:학년|반)))\\s*(?<dot>일|\\.)?(?<wd>${WD})?`;
const DATE = new RegExp(`${FULL}|${SHORT}`, 'g');
const TIME = /(?:(오전|오후)\s*)?(\d{1,2})\s*(?::\s*([0-5]\d)|시(?!\s*간)(?:\s*(\d{1,2})\s*분|\s*(반))?)(?!\d)/g;
const BULLET = /^\s*(?:(?:\d{1,2}|[가-하])\s*[.)]\s+|(?:\d{1,2}|[가-하])\)\s*|[가-하]\.\s*|\(\s*(?:\d{1,2}|[가-하])\s*\)\s*|[①-⑳㉠-㉿]\s*|[-–—·•∙●○◦■□◆◇◈▶▷►※*ㅇo❍❏✓✔☞☑]+\s*)+/;
const SKIP = /^(?:수신|\(?경유|관련|시행|접수|전화|전송|우\s*\d|주소|발신|기안|협조자|검토|결재|붙임|첨부|끝\.)/, DOCNO = /(?:-\s*\d+\s*(?:호)?|제\s*\d+\s*호|개정|공포|법률|고시|훈령|예규|시행)\s*[,(\[]?\s*$/;
const DUE = /까지|기한|마감|제출|회신|신청|접수|등록|입력|보고|회수|납부|응답/, EVENT = /일시|일정|기간|날짜|일자|행사일|연수일|개최|운영일|때$/;
const PLACE = /^(?:장\s*소|곳)\s*[:：]?\s*(.{2,60})$/, PLAIN = /^(?:일\s*시|일\s*정|기\s*간|날\s*짜|일\s*자|행사\s*일\s*[시정]?|연수\s*일\s*[시정]?|운영\s*일\s*[시정]?|운영\s*기간|교육\s*일\s*시|시행\s*일\s*시|연수\s*기간|행사\s*기간|교육\s*기간|언제|때)$/;

const clean = s => s.replace(/[０-９．／：（）～－]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[～∼〜˜]/g, '~').replace(/[．]/g, '.').replace(/[：]/g, ':').replace(/[（]/g, '(').replace(/[）]/g, ')').replace(/[․]/g, '·').replace(/[ \t\u00a0\u3000]+/g, ' ').trim();
const real = (y, m, d) => { const t = new Date(y, m - 1, d); return m >= 1 && m <= 12 && t.getMonth() === m - 1 && t.getDate() === d ? toISO(t) : ''; };
// 해가 없는 날짜는 공문을 보낸 날(없으면 오늘)에서 두 달 전부터 열 달 뒤 사이로 본다
const near = (m, d, base) => { const y = +base.slice(0, 4); return [y, y + 1, y - 1].map(x => real(x, m, d)).find(x => x && dayDiff(base, x) >= -60 && dayDiff(base, x) <= 305) || ''; };

// 여러 가지로 적은 날짜와 시각을 한 가지 모양으로 바꾼다
const HAN = { 日: '일', 月: '월', 火: '화', 水: '수', 木: '목', 金: '금', 土: '토' }, MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const dot = iso => iso && `${iso.slice(0, 4)}. ${+iso.slice(5, 7)}. ${+iso.slice(8)}.`;
function unify(s, base) {
  const near2 = y => Math.abs(y - +base.slice(0, 4)) <= 3;
  return s.replace(/[[(（]\s*([日月火水木金土])\s*(?:曜日)?\s*[\])]/g, (m, d) => `(${HAN[d]})`).replace(/\[\s*([월화수목금토일])(?:요일)?\s*\]/g, '($1)').replace(/(\d{1,2}\s*[.\/월]\s*\d{1,2}\s*[일.]?)\s?([월화수목금토일])(?=\s|$|[,)~까])/g, (m, a, w) => w === '일' && /\d\s*$/.test(a) ? m : `${a}(${w})`)
    .replace(/\b(a\.?m\.?|p\.?m\.?)\s*(?=\d)/gi, m => /^a/i.test(m) ? '오전 ' : '오후 ').replace(/(\d{1,2}(?::\d\d)?)\s*(a\.?m\.?|p\.?m\.?)(?![a-z])/gi, (m, t, x) => (/^a/i.test(x) ? '오전 ' : '오후 ') + (t.includes(':') ? t : t + '시')).replace(/年\s*/g, '년 ').replace(/(\d)\s*月\s*/g, '$1월 ').replace(/(\d)\s*日/g, '$1일').replace(/정오/g, '오후 12시')
    .replace(/(?<!\d)([01]\d|2[0-3])([0-5]\d)\s*~\s*([01]\d|2[0-3])([0-5]\d)(?!\d)/g, (m, a, b, c, d) => c + d > a + b && !(a + b === '2026' || c + d === '2027') ? `${a}:${b}~${c}:${d}` : m)
    .replace(/(?<![\d-])(20\d\d)(\d\d)(\d\d)(?![\d-])/g, (m, y, a, b) => near2(+y) && dot(real(+y, +a, +b)) || m)
    .replace(/(?<![\d.])(20\d\d)\s*\.\s*([01]\d)\s?([0-3]\d)(?![\d.])/g, (m, y, a, b) => dot(real(+y, +a, +b)) || m) // 사진에서 점이 빠진 2027.0111
    .replace(/((?:기한|기간|일시|일자|날짜|마감|마감일|제출일)\s*:?\s*~?\s*)(\d\d)(\d\d)(\d\d)(?!\d)/g, (m, h, y, a, b) => near2(2000 + +y) && real(2000 + +y, +a, +b) ? h + dot(real(2000 + +y, +a, +b)) : m)
    .replace(/(?<![a-z])([a-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*,?\s*(20\d\d))?(?![\d:])/gi, (m, a, d, y) => { const n = MON.indexOf(a.toLowerCase()) + 1; return n ? y ? `${y}. ${n}. ${d}.` : `${n}월 ${d}일` : m; })
    .replace(/(?<=\d\s*[.일]?|\))\s*[-–—―]\s*(?=(?:20\d\d\s*[.년]\s*)?\d{1,2}\s*[.월\/]\s*\d{1,2}\s*(?:[.일(]|$))/g, ' ~ ');
}
// '내일', '다음 주 월요일', '이번 달 말', '오는 24일'을 실제 날짜로 바꾼다. 날짜가 숫자로 적힌 줄에는 쓰지 않는다
function relative(s, t) {
  const B = '(?<![가-힣\\d])', E = '(?=까지|부터|에|중|\\s|$|[,(])', monday = addDays(t, -((fromISO(t).getDay() + 6) % 7)), WK = '월화수목금토일', [y, mo] = t.split('-').map(Number), last = (a, b) => toISO(new Date(a, b, 0));
  const by = [
    [`(오늘|금일|내일|명일|익일|모레|글피)`, m => addDays(t, { 오늘: 0, 금일: 0, 내일: 1, 명일: 1, 익일: 1, 모레: 2, 글피: 3 }[m[1]])],
    [`(이번|금|다음|차|다다음)\\s*주\\s*\\(?([월화수목금토일])(?:요일)?\\)?`, m => addDays(monday, { 이번: 0, 금: 0, 다음: 7, 차: 7, 다다음: 14 }[m[1]] + WK.indexOf(m[2]))],
    [`(?:(이번|금|다음|내)\\s*달|(금|당|익|차)월)\\s*(?:(말일?)|(\\d{1,2})일)`, m => { const n = mo + (/다음|내|익|차/.test(m[1] || m[2]) ? 1 : 0), a = y + (n > 12), b = (n - 1) % 12 + 1; return m[3] ? last(a, b) : real(a, b, +m[4]); }],
    [`(\\d{1,2})월\\s*말일?`, m => +m[1] <= 12 && last(+m[1] >= mo ? y : y + 1, +m[1])], [`월\\s*말`, () => last(y, mo)],
    [`(\\d{1,3})일\\s*(?:뒤|후|이내)`, m => /(?:후|뒤|부터|날로|전)\s*$/.test(s.slice(0, m.index)) ? '' : addDays(t, +m[1])],
    [`(?:오는\\s*)?(\\d{1,2})일\\s*(?:\\(?([월화수목금토일])(?:요일)?\\)|([월화수목금토일])요일)?`, m => { if (!/^오는/.test(m[0]) && !m[2] && !m[3] && !/^까지/.test(s.slice(m.index + m[0].length))) return ''; const w = m[2] || m[3]; for (let k = 0; k < 3; k++) { const n = mo + k, d = real(y + (n > 12), (n - 1) % 12 + 1, +m[1]); if (d >= t && (!w || weekday(d) === w)) return d; } return ''; }],
    [`(?<!매주\\s*)([월화수목금토일])요일`, m => addDays(t, (WK.indexOf(m[1]) - (fromISO(t).getDay() + 6) % 7 + 7) % 7)],
  ];
  for (const [re, f] of by) { const m = s.match(new RegExp(B + re + E)); const d = m && f(m); if (d) return s.slice(0, m.index) + dot(d) + s.slice(m.index + m[0].length); }
  return s;
}
const NUMERIC = /평균|점수|비율|금액|예산|단가|학점|평점|배점|버전|온도|무게|비용|사업비/;
function findDates(line, base) {
  const out = [];
  for (const m of line.matchAll(DATE)) {
    const g = m.groups, full = g.fm != null, after = line.slice(m.index + m[0].length), before = line.slice(0, m.index);
    // '3.5'처럼 소수일 수 있는 것은 날짜라는 표시가 있을 때만
    let weak = false;
    if (!full && g.sep === '-' && !g.wd) continue;
    if (!full && g.sep !== '월' && !g.dot && !g.wd && !/^\s*(?:~|까지|부터|에\s|한\s|限)/.test(after)) {
      if (/^\s*(?:이상|이하|정도|수준|가량|미만|초과|쪽|페이지|지점|로\s)/.test(after) || NUMERIC.test(before)) continue;
      if (g.sep === '/' ? !/(?:^|[\s(\[~:,])$/.test(before) || !(/\s$/.test(m[0]) || /^(?:$|[\s)\],])/.test(after)) || /^\s*\d+\.\d/.test(after) : !/[~:]\s*$/.test(before)) { if (g.sep === '.' && /^\s*$/.test(before) && /^\s*[가-힣]/.test(after) && /제출|회신|신청|보고|회의|연수|마감/.test(after)) weak = true; else continue; }
    }
    if (/^\s*(?:시행|개정|공포|제정|기준|현재)\s*[)\]]/.test(after)) continue;
    const iso = full ? real(g.y4 ? +g.y4 : 2000 + +g.y2, +g.fm, +g.fd) : near(+g.m, +g.d, out.findLast(x => x.full)?.iso || base); // 해는 같은 줄 앞 날짜를 따른다
    if (full && !g.y4 && Math.abs(2000 + +g.y2 - +base.slice(0, 4)) > 5) continue;
    const said = m[0].match(/\(?\s*([월화수목금토일])(?:요일)?\s*\)?\s*$/)?.[1], wd = said && !/[월일]\s*$/.test(m[0]) || /[()]|요일/.test(m[0].slice(-4)) ? said : '';
    if (g.sep === '-' && (!wd || weekday(iso || base) !== wd)) continue;
    if (iso) out.push({ iso, full, weak, wd, at: m.index, end: m.index + m[0].length, before });
  }
  // '12. 7.(월)~11.(금)'처럼 달을 빼고 적은 끝 날짜
  for (const [i, x] of out.entries()) {
    const m = line.slice(x.end).match(new RegExp(`^[^~\\d]{0,6}~\\s*(\\d{1,2})\\s*(?:일|\\.)?\\s*${WD}`)) || line.slice(x.end).match(/^\s*~\s*(\d{1,2})일/) || (/[\/월]/.test(line.slice(x.at, x.end)) && line.slice(x.end).match(/^\s*~\s*(\d{1,2})(?=\s|$|[,)까])/));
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
const WDS = /[월화수목금토일]요일|\([월화수목금토일]\)|까지|부터/g;
const polite = s => s.replace(/\s*(?:해\s*주시기\s*바랍니다|하여\s*주시기\s*바랍니다|바랍니다|부탁\s*드립니다|부탁\s*드려요|부탁해요|해\s*주세요|주세요|하시면\s*됩니다|입니다)[.!~^]*\s*$/, '');
const tidy = s => polite(s.replace(/\s+([,)])/g, '$1').replace(/(?:^|\s)(?:by|due|until|on)\s*:?\s*$/i, '').replace(/^(?:due|by)\s*:?\s+/i, '').replace(/,\s*(?=,)/g, '').replace(/\(\s*[~,]?\s*\)|\[\s*\]/g, ' ').replace(/\s+/g, ' ')).replace(/^[\s:,.~\-–)\]]+|[\s:,~\-–(\[]+$/g, '').replace(/^(?:까지|부터|에|은|는|로)\s+/, '').replace(/([가-힣]{2})(?:은|는)$/, '$1').replace(/보내$/, '보내기').trim();
const core = s => s.replace(/\s*(?:안내|알림|요청|협조|통보|송부|홍보|공고)(?:\s*(?:및|[,·])\s*(?:안내|알림|요청|협조|통보|송부|홍보))*\s*(?:\(.*\))?\s*$/, '').replace(/\s*(?:에\s*따른|관련)$/, '').trim() || s;

function findSubject(lines) {
  const i = lines.findIndex(l => /^제\s*목\s*[:：]?\s*\S/.test(l)); if (i < 0) return { subject: '', from: 0 };
  let s = lines[i].replace(/^제\s*목\s*[:：]?\s*/, '');
  if (s.length > 22 && lines[i + 1] && lines[i + 1].length < 40 && !BULLET.test(lines[i + 1]) && !SKIP.test(lines[i + 1]) && !/다\.?$|[:]/.test(lines[i + 1])) s += ' ' + lines[i + 1];
  return { subject: s.trim(), from: i + 1 };
}
// 결과: [{ title, date, time, end, memo, on }] on: 기한이나 일시가 분명해 미리 골라 둘 것
export function findTasks(text, today) {
  const lines = clean(String(text).replace(/\r/g, '\n').replace(/[ \t]*\n/g, '\n')).split('\n').map(clean).filter(Boolean)
    // 줄이 바뀌며 끊긴 날짜와, 이름표만 있는 줄을 다음 줄과 잇는다
    .reduce((o, l) => { const p = o.at(-1) || ''; if (/(?:^|\D)\d{4}\.\s*(?:\d{1,2}\.)?$/.test(p) && /^\d{1,2}\s*\./.test(l) || /(?:기한|기간|일시|마감일?|일자|날짜)\s*:?$/.test(p) && p.length < 24 && /^~?\s*(?:\d{4}|['’‘]?\d{2}|\d{1,2})\s*[.\/년월-]\s*\d/.test(l)) o[o.length - 1] += ' ' + l; else o.push(l); return o; }, []), { subject, from } = findSubject(lines), out = [];
  const sent = lines.find(l => /^시행\s/.test(l)) || '', base = findDates(sent, today).find(d => d.full)?.iso || lines.flatMap(l => findDates(l, today)).find(d => d.full && Math.abs(dayDiff(d.iso, today)) < 400)?.iso || today;
  const place = lines.map(l => l.replace(BULLET, '').match(PLACE)?.[1]).find(Boolean) || '', about = core(subject);
  // 문의 전화와 누리집 주소: 공문 맨 아래 기관 주소 줄의 것은 전화만, 다른 곳에 없을 때 쓴다
  const foot = l => /^(?:우\s*\d|주소|전화)|전송|팩스/.test(l), phone = findPhone(lines.find(l => /문의|담당|연락/.test(l) && !foot(l) && findPhone(l)) || lines.find(l => !foot(l) && findPhone(l)) || lines.find(findPhone) || ''), url = findUrl(lines.find(l => !foot(l) && findUrl(l)) || '');
  lines.forEach((raw, n) => {
    if (subject && n < from) return;
    const text = raw.replace(BULLET, '').trim(); if (SKIP.test(text)) return;
    let line = unify(text, base); if (!subject && !findDates(line, base).length) line = relative(line, today);
    let ds = findDates(line, base).filter(d => !DOCNO.test(d.before)); if (!ds.length) return;
    // 한 줄에 여러 날짜: '~'로 이어진 둘은 한 기간으로 묶는다
    for (let i = 0; i < ds.length; i++) {
      const a = ds[i], b = ds[i + 1], gap = b && line.slice(a.end, b.at), range = b && /~|부터/.test(gap) && gap.length < 24 && b.iso >= a.iso, last = range ? b : a; if (range) i++;
      const head = line.slice(i > (range ? 1 : 0) ? ds[i - (range ? 2 : 1)].end : 0, a.at), stop = ds[i + 1]?.at ?? line.length, tail = line.slice(last.end, stop);
      const label = tidy(head.split(/[,/]/).at(-1).replace(/[(\[]\s*~?\s*$/, '')).replace(/\s*[:]$/, ''), open = /~\s*$/.test(head), labeled = /:\s*~?\s*$/.test(head) || /^(?:\S+\s){0,3}\S{2,12}$/.test(label) && PLAIN.test(label);
      const due = open || /^\s*\)?\s*(?:\(?\s*(?:오전|오후)?\s*\d{1,2}\s*(?::\d\d|시)[^가-힣]*\)?\s*)?까지/.test(tail) || DUE.test(label) && !EVENT.test(label) || /(?:신청|접수|제출|등록|입력|모집|납부|응답)\s*(?:기간|일정|기한|마감)/.test(label), event = !due && (EVENT.test(label) || labeled);
      const date = due ? last.iso : a.iso, ts = findTimes(range ? line.slice(a.end, stop) : tail), time = (due ? ts.at(-1) : ts[0]) || '', end = !due && ts[1] > time ? ts[1] : '';
      // 날짜마다 할 일이 따로 적힌 줄은 그 날짜가 든 마디만 본다
      const many = ds.length > (range ? 2 : 1), cut = many && !subject && /[가-힣]{2}/.test(head.replace(WDS, '') + tail.replace(WDS, '')) && line.split(/[,;/]\s|\s\/\s/).length > 1 ? (() => { const x = Math.max(...[...line.slice(0, a.at).matchAll(/[,;]\s|\s\/\s/g)].map(m => m.index + m[0].length), 0), y = line.slice(last.end).search(/[,;]\s|\s\/\s/); return [x, y < 0 ? line.length : last.end + y]; })() : [0, line.length];
      const piece = many && tidy((line.slice(cut[0], a.at) + ' ' + line.slice(last.end, cut[1])).replace(TIME, ' ').replace(/까지/g, ' '));
      let rest = piece && /[가-힣]{2}/.test(piece) && !findDates(piece, base).length ? piece : tidy((i > 1 ? '' : line.slice(0, a.at).replace(/~\s*$/, '')) + ' ' + line.slice(last.end).replace(TIME, ' ').replace(/^\s*~\s*/, ' ').replace(/~\s*(?=[,)\s]|$)/g, ' ').replace(/^\s*\)?\s*까지/, ' '));
      if (many && !subject && rest !== piece) for (const d of findDates(rest, base).reverse()) rest = tidy(rest.slice(0, d.at) + ' ' + rest.slice(d.end));
      let title;
      if (subject) {
        const verb = (label.match(/제출|회신|신청|접수|등록|입력|보고|회수|납부|응답/) || tail.match(/제출|회신|신청|접수|등록|입력|보고|회수|납부|응답/) || [''])[0];
        title = due ? (about.includes(verb) ? about : `${about} ${verb}`) : !label || PLAIN.test(label) || label.length > 25 ? about : `${label} (${about})`;
      } else title = rest && !PLAIN.test(rest) && !/^(?:제출|신청|접수)?\s*(?:기한|기간|마감)$/.test(rest) ? rest : tidy(lines.slice(0, n).reverse().find(l => !findDates(l, base).length && l.replace(BULLET, '').length > 3)?.replace(BULLET, '') || label || rest);
      title = tidy(title).slice(0, 120); if (!title) continue;
      const odd = [a, last].find(d => d.wd && weekday(d.iso) !== d.wd), on = (due || event || !subject) && date >= today && !a.weak && !odd;
      if (out.some(x => x.title === title && x.date === date)) continue;
      out.push({ title, date, time, end, on, warn: odd ? `적힌 요일은 ‘${odd.wd}’인데 이 날짜는 ‘${weekday(odd.iso)}’요일입니다. 원본을 확인해 주세요.` : '', place: due ? '' : place, phone: findPhone(text) || phone, url: findUrl(text) || url, memo: text.slice(0, 200) });
    }
  });
  // 결과 보고의 ‘관련’ 칸과 원문 찾기에 쓰도록 공문 제목과 문서번호를 남긴다
  const no = sent.match(/^시행\s*:?\s*([^()]*?-\s*\d+)/)?.[1].replace(/\s*-\s*/, '-').trim() || '', day = findDates(sent, today).find(d => d.full)?.iso;
  const doc = subject && `공문: ${subject}${no ? ` (${[no, day && dot(day)].filter(Boolean).join(', ')})` : ''}`;
  return { subject, about: tidy(about).slice(0, 120), doc, tasks: out.sort((a, b) => b.on - a.on || a.date.localeCompare(b.date)).slice(0, 60) };
}
