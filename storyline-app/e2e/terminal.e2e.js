// 터미널 모드를 진짜 앱으로: 앱이 풀어 둔 터미널 프로그램으로 쓴 메모가 카드로 · 다시 켜도 한 장
const test=require('node:test'),assert=require('node:assert');
const fs=require('fs'),path=require('path');
const {spawnSync}=require('child_process');
const {launch,newHome,close}=require('./helpers');

test('터미널 모드: 설정 · 메모 쓰기 · 카드 · 다시 켜기', async()=>{
  const home=newHome(),user=path.join(home,'user'),data=path.join(home,'data');
  const write=input=>spawnSync(process.execPath,[path.join(user,'terminal','terminal','memo.js'),'--data',path.join(data,'main'),'--mirror',path.join(data,'mirror'),'--inbox',path.join(user,'memo-inbox'),'--pipe'],{input,encoding:'utf8'});
  const idle=w=>w.evaluate(()=>{document.activeElement&&document.activeElement.blur();lastInputAt=0});      // 손을 뗀 것으로
  const mine=w=>w.evaluate(()=>S.cards.filter(c=>c.term).map(c=>[c.text,c.kind]));
  let {app,win,problems}=await launch(home);
  try{
    await win.evaluate(()=>{UI.setTab='write';showSettings()});
    await win.getByRole('button',{name:'터미널로 열기'}).waitFor();
    const c=await win.evaluate(()=>appShell.terminal.command());assert.equal(c.ok,true);assert.ok(fs.existsSync(path.join(user,'terminal',process.platform==='win32'?'novel.cmd':'novel.command')));
    await win.evaluate(()=>closeModal());
    const r=write('1\n터미널 첫 줄\n둘째 줄\n/저장\n/끝\n');assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/✓ 저장했어요/);
    await idle(win);await win.waitForFunction(()=>S.cards.some(c=>c.term),null,{timeout:30000});
    assert.deepEqual(await mine(win),[['터미널 첫 줄\n둘째 줄','memo']]);assert.deepEqual(problems,[]);
  }finally{await close(app)}
  assert.equal(write('1\n앱이 꺼진 동안\n/저장\n').status,0);
  ({app,win,problems}=await launch(home));
  try{
    await idle(win);await win.waitForFunction(()=>S.cards.filter(c=>c.term).length===2,null,{timeout:30000});
    assert.deepEqual((await mine(win)).map(x=>x[0]),['앱이 꺼진 동안','터미널 첫 줄\n둘째 줄']);assert.deepEqual(problems,[]);
  }finally{await close(app)}
});
