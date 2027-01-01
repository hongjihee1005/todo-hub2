// 화면 공통 도구
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

let timer;
export function toast(msg, action) { // action: { label, run, ms }
  const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action.label)}</button>` : ''}`;
  if (action) $('button', t).onclick = () => { t.className = ''; action.run(); };
  t.className = 'on'; clearTimeout(timer); timer = setTimeout(() => t.className = '', action ? action.ms || 7000 : 4000);
}
// kind: 'side'(수정 창) | 'wide'(열 연결)
export function openDialog(html, kind = 'side') {
  const d = $('#dialog'); d.className = kind; d.innerHTML = `<div class="dlg">${html}</div>`;
  if (!d.open) d.showModal(); d.scrollTop = 0; return $('.dlg', d);
}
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
