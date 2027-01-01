// 집필실: 빈 종이에 바로 쓰고 · 화에 놓고 · 이어 씀
const test=require('node:test'),assert=require('node:assert'),path=require('path');
const {launch,newHome,waitSaved,close}=require('./helpers');
const shot=(win,n)=>process.env.SHOTS?win.screenshot({path:path.join(process.env.SHOTS,n+'.png')}):null;
const texts=win=>win.evaluate(()=>wrTas().map(t=>t.value));
const on=win=>win.evaluate(()=>dotEnter());

const still=win=>win.waitForFunction(()=>!document.documentElement.classList.contains('morphing'));      // 화면 전환(ui/morph.js)이 끝날 때까지
test('집필실: 맨 위 연필로 들어가고 · 끝내면 원래 화면 · 다시 켜도 모드와 색이 그대로', async()=>{
  const home=newHome();let {app,win,problems}=await launch(home);
  try{
    await win.locator('#top .tb-dot').click();await still(win);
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
    await win.getByRole('button',{name:'집필실 끝내기'}).click();await still(win);
    assert.deepEqual(await win.evaluate(()=>[UI.mode,document.documentElement.dataset.dot===undefined]),['story',true]);
    assert.equal(await win.locator('#top').isVisible(),true);
  }finally{await close(app)}
});

