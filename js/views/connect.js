// 연결 화면: 시트, 캘린더, 내 이름, 설정 링크
import * as C from '../core.js';
import * as G from '../google.js';
import { S, persist, load, changed, people, allCats, colorOf, setColor, PALETTE, viewCals, writable, calDefault, myName, setMyName, today } from '../state.js';
import { $, $$, esc, toast, openDialog, closeDialog, dlgHead } from '../ui.js';
import { store } from '../store.js';
import { srcTag } from './rows.js';
import { hasLogo, saveLogo, clearLogo } from '../logo.js';
import { makeLink } from '../setup-link.js';
const ROLE = { title: '할 일', date: '날짜', time: '시간', owner: '담당', status: '완료 표시', memo: '메모', cat: '분류' };

const palette = (by, title, sub, all) => `<section><h2>${title}</h2><p class="sub">${sub}</p><ul class="pal" data-by="${by}">${all.map(n => `<li><span class="own" style="--c:${colorOf(n, by)}">${esc(n)}</span><span role="group" aria-label="${esc(n)} 색">${PALETTE.map((c, i) => `<button class="swb" data-name="${esc(n)}" data-color="${c}" style="--c:${c}" aria-label="색 ${i + 1}" aria-pressed="${colorOf(n, by) === c}"></button>`).join('')}</span></li>`).join('') || '<li class="none">할 일을 불러오면 나옵니다.</li>'}</ul></section>`;

