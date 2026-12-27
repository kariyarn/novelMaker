// 프리라이트 연결을 진짜 앱으로: 설정에서 폴더마다 작품 · 분류 고르기 → 받은 글에서 넣기 · 안 받기 → 이어 쓴 글이 카드로
const test=require('node:test'),assert=require('node:assert');
const fs=require('fs'),path=require('path');
const {launch,newHome,close}=require('./helpers');

test('프리라이트: 설정 · 받은 글 · 카드 · 이어 쓰기', async()=>{
  const home=newHome(),box=path.join(home,'Postbox'),user=path.join(home,'user');
  for(const f of ['A','B','C'])fs.mkdirSync(path.join(box,f),{recursive:true});
  fs.mkdirSync(user,{recursive:true});fs.writeFileSync(path.join(user,'freewrite.json'),JSON.stringify({dir:box}));      // 진짜 드라이브는 건드리지 않게 임시 폴더로
  const put=(p,t)=>{const x=path.join(box,p);fs.writeFileSync(x,t);const at=new Date(Date.now()-60000);fs.utimesSync(x,at,at)};
  put('A/2026-09-22 004.txt','004\n\n첫 문장');put('A/2026-09-22 자판 시험.txt','ㅁㄴㅇㄹ');put('B/2026-09-23 메모.txt','메모 글');
  const {app,win,problems}=await launch(home,{STORYLINE_FREEWRITE_MS:process.env.STORYLINE_FREEWRITE_MS||'500'});
  const shot=n=>process.env.SHOT?win.screenshot({path:path.join(process.env.SHOT,n+'.png')}):null;
  const wait=fn=>win.waitForFunction(fn,null,{timeout:30000});
  const idle=()=>win.evaluate(()=>{document.activeElement&&document.activeElement.blur();lastInputAt=0});      // 손을 뗀 것으로
  try{
    await win.evaluate(()=>{UI.setTab='data';showSettings()});
    const name=await win.evaluate(()=>workName());
    for(const f of ['A','B']){
      await win.locator('#mbox .fwrow',{hasText:f+' 폴더'}).locator('.selb').first().click();
      await win.locator('.pop').getByText(name,{exact:true}).first().click();
      await win.waitForFunction(k=>appShell.freewrite.status().folders[k],f);
      await win.locator('#mbox .fwrow',{hasText:f+' 폴더'}).getByText('바로 넣기').waitFor();
    }
    assert.deepEqual(await win.evaluate(()=>Object.values(appShell.freewrite.status().folders).map(x=>x.kind)),['scene','memo']);
    await shot('fw-settings');
    await win.getByRole('button',{name:/^받은 글 \(3\)/}).click();
    await win.locator('.fwitem').nth(2).waitFor();await shot('fw-inbox');
    await win.locator('.fwitem',{hasText:'ㅁㄴㅇㄹ'}).getByRole('button',{name:'안 받기'}).click();
    await wait(()=>document.querySelectorAll('.fwitem').length===2);
    await win.locator('.fwitem',{hasText:'첫 문장'}).getByRole('button',{name:'넣기',exact:true}).click();
    await wait(()=>document.querySelectorAll('.fwitem').length===1);
    assert.deepEqual(await win.evaluate(()=>S.cards.filter(c=>c.fw).map(c=>[c.text,c.kind])),[['004\n\n첫 문장','scene']]);
    await win.evaluate(()=>closeModal());
    // 이어 씀 (앱에서 안 고침) → 그 카드가 새 글로
    put('A/2026-09-22 004.txt','004\n\n첫 문장 둘째');await idle();
    await wait(()=>S.cards.find(c=>c.fw).text.endsWith('둘째'));
    // 앱에서 고친 뒤 이어 씀 → 고친 글은 그대로, 덧붙인 부분만 아래 새 카드 · 되돌리기
    await win.evaluate(()=>act(()=>{S.cards.find(c=>c.fw).text='내가 고친 글'}));
    put('A/2026-09-22 004.txt','004\n\n첫 문장 둘째 셋째');await idle();
    await wait(()=>S.cards.filter(c=>c.fw).length===2);
    assert.deepEqual(await win.evaluate(()=>S.cards.filter(c=>c.fw).map(c=>c.text)),['내가 고친 글','셋째']);
    await win.evaluate(()=>undo());assert.equal(await win.evaluate(()=>S.cards.filter(c=>c.fw).length),1);
    assert.ok(await win.evaluate(()=>fwMenu().length===1&&fwMenu()[0].hint==='1'));      // ⋯ 메뉴: 남은 받은 글 수
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});
