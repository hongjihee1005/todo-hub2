// 담당·분류 펼침 메뉴. 고른 쪽이 할 일의 색 기준이 되고, 이름을 고르면 그것만 보인다. 주간·월간이 함께 쓴다
import { S, persist, changed, names, people, allCats, allDepts, colorOf } from '../state.js';
import { $, $$, esc, wide } from '../ui.js';

const NAME = { owner: '담당·부서', cat: '분류' }, LIST = { owner: people, cat: allCats };
const pic = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const PIC = { owner: pic('<circle cx="12" cy="7.8" r="4"/><path d="M4.6 20.300c.4-4.100 3.400-6.300 7.400-6.300s7 2.200 7.400 6.300z"/>'), cat: pic('<path d="M3.6 5.200v5.900c0 .6.2 1.100.6 1.500l7.500 7.500a2.100 2.100 0 0 0 3 0l5.400-5.400a2.100 2.100 0 0 0 0-3l-7.500-7.500a2.100 2.100 0 0 0-1.500-.6H5.200a1.600 1.600 0 0 0-1.600 1.600z"/><circle class="h" cx="8.300" cy="8.300" r="1.300"/>') };
// 부서는 담당 메뉴 안에 함께 둔다
const home = by => by === 'dept' ? 'owner' : by;
let open = '';
// 부서를 골랐다가 지우면 처음처럼 담당 기준으로 돌아간다. 그래야 ‘담당별’에 사람이 나온다
export const clearWho = () => { if (S.by === 'dept') { S.by = 'owner'; persist('by', 'owner'); } S.who = ''; persist('who', ''); changed(); $('#dpick, #mprev')?.focus({ preventScroll: true }); };
const button = by => $(`.dd[data-by=${by}]`);

export function mountFilter(root) {
  open = '';
  root.innerHTML = `${Object.keys(NAME).map(k => `<button class="dd" data-by="${k}" aria-expanded="false" aria-controls="people">${PIC[k]}<em>${NAME[k]}</em></button>`).join('')}<div id="people" role="group" hidden></div>`;
  root.onclick = e => {
    const by = e.target.closest('.dd')?.dataset.by; if (by && wide()) { if (by !== home(S.by)) { S.by = by; S.who = ''; persist('by', by); persist('who', ''); show(by); changed(); } return; }
    if (by) return show(open === by ? '' : by);
    const b = e.target.closest('[data-who]'); if (!b) return;
    S.by = b.dataset.kind || open; S.who = b.dataset.who; persist('by', S.by); persist('who', S.who); if (!wide()) show(''); changed(); if (!wide()) button(home(S.by)).focus();
  };
  root.onkeydown = e => {
    if (!open) return;
    if (e.key === 'Escape') { if (wide()) return; const b = button(open); show(''); b.focus(); return; }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!step) return;
    const l = $$('#people button'), i = l.indexOf(document.activeElement); e.preventDefault(); l[i < 0 ? 0 : (i + step + l.length) % l.length].focus();
  };
  root.onfocusout = e => { if (open && !wide() && e.relatedTarget && !root.contains(e.relatedTarget)) show(''); };
}
document.addEventListener('click', e => { if (open && !wide() && !e.composedPath().includes($('#filter'))) show(''); });

// 넓은 화면에서는 목록을 늘 펼쳐 둔다
export const settle = () => { if (!$('#people')) return; if (wide()) show(home(S.by)); else if (open && !$('#people').style.left) show(''); };
function show(by) {
  open = by; const m = $('#people'); if (!m) return;
  m.hidden = !by; drawFilter(); if (!by || wide()) return void m.removeAttribute('style');
  // 단추 바로 아래에 펼치되 화면 밖으로 나가지 않게
  const left = Math.min(button(by).getBoundingClientRect().left, document.documentElement.clientWidth - m.offsetWidth - 12);
  m.style.left = Math.max(12, left) - $('#filter').getBoundingClientRect().left + 'px'; m.scrollTop = 0;
}
export function drawFilter() {
  if (S.who && S.at && !names().includes(S.who)) S.who = '';
  $$('.dd').forEach(b => {
    const k = b.dataset.by, on = k === home(S.by), who = on && S.who;
    b.classList.toggle('on', on); b.setAttribute('aria-expanded', open === k); b.setAttribute('aria-label', `${NAME[k]} 고르기${on ? `, 지금 ${who || '모두'}` : ''}`);
    b.title = `${NAME[k]}${who ? `: ${who}` : ''}`; b.classList.toggle('has', !!who); $('em', b).textContent = !wide() && who || NAME[k]; b.style.setProperty('--c', who ? colorOf(who, S.by) : '');
  });
  // 골라 보는 중이면 날짜 옆에 이름을 보여 주고, 누르면 모두 보기로 돌아간다
  $$('.chip').forEach(c => { c.hidden = !S.who; if (S.who) { c.style.setProperty('--c', colorOf(S.who)); c.innerHTML = `<span class="own">${esc(S.who)}</span><span aria-hidden="true">✕</span>`; c.setAttribute('aria-label', `${S.who}만 보는 중. 누르면 모두 보기`); } });
  if (!open) return;
  const item = (n, kind) => `<button data-who="${esc(n)}" ${kind === open ? '' : `data-kind="${kind}"`} aria-pressed="${S.by === kind && S.who === n}">${n ? `<span class="own" style="--c:${colorOf(n, kind)}">${esc(n)}</span>` : `<span>${{ owner: '모든 담당', cat: '모든 분류', dept: '모든 부서' }[kind]}</span>`}</button>`, more = open === 'owner' ? allDepts() : [];
  const m = $('#people'), had = m.contains(document.activeElement) && document.activeElement.dataset.who;
  m.setAttribute('aria-label', `${NAME[open]} 고르기`);
  m.innerHTML = ['', ...LIST[open]()].map(n => item(n, open)).join('') + (more.length ? '<hr>' + ['', ...more].map(n => item(n, 'dept')).join('') : '');
  if (typeof had === 'string') $$('#people button').find(x => x.dataset.who === had)?.focus();
}
