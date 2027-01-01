// 시트 연결 설정을 링크로 주고받기
import { FIELDS } from './core.js';
import { S, setSaveTo, saveTarget } from './state.js';
import { store } from './store.js';
const enc = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const dec = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
function check(c) { // 링크로 받은 값은 형식을 확인하고 아는 항목만 받는다
  const int = n => Number.isInteger(n) && n >= 0;
  if (!/^[\w-]{20,}$/.test(c.ssId) || !int(c.gid) || !int(c.headerRow) || !int(c.cols?.title) || !/^\d{4}-\d\d$/.test(c.startYM) || !/^\w{1,20}$/.test(c.id)) throw new Error('형식 오류');
  return { id: c.id, name: String(c.name), ssId: c.ssId, gid: c.gid, headerRow: c.headerRow, header: Array.isArray(c.header) ? c.header.map(String) : undefined, startYM: c.startYM, on: !!c.on && !c.plan,
    ...(c.auto ? { auto: { on: [], off: [], ...Object.fromEntries(['on', 'off'].map(k => [k, (Array.isArray(c.auto[k]) ? c.auto[k] : []).filter(int)])) } } : {}),
    ...(c.plan ? { plan: Array.isArray(c.plan.skip) ? { skip: c.plan.skip.map(String) } : {} } : c.plan === false ? { plan: false } : {}),
    doneVal: String(c.doneVal ?? '완료'), openVal: String(c.openVal ?? ''), cols: Object.fromEntries(FIELDS.filter(f => int(c.cols[f])).map(f => [f, c.cols[f]])) };
}
export const makeLink = () => location.origin + location.pathname + '#setup=' + enc(S.sheets.map(s => ({ ...s, on: s.id === saveTarget()?.id })));
export function receiveLink() { // 결과: 오류 문구 또는 ''
  if (!location.hash.startsWith('#setup=')) return '';
  const h = location.hash.slice(7); history.replaceState(null, '', location.pathname);
  try { store.set('incoming', dec(h).map(check)); return ''; } catch { return '설정 링크가 잘렸거나 올바르지 않습니다. 링크를 다시 받아 주세요.'; }
}
// 받은 시트는 고르지 않으면 기본 저장을 끈다. 이미 쓰던 시트는 내가 정한 값을 그대로 둔다
export function acceptIncoming(got, on) {
  const list = got.map(n => { const old = S.sheets.find(s => s.id === n.id || (s.ssId === n.ssId && s.gid === n.gid)); return { ...n, on: n.on && (on || !!old?.on), ...(old?.mine && { mine: true }) }; });
  S.sheets = [...S.sheets.filter(s => !list.some(n => n.id === s.id || (n.ssId === s.ssId && n.gid === s.gid))), ...list]; store.set('sheets', S.sheets); store.del('incoming');
  const to = on && list.find(s => s.on); if (to) setSaveTo(to.id);
}
