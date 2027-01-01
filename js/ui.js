// 화면 공통 도구
import { fit } from './core.js';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

// 넓은 화면(PC)에서는 왼쪽에 칠판, 오른쪽에 일곱 칸 주간판을 둔다. 글자를 크게 하면 그만큼 더 넓어야 한다
export const wide = () => document.documentElement.classList.contains('wide');
export function fitWide() {
  const r = document.documentElement, on = innerWidth >= 69 * parseFloat(getComputedStyle(r).fontSize);
  return on !== wide() && (r.classList.toggle('wide', on), true);
}

let timer;
export function toast(msg, action) { // action: { label, run, ms }
  const t = $('#toast'); t.innerHTML = `<span>${esc(fit(msg))}</span>${action ? `<button>${esc(action.label)}</button>` : ''}`;
  if (action) $('button', t).onclick = () => { t.className = ''; action.run(); };
  t.className = 'on'; clearTimeout(timer); timer = setTimeout(() => t.className = '', action ? action.ms || 12000 : 4000);
}
// 다른 글을 쓰기 시작하면 알림을 치운다. 오래 남는 ‘되돌리기’ 알림이 단추를 가리지 않게 한다
document.addEventListener('input', e => { if (e.target.matches('input:not([type=checkbox]),textarea') && $('#toast button')) $('#toast').className = ''; });
// 길어지는 이름표 목록은 앞의 몇 개만 보이고 ‘더 보기’로 펼친다
document.addEventListener('click', e => { if (e.target.dataset?.more != null) { const w = e.target.closest('.ws'); w.classList.add('all'); $('.who:nth-of-type(5)', w)?.focus({ preventScroll: true }); } });
// kind: 'side'(수정 창) | 'wide'(열 연결)
export function openDialog(html, kind = 'side') {
  const d = $('#dialog'); d.className = kind; d.innerHTML = `<div class="dlg">${html}</div>`;
  if (!d.open) d.showModal(); d.scrollTop = 0; return $('.dlg', d);
}
// 예/아니요를 묻는다. 닫으면 아니요로 본다
export const ask = (title, html, yes) => new Promise(done => {
  let v = false; const el = openDialog(`<h2>${esc(title)}</h2>${html}<div class="askb"><button class="btn" data-n>취소</button><button class="btn main" data-y>${esc(yes)}</button></div>`, 'small');
  $('#dialog').addEventListener('close', () => done(v), { once: true });
  $('[data-n]', el).onclick = () => closeDialog(); $('[data-y]', el).onclick = () => { v = true; closeDialog(); }; $('[data-y]', el).focus();
});
// 고치던 내용이 있으면 한 번 알리고, 다시 닫으면 버린다
export function closeDialog(e) {
  const d = $('#dialog'), f = $('form[data-dirty]', d);
  if (f) { delete f.dataset.dirty; $('.msg', f).textContent = '저장하지 않은 내용이 있습니다. 버리려면 한 번 더 닫아 주세요.'; e?.preventDefault?.(); return; }
  d.close();
}
$('#dialog').addEventListener('cancel', closeDialog);
// 바깥 흐린 곳을 누르면 닫는다. 안에서 글자를 끌다가 밖에서 놓은 것과 저장 중에 누른 것은 빼고
let outside = false;
const isOut = e => { const d = $('#dialog'), r = d.getBoundingClientRect(); return e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
$('#dialog').addEventListener('pointerdown', e => { outside = isOut(e); });
$('#dialog').addEventListener('click', e => { if (outside && isOut(e) && !$('#dialog .main:disabled')) closeDialog(e); outside = false; });
export const dlgHead = t => `<div class="dlg-h"><h2>${esc(t)}</h2><button type="button" class="x" data-act="close"><span aria-hidden="true">✕</span> 닫기</button></div>`;
