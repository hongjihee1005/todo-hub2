// 한 줄 입력칸의 공통 동작: 읽은 내용을 보여 주고, 오전/오후와 담당을 눌러 고친다. 위쪽 입력과 달력 칸 입력이 함께 쓴다
import { S, today, myName, people, cats, depts, colorOf } from '../state.js';
import { parseQuick, flipHalfDay, dropDate } from '../parse.js';
import { repeatText, yearEnd } from '../repeat.js';
import { span12 } from '../core.js';
import { $, esc } from '../ui.js';
import { dateText } from './rows.js';
import { miniCal } from './minical.js';

// cal을 주면 그 자리에 날짜를 고르는 작은 달력을 그린다
export function makeEntry({ input, out, day, places, cal, onDraw }) {
  let half = null, who = null, cat = null, dept = null, date = ''; // 손으로 고른 값. 비우면 자동
  out.innerHTML = '<span class="rt" aria-live="polite"><span class="rd"></span><span class="pt"></span></span><span class="ap"></span><span class="ws" data-k="owner" role="group" aria-label="담당 고르기"></span><span class="ws cat" data-k="cat" role="group" aria-label="분류 고르기"></span><span class="ws dept" data-k="dept" role="group" aria-label="부서 고르기"></span>';
  const read = () => {
    let p = parseQuick(input.value, today());
    if (p.guess && half && (p.time >= '12:00' ? 'pm' : 'am') !== half) p = flipHalfDay(p);
    const on = p.date || date || day();
    return { title: p.title, date: on, ...(p.repeat && { repeat: { ...p.repeat, until: yearEnd(on) } }), time: p.time, end: p.end, owner: p.owner || (who ?? ((S.by === 'owner' && S.who) || myName())), cat: p.cat || (cat ?? (S.by === 'cat' && cats().includes(S.who) ? S.who : '')), dept: dept ?? (S.by === 'dept' ? S.who : ''), memo: '', done: false, guess: p.guess };
  };
  const setDate = d => { date = d; input.value = dropDate(input.value, today()); draw(); };
  // 폰에서는 날짜를 누른 뒤 자판이 다시 올라와 가리지 않게 둔다
  const mini = cal && miniCal(cal, d => { setDate(d); if (matchMedia('(hover:hover)').matches) input.focus({ preventScroll: true }); }, setDate);
  const draw = () => {
    const d = read(), pm = d.time >= '12:00'; mini?.draw(d.date); onDraw?.(d);
    const pl = places(), shown = people(), own = d.owner && !d.owner.split(/\s*[,/·]\s*/).every(n => shown.includes(n)); // 담당은 바로 아래 줄에 표시되므로 목록에 없는 이름만 적는다
const more = [d.repeat && repeatText(d.date, d.repeat), d.time && span12(d.time, d.end), d.cat, d.dept].filter(Boolean).join(', ');
    $('.rd', out).innerHTML = `<span class="dt">${esc(dateText(d.date))}${more || own ? ', ' : ''}</span>${esc(more)}` + (d.owner ? `<span${own ? '' : ' class="ow"'}>${more ? ', ' : ' '}${esc(d.owner)}</span>` : '');
    $('.rt', out).classList.toggle('bare', !more && !own); $('.rt', out).classList.toggle('need', !pl.length); // 폰에서는 날짜와 저장할 곳을 아래 단추에서만 보여 준다
    $('.pt', out).textContent = pl.length ? pl[0] + (pl.length > 1 ? ` 외 ${pl.length - 1}곳` : '') : '저장할 곳을 골라 주세요'; $('.pt', out).title = pl.join(', ');
    $('.ap', out).innerHTML = d.guess ? `<span class="seg" role="group" aria-label="오전 오후">${[['am', '오전', !pm], ['pm', '오후', pm]].map(([k, n, on]) => `<button type="button" data-half="${k}" aria-pressed="${on}">${n}</button>`).join('')}</span><small>${half ? '' : '맞는지 골라 주세요'}</small>` : '';
    $('.cat', out).classList.toggle('plain', S.by !== 'cat'); $('.dept', out).classList.toggle('plain', S.by !== 'dept');
    const pick = (k, name, all, now) => { $(`[data-k=${k}]`, out).innerHTML = `<small>${name}</small>` + all.slice(0, 12).map(n => `<button type="button" class="who" data-pick="${esc(n)}" style="--c:${colorOf(n, k)}" aria-pressed="${now.includes(n)}">${esc(n)}</button>`).join('') + '<button type="button" class="more" data-more>더 보기</button>' + (k === 'cat' ? '<small class="tip">새 분류는 #이름</small>' : ''); };
    if (shown.length) pick('owner', '담당', shown, d.owner.split(/\s*[,/·]\s*/)); else $('[data-k=owner]', out).textContent = ''; pick('cat', '분류', cats(), [d.cat]); if (depts().length) pick('dept', '부서', depts(), [d.dept]); else $('.dept', out).textContent = '';
  };
  out.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.half) half = b.dataset.half;
    else if (b.dataset.pick) {
      const n = b.dataset.pick, k = b.closest('[data-k]').dataset.k, v = read()[k] === n ? '' : n;
      if (k === 'dept') dept = v; else if (k === 'cat') cat = v; else who = v;
      if (k !== 'dept') input.value = input.value.replace(k === 'cat' ? /(^|\s)#[^\s#]+/ : /(^|\s)@[^\s@]+/, '').trimStart();
    }
    else return;
    draw(); if (matchMedia('(min-width:621px)').matches) input.focus({ preventScroll: true });
  });
  input.addEventListener('input', () => { if (!input.value) half = null; draw(); });
  draw();
  return { read, draw, clear() { input.value = ''; half = null; who = null; cat = null; dept = null; date = ''; mini?.reset(); draw(); }, setDate, input };
}
