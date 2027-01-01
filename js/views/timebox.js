// 시작·끝 시각. 기기의 시계 창으로 고르는 것이 기본이고, 옆 칸에서 길이를 고르면 끝 시각이 맞춰진다
import { $, esc } from '../ui.js';
import { long, lengths, lengthOf, addTo } from '../times.js';
const options = (t, e) => `<option value="">길이</option>${lengths(t, e).map(n => `<option value="${n}" ${n === lengthOf(t, e) ? 'selected' : ''}>${long(n)}</option>`).join('')}`;
// attr(k): 시작(time)과 끝(end) 칸의 속성
export const timeBox = (time, end, attr, off = '') => `<span class="tp"><input type="time" data-v="time" ${attr('time')} aria-label="시작 시간" value="${esc(time || '')}" ${off}><span class="ie" ${time || end ? '' : 'hidden'}><span aria-hidden="true">~</span><input type="time" data-v="end" ${attr('end')} aria-label="끝 시간" value="${esc(end || '')}" ${off}><select data-len aria-label="걸리는 시간" ${off}>${options(time || '', end || '')}</select></span></span>`;
const val = (box, k) => $(`[data-v=${k}]`, box);
function draw(box) { const t = val(box, 'time').value, e = val(box, 'end').value; $('.ie', box).hidden = !t && !e; $('[data-len]', box).innerHTML = options(t, e); }
export function setTime(box, time, end) { val(box, 'time').value = time; val(box, 'end').value = end; draw(box); }
// 시작을 바꾸면 끝도 같은 길이만큼 따라간다. 자정을 넘기면 그대로 두고 저장할 때 알린다
const keep = box => { box._len = lengthOf(val(box, 'time').value, val(box, 'end').value); };
document.addEventListener('focusin', e => { const box = e.target.dataset?.v === 'time' && e.target.closest('.tp'); if (box) keep(box); });
document.addEventListener('input', e => {
  const box = e.target.dataset?.v && e.target.closest('.tp'); if (!box) return;
  const t = val(box, 'time').value, end = val(box, 'end'), to = e.target.dataset.v === 'time' && t && box._len && addTo(t, box._len);
  if (to && to !== end.value) { const n = box._len; end.value = to; end.dispatchEvent(new Event('input', { bubbles: true })); box._len = n; }
  draw(box);
});
document.addEventListener('change', e => {
  const box = e.target.dataset?.len != null && e.target.closest('.tp'); if (!box) return;
  const t = val(box, 'time').value, end = val(box, 'end'); if (!t) return draw(box);
  end.value = e.target.value ? addTo(t, +e.target.value) : ''; end.dispatchEvent(new Event('input', { bubbles: true }));
});
