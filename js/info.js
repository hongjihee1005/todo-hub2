// 메모 안의 장소·전화·링크를 알아보고 아이콘으로 보여 준다. 시트에 열을 더 만들지 않도록 메모에 한 줄씩 적어 둔다
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const P = {
  date: '<path d="M4 6h16v14H4zM4 10h16M8 3.5V7M16 3.5V7"/>', time: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.5V12l3 2"/>',
  owner: '<circle cx="12" cy="8" r="3.7"/><path d="M4.8 20c.5-4 3.3-6 7.2-6s6.7 2 7.2 6"/>', cat: '<path d="M4 4h7.500L20 12.5 12.5 20 4 11.500zM8.3 8.300h.01"/>',
  place: '<path d="M12 21c4.5-5 6.7-8.2 6.7-11.200a6.7 6.7 0 0 0-13.4 0C5.3 12.8 7.5 16 12 21z"/><circle cx="12" cy="9.8" r="2.3"/>',
  phone: '<path d="M6.5 3.800h3l1.5 4.4-2 1.500a11 11 0 0 0 5.3 5.300l1.5-2 4.4 1.500v3c0 1.5-1 2.5-2.5 2.500C10.5 19.5 4 13 4 6.300c0-1.5 1-2.5 2.5-2.500z"/>',
  url: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>',
  memo: '<path d="M5 6.500h14M5 12h14M5 17.500h8"/>',  roll: '<path d="M4.500 6.500l1.500 1.500L9 5M4.500 12.500L6 14l3-3M4.500 18.500L6 20l3-3M12 7h8M12 13h8M12 19h8"/>', repeat: '<path d="M5 11a6.5 6.5 0 0 1 11.500-3.500L19 10M19 5v5h-5M19 13a6.500 6.500 0 0 1-11.500 3.500L5 14M5 19v-5h5"/>', bell: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 21h4"/>', plus: '<path d="M12 5v14M5 12h14"/>', dept: '<path d="M4 20V9l8-5 8 5v11zM10 20v-5h4v5M8.500 11.500h.01M15.500 11.500h.01M12 9h.01"/>', done: '<circle cx="12" cy="12" r="8.2"/><path d="M8.300 12.300l2.600 2.600 5-5.300"/>', copy: '<path d="M9 8.500h10.500V20H9zM15 8.500V4H4.500v11.500H9"/>', move: '<path d="M4 6h16v14H4zM4 10h16M8 3.500V7M16 3.500V7M8.500 15h6.500M12.800 12.600l2.400 2.400-2.400 2.400"/>', edit: '<path d="M5 19l.8-3.800L15.500 5.500l3 3L8.800 18.200zM13.300 7.700l3 3"/>', paste: '<path d="M8.500 5.500H6V20h12V5.500h-2.500M9 4h6v3.500H9zM9 12h6M9 15.500h4"/>', trash: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l.8 12.500h8.400L17 7M10.500 10.500v5.500M13.500 10.500v5.500"/>', sms: '<path d="M4 5h16v11.500h-9L6.500 20v-3.500H4zM8.500 10.800h.01M12 10.800h.01M15.500 10.800h.01"/>', mail: '<path d="M3.5 6h17v12.5h-17zM3.5 7l8.500 6.500L20.5 7"/>', send: '<path d="M20 4L3.500 10.800l6.700 2.800L13 20.500zM20 4l-9.800 9.600"/>', camera: '<path d="M4 7.5h3.5L9 5h6l1.5 2.5H20v11H4z"/><circle cx="12" cy="12.8" r="3.3"/>', file: '<path d="M13.5 3H6.5v18h11V7zM13.5 3v4h4"/>', save: '<path d="M3.5 6h6l2 2.500h9V19h-17z"/>',
};
// 메뉴 단추: 그림과 짧은 이름
export const tab = (k, name) => `${pic(k)}<span>${name}</span>`;
export const pic = k => `<svg class="pic" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;
export const INFO = { place: '장소', phone: '전화', url: '링크', file: '파일', roll: '회수' };
// 회수표: ‘24명 중 미제출 3, 7’. 이름 없이 번호만 적는다
export const readRoll = s => { const m = String(s || '').match(/^(\d{1,3})명 중 미제출 (없음|[\d, ]+)$/), n = m && +m[1]; return n ? { n, left: m[2] === '없음' ? [] : [...new Set(m[2].split(',').map(Number))].filter(x => x >= 1 && x <= n) } : null; };
export const writeRoll = ({ n, left }) => `${n}명 중 미제출 ${left.length ? [...left].sort((a, b) => a - b).join(', ') : '없음'}`;
export const freshRoll = n => ({ n, left: Array.from({ length: n }, (_, i) => i + 1) });
const PHONE = /(?<![\d-])(?:0\d{1,2}[-.) ]\s?\d{3,4}[-. ]\d{4}|1[5-9]\d\d-\d{4})(?![\d-])/, URLS = /(?:https?:\/\/|www\.)[^\s<>"'‘’“”]+/i;
// 줄표 없이 쓴 휴대전화 번호도 전화로 본다
const BARE = /(?<![\d-])01[016789]\d{7,8}(?![\d-])/;
export const findPhone = s => s.match(PHONE)?.[0].replace(/[.) ]+/g, '-') || s.match(BARE)?.[0].replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3') || '';
// 전화 칸에 적은 것은 줄표가 없거나 대표 번호, 국가 번호여도 건다
export const dial = s => { const t = findPhone(String(s || '')); if (t) return t.replace(/\D/g, ''); const m = String(s || '').match(/\+?\d[\d\s().-]{6,}\d/); if (!m) return ''; const n = m[0].replace(/\D/g, ''); return n.length >= 8 && n.length <= 15 ? (m[0][0] === '+' ? '+' : '') + n : ''; };
// 웹 주소만 연다(javascript: 같은 것은 버린다)
export const safeUrl = s => { const t = String(s || '').trim().replace(/[)\].,]+$/, ''); if (!t || /\s/.test(t)) return ''; try { const u = new URL(/^https?:\/\//i.test(t) ? t : 'https://' + t); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') && !u.username ? u.href : ''; } catch { return ''; } };
export const findUrl = s => s.match(URLS)?.[0].replace(/[)\].,]+$/, '') || '';
// 고칠 때: 정해진 모양의 줄만 칸으로 나누고 나머지는 메모에 그대로 둔다
export function split(memo) {
  const out = { place: '', phone: '', url: '', file: '', roll: '' }, rest = [];
  for (const l of String(memo || '').split('\n')) { const m = l.match(/^(장소|전화|링크|파일|회수): (.+)$/), k = m && Object.keys(INFO).find(x => INFO[x] === m[1]); if (k && !out[k] && (k !== 'roll' || readRoll(m[2].trim()))) out[k] = m[2].trim(); else rest.push(l); }
  return { ...out, note: rest.join('\n') };
}
export const join = d => [...Object.keys(INFO).map(k => d[k]?.trim() && `${INFO[k]}: ${d[k].trim().replace(/\s*\n\s*/g, ' ')}`), d.note?.trim()].filter(Boolean).join('\n');
// 보여 줄 때: 다른 사람이 자유롭게 적은 글에서도 찾는다
export const infoOf = g => { const s = split(g.memo), all = `${g.title}\n${s.note}`; return { place: s.place, phone: findPhone(s.phone) || (dial(s.phone) && s.phone.trim()) || findPhone(all), url: safeUrl(s.url || findUrl(all)), file: safeUrl(s.file), roll: readRoll(s.roll) }; };
// 문자는 휴대전화 번호에만. 내용은 비워 둔다(업무 메모가 학부모에게 그대로 가지 않도록)
export const texts = s => { const n = dial(s); return /^(01[016789]\d{7,8}|\+821[016789]\d{7,8})$/.test(n) ? n : ''; };
export const actions = ({ phone, url, file }, name) => (phone ? `<a class="act" href="tel:${dial(phone)}" data-tel="${esc(phone)}" title="전화 ${esc(phone)}" aria-label="${esc(name)}, ${esc(phone)}에 전화">${pic('phone')}<span>전화</span></a>` : '') + (texts(phone) ? `<a class="act sms" href="sms:${texts(phone)}" title="문자 ${esc(phone)}" aria-label="${esc(name)}, ${esc(phone)}에 문자">${pic('sms')}<span>문자</span></a>` : '') + (url ? `<a class="act" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(url)}" aria-label="${esc(name)}, 링크 열기">${pic('url')}<span>링크</span></a>` : '') + (file ? `<a class="act" href="${esc(file)}" target="_blank" rel="noopener noreferrer" title="파일 열기" aria-label="${esc(name)}, 파일 열기">${pic('file')}<span>파일</span></a>` : '');
