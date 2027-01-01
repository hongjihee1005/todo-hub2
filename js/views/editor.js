// 자세히 입력·수정 창
import { addDays, fromISO, weekday } from '../core.js';
import { S, today, people, cats, colorOf, targets, sourceOf, newJob, runJob, validate, load, changed, lostNote } from '../state.js';
import { $, $$, esc, toast, openDialog, closeDialog } from '../ui.js';
import { srcTag } from './rows.js';
const KEYS = ['title', 'date', 'time', 'end', 'owner', 'cat', 'memo'];

const holdsCat = i => i.kind === 'cal' || S.sheets.find(s => s.id === i.src)?.cols.cat != null;
// g: 고칠 할 일(없으면 새로 입력) / job: 일부 실패한 저장을 이어서 할 때
export function openEditor({ g, draft, picked = [], job = newJob(), onSaved = () => {} }) {
  const v = g || draft, ts = targets().filter(t => !g?.items.some(i => i.src === t.id)), merged = g?.items.some(i => i.dateMerged);
  const st = id => `<i data-st="${esc(id)}"></i>`;
  // 이름표를 눌러 고르고, 목록에 없는 이름은 '직접 쓰기'로 적는다
  const picks = (k, name, all) => `<div class="fr" role="group" aria-label="${name}"><span class="fl" aria-hidden="true">${name}</span><div class="ws" data-k="${k}">${all.slice(0, 12).map(n => `<button type="button" class="who" data-pick="${esc(n)}" style="--c:${colorOf(n, k)}">${esc(n)}</button>`).join('')}<button type="button" class="own-in" data-own="${k}" aria-label="${name} 직접 쓰기">+ 직접</button><input id="e-${k}" aria-label="${name} 직접 쓰기" placeholder="${k === 'cat' ? '예: 예산, 행사' : '이름'}" value="${esc(v[k] || '')}" hidden></div></div>`;
  const locked = g && !g.items.some(i => i.canEdit), noCat = g && !locked && !g.items.some(holdsCat);
  const root = openDialog(`<form autocomplete="off"><h2 class="vh">${g ? '할 일 수정' : '새 할 일'}</h2>
    <div class="eh"><button type="button" class="x" data-act="close" aria-label="닫기" title="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><textarea id="e-title" rows="1" maxlength="500" aria-label="할 일" placeholder="할 일">${esc(v.title)}</textarea></div>
    <div class="fr"><label class="fl" for="e-date">날짜</label><div><span class="dt"><input type="date" id="e-date" value="${esc(v.date)}"><b id="e-wd"></b></span><span class="jump" role="group" aria-label="날짜 바로 고르기"><button type="button" data-d="0">오늘</button><button type="button" data-d="1">내일</button><button type="button" data-d="mon">다음 월요일</button></span>${merged ? '<p class="sub">병합된 날짜 칸이 있어, 그 시트의 날짜는 시트에서 직접 바꿔야 합니다.</p>' : ''}</div></div>
    <div class="fr"><label class="fl" for="e-time">시간</label><div><button type="button" id="addtime">시간 넣기</button><span class="tm"><input type="time" id="e-time" aria-label="시작 시간" value="${esc(v.time)}"><span aria-hidden="true">~</span><input type="time" id="e-end" aria-label="끝 시간" value="${esc(v.end)}"><button type="button" id="notime" aria-label="시간 지우기" title="시간 지우기">✕</button></span></div></div>
    ${picks('owner', '담당', people())}${picks('cat', '분류', cats())}${noCat ? '<p class="sub in">이 시트에는 ‘분류’ 열이 연결되어 있지 않아 분류를 저장할 수 없습니다.</p>' : ''}
    <div class="fr"><label class="fl" for="e-memo">메모</label><div><textarea id="e-memo" rows="1" placeholder="덧붙일 내용">${esc(v.memo)}</textarea></div></div>
    ${g ? `<div class="fr"><span class="fl">위치</span><div class="at">${g.items.map(i => `<span>${srcTag(i.src)}${i.canEdit ? '' : `<small>${i.site ? '사이트에서 가져온 일정은 보기 전용입니다' : i.plan ? '월별 계획표는 보기 전용입니다' : '보기 권한만 있어 수정되지 않습니다'}</small>`}${st(i.src)}</span>`).join('')}</div></div>` : ''}
    ${ts.length ? `<${g ? 'details' : 'div'} class="to">${g ? '<summary>다른 곳에도 추가</summary>' : '<span class="fl">위치</span>'}<div>${ts.map(t => `<label class="check"><input type="checkbox" name="to" value="${esc(t.id)}" ${picked.includes(t.id) ? 'checked' : ''}>${srcTag(t.id)}${st(t.id)}</label>`).join('')}</div></${g ? 'details' : 'div'}>` : ''}
    <p class="sub lost" role="status"></p><div class="ef"><p class="msg bad" role="alert"></p><button class="btn main">${g ? '수정 저장' : '저장'}</button></div></form>`, 'edit');
  const fm = $('form', root), btn = $('.main', fm), msg = $('.msg', fm), all = $$('input,textarea,button:not(.main,.x)', fm), dirty = () => { fm.dataset.dirty = 1; };
  const grow = x => { x.style.height = 'auto'; x.style.height = x.scrollHeight + 'px'; };
  const drawDate = () => { const d = $('#e-date').value; $('#e-wd').textContent = d ? `(${weekday(d)})` : ''; $$('.jump button', fm).forEach(b => b.setAttribute('aria-pressed', d === jump(b.dataset.d))); };
  const jump = k => { const t = today(); return k === 'mon' ? addDays(t, 7 - (fromISO(t).getDay() + 6) % 7) : addDays(t, +k); };
  const drawTime = on => { $('.tm', fm).hidden = !on; $('#addtime').hidden = on; };
  $('.jump', fm).onclick = e => { const k = e.target.dataset.d; if (k) { dirty(); $('#e-date').value = jump(k); drawDate(); } };
  $('#addtime').onclick = () => { drawTime(true); $('#e-time').focus(); };
  $('#notime').onclick = () => { if ($('#e-time').value || $('#e-end').value) dirty(); $('#e-time').value = $('#e-end').value = ''; drawTime(false); $('#addtime').focus(); };
  $('#e-title').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); fm.requestSubmit(); } };
  drawDate(); drawTime(!!(v.time || v.end)); $$('textarea', fm).forEach(grow);
  const status = (id, t) => { const el = $$('[data-st]', fm).find(x => x.dataset.st === id); if (el) { el.textContent = t; el.className = { 저장됨: 'good', 실패: 'bad' }[t] || 'sub'; } };
  const showFailure = () => {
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
  $$('.ws', fm).forEach(w => { const k = w.dataset.k, f = $('#e-' + k), known = $$('.who', w).map(b => b.dataset.pick);
    ownInput(k, !!f.value && !known.includes(f.value) && !parts(f.value).every(x => known.includes(x)));
    w.onclick = e => { const n = e.target.dataset.pick; if (n) { f.value = f.value === n ? '' : n; dirty(); ownInput(k, false); drawWho(); } if (e.target.dataset.own) { ownInput(k, true); f.focus(); f.select(); } }; });
  drawWho();
  const drawLost = () => { const d = Object.fromEntries(KEYS.map(k => [k, $('#e-' + k).value.trim()])); $('.lost', fm).textContent = lostNote($$('[name=to]:checked', fm).map(x => ts.find(t => t.id === x.value)), [d]); };
  drawLost(); fm.addEventListener('click', () => drawLost());
  fm.oninput = e => { dirty(); drawWho(); drawDate(); drawLost(); if (e.target.matches('textarea')) grow(e.target); };
  fm.onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(KEYS.map(k => [k, (k === 'title' ? $('#e-title').value.replace(/\s*\n\s*/g, ' ') : $('#e-' + k).value).trim()])); d.done = false;
    const ch = g ? Object.fromEntries(KEYS.filter(k => d[k] !== (v[k] || '')).map(k => [k, d[k]])) : {};
    const to = $$('[name=to]:checked', fm).map(x => ts.find(t => t.id === x.value)), edits = g && Object.keys(ch).length ? g.items.filter(i => i.canEdit && (Object.keys(ch).some(k => k !== 'cat') || holdsCat(i))) : [];
    msg.textContent = validate(d, to.some(t => t.kind === 'cal') || edits.some(i => i.kind === 'cal')) || (!to.length && !edits.length ? (g ? locked ? '보기 전용이라 여기서 고칠 수 없습니다. 원래 시트나 캘린더에서 고치거나, ‘다른 곳에도 추가’로 옮겨 적어 주세요.' : ch.cat != null ? '이 시트에는 분류 열이 연결되어 있지 않습니다. 시트에 ‘분류’ 열을 만들고 설정의 ‘열 연결’에서 골라 주세요.' : '바뀐 내용이 없습니다.' : '저장할 곳을 하나 이상 골라 주세요.') : '');
    if (msg.textContent) return;
    btn.disabled = true; btn.textContent = '저장 중'; all.forEach(x => x.disabled = true);
    delete fm.dataset.dirty; const ok = await runJob(job, { d, ch, edits, to }, status);
    if (ok) { toast(`${job.ok.size}곳에 저장했습니다.`); onSaved(); if (fm.isConnected) closeDialog(); } else { showFailure(); if (S.needLogin) changed(); }
    if (job.ok.size) load();
  };
}
