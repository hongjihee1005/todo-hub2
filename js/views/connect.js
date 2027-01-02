// 연결 화면: 시트, 캘린더, 내 이름, 설정 링크
import * as C from '../core.js';
import * as G from '../google.js';
import { KIND, wants } from '../auto.js';
import { S, remindOn, targets, persist, load, changed, people, allCats, depts, colorOf, setColor, PALETTE, viewCals, writable, readAuto, saveTarget, setSaveTo, makeTemplate, TEMPLATE, myName, setMyName, today } from '../state.js';
import { $, $$, esc, toast, openDialog, closeDialog, dlgHead, wide } from '../ui.js';
import { store } from '../store.js';
import { deptList } from './depts.js';
import { srcTag } from './rows.js';
import { openEditor } from './editor.js';
import { hasLogo, saveLogo, clearLogo } from '../logo.js';
import { makeLink } from '../setup-link.js';
import { planLayout, planItems, planTabs } from '../plan.js';
const ROLE = { title: '할 일', date: '날짜', time: '시간', owner: '담당', status: '완료 표시', memo: '메모', cat: '분류', dept: '부서' };

const WHEN = { eve: '전날 오후 6시', m60: '1시간 전', m10: '10분 전' };
// 설정은 다섯 묶음으로 접어 두고, 하나를 누르면 다른 것은 접힌다
const mainCal = () => S.cals.find(c => c.primary)?.id || 'primary';
const opened = new Set();
let qrOpen = false;
let sure = {}; // 해제하려고 한 번 누른 시트. 그사이 화면이 다시 그려져도 기억한다
export const openGroup = k => { opened.clear(); opened.add(k); };
// 넓은 화면에서는 접지 않고 왼쪽 목록에서 고른 것을 오른쪽에 보인다
let tabs = [];
const picked = () => [...opened][0] || (S.sheets.length ? 'save' : 'link');
const grp = (k, title, now, html) => wide() ? (tabs.push([k, title, now]), `<div class="gpane" id="g-${k}" role="tabpanel" aria-label="${title}" ${k === picked() ? '' : 'hidden'}>${html}</div>`) : `<details class="grp" data-g="${k}" ${opened.has(k) || (k === 'link' && !S.sheets.length) ? 'open' : ''}><summary><b>${title}</b><span>${esc(now)}</span></summary><div>${html}</div></details>`;
let tone = ''; // 색 목록을 펼쳐 둔 이름
const palette = (by, title, sub, all) => `<section><h2>${title}</h2><p class="sub">${sub}</p><ul class="pal" data-by="${by}">${all.map(n => `<li><details ${tone === by + n ? 'open' : ''}><summary data-tone="${esc(by + n)}"><span class="own" style="--c:${colorOf(n, by)}">${esc(n)}</span></summary><span role="group" aria-label="${esc(n)} 색">${PALETTE.map((c, i) => `<button class="swb" data-name="${esc(n)}" data-color="${c}" style="--c:${c}" aria-label="색 ${i + 1}" aria-pressed="${colorOf(n, by) === c}"></button>`).join('')}</span></details></li>`).join('') || '<li class="none">할 일을 불러오면 나옵니다.</li>'}</ul></section>`;

