// 오른쪽 목록 날짜 나누기(poolDay) · 보드 이름표 글자 · 연필 자리(near)가 작품 열기 · 동기화에서 지켜지는지: node --test
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),vm=require('vm');
const {mergeWork}=require('../storage/merge.js');

const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
function loadPoolDay(now){
  const RealDate=Date;
  class FakeDate extends RealDate{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}}
  const ctx={Date:FakeDate};vm.createContext(ctx);
  const m=/const DAYMS=864e5;\nfunction poolDay\(t\)\{[\s\S]*?\n\}\n/.exec(src('src/views/pool.js'));
  assert.ok(m,'poolDay 를 찾지 못함');
  vm.runInContext(m[0]+';this.poolDay=poolDay;',ctx);
  return ctx.poolDay;
}
function loadMigrate(){
  const ctx={Math,Date,String,Array,Set,Map,JSON,Object,Number,RegExp,uid:()=>Math.random().toString(36).slice(2,10),DATA_VERSION:2,DATA_BASE:2,dataVersionOf:s=>+s.version||1};
  vm.createContext(ctx);
  vm.runInContext(src('src/model/data.js'),ctx);
  const m=/const WORK_FIELDS[\s\S]*?\nfunction migrateWiki\(st\)\{[\s\S]*?\n\}\n/.exec(src('src/state/state.js'));
  vm.runInContext(m[0]+';this.migrate=migrate;',ctx);
  return ctx.migrate;
}

test('목록 날짜 나누기: 오늘 · 어제 · 이번 주 · 지난주 · 달 · 해', ()=>{
  const now=new Date(2026,11,4,15,0).getTime();      // 2026-12-04 (금) 오후 3시
  const day=loadPoolDay(now),at=(y,mo,d,h=12)=>new Date(y,mo,d,h).getTime();
  assert.equal(day(at(2026,11,4,0)),'오늘');
  assert.equal(day(at(2026,11,3)),'어제');
  assert.equal(day(at(2026,11,1)),'이번 주');      // 월요일 11/30 부터
  assert.equal(day(at(2026,10,30,9)),'이번 주');
  assert.equal(day(at(2026,10,29)),'지난주');      // 일요일
  assert.equal(day(at(2026,10,23)),'지난주');
  assert.equal(day(at(2026,10,20)),'11월');
  assert.equal(day(at(2025,10,20)),'2025년 11월');
  assert.equal(day(0),'날짜 모름');
  assert.equal(day(now+3*864e5),'날짜 모름');      // 시계가 크게 앞선 기기
  assert.equal(day(now+3600e3),'오늘');
});

test('이름표 글자: 지운 인물의 것 · 빈 것은 정리 · 미분류 보드 것은 남음 · 모르는 분류 카드는 장면으로', ()=>{
  const migrate=loadMigrate();
  const st={characters:[{id:'c1',name:'하린'}],labels:[{id:'l1',key:'c1',x:1,y:2,t:'만남 쪽'},{id:'l2',key:'gone',x:0,y:0,t:'x'},{id:'l3',key:'none',x:0,y:0,t:'미분류'},{id:'l4',key:'c1',x:0,y:0,t:''},null],
    cards:[{id:'a',text:'대사',kind:'line',near:12}]};
  migrate(st);
  assert.deepEqual(st.labels.map(l=>l.id),['l1','l3']);
  assert.equal(st.cards[0].kind,'scene');
  assert.equal(st.cards[0].near,12,'연필 자리는 그대로');
  const e={};migrate(e);assert.deepEqual([...e.labels],[]);
});

test('동기화: 두 기기가 따로 붙인 이름표 · 연필 자리가 합쳐짐', ()=>{
  let n=0;const id=()=>'x'+(++n);
  const base={cards:[{id:'a',text:'장면'},{id:'b',text:'다른 장면'}],labels:[{id:'l1',key:'c1',x:0,y:0,t:'만남 쪽'}]};
  const mine=JSON.parse(JSON.stringify(base)),theirs=JSON.parse(JSON.stringify(base));
  mine.cards[0].near=40;mine.labels.push({id:'l2',key:'c1',x:5,y:5,t:'결말 후보'});
  theirs.cards[1].near=7;theirs.labels[0].x=300;
  const {merged,conflicts}=mergeWork(base,mine,theirs,id);
  assert.equal(conflicts.length,0);
  assert.equal(merged.cards.find(c=>c.id==='a').near,40);
  assert.equal(merged.cards.find(c=>c.id==='b').near,7);
  assert.deepEqual(merged.labels.map(l=>[l.id,l.x]),[['l1',300],['l2',5]]);
});

test('동기화: 같은 이름표 글을 두 기기에서 다르게 고치면 고를 것으로', ()=>{
  let n=0;const id=()=>'x'+(++n);
  const base={labels:[{id:'l1',key:'c1',x:0,y:0,t:'만남 쪽'}]};
  const mine={labels:[{id:'l1',key:'c1',x:0,y:0,t:'첫 만남'}]},theirs={labels:[{id:'l1',key:'c1',x:0,y:0,t:'재회'}]};
  const {conflicts}=mergeWork(base,mine,theirs,id);
  assert.equal(conflicts.length,1);
  assert.match(conflicts[0].label,/^이름표/);
});
