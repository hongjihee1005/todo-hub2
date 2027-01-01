// 할 일 한 줄. 할 일 화면과 달력 화면이 함께 쓴다
import { S, undoJobs, sourceOf, setDone, writesDone, today, owners, catOf, deptsOf, colorFor } from '../state.js';
import { addDays, weekday, fromISO, dayDiff, time12, span12 } from '../core.js';
import { esc, toast } from '../ui.js';
import { split, join, readRoll, writeRoll, freshRoll, infoOf, actions, pic } from '../info.js';
export const md = iso => { const [, m, d] = iso.split('-').map(Number); return `${m}월 ${d}일`; };
export const dateText = iso => `${md(iso)} (${weekday(iso)})`;
export const dayClass = iso => ['sun', '', '', '', '', '', 'sat'][fromISO(iso).getDay()];
const ICON = { cal: 'M2 3.5h12V14H2zM2 6.5h12M5 1.5v3M11 1.5v3', sheet: 'M2 2h12v12H2zM2 6h12M2 10h12M7 2v12' };
export const srcTag = id => { const s = sourceOf(id); return `<span class="src"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${ICON[s.kind]}"/></svg>${esc(s.name)}</span>`; };
// 찾기에서는 찾은 말을 분필로 칠한 듯 표시한다
const hl = s => { const q = S.view === 'week' ? S.q.trim() : '', i = q ? s.toLowerCase().indexOf(q.toLowerCase()) : -1; return i < 0 ? esc(s) : `${esc(s.slice(0, i))}<mark>${esc(s.slice(i, i + q.length))}</mark>${esc(s.slice(i + q.length))}`; };
// 색의 뜻을 글자로도 적는다. 분류로 볼 때는 분류와 담당을 함께
const tag = g => hl([S.view !== 'team' && S.by === 'cat' && catOf(g), S.view !== 'team' && S.by === 'dept' && deptsOf(g).join(', '), owners(g).join(', ')].filter(Boolean).join(' / '));
export const clock = g => g.time ? span12(g.time, g.end) : g.timeText;

// 알림에 쓰는 짧은 제목과 말. 긴 제목을 먼저 줄여 날짜와 저장한 곳이 잘리지 않게 한다
export const brief = t => `‘${t.length > 15 ? t.slice(0, 14).trim() + '…' : t}’`;
export const day1 = iso => `${+iso.slice(5, 7)}/${+iso.slice(8)}\u00a0(${weekday(iso)})`;
export const moved = (t, to) => `${brief(t)}을(를) ${day1(to)}\u2060로 옮겼습니다`;
export const backAct = undo => ({ label: '되돌리기', run: async () => { toast('되돌리는 중입니다.'); const bad = await undo(); toast(bad.length ? bad.join(' / ') : '되돌렸습니다.'); } });

