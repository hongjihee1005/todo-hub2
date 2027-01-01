// 'T할일모아' 글자 옆 로고. 설정에서 고른 이미지는 줄여서 이 기기에만 저장한다
import { store } from './store.js';
import { $ } from './ui.js';
const BASE = 'icons/board-192.png';
export const hasLogo = () => !!store.get('logo');
export const drawLogo = () => { const i = $('#logo'); if (i) i.src = store.get('logo') || BASE; };
export async function saveLogo(file) {
  const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
  const img = new Image(); img.src = url;
  try { await img.decode(); } catch { throw new Error('이 파일은 이미지로 열 수 없습니다. PNG나 JPG 파일을 골라 주세요.'); }
  const w = img.naturalWidth || 300, h = img.naturalHeight || 300, k = Math.min(1, 120 / h, 480 / w), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  store.set('logo', c.toDataURL('image/png')); drawLogo();
}
export function clearLogo() { store.del('logo'); drawLogo(); }
