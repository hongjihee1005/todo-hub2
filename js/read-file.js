// 고른 파일에서 글자를 꺼낸다. 모두 이 기기 안에서 읽고 밖으로 보내지 않는다. 큰 도구(lib/)는 쓸 때만 불러온다
import { officeText } from './hwp.js';
const LIB = new URL('../lib/', import.meta.url).href, MAX_PAGES = 60, MAX_SCAN = 10;
export const ACCEPT = '.pdf,.hwpx,.hwp,.docx,.txt,image/*';

export async function readFile(file, step = () => {}) {
  if (file.size > 50e6) throw new Error('50MB가 넘는 파일은 읽을 수 없습니다.');
  const name = file.name.toLowerCase();
  if (file.type.startsWith('image/')) return readImage(file, step);
  if (name.endsWith('.txt')) { const b = await file.arrayBuffer(); try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('euc-kr').decode(b); } }
  const u8 = new Uint8Array(await file.arrayBuffer());
  if (u8[0] === 0x25 && u8[1] === 0x50) return readPdf(u8, step);
  step('글자를 꺼내는 중'); return officeText(u8);
}

/* ---------- PDF ---------- */
async function readPdf(u8, step) {
  step('PDF를 여는 중');
  const pdf = await import(LIB + 'pdf/pdf.min.mjs'); pdf.GlobalWorkerOptions.workerSrc = LIB + 'pdf/pdf.worker.min.mjs';
  let doc; const job = pdf.getDocument({ data: u8, cMapUrl: LIB + 'pdf/cmaps/', cMapPacked: true, wasmUrl: LIB + 'pdf/wasm/', disableFontFace: true, verbosity: 0 });
  try { doc = await job.promise; } catch (e) { throw new Error(e.name === 'PasswordException' ? '비밀번호가 걸린 PDF는 읽을 수 없습니다.' : 'PDF가 깨져 있어 읽을 수 없습니다.'); }
  const out = [], pages = Math.min(doc.numPages, MAX_PAGES); let scans = 0, skipped = doc.numPages - pages;
  try {
    for (let n = 1; n <= pages; n++) {
      step(`${pages}쪽 중 ${n}쪽 읽는 중`);
      const page = await doc.getPage(n), t = pageLines((await page.getTextContent()).items);
      if (t.replace(/\s/g, '').length >= 15) { out.push(t); continue; }
      // 글자가 없는 쪽은 스캔한 그림으로 보고 사진처럼 읽는다
      if (scans++ >= MAX_SCAN) { skipped++; continue; }
      const one = page.getViewport({ scale: 1 }), view = page.getViewport({ scale: Math.min(3, 2200 / Math.max(one.width, one.height)) }), c = canvas(view.width, view.height);
      await page.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: view }).promise;
      out.push(await ocr(c, p => step(`${pages}쪽 중 ${n}쪽 글자 알아보는 중 ${p}%`)));
    }
  } finally { job.destroy(); await endOcr(); }
  return Object.assign(new String(out.join('\n')), { scan: scans > 0, skipped });
}
// 글자 조각을 높이가 같은 것끼리 한 줄로 잇는다
function pageLines(items) {
  const xs = items.filter(i => i.str?.trim()).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width, h: Math.hypot(i.transform[2], i.transform[3]) || i.height || 10 })).sort((a, b) => b.y - a.y || a.x - b.x), rows = [];
  for (const i of xs) { const r = rows.find(r => Math.abs(r.y - i.y) < Math.min(r.h, i.h) * .5); r ? r.list.push(i) : rows.push({ y: i.y, h: i.h, list: [i] }); }
  return rows.sort((a, b) => b.y - a.y).map(r => r.list.sort((a, b) => a.x - b.x).reduce((t, i, n, l) => { const p = l[n - 1], gap = p ? i.x - p.x - p.w : 0; return t + (p && gap > i.h * .18 ? (gap > i.h * 1.5 ? '  ' : ' ') : '') + i.s; }, '')).join('\n');
}

