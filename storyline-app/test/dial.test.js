// 암호 칸의 한글 → 영문 자판(src/features/lock.js) · 바로가기판 화살표(src/features/dial.js): 필요한 것만 흉내 내서 불러옴
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=f=>fs.readFileSync(path.join(__dirname,'../src/features',f),'utf8');
test('암호: 한글 상태로 친 글자도 영문 자판 글자로', ()=>{
  const ctx=vm.createContext({});vm.runInContext(src('lock.js').match(/function pwKeys[\s\S]*?\n}/)[0]+';this.k=pwKeys;',ctx);
  assert.equal(ctx.k('비밀12'),'qlalf12');assert.equal(ctx.k('없ㅏㅂㅈ 뷁'),'djqtkqw qnpfr');assert.equal(ctx.k('abC!'),'abC!');assert.equal(ctx.k('까의쐐'),'RkdmlTho');
});
test('바로가기판: 화살표는 그 방향에서 가장 가까운 칸으로', ()=>{
  const ctx=vm.createContext({document:{addEventListener(){}},window:{addEventListener(){}}});
  const m=src('dial.js').match(/function dialNear[\s\S]*?\n}/)[0];vm.runInContext(m+';this.dialNear=dialNear;',ctx);
  const b=(n,x,y)=>({n,style:{left:x+'px',top:y+'px'}}),L=[b('위',0,-90),b('오른쪽',90,0),b('아래',0,90),b('왼쪽',-90,0)];
  assert.equal(ctx.dialNear(L,null,'ArrowUp').n,'위');
  assert.equal(ctx.dialNear(L,L[0],'ArrowRight').n,'오른쪽');
  assert.equal(ctx.dialNear(L,L[3],'ArrowRight').n,'오른쪽');
  assert.equal(ctx.dialNear(L,L[0],'ArrowUp'),null);
});
