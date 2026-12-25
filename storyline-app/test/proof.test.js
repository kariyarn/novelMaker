// 원고지 교정 규칙(src/features/zenProof.js) · 바로가기판 화살표(src/features/dial.js): 필요한 것만 흉내 내서 불러옴
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=f=>fs.readFileSync(path.join(__dirname,'../src/features',f),'utf8');
function proof(S={}){
  const ctx=vm.createContext({S:{characters:[],wiki:[],...S},document:{addEventListener(){}},window:{addEventListener(){}}});
  vm.runInContext(src('zenDiff.js').match(/^const zdRx=.*$|^function zdRx[\s\S]*?\n}/m)[0]+'\n'+src('zenProof.js')+';this.pfCheck=pfCheck;',ctx);
  return t=>[...ctx.pfCheck(t)].map(x=>t.slice(0,x.a)+(x.to??'')+t.slice(x.b));
}
test('교정: 흔한 맞춤법을 짚고, 고치면 바른 글이 됨', ()=>{
  assert.ok(proof()('몇일 동안 기다렸다.').includes('며칠 동안 기다렸다.'));
});
test('교정: 바른 글에는 아무 표시도 없음', ()=>{
  assert.deepEqual(proof()('그는 며칠 동안 문 앞에서 기다렸다.'),[]);
});
test('교정: 인물 이름과 맞다고 한 말은 짚지 않음', ()=>{
  assert.deepEqual(proof({characters:[{name:'몇일',aliases:[]}]})('몇일 왔다.'),[]);
  assert.deepEqual(proof({proofOk:['몇일']})('몇일 왔다.'),[]);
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
