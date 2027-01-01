// 도트 모드: 빈 종이에 바로 쓰고 · 화에 놓고 · 이어 씀
const test=require('node:test'),assert=require('node:assert'),path=require('path');
const {launch,newHome,waitSaved,close}=require('./helpers');
const shot=(win,n)=>process.env.SHOTS?win.screenshot({path:path.join(process.env.SHOTS,n+'.png')}):null;
const texts=win=>win.evaluate(()=>wrTas().map(t=>t.value));
const on=win=>win.evaluate(()=>dotEnter());

test('도트 모드: 맨 위 연필로 들어가고 · 끝내면 원래 화면 · 다시 켜도 모드와 색이 그대로', async()=>{
  const home=newHome();let {app,win,problems}=await launch(home);
  try{
    await win.locator('#top .tb-dot').click();
    assert.match(await win.evaluate(()=>document.activeElement.className),/wrta/);
    assert.equal(await win.locator('#top').isVisible(),false);await win.waitForTimeout(900);await shot(win,'blank');
    for(const c of ['beige','sage','snow','nord','night','ocean','dracula']){await win.evaluate(k=>{dotSet({c:k});renderAll()},c);await win.waitForTimeout(700);await shot(win,'c-'+c);
      const bad=await win.evaluate(()=>{      // 글자 대비 4.5
        const L=c=>{const v=c.match(/[\d.]+/g).map(Number).slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
        const hex=n=>{const d=document.createElement('i');d.style.color=getComputedStyle(document.documentElement).getPropertyValue(n);document.body.append(d);const c=getComputedStyle(d).color;d.remove();return c},r=(a,b)=>{const [x,y]=[L(hex(a)),L(hex(b))].sort((p,q)=>q-p);return (x+.05)/(y+.05)};
        return [['--d-ink','--d-well'],['--d-sub','--d-well'],['--d-sub','--d-b'],['--d-sub','--d-paper'],['--d-on','--d-or']].filter(([a,b])=>r(a,b)<4.5).map(x=>x.join()+r(...x))});
      assert.deepEqual(bad,[],c)}
    await win.evaluate(()=>{dotSet({c:'beige'});wrOpenEp(0)});assert.equal(await win.evaluate(()=>getComputedStyle(document.querySelector('.wrrow.on')).color),await win.evaluate(()=>getComputedStyle(document.querySelector('.wrta')).color),'고른 줄 글자가 보임');await win.waitForTimeout(900);await shot(win,'ep1');
    await win.evaluate(()=>{wrBlank();dotSet({c:'sage'});renderAll()});
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
  ({app,win}=await launch(home));
  try{
    assert.deepEqual(await win.evaluate(()=>[UI.mode,document.documentElement.dataset.dot]),['write','sage']);
    await win.getByRole('button',{name:'도트 모드 끝내기'}).click();
    assert.deepEqual(await win.evaluate(()=>[UI.mode,document.documentElement.dataset.dot===undefined]),['story',true]);
    assert.equal(await win.locator('#top').isVisible(),true);
  }finally{await close(app)}
});

test('도트 모드: 바로 쓴 글이 카드가 되고, 화에 놓고 이어 써도 첫 줄부터 모두 원고 · 다시 켜도 남음', async()=>{
  const home=newHome();let {app,win,problems}=await launch(home);
  try{
    await on(win);const n0=await win.evaluate(()=>S.cards.length);
    await win.locator('.wrta').blur();assert.equal(await win.evaluate(()=>S.cards.length),n0,'빈 종이는 카드를 만들지 않음');
    await win.locator('.wrta').click();
    await win.keyboard.type('서하린이 문을 열었다.');await win.keyboard.press('Enter');await win.keyboard.type('비가 왔다.');
    const c=await win.evaluate(()=>{const x=S.cards[0];return {t:x.text,k:x.kind,who:eff(x).map(i=>charById(i).name)}});
    assert.deepEqual(c,{t:'서하린이 문을 열었다.\n비가 왔다.',k:'scene',who:['서하린']});
    assert.equal(await win.evaluate(()=>S.cards.length),n0+1);
    assert.match(await win.locator('.wrfoot').innerText(),/서하린/);
    await shot(win,'typed');
    await win.getByRole('button',{name:'화에 놓기'}).click();await shot(win,'menu');
    await win.locator('.pop').getByText('맨 뒤에 새 화로').click();
    assert.deepEqual(await texts(win),['']);      // 첫 화면은 빈 칸으로 · 화 띠에서 열면 이어 씀
    await win.locator('.wrep.cur').click();
    assert.deepEqual(await texts(win),['서하린이 문을 열었다.\n비가 왔다.','']);
    await win.locator('.wrta').last().click();await win.keyboard.type('다음 장면이다');
    assert.deepEqual(await texts(win),['서하린이 문을 열었다.\n비가 왔다.','다음 장면이다','']);
    assert.equal(await win.evaluate(()=>epManuscript(S.episodes.at(-1))),'서하린이 문을 열었다.\n비가 왔다.\n\n다음 장면이다');
    await shot(win,'ep');
    // 비운 칸은 떠날 때 사라짐
    await win.locator('.wrta').nth(1).click();await win.keyboard.press('ControlOrMeta+A');await win.keyboard.press('Backspace');await win.locator('.wrta').first().click();
    await win.waitForFunction(()=>wrTas().length===2);
    assert.equal(await win.evaluate(()=>S.cards.length),n0+1);
    await waitSaved(win);assert.deepEqual(problems,[]);
  }finally{await close(app)}
  ({app,win}=await launch(home));
  try{assert.ok(await win.evaluate(()=>S.cards.some(c=>c.text==='서하린이 문을 열었다.\n비가 왔다.')))}finally{await close(app)}
});

test('도트 모드: 쓰는 중에 다시 그려지거나 작품을 다시 읽어도 커서 · 글이 그대로', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await on(win);await win.keyboard.type('가나다라');await win.evaluate(()=>{wrTas()[0].setSelectionRange(2,2);renderAll()});
    await win.keyboard.type('X');assert.deepEqual(await texts(win),['가나X다라']);
    await win.evaluate(()=>{saveNow();initWork();UI.mode='write';renderAll()});      // 동기화를 받았을 때처럼 S 가 통째로 바뀜
    await win.keyboard.type('Y');
    assert.deepEqual(await texts(win),['가나XY다라']);assert.ok(await win.evaluate(()=>S.cards.some(c=>c.text==='가나XY다라')));
    // 다른 기기가 지운 카드에 이어 쓰면 새 카드로 (쓴 글을 잃지 않음)
    await win.evaluate(()=>{S.cards=S.cards.filter(c=>c.text!=='가나XY다라');idxClear()});
    await win.keyboard.type('Z');assert.ok(await win.evaluate(()=>S.cards.some(c=>c.text==='가나XYZ다라')));
    // ⌘N 빈 종이 · 찾아서 열기 · 뒤로
    await win.keyboard.press('ControlOrMeta+N');assert.deepEqual(await texts(win),['']);
    const id=await win.evaluate(()=>{const c=S.cards.find(x=>x.text==='가나XYZ다라');goToCard(c.id,[2,3]);return c.id});
    assert.deepEqual(await win.evaluate(()=>[document.activeElement.dataset.id,getSelection().toString()]),[id,'XYZ']);
    await win.keyboard.press('Escape');await win.keyboard.press('ControlOrMeta+[');assert.deepEqual(await texts(win),['']);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('도트 모드: 310화 · 글 150개에서도 글자 하나가 늦지 않음', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await win.evaluate(()=>{const t='비가 오는 골목에서 서하린이 걸음을 멈췄다. '.repeat(90);S.cards=[];S.episodes=Array.from({length:310},(_,i)=>{const e=newEp();e.title='화 제목 '+(i+1);for(let k=0;k<2;k++){const c=newCard('scene',t);S.cards.push(c);e.cardIds.push(c.id)}return e});
      for(let i=0;i<150;i++)S.cards.push(newCard('scene','기다리는 글 '+i));idxClear();autoLinkAll()});
    await on(win);
    const r=await win.evaluate(()=>{const t0=performance.now();wrOpenEp(299);document.body.offsetHeight;const open=performance.now()-t0,ta=wrTas()[1],L=[];
      for(let i=0;i<40;i++){const a=performance.now();ta.setRangeText('가',ta.value.length,ta.value.length,'end');ta.dispatchEvent(new Event('input',{bubbles:true}));document.body.offsetHeight;L.push(performance.now()-a)}
      L.sort((a,b)=>a-b);return {open,mid:L[20],max:L[39]}});
    const hm=await win.evaluate(()=>{const t=performance.now();wrBlank();document.body.offsetHeight;return performance.now()-t});console.log('첫 화면 ms',hm);assert.ok(hm<400);await win.evaluate(()=>wrOpenEp(299));
    console.log('열기 · 글자(보통) · 글자(가장 늦음) ms',r);
    await win.evaluate(()=>{wrNow().tab='ep';wrNow().old=true;wrNow().go=true;renderAll()});await shot(win,'big');
    assert.ok(await win.evaluate(()=>{const a=document.querySelector('.wrrow.on').getBoundingClientRect(),b=document.querySelector('.wrrows').getBoundingClientRect();return a.top>=b.top&&a.bottom<=b.bottom}),'목록에서 지금 화가 보임');
    await win.evaluate(()=>{wrNow().old=false;dotSet({c:'beige'});wrOpenEp(299)});await shot(win,'cotori');
    await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.setMinimumSize(300,300);w.setSize(820,1100)});await win.waitForTimeout(500);
    await win.evaluate(()=>{dotSet({c:'ocean'});renderAll()});await shot(win,'tab');await win.evaluate(()=>wrBlank());await win.waitForTimeout(800);await shot(win,'tabhome');await win.evaluate(()=>wrOpenEp(299));
    assert.ok(await win.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.wrfoot button,.wrnav button')].every(b=>b.getBoundingClientRect().right<=innerWidth)),'좁은 창에서 단추가 밖으로 안 나감');
    assert.ok(r.mid<50,JSON.stringify(r));assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('도트 모드: 기다리는 글을 끌어 화에 놓기 · ⌘Enter 로 다음 글 · 오늘 쓴 글자가 늘어남', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await on(win);await win.keyboard.type('첫 글');await win.keyboard.press('ControlOrMeta+Enter');
    assert.deepEqual(await texts(win),['']);assert.match(await win.locator('.wrcard').first().innerText(),/첫 글/);
    assert.match(await win.locator('.wrdial').innerText(),/2자/);
    await win.keyboard.type('둘째');assert.match(await win.locator('.wrdial').innerText(),/4자/);
    await win.locator('.wrcard').first().dragTo(win.locator('.wrep').nth(2));
    assert.ok(await win.evaluate(()=>{const c=S.cards.find(x=>x.text==='첫 글');return episodeOf(c.id)?.i}),'끌어 놓은 화에 들어감');
    assert.deepEqual(await texts(win),['둘째'],'쓰던 글은 그대로');
    const ime=await win.context().newCDPSession(win);await win.locator('.wrta').focus();await win.keyboard.press('End');      // 한글 조합 중에 ⌘Enter: 마지막 글자도 남음
    await ime.send('Input.imeSetComposition',{text:'글',selectionStart:1,selectionEnd:1});
    await win.evaluate(()=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Process',code:'Enter',keyCode:229,isComposing:true,metaKey:IS_MAC,ctrlKey:!IS_MAC,bubbles:true,cancelable:true})));
    await win.waitForFunction(()=>wrTas()[0].value==='');assert.ok(await win.evaluate(()=>S.cards.some(c=>c.text==='둘째글')),'조합 중이던 글자가 남음');
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('도트 모드: 화별 — 끼우기 · 지우기 · 되돌리기 · 끌어서 사이에 놓기 · 보던 자리 그대로', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await on(win);await win.evaluate(()=>{['하나','둘','셋'].forEach(t=>S.cards.unshift(newCard(S.kinds[0].id,t)));act(()=>{S.episodes[3].cardIds.push(S.cards[0].id,S.cards[1].id);S.episodes[3].title='네 번째'})});
    await win.getByRole('button',{name:'화별',exact:true}).click();await win.waitForTimeout(600);await shot(win,'board');
    const titles=()=>win.evaluate(()=>S.episodes.map(e=>e.title)),n=(await titles()).length;
    await win.evaluate(()=>dotLane(3,true));await win.getByRole('button',{name:'4화 메뉴'}).click();await win.locator('.pop').getByText('앞에 새 화 끼워 넣기').click();
    let t=await titles();assert.equal(t.length,n+1);assert.equal(t[3],'');assert.equal(t[4],'네 번째');
    await win.getByRole('button',{name:'5화 메뉴'}).click();await win.waitForTimeout(250);await shot(win,'boardmenu');await win.locator('.pop').getByText('이 화 지우기').click();
    assert.equal((await titles()).length,n);assert.match(await win.locator('.dbwait').innerText(),/셋/,'지운 화의 글은 기다리는 글로');
    await win.locator('#toast .tundo').click();assert.equal((await titles())[4],'네 번째');
    const x0=await win.evaluate(()=>document.querySelector('.dblanes').scrollLeft);
    await win.locator('.dbwait .wrcard',{hasText:'하나'}).dragTo(win.locator('.dblane[data-i="4"] .wrcard').nth(1),{targetPosition:{x:40,y:8}});
    assert.deepEqual(await win.evaluate(()=>S.episodes[4].cardIds.map(id=>cardById(id).text)),['셋','하나','둘']);
    assert.ok(Math.abs(await win.evaluate(()=>document.querySelector('.dblanes').scrollLeft)-x0)<4,'보던 자리 그대로');
    await win.locator('.dblane[data-i="4"]').getByText('이어 쓰기').click();assert.deepEqual(await texts(win),['셋','하나','둘','']);
    await win.getByRole('button',{name:'화별 화면으로'}).click();assert.ok(await win.locator('.dblanes').isVisible());
    await win.locator('.dbgo').fill('2');await win.keyboard.press('Enter');
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('도트 모드: 인물 — 새 인물이 쓴 글에 저절로 이어지고 · 바로 고치고 · 표식과 점 지도', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await on(win);await win.keyboard.type('바람돌이가 왔다');await win.getByRole('button',{name:'인물',exact:true}).first().click();await win.waitForTimeout(900);await shot(win,'who');
    await win.getByRole('button',{name:'새 인물'}).click();await win.locator('.dlg input').fill('바람돌이');await win.keyboard.press('Enter');
    await win.locator('.dpname',{hasText:'바람돌이'}).waitFor();assert.match(await win.locator('.dpst').innerText(),/0\s*나온 화\s*1\s*장면\s*1\s*기다리는 글/);
    await win.locator('[data-f=summary]').click();await win.keyboard.type('빠르다');await win.evaluate(()=>renderAll());await win.keyboard.type('!');
    assert.equal(await win.evaluate(()=>S.characters.find(c=>c.name==='바람돌이').summary),'빠르다!');
    await win.locator('.dpface').click();await win.waitForTimeout(250);await shot(win,'glyph');await win.locator('.dgpick').getByRole('button',{name:'종',exact:true}).click();
    assert.equal(await win.evaluate(()=>S.characters.find(c=>c.name==='바람돌이').glyph),'bell');
    await win.locator('.dprow',{hasText:'이도윤'}).locator('.dpnm').click();await win.locator('.dprow.on .dpc i.l').first().click();
    assert.equal(await win.locator('.dbchip[aria-pressed=true]').innerText(),'이도윤');await win.waitForTimeout(400);await shot(win,'boardwho');
    await win.evaluate(()=>{openSearch()});await win.locator('.spotin').fill('바람돌이');await win.locator('.sr',{hasText:'인물'}).first().click();await win.locator('.dpname',{hasText:'바람돌이'}).waitFor();
    assert.equal(await win.evaluate(()=>UI.mode),'write','찾기로 가도 도트 모드');
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('도트 모드: 310화 · 60명에서 화별 · 인물 화면이 바로 열림', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await on(win);
    const r=await win.evaluate(()=>{
      S.characters=Array.from({length:60},(_,i)=>newChar('사람'+String(i).padStart(2,'0'),PAL[i%PAL.length]));S.episodes=Array.from({length:310},(_,i)=>{const e=newEp();e.title='제목 '+i;for(let k=0;k<3;k++){const c=newCard(S.kinds[0].id,`사람${String((i+k*7)%60).padStart(2,'0')}이 걷는다. `.repeat(60));S.cards.push(c);e.cardIds.push(c.id)}return e});
      for(let i=0;i<150;i++)S.cards.push(newCard(S.kinds[0].id,'기다리는 글 '+i));autoLinkAll();idxClear();
      const t=f=>{const a=performance.now();f();document.body.offsetHeight;return Math.round(performance.now()-a)};
      return {board:t(()=>wrGo({v:'board'})),again:t(()=>renderAll()),who:t(()=>wrGo({v:'who'})),home:t(()=>wrBlank())}});
    console.log('ms',r);assert.ok(Math.max(...Object.values(r))<700);
    await win.evaluate(()=>wrGo({v:'board'}));await win.waitForTimeout(500);await shot(win,'bigboard');await win.evaluate(()=>wrGo({v:'who'}));await win.waitForTimeout(900);await shot(win,'bigwho');
    for(const [n,w,h] of [['ta',820,1180],['ph',390,780]]){await app.evaluate(({BrowserWindow},[w,h])=>{const b=BrowserWindow.getAllWindows()[0];b.setMinimumSize(200,200);b.setContentSize(w,h)},[w,h]);
      for(const v of ['home','board','who']){await win.evaluate(v=>wrGo({page:false,v}),v);await win.waitForTimeout(900);await shot(win,n+'-'+v);assert.ok(await win.evaluate(()=>document.querySelector('.wrv').scrollWidth<=innerWidth+1),n+v+' 옆으로 넘치지 않음')}
      await win.evaluate(()=>wrOpenEp(299));await win.waitForTimeout(700);await shot(win,n+'-page');if(n==='ph'){await win.evaluate(()=>dotSide(true));await win.waitForTimeout(500);await shot(win,'ph-side')}}
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});
