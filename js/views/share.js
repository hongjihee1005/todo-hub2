// 업무를 메신저나 회의 자료에 붙여 넣을 글로 만든다
import { S, today, sourceOf, owners, catOf, people, byTime, ensureRange, persist } from '../state.js';
import { store } from '../store.js';
import { addDays, fromISO, dayDiff, span12, weekday } from '../core.js';
import { $, $$, esc, toast, openDialog, closeDialog, dlgHead } from '../ui.js';
import { tab } from '../info.js';

const short = d => `${+d.slice(5, 7)}/${+d.slice(8)}(${weekday(d)})`;
// by: owner | day | cat. past: 이미 한 일만. who: 한 사람 것만
export function weekText(groups, { from, to, now, by = 'owner', done = false, past = false, who = '', head = '업무' }) {
  const live = !past && from <= now && now <= to, mine = g => !who || owners(g).includes(who), keep = g => past ? g.done || !g.tracked : done || !g.done;
  const xs = groups.filter(g => g.date && mine(g) && keep(g) && ((g.date <= to && (g.until || g.date) >= from) || (live && g.tracked && !g.done && !g.until && g.date < from)))
    .sort((a, b) => a.date.localeCompare(b.date) || byTime(a, b));
  const keys = g => by === 'owner' ? (who ? [who] : owners(g).length ? owners(g) : ['담당 없음']) : by === 'cat' ? [catOf(g)] : [g.date < from && !g.until ? '밀린 일' : short(g.date < from ? from : g.date)], parts = new Map();
  for (const g of xs) for (const k of keys(g)) parts.set(k, [...(parts.get(k) || []), g]);
  const line = g => { const late = live && g.tracked && !g.done && !g.until && g.date < now ? dayDiff(g.date, now) : 0;
    return '- ' + [(by !== 'day' || (late && g.date < from)) && short(g.date) + (g.until ? `~${short(g.until)}` : ''), g.time ? span12(g.time, g.end) : g.timeText, g.title, by !== 'owner' && owners(g).length && `(${owners(g).join(', ')})`, g.done ? !past && '(완료)' : g.state && `(${g.state})`, late && `(${late}일 지남)`].filter(Boolean).join(' '); };
  const order = [...parts].sort(([a], [b]) => by === 'day' ? 0 : (a === '담당 없음') - (b === '담당 없음') || a.localeCompare(b, 'ko'));
  return [`[${short(from)}~${short(to)} ${head}]`, ...order.map(([k, gs]) => `\n■ ${k}\n${gs.map(line).join('\n')}`)].join('\n') + (xs.length ? '' : `\n${past ? '한 일이' : '할 일이'} 없습니다.`);
}
let memory = store.get('shareSrc', {}); // 넣을 곳은 고른 대로 기억한다
export function openShare() {
  const w0 = addDays(S.calDay, -fromISO(S.calDay).getDay()), w1 = addDays(w0, 6), t = today(), now = w0 <= t && t <= w1, sheets = S.sheets.length > 0;
  const srcs = () => [...new Set(S.groups.flatMap(g => g.items.map(i => i.src)))], isOn = s => memory[s] ?? !(sheets && sourceOf(s).kind === 'cal');
  let by = 'owner', span = 'week', drawn = '', put = '';
  const el = openDialog(`${dlgHead('업무 복사')}<form class="share"><div class="line two"><select id="s-span" aria-label="기간"><option value="week">${now ? '이번 주' : '고른 주'}</option><option value="both">${now ? '지난주와 이번 주' : '앞 주와 고른 주'}</option><option value="own">기간 고르기</option></select><select id="s-who" aria-label="담당"><option value="">모든 담당</option>${people().map(n => `<option>${esc(n)}</option>`).join('')}</select></div>
    <p class="line" id="s-dates" hidden><input type="date" id="s-from" aria-label="시작 날짜" value="${t.slice(0, 7)}-01"><span>~</span><input type="date" id="s-to" aria-label="끝 날짜" value="${t}"></p>
    <div class="line"><div class="seg" role="group" aria-label="묶는 기준"><button type="button" data-by="owner">담당자별</button><button type="button" data-by="day">날짜별</button><button type="button" data-by="cat">분류별</button></div><label class="check"><input type="checkbox" id="s-done"><span>완료한 일도</span></label></div>
    <fieldset><legend>넣을 곳</legend><p class="sub">고른 대로 기억합니다.${sheets ? ' 캘린더에는 개인 일정이 있을 수 있으니 확인하고 켜세요.' : ''}</p><div id="s-src"></div></fieldset>
    <textarea id="s-text" rows="12" aria-label="복사할 글. 고쳐 쓸 수 있습니다"></textarea><p class="msg bad" role="alert"></p><div class="two-btn"><p class="miss" role="status" hidden><span></span><button type="button"></button></p><button class="btn main">복사</button>${mailTag('s-mail', 'btn')}</div></form>`);
  const fm = $('form', el);
  const draw = () => {
    const all = srcs(); if (drawn !== all.join()) { drawn = all.join(); $('#s-src').innerHTML = all.map(s => `<label class="check"><input type="checkbox" name="src" value="${esc(s)}" ${isOn(s) ? 'checked' : ''}><span>${esc(sourceOf(s).name)}</span></label>`).join(''); }
    const on = new Set($$('[name=src]:checked', el).map(x => x.value)), gs = S.groups.filter(g => g.items.some(i => on.has(i.src))), o = { now: t, by, who: $('#s-who').value, done: $('#s-done').checked };
    $('#s-dates').hidden = span !== 'own'; $('#s-done').closest('label').hidden = span === 'both';
    const a = $('#s-from').value, b = $('#s-to').value, wrong = span === 'own' && !(a && b && a <= b); $('.msg', el).textContent = wrong ? '끝 날짜를 시작 날짜보다 뒤로 골라 주세요.' : '';
    const write = (gs, o) => span === 'own' ? weekText(gs, { ...o, from: a, to: b }) : (span === 'both' ? weekText(gs, { ...o, from: addDays(w0, -7), to: addDays(w0, -1), past: true, head: '한 일' }) + '\n\n' : '') + weekText(gs, { ...o, done: span === 'week' && o.done, from: w0, to: w1, head: span === 'both' ? '할 일' : '업무' });
    $('#s-text').value = wrong ? '' : write(gs, o);
    // 꺼 둔 캘린더에 이 기간의 일이 있으면 몇 건이 빠졌는지 알린다. 하나뿐이면 바로 넣고, 여럿이면 고르게 한다
    const count = set => wrong ? 0 : (write(S.groups.filter(g => g.items.some(i => set.has(i.src))), { ...o, by: 'day' }).match(/^- /gm) || []).length, base = count(on);
    const off = all.filter(s => sourceOf(s).kind === 'cal' && !on.has(s) && count(new Set([...on, s])) > base), n = off.length && count(new Set([...on, ...off])) - base;
    if (put && !on.has(put)) put = ''; const k = put && base - count(new Set([...on].filter(s => s !== put))), m = $('.miss', el), mb = $('button', m); m.hidden = !n && !k;
    if (n) { $('span', m).textContent = `${off.length > 1 ? '캘린더' : sourceOf(off[0]).name}의 일 ${n}건은 빠져 있습니다`; mb.textContent = off.length > 1 ? '고르기' : '넣기'; mb.dataset.do = off.length > 1 ? 'pick' : 'in'; mb.dataset.src = off[0]; }
    else if (k) { $('span', m).textContent = `${sourceOf(put).name}의 일 ${k}건을 넣었습니다`; mb.textContent = '빼기'; mb.dataset.do = 'out'; mb.dataset.src = put; }
    $$('[data-by]', el).forEach(x => x.setAttribute('aria-pressed', x.dataset.by === by));
  };
  // 아직 안 불러온 기간이면 불러온 뒤 다시 쓴다
  const reach = async () => { const a = span === 'own' ? $('#s-from').value : addDays(w0, -7), b = span === 'own' ? $('#s-to').value : w1; if (!a || !b || a > b || (a >= S.from && b < S.to)) return draw(); if (dayDiff(a, b) > 800) return void ($('.msg', el).textContent = '기간은 2년 안으로 골라 주세요.'); $('#s-text').value = '불러오는 중입니다.'; $('.main', el).disabled = true; await ensureRange(a, addDays(b, 1)); if (fm.isConnected) { $('.main', el).disabled = false; draw(); } };
  // 이 줄의 단추로 넣은 것은 이번에만 넣는다. 늘 넣으려면 위의 ‘넣을 곳’에서 켠다
  $('.miss button', el).onclick = e => {
    const { do: act, src } = e.currentTarget.dataset, x = $$('[name=src]', el).find(y => y.value === src); if (!x) return;
    if (act === 'pick') { $$('[name=src]', el).forEach(y => y.closest('label').classList.toggle('look', !y.checked && sourceOf(y.value).kind === 'cal')); $('#s-src').scrollIntoView({ block: 'center' }); return x.focus({ preventScroll: true }); }
    x.checked = act === 'in'; put = act === 'in' ? src : ''; draw();
  };
  $('.seg', el).onclick = e => { if (e.target.dataset.by) { by = e.target.dataset.by; draw(); } };
  fm.onchange = e => {
    if (e.target.id === 's-text') return; if (e.target.name === 'src') { memory = { ...memory, [e.target.value]: e.target.checked }; persist('shareSrc', memory); }
    if (e.target.id === 's-span') { span = e.target.value; $('#s-done').checked = span === 'own'; }
    ['s-span', 's-from', 's-to'].includes(e.target.id) ? reach() : draw();
  };
  $('#s-mail').onclick = e => { const t = $('#s-text').value; if (!t || $('.main', el).disabled) return e.preventDefault(); fillMail(e.currentTarget, t.match(/^\[(.+)\]/)?.[1] || '업무', t); };
  fm.onsubmit = async e => { e.preventDefault(); if ($('#s-text').value) await copyText($('#s-text').value, $('#s-text'), '업무를 복사했습니다. 메신저나 문서에 붙여 넣으세요.') && closeDialog(); };
  draw();
}
// 지메일 새 메일 창에 제목과 내용을 채워 연다. 받는 사람을 고르고 보내는 것은 사람이 한다(메일 권한을 더 받지 않으려고)
const phone = matchMedia('(pointer:coarse)').matches;
export const mailLink = (title, text) => { const q = encodeURIComponent; return phone ? `mailto:?subject=${q(title)}&body=${q(text.replace(/\n/g, '\r\n'))}` : `https://mail.google.com/mail/?view=cm&fs=1&tf=1&su=${q(title)}&body=${q(text)}`; };
export const mailTag = (id, cls) => `<a class="${cls}" id="${id}" role="button" href="${phone ? 'mailto:' : 'https://mail.google.com/'}" ${phone ? '' : 'target="_blank" rel="noopener noreferrer"'} aria-label="${phone ? '메일 앱으로 보내기' : '지메일로 보내기'}">${tab('mail', phone ? '메일' : '지메일')}</a>`;
export function fillMail(a, title, text) {
  const all = mailLink(title, text); if (all.length <= 7000) return void (a.href = all);
  a.href = mailLink(title, '여기에 붙여 넣으세요.'); copyText(text, null, '글이 길어 복사해 두었습니다. 메일 내용에 붙여 넣으세요.');
}
export async function copyText(text, box, done) {
  try { await navigator.clipboard.writeText(text); toast(done); return true; }
  catch { if (box) { box.select(); toast('글을 골라 두었습니다. 복사를 눌러 주세요.'); } else toast('복사하지 못했습니다. 브라우저에서 클립보드 사용을 허용해 주세요.'); return false; }
}
