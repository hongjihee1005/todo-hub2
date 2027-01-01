// 공문·PDF·사진에서 할 일 만들기: 읽기 → 확인하고 고치기 → 저장
import { findTasks } from '../notice.js';
import { readFile, ACCEPT } from '../read-file.js';
import { S, today, targets, newJob, runJob, validate, load, myName, people, cats, depts, lostNote, keepsMemo, persist } from '../state.js';
import { canDrive, saveFile, AuthError } from '../google.js';
import { store } from '../store.js';
import { INFO, pic, join } from '../info.js';
import { weekday } from '../core.js';
import { undoAct } from './rows.js';
import { timeBox } from './timebox.js';
import { $, $$, esc, toast, openDialog, closeDialog, dlgHead } from '../ui.js';

let turn = 0, more = null; // more: 열려 있는 창에 파일을 더 넣는 함수
export function openImporter({ files = [], text = '', paste = false, picked = targets().filter(t => t.on).map(t => t.id) } = {}) {
  const ts = targets(); let rows = [], scan = false, saving = false; const kept = []; // 지금까지 고른 원본
  const el = openDialog(`${dlgHead('파일에서 할 일 만들기')}<form autocomplete="off" class="imp">
    <div class="pickers"><label class="btn cam" for="i-cam">${pic('camera')}사진 찍기</label><label class="btn" for="i-file">${pic('file')}파일 고르기</label></div><p class="sub">공문(HWPX, HWP), PDF, 워드, 사진을 읽습니다.<span class="pc"> 여기에 끌어 놓거나 화면 캡처를 붙여 넣어도 됩니다.</span></p><input type="file" id="i-cam" class="pick" accept="image/*" capture="environment"><input type="file" id="i-file" class="pick" accept="${ACCEPT}" multiple>
    <p class="sub">파일은 이 기기 안에서 읽습니다. 아래 ‘원본 파일도 저장’에 체크할 때만 내 구글 드라이브에 올립니다.</p>
    <details id="i-src"><summary>글로 붙여 넣기</summary><textarea id="i-text" rows="6" aria-label="공문이나 메시지 내용" placeholder="공문 내용이나 메시지를 붙여 넣으세요"></textarea><button type="button" class="btn" id="i-find">할 일 찾기</button></details>
    <p id="i-step" role="status"></p><div id="i-all" hidden><span class="lead">모두에게 넣기</span><label>${pic('owner')}담당<input data-all="owner" list="i-owners" maxlength="60" value="${esc(myName())}"></label><label>${pic('cat')}분류<input data-all="cat" list="i-cats" maxlength="60" placeholder="예: 예산, 행사"></label><label>${pic('dept')}부서<input data-all="dept" list="i-depts" maxlength="60" placeholder="예: 교무부"></label></div>
    <datalist id="i-owners">${people().map(n => `<option value="${esc(n)}">`).join('')}</datalist><datalist id="i-cats">${cats().map(n => `<option value="${esc(n)}">`).join('')}</datalist><datalist id="i-depts">${depts().map(n => `<option value="${esc(n)}">`).join('')}</datalist><div id="i-list"></div><button type="button" class="link" id="i-add">+ 직접 추가</button>
    <div id="i-save" hidden><div id="i-to" hidden>${ts.map(t => `<label class="check"><input type="checkbox" name="to" value="${esc(t.id)}" ${picked.includes(t.id) ? 'checked' : ''}><span>${esc(t.name)}</span></label>`).join('') || '<p class="none">저장할 시트나 캘린더가 없습니다. 설정에서 먼저 연결해 주세요.</p>'}</div><div id="i-orig" hidden>${canDrive() ? `<label class="check"><input type="checkbox" id="i-keep" ${store.get('keep') ? 'checked' : ''}><span>원본 파일도 내 드라이브에 저장</span></label><p class="sub" id="i-names"></p>` : '<p class="sub">원본 파일까지 저장하려면 설정에서 ‘파일 저장’을 켜 주세요.</p>'}</div><p class="sub lost" role="status"></p></div><div class="ibar" hidden><p class="msg bad" role="alert"></p><button class="btn main wide"></button></div></form>`, 'wide');
  const fm = $('form', el), step = t => { $('#i-step').textContent = t; }, btn = $('.main', fm), live = n => n === turn && fm.isConnected;
  const common = k => $(`[data-all=${k}]`, fm).value.trim(), dests = () => $$('[name=to]:checked', fm).map(x => ts.find(t => t.id === x.value));
  // 파일이 하나뿐이면 직접 추가한 일에도 그 파일을 잇는다
  const fileOf = r => $('#i-keep')?.checked ? r.src || (kept.length === 1 ? kept[0] : null) : null;
  const doc = (r, link = fileOf(r) ? '파일' : '') => ({ title: r.title.replace(/\s*\n\s*/g, ' ').trim(), date: r.date, time: r.time, end: r.time ? r.end : '', owner: (r.owner ?? common('owner')).trim(), cat: (r.cat ?? common('cat')).trim(), dept: (r.dept ?? common('dept')).trim(), memo: join({ ...r, file: link || r.file, note: r.memo }), done: false });
  const lost = () => { $('.lost', fm).textContent = lostNote(dests(), rows.filter(r => r.on && !r.saved).map(r => doc(r))); };
  const brief = r => { const d = doc(r); if (r.open) return '접기'; return [d.owner && `담당 ${d.owner}`, d.cat && `분류 ${d.cat}`, d.dept && `부서 ${d.dept}`, r.place && `장소 ${r.place}`, r.phone && `전화 ${r.phone}`, r.url && '링크', r.memo.trim() && '메모', fileOf(r) && '파일'].filter(Boolean).join(', ') || '담당, 장소, 전화, 링크 '; };
  const count = () => { const n = rows.filter(r => r.on && !r.saved).length; btn.textContent = n ? `${n}개 저장` : '저장할 일을 골라 주세요'; btn.disabled = !n; if (rows.some(r => !r.saved)) fm.dataset.dirty = 1; else delete fm.dataset.dirty; lost(); orig(); };
  const orig = () => { $('#i-orig').hidden = !kept.length; if (!$('#i-names')) return; const fs = [...new Set(rows.filter(r => r.on && !r.saved).map(fileOf).filter(Boolean))]; $('#i-names').textContent = fs.length ? `${fs.map(f => f.name).join(', ')}을(를) 저장합니다. 나만 볼 수 있습니다.` : ''; };
  const draw = () => {
    $('#i-list').innerHTML = rows.length ? `<ul class="ilist">${rows.map((r, n) => `<li class="${r.saved ? 'saved' : ''}" data-n="${n}"><input type="checkbox" data-f="on" aria-label="저장하기" ${r.on ? 'checked' : ''} ${r.saved ? 'disabled' : ''}><div><span class="it"><textarea rows="1" data-f="title" aria-label="할 일" maxlength="300" ${r.saved ? 'disabled' : ''}>${esc(r.title)}</textarea>${r.saved ? '' : `<button type="button" class="del" data-rm aria-label="목록에서 빼기" title="목록에서 빼기">✕</button>`}</span>
      <span class="iw"><input type="date" data-f="date" aria-label="날짜" value="${esc(r.date)}" ${r.saved ? 'disabled' : ''}><b>${r.date ? `(${weekday(r.date)})` : ''}</b>${timeBox(r.time, r.end, k => `data-f="${k}"`, r.saved ? 'disabled' : '')}</span>${r.from ? `<small>${esc(r.from)}</small>` : ''}${r.saved ? '' : `<details ${r.open ? 'open' : ''}><summary>${esc(brief(r))}</summary><div class="im"><label>${pic('owner')}담당<input data-f="owner" list="i-owners" maxlength="60" value="${esc(r.owner ?? common('owner'))}"></label><label>${pic('cat')}분류<input data-f="cat" list="i-cats" maxlength="60" value="${esc(r.cat ?? common('cat'))}"></label><label>${pic('dept')}부서<input data-f="dept" list="i-depts" maxlength="60" value="${esc(r.dept ?? common('dept'))}"></label>${Object.keys(INFO).filter(k => k !== 'file' && k !== 'roll').map(k => `<label ${k === 'phone' ? '' : 'class="w"'}>${pic(k)}${INFO[k]}<input data-f="${k}" maxlength="500" value="${esc(r[k] || '')}"></label>`).join('')}<label class="w">${pic('memo')}메모<textarea rows="1" data-f="memo" maxlength="2000">${esc(r.memo)}</textarea></label></div></details>`}${r.warn ? `<small class="bad">${esc(r.warn)}</small>` : ''}${r.err ? `<small class="bad">${esc(r.err)}</small>` : ''}${r.saved ? '<small class="good">저장했습니다</small>' : ''}</div></li>`).join('')}</ul>` : '';
    $('.ibar', fm).hidden = $('#i-save').hidden = $('#i-all').hidden = !rows.length; $$('.ilist textarea', fm).forEach(grow); count();
  };
  const grow = x => { x.style.height = 'auto'; x.style.height = x.scrollHeight + 'px'; };
  const row = t => ({ ...t, from: t.memo, memo: [t.memo, t.doc].filter(Boolean).join('\n'), job: newJob() });
  // 날짜가 없는 공문은 제목으로 한 줄 만들어 날짜만 고르게 한다
  const scan1 = t => { const r = findTasks(t, today()); if (!r.tasks.length && r.subject) { r.bare = true; r.tasks = [{ on: true, title: r.about, date: '', time: '', end: '', place: '', phone: '', url: '', memo: '', warn: '공문에서 날짜를 찾지 못했습니다. 날짜를 골라 주세요.' }]; } r.tasks.forEach(x => { x.doc = r.doc; }); return r; };
  const put = (ts, add, src) => { const old = add ? rows : []; rows = [...old, ...ts.filter(t => !old.some(r => r.title === t.title && r.date === t.date)).map(t => ({ ...row(t), src: t.src || src }))]; };
  const find = (text, more = [], add, src) => {
    const { tasks, bare } = scan1(text); put(tasks, add, src); draw();
    const past = tasks.filter(t => t.date && t.date < today()).length;
    step([bare ? '날짜가 적힌 할 일이 없어 공문 제목으로 한 줄을 만들었습니다.' : tasks.length ? `할 일 ${tasks.length}개를 찾았습니다. 날짜를 확인하고 저장하세요.` : text.trim() ? '날짜가 적힌 할 일을 찾지 못했습니다. 아래 ‘읽은 글’에서 내용을 확인해 주세요.' : '글자를 찾지 못했습니다.', past && '지난 날짜와 날짜의 뜻이 분명하지 않은 것은 골라 두지 않았습니다.', scan && '사진은 글자를 잘못 읽을 수 있으니 날짜를 꼭 원본과 비교해 주세요.', ...more].filter(Boolean).join(' '));
    if (text.trim()) { $('#i-src summary').textContent = '읽은 글 보기'; if (!tasks.length) $('#i-src').open = true; }
  };
  const read = async list => {
    if (!list.length || saving) return; const no = ++turn, out = [], from = [], bad = [], had = $('#i-text').value.trim(); scan = false; btn.disabled = true;
    for (const f of list) {
      if (!kept.some(x => x.name === f.name && x.size === f.size && x.lastModified === f.lastModified)) kept.push(f);
      const head = list.length > 1 ? f.name + ': ' : ''; step(head + '읽는 중');
      try { const t = await readFile(f, m => live(no) && step(head + m)); if (!live(no)) return; out.push(String(t)); from.push(f); scan ||= !!t.scan; if (t.skipped) bad.push(`${f.name}은(는) 길어서 ${t.skipped}쪽을 읽지 못했습니다.`); }
      catch (e) { if (!live(no)) return; bad.push(`${f.name}: ${/fetch|import/i.test(e.message) ? '읽는 도구를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.' : e.message}`); }
    }
    // 파일마다 공문 제목이 다르므로 따로 찾아 합친다
    $('#i-text').value = [had, ...out].filter(Boolean).join('\n\n'); if (!out.length) { count(); return step(bad.join(' ')); }
    if (out.length === 1) return find(out[0], bad, true, from[0]);
    const all = out.flatMap((t, i) => scan1(t).tasks.map(x => ({ ...x, src: from[i] }))); put(all, true); draw(); $('#i-src summary').textContent = '읽은 글 보기'; step([`파일 ${out.length}개에서 할 일 ${all.length}개를 찾았습니다. 날짜를 확인하고 저장하세요.`, ...bad].join(' '));
  };
  $('#i-file').onchange = $('#i-cam').onchange = e => { read([...e.target.files]); e.target.value = ''; };
  $('#i-add').onclick = () => { rows.push(row({ on: true, title: '', date: today(), time: '', end: '', place: '', phone: '', url: '', memo: '' })); draw(); $$('[data-f=title]', fm).at(-1).focus(); };
  $('#i-list').onclick = e => { if (!e.target.closest('[data-rm]')) return; const n = +e.target.closest('li').dataset.n; rows.splice(n, 1); draw(); ($$('[data-rm]', fm)[n] || $('#i-add')).focus(); };
  $('#i-find').onclick = () => { turn++; scan = false; find($('#i-text').value); };
  fm.onpaste = e => { const fs = [...e.clipboardData.files]; if (fs.length) { e.preventDefault(); read(fs); } };
  $('#i-list').oninput = e => { const li = e.target.closest('li'), k = e.target.dataset.f, r = li && k && rows[li.dataset.n]; if (!r) return; r[k] = k === 'on' ? e.target.checked : e.target.value; if (k === 'date') $('b', li).textContent = r.date ? `(${weekday(r.date)})` : ''; if (k === 'title' || k === 'memo') grow(e.target); $('summary', li).textContent = brief(r); if (k !== 'on' && !r.on) { r.on = true; $('[data-f=on]', li).checked = true; } count(); };
  $('#i-list').addEventListener('toggle', e => { const r = rows[e.target.closest('li')?.dataset.n]; if (r) { r.open = e.target.open; $('summary', e.target).textContent = brief(r); $$('textarea', e.target).forEach(grow); } }, true);
  // 모두에게 넣은 값은 따로 고치지 않은 일에만 들어간다
  $('#i-all').oninput = () => { $$('.ilist li', fm).forEach(li => { const r = rows[li.dataset.n]; if (r.saved) return; for (const k of ['owner', 'cat', 'dept']) if (r[k] == null) $(`[data-f=${k}]`, li).value = common(k); $('summary', li).textContent = brief(r); }); lost(); };
  $('#i-to').onchange = lost;
  if ($('#i-keep')) $('#i-keep').onchange = e => { persist('keep', e.target.checked); $$('.ilist li', fm).forEach(li => { const s = $('summary', li); if (s) s.textContent = brief(rows[li.dataset.n]); }); count(); };
  fm.onsubmit = async e => {
    e.preventDefault(); const msg = $('.msg', fm), to = dests(), todo = rows.filter(r => r.on && !r.saved); msg.textContent = '';
    if (!to.length) return void (msg.textContent = '저장할 곳을 아직 모릅니다. 설정의 ‘저장할 곳’을 확인해 주세요.');
    if (todo.some(fileOf) && !keepsMemo(to)) return void (msg.textContent = '고른 시트에 메모 열이 없어 파일을 이어 둘 수 없습니다. 설정에서 저장할 곳을 내 캘린더로 바꾸거나, 원본 저장을 꺼 주세요.');
    for (const r of todo) { const d = doc(r), wrong = validate(d, to.some(t => t.kind === 'cal')); if (wrong) return void (msg.textContent = (d.title ? `‘${d.title}’: ` : '') + wrong); }
    const lock = $$('input,textarea,button', fm); lock.forEach(x => x.disabled = true); saving = true; let n = 0;
    for (const r of todo) { btn.textContent = `${todo.length}개 중 ${++n}개째 저장 중`; r.err = ''; const f = fileOf(r); let link = '';
      // 파일을 못 올리면 그 일은 저장하지 않고 알린다. 체크를 풀면 파일 없이 저장된다
      if (f) try { btn.textContent = '파일을 드라이브에 저장하는 중'; link = await saveFile(f); } catch (e) { if (e instanceof AuthError) S.needLogin = true; r.err = `파일을 드라이브에 저장하지 못했습니다. ${e.message}`; continue; }
      if (await runJob(r.job, { d: doc(r, link), to })) r.saved = true; else r.err = Object.values(r.job.errs).join(' / '); }
    lock.forEach(x => x.disabled = false); saving = false; const ok = todo.filter(r => r.saved).length; if (ok) load(); if (!fm.isConnected) return;
    if (ok === todo.length) { delete fm.dataset.dirty; closeDialog(); toast(`할 일 ${ok}개를 저장했습니다.${S.demo ? ' 예시라서 실제 시트와 캘린더에는 들어가지 않습니다.' : ''}`, undoAct(rows.filter(r => r.saved).map(r => r.job))); } else { draw(); msg.textContent = `${todo.length - ok}개를 저장하지 못했습니다. 다시 누르면 실패한 것만 저장합니다.`; }
  };
  more = read; if (text.trim()) { $('#i-text').value = text; find(text); }
  if (files.length) read(files); else if (paste && !text.trim()) { $('#i-src').open = true; $('#i-text').focus(); step('복사한 글을 아래 칸에 붙여 넣고 ‘할 일 찾기’를 눌러 주세요.'); }
}
// 화면 어디에나 파일을 끌어 놓으면 연다
export function watchDrop() {
  const has = e => [...(e.dataTransfer?.types || [])].includes('Files');
  addEventListener('dragover', e => { if (has(e)) { e.preventDefault(); document.body.classList.add('dropping'); } });
  addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('dropping'); });
  addEventListener('drop', e => { document.body.classList.remove('dropping'); if (!has(e)) return; e.preventDefault(); const d = $('#dialog'); if (d.open) return void ($('.imp', d) ? more([...e.dataTransfer.files]) : toast('열려 있는 창을 먼저 저장하거나 닫아 주세요.')); if ($('#board') || S.groups.length || S.at) openImporter({ files: [...e.dataTransfer.files] }); });
}
