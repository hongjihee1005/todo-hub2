// 맨 위 한 줄 입력과 저장
import { S, today, targets, newJob, runJob, validate, load } from '../state.js';
import { $, $$, esc, toast } from '../ui.js';
import { dateText, undoAct } from './rows.js';
import { repeatText } from '../repeat.js';
import { makeEntry } from './entry.js';
import { openEditor } from './editor.js';
import { tab } from '../info.js';
import { openImporter } from './importer.js';

let picked = new Set(), sig = '', entry = null;
const day = () => S.calDay;
export const chosen = () => targets().filter(t => picked.has(t.id));

export function mountQuick(root) {
  root.innerHTML = `<form id="qform" autocomplete="off"><div class="qline"><input id="quick" maxlength="500" aria-label="할 일 입력. 날짜, 시간, 담당을 함께 적을 수 있습니다"><button type="button" id="qfile" aria-label="공문·PDF·사진에서 할 일 만들기" title="공문·PDF·사진에서 할 일 만들기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 3H6.5v18h11V7zM13.5 3v4h4M12 17.5V11M9 13.8l3-3 3 3"/></svg></button><button id="qsave">추가</button></div><button type="button" id="qclose" aria-label="입력 닫기" title="닫기">✕</button><div class="qopen"><div id="qcal" class="cal" role="group" aria-label="날짜 고르기"></div>
    <div class="qside"><div id="qread" class="read"></div><div class="qx bar" role="group" aria-label="입력 메뉴"><button type="button" id="qplaces" aria-expanded="false" aria-controls="qto">${tab('save', '저장할 곳')}</button><button type="button" id="qmore">${tab('edit', '자세히')}</button><button type="button" id="qimp" aria-label="파일에서 가져오기">${tab('file', '파일')}</button><button type="button" id="qpaste" aria-label="복사한 글 붙여 넣기">${tab('paste', '붙여 넣기')}</button><button type="button" id="qcam" aria-label="사진 찍어 가져오기">${tab('camera', '사진')}</button></div><div id="qto" role="group" aria-label="저장할 곳" hidden></div></div></div></form>`;
  entry = makeEntry({ input: $('#quick'), out: $('#qread'), cal: $('#qcal'), day, places: () => chosen().map(t => t.name) }); sig = '';
  // 쓸 때만 펼친다. 쓰던 글이 있으면 접지 않고, 누르던 것이 밀리지 않게 클릭이 끝난 뒤 접는다
  for (const ev of ['focusin', 'input', 'click']) $('#qform').addEventListener(ev, () => setOpen(true));
  document.addEventListener('click', e => { if (opening) return void (opening = false); if (!e.composedPath().includes($('#qform')) && !$('#quick')?.value) setOpen(false); });
  $('#qform').onkeydown = e => { if (e.key === 'Escape') { setOpen(false); $('#quick').blur(); } };
  $('#qclose').onclick = e => { e.stopPropagation(); setOpen(false); };
  for (const id of ['#qfile', '#qimp']) $(id).onclick = e => { e.stopPropagation(); setOpen(false); openImporter({ picked: chosen().map(t => t.id) }); };
  $('#qcam').onclick = e => { e.stopPropagation(); setOpen(false); openImporter({ picked: chosen().map(t => t.id) }); $('#i-cam').click(); };
  // 메신저에서 복사한 글로 할 일을 만든다. 클립보드를 못 읽으면 붙여 넣을 칸을 연다
  $('#qpaste').onclick = async e => { e.stopPropagation(); let text = ''; try { text = await navigator.clipboard.readText(); } catch { /* 직접 붙여 넣는다 */ } setOpen(false); openImporter({ picked: chosen().map(t => t.id), text, paste: true }); };
  $('#qfile').onmousedown = e => e.preventDefault(); // 누르는 순간 입력창이 펼쳐져 단추가 밀리지 않게
  $('#qmore').onclick = () => openEditor({ draft: entry.read(), picked: chosen().map(t => t.id), onSaved: saved(entry) });
  $('#qto').onclick = e => { const b = e.target.closest('button'); if (!b) return; const id = b.dataset.to; picked.has(id) ? picked.delete(id) : picked.add(id); drawTargets(); entry.draw(); };
  $('#qplaces').onclick = e => { const b = $('#qto'); b.hidden = !b.hidden; e.target.setAttribute('aria-expanded', !b.hidden); };
  $('#qform').onsubmit = e => { e.preventDefault(); submitEntry(entry, $('#qform')); };
  drawQuick();
}
// 접혀 있을 때는 짧게, 펼치면 쓰는 법을 보여 준다
const hint = () => { const d = day(), on = $('#qform').classList.contains('open'); $('#quick').placeholder = d !== today() ? (on ? `${dateText(d)}에 추가` : `${+d.slice(5, 7)}/${+d.slice(8)}에 추가`) : on ? '예: 내일 오후 3시 예산 회의' : '할 일 추가'; };
// 자세히 쓰는 창에서 저장했으면 뒤에 펼쳐 둔 입력 칸도 접는다
const saved = en => () => { en.clear(); document.activeElement?.blur(); setOpen(false); };
const setOpen = v => { const f = $('#qform'); if (!f || f.classList.contains('open') === v) return; f.classList.toggle('open', v); if (!v && !$('#quick').value) entry.clear(); hint(); };
export function drawQuick() {
  if (!entry) return;
  const s = JSON.stringify(targets().map(t => [t.id, t.name, t.on]));
  if (s !== sig) { sig = s; picked = new Set(targets().filter(t => t.on).map(t => t.id)); drawTargets(); }
  hint();
  entry.draw();
}
// 고른 날짜를 한 번 더 누르면 입력칸을 연다. 열려 있으면 바깥을 누른 것으로 보아 닫힌다
let opening = false;
export function quickToggle() { if ($('#qform').classList.contains('open')) return; opening = true; $('#quick').focus({ preventScroll: true }); setOpen(true); }
// 시간표의 빈 시간을 눌렀을 때: 이미 쓰던 글은 두고 시간만 바꾼다
export function quickAt(time) {
  const q = $('#quick'); q.value = time + ' ' + q.value.replace(/^(오전|오후) \d{1,2}시\s*/, ''); entry.setDate(''); q.focus(); q.setSelectionRange(q.value.length, q.value.length); scrollTo({ top: 0 });
}
function drawTargets() {
  $('#qto').innerHTML = targets().map(t => `<button type="button" class="tog" data-to="${esc(t.id)}" aria-pressed="${picked.has(t.id)}">${esc(t.name)}</button>`).join('');
}
export async function submitEntry(en, form) {
  const typed = en.input.value, d = en.read(), to = chosen(), bad = validate(d, to.some(t => t.kind === 'cal')) || (!to.length && '저장할 곳을 하나 이상 골라 주세요.');
  if (bad) { toast(bad); en.input.focus(); return; }
  const btn = $('[id=qsave],[id=csave]', form), all = $$('input,button', form), job = newJob(); all.forEach(x => x.disabled = true); btn.textContent = '저장 중';
  const ok = await runJob(job, { d, to });
  all.forEach(x => x.disabled = false); btn.textContent = '추가';
  if (ok) { en.clear(); toast(`${d.repeat ? repeatText(d.date, d.repeat) : dateText(d.date)} ‘${d.title}’을(를) ${to.map(t => t.name).join(', ')}에 저장했습니다.${S.demo ? ' 예시라서 실제로는 들어가지 않습니다.' : ''}`, undoAct([job], () => { if (en.input.isConnected && !en.input.value) { en.input.value = typed; en.input.focus({ preventScroll: true }); en.draw(); } })); if (en.input.isConnected) en.input.focus({ preventScroll: true }); if (form.id === 'qform') setOpen(false); }
  else openEditor({ draft: d, picked: to.map(t => t.id), job, onSaved: saved(en) });
  if (job.ok.size) load();
}
