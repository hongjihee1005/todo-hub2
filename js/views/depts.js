// 부서 이름 목록: 추가, 이름 바꾸기, 삭제. 수정 창과 설정이 함께 쓴다
import { depts, addDept, dropDept, renameDept, deptTasks, renameDeptTasks, colorOf, setColor, changed, PALETTE } from '../state.js';
import { $, $$, esc } from '../ui.js';
import { fit } from '../core.js';
// onEdit(옛 이름, 새 이름): 목록이 바뀐 뒤 부른다. bulk: 이미 저장한 내 일도 함께 바꿀 수 있게 한다
export function deptList(el, { bulk = false, onEdit = () => {} } = {}) {
  let note = '', act = null, tone = ''; // tone: 색을 고르는 중인 부서
  const draw = () => {
    el.innerHTML = `<ul class="dlist">${depts().map(n => `<li>${bulk ? `<button type="button" class="dot" data-dot="${esc(n)}" style="--c:${colorOf(n, 'dept')}" aria-expanded="${tone === n}" aria-label="${esc(n)} 색 바꾸기" title="색 바꾸기"></button>` : ''}<input data-was="${esc(n)}" value="${esc(n)}" maxlength="30" aria-label="${esc(n)} 이름 바꾸기"><button type="button" class="del" data-drop="${esc(n)}" aria-label="${esc(n)} 삭제" title="삭제">✕</button></li>${bulk && tone === n ? `<li class="tones">${PALETTE.map((c, i) => `<button type="button" class="swb" data-tint="${c}" style="--c:${c}" aria-label="색 ${i + 1}" aria-pressed="${colorOf(n, 'dept') === c}"></button>`).join('')}</li>` : ''}`).join('')}<li><input data-new maxlength="30" placeholder="새 부서 이름" aria-label="새 부서 이름"><button type="button" class="btn" data-plus>추가</button></li></ul><p class="sub dnote" role="status">${esc(note)}${act ? ` <button type="button" class="link" data-do>${esc(act.label)}</button>` : ''}</p>`;
  };
  const say = (t, a = null) => { note = fit(t); act = a; draw(); };
  const plus = () => { const n = $('[data-new]', el).value.trim(); if (!n) return; const had = depts().includes(n); addDept(n); onEdit('', n); say(had ? `‘${n}’은(는) 이미 있습니다.` : `‘${n}’을(를) 추가했습니다.`); $('[data-new]', el).focus(); };
  const rename = x => {
    const was = x.dataset.was, now = x.value.trim(); if (!now || now === was) return void (x.value = was);
    const merged = depts().includes(now); renameDept(was, now); onEdit(was, now);
    const mine = deptTasks(was).length, all = deptTasks(was, true).length, left = all ? ` 이미 저장한 할 일 ${all}개에는 옛 이름이 그대로 있습니다.` : '';
    say(`${merged ? `‘${was}’을(를) ‘${now}’에 합쳤습니다.` : `‘${was}’을(를) ‘${now}’(으)로 바꿨습니다.`}${left}`, bulk && mine ? { label: `내 일 ${mine}개도 바꾸기`, run: async () => { say('바꾸는 중입니다.'); const bad = await renameDeptTasks(was, now); say(bad.length ? bad.join(' / ') : `내 일 ${mine}개를 바꿨습니다.${all > mine ? ` 내 것이 아닌 ${all - mine}개는 그대로 두었습니다.` : ''}`); } } : null);
  };
  el.onclick = e => {
    const n = e.target.dataset.drop, d = e.target.dataset.dot, c = e.target.dataset.tint;
    if (d != null) { tone = tone === d ? '' : d; draw(); return void $$('[data-dot]', el).find(b => b.dataset.dot === d).focus(); }
    if (c) { const k = tone; tone = ''; setColor(k, c, 'dept'); draw(); $$('[data-dot]', el).find(b => b.dataset.dot === k).focus(); return void changed(); }
    if (n != null) { dropDept(n); onEdit(n, ''); say(`‘${n}’을(를) 목록에서 지웠습니다. 할 일은 그대로입니다.`, { label: '되돌리기', run: () => { addDept(n); onEdit('', n); say(`‘${n}’을(를) 되돌렸습니다.`); } }); $('[data-do]', el)?.focus(); }
    else if (e.target.dataset.plus != null) plus(); else if (e.target.dataset.do != null) act.run();
  };
  el.onchange = e => { e.stopPropagation(); if (e.target.dataset.was != null) rename(e.target); };
  el.oninput = e => e.stopPropagation();
  el.onkeydown = e => { if (e.key !== 'Enter' || e.isComposing || !e.target.matches('input')) return; e.preventDefault(); if (e.target.dataset.new != null) plus(); else e.target.blur(); };
  draw();
}
