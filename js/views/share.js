// 한 주 업무를 메신저나 회의 자료에 붙여 넣을 글로 만든다
import { S, today, sourceOf, owners, byTime } from '../state.js';
import { addDays, fromISO, dayDiff, span12, weekday } from '../core.js';
import { $, $$, esc, toast, openDialog, closeDialog, dlgHead } from '../ui.js';

const short = d => `${+d.slice(5, 7)}/${+d.slice(8)}(${weekday(d)})`;
export function weekText(groups, { from, to, now, by = 'owner', done = false }) {
  const live = from <= now && now <= to, xs = groups.filter(g => g.date && (done || !g.done) && ((g.date <= to && (g.until || g.date) >= from) || (live && g.tracked && !g.done && !g.until && g.date < from)))
    .sort((a, b) => a.date.localeCompare(b.date) || byTime(a, b));
  const keys = g => by === 'owner' ? (owners(g).length ? owners(g) : ['담당 없음']) : [g.date < from && !g.until ? '밀린 일' : short(g.date < from ? from : g.date)], parts = new Map();
  for (const g of xs) for (const k of keys(g)) parts.set(k, [...(parts.get(k) || []), g]);
  const line = g => { const late = live && g.tracked && !g.done && !g.until && g.date < now ? dayDiff(g.date, now) : 0;
    return '- ' + [(by === 'owner' || (late && g.date < from)) && short(g.date) + (g.until ? `~${short(g.until)}` : ''), g.time ? span12(g.time, g.end) : g.timeText, g.title, by !== 'owner' && owners(g).length && `(${owners(g).join(', ')})`, g.done && '(완료)', late && `(${late}일 지남)`].filter(Boolean).join(' '); };
  const order = [...parts].sort(([a], [b]) => by === 'owner' ? (a === '담당 없음') - (b === '담당 없음') || a.localeCompare(b, 'ko') : 0);
  return [`[${short(from)}~${short(to)} 업무]`, ...order.map(([k, gs]) => `\n■ ${k}\n${gs.map(line).join('\n')}`)].join('\n') + (xs.length ? '' : '\n할 일이 없습니다.');
}
export function openShare() {
  const from = addDays(S.calDay, -fromISO(S.calDay).getDay()), to = addDays(from, 6), srcs = [...new Set(S.groups.flatMap(g => g.items.map(i => i.src)))], sheets = srcs.some(s => sourceOf(s).kind === 'sheet');
  let by = 'owner';
  const el = openDialog(`${dlgHead('한 주 업무 복사')}<form class="share"><div class="line"><div class="seg" role="group" aria-label="묶는 기준"><button type="button" data-by="owner">담당자별</button><button type="button" data-by="day">날짜별</button></div><label class="check"><input type="checkbox" id="s-done"><span>완료한 일도</span></label></div>
    <fieldset><legend class="sub">넣을 곳${sheets ? '. 개인 일정이 섞이지 않게 캘린더는 꺼 두었습니다' : ''}</legend>${srcs.map(s => `<label class="check"><input type="checkbox" name="src" value="${esc(s)}" ${sheets && sourceOf(s).kind === 'cal' ? '' : 'checked'}><span>${esc(sourceOf(s).name)}</span></label>`).join('')}</fieldset>
    <textarea id="s-text" rows="12" aria-label="복사할 글. 고쳐 쓸 수 있습니다"></textarea><button class="btn main wide">복사</button></form>`);
  const draw = () => { const on = new Set($$('[name=src]:checked', el).map(x => x.value)); $('#s-text').value = weekText(S.groups.filter(g => g.items.some(i => on.has(i.src))), { from, to, now: today(), by, done: $('#s-done').checked }); $$('[data-by]', el).forEach(b => b.setAttribute('aria-pressed', b.dataset.by === by)); };
  $('.seg', el).onclick = e => { if (e.target.dataset.by) { by = e.target.dataset.by; draw(); } };
  $('form', el).onchange = e => { if (e.target.id !== 's-text') draw(); };
  $('form', el).onsubmit = async e => { e.preventDefault(); try { await navigator.clipboard.writeText($('#s-text').value); closeDialog(); toast('한 주 업무를 복사했습니다. 메신저나 문서에 붙여 넣으세요.'); } catch { $('#s-text').select(); toast('글을 골라 두었습니다. 복사를 눌러 주세요.'); } };
  draw();
}