// 언제인지. short: 날짜가 제목에 이미 있어 시간만 적으면 될 때. 늦은 일은 색뿐 아니라 글자로도 적는다
function when(g, short) {
  const n = g.date ? dayDiff(today(), g.date) : null, c = g.time ? time12(g.time) : g.timeText;
  if (short === 'soon') return [`D-${n}  ${+g.date.slice(5, 7)}/${+g.date.slice(8)} (${weekday(g.date)})`, 'near'];
  if (short) return ['', '', c];
  if (n === null) return [g.dateText || '날짜 미정', ''];
  if (n < 0 && !g.done && !g.until) return [`${-n}일 지남`, 'late'];
  return [`${+g.date.slice(5, 7)}/${+g.date.slice(8)} (${weekday(g.date)})`, '', c];
}
const check = g => g.canDone ? `<label class="tick"><input type="checkbox" data-done="${esc(g.id)}" ${g.done ? 'checked' : ''} aria-label="${esc(g.title)} 완료"></label>` : '<span class="tick"></span>';
const rollText = g => { const r = infoOf(g).roll; return r && (r.left.length ? `미제출 ${r.left.length}명` : '모두 냄'); };
const place = g => { const p = infoOf(g).place; return p ? ` <span class="pl">${pic('place')}${esc(p)}</span>` : ''; };
// 낮은 줄에는 단추 대신 작은 그림만 둔다. 누르면 수정 창에서 걸거나 열 수 있다
const glyph = g => { const i = infoOf(g), s = (i.phone ? pic('phone') : '') + (i.url ? pic('url') : '') + (i.file ? pic('file') : ''); return s && `<span class="gl">${s}</span>`; };
// 시간표에 놓는 칸
export const block = (g, pos, small, slim) => `<div class="blk tint ${g.done ? 'done' : ''} ${small ? 'small' : ''} ${slim ? 'slim' : ''}" style="--c:${colorFor(g)};${pos}">${g.canDone ? check(g) : ''}<button class="open" data-open="${esc(g.id)}"><span class="t">${esc(g.title)}</span><span class="o">${[tag(g), esc(clock(g))].filter(Boolean).join(', ')}${place(g)}</span></button></div>`;
export function row(g, short) {
  const [w, cls, at] = when(g, short), acts = actions(infoOf(g), g.title), notes = [g.until && `${dateText(g.until)}까지`, g.partial && '일부만 완료', !g.done && g.state, rollText(g)].filter(Boolean);
  return `<li class="item tint ${g.done ? 'done' : ''} ${acts ? 'has' : ''}" style="--c:${colorFor(g)}">${check(g)}
    <button class="open" data-open="${esc(g.id)}" title="${esc(g.items.map(i => sourceOf(i.src).name).join(', '))}"><span class="t">${hl(g.title)}${notes.map(x => ` <small>${esc(x)}</small>`).join('')}${place(g)}${glyph(g)}</span><span class="o ${owners(g).length > 1 ? 'many' : ''}">${tag(g)}</span><span class="w ${cls}">${esc(w)}${at ? `${w ? ' ' : ''}<b>${esc(at)}</b>` : ''}</span></button>${acts ? `<span class="acts">${acts}</span>` : ''}</li>`;
}
// 지난 일을 새로 쓸 때의 내용. 반년이 넘은 일은 올해 같은 주 같은 요일로, 아니면 날짜를 비운다. 회수표는 처음부터 다시 센다
export function again(g) {
  const m = split(g.memo), r = readRoll(m.roll), far = g.date && dayDiff(g.date, today()) > 180; let date = far ? g.date : ''; while (date && date < today()) date = addDays(date, 364);
  return { title: g.title, date, time: g.time, end: g.end, owner: g.owner, cat: g.cat, dept: g.dept, memo: r ? join({ ...m, roll: writeRoll(freshRoll(r.n)) }) : g.memo, done: false };
}
// 저장 알림에 붙이는 ‘되돌리기’
export const undoAct = (jobs, after) => ({ label: '되돌리기', ms: 12000, run: async () => { toast('되돌리는 중입니다.'); const bad = await undoJobs(jobs); toast(bad.length ? bad.join(' / ') : '방금 저장한 것을 되돌렸습니다.'); if (!bad.length) after?.(); } });
export const list = (gs, short) => `<ul class="list">${gs.map(g => row(g, short)).join('')}</ul>`;

// 불러온 일이 하나도 없을 때(처음 쓰는 사람): 무엇을 하면 되는지 알려 준다
export const fresh = () => !!S.at && !S.loading && !S.groups.length;
export const hello = () => `<div class="hello"><h2>아직 할 일이 없습니다</h2><p>학교에서 함께 쓰는 구글 시트를 연결하면 날짜가 있는 할 일이 여기에 모입니다. 직접 적어도 됩니다.</p><p class="hb"><button class="btn main" data-act="tolink">시트 연결하기</button><button class="btn" data-act="write">할 일 쓰기</button></p></div>`;

export async function tick(id, done, box) {
  const g = S.groups.find(x => x.id === id); if (!g) return; box.disabled = true;
  // 분필로 긋는 모습을 잠깐 보인 뒤 저장한다
  if (done && !matchMedia('(prefers-reduced-motion:reduce)').matches) { const li = box.closest('.item,.blk'), t = li?.querySelector('.t')?.firstChild; if (t?.nodeType === 3) { const c = document.createElement('span'); c.className = 'cut'; t.replaceWith(c); c.append(t); } li?.classList.add('doing'); await new Promise(r => setTimeout(r, 300)); }
  const errs = await setDone(g, done);
  if (errs.length) { box.disabled = false; box.checked = !done; } if (errs.length) return toast(errs.join(' / '));
  toast(done ? `${brief(g.title)} 완료${g.items.some(writesDone) ? '. 시트에도 표시했습니다' : ''}` : '완료 표시를 지웠습니다.', { label: '되돌리기', run: async () => {
    const now = S.groups.find(x => x.id === id), e = now ? await setDone(now, !done) : ['항목을 찾지 못했습니다. 새로고침 후 다시 해 주세요.'];
    toast(e.length ? e.join(' / ') : '되돌렸습니다.');
  } });
}