test('집필실: 바로 쓴 글이 카드가 되고, 화에 놓고 이어 써도 첫 줄부터 모두 원고 · 다시 켜도 남음', async()=>{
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
    await win.locator('.wrstrip.put .wrep.add').click();
    assert.deepEqual(await texts(win),['']);      // 첫 화면은 빈 칸으로 · 화 띠에서 열면 이어 씀
    await win.locator('.wrep.cur').click();await still(win);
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

test('집필실: 쓰는 중에 다시 그려지거나 작품을 다시 읽어도 커서 · 글이 그대로', async()=>{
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

test('집필실: 310화 · 글 150개에서도 글자 하나가 늦지 않음', async()=>{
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

test('집필실: 기다리는 글을 끌어 화에 놓기 · ⌘Enter 로 다음 글 · 오늘 쓴 글자가 늘어남', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await on(win);await win.keyboard.type('첫 글');await win.keyboard.press('ControlOrMeta+Enter');
    assert.deepEqual(await texts(win),['']);assert.match(await win.locator('.wrcard').first().innerText(),/첫 글/);
    assert.match(await win.locator('.wrgoal').getAttribute('aria-label'),/2자/);
    await win.keyboard.type('둘째');assert.match(await win.locator('.wrgoal').getAttribute('aria-label'),/4자/);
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

test('집필실: 화별 — 끼우기 · 지우기 · 되돌리기 · 끌어서 사이에 놓기 · 보던 자리 그대로', async()=>{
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
    await win.locator('.dblane[data-i="4"]').getByRole('button',{name:/이어 쓰기/}).click();assert.deepEqual(await texts(win),['셋','하나','둘','']);
    await win.getByRole('button',{name:'화별 화면으로'}).click();await still(win);assert.ok(await win.locator('.dblanes').isVisible());
    await win.locator('.dbgo').fill('2');await win.keyboard.press('Enter');
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('집필실: 인물 — 새 인물이 쓴 글에 저절로 이어지고 · 바로 고치고 · 표식과 점 지도', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await on(win);await win.keyboard.type('바람돌이가 왔다');await win.getByRole('button',{name:'인물',exact:true}).first().click();await win.waitForTimeout(900);await shot(win,'who');
    await win.getByRole('button',{name:'새 인물'}).click();await win.locator('.dlg input').fill('바람돌이');await win.keyboard.press('Enter');
    await win.locator('.dpname',{hasText:'바람돌이'}).waitFor();assert.match((await win.locator('.dpst>div').evaluateAll(L=>L.map(x=>x.getAttribute('aria-label')))).join(),/^나온 화 0,장면 1,기다리는 글 1$/);
    await win.locator('[data-f=summary]').click();await win.keyboard.type('빠르다');await win.evaluate(()=>renderAll());await win.keyboard.type('!');
    assert.equal(await win.evaluate(()=>S.characters.find(c=>c.name==='바람돌이').summary),'빠르다!');
    await win.locator('.dpface').click();await win.waitForTimeout(250);await shot(win,'glyph');await win.locator('.dgpick').getByRole('button',{name:'종',exact:true}).click();
    assert.equal(await win.evaluate(()=>S.characters.find(c=>c.name==='바람돌이').glyph),'bell');
    await win.locator('.dprow',{hasText:'이도윤'}).locator('.dpnm').click();await win.locator('.dprow.on .dpc i.l').first().click();
    assert.equal(await win.locator('.dbchip[aria-pressed=true]').innerText(),'이도윤');await win.waitForTimeout(400);await shot(win,'boardwho');
    await win.evaluate(()=>{openSearch()});await win.locator('.spotin').fill('바람돌이');await win.locator('.sr',{hasText:'인물'}).first().click();await win.locator('.dpname',{hasText:'바람돌이'}).waitFor();
    assert.equal(await win.evaluate(()=>UI.mode),'write','찾기로 가도 집필실');
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('집필실: 310화 · 60명에서 화별 · 인물 화면이 바로 열림', async()=>{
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

test('집필실: 설정 — 글자 · 글꼴 · 하루 목표가 바로 바뀌고 · 다시 켜도 남고 · 원래 화면 글자는 그대로', async()=>{
  const home=newHome();let {app,win,problems}=await launch(home);
  const css=()=>win.evaluate(()=>{const c=getComputedStyle(wrTas()[0]);return [c.fontSize,c.fontFamily.includes('Noto Serif'),document.documentElement.style.getPropertyValue('--fs')]});
  try{
    await on(win);await win.keyboard.type('첫 줄');const a=await css();
    await win.getByRole('button',{name:'집필실 설정'}).click();
    for(let i=0;i<3;i++)await win.getByRole('button',{name:'쓰는 글자 크게'}).click();
    await win.getByRole('button',{name:'화면 글자 크게'}).click();await win.locator('.dset').getByText('명조',{exact:true}).click();
    await win.getByLabel('하루 목표 글자 수').fill('6');
    const b=await css();assert.ok(parseFloat(b[0])>parseFloat(a[0])+3,`${a[0]} → ${b[0]}`);assert.equal(b[1],true);assert.equal(parseInt(b[2]),parseInt(a[2])+1);
    assert.match(await win.locator('.wrgoal').getAttribute('aria-label'),/목표 6자/);
    await win.locator('.wrta').click();await win.keyboard.press('End');await win.keyboard.type('더 쓴 글이다');assert.match(await win.locator('.wrgoal').getAttribute('aria-label'),/목표 6자를 채웠어요/);
    const fill=g=>win.evaluate(g=>{UIP.dayGoal=g;wrDial();const m=WRMX.m;return m.up.filter(i=>m.fto[i]).length/m.up.length},g);assert.equal(await fill(6),1,'목표를 채우면 원이 꽉 참');const half=await fill(16);assert.ok(half>.4&&half<.6,String(half));assert.equal(await fill(0),0);
    for(const [n,ok] of [['위부터','y<0'],['바깥부터','r>9'],['안쪽부터','r<9'],['여기저기','true'],['아래부터','y>0']]){      // 방식마다 처음 채우는 점의 자리 · 다 채우면 모두 꽉 참
      await win.getByRole('button',{name:'집필실 설정'}).click();await win.locator('.dset').getByText(n,{exact:true}).click();await win.keyboard.press('Escape');await fill(60);
      assert.ok(await win.evaluate(ok=>{const m=WRMX.m,L=m.cells.filter(i=>m.fto[i]);return L.length>20&&L.every(i=>{const x=i%m.n-m.mid,y=(i/m.n|0)-m.mid,r=Math.hypot(x,y);return {'y<0':y<0,'y>0':y>0,'r>9':r>9,'r<9':r<9,'true':true}[ok]})},ok),n);assert.equal(await fill(6),1,n)}
    await win.locator('.wrta').focus();
    await win.evaluate(()=>{saveUIPNow(true);wrBlank();dotExit()});assert.equal(await win.evaluate(()=>document.documentElement.style.getPropertyValue('--fs')),a[2]);
    await win.evaluate(()=>dotEnter());assert.deepEqual(await css(),b);await waitSaved(win);assert.deepEqual(problems,[]);
  }finally{await close(app)}
  ({app,win}=await launch(home));
  try{assert.deepEqual(await win.evaluate(()=>[dayGoal(),dotLS().ff,dotLS().ui>0]),[6,'serif',true])}finally{await close(app)}
});

test('집필실: 첫 화면에서 바로 고치기 · 화 목록에서 골라 놓기 · 단추를 끌어 놓기 · 그만두기', async()=>{
  const {app,win,problems}=await launch(newHome());
  const at=t=>win.evaluate(t=>{const c=S.cards.find(x=>x.text===t),e=episodeOf(c.id);return e?e.i:-1},t);
  try{
    await on(win);for(const t of ['하나','둘','셋']){await win.keyboard.type(t);await win.keyboard.press('ControlOrMeta+Enter')}
    await win.locator('.wrcard',{hasText:'하나'}).click();assert.deepEqual(await texts(win),['하나']);assert.equal(await win.evaluate(()=>!!wrNow().page),false,'첫 화면 그대로');
    await win.keyboard.type('째');assert.ok(await win.evaluate(()=>S.cards.some(c=>c.text==='하나째')&&!S.cards.some(c=>c.text==='하나')),'새 카드가 아니라 그 글이 바뀜');
    // 첫 화면: 누르고 화 띠에서 고름
    const see=()=>win.evaluate(()=>{const r=document.documentElement;r.classList.add('dotkb');const o=['.wrpad','.wrdial','.wrcards','.wrstrip'].filter(q=>document.querySelector(q).offsetHeight);r.classList.remove('dotkb');return o});
    assert.deepEqual(await see(),['.wrpad'],'화면 키보드가 올라오면 쓰는 칸만');
    await win.getByRole('button',{name:'화에 놓기'}).click();assert.deepEqual(await see(),['.wrpad','.wrstrip'],'놓을 화를 고르는 동안은 화 띠도');await win.getByLabel('놓을 화 번호를 넣고 Enter').fill('2');await win.keyboard.press('Enter');assert.equal(await at('하나째'),1);assert.deepEqual(await texts(win),['']);
    // 원고 화면: 목록이 놓을 곳으로 바뀜 · Esc 로 그만두면 목록으로
    await win.evaluate(()=>wrOpen(S.cards.find(c=>c.text==='둘').id));await win.getByRole('button',{name:'화에 놓기'}).click();await win.locator('.wrlist.put').waitFor();
    await win.keyboard.press('Escape');assert.equal(await win.locator('.wrlist.put').count(),0);assert.equal(await at('둘'),-1);
    await win.getByRole('button',{name:'화에 놓기'}).click();await win.locator('.wrlist.put .wrrow').nth(3).click();assert.equal(await at('둘'),3);
    assert.deepEqual(await win.evaluate(()=>[wrNow().page,document.activeElement.value]),[true,'둘'],'놓은 화가 열리고 커서는 그 글에');
    // 끌어 놓기 · 아무 데나 놓으면 그대로
    await win.evaluate(()=>wrOpen(S.cards.find(c=>c.text==='셋').id));const b=win.getByRole('button',{name:'화에 놓기'});
    await b.hover();await win.mouse.down();await win.mouse.move(700,300,{steps:4});await win.locator('.wrlist.put').waitFor();
    const r=await win.locator('.wrlist.put .wrrow').nth(4).boundingBox();await win.mouse.move(r.x+40,r.y+10,{steps:4});await win.mouse.move(r.x+44,r.y+12);await win.mouse.up();
    await win.waitForFunction(()=>episodeOf(S.cards.find(c=>c.text==='셋').id));assert.equal(await at('셋'),4);assert.equal(await win.locator('.wrlist.put').count(),0);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('화면 색: 없앤 테마는 가까운 색으로 보이고 저장된 값은 그대로 · 일곱 색 모두 글자 대비', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    const r=await win.evaluate(()=>{const o={};for(const t of [...Object.keys(OLD_THEMES),'없는이름']){S.settings.theme=t;applySettings();o[t]=[document.documentElement.dataset.theme,S.settings.theme]}return o});
    for(const [t,[now,saved]] of Object.entries(r)){assert.ok(['cotori','light','snow','nord','dark','ocean','dracula'].includes(now),t);assert.equal(saved,t)}
    assert.equal(r.sepia[0],'cotori');
    const bad=await win.evaluate(()=>{const px=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),L=v=>{const d=document.createElement('i');d.style.color=`var(${v})`;document.body.append(d);px.fillStyle=getComputedStyle(d).color;d.remove();px.fillRect(0,0,1,1);const c=[...px.getImageData(0,0,1,1).data].slice(0,3).map(x=>{x/=255;return x<=.04?x/12.92:((x+.055)/1.055)**2.4});return .2126*c[0]+.7152*c[1]+.0722*c[2]};
      const out=[];for(const [t] of THEMES){S.settings.theme=t;applySettings();for(const [a,b] of [['--ink','--panel'],['--ink','--board'],['--sub','--bg'],['--sub','--panel'],['--sub','--board'],['--acc','--panel'],['--acc','--bg'],['--onacc','--acc']]){if(b==='--acc'&&t==='contrast')continue;const [x,y]=[L(a),L(b)].sort((p,q)=>q-p),c=(x+.05)/(y+.05);if(c<4.5)out.push(t+a+b+c.toFixed(2))}}return out});
    assert.deepEqual(bad,[]);assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('스마트 따옴표: 집필실 · 제목 · 인물 · 위키 본문 모두 · 암호 칸은 그대로', {timeout:90000}, async()=>{
  const {app,win,problems}=await launch(newHome());
  const T='그는 "응..." 했다. it\'s',R='그는 “응…” 했다. it’s',type=async l=>{await l.click();await win.keyboard.press('ControlOrMeta+A');await win.keyboard.press('Backspace');await win.keyboard.type(T)};
  try{
    await win.evaluate(()=>dotEnter());
    await type(win.locator('.wrta').first());assert.equal(await win.locator('.wrta').first().inputValue(),R,'첫 화면');
    await win.evaluate(()=>wrOpenEp(0));await type(win.locator('.wrpaper .wrta').first());assert.equal(await win.locator('.wrpaper .wrta').first().inputValue(),R,'편집');
    await type(win.locator('.wrtitle'));assert.equal(await win.locator('.wrtitle').inputValue(),R,'화 제목');
    await win.evaluate(()=>{dotExit();UI.mode='story';setSel(S.characters[0].id)});const sum=win.locator('textarea[placeholder="한 줄 소개"]');await type(sum);assert.equal(await sum.inputValue(),R,'한 줄 소개');
    await win.evaluate(()=>{UI.mode='wiki';renderAll();wkNewRow(null)});const body=win.locator('.wkbody');await body.click();const txt=()=>body.evaluate(b=>b.textContent);
    await win.keyboard.type(T);assert.equal(await txt(),R,'위키');
    await win.keyboard.press('Enter');await win.keyboard.type('"');assert.equal(await txt(),R+'“”','새 문단은 여는 것부터');await win.keyboard.press('Backspace');assert.equal(await txt(),R,'빈 쌍은 함께 지움');
    await win.keyboard.type('「밤」 [');assert.equal(await txt(),R+'「밤」 [','[ 는 그대로');
    await win.keyboard.press('Backspace');const cdp=await win.context().newCDPSession(win);      // 한글 조합 바로 뒤에 들어온 따옴표
    await cdp.send('Input.imeSetComposition',{text:'다"',selectionStart:2,selectionEnd:2});await cdp.send('Input.insertText',{text:'다"'});await win.waitForTimeout(100);assert.equal(await txt(),R+'「밤」 다”','조합 뒤');
    assert.deepEqual(await win.evaluate(()=>{const i=pwIn('암호','dlgin');document.body.append(i);i.focus();document.execCommand('insertText',false,'a"');const v=i.value;i.remove();return v}),'a"');
    await win.evaluate(()=>{const i=pwIn('암호','zzpw');i.style.cssText='position:fixed;top:0;left:0;z-index:999';document.body.append(i);i.focus()});await win.keyboard.type('a"b\'...');assert.equal(await win.locator('.zzpw').inputValue(),'a"b\'...','암호 칸');
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('집중 모드 타자기: 캡슐이 글자를 따라감 · 캡슐을 누르면 조명 · 아래 줄 누르기 · 숨기기 · 기다리는 글의 글꼴', {timeout:90000}, async()=>{
  const {app,win,problems}=await launch(newHome()),shot=n=>process.env.SHOTS?win.screenshot({path:`${process.env.SHOTS}/t-${n}.png`}):null;
  try{
    await win.evaluate(()=>{UIP.zenView='type';zenOpen();zenNew()});await win.locator('#zen .zviz canvas').waitFor();await win.waitForTimeout(300);
    const cap=()=>win.evaluate(()=>ZV.cap),c0=(await cap())[0];
    await win.keyboard.type('비가 그친 골목에서 그 애가 우산을 접었다.\n문은 열려 있었다.',{delay:15});await win.waitForTimeout(500);assert.ok((await cap())[0]>c0+60,'글자를 따라 오른쪽으로');assert.ok(await win.evaluate(()=>ZV.hitT>0));await shot('day');
    const press=async()=>{const b=await cap(),r=await win.locator('#zen .zviz').boundingBox();await win.mouse.click(r.x+b[0]+b[2]/2,r.y+b[1]+b[3]/2)};
    await press();assert.equal(await win.evaluate(()=>zrLamp()),.26,'첫 번째: 은은하게');await shot('lamp1');await press();assert.equal(await win.evaluate(()=>zrLamp()),.45);assert.ok(await win.evaluate(()=>ZEN.el.classList.contains('zlamp')));await win.waitForTimeout(400);await shot('lamp');
    await press();assert.equal(await win.evaluate(()=>zrLamp()),.68);await win.waitForTimeout(200);await shot('lamp3');await press();assert.equal(await win.evaluate(()=>zrLamp()),0);assert.equal(await win.evaluate(()=>ZV.ta.selectionStart),await win.evaluate(()=>ZV.text.length),'캡슐을 눌러도 커서는 그대로');
    await win.evaluate(()=>zvSetSel(0));await win.waitForTimeout(700);      // 첫 줄로 올라가면 둘째 줄은 기계 아래
    const y=await win.evaluate(()=>{const H=ZV.hit,r=ZV.lay.getBoundingClientRect();return [r.left+H.x0+3,r.top+H.yc+H.lh+H.gap]});await win.mouse.click(...y);
    assert.equal(await win.evaluate(()=>ZV.text.slice(0,ZV.ta.selectionStart)),'비가 그친 골목에서 그 애가 우산을 접었다.\n','기계 아래 줄을 누르면 그 줄에 커서');
    const heard=await win.evaluate(()=>{const s=[],o=zrTick;zrSet({snd:.25});zrTick=(a,v,hz,low)=>{s.push(low||150);o(a,v,hz,low)};window.HEARD=s;return s.length});assert.equal(heard,0);
    await win.evaluate(()=>zvSetSel(ZV.text.length));await win.keyboard.type('가');await win.keyboard.press('Backspace');assert.deepEqual(await win.evaluate(()=>window.HEARD),[150,105],'칠 때와 지울 때 다른 소리');
    await win.evaluate(()=>{zrSet({snd:.25,lamp:.68});ZEN.el.classList.remove('zvtyping');zenSetToggle(true)});await win.waitForTimeout(350);const warm=win.getByLabel('조명 색온도');for(const k of ['6500','2700']){await warm.fill(k);await win.waitForTimeout(200);await shot('k'+k)}assert.deepEqual(await win.evaluate(()=>[zrWarm(),...zrTint()]),[2700,255,196,118]);await win.waitForTimeout(300);await shot('set');
    const row=n=>win.locator('#zen .zset .zsrow',{has:win.locator('.zcl',{hasText:n})});await row('타자기').getByRole('button',{name:'숨기기'}).click();
    assert.equal(await row('조명').count(),0);assert.equal(await win.evaluate(()=>zrLamp()+zrSnd()),0);await win.keyboard.press('Escape');await win.keyboard.type('끝');await win.waitForTimeout(300);await shot('off');
    if(process.env.SHOTS)for(const t of ['nord','dracula','light'])for(const l of [0,.68]){await win.evaluate(([t,l])=>{document.documentElement.dataset.theme=t;zrSet({off:false,lamp:l});ZV.ta.setSelectionRange(1e4,1e4);ZV.pan=0;zvColors()},[t,l]);await win.waitForTimeout(500);await shot(t+l)}
    await win.evaluate(()=>{zenClose();closeModal();dotEnter();dotSet({ff:'serif'});renderAll()});const ff=s=>win.locator(s).first().evaluate(e=>getComputedStyle(e).fontFamily);
    assert.equal(await ff('.wrcard .wrl'),await ff('.wrta'));assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('원고 옆 위키: 이 장면의 인물이 먼저 · 찾기 · 고치면 저장 · 문서가 없던 인물 · 아래 줄 이름', {timeout:90000}, async()=>{
  const home=newHome();let {app,win,problems}=await launch(home);const shot=n=>process.env.SHOTS?win.screenshot({path:`${process.env.SHOTS}/w-${n}.png`}):null;
  try{
    await win.evaluate(()=>{dotEnter();wrOpenEp(0)});await win.locator('.wrlist').getByRole('button',{name:'위키',exact:true}).click();
    const who=await win.evaluate(()=>wwWho().map(c=>c.name));assert.ok(who.length);assert.ok((await win.locator('.wwi').first().innerText()).includes(who[0]));assert.equal(await win.locator('.wracts').isVisible(),false,'위키를 볼 때 원고 지우기는 숨김');await shot('list');
    await win.locator('.wwq').fill('ㅅㅎㄹ');assert.match(await win.locator('.wwi').first().innerText(),/서하린/);      // 초성
    await win.locator('.wwi').first().click();const body=win.locator('.wwdoc .wkbody');await body.click();await win.keyboard.press('ControlOrMeta+End');await win.keyboard.type(' 말끝을 "흐린다"');await win.waitForTimeout(500);await shot('doc');
    assert.ok(await win.evaluate(()=>wkText(entRow(S.characters.find(c=>c.name==='서하린').id).body).includes('말끝을 “흐린다”')));
    await win.keyboard.type(' 바로');await win.locator('.wwback').click();      // 저장을 기다리지 않고 나가도 마지막 글자까지
    assert.ok(await win.evaluate(()=>wkText(entRow(S.characters.find(c=>c.name==='서하린').id).body).includes('바로')));
    const id=await win.evaluate(()=>{const c=S.characters.find(c=>!entRow(c.id))||S.characters[0];if(entRow(c.id))S.wiki=S.wiki.filter(r=>r.ent!==c.id);wwOpen({ent:c.id});return c.id});
    assert.equal(await win.evaluate(id=>!!entRow(id),id),false,'보기만 하면 문서가 생기지 않음');await win.locator('.wwdoc .wkbody').click();await win.keyboard.type('처음 적는 글');await win.waitForTimeout(500);
    assert.equal(await win.evaluate(id=>wkText(entRow(id).body),id),'처음 적는 글');
    await win.locator('.wrlist').getByRole('button',{name:'장면',exact:true}).click();await win.locator('.wrpaper .wrta').first().click();const nm=win.locator('.wrpaper .wrfoot [data-ent]').first(),want=(await nm.innerText()).trim();await nm.click();assert.equal(await win.locator('.wwtop b').innerText(),want);
    await win.locator('.dexit').click();await win.waitForFunction(()=>UI.mode==='story'&&!document.documentElement.classList.contains('morphing'));
    assert.deepEqual(problems,[]);await close(app);
    ({app,win,problems}=await launch(home));assert.equal(await win.evaluate(id=>wkText(entRow(id).body),id),'처음 적는 글','다시 켜도 그대로');
  }finally{await close(app)}
});

test('화면 전환: 집필실 · 집중 모드를 드나들어도 단추 · 단축키가 그대로 먹고, 잇따라 눌러도 어긋나지 않음', {timeout:90000}, async()=>{
  const {app,win,problems}=await launch(newHome());
  const mid=async n=>{if(!process.env.SHOTS)return;await win.evaluate(async()=>{await morph.now?.ready;document.getAnimations().forEach(a=>{if(a.effect?.pseudoElement?.includes('view-transition')){a.pause();a.currentTime=130}})});await win.screenshot({path:`${process.env.SHOTS}/m-${n}.png`});await win.evaluate(()=>document.getAnimations().forEach(a=>{if(a.effect?.pseudoElement?.includes('view-transition'))a.finish()}))};
  try{
    await win.locator('.tb-dot').click();await win.locator('.wrhome').waitFor();await mid('enter');await still(win);assert.equal(await win.evaluate(()=>[...document.querySelectorAll('*')].filter(e=>e.style.viewTransitionName).length),0,'이름표를 남기지 않음');
    await win.locator('.wrep').first().click();await win.locator('.wrpaper').waitFor();await mid('page');await still(win);
    await win.getByRole('button',{name:'첫 화면으로'}).click();await win.locator('.dexit').click();await win.waitForFunction(()=>UI.mode==='story');await still(win);      // 앞 전환이 끝나기 전에 또
    await win.evaluate(()=>{UIP.zenView='type';setSel(S.characters[0].id)});await win.waitForTimeout(300);await win.keyboard.press('Alt+KeyZ');await win.locator('#zen .zviz').waitFor();await mid('zen');await still(win);assert.deepEqual(await win.evaluate(async()=>{const o=[];for(let i=0;i<12;i++){await new Promise(requestAnimationFrame);o.push(getComputedStyle(ZEN.el).opacity)}return [...new Set(o)]}),['1'],'전환이 끝난 뒤 앞 화면이 비치지 않음');
    await win.keyboard.type('새로');await win.keyboard.press('Escape');await win.locator('#zen').waitFor({state:'detached'});await mid('back');await still(win);
    await win.evaluate(()=>zenSumClose());await win.keyboard.press('Alt+KeyZ');await win.locator('#zen').waitFor();await win.keyboard.press('Alt+KeyZ');await win.locator('#zen').waitFor({state:'detached'});await still(win);
    assert.equal(await win.evaluate(()=>ZEN),null);assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('집필실: 키보드만으로 장면 · 화 사이를 다니고, 크게 쓰다 새 글을 써도 그 화면 그대로', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await on(win);await still(win);
    await win.evaluate(()=>{const mk=t=>{const c=newCard(wrKind(),t);S.cards.unshift(c);return c.id};S.episodes[0].cardIds=[mk('가나다\n라마바'),mk('둘째 장면 '.repeat(60).trim()),mk('셋째')];S.episodes[0].title='첫 화';S.episodes[1].cardIds=[mk('다음 화 글')];save();wrOpenEp(0)});
    const at=()=>win.evaluate(()=>{const a=document.activeElement;return a.matches('.wrtitle')?['제목',a.selectionStart]:[wrTas().indexOf(a),a.selectionStart]}),key=k=>win.keyboard.press(k);
    await win.evaluate(()=>wrLand(wrTas()[0],-1));
    await key('ArrowDown');assert.equal((await at())[0],0,'한 글 안에서는 그냥 아랫줄로');await key('ArrowDown');assert.deepEqual(await at(),[1,0],'끝 줄에서 더 내려가면 다음 장면');
    await key('ArrowDown');assert.equal((await at())[0],1,'접힌 줄도 한 줄로 셈');assert.ok((await at())[1]>0);
    await key('ArrowUp');await key('ArrowUp');assert.equal((await at())[0],0);
    await key('ArrowLeft');await win.evaluate(()=>wrLand(wrTas()[0],-1));await key('ArrowLeft');assert.equal((await at())[0],'제목');await key('Enter');assert.deepEqual(await at(),[0,0]);
    await win.evaluate(()=>wrLand(wrTas()[0],1));await key('ArrowRight');assert.deepEqual(await at(),[1,0]);
    await key('Alt+ArrowDown');assert.deepEqual(await at(),[2,2]);
    // 사이에 새 장면: 쓰면 그 자리에 들어가고, 안 쓰고 떠나면 사라짐
    await key('Alt+ArrowUp');await key('ControlOrMeta+Enter');assert.equal((await at())[0],2);await win.keyboard.type('사이 글');
    assert.deepEqual((await texts(win)).slice(2),['사이 글','셋째','']);assert.equal(await win.evaluate(()=>cardById(S.episodes[0].cardIds[2]).text),'사이 글');
    await key('ControlOrMeta+Enter');assert.equal((await texts(win)).length,6);await key('Backspace');await win.waitForFunction(()=>wrTas().length===5);assert.equal((await at())[0],2);
    await key('Alt+ArrowDown');await key('Alt+ArrowDown');await key('Alt+ArrowDown');await win.waitForFunction(()=>wrNow().ep===S.episodes[1].id);assert.equal((await at())[0],0,'화의 끝에서는 다음 화로');
    // 화에 안 놓은 글: 크게 쓰다가 새 글
    await win.evaluate(()=>wrOpen(wrWait()[0].id));await key('ControlOrMeta+Enter');
    assert.deepEqual(await win.evaluate(()=>[!!wrNow().page,wrNow().id,document.activeElement.value]),[true,null,'']);await win.keyboard.type('크게 쓴 새 글');
    assert.equal(await win.evaluate(()=>S.cards[0].text),'크게 쓴 새 글');await key('Alt+ArrowDown');assert.notEqual(await win.evaluate(()=>document.activeElement.value),'크게 쓴 새 글');
    await win.getByRole('button',{name:'새 글',exact:true}).click();assert.equal(await win.evaluate(()=>!!wrNow().page&&!wrNow().id),true);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('집필실 둘러보기: 읽고 다녀도 글이 바뀌지 않고, 다시 누르면 쓸 수 있음', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await on(win);await still(win);await win.evaluate(()=>{act(()=>S.cards.unshift(newCard(wrKind(),'기다리는 글')))});
    const look=win.getByRole('button',{name:'둘러보기'}),snap=()=>win.evaluate(()=>JSON.stringify([S.cards.map(c=>[c.id,c.text]),S.episodes,S.characters]));await look.click();const was=await snap();
    await win.locator('.wrcard').first().click();await still(win);await win.locator('.wrta').click();await win.keyboard.type('안 써짐');await win.keyboard.press('ControlOrMeta+Enter');await win.keyboard.press('ControlOrMeta+Z');
    await win.evaluate(()=>wrOpenEp(0));await win.locator('.wrtitle').click();await win.keyboard.type('안 써짐');await win.keyboard.press('Backspace');
    await win.evaluate(()=>{wrNow().wk={ent:S.characters[0].id};wrNow().tab='wiki';wrList()});await win.locator('.wkbody').click();await win.keyboard.type('안 써짐');
    for(const v of ['board','who']){await win.evaluate(v=>wrGo({page:false,ep:null,id:null,v}),v);assert.equal(await win.evaluate(()=>[...document.querySelectorAll('.wrv [draggable=true],.wrv textarea')].filter(x=>x.tagName!=='TEXTAREA'||!x.readOnly).length),0)}
    assert.equal(await win.getByRole('button',{name:/^(새 |휴지통|지우기|화에 놓기)/}).count(),0);assert.equal(await snap(),was);
    await win.evaluate(()=>wrGo({v:null}));await look.click();await win.locator('.wrta').click();await win.keyboard.type('이제 써짐');assert.equal(await win.evaluate(()=>S.cards[0].text),'이제 써짐');
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});
