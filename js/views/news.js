// 동료가 바꾼 일 보기
import { S, clearNews, sourceOf } from '../state.js';
import { weekday, time12 } from '../core.js';
import { $, esc, openDialog, closeDialog, dlgHead } from '../ui.js';
const on = ([d, t]) => [d ? `${+d.slice(5, 7)}/${+d.slice(8)}(${weekday(d)})` : '날짜 없음', t && time12(t)].filter(Boolean).join(' ');
const HOW = { '새 일': n => `새로 생겼습니다. ${on(n.now)}`, 사라짐: n => `사라졌습니다. 원래 ${on(n.old)}`, 날짜: n => `${on(n.old)}에서 ${on(n.now)}로 바뀌었습니다`, 시간: n => `${on(n.old)}에서 ${on(n.now)}로 바뀌었습니다`, 이름: n => `이름이 바뀌었습니다. 원래 ‘${n.was}’` };
export function openNews() {
  const el = openDialog(`${dlgHead('바뀐 일')}<p class="sub">함께 쓰는 시트와 캘린더에서, 지난번에 본 뒤 바뀐 일입니다. 누가 바꿨는지는 알 수 없습니다.</p><ul class="newsl">${S.news.map(n => `<li><b>${esc(n.title)}</b><span>${esc(HOW[n.kind](n))}</span><small>${esc(sourceOf(n.src).name)}</small></li>`).join('')}</ul><button class="btn main wide">확인했습니다</button>`);
  $('.main', el).onclick = () => { closeDialog(); clearNews(); };
}
