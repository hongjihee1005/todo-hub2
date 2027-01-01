// 자세히 입력·수정 창
import { addDays, fromISO, weekday, span12 } from '../core.js';
import { store } from '../store.js';
import { S, today, people, cats, depts, addDept, colorOf, targets, sourceOf, newJob, runJob, validate, load, changed, lostNote, canDelete, removeTask, seriesOf, remindOn, keepsMemo, persist, stores, lostEdit, shrinks, SHIFTED } from '../state.js';
import { $, $$, esc, toast, openDialog, closeDialog } from '../ui.js';
import { copyText, mailTag, fillMail } from './share.js';
import { deptList } from './depts.js';
import { timeBox, setTime } from './timebox.js';
import { KINDS, yearEnd, repeatText } from '../repeat.js';
import { hasRemind, remindBy, remindAt, canDrive, saveFile, AuthError } from '../google.js';
import { INFO, pic, tab, split, join, dial, texts, safeUrl, readRoll, writeRoll, freshRoll } from '../info.js';
import { srcTag, again, undoAct, dateText, brief, day1, moved } from './rows.js';
// 폰에서는 공유 창을 열어 카카오톡 같은 앱을 고른다
const canSend = !!navigator.share && matchMedia('(pointer:coarse)').matches;
const WHEN = { eve: '전날 오후 6시', m60: '1시간 전', m10: '10분 전' }, EXTRA = { rep: '반복', cat: '분류', dept: '부서', ...INFO, roll: '회수표' }; // 쓸 때만 펼치는 칸
const KEYS = ['title', 'date', 'time', 'end', 'owner', 'cat', 'dept', 'memo'];

