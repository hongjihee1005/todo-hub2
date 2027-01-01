import { plainDesc } from './js/core.js';
import test from 'node:test'; import a from 'node:assert/strict'; import * as c from './js/core.js';
const Y='2026-03';
test('날짜 해석', () => {
  for (const [v,e] of [['2026. 3. 5.','2026-03-05'],['26.3.5','2026-03-05'],['3월 5일(목)','2026-03-05'],['1/5','2027-01-05'],['12.5-12.7','2026-12-05'],
    ['12.24~12.31','2026-12-24'],['1-2주',''],['3월',''],['2.30',''],[46086,'2026-03-05'],[3.5,''],['수시',''],['',''],[undefined,''],['2026-03-05','2026-03-05'],['2026년 3월 5일','2026-03-05']]) a.equal(c.parseDate(v,Y),e,String(v));
});
test('날짜 모양 본뜨기', () => {
  for (const [s,e] of [['3월 5일(목)','12월 31일(목)'],['3.5.(월)','12.31.(목)'],['03/05','12/31'],['2026. 3. 5.','2026. 12. 31.'],['3월 5일','12월 31일'],['3.5~3.7',null],['3/5 월','12/31 목'],['3월 1일 (일)','12월 31일 (목)']]) a.equal(c.formatLike(s,'2026-12-31'),e,s);
  a.equal(c.formatLike('03.05','2026-04-07'),'04.07');
});
test('시각', () => { for (const [v,e] of [['오후 2시 30분','14:30'],['14:00','14:00'],[0.5,'12:00'],['3교시',''],['',''],[46086,'']]) a.equal(c.parseTime(v),e,String(v)); });
test('주소·열 이름', () => {
  a.deepEqual(c.parseSheetUrl('https://docs.google.com/spreadsheets/d/1abcdefghijklmnopqrstuvwxyz/edit#gid=77'),{ssId:'1abcdefghijklmnopqrstuvwxyz',gid:77});
  a.equal(c.parseSheetUrl('안녕'),null); a.equal(c.colLetter(0),'A'); a.equal(c.colLetter(26),'AA'); a.equal(c.colLetter(701),'ZZ');
});
test('제각각인 양식의 열 추측', () => {
  a.deepEqual(c.guessMapping([['2026 업무표'],[],['번호','담당업무','업무담당','마감일','완료여부','비고']]),{headerRow:3,cols:{title:1,owner:2,date:3,status:4,memo:5}});
  a.deepEqual(c.guessMapping([['월일','시간','행사명','담당자','완료일']]).cols,{title:2,date:0,time:1,owner:3});
});
const cfg={id:'s1',headerRow:1,startYM:Y,doneVal:'완료',openVal:'',cols:{date:0,title:1,status:2}};
test('병합된 날짜와 행 이동', () => {
  const rows=[['날짜','업무','완료'],['3/5','가','완료'],['','나',''],['','','']];
  const it=c.rowsToItems(rows,[{startRowIndex:1,endRowIndex:3,startColumnIndex:0,endColumnIndex:1}],cfg);
  a.equal(it.length,2); a.equal(it[1].date,'2026-03-05'); a.ok(it[1].dateMerged); a.ok(it[0].done&&!it[1].done);
  const moved=[rows[0],['3/1','새 행',''],rows[1],rows[2]];
  a.equal(c.locateRow(moved,it[0],cfg.cols,1),3); a.equal(c.locateRow([rows[0]],it[0],cfg.cols,1),0);
});
test('추가할 행', () => {
  a.deepEqual(c.appendSpot([['날짜','업무','완료'],['3/5','가',''],['','',false]],cfg),{row:3,insert:false});
  a.deepEqual(c.appendSpot([['날짜','업무','완료'],['3/5','가',''],['합계']],cfg),{row:3,insert:true});
  a.deepEqual(c.appendSpot([['날짜','업무','완료']],cfg),{row:2,insert:false});
});
test('수식 주입 방지와 날짜 형식', () => {
  a.equal(c.cellValue('title','=1+1',cfg,[]),"'=1+1");
  const rows=[[],['3/5','가'],['3/9','나']];
  a.equal(c.cellValue('date','2026-04-01',cfg,rows),"'4/1"); a.equal(c.cellValue('date','2026-04-01',cfg,[[],[46086,'가']]),'2026-04-01');
});
test('캘린더 시간', () => {
  a.equal(c.eventTimes({date:'2026-12-31',time:''},'Asia/Seoul').end.date,'2027-01-01');
  a.equal(c.eventTimes({date:'2026-12-31',time:'10:00',end:''},'Asia/Seoul').end.dateTime,'2026-12-31T11:00:00');
  a.equal(c.eventTimes({date:'2026-04-10',time:''},'x',{start:{date:'2026-04-01'},end:{date:'2026-04-04'}}).end.date,'2026-04-13');
});
test('묶기: 담당이 다르거나 날짜가 없으면 따로', () => {
  const b={date:'2026-04-01',title:'연수 이수',owner:'',canDone:true,done:false,kind:'sheet'};
  a.equal(c.groupItems([{...b,src:'a'},{...b,src:'b',title:'연수이수',done:true}]).length,1);
  a.ok(c.groupItems([{...b,src:'a'},{...b,src:'b',done:true}])[0].partial);
  a.equal(c.groupItems([{...b,src:'a',owner:'김'},{...b,src:'b',owner:'이'}]).length,2);
  a.equal(c.groupItems([{...b,src:'a'},{...b,src:'a'}]).length,2);
  a.equal(c.groupItems([{...b,src:'a',date:''},{...b,src:'b',date:''}]).length,2);
});