/* ---------- 사진 ---------- */
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
async function readImage(file, step) {
  let img; try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('이 사진은 열 수 없습니다. JPG나 PNG로 바꿔 주세요.'); }
  const k = Math.min(3, 2400 / Math.max(img.width, img.height)), c = canvas(img.width * k, img.height * k), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); img.close();
  try { return Object.assign(new String(await ocr(c, p => step(`글자를 알아보는 중 ${p}%`), step)), { scan: true }); } finally { await endOcr(); }
}
// 그림자를 지우고 글자만 또렷하게: 둘레 평균보다 어두운 곳을 글자로 본다
function sharpen(c) {
  const x = c.getContext('2d', { willReadFrequently: true }), d = x.getImageData(0, 0, c.width, c.height), p = d.data, w = c.width, h = c.height, g = new Float32Array(w * h), sum = new Float64Array((w + 1) * (h + 1)), r = Math.round(Math.max(w, h) / 50);
  for (let i = 0; i < g.length; i++) g[i] = p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11;
  for (let y = 0; y < h; y++) for (let i = 0, s = 0; i < w; i++) { s += g[y * w + i]; sum[(y + 1) * (w + 1) + i + 1] = sum[y * (w + 1) + i + 1] + s; }
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
    const a = Math.max(0, i - r), b = Math.min(w, i + r), t = Math.max(0, y - r), u = Math.min(h, y + r), m = (sum[u * (w + 1) + b] - sum[t * (w + 1) + b] - sum[u * (w + 1) + a] + sum[t * (w + 1) + a]) / ((b - a) * (u - t));
    const v = Math.max(0, Math.min(255, (g[y * w + i] / m - .55) / .37 * 255)), q = (y * w + i) * 4; p[q] = p[q + 1] = p[q + 2] = v; p[q + 3] = 255;
  }
  // 표의 선은 글자 읽기를 방해하므로, 글자 획보다 훨씬 긴 가로줄과 세로줄을 지운다
  const long = Math.round(Math.max(w, h) / 32), dark = new Uint8Array(w * h), wipe = []; for (let i = 0; i < dark.length; i++) dark[i] = p[i * 4] < 150;
  const runs = (n, m, at) => { for (let a = 0; a < n; a++) for (let b = 0, s = -1; b <= m; b++) { const on = b < m && dark[at(a, b)]; if (on && s < 0) s = b; else if (!on && s >= 0) { if (b - s >= long) wipe.push([a, s, b, at]); s = -1; } } };
  runs(h, w, (y, i) => y * w + i); runs(w, h, (i, y) => y * w + i);
  for (const [a, s, e, at] of wipe) for (let k = -2; k <= 2; k++) if (a + k >= 0 && a + k < (at(1, 0) === w ? h : w)) for (let b = s; b < e; b++) { const q = at(a + k, b) * 4; p[q] = p[q + 1] = p[q + 2] = 255; }
  x.putImageData(d, 0, 0); return c;
}
let worker = null, onStep = () => {};
async function ocr(c, prog, step = () => {}) {
  onStep = prog;
  if (!worker) {
    step('글자 읽는 도구를 준비하는 중(처음에는 조금 걸립니다)');
    const T = (await import(LIB + 'ocr/tesseract.esm.min.js')).default;
    worker = await T.createWorker('kor', 1, { workerPath: LIB + 'ocr/worker.min.js', corePath: LIB + 'ocr/tesseract-core-simd-lstm.wasm.js', langPath: LIB + 'ocr', workerBlobURL: false, cacheMethod: 'none', logger: m => { if (m.status === 'recognizing text') onStep(Math.round(m.progress * 100)); } });
    await worker.setParameters({ tessedit_pageseg_mode: '4', preserve_interword_spaces: '0' });
  }
  const see = async x => { const { data } = await worker.recognize(x, {}, { blocks: true, text: false }), ws = (data.blocks || []).flatMap(b => b.paragraphs.flatMap(g => g.lines.flatMap(l => l.words))); return { data, good: ws.reduce((n, w) => n + (w.confidence > 60 ? (w.text.match(/[가-힣\d]/g) || []).length : 0), 0), all: ws.reduce((n, w) => n + w.text.trim().length, 0) }; };
  sharpen(c); let best = await see(c);
  // 옆으로 눕거나 뒤집힌 사진은 글자가 거의 안 읽힌다. 돌려 가며 가장 잘 읽히는 방향을 쓴다
  if (best.good < 20 || best.good < best.all * .4) for (const q of [1, 3, 2]) {
    const t = canvas(q % 2 ? c.height : c.width, q % 2 ? c.width : c.height), x = t.getContext('2d'); x.translate(t.width / 2, t.height / 2); x.rotate(q * Math.PI / 2); x.drawImage(c, -c.width / 2, -c.height / 2);
    const r = await see(t); if (r.good > best.good) best = r; if (best.good >= 20 && best.good >= best.all * .6) break;
  }
  const { data } = best;
  return (data.blocks || []).flatMap(b => b.paragraphs.flatMap(g => g.lines.map(wordLine))).filter(Boolean).join('\n').replace(/중빙/g, '증빙');
}
// 한글은 글자마다 떼어 읽는 일이 많아, 실제 벌어진 너비를 보고 띄어 쓴다
function wordLine(l) {
  const ws = l.words.filter(w => /[^\s_|.,~\-—'‘’]/.test(w.text) || /^[~-]$/.test(w.text.trim())), hs = ws.map(w => w.bbox.y1 - w.bbox.y0).sort((a, b) => a - b), h = hs[Math.floor(hs.length * .7)] || 1;
  return ws.reduce((t, w, i) => t + (i && w.bbox.x0 - ws[i - 1].bbox.x1 > h * .23 ? ' ' : '') + w.text, '').replace(/^[|\s]+|[|\s]+$/g, '').replace(/\s*\|\s*/g, ' ');
}
async function endOcr() { const w = worker; worker = null; await w?.terminate(); }