export function mountConnect(root) { root.innerHTML = '<h1 class="sh">설정</h1><div id="connect"></div>'; drawConnect(); }
export function drawConnect() {
  const el = $('#connect'); if (el.contains(document.activeElement) && document.activeElement.id === 'myname') return;
  tabs = []; const html = `${S.demo ? '<p class="demo">지금은 예시 데이터입니다. 여기서 쓴 내용은 실제 시트와 캘린더에 저장되지 않습니다.</p>' : ''}${wide() ? '<div class="g2"><nav></nav><div>' : ''}
   ${grp('save', '저장할 곳', saveTarget()?.name || '정해지지 않음', `<section><p class="sub">새 할 일은 늘 여기에 저장합니다. 쓸 때마다 묻지 않습니다. 함께 쓰는 시트를 고르면 동료에게도 보이고, 시트에만 저장한 일은 구글 캘린더 알림이 오지 않습니다.</p>
     <div class="saveto" role="radiogroup" aria-label="저장할 곳">${targets().map(t => `<label class="check"><input type="radio" name="saveto" value="${esc(t.id)}" ${t.on ? 'checked' : ''}><span>${esc(t.name)}<small>${t.kind === 'cal' ? '구글 캘린더' : t.cfg.mine ? '구글 시트, 내 문서' : '구글 시트'}</small></span></label>`).join('') || '<p class="none">로그인하면 고를 수 있습니다.</p>'}</div></section>
     <section><h2>예시 틀로 구글 시트 만들기</h2>${S.sheets.filter(s => s.name === TEMPLATE.title).slice(-1).map(s => `<p class="sub">만들어 연결했습니다. 맨 윗줄의 제목만 그대로 두면 시트에서 직접 적어도 앱에 나옵니다.</p><a class="btn" href="https://docs.google.com/spreadsheets/d/${esc(s.ssId)}/edit#gid=${s.gid}" target="_blank" rel="noopener noreferrer">시트 열기</a>`).join('') || `<p class="sub">내 드라이브에 아래 모양의 시트를 만들어 연결하고, 저장할 곳으로 정합니다.</p>
     <div class="tpl"><table><tr>${TEMPLATE.head.map(h => `<th>${h}</th>`).join('')}</tr><tr>${TEMPLATE.sample('1월 4일').map(v => `<td>${v}</td>`).join('')}</tr></table></div><button class="btn" id="mktpl">이 틀로 만들기</button>`}<p class="msg bad" role="alert"></p></section>`)}
   ${grp('link', '연결', `시트 ${S.sheets.length}, 캘린더 ${viewCals().length}`, `<section><h2>스프레드시트</h2><p class="sub">학교에서 함께 쓰는 시트의 주소를 넣으면 모든 탭을 읽고 표 모양을 알아내 할 일을 모읍니다. ‘내 문서’를 켜면 체크할 때 그 시트에도 완료로 적고, 끄면 앱에서만 없앱니다.</p>
     <ul class="conn">${S.sheets.map(s => `<li><div><b>${srcTag(s.id)}</b><small>${s.auto ? '자동으로 읽음, 보기 전용' : s.plan ? '월별 계획표, 보기 전용' : C.FIELDS.filter(f => s.cols[f] != null).map(f => `${ROLE[f]} ${C.colLetter(s.cols[f])}열`).join(', ')}</small></div>
       ${s.plan ? '' : `${s.cols.status != null ? `<label class="check"><input type="checkbox" data-mine="${esc(s.id)}" ${s.mine ? 'checked' : ''}><span>내 문서</span></label>` : ''}`}<button class="btn" data-edit="${esc(s.id)}">${s.auto ? '읽는 탭' : '열 연결'}</button><button class="btn del" data-del="${esc(s.id)}">${sure.id === s.id && Date.now() - sure.at < 8000 ? '한 번 더 누르면 해제' : '연결 해제'}</button></li>`).join('') || '<li><p class="none">아직 연결한 시트가 없습니다.</p></li>'}</ul>
     <form id="addsheet" autocomplete="off"><label for="ssurl">시트 추가</label><div class="line"><input id="ssurl" placeholder="구글 시트 주소 붙여 넣기"><button class="btn main">연결</button></div><p class="msg bad" role="alert"></p></form></section>
   <section><h2>캘린더</h2><ul class="conn cals">${S.cals.map(c => `<li><div><b>${srcTag('cal:' + c.id)}</b>${writable(c) ? '' : '<small>보기 전용</small>'}</div>
     <label class="check"><input type="checkbox" data-view="${esc(c.id)}" ${viewCals().includes(c) ? 'checked' : ''}><span>보기</span></label></li>`).join('') || '<li><p class="none">로그인하면 캘린더 목록이 나옵니다.</p></li>'}</ul></section>
   <section><h2>초등교사 홍지희 사이트</h2><p class="sub">늘 자동으로 연결되어 있습니다. 사이트의 업무 화면이 읽어 둔 일정을 PC와 폰에서 똑같이 보여 줍니다. 보기 전용이며, 업무 화면을 열 때마다 새 일정이 들어옵니다.</p><ul class="conn" id="sites">${S.site.map(s => `<li><div><b>${srcTag(s.id)}</b><small>${s.items.length}개${s.at ? `, ${new Date(s.at).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}에 읽음` : ''}</small></div></li>`).join('') || `<li><p class="none">${S.demo ? '예시에서는 나오지 않습니다.' : '아직 읽어 둔 일정이 없습니다. 아래 사이트에서 업무 화면을 한 번 열어 주세요.'}</p></li>`}</ul><a class="btn" href="https://hongjihee1005.github.io/" target="_blank" rel="noopener">사이트 열기</a></section>
   <section id="drive"><h2>파일 저장</h2><p class="sub">공문이나 사진 원본을 내 구글 드라이브의 ‘T할일모아 파일’ 폴더에 저장하고, 할 일에서 바로 엽니다. 앱은 자기가 올린 파일만 볼 수 있습니다. 파일은 나만 볼 수 있고, 함께 쓰는 시트의 메모에는 주소만 적힙니다.</p><p class="sub">학생 이름 같은 개인정보가 있는 파일은 학교 지침을 먼저 확인하세요.</p>
     ${S.demo ? '<p class="sub">예시에서는 저장하는 흉내만 냅니다.</p>' : G.canDrive() ? `<p class="line">${S.driveErr ? '<b>아직 쓸 수 없습니다</b>' : '<b class="good">켜져 있습니다</b>'}${G.folderLink() ? `<a class="btn" href="${esc(G.folderLink())}" target="_blank" rel="noopener noreferrer">저장한 파일 보기</a>` : ''}<button class="btn" id="driveoff">끄기</button></p>` : '<button class="btn" id="driveon">파일 저장 켜기</button>'}${S.driveErr ? `<p class="msg bad" role="alert">${esc(S.driveErr)} <a href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noopener noreferrer">콘솔 열기</a></p><button class="btn" id="drivetry">다시 확인</button>` : ''}</section>`)}
   ${grp('ring', '알림', [remindOn() && G.remindBy().map(k => ({ popup: '캘린더', email: '메일' }[k])).join(', '), store.get('pop') && '앱 팝업'].filter(Boolean).join(', ') || '꺼짐', `<section id="remind"><h2>캘린더와 메일</h2><p class="sub">구글이 보내므로 <b>이 앱이 닫혀 있어도</b> 옵니다. 캘린더에 저장하는 일에만 넣고, 바꾼 내용은 그 뒤에 저장하는 일부터 적용됩니다.</p><label class="check"><input type="checkbox" id="remindon" ${remindOn() ? 'checked' : ''}><span>새 할 일에 알림 넣기</span></label><div class="ways" ${remindOn() ? '' : 'hidden'}><div role="group" aria-label="알리는 때"><b>알리는 때</b>${Object.entries(WHEN).map(([k, n]) => `<label class="check"><input type="checkbox" data-when="${k}" ${G.remindAt().includes(k) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div><div role="group" aria-label="받는 방법"><b>받는 방법</b>${[['popup', '구글 캘린더 알림'], ['email', '메일']].map(([k, n]) => `<label class="check"><input type="checkbox" data-way="${k}" ${G.remindBy().includes(k) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div><p class="sub">1시간 전과 10분 전은 시간을 적은 일에만 울립니다. 메일은 가장 이른 때 한 번만 옵니다. 폰에는 구글 캘린더 앱이 있고 알림이 켜져 있어야 합니다.</p><p class="tests"><button class="btn" id="ringtest">알림 시험하기</button>${store.get('ringTest') ? '<button class="link" id="ringdel">시험 일정 지우기</button>' : ''}</p></div></section>
     <section><h2>이 앱의 팝업</h2><label class="check"><input type="checkbox" id="popon" ${store.get('pop') ? 'checked' : ''}><span>앱이 열려 있을 때 띄우기<small>처음 열 때 오늘 할 일, 시작 10분 전, 오후 6시에 내일 할 일을 띄웁니다.</small></span></label></section>`)}
   ${grp('name', '이름과 색', [myName(), depts().length && `부서 ${depts().length}`].filter(Boolean).join(', '), `<section><h2>내 이름</h2><p class="sub">담당 칸에 자동으로 들어가고, 담당 목록에서 맨 위에 나옵니다.</p><input id="myname" aria-label="내 이름" value="${esc(myName())}"></section>
   ${palette('owner', '담당자', '이름을 누르면 색을 바꿀 수 있습니다.', people())}
   <section id="depts"><h2>부서</h2><p class="sub">할 일에 적힌 부서와 직접 추가한 부서입니다. 점을 누르면 색을, 이름을 누르면 글자를 고칩니다. ✕는 목록에서 지우기입니다. 이 목록은 이 기기에만 저장됩니다.</p><div id="deptbox"></div></section>
   ${palette('cat', '분류', '시트에 ‘분류’ 열이 있으면 그 값으로, 없으면 시트나 캘린더 이름으로 나눕니다.', allCats())}`)}
   ${grp('look', '화면', `글자 ${{ l: '크게', xl: '아주 크게' }[store.get('size')] || '보통'}`, `<section><h2>글자 크기</h2><div class="seg" id="size" role="group" aria-label="글자 크기">${[['', '보통'], ['l', '크게'], ['xl', '아주 크게']].map(([k, n]) => `<button data-v="${k}" aria-pressed="${(store.get('size') || '') === k}">${n}</button>`).join('')}</div></section>
   <section><h2>로고</h2><p class="sub">‘T할일모아’ 글자 옆에 나옵니다. 고른 이미지는 이 기기에만 저장됩니다.</p><div class="logos"><label class="btn" for="logofile">이미지 고르기</label><input type="file" id="logofile" accept="image/*">${hasLogo() ? '<button class="link" id="logodel">기본 로고로</button>' : ''}</div></section>
   <section><h2>단축키</h2><p class="sub">N 새 할 일, / 찾기, ↑ ↓ 목록 이동, Enter 열기</p></section>`)}
   ${grp('more', '기기와 기록', S.trash.length ? `최근 지운 일 ${S.trash.length}` : '', `<section><h2>동료나 다른 기기에 설정 보내기</h2><p class="sub">링크에는 시트 주소와 열 연결만 들어 있고 할 일 내용은 없습니다. 받는 사람도 그 시트를 공유받은 상태여야 합니다.</p>
     <button class="btn" id="share" ${S.sheets.length && !S.demo ? '' : 'disabled'}>설정 링크 복사</button>${S.demo ? '<p class="sub">예시 화면에서는 보낼 수 없습니다.</p>' : ''}</section>
   ${S.trash.length ? `<section id="trash"><h2>최근 지운 일</h2><p class="sub">이 기기에서 지운 일 ${S.trash.length}개입니다. 20개까지 남습니다. ‘다시 쓰기’를 누르면 내용이 채워진 입력 창이 열립니다.</p><ul class="conn">${S.trash.map((x, i) => `<li><div><b>${esc(x.title)}</b><small>${[x.date && `${x.date.replace(/-/g, '. ')}.`, x.where.join(', ')].filter(Boolean).map(esc).join(', ')}</small></div><button class="btn" data-back="${i}">다시 쓰기</button></li>`).join('')}</ul><button class="link" id="trashno">목록 비우기</button></section>` : ''}
   ${S.demo ? '' : '<section><button class="btn" id="logout">로그아웃</button></section>'}`)}${wide() ? '</div></div>' : ''}
   <footer class="maker"><p><img src="icons/maker.webp" width="24" height="24" alt="">만든사람: 초등교사 홍지희</p><p>오류나 궁금한 점은<a href="https://open.kakao.com/o/gbHWk13i" target="_blank" rel="noopener noreferrer">오픈채팅 문의</a><button type="button" id="askqr" aria-expanded="${qrOpen}" aria-controls="askimg">QR코드</button></p><p><a href="https://hongjihee1005.github.io/hong_teacher/work/todo/index.html" target="_blank" rel="noopener">처음 사용 안내</a><a href="privacy.html" target="_blank" rel="noopener">개인정보 안내</a></p><img id="askimg" src="icons/ask-qr.png" width="104" height="104" alt="오픈채팅 문의 QR코드" ${qrOpen ? '' : 'hidden'}></footer>`;
  el.innerHTML = html.replace('<nav></nav>', () => `<div class="gnav" role="tablist" aria-orientation="vertical" aria-label="설정">${tabs.map(([k, t, n]) => `<button role="tab" data-tab="${k}" aria-controls="g-${k}" aria-selected="${k === picked()}" tabindex="${k === picked() ? 0 : -1}"><b>${t}</b><span>${esc(n)}</span></button>`).join('')}</div>`);
  const nav = $('.gnav', el), turn = k => { openGroup(k); $$('[role=tab]', nav).forEach(b => { const on = b.dataset.tab === k; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $('#g-' + b.dataset.tab).hidden = !on; }); };
  if (nav) { nav.onclick = e => { const k = e.target.closest('[data-tab]')?.dataset.tab; if (k) turn(k); }; nav.onkeydown = e => { const n = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!n) return; e.preventDefault(); const l = $$('[role=tab]', nav), x = l[(l.indexOf(document.activeElement) + n + l.length) % l.length]; turn(x.dataset.tab); x.focus(); }; }
  $('#askqr').onclick = e => { qrOpen = !qrOpen; $('#askimg').hidden = !qrOpen; e.target.setAttribute('aria-expanded', qrOpen); if (qrOpen) $('#askimg').scrollIntoView({ block: 'nearest' }); };
  $$('.grp', el).forEach(d => { d.ontoggle = e => { if (e.target === d) d.open ? opened.add(d.dataset.g) : opened.delete(d.dataset.g); }; $('summary', d).onclick = () => { if (!d.open) $$('.grp[open]', el).forEach(x => { x.open = false; }); }; });
  deptList($('#deptbox'), { bulk: true });
  $$('[data-back]').forEach(b => { b.onclick = () => { const { where, at, ...draft } = S.trash[b.dataset.back]; openEditor({ draft, picked: targets().filter(t => t.on).map(t => t.id) }); }; });
  if ($('#trashno')) $('#trashno').onclick = () => { S.trash = []; persist('trash', []); changed(); };
  $$('[data-when]', el).forEach(x => x.onchange = () => { const on = $$('[data-when]:checked', el).map(y => y.dataset.when); if (!on.length) { x.checked = true; return toast('알리는 때를 하나는 골라야 합니다.'); } store.set('remindAt', on); });
  $('#ringtest').onclick = async e => { e.target.disabled = true; try { const id = await G.testRemind(mainCal()); store.set('ringTest', id); toast('내 캘린더에 시험 일정을 넣었습니다. 앱을 닫고 2분쯤 기다려 폰이 울리는지 보세요.'); } catch (x) { toast(x.message); } drawConnect(); };
  if ($('#ringdel')) $('#ringdel').onclick = async () => { try { await G.endTest(mainCal(), store.get('ringTest')); store.del('ringTest'); toast('시험 일정을 지웠습니다.'); load(); } catch (x) { toast(x.message); } drawConnect(); };
  $$('[data-way]', el).forEach(x => x.onchange = () => { const on = $$('[data-way]:checked', el).map(y => y.dataset.way); if (!on.length) { x.checked = true; return toast('받는 방법을 하나는 골라야 합니다.'); } store.set('remindBy', on); });
  $('#popon').onchange = async e => { const on = e.target.checked; store.set('pop', on); if (!on) return; const p = 'Notification' in window ? await Notification.requestPermission().catch(() => 'denied') : 'none'; toast(p === 'granted' ? '팝업을 켰습니다. 다른 창을 보고 있을 때는 기기 알림으로 뜹니다.' : '팝업을 켰습니다. 기기 알림은 허용되지 않아 앱 화면 안에서만 뜹니다.'); };
  $('#remindon').onchange = e => { $('.ways', el).hidden = !e.target.checked; persist('remind', e.target.checked); toast(e.target.checked ? '새 할 일에 알림을 넣습니다.' : '이제 알림을 넣지 않습니다. 이미 넣은 알림은 그대로입니다.'); };
  if ($('#driveon')) $('#driveon').onclick = () => G.login(false, true);
  if ($('#driveoff')) $('#driveoff').onclick = () => { G.driveOff(); S.driveErr = ''; drawConnect(); toast('파일 저장을 껐습니다. 이미 저장한 파일은 드라이브에 그대로 있습니다.'); };
  if ($('#drivetry')) $('#drivetry').onclick = async e => { e.target.disabled = true; try { await G.driveFolder(); S.driveErr = ''; toast('이제 파일을 저장할 수 있습니다.'); } catch (x) { S.driveErr = x.message; } drawConnect(); };
  $('#myname').onchange = e => { setMyName(e.target.value.trim()); changed(); };
  const saveCals = () => { S.calPick = { view: $$('[data-view]:checked', el).map(x => x.dataset.view), on: S.calPick?.on || [] }; persist('calPick', S.calPick); load(); };
  $$('[data-view]', el).forEach(x => x.onchange = saveCals);
  $$('[name=saveto]', el).forEach(x => x.onchange = () => { setSaveTo(x.value); toast(`이제 새 할 일을 ‘${saveTarget().name}’에 저장합니다.`); });
  if ($('#mktpl')) $('#mktpl').onclick = async e => { const b = e.target, m = $('.msg', b.parentElement); m.textContent = ''; b.disabled = true; b.textContent = '만드는 중'; try { const c = await makeTemplate(); drawConnect(); toast(`‘${c.name}’ 시트를 만들었습니다. 이제 새 할 일을 여기에 저장합니다.`); } catch (x) { m.textContent = x.message; b.disabled = false; b.textContent = '이 틀로 만들기'; } };
  $$('[data-mine]', el).forEach(x => x.onchange = () => { S.sheets.find(s => s.id === x.dataset.mine).mine = x.checked; persist('sheets', S.sheets); toast(x.checked ? '이제 체크하면 이 시트에도 완료로 적습니다.' : '이제 체크해도 이 시트는 바꾸지 않습니다.'); });
  $$('[data-edit]', el).forEach(x => x.onclick = () => { const c = S.sheets.find(s => s.id === x.dataset.edit); (c.auto ? autoDialog(c.ssId, c.gid, c) : mapping(c.ssId, c.gid, c)).catch(e => toast(e.message)); });
  $$('[data-del]', el).forEach(x => x.onclick = () => {
    if (sure.id !== x.dataset.del || Date.now() - sure.at > 8000) { sure = { id: x.dataset.del, at: Date.now() }; x.textContent = '한 번 더 누르면 해제'; return; }
    sure = {};
    S.sheets = S.sheets.filter(s => s.id !== x.dataset.del); persist('sheets', S.sheets); load();
  });
  $('#addsheet').onsubmit = async e => {
    e.preventDefault(); const p = C.parseSheetUrl($('#ssurl').value), m = $('.msg', e.target), b = $('.main', e.target);
    if (!p) return void (m.textContent = '구글 스프레드시트 주소가 아닙니다. docs.google.com/spreadsheets로 시작하는지 확인해 주세요.');
    m.textContent = ''; b.disabled = true; b.textContent = '읽는 중'; try { await autoDialog(p.ssId, p.gid); } catch (x) { m.textContent = x.message; } b.disabled = false; b.textContent = '연결';
  };
  $$('.pal details', el).forEach(d => d.ontoggle = () => { const k = $('summary', d).dataset.tone; if (d.open) tone = k; else if (tone === k) tone = ''; });
  $$('.pal', el).forEach(p => p.onclick = e => { const { name, color } = e.target.dataset; if (color) { setColor(name, color, p.dataset.by); changed(); $$(`.pal[data-by=${p.dataset.by}] .swb`).find(b => b.dataset.name === name && b.dataset.color === color)?.focus(); } });
  $('#logofile').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { await saveLogo(f); toast('로고를 바꿨습니다.'); drawConnect(); } catch (x) { toast(x.message); e.target.value = ''; } };
  if ($('#logodel')) $('#logodel').onclick = () => { clearLogo(); drawConnect(); };
  $('#size').onclick = e => { const v = e.target.dataset.v; if (v == null) return; store.set('size', v); document.documentElement.dataset.size = v; dispatchEvent(new Event('textsize')); drawConnect(); };
  $('#share').onclick = async () => { const url = makeLink(); try { await navigator.clipboard.writeText(url); toast('설정 링크를 복사했습니다.'); } catch { openDialog(`${dlgHead('설정 링크')}<p>아래 링크를 길게 눌러 복사하세요.</p><textarea rows="6" readonly>${esc(url)}</textarea>`); } };
  if ($('#logout')) $('#logout').onclick = () => { G.logout(); location.reload(); };
}

// 주소만 받아 모든 탭을 읽고, 알아낸 결과를 보여 준 뒤 연결한다
async function autoDialog(ssId, gid, old) {
  const same = !old && S.sheets.find(s => s.ssId === ssId && s.auto); if (same) old = same;
  const info = await G.sheetInfo(ssId), tabs = await readAuto(ssId, info, 'x'), auto = structuredClone(old?.auto || { on: [], off: [] }), now = today();
  if (!tabs.some(t => t.items.length)) { toast('날짜가 적힌 할 일을 찾지 못했습니다. 열을 직접 골라 주세요.'); return mapping(ssId, gid, null, true); }
  const near = t => { const xs = [...t.items].sort((a, b) => a.date.localeCompare(b.date)), at = xs.findIndex(i => (i.until || i.date) >= now); return xs.slice(Math.max(0, at < 0 ? xs.length - 3 : at)).slice(0, 3); };
  const day = i => `${(i.until || i.date) < C.addDays(now, -60) ? i.date.slice(0, 4) + '. ' : ''}${+i.date.slice(5, 7)}/${+i.date.slice(8)}(${C.weekday(i.date)})${i.until ? `~${+i.until.slice(5, 7)}/${+i.until.slice(8)}` : ''}`, good = tabs.filter(t => t.items.length), none = tabs.filter(t => !t.items.length);
  const el = openDialog(`${dlgHead('시트 자동으로 읽기')}<form autocomplete="off"><p class="found" role="status"></p><p class="sub">오늘과 가까운 일을 몇 개씩 보여 드립니다. 날짜와 내용이 맞는지 확인해 주세요. 시트는 바꾸지 않습니다.</p>
    <ul class="autot">${good.map(t => `<li><label class="check"><input type="checkbox" data-tab="${t.gid}" ${wants(t, auto, now) ? 'checked' : ''}><span><b>${esc(t.name)}</b><small>${KIND[t.kind]}, ${t.items.length}개${t.left ? `. 날짜가 없는 ${t.left}개는 뺐습니다` : ''}${t.items.every(i => (i.until || i.date) < C.addDays(now, -60)) ? '. 지난 자료' : ''}</small></span></label><ul class="psee">${near(t).map(i => `<li><span>${day(i)}</span><div>${esc([i.time && C.span12(i.time, i.end), i.title].filter(Boolean).join(' '))}${i.owner || i.dept ? `<small>${esc([i.owner, i.dept].filter(Boolean).join(', '))}</small>` : ''}</div></li>`).join('')}</ul></li>`).join('')}</ul>
    ${none.length ? `<p class="sub">읽지 않은 탭: ${esc(none.map(t => t.name).join(', '))}. 날짜가 적힌 할 일이 없습니다.</p>` : ''}
    <label>앱에서 부를 이름<input id="m-name" value="${esc(old?.name || info.title)}"></label><p class="msg bad" role="alert"></p><button class="btn main wide">${old?.auto ? '저장' : '연결'}</button><button type="button" class="link" id="byhand">열을 직접 골라 연결하기</button><p class="sub">내 시트라서 앱에서 고치거나 새 할 일을 저장하려면 열을 직접 골라 주세요.</p></form>`, 'wide');
  const on = () => good.filter(t => wants(t, auto, now)), draw = () => { const xs = on(); $('.found', el).textContent = `탭 ${xs.length}개에서 할 일 ${xs.reduce((n, t) => n + t.items.length, 0)}개를 읽었습니다.`; };
  draw();
  $('.autot', el).onchange = e => { const g = +e.target.dataset.tab, put = e.target.checked ? 'on' : 'off'; for (const k of ['on', 'off']) auto[k] = auto[k].filter(x => x !== g); auto[put].push(g); draw(); };
  $('#byhand').onclick = () => mapping(ssId, gid, old?.auto ? null : old, false, old?.auto ? old.id : '').catch(e => toast(e.message));
  $('form', el).onsubmit = e => {
    e.preventDefault(); if (!on().length) return void ($('.msg', el).textContent = '가져올 탭을 하나 이상 골라 주세요.');
    const cfg = { ssId, gid: info.tabs[0].gid, headerRow: 1, startYM: C.defaultStartYM(now), cols: { title: 0 }, on: false, doneVal: '완료', openVal: '', plan: {}, auto, name: $('#m-name').value.trim() || info.title, id: old?.id || 's' + crypto.randomUUID().slice(0, 8) };
    S.sheets = old ? S.sheets.map(s => s.id === old.id ? cfg : s) : [...S.sheets, cfg];
    persist('sheets', S.sheets); toast(`‘${cfg.name}’을(를) 연결했습니다.`); closeDialog(); load();
  };
}

// 표를 보면서 열마다 역할을 고른다. swap: 자동으로 읽던 연결을 바꿀 때 그 번호
async function mapping(ssId, gid, old, plain, swap = '') {
  const info = await G.sheetInfo(ssId);
  let tab = info.tabs.find(t => t.gid === gid) || info.tabs[0], [rows] = await G.readTabs(ssId, [tab.name]);
  if (!plain && old?.plan !== false && planLayout(rows, tab.name)) return planDialog(ssId, info, tab, old, swap);
  let m = old && !old.plan && tab.gid === old.gid ? structuredClone(old) : { ...C.guessMapping(rows), name: old?.name || info.title };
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
      <div class="three">${m.cols.status != null ? `<label>완료로 볼 값<input id="m-doneVal" value="${esc(m.doneVal)}"></label><label>새 할 일에 적을 값<input id="m-openVal" value="${esc(m.openVal)}" placeholder="비워 둠"></label>` : ''}<label>연도 없는 날짜의 시작 달<input type="month" id="m-startYM" required value="${m.startYM}"></label></div>
      <p class="sub">연도 없이 적힌 날짜는 시작 달부터 1년 안의 날짜로 봅니다.${m.cols.status != null ? ' 체크박스 열이면 완료 값을 TRUE와 FALSE로 두세요.' : ''}</p><p class="msg bad" role="alert"></p><button class="btn main wide">연결 저장</button>${old ? '<button type="button" class="link" id="byauto">자동으로 읽기로 바꾸기</button>' : ''}</form>`, 'wide');
    if ($('#byauto')) $('#byauto').onclick = () => autoDialog(ssId, gid, old).catch(e => toast(e.message));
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
      if (m.cols.status != null && !m.doneVal) return void ($('.msg', el).textContent = '완료로 볼 값을 넣어 주세요.');
      const cfg = { on: false, ...m, deptSeen: true, ...(planLayout(rows, tab.name) ? { plan: false } : {}), name: $('#m-name').value.trim() || info.title, id: old?.id || 's' + crypto.randomUUID().slice(0, 8), ssId, gid: tab.gid, header: (rows[m.headerRow - 1] || []).map(String) };
      if (swap) cfg.id = swap; S.sheets = old || swap ? S.sheets.map(s => s.id === cfg.id ? cfg : s) : [...S.sheets, cfg];
      persist('sheets', S.sheets); toast(`‘${cfg.name}’을(를) 연결했습니다.`); closeDialog(); load();
    };
  };
  draw();
}

// 월별 계획표: 어느 열을 가져올지만 고른다
async function planDialog(ssId, info, tab, old, swap = '') {
  const tabs = planTabs(info.tabs, tab.gid), data = await G.readTabs(ssId, tabs.map(t => t.name)), lay = tabs.map((t, i) => planLayout(data[i], t.name)), here = planLayout(data[tabs.indexOf(tab)], tab.name);
  const names = new Map(); lay.filter(Boolean).forEach(p => p.cols.forEach(c => { if (!names.has(c.name)) names.set(c.name, old?.plan?.skip ? !old.plan.skip.includes(c.name) : c.on); }));
  const base = { ssId, gid: tab.gid, headerRow: here.headerRow, startYM: old?.startYM || C.defaultStartYM(today()), cols: { title: here.cols[0].i }, on: false, doneVal: '완료', openVal: '' }, plan = () => ({ skip: [...names].filter(([, on]) => !on).map(([n]) => n) });
  const el = openDialog(`${dlgHead('월별 계획표 연결')}<form autocomplete="off"><p>달마다 탭이 있고 한 칸에 여러 업무가 적힌 표입니다. 줄마다 할 일 하나로 읽습니다. 앱에서 <b>보기만</b> 하며 시트는 바꾸지 않습니다.</p>
    <label>앱에서 부를 이름<input id="m-name" value="${esc(old?.name || info.title)}"></label><p class="lead">가져올 열</p>${[...names].map(([n, on]) => `<label class="check"><input type="checkbox" data-pc="${esc(n)}" ${on ? 'checked' : ''}><span>${esc(n)}</span></label>`).join('')}
    <p class="found" role="status"></p><ul class="psee"></ul><p class="msg bad" role="alert"></p><button class="btn main wide">연결 저장</button><button type="button" class="link" id="plain">한 줄에 할 일 하나인 일반 표로 연결하기</button></form>`, 'wide');
  const draw = () => {
    const by = tabs.map((t, i) => planItems(data[i], t.merges, { ...base, id: 'x', plan: plan() }, t)), all = by.flat(), now = by[tabs.indexOf(tab)];
    $('.found', el).textContent = `탭 ${by.filter(x => x.length).length}개(${tabs.filter((t, i) => by[i].length).map(t => t.name.trim()).join(', ')})에서 업무 ${all.length}개를 읽었습니다.`;
    $('.psee', el).innerHTML = now.slice(0, 5).map(i => `<li>${esc([i.date, i.time && C.span12(i.time, i.end), i.title].filter(Boolean).join('  '))}</li>`).join('');
    return all.length;
  };
  draw();
  $('form', el).onchange = e => { const n = e.target.dataset.pc; if (n != null) { names.set(n, e.target.checked); draw(); } };
  $('#plain').onclick = () => mapping(ssId, tab.gid, old, true, swap).catch(e => toast(e.message));
  $('form', el).onsubmit = e => {
    e.preventDefault(); if (!draw()) return void ($('.msg', el).textContent = '가져올 열을 하나 이상 골라 주세요.');
    const cfg = { ...base, plan: plan(), name: $('#m-name').value.trim() || info.title, id: old?.id || 's' + crypto.randomUUID().slice(0, 8) };
    if (swap) cfg.id = swap; S.sheets = old || swap ? S.sheets.map(s => s.id === cfg.id ? cfg : s) : [...S.sheets, cfg];
    persist('sheets', S.sheets); toast(`‘${cfg.name}’을(를) 연결했습니다.`); closeDialog(); load();
  };
}
