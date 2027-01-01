// 한글 파일(HWPX, HWP 5)과 DOCX에서 글자만 꺼낸다. 표는 한 줄(행)씩 이어 붙인다
const inflate = async u8 => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
const MAX = 60e6; // 압축을 풀었을 때 너무 큰 파일은 읽지 않는다

/* ---------- 표를 행 단위로 잇기 ---------- */
function collector() {
  const lines = ['']; let join = false;
  return {
    add(t) { if (!t) return; if (join && lines.at(-1) && !/\s$/.test(lines.at(-1))) lines[lines.length - 1] += '  '; join = false; lines[lines.length - 1] += t; },
    end() { if (!join && lines.at(-1)) lines.push(''); },
    cell(first) { if (first) { join = false; if (lines.at(-1)) lines.push(''); } else { if (!lines.at(-1) && lines.length > 1) lines.pop(); join = true; } },
    text: () => lines.map(l => l.replace(/[ \u00a0\u3000]+/g, ' ').trim()).filter(Boolean).join('\n'),
  };
}

/* ---------- HWPX, DOCX (압축된 XML) ---------- */
async function unzip(u8, want) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), out = []; let e = u8.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('파일이 깨져 있어 읽을 수 없습니다.');
  let p = v.getUint32(e + 16, true), total = 0;
  for (let n = v.getUint16(e + 10, true); n > 0 && v.getUint32(p, true) === 0x02014b50; n--) {
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), full = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
    if (want.test(name)) {
      if ((total += full) > MAX) throw new Error('파일이 너무 큽니다.');
      const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = u8.subarray(s, s + size);
      out.push([name, how ? await inflate(raw) : raw]);
    }
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out.sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }));
}
const ENT = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const plain = s => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, k) => k[0] === '#' ? String.fromCodePoint(/^#x/i.test(k) ? parseInt(k.slice(2), 16) : +k.slice(1)) : ENT[k] ?? m);
export function xmlText(xml) {
  const c = collector(), rows = []; let on = 0;
  for (const m of xml.matchAll(/<(\/?)(?:\w+:)?(p|t|tc|tr|lineBreak|br|tab)(?=[\s/>])[^>]*?(\/?)>|<[^>]+>|([^<]+)/g)) {
    const [, close, tag, self, txt] = m;
    if (txt) { if (on) c.add(plain(txt)); }
    else if (tag === 't') { if (!self) on = close ? 0 : 1; }
    else if (tag === 'p') { if (close) c.end(); }
    else if (tag === 'tr') close ? rows.pop() : rows.push(0);
    else if (tag === 'tc') { if (!close && rows.length) c.cell(!rows[rows.length - 1]++); }
    else if (tag === 'tab') c.add(' '); else if (tag) c.end();
  }
  return c.text();
}

/* ---------- HWP 5 (복합 문서) ---------- */
function openCfb(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), u32 = p => v.getUint32(p, true), END = 0xfffffffa;
  const size = 1 << v.getUint16(30, true), mini = 1 << v.getUint16(32, true), cut = u32(56), sec = n => (n + 1) * size, fats = [];
  for (let i = 0; i < 109; i++) { const s = u32(76 + i * 4); if (s < END) fats.push(s); }
  for (let s = u32(68), n = u32(72); n-- > 0 && s < END; s = u32(sec(s) + size - 4)) for (let i = 0; i < size / 4 - 1; i++) { const x = u32(sec(s) + i * 4); if (x < END) fats.push(x); }
  const next = s => { const f = fats[Math.floor(s / (size / 4))]; return f == null ? END : u32(sec(f) + (s % (size / 4)) * 4); };
  const chain = (s, nx, lim) => { const out = []; while (s < END && out.length <= lim) { out.push(s); s = nx(s); } return out; };
  const join = (list, off, unit, src) => { const o = new Uint8Array(list.length * unit); list.forEach((s, i) => o.set(src.subarray(off(s), off(s) + unit), i * unit)); return o; };
  const big = s => join(chain(s, next, u8.length / size), sec, size, u8), dir = big(u32(48)), dv = new DataView(dir.buffer), ent = [];
  for (let p = 0; p + 128 <= dir.length; p += 128) { const n = dv.getUint16(p + 64, true); ent.push({ name: new TextDecoder('utf-16le').decode(dir.subarray(p, p + Math.max(0, n - 2))), type: dir[p + 66], l: dv.getUint32(p + 68, true), r: dv.getUint32(p + 72, true), c: dv.getUint32(p + 76, true), s: dv.getUint32(p + 116, true), size: dv.getUint32(p + 120, true) }); }
  const small = big(ent[0].s), mf = big(u32(60)), mv = new DataView(mf.buffer), mnext = s => s * 4 + 4 <= mf.length ? mv.getUint32(s * 4, true) : END;
  const kids = (i, seen = new Set()) => i >= ent.length || seen.has(i) ? [] : (seen.add(i), [...kids(ent[i].l, seen), ent[i], ...kids(ent[i].r, seen)]);
  const read = e => (e.size < cut ? join(chain(e.s, mnext, small.length / mini), s => s * mini, mini, small) : big(e.s)).subarray(0, e.size);
  return path => { let i = 0, list = null; for (const n of path) { list = kids(ent[i].c); if (n == null) return list; const e = list.find(x => x.name === n); if (!e) return null; i = ent.indexOf(e); } return read(ent[i]); };
}
function hwpSection(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), c = collector(), tables = []; let p = 0;
  while (p + 4 <= u8.length) {
    const h = v.getUint32(p, true), tag = h & 1023, level = h >> 10 & 1023; let n = h >>> 20; p += 4;
    if (n === 4095) { n = v.getUint32(p, true); p += 4; }
    while (tables.length && level < tables.at(-1).level) tables.pop();
    if (tag === 77) tables.push({ level, row: -1 });
    else if (tag === 72 && tables.at(-1)?.level === level && n >= 12) { const row = v.getUint16(p + 10, true), t = tables.at(-1); c.cell(row !== t.row); t.row = row; }
    else if (tag === 67) {
      let s = '';
      for (let q = p; q + 1 < p + n;) {
        const x = v.getUint16(q, true);
        if (x > 31) { s += String.fromCharCode(x); q += 2; } else if (x === 10) { c.add(s); c.end(); s = ''; q += 2; } else if (x === 9) { s += ' '; q += 16; } else if ([0, 13, 24, 25, 26, 27, 28, 29, 30, 31].includes(x)) { if (x > 29) s += ' '; if (x === 24) s += '-'; q += 2; } else q += 16;
      }
      c.add(s); c.end();
    }
    p += n;
  }
  return c.text();
}
export async function officeText(u8) {
  if (u8[0] === 0x50 && u8[1] === 0x4b) {
    const files = await unzip(u8, /^(Contents\/section\d+\.xml|word\/document\.xml)$/i);
    if (!files.length) throw new Error('한글(HWPX)이나 워드 파일이 아니어서 읽을 수 없습니다.');
    return files.map(([, b]) => xmlText(new TextDecoder().decode(b))).join('\n');
  }
  if (u8[0] === 0xd0 && u8[1] === 0xcf) {
    const at = openCfb(u8), head = at(['FileHeader']), flag = head && head[36]; if (!head) throw new Error('한글 파일이 아니어서 읽을 수 없습니다.');
    if (flag & 2) throw new Error('비밀번호가 걸린 한글 파일은 읽을 수 없습니다.'); if (flag & 4) throw new Error('배포용으로 잠긴 한글 파일은 읽을 수 없습니다. PDF로 저장한 것을 넣어 주세요.');
    const list = at(['BodyText', null]).filter(e => /^Section\d+$/.test(e.name)).sort((a, b) => a.name.slice(7) - b.name.slice(7)), out = [];
    for (const e of list) { const b = at(['BodyText', e.name]); out.push(hwpSection(flag & 1 ? await inflateLoose(b) : b)); }
    return out.join('\n');
  }
  throw new Error('읽을 수 없는 파일입니다. 오래된 한글 파일이면 HWPX나 PDF로 저장해 주세요.');
}
// 한글 파일은 압축 자료 뒤에 남는 바이트가 있을 수 있어, 푼 데까지만 쓴다
async function inflateLoose(u8) {
  const r = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let n = 0;
  try { for (;;) { const { done, value } = await r.read(); if (done) break; parts.push(value); if ((n += value.length) > MAX) break; } } catch (e) { if (!n) throw new Error('한글 파일이 깨져 있어 읽을 수 없습니다.'); }
  const o = new Uint8Array(n); let p = 0; for (const x of parts) { o.set(x, p); p += x.length; } return o;
}