let lastRoll = store.get('rollN', 25); // 지난번 회수표의 끝 번호
const holds = (k, i) => i.kind === 'cal' || S.sheets.find(s => s.id === i.src)?.cols[k] != null, NAMED = { cat: '분류', dept: '부서' };
// g: 고칠 할 일(없으면 새로 입력) / job: 일부 실패한 저장을 이어서 할 때
export function openEditor({ g, draft, picked = [], job = newJob(), onSaved = () => {} }) {
  const v = g || draft, had = split(v.memo), ts = targets().filter(t => !g?.items.some(i => i.src === t.id)), merged = g?.items.some(i => i.dateMerged);
  const st = id => `<i data-st="${esc(id)}"></i>`;
  // 이름표를 눌러 고르고, 목록에 없는 이름은 '직접 쓰기'로 적는다
  const locked = g && !g.items.some(i => i.canEdit), lacks = k => g && !locked && !g.items.some(i => holds(k, i)), noCol = k => lacks(k) ? `<p class="sub in">이 시트에는 ‘${NAMED[k]}’ 열이 연결되어 있지 않아 ${NAMED[k]}를 저장할 수 없습니다.</p>` : '';
  const whos = (k, all) => all.slice(0, k === 'dept' ? 40 : 12).map(n => `<button type="button" class="who" data-pick="${esc(n)}" style="--c:${colorOf(n, k)}">${esc(n)}</button>`).join('');
  const picks = (k, name, all) => `<div class="fr ${k === 'owner' ? 'g' : ''}" ${k === 'owner' ? '' : `data-info="${k}" ${v[k] ? '' : 'hidden'}`} role="group" aria-label="${name}"><span class="fl" aria-hidden="true">${pic(k)}${name}</span><div class="ws ${k !== 'owner' && S.by !== k ? 'plain' : ''}" data-k="${k}">${whos(k, all)}<button type="button" class="more" data-more>더 보기</button><button type="button" class="own-in" data-own="${k}" aria-label="${name} 직접 쓰기">+ 직접</button><input id="e-${k}" aria-label="${name} 직접 쓰기" placeholder="${{ cat: '예: 예산, 행사', dept: '예: 교무부' }[k] || '이름'}" value="${esc(v[k] || '')}" hidden>${k === 'dept' ? '<button type="button" class="own-in" data-manage aria-expanded="false" aria-controls="e-depts" aria-label="부서 목록 고치기">고치기</button><div id="e-depts" hidden></div>' : ''}${noCol(k)}</div></div>`;
  const bells = g ? g.items.filter(i => i.kind === 'cal' && i.canEdit) : [];
  const root = openDialog(`<form autocomplete="off"><h2 class="vh">${g ? '할 일 수정' : '새 할 일'}</h2>
    <div class="eh"><button type="button" class="x" data-act="close" aria-label="닫기" title="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><textarea id="e-title" rows="1" maxlength="500" aria-label="할 일" placeholder="할 일">${esc(v.title)}</textarea></div>
    <div class="fr g"><label class="fl" for="e-date">${pic('date')}날짜</label><div><span class="dt"><input type="date" id="e-date" value="${esc(v.date)}"><b id="e-wd"></b></span><span class="jump" role="group" aria-label="날짜 바로 고르기"><button type="button" data-d="0">오늘</button><button type="button" data-d="1">내일</button><button type="button" data-d="mon"  aria-label="다음 월요일"><i>다음 </i>월요일</button></span>${merged ? '<p class="sub">병합된 날짜 칸이 있어, 그 시트의 날짜는 시트에서 직접 바꿔야 합니다.</p>' : ''}</div></div>
    <div class="fr"><span class="fl">${pic('time')}시간</span><div><button type="button" id="addtime">시간 넣기</button><span class="tm">${timeBox(v.time, v.end, k => `id="e-${k}"`)}<button type="button" id="notime" aria-label="시간 지우기" title="시간 지우기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></span></div></div>
    ${g ? '' : `<div class="fr" data-info="rep" ${v.repeat ? '' : 'hidden'}><label class="fl" for="e-rep">${pic('repeat')}반복</label><div><select id="e-rep"><option value="">안 함</option>${Object.entries(KINDS).map(([k, n]) => `<option value="${k}" ${v.repeat?.f === k ? 'selected' : ''}>${n}</option>`).join('')}</select><span class="ru" hidden><input type="date" id="e-until" aria-label="반복이 끝나는 날짜" value="${esc(v.repeat?.until || '')}">까지</span><small id="e-reptext" role="status"></small></div></div>`}
    ${(g ? bells.length : picked.some(id => id.startsWith('cal:'))) ? `<div class="fr" id="e-bell"><span class="fl">${pic('bell')}알림</span><div><button type="button" class="tog" id="e-remind" aria-pressed="${g ? bells.every(hasRemind) : v.remind ?? remindOn()}">${remindAt().map(k => WHEN[k]).join(', ')}</button><small class="sub">${remindBy().map(m => ({ popup: '구글 캘린더 알림', email: '메일' }[m])).join(', ')}</small></div></div>` : ''}
    ${picks('owner', '담당', people())}${picks('cat', '분류', cats())}${picks('dept', '부서', depts())}
    <div class="fr"><label class="fl" for="e-memo">${pic('memo')}메모</label><div><textarea id="e-memo" rows="1" placeholder="덧붙일 내용">${esc(had.note)}</textarea></div></div>
    ${[["place", "예: 3층 대회의실", "text"], ["phone", "예: 051-123-4567", "tel"], ["url", "https://", "url"], ["file", "파일 이름이나 주소", "text"], ["roll", "", "text"]].map(([k, ph, mode]) => `<div class="fr" data-info="${k}" ${had[k] ? '' : 'hidden'}><label class="fl" for="e-${k}">${pic(k)}${EXTRA[k]}</label>${k === 'roll' ? `<div class="rolls"><span class="ln"><span><input type="number" id="e-rolln" min="1" max="60" inputmode="numeric" aria-label="몇 번까지 있는지">번까지</span><b id="e-left" role="status"></b><button type="button" class="del" data-off="roll" aria-label="회수표 지우기" title="회수표 지우기">✕</button></span><div id="e-nums" role="group" aria-label="낸 번호"></div><small>낸 번호를 누르세요. 번호만 메모에 저장합니다. 이름은 적지 마세요.</small><input id="e-roll" value="${esc(had.roll)}" hidden></div></div>` : `<div class="ln"><input id="e-${k}" inputmode="${mode}" maxlength="500" placeholder="${ph}" value="${esc(had[k])}">${k === 'file' ? `<span id="e-fname" hidden></span>` : ''}${k === 'place' ? '' : `<a class="link go" data-go="${k}" target="_blank" rel="noopener noreferrer" hidden>${k === 'phone' ? '전화' : '열기'}</a>${k === 'phone' ? '<a class="link sms" data-go="sms" hidden>문자</a>' : ''}`}<button type="button" class="del" data-off="${k}" aria-label="${INFO[k]} 지우기" title="${INFO[k]} 지우기">✕</button></div>${k === 'file' ? `<div class="fways" role="group" aria-label="파일 붙이는 방법">${canDrive() ? '<label class="btn up" for="e-pick">내 기기</label><input type="file" id="e-pick" class="pick" aria-label="내 기기에서 파일 고르기">' : '<button type="button" class="btn up" id="e-pickoff">내 기기</button>'}<a class="btn up" id="e-find" href="https://drive.google.com/drive/my-drive" target="_blank" rel="noopener noreferrer">드라이브 찾기</a><button type="button" class="btn up" id="e-paste" aria-label="복사한 주소 붙여 넣기">붙여 넣기</button><small id="e-fhint" role="status" hidden></small></div>` : ''}</div>`}`).join('')}
    <div class="fr g" id="e-more"><span class="fl">${pic('plus')}추가</span><div class="adds">${Object.keys(EXTRA).filter(k => k !== 'rep' || !g).map(k => `<button type="button" data-add="${k}">${pic(k === 'rep' ? 'repeat' : k)}${EXTRA[k]}</button>`).join('')}</div></div>
    ${g ? `<div class="fr"><span class="fl">${pic('save')}저장</span><div class="at">${g.items.map(i => `<span>${srcTag(i.src)}${i.canEdit ? '' : `<small>${i.site ? '사이트에서 가져온 일정은 보기 전용입니다' : i.auto ? '자동으로 읽는 시트는 보기 전용입니다' : i.plan ? '월별 계획표는 보기 전용입니다' : '보기 권한만 있어 수정되지 않습니다'}</small>`}${st(i.src)}</span>`).join('')}</div></div>` : ''}
    ${ts.length ? `<details class="to ${g ? '' : 'dest'}" ${g ? '' : 'hidden'}><summary>${g ? '다른 곳에도 추가' : `${pic('save')}<span id="e-where"></span>`}</summary><div>${ts.map(t => `<label class="check"><input type="checkbox" name="to" value="${esc(t.id)}" ${picked.includes(t.id) ? 'checked' : ''}>${srcTag(t.id)}${st(t.id)}</label>`).join('')}</div></details>` : ''}
    <div class="ef"><p class="sub lost" role="status"></p>${g ? `<button type="button" class="link erase">${tab('trash', '삭제')}</button><button type="button" class="link" id="e-again">${tab('plus', '새로 만들기')}</button><button type="button" class="link" id="e-tell" aria-label="${canSend ? '카톡 등에 보내기' : '전달 글 복사'}">${tab('send', canSend ? '카톡 등' : '글 복사')}</button>${mailTag('e-mail', 'link')}` : ''}<p class="msg bad" role="alert"></p><button class="btn main">${g ? '수정 저장' : '저장'}</button></div></form>`, 'edit');
  const fm = $('form', root), btn = $('.main', fm), msg = $('.msg', fm), all = $$('input,select,textarea,button:not(.main,.x)', fm), dirty = () => { fm.dataset.dirty = 1; };
  const grow = x => { x.style.height = 'auto'; x.style.height = x.scrollHeight + 'px'; };
  const drawDate = () => { const d = $('#e-date').value; $('#e-wd').textContent = d ? `(${weekday(d)})` : ''; $$('.jump button', fm).forEach(b => b.setAttribute('aria-pressed', d === jump(b.dataset.d))); };
  const jump = k => { const t = today(); return k === 'mon' ? addDays(t, 7 - (fromISO(t).getDay() + 6) % 7) : addDays(t, +k); };
  const rep = () => $('#e-rep')?.value ? { f: $('#e-rep').value, until: $('#e-until').value, ...(v.repeat?.day && v.date === $('#e-date').value && $('#e-rep').value === 'month' && { day: v.repeat.day }) } : null;
  const drawRep = () => { const on = !!$('#e-rep')?.value; if (!$('#e-rep')) return; $('.ru', fm).hidden = !on; if (on && !$('#e-until').value && $('#e-date').value) $('#e-until').value = yearEnd($('#e-date').value); const r = rep(); $('#e-reptext').textContent = r?.until && $('#e-date').value ? repeatText($('#e-date').value, r) : ''; };
  const bell = $('#e-remind'), rings = () => bell?.getAttribute('aria-pressed') === 'true', rang = rings();
  if (bell) bell.onclick = () => { bell.setAttribute('aria-pressed', !rings()); dirty(); };
  const drawTime = on => { $('.tm', fm).hidden = !on; $('#addtime').hidden = on; };
  $('.jump', fm).onclick = e => { const k = e.target.closest('[data-d]')?.dataset.d; if (k) { dirty(); $('#e-date').value = jump(k); drawDate(); drawRep(); } };
  $('#addtime').onclick = () => { drawTime(true); $('#e-time').focus(); if (matchMedia('(pointer:coarse)').matches) try { $('#e-time').showPicker(); } catch { /* 칸을 눌러 연다 */ } };
  $('#notime').onclick = () => { if ($('#e-time').value || $('#e-end').value) dirty(); setTime($('.tp', fm), '', ''); drawTime(false); drawLost(); $('#addtime').focus(); };
  $('#e-title').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); fm.requestSubmit(); } };
  drawDate(); drawRep(); drawTime(!!(v.time || v.end)); $$('textarea', fm).forEach(grow);
  // 장소·전화·링크는 쓸 때만 칸을 펼치고, ✕로 지운다
  let pick = null; // 저장을 누를 때 드라이브에 올릴 파일
  const setPick = f => { pick = f; $('#e-fname').textContent = f ? `${f.name} (저장을 누르면 내 드라이브에 올립니다)` : ''; $('#e-fname').hidden = !f; $('#e-file').hidden = !!f; };
  const hint = t => { $('#e-fhint').textContent = t; $('#e-fhint').hidden = !t; };
  if ($('#e-pickoff')) $('#e-pickoff').onclick = () => hint('내 기기의 파일을 붙이려면 설정 → 연결 → ‘파일 저장’을 먼저 켜 주세요. 파일이 내 구글 드라이브에 올라갑니다.');
  // 드라이브 전체를 보는 권한은 받지 않는다. 드라이브의 검색 화면을 열고, 복사해 온 링크를 붙인다
  $('#e-find').onclick = e => { const t = $('#e-file').value.trim(); e.currentTarget.href = t && !safeUrl(t) ? 'https://drive.google.com/drive/search?q=' + encodeURIComponent(t) : 'https://drive.google.com/drive/my-drive'; hint('드라이브에서 파일의 ‘링크 복사’를 누르고 돌아와 ‘붙여 넣기’를 누르세요.'); };
  $('#e-paste').onclick = async () => { let t = ''; try { t = await navigator.clipboard.readText(); } catch { $('#e-file').focus(); return hint('칸을 길게 눌러(PC는 Ctrl+V) 직접 붙여 넣어 주세요.'); } const u = safeUrl(t); if (!u) return hint('복사한 것이 주소가 아닙니다. 드라이브에서 ‘링크 복사’를 먼저 눌러 주세요.'); $('#e-file').value = u; hint(''); msg.textContent = ''; dirty(); drawGo(); };
  if ($('#e-pick')) $('#e-pick').onchange = e => { const f = e.target.files[0]; if (f) { setPick(f); drawGo(); msg.textContent = ''; } e.target.value = ''; };
  const info = (k, on) => { $(`[data-info=${k}]`, fm).hidden = !on; $(`[data-add=${k}]`, fm).hidden = on; $('#e-more').hidden = !$$('[data-add]', fm).some(b => !b.hidden); };
  const filled = { ...had, rep: v.repeat, cat: v.cat, dept: v.dept };
  Object.keys(EXTRA).filter(k => $(`[data-add=${k}]`, fm)).forEach(k => info(k, !!filled[k]));
  $$('[data-add]', fm).forEach(b => b.onclick = () => { const k = b.dataset.add; info(k, true); if (k === 'cat' || k === 'dept') return ($(`[data-info=${k}] .who`, fm) || $(`[data-own=${k}]`, fm)).focus(); if (k === 'roll') { if (!$('#e-roll').value) setRoll(freshRoll(Math.min(60, lastRoll))); return $('#e-rolln').focus(); } $(k === 'file' && canDrive() ? '#e-pick' : '#e-' + k).focus(); });
  $$('[data-off]', fm).forEach(b => b.onclick = () => { const k = b.dataset.off, f = $('#e-' + k); if (f.value) dirty(); f.value = ''; if (k === 'file') setPick(null); info(k, false); drawGo(); $(`[data-add=${k}]`, fm).focus(); });
  // 회수표: 번호를 누르면 낸 것으로 바뀐다
  const roll = () => readRoll($('#e-roll', fm).value), setRoll = r => { $('#e-roll').value = writeRoll(r); dirty(); drawRoll(); };
  const drawRoll = () => { const r = roll(); if (!r) return; if (document.activeElement !== $('#e-rolln')) $('#e-rolln').value = r.n; $('#e-left').textContent = r.left.length ? `미제출 ${r.left.length}명` : '모두 냄'; $('#e-nums').innerHTML = Array.from({ length: r.n }, (_, i) => `<button type="button" data-no="${i + 1}" aria-pressed="${!r.left.includes(i + 1)}">${i + 1}</button>`).join(''); };
  $('#e-nums').onclick = e => { const n = +e.target.dataset.no, r = roll(); if (!n || !r) return; setRoll({ n: r.n, left: r.left.includes(n) ? r.left.filter(x => x !== n) : [...r.left, n] }); $(`[data-no="${n}"]`, fm).focus({ preventScroll: true }); };
  $('#e-rolln').oninput = e => { const n = e.target.valueAsNumber, r = roll(); if (!(Number.isInteger(n) && n >= 1 && n <= 60)) return; lastRoll = n; persist('rollN', n); setRoll({ n, left: [...(r?.left || []).filter(x => x <= n), ...Array.from({ length: Math.max(0, n - (r?.n || 0)) }, (_, i) => (r?.n || 0) + i + 1)] }); };
  $('#e-rolln').onkeydown = e => { if (e.key === 'Enter') e.preventDefault(); };
  drawRoll();
  if (g) {
    $('#e-again').onclick = () => { if (fm.dataset.dirty) return void (msg.textContent = '고친 내용을 먼저 저장하거나 닫아 주세요.'); openEditor({ draft: again(g), picked: targets().filter(t => t.on).map(t => t.id) }); };
    const tell = () => [`[업무 안내] ${g.title}`, g.date && `기한: ${dateText(g.date)}${g.until ? ` ~ ${dateText(g.until)}` : ''}${g.time ? ' ' + span12(g.time, g.end) : ''}`, g.owner && `담당: ${g.owner}`, g.dept && `부서: ${g.dept}`, had.place && `장소: ${had.place}`, had.phone && `전화: ${had.phone}`, had.url && `링크: ${had.url}`, had.note].filter(Boolean).join('\n');
    $('#e-mail').onclick = e => fillMail(e.currentTarget, `[업무 안내] ${g.title}`, tell());
    $('#e-tell').onclick = async () => { const text = tell(); if (canSend) try { return await navigator.share({ text }); } catch (x) { if (x.name === 'AbortError') return; } copyText(text, null, '전달할 글을 복사했습니다. 메신저에 붙여 넣으세요.'); };
  }
  // 삭제는 어디에서 지워지는지 보여 주고 한 번 더 묻는다
  if (g) $('.erase', fm).onclick = () => {
    const mine = g.items.filter(canDelete), rest = g.items.filter(i => !canDelete(i)), series = seriesOf(g), nm = xs => xs.map(i => `‘${sourceOf(i.src).name}’`).join(', '), ef = $('.ef', fm);
    if (!mine.length) return void (msg.textContent = `${nm(rest)}의 일은 지울 수 없습니다. 내 캘린더와, 설정에서 ‘내 문서’로 켠 시트의 일만 지웁니다. 화면에서 없애려면 완료로 체크하세요.`);
    const box = document.createElement('div'); box.className = 'ef ask'; box.innerHTML = `<p>${esc(`${nm(mine)}에서 지울까요?${mine.some(i => i.kind === 'sheet') ? ' 시트에서는 그 행 전체가 지워집니다.' : ''}${series ? ` ‘이날부터 모두’를 누르면 ${[series.cals.length && '이날과 그 뒤의 반복 일정', series.rows.length && `시트에서 이날부터 제목이 같은 ${series.rows.length}개 행`].filter(Boolean).join('과 ')}을 지웁니다.` : ''}${rest.length ? ` ${nm(rest)}에는 그대로 남습니다.` : ''}${had.file ? ' 드라이브에 저장한 파일은 지워지지 않습니다.' : ''}`)}</p><button type="button" class="btn" data-no>취소</button>${series ? '<button type="button" class="btn" style="color:var(--red)" data-all>이날부터 모두</button>' : ''}<button type="button" class="btn red" data-yes>${series ? '이날만' : '지우기'}</button>`;
    ef.hidden = true; ef.after(box); $('[data-no]', box).focus();
    $('[data-no]', box).onclick = () => { box.remove(); ef.hidden = false; $('.erase', fm).focus(); };
    const wipe = all => async e => { $$('button', box).forEach(x => x.disabled = true); e.target.textContent = '지우는 중'; const { errs, undo } = await removeTask(mine, all && series, g); delete fm.dataset.dirty; if (fm.isConnected) closeDialog(); toast(errs.length ? errs.join(' / ') : `‘${g.title}’을(를) ${all ? '이날부터 모두 ' : ''}지웠습니다.`, undo && { label: '되돌리기', ms: 12000, run: async () => { toast('되살리는 중입니다.'); const bad = await undo(); toast(bad.length ? bad.join(' / ') : `‘${g.title}’을(를) 되살렸습니다.`); } }); };
    $('[data-yes]', box).onclick = wipe(false); if (series) $('[data-all]', box).onclick = wipe(true);
  };
  const status = (id, t) => { const el = $$('[data-st]', fm).find(x => x.dataset.st === id); if (el) { el.textContent = t; el.className = { 저장됨: 'good', 실패: 'bad' }[t] || 'sub'; } };
  const showFailure = () => { if ($('.dest', fm)) $('.dest', fm).open = true;
    if ($('details', fm)) $('details', fm).open = true;
    msg.innerHTML = Object.entries(job.errs).map(([id, m]) => esc(`${sourceOf(id).name}: ${m}`)).join('<br>');
    fm.dataset.dirty = 1; btn.disabled = false; btn.textContent = job.ok.size ? '실패한 곳만 다시 저장' : '다시 저장';
    // 일부가 이미 저장됐으면 곳마다 내용이 달라지지 않도록 글자 칸을 잠근다
    all.forEach(x => x.disabled = job.ok.size > 0 && (x.name !== 'to' || job.ok.has(x.value)));
  };
  if (job.tries) { job.ok.forEach(id => status(id, '저장됨')); Object.keys(job.errs).forEach(id => status(id, '실패')); showFailure(); }

  const field = b => $('#e-' + b.closest('[data-k]').dataset.k);
  const parts = x => x.split(/\s*[,/·]\s*/).filter(Boolean);
  const ownInput = (k, on) => { $('#e-' + k).hidden = !on; $(`[data-own=${k}]`, fm).hidden = on; };
  const drawWho = () => $$('.who', fm).forEach(b => b.setAttribute('aria-pressed', parts(field(b).value).includes(b.dataset.pick) || field(b).value === b.dataset.pick));
  $$('.ws', fm).forEach(w => { const k = w.dataset.k, f = $('#e-' + k), known = depts().length && k === 'dept' ? depts() : $$('.who', w).map(b => b.dataset.pick);
    ownInput(k, !!f.value && !known.includes(f.value) && !parts(f.value).every(x => known.includes(x)));
    w.onclick = e => { const n = e.target.dataset.pick; if (n) { f.value = f.value === n ? '' : n; dirty(); ownInput(k, false); drawWho(); } if (e.target.dataset.own) { ownInput(k, true); f.focus(); f.select(); } }; });
  drawWho();
  // 부서 목록 고치기: 이름을 바꾸면 지금 고른 값도 따라 바뀐다
  const dw = $('[data-k=dept]', fm), panel = $('#e-depts', fm);
  $('[data-manage]', fm).onclick = e => { e.stopPropagation(); panel.hidden = !panel.hidden; e.currentTarget.setAttribute('aria-expanded', !panel.hidden); e.currentTarget.textContent = panel.hidden ? '고치기' : '닫기'; dw.classList.add('all'); drawLost(); if (!panel.hidden) deptList(panel, { onEdit: (was, now) => { const f = $('#e-dept'); if (was && now && parts(f.value).includes(was)) { f.value = parts(f.value).map(x => x === was ? now : x).join(', '); dirty(); } $$('.who', dw).forEach(b => b.remove()); dw.insertAdjacentHTML('afterbegin', whos('dept', depts())); ownInput('dept', !!f.value && !parts(f.value).every(x => depts().includes(x))); drawWho(); } }); };
  // 장소·전화·링크는 메모에 합쳐 저장한다. 손대지 않았으면 원래 메모를 그대로 둔다
  const memo = () => { const now = { place: $('#e-place').value.trim(), phone: $('#e-phone').value.trim(), url: $('#e-url').value.trim(), roll: $('#e-roll').value.trim(), file: pick ? '파일' : $('#e-file').value.trim(), note: $('#e-memo').value.trim() }; return Object.keys(now).every(k => now[k] === had[k].trim()) ? v.memo || '' : join(now); };
  const drawGo = () => { const t = dial($('#e-phone').value), u = safeUrl($('#e-url').value), w = pick ? '' : safeUrl($('#e-file').value), set = (k, h) => { const x = $(`[data-go=${k}]`, fm); x.hidden = !h; if (h) x.href = h; else x.removeAttribute('href'); }; set('phone', t && 'tel:' + t); set('sms', texts(t) && 'sms:' + texts(t)); set('url', u); set('file', w); $('.fways', fm).hidden = !!(pick || w); };
  drawGo();
  // 저장할 곳은 이름만 보이게 접어 두고, 하나도 안 골랐으면 펼친다
  const drawWhere = () => { const w = $('#e-where', fm), xs = $$('[name=to]:checked', fm).map(x => ts.find(t => t.id === x.value).name); if (!w) return; w.textContent = xs.length ? `${xs.join(', ')}에 저장` : '저장할 곳을 골라 주세요'; if (!xs.length) $('.dest', fm).open = true; };
  const drawLost = () => { drawWhere(); const d = Object.fromEntries(KEYS.map(k => [k, k === 'memo' ? memo() : $('#e-' + k).value.trim()])); $('.lost', fm).textContent = lostNote($$('[name=to]:checked', fm).map(x => ts.find(t => t.id === x.value)), [d]) || (g ? lostEdit(g.items.filter(i => i.canEdit), Object.fromEntries(KEYS.filter(k => d[k] !== (v[k] || '')).map(k => [k, d[k]]))) : ''); };
  drawLost(); fm.addEventListener('click', () => drawLost());
  fm.oninput = e => { dirty(); drawWho(); drawDate(); drawRep(); drawLost(); drawGo(); if (e.target.matches('textarea')) grow(e.target); };
  fm.onsubmit = async e => {
    e.preventDefault();
    const read = () => Object.fromEntries(KEYS.map(k => [k, k === 'memo' ? memo() : (k === 'title' ? $('#e-title').value.replace(/\s*\n\s*/g, ' ') : $('#e-' + k).value).trim()])), diff = d => g ? Object.fromEntries(KEYS.filter(k => d[k] !== (v[k] || '')).map(k => [k, d[k]])) : {};
    const extra = () => ({ done: false, ...(!g && { remind: rings() }), ...(rep() && { repeat: rep() }) }), ring = () => g && bell && rings() !== rang ? { remind: rings() } : {};
    let d = { ...read(), ...extra() }, ch = { ...diff(d), ...ring() };
    const to = $$('[name=to]:checked', fm).map(x => ts.find(t => t.id === x.value)), edits = g ? g.items.filter(i => i.canEdit && Object.keys(ch).some(k => stores(i, k, ch))) : [];
    msg.textContent = validate(d, to.some(t => t.kind === 'cal') || edits.some(i => i.kind === 'cal')) || (!to.length && !edits.length ? (g ? locked ? '보기 전용이라 여기서 고칠 수 없습니다. 원래 시트나 캘린더에서 고치거나, ‘다른 곳에도 추가’로 옮겨 적어 주세요.' : ch.cat != null || ch.dept != null ? `이 시트에는 ${NAMED[ch.cat != null ? 'cat' : 'dept']} 열이 연결되어 있지 않습니다. 시트에 ‘${NAMED[ch.cat != null ? 'cat' : 'dept']}’ 열을 만들고 설정의 ‘열 연결’에서 골라 주세요.` : Object.keys(ch).length ? `저장하지 않았습니다. ${lostEdit(g.items.filter(i => i.canEdit), ch, '적을 수 없습니다.')}${g.items.some(i => i.canEdit && i.kind === 'sheet') ? ' 시트에 열을 만들어 설정의 ‘열 연결’에서 고르거나, ‘다른 곳에도 추가’로 캘린더에 함께 적어 주세요.' : ''}` : '바뀐 내용이 없습니다.' : '저장할 곳을 아직 모릅니다. 설정의 ‘저장할 곳’을 확인해 주세요.') : '');
    if (!msg.textContent && shrinks(edits, ch)) msg.textContent = '여러 날 이어지는 일정은 여기서 시간을 넣거나 뺄 수 없습니다. 하루로 줄어들기 때문입니다. 캘린더에서 고쳐 주세요.';
    if (!msg.textContent && $('#e-url').value.trim() && $('#e-url').value !== had.url && !safeUrl($('#e-url').value)) msg.textContent = '링크는 https:// 로 시작하는 인터넷 주소로 적어 주세요.';
    if (!msg.textContent && !pick && $('#e-file').value.trim() && $('#e-file').value !== had.file && !safeUrl($('#e-file').value)) msg.textContent = '파일 칸에 주소가 없습니다. ‘드라이브 찾기’나 ‘내 기기’로 파일을 붙이거나 칸을 비워 주세요.';
    if (!msg.textContent && $('#e-roll').value !== had.roll && !keepsMemo(to, edits)) msg.textContent = '메모 열이 없는 시트라서 회수표를 저장할 수 없습니다.';
    if (!msg.textContent && pick && !keepsMemo(to, edits)) msg.textContent = '메모 열이 없는 시트라서 파일을 이어 둘 수 없습니다.';
    if (msg.textContent) return;
    btn.disabled = true; btn.textContent = '저장 중'; all.forEach(x => x.disabled = true);
    if (pick) try { btn.textContent = '파일을 드라이브에 저장하는 중'; const link = await saveFile(pick); setPick(null); $('#e-file', fm).value = link; d = { ...read(), ...extra() }; ch = { ...diff(d), ...ring() }; btn.textContent = '저장 중'; }
    catch (x) { if (x instanceof AuthError) { S.needLogin = true; changed(); } msg.textContent = `파일을 드라이브에 저장하지 못했습니다. ${x.message}`; btn.disabled = false; btn.textContent = '다시 저장'; all.forEach(y => y.disabled = false); return; }
    delete fm.dataset.dirty; const ok = await runJob(job, { d, ch, edits, to }, status);
    if (job.ok.size && d.dept) parts(d.dept).forEach(addDept);
    if (ok) { const at = [...job.ok].map(id => sourceOf(id).name).join(', '), only = edits.length && !to.length; // 고치기만 했으면 어디로 갔는지 알려 주고 되돌릴 수 있게 한다
      const lost = g ? lostEdit(g.items.filter(i => i.canEdit), ch, '빼고 저장했습니다.') : ''; // 일부만 적었으면 빠진 것을 알린다
      if (job.moved) toast(SHIFTED); else toast(only && ch.date ? moved(d.title, ch.date) + (lost && `. ${lost}`) : only ? `${brief(d.title)}을(를) 고쳤습니다. ${lost || `저장한 곳: ${at}`}` : !edits.length ? `${d.repeat ? repeatText(d.date, d.repeat) + ' ' : d.date ? day1(d.date) + ' ' : ''}${brief(d.title)}을(를) ${at}에 추가했습니다` : `${at}에 저장했습니다${lost && `. ${lost}`}`, undoAct([job])); if (fm.isConnected) closeDialog(); onSaved(); } else { showFailure(); if (S.needLogin) changed(); }
    if (job.ok.size) load();
  };
}