export function mountConnect(root) { root.innerHTML = '<div id="connect"></div>'; drawConnect(); }
export function drawConnect() {
  const el = $('#connect'); if (el.contains(document.activeElement) && document.activeElement.id === 'myname') return;
  el.innerHTML = `${S.demo ? '<p class="demo">지금은 예시 데이터입니다. 여기서 쓴 내용은 실제 시트와 캘린더에 저장되지 않습니다.</p>' : ''}<section><h2>스프레드시트</h2><p class="sub">‘기본 저장’을 켜 두면 새 할 일을 쓸 때 미리 선택됩니다.</p>
     <ul class="conn">${S.sheets.map(s => `<li><div><b>${srcTag(s.id)}</b><small>${C.FIELDS.filter(f => s.cols[f] != null).map(f => `${ROLE[f]} ${C.colLetter(s.cols[f])}열`).join(', ')}</small></div>
       <label class="check"><input type="checkbox" data-on="${esc(s.id)}" ${s.on ? 'checked' : ''}><span>기본 저장</span></label><button class="btn" data-edit="${esc(s.id)}">열 연결</button><button class="btn del" data-del="${esc(s.id)}">연결 해제</button></li>`).join('') || '<li><p class="none">아직 연결한 시트가 없습니다.</p></li>'}</ul>
     <form id="addsheet" autocomplete="off"><label for="ssurl">시트 추가</label><div class="line"><input id="ssurl" placeholder="연결할 탭을 연 뒤 주소창의 주소를 붙여 넣으세요"><button class="btn main">연결</button></div><p class="msg bad" role="alert"></p></form></section>
   <section><h2>캘린더</h2><ul class="conn">${S.cals.map(c => `<li><div><b>${srcTag('cal:' + c.id)}</b>${writable(c) ? '' : '<small>보기 전용</small>'}</div>
     <label class="check"><input type="checkbox" data-view="${esc(c.id)}" ${viewCals().includes(c) ? 'checked' : ''}><span>보기</span></label>${writable(c) ? `<label class="check"><input type="checkbox" data-calon="${esc(c.id)}" ${calDefault(c) ? 'checked' : ''}><span>기본 저장</span></label>` : ''}</li>`).join('') || '<li><p class="none">로그인하면 캘린더 목록이 나옵니다.</p></li>'}</ul></section>
   <section><h2>내 이름</h2><p class="sub">담당 칸에 자동으로 들어가고, 담당 목록에서 맨 위에 나옵니다.</p><input id="myname" aria-label="내 이름" value="${esc(myName())}"></section>
   ${palette('owner', '담당자 색', '자동으로 서로 다른 색을 줍니다. 마음에 드는 색을 눌러 바꾸세요.', people())}
   ${palette('cat', '분류 색', '시트에 ‘분류’ 열이 있으면 그 값으로, 없으면 시트나 캘린더 이름으로 나눕니다.', allCats())}
   <section><h2>로고</h2><p class="sub">‘할일모아’ 글자 옆에 나옵니다. 고른 이미지는 이 기기에만 저장됩니다.</p><div class="logos"><label class="btn" for="logofile">이미지 고르기</label><input type="file" id="logofile" accept="image/*">${hasLogo() ? '<button class="link" id="logodel">기본 로고로</button>' : ''}</div></section>
   <section><h2>글자 크기</h2><div class="seg" id="size" role="group" aria-label="글자 크기">${[['', '보통'], ['l', '크게'], ['xl', '아주 크게']].map(([k, n]) => `<button data-v="${k}" aria-pressed="${(store.get('size') || '') === k}">${n}</button>`).join('')}</div></section>
   <section><h2>동료나 다른 기기에 설정 보내기</h2><p class="sub">링크에는 시트 주소와 열 연결만 들어 있고 할 일 내용은 없습니다. 받는 사람도 그 시트를 공유받은 상태여야 합니다.</p>
     <button class="btn" id="share" ${S.sheets.length && !S.demo ? '' : 'disabled'}>설정 링크 복사</button>${S.demo ? '<p class="sub">예시 화면에서는 보낼 수 없습니다.</p>' : ''}</section>
   <section><h2>단축키</h2><p class="sub">N 새 할 일, / 찾기, ↑ ↓ 목록 이동, Enter 열기</p></section>
   ${S.demo ? '' : '<section><button class="btn" id="logout">로그아웃</button></section>'}`;
  $('#myname').onchange = e => { setMyName(e.target.value.trim()); changed(); };
  const saveCals = () => { S.calPick = { view: $$('[data-view]:checked', el).map(x => x.dataset.view), on: $$('[data-calon]:checked', el).map(x => x.dataset.calon) }; persist('calPick', S.calPick); load(); };
  $$('[data-view],[data-calon]', el).forEach(x => x.onchange = saveCals);
  $$('[data-on]', el).forEach(x => x.onchange = () => { S.sheets.find(s => s.id === x.dataset.on).on = x.checked; persist('sheets', S.sheets); changed(); });
  $$('[data-edit]', el).forEach(x => x.onclick = () => { const c = S.sheets.find(s => s.id === x.dataset.edit); mapping(c.ssId, c.gid, c).catch(e => toast(e.message)); });
  $$('[data-del]', el).forEach(x => x.onclick = () => {
    if (!x.dataset.sure) { x.dataset.sure = 1; x.textContent = '한 번 더 누르면 해제'; return; }
    S.sheets = S.sheets.filter(s => s.id !== x.dataset.del); persist('sheets', S.sheets); load();
  });
  $('#addsheet').onsubmit = async e => {
    e.preventDefault(); const p = C.parseSheetUrl($('#ssurl').value), m = $('.msg', e.target), b = $('.main', e.target);
    if (!p) return void (m.textContent = '구글 스프레드시트 주소가 아닙니다. docs.google.com/spreadsheets로 시작하는지 확인해 주세요.');
    m.textContent = ''; b.disabled = true; try { await mapping(p.ssId, p.gid); } catch (x) { m.textContent = x.message; } b.disabled = false;
  };
  $$('.pal', el).forEach(p => p.onclick = e => { const { name, color } = e.target.dataset; if (color) { setColor(name, color, p.dataset.by); changed(); $$(`.pal[data-by=${p.dataset.by}] .swb`).find(b => b.dataset.name === name && b.dataset.color === color)?.focus(); } });
  $('#logofile').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { await saveLogo(f); toast('로고를 바꿨습니다.'); drawConnect(); } catch (x) { toast(x.message); e.target.value = ''; } };
  if ($('#logodel')) $('#logodel').onclick = () => { clearLogo(); drawConnect(); };
  $('#size').onclick = e => { const v = e.target.dataset.v; if (v == null) return; store.set('size', v); document.documentElement.dataset.size = v; drawConnect(); };
  $('#share').onclick = async () => { const url = makeLink(); try { await navigator.clipboard.writeText(url); toast('설정 링크를 복사했습니다.'); } catch { openDialog(`${dlgHead('설정 링크')}<p>아래 링크를 길게 눌러 복사하세요.</p><textarea rows="6" readonly>${esc(url)}</textarea>`); } };
  if ($('#logout')) $('#logout').onclick = () => { G.logout(); location.reload(); };
}

