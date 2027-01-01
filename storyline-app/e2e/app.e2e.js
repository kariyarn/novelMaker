// 진짜 앱을 켜서 핵심 흐름을 확인 (npm run test:e2e · 리눅스에선 xvfb-run 으로)
const test=require('node:test');
const assert=require('node:assert');
const fs=require('fs'),path=require('path');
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
    await win.keyboard.press('ControlOrMeta+N');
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
      await win.keyboard.press('ControlOrMeta+N');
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
    const DG=n=>win.evaluate(([id,n])=>{const b=e=>{if(!e)return null;const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,h=document.elementFromPoint(x,y);return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height),h&&(h.className||h.id||h.tagName).toString().slice(0,40),e.draggable]};
      return 'DIAG '+n+' '+JSON.stringify({in:!!episodeOf(id),w:innerWidth,h:innerHeight,scr:[screen.width,screen.height,screenX,screenY],src:b(document.querySelector(`#pool [data-id="${id}"]`)),dst:b(document.querySelector('#mid [data-ep="0"] .tlhead')),foc:document.hasFocus(),theme:document.documentElement.className+'|'+document.documentElement.dataset.theme,body:document.body.className,pool:document.querySelector('#pool').scrollTop,toast:document.querySelector('#toast')?.textContent,ev:window.EV})},[memo,n]);
    await win.evaluate(()=>{window.EV=[];for(const t of ['pointerdown','mousedown','pointerup','mouseup','pointercancel','dragstart','dragend','drop','dragenter','click','scroll','blur'])addEventListener(t,e=>{const g=e.target,k=t+':'+((g&&(g.className||g.id||g.tagName))||'window').toString().slice(0,26)+(e.clientX!=null?'@'+Math.round(e.clientX)+','+Math.round(e.clientY):'')+(t==='dragstart'?' pd='+e.defaultPrevented:'');if(window.EV.length<60)window.EV.push(k)},true)});
    console.log(await DG('전'));
    await win.locator(`#pool [data-id="${memo}"]`).first().dragTo(win.locator('#mid [data-ep="0"] .tlhead').first());      // 메모를 끌어서 첫 화에
    await win.waitForTimeout(1500);console.log(await DG('후'));if(process.env.E2E_SHOTS)await win.screenshot({path:process.env.E2E_SHOTS+'/diag.png'});
    for(let k=0;k<3&&!await win.evaluate(id=>!!episodeOf(id),memo);k++){await win.evaluate(()=>{window.EV.length=0});await win.locator(`#pool [data-id="${memo}"]`).first().dragTo(win.locator('#mid [data-ep="0"] .tlhead').first());await win.waitForTimeout(1000);console.log(await DG('다시'+k))}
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
  const {DATA_VERSION,DATA_BASE}=require('../storage/dataVersion');
  const home=newHome();
  let {app,win}=await launch(home),file;
  try{
    await win.getByRole('button',{name:'구상',exact:true}).first().click();
    await win.keyboard.press('ControlOrMeta+N');await win.keyboard.type('파일을 만들기 위한 메모');await win.keyboard.press('Escape');
    await waitSaved(win);
    file=path.join(home,'data','main','works',await win.evaluate(()=>LIB.current),'storyline.json');
  }finally{await close(app)}
  const d=JSON.parse(fs.readFileSync(file,'utf8'));
  assert.equal(d.version,DATA_BASE,'저장할 때 데이터 버전을 적어야 함 (표 · 사진이 없으면 보통 버전)');
  d.version=DATA_VERSION+1;d.futureField={from:'새 앱'};      // 새 앱이 만든 작품인 척
  const newer=JSON.stringify(d);fs.writeFileSync(file,newer);
  ({app,win}=await launch(home));
  try{
    assert.equal(await win.evaluate(()=>UI.tooNew),true);
    await win.locator('#banner').getByText('더 새 버전의 앱에서 고쳤어요').waitFor({timeout:5000});
    await win.keyboard.press('ControlOrMeta+N');await win.keyboard.type('저장되면 안 되는 메모');await win.keyboard.press('Escape');
    await win.waitForTimeout(1500);
  }finally{await close(app)}
  assert.equal(fs.readFileSync(file,'utf8'),newer,'더 새 데이터 파일은 그대로여야 함');
});

test('큰 창 크기는 끄고 다시 켜도 그대로', {timeout:120000}, async()=>{
  const home=newHome();
  let {app}=await launch(home),set,area,fits;
  try{
    area=await app.evaluate(({screen})=>screen.getPrimaryDisplay().workArea);
    await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows().find(x=>x.isVisible());w.setBounds({x:40,y:30,width:1234,height:777})});
    await new Promise(r=>setTimeout(r,900));
    set=await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(x=>x.isVisible()).getBounds());
    fits=area.width>=1280&&area.height>=820;if(fits)assert.deepEqual([set.width,set.height],[1234,777]);
  }finally{await close(app)}
  const kept=JSON.parse(fs.readFileSync(path.join(home,'user','window.json'),'utf8')).bounds;      // 화면이 창보다 작은 점검 컴퓨터(맥 CI 는 1024px)에서는 OS 가 켤 때 창을 줄여서, 적어 둔 크기까지만 봄
  assert.deepEqual([kept.width,kept.height],[set.width,set.height],'화면 크기 '+JSON.stringify(area));
  ({app}=await launch(home));
  try{
    const b=await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows().find(x=>x.isVisible());return w.getBounds()});
    if(fits)assert.deepEqual([b.width,b.height],[1234,777]);
  }finally{await close(app)}
});

