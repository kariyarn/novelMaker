// 조사 고르기 jo (src/core/utils.js): node --test
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),vm=require('vm');

function load(){
  const src=fs.readFileSync(path.join(__dirname,'../src/core/utils.js'),'utf8');
  const m=/function jo\(word,pair\)\{[\s\S]*?\n\}\n/.exec(src);
  assert.ok(m,'jo 를 찾지 못함');
  const ctx={String};vm.createContext(ctx);vm.runInContext(m[0]+';this.jo=jo;',ctx);
  return ctx.jo;
}

test('받침이 있으면 앞쪽, 없으면 뒤쪽', ()=>{
  const jo=load();
  assert.equal(jo('하린','을를'),'을');
  assert.equal(jo('윤서','을를'),'를');
  assert.equal(jo('장편','은는'),'은');
  assert.equal(jo('바다','은는'),'는');
  assert.equal(jo('윤서','이가'),'가');
  assert.equal(jo('달','이가'),'이');
});

test('끝의 따옴표 · 괄호 · 공백은 건너뜀 · 숫자는 읽는 소리 · 영어는 둘 다', ()=>{
  const jo=load();
  assert.equal(jo('장편 (1부)','을를'),'를');      // '부' 받침 없음
  assert.equal(jo('하린’ ','을를'),'을');
  assert.equal(jo('시즌 3','을를'),'을');      // 삼
  assert.equal(jo('시즌 2','을를'),'를');      // 이
  assert.equal(jo('Novel','을를'),'을(를)');
  assert.equal(jo('','은는'),'은(는)');
});