// 표를 보면서 열마다 역할을 고른다
async function mapping(ssId, gid, old) {
  const info = await G.sheetInfo(ssId);
  let tab = info.tabs.find(t => t.gid === gid) || info.tabs[0], [rows] = await G.readTabs(ssId, [tab.name]);
  let m = old && tab.gid === old.gid ? structuredClone(old) : { ...C.guessMapping(rows), name: old?.name || info.title };
  const guess = () => Object.assign(m, C.guessStatus(rows, m.headerRow, m.cols.status));
  if (m.doneVal == null) guess(); m.startYM ||= C.defaultStartYM(today());
  const roleOf = i => C.FIELDS.find(f => m.cols[f] === i) || '';
  const cell = (v, i) => typeof v === 'number' && i === m.cols.date && C.parseDate(v, m.startYM) || (typeof v === 'number' && i === m.cols.time && C.parseTime(v)) || (v === true ? '☑' : v === false ? '☐' : v);
  const draw = () => {
    const width = Math.max(1, ...rows.slice(0, 30).map(r => r.length)), idx = [...Array(width).keys()], from = Math.max(0, m.headerRow - 1), found = C.rowsToItems(rows, tab.merges, { ...m, id: 'x' });
    const keep = $('#dialog .scroll')?.scrollLeft || 0;
    const el = openDialog(`${dlgHead('열 연결')}<form autocomplete="off"><div class="three"><label>앱에서 부를 이름<input id="m-name" value="${esc(m.name)}"></label>
      <label>탭<select id="m-tab">${info.tabs.map(t => `<option value="${t.gid}" ${t === tab ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label><label>제목 줄 행 번호<input type="number" id="m-hr" min="1" max="${Math.max(1, rows.length)}" value="${m.headerRow}"></label></div>
      <p class="lead">각 열이 무엇인지 골라 주세요. 자동으로 맞춰 둔 것이 틀리면 바꾸면 됩니다.</p>
      <div class="scroll" tabindex="0" role="region" aria-label="시트 미리보기"><table><thead><tr>${idx.map(i => `<th class="${roleOf(i) ? 'used' : ''}"><select id="m-c${i}" data-col="${i}" aria-label="${C.colLetter(i)}열 역할"><option value="">안 씀</option>${C.FIELDS.map(f => `<option value="${f}" ${roleOf(i) === f ? 'selected' : ''}>${ROLE[f]}</option>`).join('')}</select></th>`).join('')}</tr></thead>
      <tbody>${rows.slice(from, from + 5).map((r, n) => `<tr class="${n ? '' : 'h'}">${idx.map(c => `<td class="${roleOf(c) ? 'used' : ''}">${esc(cell(r[c], c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="found" role="status">${m.cols.title == null ? '‘할 일’ 열을 골라 주세요.' : `할 일 ${found.length}개, 날짜를 읽은 일 ${found.filter(i => i.date).length}개, 완료 ${found.filter(i => i.done).length}개`}</p>
      <div class="three">${m.cols.status != null ? `<label>완료일 때 적을 값<input id="m-doneVal" value="${esc(m.doneVal)}"></label><label>아직일 때 적을 값<input id="m-openVal" value="${esc(m.openVal)}" placeholder="비워 둠"></label>` : ''}<label>연도 없는 날짜의 시작 달<input type="month" id="m-startYM" required value="${m.startYM}"></label></div>
      <p class="sub">연도 없이 적힌 날짜는 시작 달부터 1년 안의 날짜로 봅니다.${m.cols.status != null ? ' 체크박스 열이면 완료 값을 TRUE와 FALSE로 두세요.' : ''}</p><p class="msg bad" role="alert"></p><button class="btn main wide">연결 저장</button></form>`, 'wide');
    $('.scroll', el).scrollLeft = keep;
    $('form', el).onchange = async e => {
      const { id, value } = e.target, col = e.target.dataset.col;
      if (id === 'm-tab') { tab = info.tabs.find(t => t.gid === +value); try { [rows] = await G.readTabs(ssId, [tab.name]); } catch (x) { return toast(x.message); } Object.assign(m, C.guessMapping(rows)); guess(); }
      else if (id === 'm-hr') { m.headerRow = Math.max(1, +value || 1); m.cols = C.guessCols(rows[m.headerRow - 1]); guess(); }
      else if (col) { const f = roleOf(+col); if (f) delete m.cols[f]; if (value) m.cols[value] = +col; if (value === 'status') guess(); }
      else { if (id === 'm-startYM' && !value) return; m[id.slice(2)] = value.trim(); if (id === 'm-name') return; }
      draw(); $('#' + id)?.focus();
    };
    $('form', el).onsubmit = e => {
      e.preventDefault(); if (m.cols.title == null) return void ($('.msg', el).textContent = '‘할 일’ 열은 꼭 골라야 합니다.');
      if (m.cols.status != null && !m.doneVal) return void ($('.msg', el).textContent = '완료일 때 적을 값을 넣어 주세요.');
      const cfg = { on: true, ...m, name: $('#m-name').value.trim() || info.title, id: old?.id || 's' + crypto.randomUUID().slice(0, 8), ssId, gid: tab.gid, header: (rows[m.headerRow - 1] || []).map(String) };
      S.sheets = old ? S.sheets.map(s => s.id === old.id ? cfg : s) : [...S.sheets, cfg];
      persist('sheets', S.sheets); toast(`‘${cfg.name}’을(를) 연결했습니다.`); closeDialog(); load();
    };
  };
  draw();
}
