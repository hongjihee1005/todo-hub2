// 여러 일을 골라 한꺼번에 날짜를 옮기거나, 지난 행사처럼 간격을 지켜 새 일로 만든다
import { S, today, visible, covers, byTime, canMove, moveMany, targets, newJob, runJob, load, validate, lostNote, sourceOf, others } from '../state.js';
import { addDays, dayDiff, weekday } from '../core.js';
import { $, $$, esc, toast, openDialog, closeDialog, dlgHead } from '../ui.js';
import { srcTag, undoAct, again } from './rows.js';
const short = d => `${+d.slice(5, 7)}/${+d.slice(8)}(${weekday(d)})`, MAX = 100;

export function openBulk({ q = '' } = {}) {
  const ts = targets(), on = new Set(); let mode = 'move', shown = [], busy = false;
  const el = openDialog(`${dlgHead('여러 일 함께 옮기기')}<form class="bulk" autocomplete="off"><div class="seg" role="group" aria-label="할 일"><button type="button" data-mode="move">날짜 옮기기</button><button type="button" data-mode="copy">새 일로 만들기</button></div>
    <p class="sub" id="b-help"></p><input type="search" id="b-q" placeholder="행사 이름, 담당, 시트 이름으로 찾기" aria-label="찾기" value="${esc(q)}"><div class="line"><button type="button" class="link" id="b-all">보이는 일 모두 고르기</button></div><ul id="b-list"></ul>
    <div id="b-move" class="bset"><label class="line"><input type="number" id="b-n" min="-365" max="365" step="1" value="7" inputmode="numeric"><span>일 뒤로</span><small>당기려면 -7처럼 적습니다</small></label></div>
    <div id="b-copy" class="bset"><label class="line"><span>가장 이른 일을</span><input type="date" id="b-date" aria-label="가장 이른 일의 새 날짜"><small>나머지는 원래 간격대로 놓습니다</small></label><label class="check"><input type="checkbox" id="b-own"><span>담당도 그대로</span></label><div hidden>${ts.map(t => `<label class="check"><input type="checkbox" name="to" value="${esc(t.id)}" ${t.on ? 'checked' : ''}>${srcTag(t.id)}</label>`).join('')}</div></div>
    <div class="ibar"><p class="sub" id="b-note" role="status"></p><p class="msg bad" role="alert"></p><button class="btn main wide"></button></div></form>`, 'wide');
  const fm = $('form', el), btn = $('.main', fm), picked = () => shown.filter(g => on.has(g.id) && ok(g)).sort((a, b) => a.date.localeCompare(b.date)), ok = g => mode === 'copy' ? !!g.date : canMove(g);
  const to = g => { const xs = picked(); if (mode === 'move') { const n = $('#b-n').valueAsNumber; return Number.isInteger(n) && n ? addDays(g.date, n) : ''; } const d = $('#b-date').value; return d && xs.length ? addDays(d, dayDiff(xs[0].date, g.date)) : ''; };
  const dests = () => $$('[name=to]:checked', fm).map(x => ts.find(t => t.id === x.value));
  const draft = g => ({ ...again(g), date: to(g), owner: $('#b-own').checked ? g.owner : '' });
  const find = () => { const s = $('#b-q').value, t = today(); shown = visible(s).filter(g => g.date && (s.trim() || (!g.done && g.date >= t && dayDiff(t, g.date) <= 93))).sort((a, b) => a.date.localeCompare(b.date) || byTime(a, b)).slice(0, MAX); draw(); };
  const note = () => {
    const xs = picked(), names = mode === 'move' ? others(xs.flatMap(g => g.items)) : [];
    $('#b-note').textContent = mode === 'copy' ? lostNote(dests(), xs.map(draft)) : names.length ? `${names.map(n => `‘${n}’`).join(', ')}의 원본 날짜도 바뀝니다. 동료와 함께 쓰는 시트인지 확인하세요.` : '';
    btn.textContent = xs.length ? `${xs.length}개 ${mode === 'copy' ? '새로 만들기' : '옮기기'}` : '할 일을 골라 주세요'; btn.disabled = busy || !xs.length;
    shown.forEach((g, i) => { const d = on.has(g.id) && ok(g) && to(g); $(`[data-i="${i}"]`, fm).textContent = short(g.date) + (d ? ` → ${d.slice(0, 4) === g.date.slice(0, 4) ? '' : d.slice(0, 4) + '. '}${short(d)}` : ''); });
  };
  const draw = () => {
    $$('[data-mode]', fm).forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode)); $('#b-move').hidden = mode === 'copy'; $('#b-copy').hidden = mode === 'move';
    $('#b-help').textContent = mode === 'move' ? '비로 행사가 밀렸을 때처럼, 고른 일의 날짜를 한꺼번에 옮깁니다.' : '작년 행사처럼 지난 일을 골라, 원래 간격대로 새 할 일을 만듭니다. 원래 일은 그대로 남습니다.';
    $('#b-list').innerHTML = shown.map((g, i) => `<li class="${ok(g) ? '' : 'no'}"><label class="check"><input type="checkbox" value="${esc(g.id)}" ${on.has(g.id) && ok(g) ? 'checked' : ''} ${ok(g) ? '' : 'disabled'}><span><b>${esc(g.title)}</b><small><span data-i="${i}"></span>${g.owner ? ', ' + esc(g.owner) : ''}${ok(g) ? '' : ', 여기서 옮길 수 없는 일'}</small></span></label></li>`).join('') || `<li class="none">${$('#b-q').value.trim() ? '찾는 일이 없습니다. 작년 일은 주간 화면의 찾기에서 ‘지난 1년에서도 찾기’를 먼저 눌러 주세요.' : '앞으로 석 달 안에 할 일이 없습니다.'}</li>`; note();
  };
  $('#b-q').oninput = find; $('#b-list').onchange = e => { const v = e.target.value; on.has(v) ? on.delete(v) : on.add(v); const x = picked()[0]; if (mode === 'copy' && x && !$('#b-date').value) $('#b-date').value = again(x).date; note(); };
  $('#b-all').onclick = () => { const xs = shown.filter(ok), all = xs.every(g => on.has(g.id)); xs.forEach(g => all ? on.delete(g.id) : on.add(g.id)); if (mode === 'copy' && !all && !$('#b-date').value) $('#b-date').value = again(picked()[0]).date; draw(); };
  $('.seg', fm).onclick = e => { const m = e.target.dataset.mode; if (m && m !== mode) { mode = m; const x = picked()[0]; if (m === 'copy' && x && !$('#b-date').value) $('#b-date').value = again(x).date; draw(); } };
  for (const id of ['#b-n', '#b-date', '#b-own']) $(id).oninput = note;
  $$('[name=to]', fm).forEach(x => { x.onchange = note; });
  const jobs = new Map(); // 실패한 것만 다시 저장하려고 일마다 작업을 기억한다
  fm.onsubmit = async e => {
    e.preventDefault(); const xs = picked(), msg = $('.msg', fm); msg.textContent = ''; if (busy || !xs.length) return;
    if (!to(xs[0])) return void (msg.textContent = mode === 'copy' ? '새 날짜를 골라 주세요.' : '며칠 옮길지 0이 아닌 숫자로 적어 주세요.');
    const where = dests(); if (mode === 'copy') { const wrong = !where.length ? '저장할 곳을 아직 모릅니다. 설정의 ‘저장할 곳’을 확인해 주세요.' : xs.map(g => validate(draft(g), where.some(t => t.kind === 'cal'))).find(Boolean); if (wrong) return void (msg.textContent = wrong); }
    busy = true; const plan = xs.map(g => [g, mode === 'copy' ? draft(g) : to(g)]), lock = $$('input,button', fm), was = lock.map(x => x.disabled); lock.forEach(x => { x.disabled = true; }); const step = n => { btn.textContent = `${xs.length}개 중 ${n}개째 저장 중`; };
    const unlock = () => { busy = false; lock.forEach((x, i) => { x.disabled = was[i]; }); };
    if (mode === 'move') {
      const { errs, undo } = await moveMany(plan, step); unlock(); if (fm.isConnected) closeDialog();
      return toast(errs.length ? errs.join(' / ') : `${xs.length}개의 날짜를 옮겼습니다.`, undo && { label: '되돌리기', ms: 12000, run: async () => { toast('되돌리는 중입니다.'); const bad = await undo(); toast(bad.length ? bad.join(' / ') : '원래 날짜로 되돌렸습니다.'); } });
    }
    const bad = []; let n = 0;
    for (const [g, d] of plan) { step(++n); const key = g.id + d.date, job = jobs.get(key) || newJob(); jobs.set(key, job); if (!await runJob(job, { d, to: where })) bad.push(`‘${g.title}’ ${Object.entries(job.errs).map(([id, m]) => `${sourceOf(id).name}: ${m}`).join(' / ')}`); }
    unlock(); load(); if (!fm.isConnected) return;
    if (bad.length) { note(); btn.textContent = '실패한 것만 다시 저장'; msg.textContent = bad.join(' / '); return; }
    closeDialog(); toast(`할 일 ${xs.length}개를 새로 만들었습니다.`, undoAct([...jobs.values()]));
  };
  find();
}