test('리포트 단축키: 앱에서는 지금 화면이 찍혀 붙고 · 담으면 파일로 남음', async()=>{
  const home=newHome(),{app,win,problems}=await launch(home);
  try{
    await win.evaluate(()=>{closeModal();goMode('story')});await win.keyboard.press('ControlOrMeta+Shift+B');
    const im=win.locator('.fbpics.now img');await im.waitFor({timeout:10000});
    const size=await im.evaluate(e=>[e.naturalWidth,e.naturalHeight]);assert.ok(size[0]>400&&size[1]>300,'찍힌 크기 '+size);
    assert.equal(await win.evaluate(()=>document.getElementById('modal').style.visibility),'');      // 찍는 동안만 숨김
    await win.locator('.fbq').fill('단추가 겹쳐요');await win.locator('.fbsave').click();await win.locator('.fbit',{hasText:'단추가 겹쳐요'}).locator('img').waitFor();
    const got=await win.evaluate(()=>Repo.feedback.ids().map(i=>i[0]).sort().join(''));assert.match(got,/^ir/);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('두 가지 창 크기에서 모든 탭: 오류 없음 · 창 밖으로 나간 단추 없음 · 찾기와 설정이 열림', {timeout:120000}, async()=>{
  const {app,win,problems}=await launch(newHome()),shots=process.env.E2E_SHOTS;
  if(shots)fs.mkdirSync(shots,{recursive:true});
  const shot=async n=>{if(shots)await win.screenshot({path:path.join(shots,n+'.png')})};      // CI 에서 사람이 볼 수 있게 (윈도우 · 맥 글꼴로 그려진 모습)
  try{
    for(const [w,h] of [[1400,900],[1100,700]]){
      await app.evaluate(({BrowserWindow},[width,height])=>BrowserWindow.getAllWindows().find(x=>x.isVisible()).setBounds({x:0,y:0,width,height}),[w,h]);
      if(w===1100)await app.evaluate(({BrowserWindow})=>{const b=BrowserWindow.getAllWindows().find(x=>x.isVisible());b.setMinimumSize(1000,600);b.setContentSize(1084,660)});      // 윈도우는 창 테두리만큼 안쪽이 좁음 (1100 → 1084)
      await win.waitForTimeout(500);
      for(const [k,n] of [['all','전체'],['story','구상'],['tl','타임라인'],['graph','관계망'],['wiki','위키']]){
        await win.getByRole('button',{name:n,exact:true}).first().click();await win.waitForTimeout(500);
        assert.equal(await win.evaluate(()=>UI.mode),k);
        const out=await win.evaluate(()=>[...document.querySelectorAll('#top button')].filter(b=>{const r=b.getBoundingClientRect();return r.width&&(r.left<-1||r.right>innerWidth+1)}).map(b=>b.getAttribute('aria-label')||b.textContent));
        assert.deepEqual(out,[],`${w}px ${n}: 창 밖으로 나간 단추`);
        await shot(`${w}-${k}`);
      }
    }
    await win.keyboard.press('ControlOrMeta+F');await win.locator('.spotin').waitFor({timeout:5000});await win.keyboard.press('Escape');
    await win.keyboard.press('ControlOrMeta+,');await win.locator('#modal.on').waitFor({timeout:5000});await shot('settings');await win.keyboard.press('Escape');
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('뒤로 · 앞으로: 인물 → 화 → 위키로 건너간 뒤 두 번이면 처음 자리 · 지운 자리는 건너뜀', async()=>{
  const {app,win,problems}=await launch(newHome());
  const at=()=>win.evaluate(()=>[UI.mode,UI.mode==='story'?UI.sel:UI.mode==='tl'?JSON.stringify(UI.tlScope):wkPath().join('/')].join(' '));
  const back=win.locator('.navback');
  try{
    const [a,b]=await win.evaluate(()=>{goMode('story');const c=S.characters.filter(c=>c.kind!=='setting');setSel(c[0].id);return [c[0].id,c[1].id]});
    await win.evaluate(()=>{NAV.back=[];NAV.fwd=[];renderAll()});
    assert.equal(await back.isVisible(),false,'돌아갈 곳이 없으면 단추가 안 보여야 함');
    const start=await at();
    await win.evaluate(()=>{UI.mode='tl';UI.tlScope={e:0};renderAll()});const ep=await at();
    const row=await win.evaluate(()=>{const r=wikiRows()[0];goWikiRow(r.id);return r.id});const wiki=await at();assert.ok(wiki.includes(row));
    await win.keyboard.press('ControlOrMeta+[');assert.equal(await at(),ep);
    await back.click();assert.equal(await at(),start);assert.equal(await back.isVisible(),false);
    await win.keyboard.press('ControlOrMeta+]');await win.keyboard.press('ControlOrMeta+]');assert.equal(await at(),wiki);
    // 지운 인물의 보드는 건너뜀
    await win.evaluate(([a,b])=>{NAV.back=[];goMode('story');setSel(a);setSel(b);goMode('graph');act(()=>trashEntity(charById(b)))},[a,b]);
    await win.keyboard.press('ControlOrMeta+[');assert.equal(await at(),'story '+a);
    // 설정 창이 떠 있으면 뒤 화면이 바뀌지 않음
    await win.evaluate(()=>{goMode('tl');showSettings()});await win.keyboard.press('ControlOrMeta+[');assert.equal(await win.evaluate(()=>UI.mode),'tl');await win.keyboard.press('Escape');
    // 타임라인에서 보던 스크롤 자리까지
    await win.evaluate(()=>{closeModal();act(()=>{while(S.episodes.length<30)S.episodes.push(newEp())});UIP.tlMode='kanban';UI.tlScope=null;renderAll()});await win.waitForTimeout(300);
    const x=await win.evaluate(()=>{const e=document.querySelector('.tlcols');e.style.scrollBehavior='auto';e.scrollLeft=1500;return e.scrollLeft});assert.ok(x>500);await win.waitForTimeout(200);
    await win.evaluate(()=>goMode('graph'));await win.keyboard.press('ControlOrMeta+[');await win.waitForTimeout(300);
    assert.ok(Math.abs(await win.evaluate(()=>document.querySelector('.tlcols').scrollLeft)-x)<30,'보던 스크롤 자리');
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('좁은 창에서 인물을 누르면 목록이 비켜 주고 · 단추로 다시 폄 · 화 번호 띠에서 바로 옮겨 다님', async()=>{
  const {app,win,problems}=await launch(newHome()),shots=process.env.E2E_SHOTS;
  try{
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(x=>x.isVisible()).setContentSize(1200,760));await win.waitForTimeout(400);
    const [a,b]=await win.evaluate(()=>{goMode('story');UIP.chCl=false;UIP.cl.left=false;UIP.noAutoL=false;UI.sel='none';UIP.cl.sheet=true;setPoolClosed(false);renderAll();const c=S.characters.filter(c=>c.kind!=='setting');return [c[0],c[1]].map(x=>({id:x.id,name:x.name}))});
    // 미분류 · 무덤: 시트를 편 채로 두었어도 빈 시트가 자리를 차지하지 않음 · 기억은 그대로
    for(const sel of ['none','grave']){
      const r=await win.evaluate(k=>{UI.sel=k;UIP.cl.sheet=false;renderAll();return {w:document.getElementById('sheet').getBoundingClientRect().width,keep:UIP.cl.sheet,ic:document.querySelectorAll('.tb-sheet').length}},sel);
      assert.ok(r.w<=1,sel+' 시트 폭 '+r.w);assert.equal(r.keep,false);assert.equal(r.ic,0)}
    // 작품 노트 · 오른쪽 목록: 아이콘을 눌러 접으면 마우스가 그 위에 있어도 접힌 채로 · 뗐다 다시 올리면 살짝 보기
    await win.evaluate(()=>setSel('work'));await win.waitForTimeout(400);
    for(const k of ['sheet','pool']){const wd=()=>win.evaluate(k=>document.getElementById(k).getBoundingClientRect().width,k),tap=async()=>win.locator((k==='pool'&&await wd()>200?'#pool':'#mid')+' .tb-'+k).click();      // 펴져 있으면 그 칸 머리에, 접혀 있으면 가운데 판에
     
      assert.ok(await wd()>200,k+' 펴짐');await tap();await win.waitForTimeout(1100);assert.ok(await wd()<=1,k+' 접힘 '+await wd());
      if(k==='sheet'){      // 신호를 직접 보냄: 창이 떠 있는 컴퓨터에서 진짜 마우스가 끼어들지 않게
        await win.evaluate(()=>{const b=document.querySelector('#mid .tb-sheet'),f=(e,t)=>e.dispatchEvent(new PointerEvent(t,{bubbles:t==='pointerover',pointerType:'mouse'}));f(document.getElementById('mid'),'pointerover');f(b,'pointerover');f(b,'mouseenter')});
        await win.waitForFunction(()=>UI.peek==='sheet',null,{timeout:3000})}
      await tap();await win.waitForTimeout(500);assert.ok(await wd()>200,k+' 다시 펴짐')}
    await win.evaluate(()=>{UI.sel='none';UIP.cl.sheet=true;UIP.cl.left=false;UIP.autoL=false;setPoolClosed(false);renderAll()});
    await win.locator(`#left [data-eid="${a.id}"]`).click();await win.waitForTimeout(500);
    const w=()=>win.evaluate(()=>[document.getElementById('left').getBoundingClientRect().width,document.getElementById('mid').getBoundingClientRect().width]);
    const [lw,mw]=await w();assert.ok(lw<=1,'목록 폭 '+lw);assert.ok(mw>=460,'보드 폭 '+mw);
    await win.locator('[title="인물 · 설정 목록 펴기"]:visible').first().click();await win.waitForTimeout(600);assert.equal(Math.round((await w())[0]),300);
    await win.locator(`#left [data-eid="${b.id}"]`).click();assert.equal(await win.evaluate(()=>UI.sel),b.id);
    await win.evaluate(()=>{goMode('tl');UIP.cl.left=true;renderAll()});await win.waitForTimeout(500);
    await win.locator('.lsr',{hasText:/^0*2$/}).click();assert.deepEqual(await win.evaluate(()=>UI.tlScope),{e:1});
    if(shots)await win.screenshot({path:path.join(shots,'strip-tl.png')});
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('위키: 고치기 전 글이 남고 그 문서만 되돌림 · 안 본 문서는 파란 점 · 빈 문서는 흐리게 · 메뉴는 글자 키로', async()=>{
  const home=newHome(),shots=process.env.E2E_SHOTS;
  let {app,win,problems}=await launch(home);
  try{
    const id=await win.evaluate(()=>{const r=newWikiRow(null,'항구 도시','<p>바다 쪽으로 난 창이 없는 도시.</p>');act(()=>{S.wiki.push(r);S.wiki.push(newWikiRow(null,'아직 안 쓴 문서',''))});goWikiRow(r.id);return r.id});
    const body=win.locator('.wkbody');await body.click();await win.keyboard.press('ControlOrMeta+A');await win.keyboard.type('새로 고쳐 쓴 글');await win.waitForTimeout(600);
    assert.deepEqual(await win.evaluate(id=>rowById(id).hist.map(x=>wkText(x.b).trim()),id),['바다 쪽으로 난 창이 없는 도시.']);
    // 우클릭 메뉴: H 를 누르면 지난 글 창
    await win.locator(`.wkrow[data-row="${id}"]`).click({button:'right'});await win.locator('.pop').waitFor();await win.keyboard.press('h');
    await win.locator('.whv').getByText('바다 쪽으로 난 창이 없는 도시.').waitFor({timeout:5000});if(shots)await win.screenshot({path:path.join(shots,'wiki-hist.png')});
    await win.getByRole('button',{name:'이 글로 되돌리기'}).click();
    assert.equal(await win.evaluate(id=>wkText(rowById(id).body).trim(),id),'바다 쪽으로 난 창이 없는 도시.');
    assert.ok(await win.evaluate(id=>rowById(id).hist.some(x=>wkText(x.b).trim()==='새로 고쳐 쓴 글'),id),'되돌리기 직전 글도 남아야 함');
    assert.equal(await win.locator('.wkrow.blank',{hasText:'아직 안 쓴 문서'}).count(),1);
    // 다른 기기 · Claude 가 바꾼 것처럼: 첫 화면에 안 본 문서로, 열면 점이 사라짐
    await win.evaluate(id=>{wkSetPath([]);act(()=>{const r=rowById(id);r.body='<p>다른 기기에서 고친 글</p>';r.updated=Date.now()+5})},id);
    await win.locator('.wkrc',{hasText:'항구 도시'}).locator('.wknew').waitFor({timeout:5000});if(shots)await win.screenshot({path:path.join(shots,'wiki-recent.png')});
    await win.locator('.wkrc',{hasText:'항구 도시'}).click();await win.evaluate(()=>wkSetPath([]));assert.equal(await win.locator('.wknew').count(),0);
    await waitSaved(win);assert.deepEqual(problems,[]);
  }finally{await close(app)}
  ({app,win}=await launch(home));
  try{assert.equal(await win.evaluate(()=>S.wiki.find(r=>r.title==='항구 도시').hist.length),2,'다시 켜도 지난 글이 남아야 함')}finally{await close(app)}
});

test('찾기 창: 검색어가 없으면 최근 고친 것 · 고른 줄의 내용이 옆에 · 도움말 찾기 · 새로워진 점은 한 번만', async()=>{
  const home=newHome(),shots=process.env.E2E_SHOTS;
  let {app,win,problems}=await launch(home);
  try{
    assert.equal(await win.locator('#newsc').count(),0,'처음 쓰는 사람에게는 안 띄움');
    await win.evaluate(()=>act(()=>{const c=newCard('scene','등대지기가 마지막으로 불을 끈다.\n그 뒤로 아무도 오지 않았다.');c.updated=Date.now()+1000;S.cards.unshift(c)}));
    await win.keyboard.press('ControlOrMeta+F');await win.locator('.srh').waitFor();
    assert.match(await win.locator('.sr.on').textContent(),/등대지기/);assert.match(await win.locator('.spvt').textContent(),/아무도 오지 않았다/);
    await win.keyboard.press('ArrowDown');assert.doesNotMatch(await win.locator('.spvt').textContent(),/등대지기/);
    if(shots)await win.screenshot({path:path.join(shots,'search.png')});
    await win.keyboard.type('오지 않았다');await win.locator('.spvt mark').first().waitFor();assert.equal(await win.locator('.srh').count(),0);
    await win.keyboard.press('Enter');assert.equal(await win.locator('.spot').count(),0);await win.keyboard.press('Escape');
    await win.evaluate(()=>{UIP.newsSeen=0;S.demo=false;UI.helpTab='start';showShortcuts()});
    await win.locator('.hfind').fill('무덤');assert.ok(await win.locator('.hbody .krow2').count()>=2);
    await win.locator('.hfind').fill('없는말없는말');await win.getByText('찾는 말이 도움말에 없어요').waitFor();await win.keyboard.press('Escape');
    await win.evaluate(()=>{closeModal();act(()=>{});saveUIPNow(true)});await waitSaved(win);assert.deepEqual(problems,[]);
  }finally{await close(app)}
  ({app,win,problems}=await launch(home));
  try{
    await win.locator('#newsc').waitFor({timeout:5000});if(shots)await win.screenshot({path:path.join(shots,'news.png')});
    await win.locator('#newsc').getByRole('button',{name:/더 보기/}).click();await win.locator('.hbody').getByText('위키 지난 글').waitFor();
    assert.equal(await win.locator('#newsc').count(),0);await win.evaluate(()=>{closeModal();saveUIPNow(true);saveNow()});await waitSaved(win);assert.deepEqual(problems,[]);
  }finally{await close(app)}
  ({app,win}=await launch(home));
  try{await win.waitForTimeout(500);assert.equal(await win.locator('#newsc').count(),0,'한 번 봤으면 다시 안 띄움')}finally{await close(app)}
});

test('단축키 바꾸기 · 바로가기판: 바꾼 키만 되고 화면 표시도 따라감 · 겹치는 키는 거절', async()=>{
  const {app,win,problems}=await launch(newHome()),shots=process.env.E2E_SHOTS,M=process.platform==='darwin'?'Meta':'Control';
  try{
    await win.evaluate(()=>showKeys());const row=n=>win.locator('.keyrow',{hasText:n});
    await row('전체 검색').locator('.keyb').click();await win.keyboard.press(M+'+o');await win.getByText('‘작품 바꾸기’에 쓰는 키예요').waitFor();
    await win.keyboard.press(M+'+Shift+e');assert.match(await row('전체 검색').locator('.keyb').textContent(),/E$/);if(shots)await win.screenshot({path:path.join(shots,'keys.png')});
    await win.keyboard.press('Escape');assert.equal(await win.locator('#modal.on').count(),0);
    await win.keyboard.press(M+'+f');await win.waitForTimeout(200);assert.equal(await win.locator('.spot').count(),0,'예전 키는 안 됨');
    await win.keyboard.press(M+'+Shift+e');await win.locator('.spot').waitFor();await win.keyboard.press('Escape');
    assert.match(await win.locator('#top button[aria-label="전체 검색"]').getAttribute('data-tk'),/⌘⇧E|Ctrl\+Shift\+E/);
    await win.mouse.move(500,400);await win.keyboard.press('Alt+q');await win.locator('.dialb').first().waitFor();assert.equal(await win.locator('.dialb').count(),6);if(shots){await win.waitForTimeout(200);await win.screenshot({path:path.join(shots,'dial.png')})}
    await win.keyboard.press('2');await win.locator('.spot').waitFor();await win.keyboard.press('Escape');
    await win.evaluate(()=>{UIP.dial=['tl','wiki'];saveUIP()});await win.mouse.move(3,3);await win.keyboard.press('Alt+q');
    for(const b of await win.locator('.dialb').all()){const r=await b.boundingBox();assert.ok(r.x>=0&&r.y>=0,'창 구석에서도 안 잘림')}
    await win.locator('.dialb',{hasText:'위키'}).click();assert.equal(await win.evaluate(()=>UI.mode),'wiki');
    await win.evaluate(()=>{UIP.keys=undefined;saveUIP()});await win.keyboard.press(M+'+f');await win.locator('.spot').waitFor();
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('퇴고할 일 · 집필 기록: 카드에 적고 모아 보고 그 자리로 · 쓴 글자만 세고 지우면 줄어듦', async()=>{
  const home=newHome(),shots=process.env.E2E_SHOTS;let {app,win,problems}=await launch(home);
  try{
    const id=await win.evaluate(()=>{goMode('story');const c=S.cards.find(c=>!c.discarded&&episodeOf(c.id));goMode('tl');return c.id});
    await win.locator(`#mid .kcard[data-id="${id}"]`).first().click({button:'right'});await win.locator('.pop [aria-label^="퇴고할 일"]').waitFor();await win.keyboard.press('t');
    await win.locator('.dlg input').fill('대사 고치기');await win.keyboard.press('Enter');
    await win.evaluate(()=>{goMode('wiki');showTodos()});await win.locator('.todoin').fill('제목 정하기');await win.keyboard.press('Enter');
    assert.equal(await win.locator('.todor').count(),2);if(shots)await win.screenshot({path:path.join(shots,'todo.png')});
    await win.locator('.todor',{hasText:'제목 정하기'}).locator('input').click();assert.equal(await win.locator('.todor').count(),1);
    await win.locator('.todow').click();assert.equal(await win.evaluate(()=>UI.mode),'story');
    assert.doesNotMatch(await win.evaluate(()=>manuscriptText(0,S.episodes.length,true).txt),/대사 고치기/);
    // 집필 기록
    await win.evaluate(()=>{goMode('story');setSel('none');newNoteShortcut()});const ta=win.locator('.kcard.editing .ktext').first();await ta.waitFor();
    await win.keyboard.type('가나다 라마바사');assert.equal(await win.evaluate(()=>wlDays(1,true)[0].n),7);
    await win.keyboard.press('Backspace');await win.keyboard.press('Backspace');assert.equal(await win.evaluate(()=>wlDays(1,false)[0].n),5);
    await win.evaluate(()=>{const id='u-'+fbDev(),o=fbGet(id),w=LIB.current;const t=new Date();for(let i=1;i<28;i++){t.setDate(t.getDate()-1);if(i%6)o.wr[`${t.getFullYear()}-${p2(t.getMonth()+1)}-${p2(t.getDate())}`]={[w]:300+(i*977)%2900}}fbPut(id,o);document.activeElement.blur();showWriteLog()});
    assert.equal(await win.locator('.wlc').count(),30);await win.locator('.wlc').nth(20).hover();assert.match(await win.locator('.wltip').textContent(),/\d+월 \d+일 · [\d,]+자/);if(shots)await win.screenshot({path:path.join(shots,'log.png')});
    await win.keyboard.press('Escape');await waitSaved(win);assert.deepEqual(problems,[]);
  }finally{await close(app)}
  ({app,win}=await launch(home));
  try{assert.equal(await win.evaluate(()=>S.todos.length),2);assert.equal(await win.evaluate(()=>wlDays(1,true)[0].n),5)}finally{await close(app)}
});

test('위키 표 · 사진 · 가지 그림: 넣고 다시 켜도 그대로 · 바깥 그림은 안 들어옴 · 옛 앱은 읽기만', async()=>{
  const home=newHome(),shots=process.env.E2E_SHOTS;let {app,win,problems}=await launch(home);
  const PNG='iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC';
  try{
    assert.equal(await win.evaluate(()=>S.version),2);
    const id=await win.evaluate(()=>{const r=newWikiRow(null,'세력 표','<p>앞 글</p>');act(()=>{S.wiki.push(r);S.wiki.push(newWikiRow(r.id,'아래 문서',''))});goWikiRow(r.id);return r.id});
    const body=win.locator('.wkbody');await body.click();await win.keyboard.press('ControlOrMeta+End');
    await win.locator('.wktb[aria-label="표 · 사진 넣기"]').click();await win.keyboard.press('t');await win.locator('.wkbody table').waitFor();
    for(const t of ['이름','뜻','비고','북부','얼음'])  {await win.keyboard.type(t);await win.keyboard.press('Tab')}
    for(let i=0;i<4;i++)await win.keyboard.press('Tab');      // 마지막 칸을 지나면 새 줄
    assert.equal(await win.locator('.wkbody tr').count(),4);
    await win.locator('.wkbody td').first().click({button:'right'});await win.locator('.pop .pi',{hasText:'이 칸(세로) 지우기'}).waitFor();await win.keyboard.press('Escape');
    // 사진: 붙여넣기
    await win.locator('.wkbody>p').last().click();
    await win.evaluate(b64=>{const u=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),d=new DataTransfer();d.items.add(new File([u],'a.png',{type:'image/png'}));document.querySelector('.wkbody').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))},PNG);
    await win.locator('.wkbody img[src^="data:image/jpeg"]').waitFor();await win.waitForTimeout(500);
    const saved=await win.evaluate(id=>rowById(id).body,id);
    assert.match(saved,/<table>.*이름.*<\/table>/);assert.match(saved,/<img data-img="wk\w+">/);assert.doesNotMatch(saved,/src=|base64/);
    assert.equal(await win.evaluate(()=>wkClean('<img src="https://x.test/a.png"><img data-img="../x">가')),'<p>가</p>');
    assert.ok(await win.evaluate(id=>wkClean(rowById(id).body)===rowById(id).body,id),'다시 걸러도 같아야 함');
    assert.match(await win.evaluate(id=>wkMd(rowById(id).body),id),/\| 이름 \| 뜻 \| 비고 \|\n\| --- \| --- \| --- \|/);
    assert.equal(await win.evaluate(()=>S.version),3);if(shots)await win.screenshot({path:path.join(shots,'wiki-table.png')});
    // 가지 그림
    await win.evaluate(()=>{wkSetPath([]);UI.wkRead=wkKey([]);UI.wkAs='map';renderMid()});await win.locator('.wkmn',{hasText:'아래 문서'}).waitFor();if(shots)await win.screenshot({path:path.join(shots,'wiki-map.png')});
    const n=await win.locator('.wkmn').count();await win.locator('.wkmn',{hasText:'세력 표'}).locator('.wkmf').click();assert.equal(await win.locator('.wkmn').count(),n-1);
    await win.locator('.wkmt',{hasText:'세력 표'}).click();await win.locator('.wkbody table').waitFor();
    await waitSaved(win);assert.deepEqual(problems,[]);
  }finally{await close(app)}
  ({app,win}=await launch(home));
  try{await win.evaluate(()=>goWikiRow(S.wiki.find(r=>r.title==='세력 표').id));await win.locator('.wkbody table').waitFor();await win.locator('.wkbody img[src^="data:image/jpeg"]').waitFor()}finally{await close(app)}
});

test('키보드로 다니기: 찾아가면 고른 카드 · 화살표로 옆 카드 · Enter 로 쓰기 · Esc 는 한 겹씩 · 화면 이름으로도 감', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    const go=async q=>{await win.keyboard.press('ControlOrMeta+f');await win.locator('.spot input').first().fill(q);await win.locator('.spot').getByText(q).first().waitFor();await win.keyboard.press('Enter');await win.waitForFunction(()=>!document.querySelector('.spot'))};
    const word=await win.evaluate(()=>{act(()=>{const c=S.cards.find(c=>eff(c).length&&!c.discarded&&!c.filed);c.text='은하수옆우체통 '+c.text});renderAll();return '은하수옆우체통'});
    await go(word);
    await win.waitForFunction(w=>SELCARD&&cardById(SELCARD).text.includes(w),word);
    const id=await win.evaluate(()=>SELCARD);
    await win.keyboard.press('Space');await win.waitForFunction(()=>!!POP);
    await win.keyboard.press('Escape');assert.deepEqual(await win.evaluate(()=>[!!POP,SELCARD]),[false,id]);      // 메뉴만 닫힘
    await win.keyboard.press('Enter');await win.waitForFunction(()=>document.activeElement.tagName==='TEXTAREA'&&!document.activeElement.readOnly);
    await win.keyboard.press('ControlOrMeta+Enter');await win.waitForFunction(()=>document.activeElement.tagName!=='TEXTAREA'||document.activeElement.readOnly);
    await go('타임라인');await win.waitForFunction(()=>UI.mode==='tl');
    await win.keyboard.press('Escape');await win.evaluate(()=>{clearPinFocus();SELCARD=null});
    await win.keyboard.press('ArrowRight');const a=await win.evaluate(()=>SELCARD);assert.ok(a,'고른 카드가 없으면 맨 앞 카드부터');
    await win.keyboard.press('ArrowRight');assert.notEqual(await win.evaluate(()=>SELCARD),a);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('작품 노트: 예전 아이디어가 글 · 차례 그대로 가지런히 놓이고 · 끌면 차례만 바뀌고 · 새 아이디어도 다시 켠 뒤 남음 · 카드 목록에는 안 섞임', async()=>{
  const home=newHome();let {app,win}=await launch(home);
  try{
    await win.evaluate(()=>{act(()=>{S.work.ideas=[{id:'i1',text:'첫 생각',at:1},{id:'i2',text:'둘째 생각',at:2}]});flushWork()});await waitSaved(win);await close(app);
    ({app,win}=await launch(home));
    await win.evaluate(()=>{UI.mode='story';setSel('work')});
    await win.locator('.wboard .kcard.board').nth(1).waitFor();assert.equal(await win.locator('.bview').count(),0);
    assert.deepEqual(await win.evaluate(()=>S.work.ideas.map(i=>i.text)),['첫 생각','둘째 생각']);
    await win.keyboard.press('ControlOrMeta+n');await win.waitForFunction(()=>document.activeElement.tagName==='TEXTAREA');await win.keyboard.type('셋째 생각');await win.keyboard.press('ControlOrMeta+Enter');
    await win.evaluate(()=>flushWork());await waitSaved(win);await close(app);
    ({app,win}=await launch(home));
    assert.deepEqual(await win.evaluate(()=>[S.work.ideas.map(i=>i.text),S.cards.some(c=>/생각$/.test(c.text)&&c.idea)]),[['셋째 생각','첫 생각','둘째 생각'],false]);
    await win.evaluate(()=>{UI.mode='story';setSel('work')});await win.locator('.wboard .kcard.board').nth(2).waitFor();
    const bxs=()=>win.evaluate(()=>[...document.querySelectorAll('.wboard .kcard.board')].map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}}));
    let L=[],was='',same=0;for(let i=0;i<60&&same<3;i++){await win.waitForTimeout(100);L=await bxs();const k=JSON.stringify(L);same=k===was?same+1:0;was=k}      // 옆 칸이 펴지는 움직임이 멈춘 뒤에 한꺼번에 잼 (느린 컴퓨터에서도)
    const [A,B,C]=L;
    const tidy=(p,q)=>(Math.abs(p.y-q.y)<1&&p.x+p.width<=q.x)||(Math.abs(p.x-q.x)<1&&p.y+p.height<=q.y);assert.ok(tidy(A,B),'겹치지 않고 가지런히: '+JSON.stringify([A,B]));      // 넓으면 옆으로 · 좁은 창이면 한 줄로 아래로
    await win.mouse.move(C.x+C.width/2,C.y+C.height/2);await win.mouse.down();await win.mouse.move(A.x+60,A.y+30,{steps:6});await win.mouse.move(A.x+40,A.y+6);await win.mouse.up();      // 셋째 칸을 맨 앞으로
    assert.deepEqual(await win.evaluate(()=>S.work.ideas.map(i=>i.text)),['둘째 생각','셋째 생각','첫 생각']);
  }finally{await close(app)}
});

test('작게 보던 보드에서 다른 보드로 옮기자마자 새 카드: 카드 안에서 바로 써짐', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await win.evaluate(()=>{goMode('story');setSel(S.characters.find(c=>c.kind!=='setting').id);const v=getView(UI.sel);v.k=.3;v.fit=false;renderAll()});
    await win.waitForFunction(()=>UI.bdef===true);
    await win.evaluate(()=>{const v=getView('none');v.k=1;v.fit=false;setSel('none');newNoteShortcut()});
    await win.locator('.kcard.editing .ktext').first().waitFor({timeout:5000});
    await win.keyboard.type('옮기자마자 쓴 글');assert.ok(await win.evaluate(()=>S.cards.some(c=>c.text==='옮기자마자 쓴 글')));
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('찾기: ← → · Tab 으로 분류를 오가고 글 가운데서는 커서만 · 작품 암호 칸은 비밀번호 칸이 아니고 한글 상태로도 열림', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await win.evaluate(()=>{UI.sgrp='';openSearch()});await win.keyboard.type('비');
    const g=()=>win.evaluate(()=>[document.querySelector('.sfc.on').textContent,document.querySelector('.spotin').value]),names=await win.evaluate(()=>SGRP.map(x=>x[1]));
    await win.keyboard.press('ArrowRight');assert.deepEqual(await g(),[names[1],'비']);
    await win.keyboard.press('ArrowRight');await win.keyboard.press('ArrowLeft');assert.deepEqual(await g(),[names[1],'비'],'오가기 시작하면 ← 도 분류');
    await win.keyboard.press('Shift+Tab');assert.deepEqual(await g(),[names[0],'비']);
    await win.keyboard.type('밀');await win.keyboard.press('ArrowLeft');assert.deepEqual(await g(),[names[0],'비밀'],'글 끝에서 ← 는 커서만');
    await win.keyboard.press('Escape');
    await win.evaluate(async()=>{await pwSet('qlalf');lockNow()});const inp=win.locator('#lock .lkin');await inp.waitFor();
    assert.deepEqual(await inp.evaluate(e=>[e.type,e.autocomplete,getComputedStyle(e).webkitTextSecurity]),['text','off','disc']);
    await inp.fill('틀림');await inp.press('Enter');await win.waitForFunction(()=>document.querySelector('.lkmsg').textContent);
    await inp.fill('비밀');await inp.press('Enter');await win.locator('#lock').waitFor({state:'detached'});
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('쓰는 손맛: 쓰는 중 이름이 인물로 붙음 · 끌면 기울었다 똑바로 · 이름에 올리면 그 인물 카드만 · 끄면 조용함', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    const id=await win.evaluate(()=>[...document.querySelectorAll('.kcard.board')].map(e=>cardById(e.dataset.id)).find(c=>eff(c).length===1).id),card=win.locator(`.kcard.board[data-id="${id}"]`);
    await card.dblclick({position:{x:60,y:20}});await win.waitForFunction(()=>document.activeElement.matches('.ktext:not([readonly])'));
    await win.keyboard.press('End');await win.keyboard.type(' 하린이 웃었다.');
    await win.waitForFunction(i=>eff(cardById(i)).length===2,id);assert.ok(await card.evaluate(e=>e.contains(document.activeElement)),'이름이 붙어도 쓰던 칸 그대로');
    await win.keyboard.press('Escape');await win.waitForTimeout(500);
    const b=await card.boundingBox();await win.mouse.move(b.x+40,b.y+30);await win.mouse.down();
    for(let i=1;i<=14;i++){await win.mouse.move(b.x+40+i*16,b.y+30+i*3);await win.waitForTimeout(12)}
    assert.ok(Math.abs(await card.evaluate(e=>parseFloat(e.style.rotate)))>0);await win.mouse.up();assert.equal(await card.evaluate(e=>e.style.rotate),'');
    const sha=win.locator('#left [data-eid]').nth(1);await sha.hover();await win.waitForFunction(()=>document.body.classList.contains('pfocus')&&document.querySelector('.kcard.pfon'));
    await win.mouse.move(700,780);await win.waitForFunction(()=>!document.body.classList.contains('pfocus'));
    await win.evaluate(()=>{UIP.feel=false});await sha.hover();await win.waitForTimeout(500);assert.equal(await win.evaluate(()=>document.body.classList.contains('pfocus')),false);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('타임라인: 스크롤은 한 방향으로만 · 인물이 많은 카드는 두 명과 +N', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(1300,800));
    await win.evaluate(()=>act(()=>{const T=S.characters[0];for(let i=0;i<3;i++)S.characters.push({...structuredClone(T),id:'p'+i,name:'시험인물'+i,aliases:[]});
      S.episodes.slice(0,2).forEach((ep,e)=>{for(let i=0;i<14;i++){const c={...structuredClone(S.cards[0]),id:`t${e}_${i}`,text:'스크롤 시험 '+i,chars:S.characters.map(x=>x.id),autoChars:[],offChars:[]};S.cards.push(c);ep.cardIds.push(c.id)}})}));
    await win.getByRole('button',{name:'타임라인',exact:true}).first().click();await win.locator('.tlcols .kcard[data-id="t1_0"]').waitFor();
    assert.deepEqual(await win.evaluate(()=>{const f=document.querySelector('.tlcols .kcard[data-id="t1_0"] .frcast');return [f.querySelectorAll('i').length,f.querySelector('.kmore').textContent]}),[2,'+3']);
    const st=()=>win.evaluate(()=>[document.querySelector('.tlcols').scrollLeft,document.querySelectorAll('.tlcol .tlbody')[1].scrollTop].map(Math.round));
    const start=async()=>{await win.evaluate(()=>{document.querySelector('.tlcols').scrollLeft=100;document.querySelectorAll('.tlcol .tlbody')[1].scrollTop=60});await win.waitForTimeout(250);return st()};
    await start();const b=await win.locator('.tlcol .tlbody').nth(1).boundingBox();await win.mouse.move(b.x+b.width/2,b.y+120);
    const push=async(n,f)=>{for(let i=0;i<n;i++)await win.mouse.wheel(...f(i));await win.waitForTimeout(400);return st()};
    let a=await start(),z=await push(8,i=>[i%2?9:-3,14]);assert.equal(z[0],a[0],'세로로 밀면 좌우는 그대로');assert.ok(z[1]>a[1]);
    a=await start();z=await push(8,i=>[14,i%2?10:-4]);assert.equal(z[1],a[1],'가로로 밀면 위아래는 그대로');assert.ok(z[0]>a[0]);
    a=await start();z=await push(60,()=>[1,60]);assert.equal(z[0],a[0],'끝까지 내려도 옆 화로 넘어가지 않음');
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('구상: 도구줄의 전체 화면 아이콘 → 보드만 크게 · 끝내기 단추와 Esc 로 돌아옴', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    const full=()=>win.evaluate(()=>document.body.classList.contains('full')),on=win.locator('#tools [aria-label="전체 화면"]'),off=win.locator('[aria-label="전체 화면 끝내기"]');
    await on.click();await off.waitFor();assert.equal(await full(),true);assert.equal(await on.count(),0,'켜져 있으면 끝내기 단추만');
    await off.click();await on.waitFor();assert.equal(await full(),false);
    await on.click();await off.waitFor();await win.keyboard.press('Escape');await on.waitFor();assert.equal(await full(),false);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('⋯ 메뉴: 모두 아이콘 + 이름 목록 · 우클릭은 아이콘 줄 그대로', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    const look=()=>win.evaluate(()=>{const L=[...document.querySelectorAll('.pop button')];return {n:L.length,named:L.filter(b=>b.matches('.pi')&&b.querySelector('.ck svg')&&b.querySelector('.pl').offsetWidth>0).length,row:document.querySelectorAll('.pop .prow').length}});
    await win.locator('#top .tb-menu').click();let r=await look();assert.ok(r.n>=9);assert.equal(r.named,r.n);assert.equal(r.row,0);
    await win.locator('.pop').getByText('설정',{exact:true}).click();await win.locator('#modal.on').waitFor();await win.keyboard.press('Escape');
    await win.locator('.kcard.board').first().click({button:'right',position:{x:40,y:20}});assert.ok((await look()).row>0);await win.keyboard.press('Escape');
    await win.getByRole('button',{name:'타임라인',exact:true}).first().click();await win.locator('.tlcol .tlhead').first().hover();await win.locator('.epmenu').first().click();
    r=await look();assert.ok(r.n>=4);assert.equal(r.named,r.n);assert.equal(r.row,0);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('끌기가 중간에 끊기면(pointercancel) 카드가 따라오지 않고 글쓰기로도 안 들어감', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await win.getByRole('button',{name:'구상',exact:true}).first().click();await win.locator('.kcard.board').first().waitFor();
    const r=await win.evaluate(async()=>{
      const wait=ms=>new Promise(r=>setTimeout(r,ms)),c=document.querySelector('.bview .kcard.board'),q=c.getBoundingClientRect(),x=q.x+40,y=q.y+30,P=(t,el,X,Y)=>el.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,pointerId:1,button:0,clientX:X,clientY:Y}));
      P('pointerdown',c,x,y);P('pointermove',c,x+60,y);P('pointermove',c,x+80,y);const at=c.style.left;
      P('pointercancel',c,x+80,y);P('pointermove',document.body,x+300,y);const after=c.style.left;
      P('pointerup',document.body,x+300,y);P('pointerdown',c,x,y);P('pointercancel',c,x,y);P('pointerup',document.body,x,y);await wait(80);
      return{at,after,editing:c.classList.contains('editing')}});
    assert.equal(r.after,r.at,'끊긴 뒤에는 카드가 그 자리에 있어야 함');assert.equal(r.editing,false);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});
