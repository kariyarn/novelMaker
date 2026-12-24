// 작품을 열 때 모양 바로잡기 (src/state/state.js 의 migrate) 테스트: node --test
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),vm=require('vm');

const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
function loadMigrate(){
  const ctx={Math,Date,String,Array,Set,Map,JSON,Object,Number,RegExp,uid:()=>Math.random().toString(36).slice(2,10),DATA_VERSION:3,DATA_BASE:2,dataVersionOf:s=>+s.version||1};
  vm.createContext(ctx);
  vm.runInContext(src('src/model/data.js'),ctx);
  const m=/const WORK_FIELDS[\s\S]*?\nfunction migrateWiki\(st\)\{[\s\S]*?\n\}\n/.exec(src('src/state/state.js'));
  assert.ok(m,'migrate 를 찾지 못함');
  vm.runInContext(m[0]+';this.migrate=migrate;',ctx);
  return ctx.migrate;
}

test('설정 기본값이 채워짐 · 직접 고른 값은 그대로', ()=>{
  const migrate=loadMigrate();
  const a={};migrate(a);
  assert.equal(a.settings.showStrings,true);assert.equal(a.settings.boardPat,'plain');assert.equal(a.settings.theme,'auto');
  const b={settings:{showStrings:false,theme:'dark'}};migrate(b);
  assert.equal(b.settings.showStrings,false);assert.equal(b.settings.theme,'dark');
});

test('망가진 데이터(빠지거나 null 인 칸)도 열림', ()=>{
  const migrate=loadMigrate();
  const st={settings:null,cards:[null,{id:'a',text:null,chars:'x'}],episodes:[{id:'e'},null],characters:[null,{id:'c',name:'하린',relations:[null]}],kinds:[null],work:{fields:[null]}};
  assert.doesNotThrow(()=>migrate(st));
  assert.equal(st.cards.length,1);assert.equal(st.cards[0].text,'');assert.deepEqual([...st.cards[0].chars],[]);
  assert.deepEqual([...st.episodes[0].cardIds],[]);assert.equal(st.episodes.length,1);
  assert.equal(st.characters.length,1);assert.deepEqual([...st.characters[0].relations],[]);
  assert.ok(st.work.fields.every(f=>f&&f.label));
});
