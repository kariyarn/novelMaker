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
    await win.locator('.wrep.cur .wrgo').click();await still(win);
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
    for(let i=0;i<4;i++)await win.getByRole('button',{name:'첫 화면 크게'}).click();
    await win.getByRole('button',{name:'단추 · 목록 크게'}).click();await win.getByLabel('글꼴 고르기').click();await win.locator('.dset').getByText('명조',{exact:true}).click();
    await win.getByLabel('하루 목표 글자 수').fill('6');
    const b=await css();assert.ok(parseFloat(b[0])>parseFloat(a[0])+3,`${a[0]} → ${b[0]}`);assert.equal(b[1],true);assert.equal(parseInt(b[2]),parseInt(a[2])+1);
    assert.match(await win.locator('.wrgoal').getAttribute('aria-label'),/목표 6자/);
    await win.keyboard.press('Escape');await win.locator('.wrta').click();await win.keyboard.press('End');await win.keyboard.type('더 쓴 글이다');assert.match(await win.locator('.wrgoal').getAttribute('aria-label'),/목표 6자를 채우고 1자 더 썼어요/);
    const fill=g=>win.evaluate(g=>{UIP.dayGoal=g;wrDial();const m=WRMX.m;return m.up.filter(i=>m.fto[i]).length/m.up.length},g);assert.equal(await fill(6),1,'목표를 채우면 원이 꽉 참');const half=await fill(16);assert.ok(half>.4&&half<.6,String(half));assert.equal(await fill(0),0);
    for(const [n,ok] of [['위부터','y<0'],['바깥부터','r>9'],['안쪽부터','r<9'],['여기저기','true'],['아래부터','y>0']]){      // 방식마다 처음 채우는 점의 자리 · 다 채우면 모두 꽉 참
      await win.getByRole('button',{name:'집필실 설정'}).click();await win.getByRole('tab',{name:'도트'}).click();await win.locator('.dset').getByLabel(n,{exact:true}).click();await win.keyboard.press('Escape');await fill(60);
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
    await win.locator('.wrcard',{hasText:'하나'}).click();await still(win);assert.deepEqual(await texts(win),['하나']);assert.equal(await win.evaluate(()=>!!wrNow().page),false,'첫 화면 그대로');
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
    await win.keyboard.type(' 바로');await win.locator('.wwback').click();await still(win);      // 저장을 기다리지 않고 나가도 마지막 글자까지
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
    await win.locator('.wrep').first().click();await win.locator('.wrep.cur .wrgo').click();await win.locator('.wrpaper').waitFor();await mid('page');await still(win);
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

const fillUp=win=>win.evaluate(()=>{      // 화 13개 · 기다리는 글 셋
  const mk=t=>{const c=newCard(wrKind(),t);S.cards.unshift(c);return c.id};while(S.episodes.length<13)S.episodes.push(newEp());S.episodes.length=13;S.episodes.forEach(e=>{e.cardIds=[]});S.cards=[];
  S.episodes[1].cardIds=[mk('장면 하나'),mk('장면 둘')];['기다림 가','기다림 나','기다림 다'].forEach(mk);idxClear();commit()});

test('집필실: 첫 화면과 원고의 글자 크기가 따로 · 남은 글자는 쓴 글자가 채우고 남은 자리 · 쓰는 줄 아래 여백', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await on(win);await still(win);await fillUp(win);const fs=()=>win.evaluate(()=>parseFloat(getComputedStyle(wrTas()[0]).fontSize)),h0=await fs();
    await win.evaluate(()=>wrOpenEp(1));const p0=await fs();for(let i=0;i<3;i++)await win.getByLabel('글자 크게').click();assert.ok(Math.abs(await fs()-p0-3)<1);
    await win.evaluate(()=>wrGo({page:false,id:null,ep:null}));assert.ok(Math.abs(await fs()-h0)<1,'원고를 키워도 첫 화면은 그대로');
    for(const k of ['up','down','out','in','rand']){const both=await win.evaluate(k=>{dotSet({fill:k,view:''});UIP.dayGoal=2000;WRMX.base=700;wrDial();const a=[...WRMX.m.fto];dotSet({view:'left'});wrDial();const b=[...WRMX.m.fto];dotSet({view:''});return WRMX.m.cells.every(i=>a[i]+b[i]===1)},k);assert.ok(both,k)}
    await win.locator('.wrta').click();for(let i=0;i<22;i++){await win.keyboard.type('줄 '+i);await win.keyboard.press('Enter')}await win.keyboard.type('끝');
    const gap=await win.evaluate(()=>{const b=document.querySelector('.wrwin').getBoundingClientRect(),t=wrTas()[0].getBoundingClientRect();return b.bottom-t.bottom});assert.ok(gap>=18,`쓰는 줄 아래 여백 ${gap}`);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('집필실: 기다리는 글을 원고로 끌어 넣기 · 옆 칸에서 보기 · 건너갔다 쓰던 자리로 돌아오기', async()=>{
  const {app,win,problems}=await launch(newHome());
  const ep=()=>win.evaluate(()=>S.episodes[1].cardIds.map(i=>cardById(i).text)),row=t=>win.locator('.wrrow',{hasText:t}),tab=n=>win.locator('.wrlist .wrtabs').getByLabel(n,{exact:true}).click();
  try{
    await on(win);await still(win);await fillUp(win);await win.evaluate(()=>wrOpenEp(1));await tab('기다리는 글');
    await row('기다림 가').dragTo(win.locator('.wrta').nth(1),{targetPosition:{x:60,y:4}});assert.deepEqual(await ep(),['장면 하나','기다림 가','장면 둘'],'놓은 자리의 장면으로');
    await win.locator('#toast .tundo').click();assert.deepEqual(await ep(),['장면 하나','장면 둘']);
    await tab('기다리는 글');await row('기다림 나').click();await still(win);assert.equal(await win.locator('.wrpk').inputValue(),'기다림 나');assert.equal(await win.evaluate(()=>S.episodes[1].id===wrNow().ep),true,'원고는 그대로');
    await win.locator('.wrpk').evaluate(t=>{t.focus();t.setSelectionRange(99,99)});await win.keyboard.type('!');assert.ok(await win.evaluate(()=>S.cards.some(c=>c.text==='기다림 나!')));
    await win.getByRole('button',{name:'이 화에 넣기'}).click();assert.ok((await ep()).includes('기다림 나!'));
    await win.evaluate(()=>{const t=wrTas()[0];t.focus();t.setSelectionRange(2,2)});await tab('화');await win.locator('.wrrow[data-ep]').nth(4).click();await still(win);
    assert.equal(await win.evaluate(()=>S.episodes.findIndex(e=>e.id===wrNow().ep)),4);await win.getByRole('button',{name:'2화로 돌아가기'}).click();
    assert.deepEqual(await win.evaluate(()=>[S.episodes.findIndex(e=>e.id===wrNow().ep),document.activeElement.value,document.activeElement.selectionStart]),[1,'장면 하나',2]);assert.equal(await win.locator('.wrret').count(),0);
    // 글 하나를 열어 두었으면 그 글 끝에 이어 붙임 · 되돌리면 둘 다 그대로
    await win.evaluate(()=>wrOpen(S.cards.find(c=>c.text==='기다림 가').id));await row('기다림 다').dragTo(win.locator('.wrta').first());
    assert.deepEqual(await win.evaluate(()=>[wrTas()[0].value,wrWait().length,S.trash.at(-1).data.text]),['기다림 가\n\n기다림 다',1,'기다림 다']);
    await win.locator('#toast .tundo').click();assert.deepEqual(await win.evaluate(()=>wrWait().map(c=>c.text).sort()),['기다림 가','기다림 다']);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('집필실: 카드에서 바로 지우기 · 여러 장 골라 놓기와 지우기 · 화 묶어 접기 · 뒤 화부터', async()=>{
  const {app,win,problems}=await launch(newHome());
  const wait=()=>win.evaluate(()=>wrWait().map(c=>c.text).sort()),nums=()=>win.evaluate(()=>[...document.querySelectorAll('.wreps .wrep[data-ep] .dnt')].map(x=>+x.textContent));
  try{
    await on(win);await still(win);await fillUp(win);
    await win.locator('.wrcard',{hasText:'기다림 가'}).hover();await win.getByLabel('‘기다림 가’ 지우기').click();assert.deepEqual(await wait(),['기다림 나','기다림 다']);assert.equal(await win.evaluate(()=>wrNow().id),null,'지울 때 글이 열리지 않음');
    await win.locator('#toast .tundo').click();assert.equal((await wait()).length,3);
    await win.getByLabel('여러 장 고르기').click();await win.locator('.wrcard',{hasText:'기다림 가'}).click();await win.locator('.wrcard',{hasText:'기다림 나'}).click();assert.equal(await win.locator('.wrselbar b').innerText(),'2장');
    await win.getByLabel('고른 글 지우기').click();await win.keyboard.press('Enter');await win.waitForFunction(()=>wrWait().length===1);assert.equal(await win.locator('.wrselbar').count(),0);
    await win.locator('#toast .tundo').click();assert.equal((await wait()).length,3);
    await win.getByLabel('여러 장 고르기').click();await win.locator('.wrselbar').getByText('모두').click();await win.getByLabel('고른 글을 화에 놓기').click();await win.locator('.pop').getByText('맨 뒤에 새 화로').click();
    assert.deepEqual(await win.evaluate(()=>[S.episodes.length,S.episodes.at(-1).cardIds.length,!!wrSel()]),[14,3,false]);
    assert.deepEqual(await nums(),[1,2,3,4,5,6,7,8,9,10,11,12,13,14]);await win.getByLabel('1–10화 접기').click();assert.deepEqual(await nums(),[11,12,13,14]);
    await win.getByLabel('앞 화부터 보는 중').click();assert.deepEqual(await nums(),[14,13,12,11]);await win.evaluate(()=>renderAll());assert.deepEqual(await nums(),[14,13,12,11],'다시 그려도 그대로');
    await win.getByLabel('1–10화 펴기').click();assert.equal((await nums()).at(-1),1);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('집필실: 화에 넣은 글을 단추로 다시 기다리는 글로 (원고 · 화별 카드 · 여러 장)', async()=>{
  const {app,win,problems}=await launch(newHome());const ep=()=>win.evaluate(()=>S.episodes[1].cardIds.map(i=>cardById(i).text)),back=()=>win.locator('#toast .tundo').click();
  try{
    await on(win);await still(win);await fillUp(win);await win.evaluate(()=>{wrOpenEp(1);wrLand(wrTas()[0],0)});
    await win.locator('.wrout').click();assert.deepEqual(await ep(),['장면 둘']);
    assert.deepEqual(await win.evaluate(()=>[wrNow().ep===S.episodes[1].id,wrNow().page,cardById(wrNow().id).text,wrWait().length]),[true,true,'장면 둘',4],'쓰던 화는 그대로');await back();assert.equal((await ep()).length,2);
    await win.evaluate(()=>wrGo({page:false,id:null,ep:null,v:'board',to:1}));await win.waitForTimeout(400);assert.equal(await win.locator('.dbwait').getByLabel(/기다리는 글로$/).count(),0,'이미 기다리는 글에는 없음');
    await win.locator('.dblane .wrcard',{hasText:'장면 하나'}).hover();await win.getByLabel('‘장면 하나’ 기다리는 글로').click();assert.deepEqual(await ep(),['장면 둘']);assert.match(await win.locator('.dbwait').innerText(),/장면 하나/);await back();
    await win.getByLabel('여러 장 고르기').click();for(const t of ['장면 하나','장면 둘'])await win.locator('.dblane .wrcard',{hasText:t}).click();await win.getByLabel('고른 글을 기다리는 글로').click();assert.deepEqual(await ep(),[]);assert.equal(await win.evaluate(()=>wrWait().length),5);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('집필실: 화 띠는 먼저 펼치고 연필로 열기 · 기다리는 글은 목록 안에서 펼침 · 카드를 바꿀 때 글자 효과', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await on(win);await still(win);await fillUp(win);
    await win.locator('.wrep[data-ep]').nth(4).click();assert.equal(await win.evaluate(()=>!!wrNow().page),false,'누르면 펼쳐지기만');
    assert.deepEqual(await win.evaluate(()=>[...document.querySelectorAll('.wrep.cur')].map(x=>x.querySelector('.dnt').textContent)),['5']);await win.evaluate(()=>renderAll());assert.equal(await win.locator('.wrep.cur .dnt').textContent(),'5','다시 그려도 펼친 화 그대로');
    await win.getByLabel('5화 쓰기').click();await still(win);assert.equal(await win.evaluate(()=>S.episodes.findIndex(e=>e.id===wrNow().ep)),4);
    await win.evaluate(()=>wrOpenEp(1));await win.locator('.wrlist .wrtabs').getByLabel('기다리는 글',{exact:true}).click();const rows=await win.locator('.wrrow').count();
    await win.locator('.wrrow',{hasText:'기다림 가'}).click();assert.equal(await win.locator('.wrpk').inputValue(),'기다림 가');assert.equal(await win.locator('.wrrow').count(),rows,'목록은 그대로');
    await win.locator('.wrrow',{hasText:'기다림 나'}).click();assert.deepEqual(await win.evaluate(()=>[...document.querySelectorAll('.wrpk')].map(t=>t.value)),['기다림 나'],'하나만 펼침');
    await win.getByLabel('접기',{exact:true}).click();assert.equal(await win.locator('.wrpk').count(),0);assert.equal(await win.evaluate(()=>S.episodes.findIndex(e=>e.id===wrNow().ep)),1);
    for(const k of ['dot','tide','sweep','none']){      // 그리는 중에도 새 글이 이미 칸에 있고, 끝나면 그림이 치워짐
      await win.evaluate(k=>{dotSet({swap:k});wrGo({page:false,id:null,ep:null})},k);await win.locator('.wrcard',{hasText:'기다림 가'}).click();assert.deepEqual(await texts(win),['기다림 가'],k);
      await win.locator('.wrcard',{hasText:'기다림 나'}).click();assert.deepEqual(await texts(win),['기다림 나']);assert.equal(await win.locator('.wrswap').count(),k==='none'?0:1,k);
      if(k==='tide'){await win.keyboard.type('!');assert.equal(await win.locator('.wrswap').count(),0,'치기 시작하면 바로 비킴');await win.keyboard.press('Backspace')}
      await win.waitForFunction(()=>!document.querySelector('.wrswap'));assert.notEqual(await win.evaluate(()=>getComputedStyle(document.querySelector('.wrwin')).opacity),'0')}
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('집필실: 기다리는 글 나눠 보기 · 순서 (모두 보기 · 원고 옆 · 화별)', async()=>{
  const {app,win,problems}=await launch(newHome());
  try{
    await on(win);await still(win);
    await win.evaluate(()=>{const [a,b]=S.characters,mk=(t,k,ch,d)=>{const c=newCard(k.id,t);c.chars=ch;c.created=c.updated=d;S.cards.unshift(c)},[k1,k2]=S.kinds;S.cards.forEach(c=>{if(!episodeOf(c.id))c.discarded=true});
      mk('나무 둘이 함께',k1,[a.id,b.id],1);mk('가을',k1,[a.id],2);mk('다리 밑 아주 긴 글',k2,[],3);mk('라면',k2,[],4);mk('마당',k2,[b.id],5);idxClear();commit();wrGo({page:false,id:null,ep:null,all:true})});
    const cards=()=>win.evaluate(()=>[...document.querySelectorAll('.wrcards .wrcard .wrl')].map(x=>x.textContent)),heads=()=>win.evaluate(()=>[...document.querySelectorAll('.wrgh')].map(x=>[x.querySelector('small').textContent,x.textContent]));
    assert.deepEqual(await cards(),['마당','라면','다리 밑 아주 긴 글','가을','나무 둘이 함께']);
    await win.getByLabel('최근 글부터').click();assert.equal((await cards())[0],'나무 둘이 함께');
    await win.getByLabel('나눠 보기 · 순서').click();await win.locator('.pop').getByText('가나다').click();assert.deepEqual(await cards(),['가을','나무 둘이 함께','다리 밑 아주 긴 글','라면','마당']);
    await win.locator('.wtby').getByLabel('인물별').click();assert.deepEqual((await heads()).map(x=>x[0]),['2','2','2'],'둘이 나오는 글은 둘 다에');assert.deepEqual(await cards(),['가을','나무 둘이 함께','나무 둘이 함께','마당','다리 밑 아주 긴 글','라면']);
    await win.locator('.wrgh').first().click();assert.equal((await cards()).length,4,'묶음 접기');
    await win.locator('.wtby').getByLabel('분류별').click();assert.deepEqual((await heads()).map(x=>x[0]),['2','3']);
    await win.evaluate(()=>{UIP.wtBy='who';wrOpenEp(1);wrNow().tab='wait';wrList()});assert.equal(await win.locator('.wrlist .wrgh').count(),3);
    await win.locator('.wrrow',{hasText:'나무 둘이'}).nth(1).click();assert.equal(await win.locator('.wrpk').count(),1);assert.equal(await win.evaluate(()=>[...document.querySelectorAll('.wrcase')].findIndex(x=>x.classList.contains('on'))),2,'누른 그 줄이 펼쳐짐');
    await win.evaluate(()=>wrGo({page:false,id:null,ep:null,v:'board'}));assert.equal(await win.locator('.dbwait .wrgh').count(),3);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('집필실: 새 글 · « 효과와 끄기 · « 는 장면 가운데 · 목표를 넘기면 거꾸로 차거나 원 밖으로', async()=>{
  const {app,win,problems}=await launch(newHome());const n=s=>win.locator(s).count(),gone=()=>win.waitForFunction(()=>!document.querySelector('.wrswap,.wrsuck'));
  try{
    await on(win);await still(win);await fillUp(win);
    for(const page of [false,true]){
      await win.evaluate(p=>{dotSet({fresh:''});wrGo({id:wrWait()[0].id,ep:null,page:p})},page);await win.evaluate(()=>wrBlank());assert.equal(await n('.wrswap'),1);assert.deepEqual(await texts(win),['']);
      await win.keyboard.type('새');assert.equal(await n('.wrswap'),0);assert.equal((await texts(win))[0],'새','효과 중에 쳐도 글이 들어감');
      await win.evaluate(()=>{dotSet({fresh:'none'});wrBlank()});assert.equal(await n('.wrswap'),0,'끄면 바로')}
    const mid=()=>win.evaluate(()=>{const o=document.querySelector('.wrout').getBoundingClientRect(),t=document.querySelector('.wrta.now').getBoundingClientRect(),s=document.querySelector('.wrscr').getBoundingClientRect();return Math.abs((o.top+o.bottom)/2-(Math.max(t.top,s.top+24)+Math.min(t.bottom,s.bottom-24))/2)});
    await win.evaluate(()=>{const c=cardById(S.episodes[1].cardIds[0]);c.text='긴 줄이 이어진다\n'.repeat(60);wrOpenEp(1);wrLand(wrTas()[0],-1)});await win.waitForTimeout(150);assert.ok(await mid()<2);
    await win.evaluate(()=>{document.querySelector('.wrscr').scrollTop=900});await win.waitForTimeout(100);assert.ok(await mid()<2,'스크롤해도 보이는 만큼의 가운데');
    await win.locator('.wrout').click();assert.equal(await n('.wrsuck'),1);assert.equal(await win.evaluate(()=>S.episodes[1].cardIds.length),1);await gone();
    await win.evaluate(()=>{dotSet({suck:'off'});wrLand(wrTas()[0],0)});await win.locator('.wrout').click();assert.equal(await n('.wrsuck'),0);
    const over=(fill,part,o='')=>win.evaluate(([fill,part,o])=>{dotSet({fill,over:o});UIP.dayGoal=100;WRMX.base=100*part;wrDial();const m=WRMX.m,at=m.up.filter(i=>m.oto[i]);return {o:at.length/m.up.length,x:m.xto.reduce((a,b)=>a+b,0)/m.xto.length,z:m.zto,last:m.oto[m.up[m.up.length-1]],first:m.oto[m.up[0]]}},[fill,part,o]);
    await win.evaluate(()=>wrGo({page:false,id:null,ep:null}));
    let v=await over('out',1);assert.deepEqual([v.o,v.x],[0,0],'딱 채운 것은 그대로');v=await over('out',1.5);assert.ok(Math.abs(v.o-.5)<.01&&v.last===1&&v.first===0&&v.x===0,'가운데부터 거꾸로');
    v=await over('in',1.5);assert.ok(v.o===0&&Math.abs(v.x-.5)<.01&&v.z<1,'원 밖으로');v=await over('in',1.5,'off');assert.deepEqual([v.o,v.x,v.z],[0,0,1]);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('집필실: 쓰던 글 바로 지우기 — 첫 화면 · 원고 · 펼친 글, 소용돌이와 끄기 · 되돌리기', async()=>{
  const {app,win,problems}=await launch(newHome());const n=s=>win.locator(s).count(),gone=()=>win.waitForFunction(()=>!document.querySelector('.wrsuck')),del=()=>win.locator('.wrfoot').getByLabel('지우기'),undo=()=>win.locator('#toast .tundo').click(),has=t=>win.evaluate(t=>S.cards.some(c=>c.text===t),t);
  try{
    await on(win);await still(win);await fillUp(win);
    await win.evaluate(()=>wrGo({page:false,id:null,ep:null}));assert.equal(await del().isDisabled(),true,'빈 칸은 지울 것이 없음');
    await win.evaluate(()=>wrGo({page:false,id:wrWait().find(c=>c.text==='기다림 가').id}));await del().click();assert.equal(await n('.wrsuck'),1);assert.equal(await has('기다림 가'),false);assert.deepEqual(await texts(win),['']);
    await win.locator('.wrta').click();await win.keyboard.type('이어서');assert.deepEqual(await texts(win),['이어서'],'도는 동안에도 씀');assert.equal(await n('.wrsuck'),0,'치기 시작하면 바로 비킴');
    assert.ok(await win.evaluate(()=>S.trash.some(t=>t.data.text==='기다림 가')));
    await win.evaluate(()=>{wrOpenEp(1);wrLand(wrTas()[0],0)});await del().click();assert.deepEqual(await win.evaluate(()=>S.episodes[1].cardIds.map(i=>cardById(i).text)),['장면 둘'],'화의 장면도 묻지 않고 바로');assert.equal(await n('.wrsuck'),1);
    await undo();assert.deepEqual(await win.evaluate(()=>S.episodes[1].cardIds.map(i=>cardById(i).text)),['장면 하나','장면 둘'],'제자리로');await gone();
    await win.locator('.wrlist .wrtabs').getByLabel('기다리는 글',{exact:true}).click();await win.locator('.wrrow',{hasText:'기다림 나'}).click();await win.getByLabel('이 글 지우기').click();assert.equal(await n('.wrsuck'),1);assert.equal(await has('기다림 나'),false);await gone();
    await win.evaluate(()=>{dotSet({whirl:'off'});wrLand(wrTas()[0],0)});await del().click();assert.equal(await n('.wrsuck'),0);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('집필실: 화수 양옆으로 앞 · 다음 화 · 화수를 누르면 다이얼 (끌기 · 휠 · 방향키 · 번호) · 연필을 눌러야 감', async()=>{
  const {app,win,problems}=await launch(newHome());const ep=()=>win.evaluate(()=>S.episodes.findIndex(e=>e.id===wrNow().ep)+1),at=()=>win.evaluate(()=>wdAt()+1);
  try{
    await on(win);await still(win);await fillUp(win);await win.evaluate(()=>wrOpenEp(1));
    assert.equal(await win.locator('.wrnav').isVisible(),false);await win.locator('.wrnum').getByLabel('다음 화 · 3화').click();assert.equal(await ep(),3);await win.locator('.wrnum').getByLabel('앞 화 · 2화').click();assert.equal(await ep(),2);
    await win.getByLabel('2화 · 화 고르기').click();assert.equal(await at(),2);await win.waitForTimeout(400);
    const b=await win.locator('.wrring').boundingBox(),cx=b.x+b.width/2,cy=b.y+b.height/2,R=b.width*.44,go=d=>win.mouse.move(cx+R*Math.sin(d*Math.PI/180),cy-R*Math.cos(d*Math.PI/180));
    await go(0);await win.mouse.down();for(let d=6;d<=90;d+=6)await go(d);await win.mouse.up();assert.equal(await at(),7,'한 칸에 18도');assert.equal(await ep(),2,'돌리기만 해서는 안 감');
    await win.keyboard.press('ArrowRight');assert.equal(await at(),8);await win.keyboard.press('End');assert.equal(await at(),13);
    await go(0);await win.mouse.wheel(0,-80);await win.waitForFunction(()=>wdAt()===10);await win.evaluate(()=>renderAll());assert.equal(await at(),11,'다시 그려도 그대로');
    await win.getByLabel('갈 화 번호').fill('5');assert.equal(await at(),5);await win.getByLabel('5화 쓰기').click();assert.deepEqual([await ep(),await at()],[5,0]);
    await win.getByLabel('5화 · 화 고르기').click();await win.keyboard.press('Escape');assert.deepEqual([await ep(),await at(),await win.evaluate(()=>!!wrNow().page)],[5,0,true]);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('집필실: 질감은 색에 맞추거나 따로 · 남은 글자는 음수까지 · 위젯은 넓은 창에서만 · 글 양옆에서 옮기기 · 메모 · 속도 · 마감', async()=>{
  const {app,win,problems}=await launch(newHome());const tex=()=>win.evaluate(()=>document.documentElement.dataset.tex||''),size=(w,h)=>app.evaluate(({BrowserWindow},[w,h])=>{const b=BrowserWindow.getAllWindows()[0];b.setMinimumSize(300,300);b.setContentSize(w,h)},[w,h]);
  try{
    await on(win);await still(win);await fillUp(win);
    for(const [c,want] of [['sage',''],['hanji','paper'],['parch','paper'],['deco',''],['neon','cyber']]){await win.evaluate(c=>{dotSet({c,tex:''});applySettings()},c);assert.equal(await tex(),want,c)}
    for(const t of ['none','paper','pixel','cyber']){await win.evaluate(t=>{dotSet({c:'sage',tex:t});applySettings();renderAll()},t);assert.equal(await tex(),t==='none'?'':t);assert.ok(await win.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
    await win.evaluate(()=>{dotExit()});assert.equal(await tex(),'','원래 화면에는 질감 없음');await win.evaluate(()=>{dotSet({tex:''});dotEnter()});await still(win);
    const num=(left,n)=>win.evaluate(([left,n])=>{dotSet({view:left?'left':''});UIP.dayGoal=2000;WRMX.base=n;let got;const m=WRMX.m,set=m.set;m.set=function(...a){got=a[0];return set.apply(m,a)};wrDial();m.set=set;return [got,m.to.reduce((a,b)=>a+b,0)>0]},[left,n]);
    assert.deepEqual(await num(true,2760),[-760,true]);assert.deepEqual(await num(true,99999),[-97999,true]);assert.deepEqual(await num(true,500),[1500,true]);await num(false,0);
    await size(1300,860);await win.waitForTimeout(300);assert.equal(await win.locator('.wgbox').first().isVisible(),false,'남는 폭이 없으면 안 나옴');
    await win.evaluate(()=>{document.head.append(h('style',{},'.wgbox{display:grid!important;position:fixed;z-index:5;width:184px}'));wrGo({page:false,id:null,ep:null})});      // 시험하는 모니터가 좁아도 그려 보게
    const spot=()=>win.evaluate(()=>{const r=WS.g.clock.getBoundingClientRect();return [r.left+r.width/2>innerWidth/2,Math.round(r.top)]}),drag=async(dx,dy)=>{const b=await win.locator('.wshg').boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;await win.mouse.move(x,y);await win.mouse.down();await win.mouse.move(x+dx/2,y+dy/2);await win.mouse.move(x+dx,y+dy);await win.mouse.up()};
    const clash=()=>win.evaluate(()=>{const L=WG.map(([k])=>WS.g[k].getBoundingClientRect()).filter(r=>r.width);return L.some((a,i)=>a.top<8||a.bottom>innerHeight||L.some((b,j)=>j>i&&Math.abs(a.left-b.left)<a.width&&a.top<b.bottom&&b.top<a.bottom))});
    await win.evaluate(()=>{['week','speed','due'].forEach(k=>dotSet({[k]:'off'}));WG.forEach(([k])=>WS.g[k].hidden=dotLS()[k]==='off');document.head.append(h('style',{},'.wgbox[hidden]{display:none!important}'));wsPlace()});assert.equal(await clash(),false);
    const p0=await spot();assert.equal(p0[0],false);await drag(0,60);assert.equal(await win.evaluate(()=>WS.focus),null,'끌었을 때는 모래시계가 안 눌림');assert.equal(await clash(),false,'겹치면 밀림');
    await drag(900,10);assert.equal((await spot())[0],true,'오른쪽으로');const p1=await spot();await win.evaluate(()=>renderAll());await win.waitForTimeout(100);assert.deepEqual(await spot(),p1,'다시 그려도 그 자리');
    assert.deepEqual(await win.evaluate(()=>{const W=innerWidth,f=x=>{Object.defineProperty(window,'innerWidth',{value:1800,configurable:true});dotSet({wpos:{clock:[x,80]}});wsPlace();return parseFloat(WS.g.clock.style.left)};const r=[f(-200),f(40)];Object.defineProperty(window,'innerWidth',{value:W,configurable:true});return r}),[104,1512],'가운데 글 자리로는 못 들어감');
    await win.evaluate(()=>{dotSet({wpos:null});wsPlace()});await win.locator('.wshg').click();assert.equal(await win.evaluate(()=>WS.focus.m),25,'그냥 누르면 뒤집힘');
    await win.evaluate(()=>{WS.focus=null;WG.forEach(([k])=>dotSet({[k]:''}));wsSide(document.querySelector('.wrv'))});
    // 화 메모 · 속도 · 마감
    await win.evaluate(()=>wrOpenEp(0));await win.getByLabel('1화 메모').fill('칼의 주인은 형');assert.equal(await win.evaluate(()=>S.episodes[0].memo),'칼의 주인은 형');await win.evaluate(()=>wrOpenEp(1));assert.equal(await win.getByLabel('2화 메모').inputValue(),await win.evaluate(()=>S.episodes[1].memo||''));
    const says=k=>win.evaluate(k=>WS.g[k].innerText,k);
    await win.evaluate(()=>{UIP.dayGoal=WS.day+150;WS.typed=[[Date.now()-6e4,40],[Date.now(),10]];wsType(500);WS.day-=500;wsSpeed()});assert.match(await says('speed'),/^50\s[^]*목표까지 3분/,'붙여 넣은 500자는 속도에서 뺌');
    const due=ms=>win.evaluate(ms=>{const t=new Date(Date.now()+ms-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,16),i=WS.g.due.querySelector('input');i.value=t;i.dispatchEvent(new Event('change'))},ms);
    await due(3*864e5+5.5*36e5);assert.match(await says('due'),/3일 5시간 남았어요/);await due(2.5*36e5);assert.match(await says('due'),/2시간 (29|30)분 남았어요/);await due(-6e4);assert.match(await says('due'),/마감이 지났어요/);
    // 매주: 요일을 여러 개 (주 n회)
    const wk=await win.evaluate(()=>{const id=LIB&&LIB.current||'-',now=new Date(),td=now.getDay(),past=wsIso(new Date(Date.now()-9*6048e5)),hit=()=>wsNext(dotLS().due[id],wsDays(id)),say=()=>WS.g.due.innerText,day=n=>WS.g.due.querySelector(`[data-d="${n}"]`).click(),r={};
      dotSet({due:{[id]:past},dueWk:{[id]:true}});wsDue();r.old=wsDays(id).join()===String(new Date(past).getDay());      // 하루만 되풀이하던 때의 값
      dotSet({due:{[id]:past},dueWk:null});wsDue();for(const n of [1,2,3,4,5])day(n);const t=hit();r.five=/주 5회/.test(say())&&t>now&&t-now<4*864e5&&t.getDay()>0&&t.getDay()<6&&WS.g.due.querySelector('[data-next]').dataset.d===String(t.getDay());
      r.type=WS.g.due.querySelector('input').type;day(6);day(0);r.all=/매일/.test(say())&&hit()-now<=864e5+1e3;
      const i=WS.g.due.querySelector('input');i.value='23:59';i.dispatchEvent(new Event('change'));r.time=hit().getHours()===23&&hit().getDay()===td;
      for(const n of [0,1,2,3,4,5,6])day(n);r.off=!wsDays(id).length&&new Date(dotLS().due[id])>now&&/월 .*일 23:59/.test(say());dotSet({dueWk:null});return r});
    assert.deepEqual(wk,{old:true,five:true,type:'time',all:true,time:true,off:true});
    // 놀이 위젯: 처음엔 꺼져 있고, 켜면 보임 · 딱 맞추기
    const toy=await win.evaluate(async()=>{const r={off:['cat','sheet','dice','gone'].every(k=>WS.g[k].hidden)},v=document.querySelector('.wrv');['cat','sheet','dice','gone'].forEach(k=>dotSet({[k]:'on'}));wsSide(v);
      r.none=!/null|undefined/.test(['cat','sheet','dice','gone'].map(k=>WS.g[k].innerText).join());WS.day=399;wsSheet();const a=WS.g.sheet.innerText;wsGoal(1);r.sheet=/2장째 · 199칸/.test(a)&&/3장째 · 0칸/.test(WS.g.sheet.innerText);
      WS.g.dice.querySelector('button').click();await new Promise(r=>setTimeout(r,900));r.dice=/된다/.test(WS.g.dice.innerText);WS.g.cat.querySelector('button').click();r.cat=/기지개|기다리는|쓰는|조는/.test(WS.g.cat.innerText);
      WS.grid=h('div',{},h('i'),h('b'));const w=WS.g.cat,W=w.offsetWidth,x=innerWidth/2+700,box=[{left:x,right:x+W,top:200,bottom:300}];      // 7px 어긋난 자리 → 줄이 맞음
      r.snap=[...wsSnap(w,'cat',x+7,306,box)].join()===[x,316].join()&&wsSnap(w,'cat',innerWidth-x-W+6,520,box)[0]===innerWidth-x-W;WS.grid=null;
      ['cat','sheet','dice','gone'].forEach(k=>dotSet({[k]:''}));wsSide(v);return r});
    assert.deepEqual(toy,{off:true,none:true,sheet:true,dice:true,cat:true,snap:true});
    await win.evaluate(()=>{dotSet({due:null});wsSide(document.querySelector('.wrv'));UIP.dayGoal=99999;wrGo({page:false,id:null,ep:null})});
    await win.waitForTimeout(50);
    await win.evaluate(()=>document.querySelector('[aria-label="25분 집중하기"]').click());await win.locator('.wrta').click();await win.keyboard.type('다라');await win.evaluate(()=>renderAll());assert.match(await win.evaluate(()=>WS.g.clock.innerText),/2자/);
    const sand=end=>win.evaluate(end=>{WS.focus.end=Date.now()+end*25*6e4;hgDraw();const d=WS.hg.getContext('2d').getImageData(0,0,WS.hg.width,WS.hg.height).data,c=getComputedStyle(WS.hg).getPropertyValue('--d-or').match(/\w\w/g).map(x=>parseInt(x,16)),n=[0,0];for(let i=0;i<d.length;i+=4)if(d[i+3]>200&&Math.abs(d[i]-c[0])+Math.abs(d[i+1]-c[1])+Math.abs(d[i+2]-c[2])<12)n[i/4/WS.hg.width<WS.hg.height/2-12?0:1]++;return n},end),s1=await sand(.95),s2=await sand(.3);assert.ok(s1[0]>s1[1]&&s2[0]<s1[0]&&s2[1]>s1[1],'모래가 위에서 아래로 '+s1+' → '+s2);
    await win.evaluate(()=>{WS.focus.end=Date.now()-1;wsTick()});assert.match(await win.locator('#toast').innerText(),/25분이 지났어요 · 그동안 2자/);assert.equal(await win.locator('.wsbars>span').count(),7);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});

test('집필실: 설정 창의 갈래 · 목표를 채우는 순간 하루 한 번 알림', async()=>{
  const {app,win,problems}=await launch(newHome());const said=()=>win.evaluate(()=>/목표 .*채웠어요/.test(document.querySelector('#toast')?.textContent||''));
  try{
    await on(win);await still(win);await win.getByRole('button',{name:'집필실 설정'}).click();const box=()=>win.evaluate(()=>{const r=document.querySelector('.dpop').getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(Math.round).join()});await win.waitForFunction(()=>!document.querySelector('.dpop').getAnimations().length);const b0=await box();
    for(const t of ['글자','색 · 질감','도트','움직임']){await win.getByRole('tab',{name:t,exact:true}).click();assert.equal(await box(),b0,'창 크기는 그대로');assert.ok(await win.evaluate(()=>{const b=document.querySelector('.dsbody');return b.children.length>0&&b.scrollWidth<=b.clientWidth}),t)}
    await win.getByLabel('설정 닫기').click();assert.equal(await win.locator('.dpop').count(),0);
    await win.evaluate(()=>{wrGo({page:false,id:null,ep:null});UIP.dayGoal=WS.day+4;wrDial()});await win.locator('.wrta').click();await win.keyboard.type('가나다');assert.equal(await said(),false);await win.keyboard.type('라');assert.ok(await said());
    const wipe=()=>win.evaluate(()=>{document.querySelector('#toast').textContent=''});await wipe();await win.keyboard.press('Backspace');await win.keyboard.type('마');assert.equal(await said(),false,'지웠다 다시 써도 한 번만');
    await win.evaluate(()=>{UIP.dayGoal=WS.day+1});await win.keyboard.type('바');assert.ok(await said(),'목표를 올려 다시 채우면 또');await wipe();await win.evaluate(()=>{dotSet({cheer:'off'});UIP.dayGoal=WS.day+1});await win.keyboard.type('사');assert.equal(await said(),false,'끄면 안 알림');
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});