test('분류와 담당: 시트 열, 캘린더 저장 값', () => {
  a.equal(c.guessCols(['업무', '업무 구분', '담당']).cat, 1);
  const cal = { id: 'x', accessRole: 'owner' }, ev = { id: 'e', summary: '회의', start: { date: '2026-03-05' }, end: { date: '2026-03-06' }, description: c.joinDesc('홍지희', '메모'), extendedProperties: { private: { todohub: '1', todohubCat: '예산' } } };
  const i = c.eventToItem(ev, cal); a.deepEqual([i.owner, i.memo, i.cat], ['홍지희', '메모', '예산']);
  const j = c.eventToItem({ ...ev, extendedProperties: undefined }, cal); a.deepEqual([j.owner, j.memo, j.cat], ['', '담당: 홍지희\n메모', '']); // 남이 만든 일정의 설명은 건드리지 않는다
  const sheet = { src: 's', kind: 'sheet', row: 2, title: '회의', date: '2026-03-05', owner: '이현서', cat: '' }, g = c.groupItems([i, sheet]); a.equal(g.length, 1); a.equal(g[0].owner, '이현서'); a.equal(g[0].cat, '예산');
});

test('앱에서만 하는 완료 표시', () => {
  const i = { src: 's', kind: 'sheet', row: '1.3', title: '신정', date: '2027-01-01', time: '', owner: '', canDone: false, done: false }, m = x => x.title === '신정' && x.date === '2027-01-01';
  const g = c.groupItems([i])[0]; a.ok(g.canDone && !g.closed && !g.done && !g.tracked);
  a.ok(c.groupItems([{ ...i, row: '1.9' }], m)[0].done, '줄이 밀려도 유지'); a.ok(!c.groupItems([{ ...i, date: '2027-01-02' }], m)[0].done);
  const k = c.groupItems([i, { ...i, src: 'cal:x', canDone: true }], m)[0]; a.ok(k.done && !k.closed, '완료 열이 있어도 앱에서만 체크'); a.ok(c.groupItems([{ ...i, canDone: true, done: true }])[0].closed);
});

test('캘린더 설명의 HTML을 글자로', () => {
  for (const [x, y] of [['가<br>나', '가\n나'], ['a < b & c', 'a < b & c'], ['<a href="https://a.kr/?x=1&amp;y=2">https://a.kr/?x=1&amp;y=2</a>', 'https://a.kr/?x=1&y=2'], ['<a href="https://a.kr">신청</a>', '신청 https://a.kr'], ['<p>가</p><p>나 &lt;b&gt;</p>', '가\n나 <b>'], ['<초등> 안내', '<초등> 안내']]) if (plainDesc(x) !== y) throw Error(`${x} → ${plainDesc(x)}`);
});

test('앞말의 받침에 맞춰 조사를 고른다', () => {
  const f = s => c.fit(s).replace(/\u2060/g, '');
  a.equal(f('‘주간 회의’을(를) 고쳤습니다'), '‘주간 회의’를 고쳤습니다');
  a.equal(f('‘출장비 정산’을(를) 3/15 (월)로 옮겼습니다'), '‘출장비 정산’을 3/15 (월)로 옮겼습니다');
  a.equal(f('행정실은(는) 홍지희은(는)'), '행정실은 홍지희는');
  a.equal(f('‘교무실’(으)로 ‘안전부’(으)로 ‘1학년’(으)로'), '‘교무실’로 ‘안전부’로 ‘1학년’으로');
  a.equal(f('‘회의 3’이(가) ‘PDF’을(를) ‘할 일(1)’을(를)'), '‘회의 3’이 ‘PDF’를 ‘할 일(1)’을');
});
