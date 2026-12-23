// 진짜 앱을 켜서 핵심 흐름을 확인 (npm run test:e2e · 리눅스에선 xvfb-run 으로)
const test=require('node:test');
const assert=require('node:assert');
const {launch,newHome,waitSaved,close}=require('./helpers');

test('켜기: 예시 작품이 뜨고 화면 오류 · CSP 위반이 없음', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    assert.ok(await win.evaluate(()=>S.cards.length>0),'예시 카드가 있어야 함');
    for(const t of ['전체','구상','타임라인','관계망','위키'])await win.getByRole('button',{name:t,exact:true}).first().click();
    assert.ok(await win.evaluate(()=>typeof require==='undefined'&&typeof process==='undefined'),'화면 코드는 sandbox 안에서 돌아야 함');
    await win.waitForTimeout(300);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('화면이 다른 페이지로 넘어가지 않음', async()=>{
  const {app,win}=await launch(newHome());
  try{
    const before=await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].webContents.getURL());
    await win.evaluate(()=>{setTimeout(()=>{location.href='file:///etc/hosts'},0)});
    await new Promise(r=>setTimeout(r,800));
    const after=await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].webContents.getURL());
    assert.equal(after,before);
  }finally{await close(app)}
});

test('새 메모를 쓰면 끄고 다시 켜도 남아 있음', async()=>{
  const home=newHome(),text='끄고 켜도 남는 메모 '+Date.now();
  let {app,win,problems}=await launch(home);
  try{
    await win.getByRole('button',{name:'구상',exact:true}).first().click();
    await win.keyboard.press('Control+N');
    const box=win.locator('textarea:focus, [contenteditable="true"]:focus');
    await box.waitFor({timeout:5000});
    await win.keyboard.type(text);
    await win.keyboard.press('Escape');
    await waitSaved(win);
    assert.ok(await win.evaluate(t=>S.cards.some(c=>c.text===t),text),'방금 쓴 메모가 상태에 있어야 함');
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
  ({app,win}=await launch(home));
  try{
    assert.ok(await win.evaluate(t=>S.cards.some(c=>c.text===t),text),'다시 켜도 메모가 남아 있어야 함');
    // 다시 켠 뒤에도 저장이 됨 (읽은 작품에 '저장 멈춤'이 걸리면 안 됨)
    assert.equal(await win.evaluate(()=>UI.noSave),false,'잘 읽은 작품은 저장을 멈추지 않아야 함');
    await win.evaluate(()=>act(()=>{S.cards[0].text='다시 켠 뒤 고친 글'}));
    await waitSaved(win);
  }finally{await close(app)}
  ({app,win}=await launch(home));
  try{
    assert.ok(await win.evaluate(()=>S.cards.some(c=>c.text==='다시 켠 뒤 고친 글')),'다시 켠 뒤 고친 글도 남아 있어야 함');
  }finally{await close(app)}
});

test('타임라인에서 ⌘N: 오른쪽 목록에 새 메모가 생기고 쓴 글이 남음 (\'사용\' 탭 · 찾는 말이 있어도)', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    for(const [pu,pq] of [['unused',''],['used','없는 말']]){
      await win.evaluate(([pu,pq])=>{UI.mode='tl';UI.pused=pu;UI.pq=pq;renderAll()},[pu,pq]);
      await win.keyboard.press('Control+N');
      await win.locator('#pool textarea:focus').waitFor({timeout:5000});
      await win.waitForTimeout(400);      // 목록 배치가 한 번 더 돌아도 쓰기가 풀리면 안 됨
      const text='타임라인 새 메모 '+pu;
      await win.keyboard.type(text);await win.keyboard.press('Escape');
      assert.ok(await win.evaluate(t=>S.cards.some(c=>c.text===t),text),pu+': 쓴 글이 카드로 남아야 함');
    }
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('카드를 화에 넣으면 타임라인 · 다시 켠 뒤에도 그 화에 있음', async()=>{
  const home=newHome();
  let {app,win,problems}=await launch(home),card,ep;
  try{
    await win.getByRole('button',{name:'타임라인',exact:true}).first().click();
    ({card,ep}=await win.evaluate(()=>{      // 아직 화에 없는 장면 카드 하나 → 첫 화 (끌어다 놓기와 같은 함수)
      const c=S.cards.find(c=>!episodeOf(c.id)&&!isWikiKind(c.kind)&&(c.text||'').trim());const e=S.episodes[0];
      placeCard(c.id,e.id);return {card:{id:c.id,text:c.text},ep:e.id};
    }));
    assert.ok(await win.evaluate(({card,ep})=>S.episodes.find(e=>e.id===ep).cardIds.includes(card.id),{card,ep}));
    await win.locator(`#mid .kcard[data-id="${card.id}"]`).first().waitFor({timeout:5000});      // 글은 고치는 칸(textarea)에 있어서 글자로 찾지 않고 카드로 찾음 (대사 표시가 꺼져 있으면 강조 겹침 글은 숨어 있음)
    await waitSaved(win);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
  ({app,win}=await launch(home));
  try{
    assert.ok(await win.evaluate(({card,ep})=>S.episodes.find(e=>e.id===ep).cardIds.includes(card.id),{card,ep}),'다시 켜도 그 화에 있어야 함');
  }finally{await close(app)}
});

test('분류 제한 없음: 메모도 화 · 보관 칸에, 대사 · 장면도 위키에', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await win.getByRole('button',{name:'타임라인',exact:true}).first().click();
    const ids=await win.evaluate(()=>{act(()=>['memo','memo','scene'].forEach((k,i)=>S.cards.unshift(newCard(k,'제한 없음 '+i))));return [0,1,2].map(i=>S.cards.find(c=>c.text==='제한 없음 '+i).id)});
    const [memo,memo2,scene]=ids;
    await win.locator(`#pool [data-id="${memo}"]`).first().dragTo(win.locator('#mid [data-ep="0"] .tlhead').first());      // 메모를 끌어서 첫 화에
    await win.waitForFunction(id=>episodeOf(id)&&episodeOf(id).i===0,memo);
    await win.evaluate(id=>msShelve([id],'__new'),memo2);
    assert.ok(await win.evaluate(id=>!!shelfOf(id),memo2),'메모를 보관 칸에');
    await win.getByRole('button',{name:'위키',exact:true}).first().click();
    const card=win.locator(`#pool .wkm[data-id="${scene}"]`);
    assert.equal(await card.count(),0,'처음엔 메모만');
    await win.locator('#pool .wkscope').getByText(/^전체/).click();
    await card.dragTo(win.locator('#mid .wkcol[data-col="0"] .wkrow').first());      // 장면을 끌어서 위키 행에
    await win.waitForFunction(id=>!!cardById(id).filed,scene);
    await waitSaved(win);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('보드 ⌘+휠: 마우스는 한 칸에 5% · 트랙패드는 손가락을 따라 · 휠만 굴리면 이동', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await win.getByRole('button',{name:'구상',exact:true}).first().click();
    await win.locator('.bview').waitFor();await win.waitForTimeout(600);      // 처음 맞춤이 끝난 뒤
    const roll=async o=>{
      const k0=await win.evaluate(()=>getView(UI.sel).k);
      await win.evaluate(o=>{const v=document.querySelector('.bview'),r=v.getBoundingClientRect();v.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,clientX:r.left+200,clientY:r.top+200,...o}))},o);
      await win.waitForFunction(()=>ZM.tk==null);
      return await win.evaluate(()=>getView(UI.sel).k)/k0;
    };
    const near=(a,b,m)=>assert.ok(Math.abs(a-b)<.004,`${m}: ${a} (바람 ${b})`);
    near(await roll({ctrlKey:true,deltaY:-100,wheelDeltaY:120}),1.05,'마우스 한 칸 확대');
    near(await roll({ctrlKey:true,deltaY:100,wheelDeltaY:-120}),1/1.05,'마우스 한 칸 축소');
    near(await roll({ctrlKey:true,deltaY:-4,wheelDeltaY:120}),1.05,'맥에서 천천히 굴린 마우스 한 칸');
    near(await roll({ctrlKey:true,deltaY:-3,deltaMode:1}),1.05,'줄 단위로 오는 휠');
    near(await roll({ctrlKey:true,deltaY:-2,wheelDeltaY:6}),Math.exp(.02),'트랙패드 핀치는 전과 같음');
    near(await roll({deltaY:100,wheelDeltaY:-120}),1,'휠만 굴리면 배율 그대로');
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('관계망 ⌘+휠: 보드처럼 마우스 한 칸에 5%', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await win.getByRole('button',{name:'관계망',exact:true}).first().click();
    await win.locator('#mid canvas').first().waitFor();
    const roll=async o=>{      // 굴린 뒤 배율이 멈출 때까지
      await win.evaluate(o=>{const v=document.querySelector('#mid canvas'),r=v.getBoundingClientRect();v.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,ctrlKey:true,clientX:r.left+200,clientY:r.top+200,...o}))},o);
      let k=0;for(let i=0;i<40;i++){await win.waitForTimeout(150);const n=await win.evaluate(()=>GC.view.k);if(i>2&&n===k)break;k=n}
      return k;
    };
    const k0=await roll({deltaY:-100,wheelDeltaY:120});      // 첫 칸: 저절로 맞추던 것을 멈춤
    const k1=await roll({deltaY:-100,wheelDeltaY:120}),k2=await roll({deltaY:100,wheelDeltaY:-120});
    assert.ok(Math.abs(k1/k0-1.05)<.006,`확대: ${k0} → ${k1}`);
    assert.ok(Math.abs(k2/k1-1/1.05)<.006,`축소: ${k1} → ${k2}`);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('메모를 위키로 보내고 다시 메모로 되돌리기', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await win.getByRole('button',{name:'위키',exact:true}).first().click();
    const memo=win.locator('.wkto').first();
    await memo.waitFor({timeout:5000});
    const id=await memo.evaluate(b=>{const el=b.closest('[data-id]');return el&&el.dataset.id});
    const before=await win.evaluate(()=>wikiRows().length);
    await memo.click();
    await win.locator('.pop').getByText(/바로 아래/).first().click();
    await win.waitForFunction(n=>wikiRows().length===n+1,before);
    const filed=await win.evaluate(id=>id?cardById(id).filed:S.cards.find(c=>c.filed).filed,id);
    assert.ok(filed,'메모가 행에 들어가야 함');
    const revert=win.getByRole('button',{name:'메모로 되돌리기'});
    await revert.waitFor({timeout:5000});
    await revert.click();
    await win.waitForFunction(n=>wikiRows().length===n,before);
    assert.ok(await win.evaluate(f=>!S.cards.some(c=>c.filed===f),filed),'되돌린 메모는 다시 목록으로');
    await waitSaved(win);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('더 새 앱이 고친 작품은 읽기만: 알림 띠가 뜨고 고쳐도 파일은 그대로', async()=>{
  const fs=require('fs'),path=require('path');
  const {DATA_VERSION}=require('../storage/dataVersion');
  const home=newHome();
  let {app,win}=await launch(home),file;
  try{
    await win.getByRole('button',{name:'구상',exact:true}).first().click();
    await win.keyboard.press('Control+N');await win.keyboard.type('파일을 만들기 위한 메모');await win.keyboard.press('Escape');
    await waitSaved(win);
    file=path.join(home,'data','main','works',await win.evaluate(()=>LIB.current),'storyline.json');
  }finally{await close(app)}
  const d=JSON.parse(fs.readFileSync(file,'utf8'));
  assert.equal(d.version,DATA_VERSION,'저장할 때 지금 데이터 버전을 적어야 함');
  d.version=DATA_VERSION+1;d.futureField={from:'새 앱'};      // 새 앱이 만든 작품인 척
  const newer=JSON.stringify(d);fs.writeFileSync(file,newer);
  ({app,win}=await launch(home));
  try{
    assert.equal(await win.evaluate(()=>UI.tooNew),true);
    await win.locator('#banner').getByText('더 새 버전의 앱에서 고쳤어요').waitFor({timeout:5000});
    await win.keyboard.press('Control+N');await win.keyboard.type('저장되면 안 되는 메모');await win.keyboard.press('Escape');
    await win.waitForTimeout(1500);
  }finally{await close(app)}
  assert.equal(fs.readFileSync(file,'utf8'),newer,'더 새 데이터 파일은 그대로여야 함');
});

test('큰 창 크기는 끄고 다시 켜도 그대로', {timeout:120000}, async()=>{
  const home=newHome();
  let {app}=await launch(home);
  try{
    await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows().find(x=>x.isVisible());w.setBounds({x:40,y:30,width:1234,height:777})});
    await new Promise(r=>setTimeout(r,900));
  }finally{await close(app)}
  ({app}=await launch(home));
  try{
    const b=await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows().find(x=>x.isVisible());return w.getBounds()});
    assert.equal(b.width,1234);assert.equal(b.height,777);
  }finally{await close(app)}
});
