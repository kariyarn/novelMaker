// 앱 뒷단(main.js)이 화면 코드의 함수를 이름으로 부르는 곳: 화면 쪽에서 이름을 바꾸면 조용히 안 불림
//   (typeof X==="function"&& 로 감싸서 오류도 안 남) → 부르는 이름이 화면 코드에 실제로 있는지 확인
const test=require('node:test'),assert=require('node:assert');
const fs=require('fs'),path=require('path');
const APP=path.join(__dirname,'..');
const main=fs.readFileSync(path.join(APP,'main.js'),'utf8');
const scripts=[...fs.readFileSync(path.join(APP,'index.html'),'utf8').matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
const page=scripts.map(f=>fs.readFileSync(path.join(APP,f),'utf8')).join('\n');
const note=fs.readFileSync(path.join(APP,'note','note.js'),'utf8');
const defined=(code,name)=>new RegExp(`(^|\\n)\\s*(async\\s+)?(function\\s+${name}\\s*\\(|(const|let|var)\\s+${name}\\s*=)`).test(code);

test('main.js 가 부르는 큰 창 함수가 화면 코드에 있음', ()=>{
  const names=new Set([...main.matchAll(/typeof (\w+)[!=]==/g)].map(m=>m[1]));
  for(const m of main.matchAll(/run\('(\w+)\(/g))names.add(m[1]);
  assert.ok(names.size>=8,'찾은 이름이 너무 적음: '+[...names]);
  assert.deepEqual([...names].filter(n=>!defined(page,n)),[]);
});
test('main.js 가 부르는 noteBridge 기능이 있음 · 포스트잇 창의 flush 가 있음', ()=>{
  const fns=new Set([...main.matchAll(/noteBridge\.(\w+)\(/g)].map(m=>m[1]));
  const src=fs.readFileSync(path.join(APP,'src','features','noteBridge.js'),'utf8');
  assert.deepEqual([...fns].filter(f=>!new RegExp(`\\b${f}\\s*[:(]`).test(src)),[]);
  assert.ok(/executeJavaScript\('flush\(\)'\)/.test(main));assert.ok(defined(note,'flush'));
});
