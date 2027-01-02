// 웹 버전 E2E: tools/build-web.js 로 만든 web-dist/ 를 브라우저로 열고, 가짜 Supabase 를 붙여서
//   로그인 → 작품 올리기 → 다른 브라우저(다른 기기)에서 로그인하면 그 작품이 보이는지 · 고친 게 저절로 넘어가는지
const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright-core');
const {build}=require('../tools/build-web');
const {CLOUD}=require('../storage/cloud');
const {fakeSupabase}=require('../test/fakeSupabase');
const {launch,newHome,close}=require('./helpers');

const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
function serve(dir){
  const srv=http.createServer((req,res)=>{
    let p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';
    const f=path.join(dir,p);if(!f.startsWith(dir)||!fs.existsSync(f)){res.writeHead(404);return res.end()}
    res.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
  });
  return new Promise(ok=>srv.listen(0,'127.0.0.1',()=>ok({srv,url:`http://127.0.0.1:${srv.address().port}/`})));
}
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,DELETE,OPTIONS'};
async function openDevice(browser,url,sb,opts={}){
  const ctx=await browser.newContext(opts);
  await ctx.route(CLOUD.url+'/**',async route=>{
    const r=route.request();
    if(r.method()==='OPTIONS')return route.fulfill({status:204,headers:CORS});
    const res=await sb.fetch(r.url(),{method:r.method(),headers:r.headers(),body:r.postData()});
    route.fulfill({status:res.status,headers:{...CORS,'Content-Type':'application/json'},body:await res.text()});
  });
  const page=await ctx.newPage();
  const problems=[];
  page.on('pageerror',e=>problems.push(e.message));
  page.on('console',m=>{if(m.type()==='error')problems.push(m.text())});
  await page.goto(url);
  return {ctx,page,problems};
}
async function login(page,email='me@x.com',pw='pw'){
  await page.getByPlaceholder('이메일').fill(email);
  await page.getByPlaceholder('비밀번호').fill(pw);
  await page.getByPlaceholder('비밀번호').press('Enter');      // 폰 크기에선 앱의 넓은 화면(min-width) 때문에 누를 자리가 어긋나서 Enter 로
}
const appReady=page=>page.waitForFunction(()=>typeof S==='object'&&S&&Array.isArray(S.cards)&&!document.querySelector('#wgate'),null,{timeout:20000});
async function skipTour(page){
  const skip=page.locator('#modal.on').getByRole('button',{name:'건너뛰기'});
  try{await skip.waitFor({timeout:2000});await skip.click()}catch(e){}
}

test('웹: 로그인 → 올리기 → 다른 기기에서 그대로 · 고친 건 저절로', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    // 회사 PC (넓은 화면)
    const A=await openDevice(browser,url,sb,{viewport:{width:1400,height:900}});
    await A.page.getByPlaceholder('비밀번호').waitFor();
    await login(A.page,'me@x.com','틀림');
    await A.page.getByText('이메일이나 비밀번호가 맞지 않아요').waitFor();
    await login(A.page);
    await appReady(A.page);await skipTour(A.page);
    // 작품 이름을 바꾸고 인물 하나 넣음 (화면 코드가 쓰는 창구로) → 몇 초 뒤 서버로
    await A.page.evaluate(()=>{Repo.novels.rename(LIB.current,'웹에서 쓴 장편');refreshLib();act(()=>{S.characters.push({id:'cw',name:'웹인물',board:{}})})});
    await A.page.evaluate(()=>appShell.sync.now());
    const files=sb.db('u1').files;
    assert.ok(files.has('library.json'));
    assert.match(files.get('library.json').content,/웹에서 쓴 장편/);
    const work=[...files.keys()].find(k=>/^works\/.+\/storyline\.json$/.test(k));
    assert.match(files.get(work).content,/웹인물/);
    assert.equal(files.get(work).device,process.platform==='darwin'?'Mac (웹)':'웹');      // 올린 기기 이름이 남음 (리눅스 브라우저는 그냥 '웹')

    // 폰 (iPhone 크기) 에서 로그인하면 같은 작품
    const B=await openDevice(browser,url,sb,{viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'});
    await login(B.page);
    await appReady(B.page);
    assert.equal(await B.page.evaluate(()=>LIB.novels.find(n=>n.id===LIB.current).name),'웹에서 쓴 장편');
    assert.ok(await B.page.evaluate(()=>S.characters.some(c=>c.name==='웹인물')));

    // 회사에서 더 고치면 → 폰은 다시 볼 때(확인) 저절로 받음
    await A.page.evaluate(()=>{act(()=>{S.characters.push({id:'cw2',name:'두번째',board:{}})})});
    await A.page.evaluate(()=>appShell.sync.now());
    await B.page.evaluate(()=>{window.syncIdle=()=>true;return appShell.sync.check()});
    await B.page.waitForFunction(()=>S.characters.some(c=>c.name==='두번째'),null,{timeout:5000});

    // 설정 → 데이터: 클라우드 줄
    await B.page.evaluate(()=>{UI.setTab='data';showSettings()});
    const box=await B.page.locator('#mbox').innerText();
    assert.match(box,/클라우드 동기화/);assert.match(box,/me@x\.com/);assert.doesNotMatch(box,/GitHub/);
    if(process.env.SHOT)await B.page.screenshot({path:path.join(process.env.SHOT,'web-phone-settings.png')});
    await B.page.evaluate(()=>closeModal());
    // 다시 열면 로그인 없이 바로 (로그인 정보가 남음)
    await B.page.reload();await appReady(B.page);
    assert.ok(await B.page.evaluate(()=>S.characters.some(c=>c.name==='두번째')));

    // 로그아웃하면 이 브라우저의 작품은 지워지고 로그인 화면
    await B.page.evaluate(()=>appShell.sync.cloud.signOut());
    await B.page.getByPlaceholder('비밀번호').waitFor();
    assert.equal(await B.page.evaluate(()=>new Promise(ok=>{const r=indexedDB.open('storyline-web');r.onsuccess=()=>{const q=r.result.transaction('kv').objectStore('kv').count();q.onsuccess=()=>ok(q.result)}})),0);

    assert.deepEqual(A.problems.filter(p=>!/status of 400/.test(p)),[]);      // 400: 일부러 틀린 비밀번호
    assert.deepEqual(B.problems.filter(p=>!/net::ERR_ABORTED/.test(p)),[]);
    if(process.env.SHOT){await A.page.screenshot({path:path.join(process.env.SHOT,'web-pc.png')});await B.page.screenshot({path:path.join(process.env.SHOT,'web-phone-login.png')})}
  }finally{await browser.close();srv.close()}
});

/* 가짜 Supabase 를 진짜 HTTP 서버로: 데스크톱 앱(main.js)은 STORYLINE_CLOUD_URL 로 여기에 붙음 */
function serveFake(sb){
  const srv=http.createServer((req,res)=>{let body='';req.on('data',c=>{body+=c});req.on('end',async()=>{
    const r=await sb.fetch('http://x'+req.url,{method:req.method,headers:req.headers,body:body||undefined});
    res.writeHead(r.status,{'Content-Type':'application/json'});res.end(await r.text());
  })});
  return new Promise(ok=>srv.listen(0,'127.0.0.1',()=>ok({srv,url:`http://127.0.0.1:${srv.address().port}`})));
}

test('데스크톱 앱에서 로그인 → 작품이 서버로 → 웹(폰)에서 보이고, 웹에서 고친 건 앱으로', {timeout:180000}, async()=>{
  const sb=fakeSupabase({key:CLOUD.key});
  const fake=await serveFake(sb);
  const {out}=build();const site=await serve(out);
  const {app,win,problems}=await launch(newHome(),{STORYLINE_CLOUD_URL:fake.url});
  const browser=await chromium.launch();
  try{
    await win.evaluate(()=>{Repo.novels.rename(LIB.current,'집 맥에서 쓴 글');refreshLib();act(()=>{S.characters.push({id:'cd',name:'앱인물',board:{}})})});
    // 설정 → 데이터 → 클라우드 동기화 로그인
    await win.evaluate(()=>{UI.setTab='data';showSettings()});
    await win.locator('#mbox').getByRole('button',{name:'로그인'}).click();
    await win.getByPlaceholder('이메일').fill('me@x.com');
    await win.getByPlaceholder('비밀번호').fill('pw');
    await win.locator('#mbox').getByRole('button',{name:'로그인'}).click();
    await win.locator('#mbox .syncst').filter({hasText:'me@x.com'}).waitFor({timeout:15000});
    const files=sb.db('u1').files;
    assert.match(files.get('library.json').content,/집 맥에서 쓴 글/);
    // 웹(폰)에서 로그인하면 앱에서 쓴 작품
    const W=await openDevice(browser,site.url,sb,{viewport:{width:1200,height:800}});
    await login(W.page);await appReady(W.page);
    assert.equal(await W.page.evaluate(()=>LIB.novels.find(n=>n.id===LIB.current).name),'집 맥에서 쓴 글');
    assert.ok(await W.page.evaluate(()=>S.characters.some(c=>c.name==='앱인물')));
    assert.equal(await W.page.evaluate(()=>UI.noSave),false);      // 받은 작품도 저장됨
    // 웹에서 고치면 → 앱이 확인할 때 저절로 받음 (쓰는 중이 아니면)
    await W.page.evaluate(()=>{act(()=>{S.characters.push({id:'cw',name:'폰에서',board:{}})})});
    await W.page.evaluate(()=>appShell.sync.now());
    await win.evaluate(()=>{window.syncIdle=()=>true;closeModal();return appShell.sync.check()});
    await win.waitForFunction(()=>S.characters.some(c=>c.name==='폰에서'),null,{timeout:10000});
    // 로그아웃해도 앱의 작품은 그대로
    await win.evaluate(()=>appShell.sync.cloud.signOut());
    assert.equal(await win.evaluate(()=>appShell.sync.cloud.info().user),null);
    assert.ok(await win.evaluate(()=>S.characters.some(c=>c.name==='폰에서')));
    assert.deepEqual(problems,[]);
  }finally{await browser.close();await close(app);fake.srv.close();site.srv.close()}
});

test('폰 화면: 쓰기 · 목록 · 새 카드에서 키보드 유지 · 기호 줄 · 새 인물 · 테마', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const P=await openDevice(browser,url,sb,{viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'});
    const p=P.page;
    await login(p);
    await p.locator('#phone .phtop').waitFor({timeout:20000});
    // 큰 화면은 숨고 · 화면 폭이 폰 그대로 (넓은 화면 min-width 가 풀림)
    assert.equal(await p.evaluate(()=>getComputedStyle(document.getElementById('app')).display),'none');
    assert.equal(await p.evaluate(()=>window.innerWidth),390);
    // 이름이 길어도 인물 이름이 먼저 보임 (작품 이름이 먼저 줄어듦)
    const names=await p.evaluate(()=>{Repo.novels.rename(LIB.current,'아주 긴 작품 이름이 들어가면 어떻게 될까 장편 1부');refreshLib();PHONE.w=null;phoneDraw();
      const w=document.querySelector('.phwork').getBoundingClientRect().width,e=document.querySelector('.phent b');return {w,ent:e.scrollWidth<=e.clientWidth+1}});
    assert.ok(names.ent,'인물 이름이 잘리지 않아야 함');assert.ok(names.w<=390*.35,'작품 이름 폭: '+names.w);
    // 위 줄: 작품 › 인물 — 작품을 누르면 작품만, 인물을 누르면 인물 · 설정만
    assert.match(await p.locator('.phent').innerText(),new RegExp(await p.evaluate(()=>charById(ZEN.key).name)));
    await p.locator('.phwork').tap();
    assert.equal(await p.locator('.phsheet .phst').innerText(),'작품');
    assert.equal(await p.locator('.phsheet').getByRole('button',{name:'＋ 새 인물'}).count(),0);
    await p.locator('.phsbg').click({position:{x:5,y:5}});
    // 누르는 곳은 모두 44px 이상 (눌림 움직임이 끝난 뒤에 잼)
    await p.waitForFunction(()=>!document.getAnimations().some(a=>a.playState==='running'&&a.effect&&a.effect.getTiming().iterations!==Infinity));
    const small=await p.evaluate(()=>[...document.querySelectorAll('#phone button')].filter(b=>b.offsetParent).map(b=>b.getBoundingClientRect()).filter(r=>r.height<44).length);
    assert.equal(small,0,'44px 보다 작은 버튼');
    // 새 인물 만들기 → 그 인물의 빈 카드
    await p.locator('.phent').tap();
    assert.equal(await p.locator('.phsheet .phsec',{hasText:'작품'}).count(),0);
    await p.getByRole('button',{name:'＋ 새 인물'}).tap();
    await p.locator('.dlg .dlgin').fill('윤서');await p.locator('.dlg .dlgin').press('Enter');
    await p.locator('.phent',{hasText:'윤서'}).waitFor();
    assert.ok(await p.evaluate(()=>S.characters.some(c=>c.name==='윤서'&&c.id===ZEN.key)));
    // 기호 줄 (괄호는 한 쌍 · 커서는 가운데)
    const ta=p.locator('.phta');
    await ta.tap();await p.evaluate(()=>{document.getElementById('phone').classList.add('kb');window.__ta=document.querySelector('.phta')});      // 키보드가 올라온 것처럼
    await p.locator('.phsyms button',{hasText:'「」'}).tap();
    await p.keyboard.type('밤');
    await p.locator('.phsyms button',{hasText:'⋯'}).tap();
    assert.equal(await ta.inputValue(),'「밤⋯」');
    // 닫는 기호 바로 앞에서 Enter: 기호 밖으로 나가며 줄바꿈 → 되돌려 둠
    await p.keyboard.press('Enter');
    assert.equal(await ta.inputValue(),'「밤⋯」\n');
    await p.keyboard.press('Backspace');
    // 곧은 따옴표는 스마트 따옴표로 (여는 · 닫는)
    await p.keyboard.type(' "응" it\'s');
    assert.equal(await ta.inputValue(),'「밤⋯」 “응” it’s');
    for(let i=0;i<' "응" it\'s'.length;i++)await p.keyboard.press('Backspace');
    await p.keyboard.type('...');assert.equal(await ta.inputValue(),'「밤⋯」…');await p.keyboard.press('Backspace');
    // 편집창은 테마 그대로 (카드 배경 없음) · 분류는 위 줄 칩
    assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.phcard')).backgroundColor),'rgba(0, 0, 0, 0)');
    assert.equal(await p.locator('.phkind').getAttribute('title'),await p.evaluate(()=>kindOf(cardById(PHONE.rid).kind).name));
    // 구분선을 넣고 이어 쓰면 카드가 하나 더 (집중 모드와 같은 규칙)
    await p.keyboard.press('End');
    await p.locator('.phsyms button',{hasText:'구분선'}).tap();
    await p.keyboard.type('둘째 장면');
    assert.deepEqual(await p.evaluate(()=>zUnit(ZEN.ids[ZEN.i]).map(c=>c.text)),['「밤⋯」','둘째 장면']);
    // 기호 줄의 ＋: 새 카드 · 쓰는 칸은 그대로(같은 칸 · 커서도 그대로) → 키보드가 내려가지 않음
    await p.locator('.phsnew').tap();
    assert.equal(await ta.inputValue(),'');
    assert.ok(await p.evaluate(()=>document.querySelector('.phta')===window.__ta&&document.activeElement===window.__ta),'같은 쓰는 칸에 커서가 있어야 함');
    await p.keyboard.type('세 번째');
    // 빈 카드에서 ＋ 를 또 누르면 그 카드 그대로
    await p.locator('.phsnew').tap();assert.equal(await ta.inputValue(),'');
    await p.locator('.phsnew').tap();assert.equal(await p.evaluate(()=>ZEN.ids.length),3);
    // 폰에서는 타이프라이터를 쓰지 않음: 줄이 많아져도 쓰는 칸 위 · 아래에 가운데 맞춤용 여백이 생기지 않음
    await p.keyboard.type(Array.from({length:30},(_,i)=>'줄 '+i).join('\n'));
    assert.equal(await p.evaluate(()=>document.querySelector('.phta').style.paddingTop),'','타이프라이터 여백이 없어야 함');
    // 기호 줄이 잘 먹힘: 누르는 동안은 화면을 안 움직이고(떼면 한 번에) · 옆으로 밀면 넣지 않고 · 눌러 넣으면 커서는 쓰는 칸에 그대로
    {const len0=(await ta.inputValue()).length;
      const st=await p.evaluate(()=>{const b=[...document.querySelectorAll('.phsyms button')].find(x=>x.textContent==='⋯'),r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        const fire=(type,dx)=>{const t=new Touch({identifier:7,target:b,clientX:x+dx,clientY:y});b.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:type==='touchend'?[]:[t],changedTouches:[t]}))};
        fire('touchstart',0);phoneFitViewport();const held={hold:!!PH_HOLD,fit:!!(PH_HOLD&&PH_HOLD.fit)};
        fire('touchmove',-40);fire('touchend',-40);return held});
      assert.ok(st.hold&&st.fit,'누르는 동안 화면 맞추기를 미룸: '+JSON.stringify(st));
      assert.equal((await ta.inputValue()).length,len0,'옆으로 밀면 기호를 넣지 않음');
      await p.waitForFunction(()=>PH_HOLD===null);      // 떼면 미뤄 둔 맞추기를 한 번에
      await p.evaluate(()=>{document.getElementById('phone').classList.add('kb');window.__ta.focus()});      // (시험 화면에는 진짜 키보드가 없어서 맞추기가 '키보드 없음'으로 되돌림 → 다시 올라온 것처럼)
      await p.locator('.phsyms button',{hasText:'⋯'}).tap();
      assert.equal((await ta.inputValue()).length,len0+1);
      assert.ok(await p.evaluate(()=>document.activeElement===window.__ta),'기호를 넣어도 쓰는 칸에 커서가 그대로 (키보드가 안 내려감)')}
    await p.keyboard.press('ControlOrMeta+A');await p.keyboard.press('Backspace');      // 다시 빈 카드로
    // 폰에서 만든 카드들이 보드 한 자리에 겹치지 않음 (PC 에서 볼 때)
    const spots=await p.evaluate(()=>{const B=boardMap(ZEN.key);return cardsOf(ZEN.key).map(c=>B[c.id]&&B[c.id].x+','+B[c.id].y)});
    assert.equal(new Set(spots).size,spots.length,'겹친 자리: '+spots.join(' '));
    // 이전 카드로 넘기면 빈 카드는 정리되고 · 쓰는 칸은 그대로
    await p.evaluate(()=>{phCommit();zenGo(ZEN.i-1)});
    assert.equal(await ta.inputValue(),'세 번째');assert.equal(await p.evaluate(()=>ZEN.ids.length),2);
    // 목록: 큼직한 카드 · 누르면 그 카드로 (키보드는 안 올림)
    await p.evaluate(()=>document.querySelector('.phta').blur());await p.evaluate(()=>document.getElementById('phone').classList.remove('kb'));
    await p.getByRole('button',{name:'카드 목록'}).tap();
    assert.equal(await p.locator('.phli').count(),2);
    assert.ok((await p.locator('.phli').first().boundingBox()).height>=64);
    assert.ok(await p.evaluate(()=>{const c=getComputedStyle(document.querySelector('.phli')).backgroundColor,t=document.createElement('div');t.style.background='var(--panel)';document.body.append(t);const v=getComputedStyle(t).backgroundColor;t.remove();return c===v}),'목록 카드는 테마 판 색');
    await p.locator('.phli .phlb').first().tap();
    assert.match(await p.locator('.phta').inputValue(),/「밤⋯」/);
    assert.notEqual(await p.evaluate(()=>document.activeElement&&document.activeElement.className),'phta');
    // 목록의 ⋯ → 꼭 쓸 것
    await p.getByRole('button',{name:'카드 목록'}).tap();
    await p.locator('.phli .phlmore').first().tap();
    await p.getByRole('button',{name:/꼭 쓸 것으로/}).tap();
    assert.ok(await p.evaluate(()=>cardById(ZEN.ids[0]).star));
    // 목록에서 왼쪽으로 밀면 휴지통 · 되돌리기로 살아남 (★ 를 바꿔도 목록 그대로)
    const before=await p.locator('.phli').count();
    await p.evaluate(()=>{const r=document.querySelectorAll('.phli')[1],b=r.getBoundingClientRect(),y=b.top+b.height/2;
      const t=x=>new Touch({identifier:1,target:r,clientX:x,clientY:y});
      r.dispatchEvent(new TouchEvent('touchstart',{touches:[t(330)],bubbles:true}));
      for(const x of [310,250,150,60])r.dispatchEvent(new TouchEvent('touchmove',{touches:[t(x)],bubbles:true,cancelable:true}));
      r.dispatchEvent(new TouchEvent('touchend',{changedTouches:[t(60)],bubbles:true}))});
    await p.waitForFunction(n=>document.querySelectorAll('.phli').length===n-1,before);
    assert.ok(await p.evaluate(()=>S.trash.some(t=>t.data&&t.data.text==='세 번째')));
    await p.locator('#toast .tundo').click();
    await p.waitForFunction(n=>document.querySelectorAll('.phli').length===n,before);
    // 목록의 ＋ → 바로 쓰기 화면 · 커서
    await p.locator('.phfabl').tap();
    assert.equal(await p.evaluate(()=>document.activeElement===document.querySelector('.phta')),true);
    await p.keyboard.type('목록에서 새로');
    // 테마: 목록 → 메뉴 → 테마
    await p.getByRole('button',{name:'카드 목록'}).tap();
    await p.getByRole('button',{name:'메뉴'}).tap();
    await p.getByRole('button',{name:/^테마/}).tap();
    await p.getByRole('button',{name:'바다'}).tap();
    assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),'ocean');
    // 글꼴: 목록 → 메뉴 → 글자 · 문단 (쓰기 화면 위 줄의 Aa 와 같은 시트)
    await p.getByRole('button',{name:'메뉴'}).tap();
    await p.getByRole('button',{name:/^글자 · 문단/}).tap();
    await p.getByRole('button',{name:'명조'}).tap();
    assert.match(await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--ff')),/Serif|Myungjo|Batang|serif/);
    await p.locator('.phsbg').click({position:{x:5,y:5}});
    // 분류 칩: 쓰기 화면에서 눌러 바꾸기
    await p.locator('.phfabl').tap();
    await p.locator('.phkind').tap();
    const other=await p.evaluate(()=>S.kinds.find(k=>k.id!==cardById(PHONE.rid).kind).name);
    await p.locator('.phsheet').getByRole('button',{name:other}).tap();
    assert.equal(await p.locator('.phkind').getAttribute('title'),other);
    await p.keyboard.type('분류 바꾼 카드');
    await p.getByRole('button',{name:'카드 목록'}).tap();
    // 서버로 올라감
    await p.evaluate(()=>appShell.sync.now());
    const D=sb.db('u1'),work=[...D.files].find(([k])=>/^works\/.+\/storyline\.json$/.test(k))[1].content;
    assert.match(work,/윤서/);assert.match(work,/세 번째/);assert.match(work,/목록에서 새로/);
    assert.match(D.files.get('prefs.json').content,/ocean/);      // 테마는 다른 기기에도
    // PC 화면으로 → 큰 화면 · 다시 폰 화면으로
    await p.getByRole('button',{name:'메뉴'}).tap();
    await p.getByRole('button',{name:/PC 화면으로 보기/}).tap();
    assert.equal(await p.locator('#phone').count(),0);
    assert.notEqual(await p.evaluate(()=>getComputedStyle(document.getElementById('app')).display),'none');
    // 좁은 화면의 PC 화면: '폰 화면으로' 버튼으로 돌아옴 (다시 열어도)
    await p.reload();await p.locator('#tophone').waitFor({timeout:20000});
    assert.equal(await p.evaluate(()=>{const b=document.getElementById('tophone'),r=b.getBoundingClientRect();return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===b}),true,'버튼이 가려지지 않음');
    // 줄여 보이는 만큼 커짐: 화면에 보이는 크기(줄인 배율로 나눈 것)가 44px 이상 — 넓은 화면이 얼마나 펼쳐졌는지(브라우저마다 · 때마다 다름)와 상관없이
    await p.waitForFunction(()=>{const b=document.getElementById('tophone'),z=Math.max(1,window.visualViewport?1/visualViewport.scale:1,innerWidth/screen.width);return b.getBoundingClientRect().height/z>=44},null,{timeout:3000}).catch(async e=>{
      const st=await p.evaluate(()=>{const b=document.getElementById('tophone');return {h:b.getBoundingClientRect().height,tf:b.style.transform,iw:innerWidth,sw:screen.width,vv:window.visualViewport&&visualViewport.scale,dw:document.documentElement.clientWidth}});
      throw new Error('폰 화면으로 버튼이 안 커짐: '+JSON.stringify(st)+' · '+e.message)});
    await p.locator('#tophone').dispatchEvent('click');      // (폰 흉내에서는 넓은 PC 화면 때문에 누를 자리가 어긋나서)
    await p.locator('#phone .phtop').waitFor();
    assert.deepEqual(P.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('서버 백업: 올릴 때 지난 글이 남고 · 고른 시점으로 복구 · 복구 전 상태도 남음', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1300,height:850}});
    const p=A.page;
    await login(p);await appReady(p);await skipTour(p);
    const put=async name=>{await p.evaluate(n=>{act(()=>{S.characters.push({id:'c_'+n,name:n,board:{}})})},name);await p.evaluate(()=>appShell.sync.now())};
    await put('첫째');      // 처음 올림 (지난 글 없음)
    await put('둘째');      // 덮어쓰기 전 글(첫째까지) → 백업
    await put('셋째');      // 1시간 안: 백업 안 쌓임
    const D=sb.db('u1');
    assert.equal(D.versions.length,1);
    assert.match(D.versions[0].content,/첫째/);assert.doesNotMatch(D.versions[0].content,/둘째/);
    sb.later(2*3600e3);
    await put('넷째');      // 1시간 지남 → 셋째까지 들어간 글이 백업
    assert.equal(D.versions.length,2);
    // 설정 → 데이터 → 서버 백업에서 복구 → 가장 오래된 것 (첫째까지)
    await p.evaluate(()=>{UI.setTab='data';showSettings()});
    await p.locator('#mbox').getByRole('button',{name:'서버 백업에서 복구'}).click();
    await p.locator('#mbox').getByRole('button',{name:'이 시점으로 복구'}).nth(1).click();
    await p.locator('.dlg').getByRole('button',{name:'확인'}).click();
    await p.waitForFunction(()=>!S.characters.some(c=>c.name==='둘째'),null,{timeout:10000});
    assert.ok(await p.evaluate(()=>S.characters.some(c=>c.name==='첫째')));
    // 복구 직전 상태(넷째까지)도 서버 백업으로 남음 · 복구한 글이 서버로 올라감
    assert.ok(D.versions.some(v=>/넷째/.test(v.content)));
    await p.evaluate(()=>appShell.sync.now());
    const work=[...D.files].find(([k])=>/^works\/.+\/storyline\.json$/.test(k))[1].content;
    assert.doesNotMatch(work,/둘째/);assert.match(work,/첫째/);
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('PC: 오른쪽 목록의 포스트잇을 누르면 보드에 있는 카드는 보드에서 보여 줌 (따로 안 띄움)', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1400,height:900}});
    const p=A.page;
    await login(p);await appReady(p);await skipTour(p);
    await p.evaluate(()=>{UIP.pico=true;setPoolClosed(false);renderAll()});      // 오른쪽 목록을 작은 포스트잇 아이콘 모양으로 (기본은 글이 보이는 목록)
    const id=await p.evaluate(()=>{const ic=[...document.querySelectorAll('#pool .frico[data-id]')].find(e=>boardMap(UI.sel)[e.dataset.id]);return ic&&ic.dataset.id});
    assert.ok(id,'보드에도 있는 미사용 카드');
    await p.locator(`#pool .frico[data-id="${id}"]`).click();
    await p.waitForTimeout(500);
    assert.equal(await p.locator('.frpk.open').count(),0,'따로 뜬 창이 없어야 함');
    assert.equal(await p.evaluate(()=>SELCARD),id);
    assert.ok(await p.evaluate(i=>document.querySelector(`.kcard.board[data-id="${i}"]`).classList.contains('selc'),id));
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('인터넷이 끊겨도: 한 번 연 브라우저는 앱이 열리고 · 쓴 건 남았다가 다시 연결되면 올라감', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1400,height:900}});
    await login(A.page);await appReady(A.page);await skipTour(A.page);
    await A.page.evaluate(()=>navigator.serviceWorker.ready);      // 앱 파일을 모두 담아 둘 때까지
    await A.ctx.setOffline(true);
    await A.page.reload();await appReady(A.page);
    await A.page.evaluate(()=>{act(()=>{S.characters.push({id:'off',name:'지하철에서',board:{}})});flushWork()});
    await A.page.reload();await appReady(A.page);      // 다시 열어도 (여전히 인터넷 없음) 남아 있음
    assert.ok(await A.page.evaluate(()=>S.characters.some(c=>c.name==='지하철에서')));
    await A.ctx.setOffline(false);
    await A.page.evaluate(()=>appShell.sync.now());
    const work=[...sb.db('u1').files].find(([k])=>/^works\/.+\/storyline\.json$/.test(k))[1].content;
    assert.match(work,/지하철에서/);
    assert.deepEqual(A.problems.filter(p=>!/ERR_INTERNET_DISCONNECTED|Failed to fetch|처음 받기|서버에 연결하지 못했어요/.test(p)),[]);
  }finally{await browser.close();srv.close()}
});

test('같은 브라우저에서 탭을 두 개 열면: 앞 탭은 저장하고 쉼 (두 탭이 서로 덮어쓰지 않게)', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1400,height:900}});
    await login(A.page);await appReady(A.page);await skipTour(A.page);
    await A.page.evaluate(()=>{act(()=>{S.characters.push({id:'t1',name:'첫탭',board:{}})})});      // 저장 전 (0.4초 뒤 저장)
    const B=await A.ctx.newPage();await B.goto(url);await appReady(B);
    assert.ok(await B.evaluate(()=>S.characters.some(c=>c.name==='첫탭')),'앞 탭이 쓰던 게 새 탭에 보임');
    await A.page.getByRole('button',{name:'이 탭에서 쓰기'}).waitFor();
    await B.evaluate(()=>{act(()=>{S.characters.push({id:'t2',name:'둘째탭',board:{}})});flushWork()});
    await A.page.evaluate(()=>{try{act(()=>{S.characters.push({id:'t3',name:'쉬는탭',board:{}})});flushWork()}catch(e){}});      // 쉬는 탭에서 저장해도 덮어쓰지 않음
    await B.reload();await appReady(B);
    const names=await B.evaluate(()=>S.characters.map(c=>c.name));
    assert.ok(names.includes('둘째탭'));assert.ok(!names.includes('쉬는탭'));
    // 앞 탭에서 다시 쓰기 → 뒤 탭이 쉼
    await A.page.getByRole('button',{name:'이 탭에서 쓰기'}).click();await appReady(A.page);
    assert.ok(await A.page.evaluate(()=>S.characters.some(c=>c.name==='둘째탭')));
    await B.getByRole('button',{name:'이 탭에서 쓰기'}).waitFor();
  }finally{await browser.close();srv.close()}
});

test('새 버전을 올리면: 열어 둔 탭에 \'새 버전이 나왔어요\' → 새로고침하면 쓰던 건 그대로', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1400,height:900}});
    await login(A.page);await appReady(A.page);await skipTour(A.page);
    await A.page.evaluate(()=>navigator.serviceWorker.ready);
    await A.page.reload();await appReady(A.page);      // 이제 서비스 워커가 맡은 페이지
    assert.equal(await A.page.locator('#wupd').count(),0);
    fs.appendFileSync(path.join(out,'web/web.css'),'\n/* 새 버전 */\n');      // 배포: 파일이 바뀌어 sw.js 도 바뀜
    const sw=path.join(out,'sw.js');fs.writeFileSync(sw,fs.readFileSync(sw,'utf8').replace(/const VERSION="[^"]+"/,'const VERSION="next"'));
    await A.page.evaluate(()=>{act(()=>{S.characters.push({id:'up',name:'올리기전',board:{}})})});      // 아직 저장 전
    await A.page.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>r.update()));
    await A.page.locator('#wupd').getByRole('button',{name:'새로고침'}).click();
    await A.page.waitForEvent('load');await appReady(A.page);
    assert.ok(await A.page.evaluate(()=>S.characters.some(c=>c.name==='올리기전')));
    assert.match(await A.page.evaluate(()=>fetch('/web/web.css').then(r=>r.text())),/새 버전/);
  }finally{await browser.close();srv.close()}
});

test('터치 화면 보드: 두 손가락으로 벌리면 확대 · 오므리면 축소 · 한 손가락은 이동', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1180,height:820},hasTouch:true});
    await login(A.page);await appReady(A.page);await skipTour(A.page);
    const p=A.page;await p.locator('#top').getByText('구상',{exact:true}).click();
    const box=await p.locator('.bview').boundingBox(),cx=box.x+box.width/2,y=box.y+box.height-68;      // 카드와 도구줄 사이의 빈 곳
    const cdp=await p.context().newCDPSession(p);
    const T=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,yy,id])=>({x,y:yy,id}))});
    const k=()=>p.evaluate(()=>getView(UI.sel).k);
    const k0=await k();
    const pinch=async(from,to)=>{await T('touchStart',[[cx-from,y,0]]);await T('touchMove',[[cx-from-2,y,0]]);await T('touchStart',[[cx-from-2,y,0],[cx+from,y,1]]);
      for(let s=1;s<=8;s++){const d=from+(to-from)*s/8;await T('touchMove',[[cx-d,y,0],[cx+d,y,1]])}await T('touchEnd',[])};
    await pinch(30,90);const k1=await k();assert.ok(k1>k0*2,`확대: ${k0} → ${k1}`);
    await pinch(90,30);const k2=await k();assert.ok(k2<k1*.5,`축소: ${k1} → ${k2}`);
    const x0=await p.evaluate(()=>getView(UI.sel).x);
    await T('touchStart',[[cx,y,5]]);for(let s=1;s<=5;s++)await T('touchMove',[[cx+s*10,y,5]]);await T('touchEnd',[]);
    assert.equal(Math.round(await p.evaluate(()=>getView(UI.sel).x)-x0),50);
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('태블릿 집중 모드: 빗줄기 · 타자기에서 끌면 앞 글을 둘러봄 · 누른 자리에 커서 · 다시 치면 쓰는 자리로 · ✕ 로 닫기', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1180,height:820},hasTouch:true});
    await login(A.page);await appReady(A.page);await skipTour(A.page);
    const p=A.page;await p.locator('#top').getByText('구상',{exact:true}).click();
    const cdp=await p.context().newCDPSession(p);
    const T=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,yy])=>({x,y:yy,id:7}))});
    const drag=async(dx,dy)=>{await T('touchStart',[[590,410]]);for(let s=1;s<=10;s++)await T('touchMove',[[590+dx*s/10,410+dy*s/10]]);await T('touchEnd',[]);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))};      // 끈 만큼 화면을 다시 그린 뒤에 봄
    const st=()=>p.evaluate(()=>({pan:ZV.pan,sel:ZV.ta.selectionStart,len:ZV.ta.value.length,col:ZV.col,py:ZV.py}));
    for(const v of ['rain','type']){
      await p.evaluate(v=>{UIP.zenView=v;if(!ZEN)zenOpen();zenGo(ZEN.ids.length-1)},v);
      await p.locator('#zen .zviz canvas').waitFor();await p.waitForTimeout(100);      // 카드를 그린 뒤 커서를 맞추는 것(0.02초 뒤)이 끝나고 나서
      await p.evaluate(()=>{const t=ZV.ta;t.focus();t.value=Array.from({length:14},(_,i)=>`${i+1}번째 줄 글`).join('\n');t.setSelectionRange(t.value.length,t.value.length);t.dispatchEvent(new Event('input'))});
      await p.waitForTimeout(400);
      const a=await st();assert.equal(a.pan,0);
      if(v==='rain')await drag(-300,0);else await drag(0,300);      // 빗줄기: 왼쪽으로 끌면 오른쪽(앞 줄) · 타자기: 아래로 끌면 위(앞 줄)
      const b=await st();
      assert.ok(b.pan<-2,`${v}: 앞 글 쪽으로 옮겨짐 (pan ${b.pan})`);
      assert.equal(b.sel,a.len,`${v}: 커서는 그대로`);
      if(v==='rain')assert.ok(b.col<a.col-2);else assert.ok(b.py<a.py-2);
      await drag(v==='rain'?-5000:0,v==='rain'?0:5000);      // 맨 앞 글까지만
      assert.equal(Math.round((await st())[v==='rain'?'col':'py']),0,`${v}: 맨 앞에서 멈춤`);
      // 보다가 누른 자리에 커서 (화면은 그대로)
      await p.waitForTimeout(200);
      const at=await p.evaluate(()=>{const q=ZV.pos[5],H=ZV.hit,r=ZV.lay.getBoundingClientRect();
        return ZV.v==='rain'?{x:r.left+H.W/2+(H.col-q[0])*H.P,y:r.top+H.top+q[1]*H.C+H.C*.3}:{x:r.left+H.x0+q[1]+2,y:r.top+H.yc+(q[0]-H.py)*H.lh}});
      const before=await st();
      await p.touchscreen.tap(at.x,at.y);await p.waitForTimeout(200);
      const c=await st();
      assert.equal(c.sel,5,`${v}: 누른 자리에 커서`);
      assert.ok(Math.abs((v==='rain'?c.col-before.col:c.py-before.py))<.01,`${v}: 누를 때 화면은 그대로`);
      await p.keyboard.type('끝');
      assert.equal((await st()).pan,0,`${v}: 다시 치면 쓰는 자리로`);
      assert.equal(await p.evaluate(()=>ZV.ta.value.slice(0,6)),'1번째 줄끝','누른 자리(5번째 글자 뒤)에 써짐');      // 앞 카드의 옅은 글을 누르면 그 카드로 넘어가 누른 자리에 커서
      await drag(v==='rain'?-5000:0,v==='rain'?0:5000);await p.waitForTimeout(200);
      const pc=await p.evaluate(()=>{const s=ZV.sess[0],q=ZV.opos.find(o=>o[2]===s&&o[3]===2),H=ZV.hit,r=ZV.lay.getBoundingClientRect();
        return {id:s.id,want:zvTaIndex(s,2),x:ZV.v==='rain'?r.left+H.W/2+(H.col-q[0])*H.P:r.left+H.x0+q[1]+2,y:ZV.v==='rain'?r.top+H.top+q[1]*H.C+H.C*.3:r.top+H.yc+(q[0]-H.py)*H.lh}});
      await p.touchscreen.tap(pc.x,pc.y);await p.waitForTimeout(300);
      assert.deepEqual(await p.evaluate(()=>[ZEN.ids[ZEN.i],ZV.ta.selectionStart,document.activeElement===ZV.ta]),[pc.id,pc.want,true],`${v}: 앞 카드를 누르면 그 카드 · 그 자리`);
    }
    // 키보드가 없어도 ✕ 로 닫기 · 좁은 화면(세로)에서는 위쪽 막대가 겹치지 않게 두 줄로
    await p.setViewportSize({width:744,height:1133});await p.waitForTimeout(200);
    const ov=await p.evaluate(()=>{const a=document.querySelector('.zinfo').getBoundingClientRect(),b=document.querySelector('.zctl').getBoundingClientRect();return a.right>b.left&&a.bottom>b.top});
    assert.equal(ov,false,'위쪽 막대가 겹치지 않음');
    await p.locator('#zen .zx').tap();await p.waitForTimeout(250);
    assert.equal(await p.evaluate(()=>!!ZEN||!!document.getElementById('zen')),false,'✕ 로 집중 모드 닫힘');
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});
test('집중 모드: 빗줄기 · 타자기의 먹 번짐 · 보기 단추로 바꾸기 · ⋯ 설정 · 쓰는 동안 위쪽 막대가 사라짐 · 폰 타이머', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1280,height:820}});
    await login(A.page);await appReady(A.page);await skipTour(A.page);
    const p=A.page;await p.locator('#top').getByText('구상',{exact:true}).click();
    const mat=await p.evaluate(async()=>{      // 질감: 고르면 보드에 깔리고 그림이 모두 있음 · 고대비에서는 안 깔림
      setSetting('tex','linen');const r=document.documentElement,bg=getComputedStyle(document.querySelector('.bview')).backgroundImage,on=r.dataset.tex;
      const bad=[];for(const n of [...MAT.map(x=>x[0]),'z-sheet','z-cap','z-rail','z-tape']){const i=new Image();i.src=`styles/tex/${n}.webp`;await i.decode().catch(()=>bad.push(n))}
      setSetting('theme','contrast');const hc=r.hasAttribute('data-mat');setSetting('theme','auto');setSetting('tex','');return {on,bg:/linen\.webp/.test(bg),bad,hc,off:r.hasAttribute('data-mat')}});
    assert.deepEqual(mat,{on:'linen',bg:true,bad:[],hc:false,off:false});
    await p.evaluate(()=>{UIP.zenView='ink';UIP.zenInkDir='v';zenOpen();zenNew()});      // 예전 '먹 번짐 · 세로쓰기' 보기 → 빗줄기 + 먹 번짐
    await p.locator('#zen .zviz canvas').waitFor();
    assert.deepEqual(await p.evaluate(()=>[document.getElementById('zen').dataset.zv,UIP.zenInkB]),['rain',5]);
    assert.equal(await p.locator('#zen .zvpick').textContent(),'빗줄기');
    await p.locator('#zen .zvpick').click();assert.equal(await p.locator('.pop .pi').count(),9);await p.locator('.pop .pi',{hasText:'빗줄기'}).click();      // 포스트잇 · 빗줄기 · 타자기 · 증발 · 소용돌이 · 조리개 · 모스 · 별자리
    await p.waitForTimeout(150);
    await p.keyboard.type('먹빛 저녁',{delay:20});await p.waitForTimeout(150);
    assert.equal(await p.evaluate(()=>ZV.ta.value),'먹빛 저녁');
    assert.ok(await p.evaluate(()=>document.getElementById('zen').classList.contains('zvtyping')),'쓰는 동안 위쪽 막대가 사라짐');
    await p.mouse.move(600,300);await p.mouse.move(640,320);await p.waitForTimeout(50);
    assert.ok(!await p.evaluate(()=>document.getElementById('zen').classList.contains('zvtyping')),'마우스를 움직이면 다시');
    // ⋯ 설정: 먹 번짐 끄기 · 켜기 (켜면 '마르는 시간'도) · 글자 크기 (⌘＋ 도)
    await p.locator('#zen .zmore').click();await p.locator('#zen .zset').waitFor();
    const rowN=()=>p.locator('#zen .zset .zcl',{hasText:'마르는 시간'}).count();
    assert.equal(await rowN(),1);
    await p.locator('#zen .zset .zsrow',{has:p.locator('.zcl',{hasText:'먹 번짐'})}).getByRole('button',{name:'끄기'}).click();      // ‘기호 바꾸기’ 줄에도 끄기가 있어서 먹 번짐 줄에서
    assert.equal(await p.evaluate(()=>UIP.zenInkB),0);assert.equal(await rowN(),0);
    await p.locator('#zen .zset').getByRole('button',{name:'진하게'}).click();
    assert.equal(await p.evaluate(()=>UIP.zenInkB),8);assert.equal(await rowN(),1);
    const fs0=await p.evaluate(()=>zvFsGet());
    await p.locator('#zen .zset button[title^="글자 크게"]').click();
    assert.equal(await p.evaluate(()=>zvFsGet()),fs0+2);
    await p.keyboard.press('Escape');assert.equal(await p.locator('#zen .zset').count(),0,'Esc 는 설정 판만 닫음');
    assert.ok(await p.evaluate(()=>!!ZEN));
    await p.keyboard.press('ControlOrMeta+Minus');assert.equal(await p.evaluate(()=>zvFsGet()),fs0);
    // 보기 단추: 이름을 누르면 여덟 가지가 펼쳐지고, 고르면 바로 그 보기 (먹 번짐은 타자기에도 그대로)
    await p.locator('#zen .zvpick').click();await p.locator('.pop .pi',{hasText:'타자기'}).click();
    await p.waitForFunction(()=>UIP.zenView==='type'&&ZV&&ZV.v==='type');
    await p.keyboard.type('글',{delay:20});await p.waitForTimeout(100);
    assert.deepEqual(A.problems,[]);
    // 폰: 메뉴의 타이머 → 위 줄에 남은 시간
    const P=await openDevice(browser,url,sb,{viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const q=P.page;await login(q);await q.locator('#phone .phtop').waitFor({timeout:20000});
    assert.equal(await q.locator('#phone .phtm').isVisible(),false);
    await q.getByRole('button',{name:'카드 목록'}).tap();await q.getByRole('button',{name:'메뉴'}).tap();await q.getByRole('button',{name:/타이머/}).tap();
    await q.locator('.phsheet').getByRole('button',{name:'10분'}).waitFor();
    await q.locator('.phsheet').getByRole('button',{name:'10분'}).tap();
    await q.locator('.phli').first().tap();await q.locator('#phone .phtm').waitFor();      // 쓰기 화면 위 줄에 남은 시간
    assert.match(await q.locator('#phone .phtm').innerText(),/(10:00|09:5\d)/);
    await q.evaluate(()=>{PHONE.timer.end=Date.now()-1;phTimerTick()});
    assert.equal(await q.locator('#phone .phtm').isVisible(),false,'끝나면 사라짐');
    assert.deepEqual(P.problems,[]);
  }finally{await browser.close();srv.close()}
});
test('폰: 뒤로가기 · Esc 는 한 단계씩 (시트 → 목록 → 쓰기, 앱 밖으로 안 나감) · 빈 이름은 창을 닫지 않고 알림 · 긴 이름 · 조사', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const P=await openDevice(browser,url,sb,{viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const p=P.page;
    await login(p);
    await p.locator('#phone .phtop').waitFor({timeout:20000});
    const where=()=>p.evaluate(()=>({view:PHONE.view,sheet:!!PHONE.sheet,url:location.href}));
    const start=await where();
    // 쓰기 → 목록 → 시트, 뒤로가기 두 번이면 쓰기 화면으로 (주소는 그대로 · 앱 안)
    await p.getByRole('button',{name:'카드 목록'}).tap();
    await p.locator('.phls').waitFor();
    await p.locator('.phtop').getByRole('button',{name:'메뉴'}).tap();
    await p.locator('.phsheet').waitFor();
    await p.waitForTimeout(50);
    await p.goBack({waitUntil:'commit'}).catch(()=>{});
    await p.waitForFunction(()=>!PHONE.sheet);
    assert.deepEqual(await where(),{...start,view:'list'},'뒤로가기: 시트만 닫힘');
    await p.waitForTimeout(50);
    await p.goBack({waitUntil:'commit'}).catch(()=>{});
    await p.waitForFunction(()=>PHONE.view==='write');
    assert.equal((await where()).url,start.url,'뒤로가기: 목록에서 쓰기 화면으로 (앱 밖으로 안 나감)');
    await p.locator('.phta').waitFor();
    // 화면 단추로 닫으면 넣어 둔 기록도 거둠 → 다음 뒤로가기가 헛돌지 않음
    const len0=await p.evaluate(()=>history.length);
    await p.getByRole('button',{name:'카드 목록'}).tap();await p.locator('.phls').waitFor();await p.waitForTimeout(50);
    await p.locator('.phli .phlb').first().tap();await p.locator('.phta').waitFor();await p.waitForTimeout(100);
    assert.equal(await p.evaluate(()=>PHONE.hist),false,'목록에서 카드를 열면 기록 칸을 거둠');
    // Esc: 시트 → 목록 → 쓰기
    await p.getByRole('button',{name:'카드 목록'}).tap();await p.locator('.phls').waitFor();
    await p.locator('.phtop').getByRole('button',{name:'메뉴'}).tap();await p.locator('.phsheet').waitFor();
    await p.keyboard.press('Escape');
    assert.deepEqual(await p.evaluate(()=>[PHONE.view,!!PHONE.sheet]),['list',false]);
    await p.keyboard.press('Escape');
    await p.waitForFunction(()=>PHONE.view==='write');
    await p.waitForTimeout(100);
    assert.ok(await p.evaluate(l=>history.length<=l+2&&!PHONE.hist,len0),'다 닫으면 남은 기록 칸 없음');
    // 새 인물: 이름을 비워 두고 확인 → 창은 그대로 · 안내 문구 · 취소하면 조용히 닫힘
    await p.locator('.phent').tap();
    await p.getByRole('button',{name:'＋ 새 인물'}).tap();
    await p.locator('.dlg .dlgin').waitFor();
    await p.locator('.dlg').getByRole('button',{name:'확인'}).tap();
    assert.equal(await p.locator('.dlg .dlgerr').innerText(),'이름을 입력해 주세요');
    assert.equal(await p.locator('.dlg .dlgin').getAttribute('aria-invalid'),'true');
    await p.locator('.dlg .dlgin').fill('아주 아주 긴 이름을 가진 등장인물 하나 둘 셋 넷 다섯 여섯 일곱');
    assert.equal(await p.locator('.dlg .dlgerr').innerText(),'','쓰기 시작하면 안내는 사라짐');
    await p.locator('.dlg .dlgin').press('Enter');
    await p.locator('.dlg').waitFor({state:'detached'});
    assert.match(await p.locator('#toast').innerText(),/일곱’을 만들었어요/,'받침 있으면 을');
    // 긴 이름: ‘이름 바꾸기’ 줄은 이름만 줄임표로 · '이름 바꾸기'는 다 보임
    await p.locator('.phent').tap();
    const rn=p.locator('.phsheet .phrow.phadd',{hasText:'이름 바꾸기'});
    const fit=await rn.evaluate(b=>{const n=b.querySelector('.phl'),t=b.querySelector('.phl0'),r=b.getBoundingClientRect(),tr=t.getBoundingClientRect();return {cut:n.scrollWidth>n.clientWidth,inside:tr.right<=r.right+1}});
    assert.ok(fit.cut&&fit.inside,`긴 이름은 줄고 '이름 바꾸기'는 보임 ${JSON.stringify(fit)}`);
    await rn.tap();
    await p.locator('.dlg .dlgin').fill('하나');await p.locator('.dlg .dlgin').press('Enter');
    await p.locator('.phent',{hasText:'하나'}).waitFor();
    assert.deepEqual(P.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('폰: 가로로 들어도 폰 화면 · 카드 찾기 · 인터넷이 끊기면 위 줄에 표시', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const P=await openDevice(browser,url,sb,{viewport:{width:844,height:390},isMobile:true,hasTouch:true});
    const p=P.page;await login(p);await p.locator('#phone .phtop').waitFor({timeout:20000});      // 가로(844px)여도 폰 화면
    await p.getByRole('button',{name:'카드 목록'}).tap();
    const all=await p.locator('.phlw').count();assert.ok(all>=6);
    await p.locator('.phq').fill('봉투');
    assert.equal(await p.locator('.phlw:not([hidden])').count(),1);
    assert.match(await p.locator('.phlh').innerText(),/1장 찾음/);
    await p.locator('.phq').fill('');assert.equal(await p.locator('.phlw:not([hidden])').count(),all);
    // 모든 카드에서 찾기 → 누르면 그 인물의 그 카드
    await p.getByRole('button',{name:'메뉴'}).tap();await p.getByRole('button',{name:/모든 카드에서 찾기/}).tap();
    await p.locator('.phsheet .phq').fill('양동이');await p.locator('.phfh').first().tap();
    assert.match(await p.evaluate(()=>PHONE.ta.value),/양동이/);
    await p.getByRole('button',{name:'카드 목록'}).tap();
    assert.equal(await p.locator('.phsync').isVisible(),false);
    await P.ctx.setOffline(true);
    await p.locator('.phsync',{hasText:'오프라인'}).waitFor();
    await P.ctx.setOffline(false);
    await p.locator('.phsync').waitFor({state:'hidden'});
    assert.deepEqual(P.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('폰: 글자 · 문단 보기 (Aa) — 글자 크기 · 들여쓰기 · 한 줄 띄우기 · 공백 포함 글자 수 · 다시 열어도 그대로', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const P=await openDevice(browser,url,sb,{viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const p=P.page;await login(p);await p.locator('#phone .phtop').waitFor({timeout:20000});
    await p.getByRole('button',{name:'글자 · 문단 보기'}).tap();
    await p.locator('.phsheet .phst',{hasText:'글자 · 문단'}).waitFor();
    assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.phsbg')).backgroundColor),'rgba(0, 0, 0, 0)','뒤의 글이 보이게 어둡게 덮지 않음');
    assert.doesNotMatch(await p.locator('.phsheet').innerText(),/null|undefined/);
    for(let i=0;i<3;i++)await p.getByRole('button',{name:'크게'}).tap();
    assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.phta')).fontSize),'22px');
    await p.locator('.phsheet button',{hasText:'들여쓰기'}).tap();
    await p.locator('.phsheet button',{hasText:'공백 포함'}).tap();
    await p.locator('.phsbg').click({position:{x:5,y:5}});
    // 새 카드: 들여쓰기면 첫 문단도 한 칸 · Enter 마다 다음 줄 앞에 한 칸 — 쓰는 칸에서만 (카드에 저장되는 글에는 빈칸 없음)
    await p.getByRole('button',{name:'새 카드'}).first().tap();
    await p.keyboard.type('비가 온다');await p.keyboard.press('Enter');await p.keyboard.type('우산');
    assert.equal(await p.locator('.phta').inputValue(),'　비가 온다\n　우산');
    assert.equal(await p.evaluate(()=>cardById(PHONE.rid).text),'비가 온다\n우산','저장되는 글에는 들여쓰기 칸이 없음');
    // 문단 맨 앞에서 지우기 → 칸이 아니라 앞 줄과 합침 · 다시 Enter 하면 그대로
    for(let i=0;i<2;i++)await p.keyboard.press('ArrowLeft');
    await p.keyboard.press('Backspace');
    assert.equal(await p.locator('.phta').inputValue(),'　비가 온다우산');
    await p.keyboard.press('Enter');
    assert.equal(await p.locator('.phta').inputValue(),'　비가 온다\n　우산');
    await p.keyboard.press('End');
    // 붙여 넣은 여러 문단도 앞에 한 칸
    await p.evaluate(()=>{const t=PHONE.ta;t.setRangeText('\n가\n나',t.value.length,t.value.length,'end');t.dispatchEvent(new Event('input'))});
    assert.equal(await p.locator('.phta').inputValue(),'　비가 온다\n　우산\n　가\n　나');
    assert.equal(await p.evaluate(()=>cardById(PHONE.rid).text),'비가 온다\n우산\n가\n나');
    await p.evaluate(()=>{const t=PHONE.ta;t.value='　비가 온다\n　우산';t.dispatchEvent(new Event('input'))});
    assert.match(await p.locator('.phpos').innerText(),/· 7자\s*오늘 \+6$/,'공백 포함 (들여쓰기는 빼고) · 오늘 쓴 글자 수 (공백 빼고)');
    // 폰에서는 타이프라이터 · 위 글 흐리게를 쓰지 않음: 키보드가 올라와 있어도 글이 흐려지지 않고, Aa 에도 그 설정이 없음
    await p.evaluate(()=>PHONE.el.classList.add('kb'));
    assert.equal(await p.evaluate(()=>{const c=getComputedStyle(document.querySelector('.phta'));return c.maskImage||c.webkitMaskImage||'none'}),'none');
    await p.evaluate(()=>PHONE.el.classList.remove('kb'));
    // 어두운 테마: 브라우저에도 어둡다고 알림 (iPhone 키보드 · 스크롤 막대) · 폰 브라우저 막대 색은 앱 바탕색
    const cs=t=>p.evaluate(t=>{setSetting('theme',t);return [getComputedStyle(document.documentElement).colorScheme,document.querySelector('meta[name=theme-color]').content]},t);
    assert.deepEqual(await cs('nord'),['dark','#2e3440']);
    assert.equal((await cs('light'))[0],'light');
    await cs('auto');
    await p.evaluate(()=>phSetView('goal',3000));
    assert.match(await p.locator('.phpos').innerText(),/오늘 \+6 \/ 3,000$/,'오늘 목표');
    await p.evaluate(()=>phSetView('goal',0));
    // 한 줄 띄우기로 바꾸면 쓰는 칸의 들여쓰기 칸도 사라짐 · '지금 카드 글에도' → 문단 사이에 빈 줄
    await p.getByRole('button',{name:'글자 · 문단 보기'}).tap();
    await p.locator('.phsheet button',{hasText:'한 줄 띄우기'}).tap();
    await p.locator('.phsheet button',{hasText:'지금 카드 글에도 한 줄 띄우기'}).tap();
    assert.equal(await p.evaluate(()=>cardById(PHONE.rid).text),'비가 온다\n\n우산');
    // 다시 열어도 (이 폰에 저장) · 마지막으로 보던 카드 그대로
    const back=await p.evaluate(()=>{if(ZEN.i>0)zenGo(ZEN.i-1);return PHONE.rid});
    await p.waitForTimeout(400);      // 보기 상태는 잠깐 모아서 저장
    await p.reload();await p.locator('#phone .phtop').waitFor({timeout:20000});
    assert.equal(await p.evaluate(()=>PHONE.rid),back,'다시 열면 마지막으로 보던 카드');
    assert.deepEqual(await p.evaluate(()=>[JSON.parse(localStorage.getItem('sl-phview')).para,UIP.ph]),['gap',undefined],'글자 · 문단 보기는 작품이 아니라 이 폰에');
    assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.phta')).fontSize),'22px');
    assert.equal(await p.evaluate(()=>phView().para),'gap');
    // 바꾸자마자(0.3초 안) 동기화가 이 작품을 다시 읽어도 방금 바꾼 설정이 그대로
    assert.equal(await p.evaluate(()=>{UIP.zt='l';saveUIP();onSyncResult({ok:true,pulled:['prefs.json'],merged:[],conflicts:[]});return UIP.zt}),'l');
    // 쓰는 화면에서 두 손가락으로 벌리면 글자가 커짐 (화면 전체는 확대되지 않음 · 카드도 안 넘어감)
    const i0=await p.evaluate(()=>ZEN.i),cdp=await P.ctx.newCDPSession(p),pts=d=>[{x:195-d/2,y:300,id:1},{x:195+d/2,y:300,id:2}];
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pts(100)});
    for(let i=1;i<=6;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pts(100+i*10)});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const z=await p.evaluate(()=>({fs:phView().fs,scale:visualViewport.scale,i:ZEN.i}));
    assert.ok(z.fs>22&&z.fs<=28,'벌린 뒤 글자 크기: '+z.fs);assert.equal(z.scale,1);assert.equal(z.i,i0);
    // 창을 닫는 순간 끝나지 않은 저장은 localStorage 에 바로 적어 둠 → 다 끝나면 지움 → 남아 있으면 다음에 열 때 다시 넣음
    const J='storyline-web-pending';
    const k=await p.evaluate(J=>{dispatchEvent(new Event('pagehide'));UIP.jt='l';saveUIPNow(true);dispatchEvent(new Event('pageshow'));
      const j=JSON.parse(localStorage.getItem(J)||'[]'),e=j.find(([,v])=>typeof v==='string'&&v.includes('"jt":"l"'));return e&&e[0]},J);
    assert.ok(k,'닫는 순간의 보기 설정이 적혀 있음');
    await p.waitForFunction(J=>localStorage.getItem(J)===null,J,{timeout:3000});
    const cut=await p.evaluate(k=>JSON.stringify([[k,JSON.stringify(Object.assign({},UIP,{jt:'s'}))]]),k);      // 저장이 끊긴 것처럼: 다음에 열 때 앱보다 먼저 적어 둠
    await P.ctx.addInitScript(([J,cut])=>{if(!sessionStorage.getItem('cut-done')){sessionStorage.setItem('cut-done','1');localStorage.setItem(J,cut)}},[J,cut]);
    await p.reload();await p.locator('#phone .phtop').waitFor({timeout:20000});
    assert.equal(await p.evaluate(()=>UIP.jt),'s','다시 열 때 끊긴 저장을 넣음');
    assert.equal(await p.evaluate(J=>new Promise(ok=>setTimeout(()=>ok(localStorage.getItem(J)),500)),J),null);
    assert.deepEqual(P.problems,[]);
  }finally{await browser.close();srv.close()}
});
test('창 1100px(앱 최소 크기)에서 구상 보드를 열면 맞춤이 너무 작게(15%) 잡히지 않음', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1100,height:700}});
    await login(A.page);await appReady(A.page);await skipTour(A.page);
    await A.page.locator('#top').getByText('전체',{exact:true}).click();
    await A.page.locator('#top').getByText('구상',{exact:true}).click();      // 옆 패널 폭이 바뀌는 중에 맞춤을 계산하던 것
    await A.page.waitForFunction(()=>getView(UI.sel).k>.5,null,{timeout:3000});
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('작품 서재: 새 작품 · 초성으로 찾기 · 고정 · 표지 · ⌘O 빠른 전환 · 다른 기기에도 고정과 숫자', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1400,height:900}});
    const p=A.page;
    await login(p);await appReady(p);await skipTour(p);
    const make=async name=>{await p.evaluate(()=>showShelf());await p.locator('.wsnew').click();await p.locator('.dlgin').fill(name);await p.keyboard.press('Enter');
      await p.waitForFunction(n=>workName()===n,name)};
    await make('붉은 실');await make('소금의 왕');
    await p.evaluate(()=>{act(()=>{S.characters.push(newChar('하린'))});saveNow()});      // 숫자는 저장할 때 목록에 적힘
    await p.evaluate(()=>showShelf());
    assert.equal(await p.locator('.wt.cur .wnm').textContent(),'소금의 왕');
    // 초성 찾기 → Enter 로 열기
    await p.locator('.wsq').fill('ㅂㅇㅅ');
    assert.deepEqual(await p.locator('.wt .wnm').allTextContents(),['붉은 실']);
    assert.equal(await p.locator('.wt .wnm mark').count(),3);
    await p.keyboard.press('Enter');
    await p.waitForFunction(()=>workName()==='붉은 실'&&!document.querySelector('.wshelf'));
    // ⋯ → 고정 · 표지
    await p.evaluate(()=>showShelf());
    const tile=p.locator('.wt',{has:p.locator('.wnm',{hasText:'소금의 왕'})});
    await tile.hover();await tile.locator('.wmore').click();
    await p.locator('.pop .pi',{hasText:/^고정$/}).click();
    assert.equal(await p.locator('.wssec').first().textContent(),'고정1');
    await tile.hover();await tile.locator('.wmore').click();await p.locator('.pop .pi',{hasText:'표지 색 바꾸기'}).click();
    await p.locator('.cvsw[style*="#d1617a"]').click();
    assert.equal(await tile.evaluate(e=>e.style.getPropertyValue('--c')),'#d1617a');
    assert.match(await tile.locator('.wst').textContent(),/인물 \d+카드 \d+/);
    await p.keyboard.press('Escape');assert.equal(await p.locator('.wshelf').count(),0);
    // 작품 메뉴: 고정한 작품이 맨 위 · 모든 작품 보기
    await p.locator('.workbtn').click();
    assert.equal(await p.locator('.pop .ptitle').first().textContent(),'고정');
    await p.keyboard.press('Escape');
    // ⌘O 빠른 전환: 초성 + Enter
    await p.keyboard.press('Control+o');await p.keyboard.type('ㅅㄱ');
    assert.equal(await p.locator('.qsw .sr').count(),1);
    await p.keyboard.press('Enter');await p.waitForFunction(()=>workName()==='소금의 왕');
    await p.evaluate(()=>appShell.sync.now());
    // 다른 기기: 고정 · 표지 · 숫자가 그대로
    const B=await openDevice(browser,url,sb,{viewport:{width:1400,height:900}});
    await login(B.page);await appReady(B.page);await skipTour(B.page);
    const n=await B.page.evaluate(()=>{refreshLib();return LIB.novels.find(x=>x.name==='소금의 왕')});
    assert.equal(n.pin,true);assert.equal(n.cover,'#d1617a');assert.ok(n.stats&&n.stats.p===1,'숫자: '+JSON.stringify(n.stats));
    assert.deepEqual(A.problems,[]);assert.deepEqual(B.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('폰: 작품 시트 — 찾기 · 고정 · 작품 바꾸기', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const P=await openDevice(browser,url,sb,{viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const p=P.page;
    await login(p);await appReady(p);await p.locator('#phone .phtop').waitFor();
    await p.evaluate(()=>{const id=Repo.novels.create('검은 우산');Repo.novels.meta(id,{pin:true});refreshLib()});
    await p.locator('.phwork').tap();
    assert.equal(await p.locator('.phshelf .phsec').first().textContent(),'고정');
    await p.locator('.phwq').fill('ㄱㅇ');
    assert.deepEqual(await p.locator('.phwr .phwt b').allTextContents(),['검은 우산']);
    await p.locator('.phwr .phwo').first().tap();
    await p.waitForFunction(()=>workName()==='검은 우산'&&!document.querySelector('.phshelf'));
    await p.locator('.phwork').tap();await p.locator('.phwq').fill('');
    const row=p.locator('.phwr',{has:p.locator('b',{hasText:'검은 우산'})});
    await row.locator('.phwm').tap();await p.locator('.phrow',{hasText:'고정 풀기'}).tap();
    assert.equal(await p.evaluate(()=>{refreshLib();return !!LIB.novels.find(n=>n.name==='검은 우산').pin}),false);
    assert.deepEqual(P.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('웹: claude.ai 커넥터가 서버 제안함에 넣은 제안이 지금 작품에 들어오고 서버에서 지워짐', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1400,height:900}});
    await A.page.getByPlaceholder('비밀번호').waitFor();
    await login(A.page);await appReady(A.page);await skipTour(A.page);
    const work=await A.page.evaluate(()=>LIB.current);
    sb.inbox('u1','다른작품',[{type:'card',text:'다른 작품 제안'}]);
    sb.inbox('u1',work,[{type:'card',text:'원격 제안 장면'},{type:'wiki',title:'원격 정리',body:'- 하나'}],'폰에서');
    // 1분마다 확인하는 걸 당겨서 · 방금 입력(로그인 · 둘러보기 건너뛰기)했으면 15초 쉬고 들어옴 (글 쓰는 중에 화면이 바뀌지 않게)
    await A.page.waitForFunction(()=>{if(S.cards.some(c=>c.kind==='claude'&&c.text==='원격 제안 장면')&&S.wiki.some(r=>r.title==='원격 정리'))return true;appShell.sync.check();return false},null,{timeout:40000,polling:2000});
    await new Promise(r=>setTimeout(r,500));      // 지우기 요청이 끝날 때까지
    assert.deepEqual(sb.db('u1').inbox.map(r=>r.work),['다른작품']);      // 지금 작품 것만 받아서 지움 · 다른 작품 것은 남김
    assert.equal(await A.page.evaluate(()=>S.cards.some(c=>c.text==='다른 작품 제안')),false);
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('집중 모드 잠수: 소용돌이에서만 · 이번 세션에 쓴 만큼 블루홀 속으로 · 내려다보기 · 올려다보기 · 바탕에 맞춘 글자색 · 바닥 200m', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  const shot=process.env.ZEN_DIVE_SHOTS;      // 화면을 눈으로 볼 때: 사진을 남길 폴더
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1200,height:800}});
    const p=A.page;
    await login(p);await appReady(p);await skipTour(p);
    await p.locator('#top').getByText('구상',{exact:true}).click();
    await p.evaluate(()=>{UIP.zenView='spiral';UIP.zenTide={on:true,kind:'dive',sgoal:120};zenOpen();zenNew()});      // 목표 120 = 새 카드 한 장(50) + 70자
    await p.locator('#zen .zdive canvas').waitFor();
    assert.equal(await p.locator('#zen .ztb .zti').textContent(),'잠수');
    await p.waitForFunction(()=>document.activeElement&&document.activeElement.classList.contains('zta'));
    const line='비가 오는 밤이었다 그는 우산을 접고 골목으로 들어섰다 ';
    for(const ch of line.repeat(2))await p.keyboard.insertText(ch);
    await p.waitForTimeout(250);
    assert.ok(await p.evaluate(()=>ZD.v>0),'쓰는 동안 가라앉는 중');
    assert.equal(await p.evaluate(()=>zDiveProg()),50+46,'이번 세션: 새 카드 한 장 50 + 공백 뺀 글자');
    if(shot)await p.screenshot({path:shot+'/dive-sinking.png'});
    for(const ch of line.repeat(2))await p.keyboard.insertText(ch);
    await p.waitForFunction(()=>ZD.f>1.05,null,{timeout:8000});
    assert.match(await p.locator('#zen .zdepth').textContent(),/^− 2\d\dm$/,'바닥 200m 를 넘김');
    assert.match(await p.locator('#toast').textContent(),/바닥 200m/);
    assert.ok(await p.evaluate(()=>ZEN.el.classList.contains('zdeep')),'깊으면 어두운 바탕');
    assert.equal(await p.evaluate(()=>ZV.ink),'#e4edf4','글자는 밝게');
    const corner=await p.evaluate(()=>{const c=ZEN.el.querySelector('.zdive canvas'),d=c.getContext('2d').getImageData(1,1,1,1).data;return (.2126*d[0]+.7152*d[1]+.0722*d[2])/255});
    assert.ok(corner<.3,`깊을 때 화면 구석으로 밝은 바다가 비치지 않음 (${corner.toFixed(2)})`);
    if(shot)await p.screenshot({path:shot+'/dive-abyss.png'});
    // 올려다보기: 깊으면 빛이 작아짐(밝은 글자) · 수면 가까이면 밝은 수면이 가득(어두운 글자)
    await p.mouse.move(300,300);await p.mouse.move(330,330);
    await p.locator('#zen .ztb').click();
    await p.locator('.pop .pi',{hasText:'올려다보기'}).click();
    assert.equal(await p.evaluate(()=>zDiveView()),'up');
    await p.waitForTimeout(300);
    assert.ok(await p.evaluate(()=>ZEN.el.classList.contains('zdeep')),'올려다보기 · 깊으면 밝은 글자');
    if(shot)await p.screenshot({path:shot+'/up-deep.png'});
    await p.evaluate(()=>zTideSet({sgoal:zDiveProg()*40}));      // 목표를 크게 → 수면 가까이로 떠오름
    await p.waitForFunction(()=>ZD.f<.03&&ZEN.el.classList.contains('zlight'),null,{timeout:8000});
    assert.equal(await p.evaluate(()=>ZV.ink),'#1b1e24','밝은 수면 아래에서는 어두운 글자');
    if(shot){
      await p.screenshot({path:shot+'/up-surface.png'});
      const at=async(f,v,name)=>{await p.evaluate(([f,v])=>{UIP.zenTide.dview=v;zTideSet({sgoal:Math.round(zDiveProg()/f)})},[f,v]);await p.waitForTimeout(4500);await p.screenshot({path:shot+'/'+name+'.png'})};
      await at(.3,'up','up-60');await at(.8,'up','up-160');
      await at(.03,'down','down-surface');await at(.3,'down','down-60');await at(.8,'down','down-160');await at(1.3,'down','down-260');
    }
    // 다른 보기는 늘 밀물 (잠수를 고를 수 없음)
    await p.evaluate(()=>zvSet('type'));
    await p.waitForFunction(()=>!!ZEN.el.querySelector('.ztide')&&!ZEN.el.querySelector('.zdive')&&!ZEN.el.classList.contains('zdeep'));
    assert.equal(await p.locator('#zen .ztb .zti').textContent(),'밀물');
    await p.mouse.move(300,300);await p.mouse.move(330,330);
    await p.locator('#zen .ztb').click();
    assert.equal(await p.locator('.pop .pi',{hasText:'잠수'}).count(),0,'타자기에서는 잠수가 메뉴에 없음');
    await p.keyboard.press('Escape');
    // 소용돌이로 돌아오면 다시 잠수 · 메뉴에서 밀물로 바꾸기
    await p.evaluate(()=>zvSet('spiral'));
    await p.locator('#zen .zdive canvas').waitFor();
    await p.mouse.move(300,300);await p.mouse.move(330,330);
    await p.locator('#zen .ztb').click();
    await p.locator('.pop .pi',{hasText:'밀물'}).first().click();
    await p.waitForFunction(()=>!!ZEN.el.querySelector('.ztide')&&!ZEN.el.querySelector('.zdive'));
    assert.equal(await p.locator('#zen .ztb .zti').textContent(),'밀물');
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('집중 모드 조리개: 빨리 칠수록 좁아지고 · 쉬면 열림 · Enter · ⌘N 은 셔터 · 커서는 화면 한가운데', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  const shot=process.env.ZEN_IRIS_SHOTS;      // 화면을 눈으로 볼 때: 사진을 남길 폴더
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1200,height:800}});
    const p=A.page;
    await login(p);await appReady(p);await skipTour(p);
    await p.locator('#top').getByText('구상',{exact:true}).click();
    await p.evaluate(()=>{UIP.zenView='iris';zenOpen();zenNew()});
    await p.waitForFunction(()=>ZV&&ZV.v==='iris'&&!ZV.shut);      // 처음 열 때: 닫힌 데서 활짝
    const full=await p.evaluate(()=>ZV.ir);
    assert.ok(full>700,`처음엔 활짝 (${full})`);
    const type=async(str,ms)=>{for(const ch of str){await p.keyboard.insertText(ch);await p.waitForTimeout(ms)}};
    await type('비가 오는 밤이었다 그는 우산을 접고 골목으로 들어섰다 아무도 따라오지 않았다',45);
    const narrow=await p.evaluate(()=>ZV.ir);
    assert.ok(narrow<full*.6,`빨리 치면 좁아짐 (${narrow})`);
    if(shot)await p.screenshot({path:shot+'/iris-narrow.png'});
    await p.keyboard.press('Enter');
    await p.waitForTimeout(200);
    assert.ok(await p.evaluate(()=>ZV.ir<5&&!!ZV.shut),'Enter: 셔터가 끝까지 닫힘');
    await p.waitForFunction(()=>!ZV.shut&&ZV.ir>700);      // 다시 활짝
    await type('새 줄',40);
    assert.equal(await p.evaluate(()=>ZV.ta.value.split('\n').pop()),'새 줄');
    await p.waitForTimeout(3500);
    assert.ok(await p.evaluate(()=>ZV.ir)>narrow+100,'쉬면 다시 열림');
    await p.evaluate(()=>{UIP.zenIris={shape:'round'};});await type('동그라미로 바꿔서 조금 더 빨리 써 보는 중',40);
    if(shot)await p.screenshot({path:shot+'/iris-round.png'});
    const id=await p.evaluate(()=>ZEN.ids[ZEN.i]);
    await p.keyboard.press('Control+KeyN');
    await p.waitForFunction(id=>ZEN.ids[ZEN.i]!==id&&ZV&&ZV.v==='iris'&&!!ZV.shut,id);      // ⌘N: 새 카드 · 셔터
    assert.ok(await p.evaluate(id=>cardById(id).text.includes('동그라미로'),id),'앞 카드 글은 그대로 저장');
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('집중 모드 모스: 화면에는 점과 선 · 조합 중인 한 글자만 글자로 · 저장은 글 그대로 · 닫으면 글로', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  const shot=process.env.ZEN_MORSE_SHOTS;      // 화면을 눈으로 볼 때: 사진을 남길 폴더
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1200,height:800}});
    const p=A.page;
    await login(p);await appReady(p);await skipTour(p);
    await p.locator('#top').getByText('구상',{exact:true}).click();
    await p.evaluate(()=>{UIP.zenView='iris';zenOpen();zenNew()});
    await p.waitForFunction(()=>ZV&&ZV.v==='iris');
    await p.keyboard.press('Alt+KeyV');      // 조리개 → 다음 보기(모스)
    await p.waitForFunction(()=>ZV&&ZV.v==='morse'&&!!ZV.cv);
    assert.ok(await p.locator('#zen .zvpick').textContent().then(t=>t.includes('모스')));
    await p.waitForFunction(()=>document.activeElement&&document.activeElement.classList.contains('zta'));
    // 화면이 막 바뀐 순간(20ms 안)에 친 글자: 커서가 옛 자리로 돌아가지 않음
    await p.evaluate(async()=>{zenDraw();const t=ZEN.el.querySelector('.zta');t.focus();document.execCommand('insertText',false,'비가');await new Promise(r=>setTimeout(r,60));if(t.selectionStart!==2)throw new Error('커서가 '+t.selectionStart+' 로 돌아감')});
    const line='비가 오는 밤이었다. 그는 SOS를 쳤다 ';
    for(const ch of line.slice(2))await p.keyboard.insertText(ch);
    await p.waitForTimeout(400);
    const id=await p.evaluate(()=>ZEN.ids[ZEN.i]);
    assert.equal(await p.evaluate(()=>ZV.ta.value),line,'편집창에는 글 그대로');
    // 펜 자리 옆(왼쪽)의 테이프에 잉크가 찍힘
    const inked=await p.evaluate(()=>{const c=ZV.cv,x=Math.round(ZV.cp.x*ZV.dpr),y=Math.round(ZV.cp.y*ZV.dpr),d=c.getContext('2d').getImageData(x-300,y-8,290,16).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>120)n++;return n});
    assert.ok(inked>150,`점과 선이 찍힘 (${inked})`);
    // 한글 조합 중: 그 한 글자만 글자로 (펜 자리가 글자 폭만큼 밀림)
    const before=await p.evaluate(()=>ZV.mx);      // 테이프가 흘러간 거리 (펜은 화면 한 자리에 고정)
    await p.evaluate(()=>{const t=ZV.ta;t.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));t.value+='한';t.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true,inputType:'insertCompositionText',data:'한'}))});
    await p.waitForTimeout(150);
    assert.ok(await p.evaluate(()=>ZV.comp),'조합 중');
    if(shot)await p.screenshot({path:shot+'/morse-composing.png'});
    await p.evaluate(()=>{const t=ZV.ta;t.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'한'}));t.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:null}))});
    await p.waitForTimeout(500);
    assert.ok(!(await p.evaluate(()=>ZV.comp)),'조합이 끝나면 점과 선으로');
    assert.ok(await p.evaluate(b=>ZV.mx>b+5,before),'한 글자만큼 테이프가 흘러감');
    for(const ch of '\n둘째 줄 🙂 #')await p.keyboard.insertText(ch);
    await p.waitForTimeout(400);
    if(shot)await p.screenshot({path:shot+'/morse.png'});
    await p.keyboard.press('Backspace');
    await p.keyboard.press('Escape');
    await p.waitForFunction(()=>!ZEN);
    assert.equal(await p.evaluate(id=>cardById(id).text,id),line+'한\n둘째 줄 🙂 ','닫으면 글 그대로');
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('집중 모드 고침: 새 줄은 초록 · 고친 문장은 위에 빨갛게 · 저장은 마지막 글만', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1280,height:800}});
    const p=A.page;
    await login(p);await appReady(p);await skipTour(p);
    await p.evaluate(()=>{UIP.zenView='diff';zenOpen();zenNew()});
    await p.waitForFunction(()=>ZV&&ZV.v==='diff'&&document.activeElement===ZV.ta);
    const rows=()=>p.evaluate(()=>[...document.querySelectorAll('.zdr')].map(r=>(r.classList.contains('zddel')?'-':r.classList.contains('zdadd')?'+':' ')+r.querySelector('.zdt').textContent));
    await p.keyboard.insertText('비가 온다. 문이 닫힌다.');await p.keyboard.press('Enter');await p.keyboard.insertText('끝.');
    assert.deepEqual(await rows(),['+비가 온다. 문이 닫힌다.','+끝.']);
    await p.evaluate(()=>zvSetSel(ZV.text.indexOf('닫힌다')));
    for(let i=0;i<3;i++)await p.keyboard.press('Delete');
    await p.keyboard.insertText('열린다');
    assert.deepEqual(await rows(),['-문이 닫힌다.','+비가 온다. 문이 열린다.','+끝.'],'바뀐 문장만 빨갛게');
    assert.equal(await p.evaluate(()=>ZV.ta.value),'비가 온다. 문이 열린다.\n끝.');
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('집중 모드 별자리: 다 쓴 문장은 별 · 지금 문장만 지평선 위 · 별을 누르면 그 문장으로 · 저장은 글 그대로', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  const shot=process.env.ZEN_STAR_SHOTS;      // 화면을 눈으로 볼 때: 사진을 남길 폴더
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1280,height:800}});
    const p=A.page;
    await login(p);await appReady(p);await skipTour(p);
    await p.locator('#top').getByText('구상',{exact:true}).click();
    await p.evaluate(()=>{UIP.zenView='morse';zenOpen();zenNew()});
    await p.waitForFunction(()=>ZV&&ZV.v==='morse');
    await p.keyboard.press('Alt+KeyV');      // 모스 → 다음 보기(별자리)
    await p.waitForFunction(()=>ZV&&ZV.v==='star'&&!!ZV.cv);
    assert.ok(await p.locator('#zen .zvpick').textContent().then(t=>t.includes('별자리')));
    await p.waitForFunction(()=>document.activeElement&&document.activeElement.classList.contains('zta'));
    const line='비가 그친 골목은 조용했다. 우산을 접는 소리가 두 번 울렸다. 그 애는 “이름을 부를 때마다 끝을 올렸어.” 돌아보면 아무도 없었는데';
    for(const ch of line)await p.keyboard.insertText(ch);
    await p.waitForTimeout(1300);      // 떠오르는 움직임이 끝날 때까지
    const id=await p.evaluate(()=>ZEN.ids[ZEN.i]);
    assert.equal(await p.evaluate(()=>ZV.ta.value),line,'편집창에는 글 그대로');
    assert.equal(await p.evaluate(()=>ZV.zsHit.length),3,'다 쓴 문장 셋이 별');
    assert.ok(await p.evaluate(()=>ZV.cp.y>560),'쓰는 자리는 지평선 아래쪽');
    // 바이어 이름: 가장 긴 문장이 α · 분광형: 서술은 노란 G형 · 별자리 이름은 첫 문장의 첫 낱말
    const H=await p.evaluate(()=>ZV.zsHit.map(h=>({b:h.b,ty:h.ty,n:h.t.length})));
    const longest=H.reduce((a,b)=>b.n>a.n?b:a);
    assert.equal(longest.b,'α','가장 긴 문장이 α');
    assert.deepEqual(H.map(h=>h.ty),['G','G','G'],'서술 문장은 G형');
    assert.equal(await p.evaluate(()=>ZV.zsName),'비자리','첫 문장 첫 낱말로 별자리 이름');
    if(shot)await p.screenshot({path:shot+'/star.png'});
    await p.keyboard.insertText('. “배고픈 사람한테 코스요리는 고문이에요.” 그래서 넌 뭘 먹을 건데? ');
    await p.waitForFunction(()=>ZV.zsHit.length===6,null,{timeout:3000});      // 마침표 → 별이 셋 더
    assert.deepEqual(await p.evaluate(()=>ZV.zsHit.slice(-2).map(h=>h.ty)),['B','M'],'대사는 B형 · 물음은 M형');
    await p.waitForTimeout(1200);
    // 별에 올리면 말풍선 · 누르면 그 문장 끝으로 커서
    const st=await p.evaluate(()=>{const r=ZV.cv.getBoundingClientRect(),s=ZV.zsHit[1];return {x:r.left+s.x,y:r.top+s.y,e:s.e-1}});
    await p.mouse.move(st.x,st.y);
    await p.waitForFunction(()=>ZV.zsHov!=null);
    if(shot)await p.screenshot({path:shot+'/star-hover.png'});
    await p.mouse.click(st.x,st.y);
    await p.waitForTimeout(150);
    assert.equal(await p.evaluate(()=>ZV.ta.selectionStart),st.e,'누른 별의 문장 마침표 앞으로');
    await p.keyboard.insertText(' 또');
    await p.waitForTimeout(1300);
    assert.equal(await p.evaluate(()=>ZV.zsHit.length),5,'고치는 문장은 지평선으로 내려옴');
    await p.waitForTimeout(300);
    assert.ok(await p.evaluate(()=>ZV.ta.value.includes('울렸다 또.')),'그 문장을 고침');
    if(shot)await p.screenshot({path:shot+'/star-edit.png'});
    // 유성: 별이던 문장을 통째로 지우면
    await p.evaluate(()=>{const t=ZV.ta,e='비가 그친 골목은 조용했다. '.length;t.setSelectionRange(0,e)});
    await p.waitForTimeout(150);      // 사람처럼: 선택한 뒤 조금 있다 지움 (그사이 별은 지평선에 내려와 있음)
    await p.keyboard.press('Backspace');
    await p.waitForFunction(()=>(ZV.zsMet||[]).length>0,null,{timeout:2000});
    if(shot){await p.waitForTimeout(250);await p.screenshot({path:shot+'/star-meteor.png'})}
    await p.keyboard.press('Escape');
    await p.waitForFunction(()=>!ZEN);
    assert.ok(await p.evaluate(id=>cardById(id).text.startsWith('우산을 접는 소리가 두 번 울렸다 또.'),id),'닫으면 글 그대로');
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('집중 모드 아이패드 화면 키보드: 가린 아래쪽을 빼고 보이는 곳 한가운데에 쓰는 줄 · 물리 키보드(단축키 막대)면 그대로', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1024,height:1366},hasTouch:true});
    const p=A.page;
    await login(p);await appReady(p);await skipTour(p);
    await p.locator('#top').getByText('구상',{exact:true}).click();
    // 브라우저의 보이는 영역(visualViewport)을 흉내: kb 만큼 아래가 가려지고, top 만큼 위로 밀림
    await p.evaluate(()=>{window.__vv={height:innerHeight,offsetTop:0,scale:1};Object.defineProperty(window,'visualViewport',{configurable:true,get:()=>window.__vv})});
    const kb=(cover,top=0,scale=1)=>p.evaluate(([c,t,s])=>{window.__vv={height:innerHeight-c,offsetTop:t,scale:s}},[cover,top,scale]);
    const caret=()=>p.evaluate(()=>{const r=ZV.cv.getBoundingClientRect();return {y:r.top+ZV.cp.y,top:r.top,h:r.height}});
    for(const v of ['type','morse','iris']){
      await kb(0);
      await p.evaluate(v=>{UIP.zenView=v;if(ZEN)zenClose();zenOpen();zenNew()},v);
      await p.waitForFunction(v=>ZV&&ZV.v===v&&!!ZV.cv&&!ZV.shut,v);      // 조리개는 처음 셔터가 열린 뒤
      for(const ch of '비가 오는 밤')await p.keyboard.insertText(ch);
      await p.waitForFunction(()=>!!ZV.cp);
      let c=await caret();
      assert.ok(Math.abs(c.y-683)<60,`${v}: 키보드 없으면 화면 한가운데 (${c.y})`);
      await kb(560);      // 화면 키보드: 아래 560px 가림 → 보이는 곳 0~806, 가운데 403
      await p.waitForTimeout(400);
      c=await caret();
      assert.equal(Math.round(c.h),806,`${v}: 보기는 보이는 높이만큼`);
      assert.ok(Math.abs(c.y-403)<60,`${v}: 쓰는 줄은 보이는 곳 한가운데 (${c.y})`);
      await kb(560,120);      // 위로 밀린 채: 보이는 곳 120~926
      await p.waitForTimeout(400);
      c=await caret();
      assert.ok(Math.round(c.top)===120&&Math.abs(c.y-523)<60,`${v}: 밀린 만큼 따라감 (${c.top}, ${c.y})`);
      await kb(55);      // 물리 키보드의 단축키 막대 정도는 그대로
      await p.waitForTimeout(400);
      c=await caret();
      assert.ok(Math.round(c.h)===1366&&Math.abs(c.y-683)<60,`${v}: 물리 키보드면 그대로 (${c.h}, ${c.y})`);
      await kb(560,0,1.5);      // 핀치로 확대한 동안도 그대로
      await p.waitForTimeout(400);
      assert.equal(Math.round((await caret()).h),1366,`${v}: 확대 중에는 그대로`);
    }
    // 증발(글자를 화면에 바로 놓는 보기)도 같은 자리로
    await kb(0);await p.evaluate(()=>{UIP.zenView='evap';zenClose();zenOpen();zenNew()});
    await p.waitForFunction(()=>ZV&&ZV.v==='evap');
    await kb(560);await p.waitForTimeout(400);
    assert.equal(await p.evaluate(()=>Math.round(ZV.lay.getBoundingClientRect().height)),806,'증발도 보이는 높이만큼');
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('집중 모드 밀물: 목표면 화면 거의 가득 · 넘기면 +몇 장과 넘침 · ⌘+ ⌘− ⌘0 글자 크기', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  const shot=process.env.ZEN_IRIS_SHOTS;
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1200,height:800}});
    const p=A.page;
    await login(p);await appReady(p);await skipTour(p);
    await p.locator('#top').getByText('구상',{exact:true}).click();
    const g=await p.evaluate(()=>{const g=zTideCount()+3;UIP.zenView='note';UIP.zenTide={on:true,goal:g};zenOpen();zenNew();return g});      // 예제 작품에 오늘 만든 카드가 있어서 그만큼 더해 목표로
    const write=async t=>{await p.keyboard.insertText(t);await p.keyboard.press('Control+KeyN');await p.waitForTimeout(80)};
    await p.waitForFunction(()=>document.activeElement&&document.activeElement.classList.contains('zta'));
    for(let i=0;i<3;i++)await write(`장면 ${i}`);
    await p.waitForTimeout(1600);
    const tide=()=>p.evaluate(()=>{const w=ZEN.el.querySelector('.ztide');return{h:w.getBoundingClientRect().height,over:w.classList.contains('over'),tv:ZEN.el.querySelector('.ztb .tv').textContent}});
    const a=await tide();
    assert.ok(a.h>800*.8,`목표면 화면 거의 가득 (${a.h})`);assert.equal(a.over,false);assert.equal(a.tv,`${g}/${g}`);
    await p.keyboard.insertText('넘친 장면');
    assert.ok(await p.evaluate(()=>ZEN.el.querySelector('.ztide').classList.contains('spill')),'목표를 넘긴 카드에 글을 쓰면 넘침');
    if(shot){await p.waitForTimeout(350);await p.screenshot({path:shot+'/tide-over.png'})}
    await p.keyboard.press('Control+KeyN');await p.waitForTimeout(80);
    const b=await tide();
    assert.equal(b.over,true);assert.equal(b.tv,`${g}/${g} +1`);
    // 글자 크기 단축키
    const fs0=await p.evaluate(()=>zvFsGet());
    await p.keyboard.press('Control+Equal');await p.keyboard.press('Control+Equal');
    assert.equal(await p.evaluate(()=>zvFsGet()),fs0+4);
    await p.keyboard.press('Control+Minus');
    assert.equal(await p.evaluate(()=>zvFsGet()),fs0+2);
    assert.match(await p.locator('#toast').textContent(),/글자 크기/);
    await p.keyboard.press('Control+Digit0');
    assert.equal(await p.evaluate(()=>zvFsGet()),26);
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('집중 모드 편의: 기호 바꾸기 · 옆 메모 · 인물 슬쩍 보기 · 보드 바꾸기 · 카드 찾기 · 마친 뒤 정리', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  const shot=process.env.ZEN_IRIS_SHOTS;
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1300,height:850}});
    const p=A.page;
    await login(p);await appReady(p);await skipTour(p);
    await p.locator('#top').getByText('구상',{exact:true}).click();
    const doyun=await p.evaluate(()=>S.characters.find(c=>c.name==='이도윤').id);
    await p.evaluate(id=>{UIP.zenView='note';UI.sel=id;renderAll();zenOpen();zenNew()},doyun);
    await p.waitForFunction(()=>document.activeElement&&document.activeElement.classList.contains('zta'));
    const val=()=>p.evaluate(()=>ZEN.el.querySelector('.zta').value);
    // 기호 바꾸기 (한 글자씩 친 것처럼)
    await p.keyboard.type('서하린은--그래...');
    assert.equal(await val(),'서하린은—그래…');
    await p.keyboard.type('-');await p.keyboard.type('-');
    assert.equal(await val(),'서하린은—그래…—');
    await p.keyboard.press('Enter');await p.keyboard.type('---');
    assert.ok(await p.evaluate(()=>ZEN.el.querySelector('.zta').value.endsWith('\n'+ZDIV)),'줄 처음 --- 는 그대로 구분선');
    await p.keyboard.press('Control+KeyZ');await p.keyboard.press('Control+KeyZ');      // 구분선은 지우고
    await p.evaluate(()=>{const t=ZEN.el.querySelector('.zta');t.value='서하린은—그래…';t.dispatchEvent(new Event('input'));t.setSelectionRange(t.value.length,t.value.length)});
    // 옆 메모
    const n0=await p.evaluate(()=>S.cards.length),ids0=await p.evaluate(()=>ZEN.ids.length);
    await p.keyboard.press('Alt+KeyM');
    await p.locator('.zmemo input').waitFor();
    await p.keyboard.type('나중에: 우산 복선');await p.keyboard.press('Enter');
    await p.waitForFunction(()=>!document.querySelector('.zmemo'));
    assert.equal(await p.evaluate(()=>S.cards.length),n0+1);
    assert.equal(await p.evaluate(()=>ZEN.ids.length),ids0,'넘기는 순서에는 안 끼움');
    assert.ok(await p.evaluate(()=>{const c=S.cards.find(x=>x.text==='나중에: 우산 복선');return c&&kindDest(kindOf(c.kind))==='wiki'}),'메모 분류로');
    assert.ok(await p.evaluate(()=>document.activeElement.classList.contains('zta')),'쓰던 자리로');
    // 인물 슬쩍 보기: 커서 가까이 나온 서하린이 먼저
    await p.keyboard.press('Alt+KeyI');
    await p.locator('.zpeek').waitFor();
    assert.equal(await p.locator('.zpeek .zphead b').textContent(),'서하린');
    assert.match(await p.locator('.zpeek .zpbody').textContent(),/상속녀/);
    if(shot)await p.screenshot({path:shot+'/zen-peek.png'});
    await p.locator('.zpeek .zpchips button',{hasText:'이도윤'}).click();
    assert.equal(await p.locator('.zpeek .zphead b').textContent(),'이도윤');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.zpeek').count(),0);
    assert.ok(await p.evaluate(()=>!!ZEN),'Esc 는 슬쩍 보기만 닫음');
    // 카드 찾기
    await p.evaluate(()=>{zenNew();const t=ZEN.el.querySelector('.zta');t.value='빗속의 골목에서 만난 사람';t.dispatchEvent(new Event('input'))});
    await p.evaluate(()=>zenNew());
    await p.keyboard.press('Alt+KeyJ');
    await p.locator('.zjump input').waitFor();
    await p.keyboard.type('그래');
    if(shot){await p.waitForTimeout(200);await p.screenshot({path:shot+'/zen-jump.png'});await p.locator('.zjump input').focus()}
    await p.keyboard.press('Enter');
    await p.waitForFunction(()=>!document.querySelector('.zjump')&&ZEN.el.querySelector('.zta').value.startsWith('서하린은'));
    await p.waitForTimeout(80);
    assert.equal(await p.evaluate(()=>ZEN.el.querySelector('.zta').selectionStart),5,'찾은 글자 자리에 커서');
    // 보드 바꾸기
    await p.keyboard.press('Alt+ArrowDown');
    await p.waitForFunction(id=>ZEN.key!==id,doyun);
    const k1=await p.evaluate(()=>ZEN.key);
    await p.mouse.move(300,300);await p.mouse.move(330,330);      // 쓰는 동안 숨은 위쪽 막대를 마우스를 움직여 다시
    await p.locator('#zen .zinfo').click();
    await p.locator('.pop .pi',{hasText:'이도윤'}).click();
    await p.waitForFunction(id=>ZEN.key===id,doyun);
    assert.notEqual(k1,doyun);
    // 마친 뒤 정리
    await p.keyboard.press('Escape');
    await p.locator('.zsum').waitFor();
    assert.equal(await p.evaluate(()=>!!ZEN),false);
    const rows=await p.locator('.zsum .zsrow2').count();
    assert.ok(rows>=3,`이번에 쓴 카드 (${rows})`);
    assert.match(await p.locator('.zsum .zsstat').textContent(),/^[\d,]+자 · /,'쓴 글자 수 · 시간');
    if(shot)await p.screenshot({path:shot+'/zen-summary.png'});
    await p.locator('.zsum .zsrow2',{hasText:'빗속의 골목'}).locator('.zsstar').click();
    assert.ok(await p.evaluate(()=>S.cards.find(c=>c.text==='빗속의 골목에서 만난 사람').star));
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.zsum').count(),0);
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('첫 화면: 한 줄 쓰면 첫 포스트잇 · 예시는 비워지고 · 로그인 상자는 폰 화면 안에', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    // 폰: 로그인 상자가 화면 밖으로 잘리지 않음 (앱의 넓은 화면 때문에 옆으로 밀리던 것)
    for(const viewport of [{width:390,height:844},{width:320,height:568}]){
      const B=await openDevice(browser,url,sb,{viewport,isMobile:true,hasTouch:true});
      await B.page.getByPlaceholder('비밀번호').waitFor();
      const r=await B.page.evaluate(()=>{const b=document.querySelector('#wgate .wbox').getBoundingClientRect();return [b.left,b.right,innerWidth]});
      assert.ok(r[0]>=0&&r[1]<=viewport.width&&r[2]<=viewport.width,`${viewport.width}px: ${r}`);
      await B.ctx.close();
    }
    const A=await openDevice(browser,url,sb,{viewport:{width:1280,height:820}});
    const p=A.page;await login(p);await appReady(p);
    const line=p.locator('#modal.on .fsline');await line.waitFor();
    assert.match(await p.evaluate(()=>getComputedStyle(document.getElementById('modal')).backgroundColor),/^rgb\(/);      // 뒤 보드가 비치지 않음 (반투명이면 글자가 겹쳐 보임)
    await line.fill('비가 그친 골목에서 그 애가 우산을 접었다');await line.press('Enter');
    await p.waitForFunction(()=>!document.querySelector('#modal.on')&&S.cards.length===1);
    assert.deepEqual(await p.evaluate(()=>[S.cards[0].text,S.characters.length,!!S.demo,S.settings.epGoal]),['비가 그친 골목에서 그 애가 우산을 접었다',0,false,5000]);
    await p.locator('#board .kcard,.kcard.board').first().waitFor();
    // 거르기: 아이콘 하나 → 고르면 무엇을 거르는지 한 줄로 · ✕ 로 모두 풀기
    await p.locator('.tb-pool').click();
    await p.evaluate(()=>setKindFilter(['memo']));
    assert.match(await p.locator('#pool .pfstat').textContent(),/메모/);
    await p.locator('#pool .pfx').click();
    assert.equal(await p.locator('#pool .pfstat').count(),0);
    await p.locator('#pool .pfbtn').click();await p.locator('.pop .pi',{hasText:'쓴 카드'}).last().click();      // 안 쓴 · 쓴 · 전체도 같은 메뉴에서
    assert.match(await p.locator('#pool .pfstat').textContent(),/쓴 카드/);await p.locator('#pool .pfx').click();
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('쓰는 중에 다른 기기 글이 도착해도: 쓰던 칸이 닫히지 않고 · 손을 떼면 받은 카드가 보이고 · 쓴 글도 그대로', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1400,height:900}});
    const p=A.page;await login(p);await appReady(p);await skipTour(p);
    await p.evaluate(()=>appShell.sync.now());
    const D=sb.db('u1'),k=[...D.files.keys()].find(x=>/\/storyline\.json$/.test(x)),o=JSON.parse(D.files.get(k).content);
    o.cards.push({...o.cards[0],id:'remote1',text:'다른 기기에서 쓴 카드'});sb.setFile('u1',k,JSON.stringify(o));
    const f0=sb.fetch;let got=0;      // 받는 데 1초 걸리는 서버
    sb.fetch=async(u,x)=>{const r=await f0(u,x);if(u.includes('/sl_files')){got=1;await new Promise(ok=>setTimeout(ok,1000))}return r};
    const done=p.evaluate(()=>{lastInputAt=0;return appShell.sync.check().then(()=>true)});
    while(!got)await p.waitForTimeout(20);
    await p.locator('.kcard.board').first().dblclick();
    for(let i=0;i<20;i++){await p.keyboard.type('가');await p.waitForTimeout(80)}
    await done;
    assert.equal(await p.evaluate(()=>document.activeElement.tagName),'TEXTAREA');
    await p.keyboard.type('나');
    await p.keyboard.press('Escape');await p.evaluate(()=>{document.activeElement.blur()});
    await p.waitForFunction(()=>S.cards.some(c=>c.id==='remote1'),null,{timeout:8000});
    assert.ok(await p.evaluate(()=>S.cards.some(c=>c.text.includes('가'.repeat(20)+'나'))));
    assert.equal(await p.evaluate(()=>(S.syncConflicts||[]).length),0);
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('양옆 목록을 접어도: 펴는 버튼이 다른 버튼을 덮지 않음 (화면마다 · 넓은 창 · 태블릿 폭)', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1400,height:900}});
    const p=A.page;await login(p);await appReady(p);await skipTour(p);
    await p.evaluate(()=>{UIP.cl.left=true;togglePool();renderAll()});
    for(const width of [1400,820])for(const go of ["goMode('all')","goMode('story')","goMode('tl')","goMode('graph')","goMode('wiki')","goWikiEnt(S.characters[0].id)"]){
      await p.setViewportSize({width,height:900});await p.evaluate(go);await p.waitForTimeout(250);
      const hit=await p.evaluate(()=>{const box=e=>e.getBoundingClientRect(),see=e=>box(e).width>3&&getComputedStyle(e).visibility!=='hidden';
        const tabs=[...document.querySelectorAll('.ctab')].filter(see),bs=[...document.querySelectorAll('#mid button,#mid input,#mid select')].filter(see),out=[];
        for(const t of tabs)for(const b of bs){const x=box(t),y=box(b);if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>4&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>4)out.push(t.title+' × '+(b.title||b.textContent||b.placeholder))}
        const T=[...document.querySelectorAll('#top button,#top select')].filter(see).sort((a,b)=>box(a).left-box(b).left);      // 맨 위 줄: 창 밖으로 안 나가고 서로 안 겹침
        T.forEach((e,i)=>{const n=T[i+1],nm=x=>x.getAttribute('aria-label')||x.textContent;if(box(e).left<-1||box(e).right>innerWidth+1)out.push('창 밖: '+nm(e));if(n&&box(e).right-box(n).left>1)out.push('위 줄 겹침: '+nm(e)+' × '+nm(n))});
        return out});
      assert.deepEqual(hit,[],`${width}px ${go}`);
    }
  }finally{await browser.close();srv.close()}
});

test('Delete 키: 고른 포스트잇 지우기 (글이 있으면 확인) · 글 쓰는 중에는 글자만 · 되돌리기 · 여러 장', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1400,height:900}});
    const p=A.page;await login(p);await appReady(p);await skipTour(p);
    await p.evaluate(()=>{act(()=>{});goMode('story')});
    const cards=p.locator('#mid .kcard.board[data-id]');await cards.first().waitFor();
    const ids=await cards.evaluateAll(l=>l.map(x=>x.dataset.id));assert.ok(ids.length>=3);
    const n=()=>p.evaluate(()=>S.cards.length),n0=await n(),has=id=>p.evaluate(i=>!!cardById(i),id);
    const dlg=p.locator('.dlg');
    // 아무것도 안 고르면 아무 일 없음
    await p.keyboard.press('Delete');assert.equal(await dlg.count(),0);assert.equal(await n(),n0);
    // 고른 카드: 확인을 묻고 · 취소하면 그대로
    const pick=id=>p.locator(`#mid .kcard.board[data-id="${id}"]`).click({position:{x:40,y:60}});
    await pick(ids[0]);assert.equal(await p.evaluate(()=>SELCARD),ids[0]);
    await p.keyboard.press('Delete');await dlg.waitFor();
    await p.keyboard.press('Escape');await dlg.waitFor({state:'detached'});assert.ok(await has(ids[0]),'취소하면 그대로');
    await p.keyboard.press('Backspace');await dlg.waitFor();      // 맥의 delete 키 · 취소해도 고른 채라 바로 다시
    await dlg.getByRole('button',{name:'삭제',exact:true}).click();
    await p.waitForFunction(i=>!cardById(i),ids[0]);
    assert.ok(await p.evaluate(i=>S.trash.some(t=>t.data.id===i),ids[0]),'휴지통에 있음');
    await p.evaluate(()=>undo());assert.ok(await has(ids[0]),'되돌리기');
    // 글을 쓰는 중에는 글자만
    const card=p.locator(`#mid .kcard.board[data-id="${ids[1]}"]`),len=await p.evaluate(i=>cardById(i).text.length,ids[1]);
    await card.dblclick({position:{x:40,y:60}});await p.locator('#mid .kcard.editing textarea').waitFor();
    await p.keyboard.press('End');await p.keyboard.press('Backspace');
    assert.equal(await dlg.count(),0);assert.ok(await has(ids[1]));
    await p.waitForFunction(([i,l])=>cardById(i).text.length===l-1,[ids[1],len]);
    // 집중 모드에서는 뒤에 있는 카드를 지우지 않음
    await p.evaluate(i=>{document.activeElement.blur();selectCard(i);zenOpen();document.activeElement.blur()},ids[1]);
    await p.keyboard.press('Delete');assert.equal(await dlg.count(),0);
    await p.evaluate(()=>zenClose());
    // 여러 장: 한 번 확인하고 모두 · 되돌리기 한 번에 모두
    await p.evaluate(a=>{selectCard(null);a.forEach(msToggle)},ids.slice(0,2));
    await p.keyboard.press('Delete');await dlg.getByRole('button',{name:'삭제',exact:true}).click();
    await p.waitForFunction(k=>S.cards.length===k,n0-2);
    await p.evaluate(()=>undo());assert.equal(await n(),n0);
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('구상 머리말 · 도구줄: 접으면 이름표만 · 단추가 겹치지 않음 · 새 카드와 배치는 한 번에 · 휠 한 칸은 조금씩', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1400,height:860}});
    await login(A.page);await appReady(A.page);await skipTour(A.page);
    const p=A.page;await p.locator('#top').getByText('구상',{exact:true}).click();
    await p.locator('.frprof').waitFor();
    // 오른쪽 목록은 접고 시작 · 도구는 보드 위쪽에 아이콘으로 (만들기 · 보기 · 꾸미기와 옆 칸)
    assert.equal(await p.evaluate(()=>poolClosed()),true);
    assert.deepEqual(await p.locator('#tools .tgrp').evaluateAll(l=>l.map(g=>g.querySelectorAll('button').length)),[2,3,4]);assert.equal(await p.locator('.bdock').count(),0);
    for(const closed of [false,true]){
      await p.evaluate(v=>{setPoolClosed(v);renderAll()},closed);await p.waitForTimeout(400);
      const [f,b]=[await p.locator('.tb-sheet').boundingBox(),await p.locator('.tb-pool').boundingBox()];
      assert.equal(await p.locator('.tb-pool').getAttribute('aria-expanded'),String(!closed));assert.ok(f.x+f.width<=b.x,`겹침 (목록 ${closed?'접음':'폄'}): ${f.x+f.width} > ${b.x}`);
    }
    // 접기: 이름표만 · 다시 그려도 그대로 · 누르면 펴짐
    const h0=(await p.locator('.frprof').boundingBox()).height;assert.ok(h0<=100,'머리말 높이 '+h0);
    const nx=()=>p.locator('.frname b').boundingBox(),x0=await nx();await p.locator('.frname').click();const x1=await nx();assert.ok(Math.abs(x0.x-x1.x)<1&&Math.abs(x0.y-x1.y)<1,'접어도 이름은 제자리');assert.equal(await p.locator('.frfold').count(),1);
    await p.evaluate(()=>renderAll());await p.locator('.frname').click();assert.equal(await p.locator('.frfold').count(),0);
    // 이름표: 아이콘에 올리면 이름과 단축키 · 누르면 사라짐
    await p.locator('.dk-zen').hover();await p.locator('#tip.on',{hasText:'집중 모드'}).waitFor();await p.mouse.move(600,500);await p.waitForFunction(()=>!document.querySelector('#tip.on'));
    // 휠 한 칸(100): 5~20% 만
    await p.waitForTimeout(500);const k=()=>p.evaluate(()=>getView(UI.sel).k),k0=await k();
    await p.mouse.move(600,500);await p.keyboard.down('Control');await p.mouse.wheel(0,100);await p.waitForTimeout(700);await p.keyboard.up('Control');
    const r=await k()/k0;assert.ok(r<.95&&r>.8,'휠 한 칸 배율 '+r);
    // 새 카드: 한 번 누르면 바로 한 장
    const n=()=>p.evaluate(()=>S.cards.length),n0=await n();
    await p.locator('.dk-new').click();assert.equal(await n(),n0+1);await p.keyboard.type('한 번에 놓은 카드');await p.keyboard.press('Control+Enter');
    // 배치: 고른 것이 단추로 남고, 다음부터는 한 번에 · 되돌리기
    const xy=()=>p.evaluate(()=>JSON.stringify(boardCards(UI.sel).map(c=>{const q=boardMap(UI.sel)[c.id];return [c.id,q.x,q.y]}).sort()));
    await p.locator('.dk-more').click();await p.locator('.pop .pi',{hasText:'격자로'}).click();
    await p.evaluate(()=>act(()=>{Object.values(boardMap(UI.sel)).forEach((q,i)=>{q.x+=i*37})}));const a=await xy();
    await p.locator('#tools .dk-arr[aria-label="정리"]').click();assert.notEqual(await xy(),a);
    await p.locator('#toast').getByRole('button').first().click();assert.equal(await xy(),a);
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});
test('한 번에 되는 단추: 이름표는 빈자리에 · 눌러서 고치기 · 끌면 옮기기만 · 전체 보기에서 보드로 · 화 단추는 늘 보임', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1400,height:860}});
    await login(A.page);await appReady(A.page);await skipTour(A.page);
    const p=A.page,tab=t=>p.locator('#top').getByText(t,{exact:true}).click();
    await tab('구상');await p.locator('.frprof').waitFor();await p.waitForTimeout(500);
    // 이름표: 단추 한 번 → 바로 쓰기, 카드 뒤에 숨지 않음
    await p.locator('.dk-look').click();await p.locator('.pop').getByText('빈 곳에 글자 적기').click();await p.locator('.blabel.editing').waitFor();
    await p.keyboard.type('만남 쪽');await p.keyboard.press('Enter');await p.waitForTimeout(500);
    const L=p.locator('.blabel'),bx=await L.boundingBox();
    assert.ok(await p.evaluate(([x,y])=>!!document.elementFromPoint(x,y).closest('.blabel'),[bx.x+bx.width/2,bx.y+bx.height/2]),'이름표가 가려짐');
    // 끌기: 옮기기만 하고 고치기는 안 열림
    await p.mouse.move(bx.x+10,bx.y+10);await p.mouse.down();await p.mouse.move(bx.x+40,bx.y+4,{steps:4});await p.mouse.up();await p.waitForTimeout(200);
    assert.equal(await p.locator('.blabel.editing').count(),0);
    // 누르기: 고치기
    await L.click();await p.locator('.blabel.editing').waitFor();await p.keyboard.type('결말 쪽');await p.keyboard.press('Enter');
    await p.waitForFunction(()=>S.labels.length===1&&S.labels[0].t==='결말 쪽');
    // 전체 보기: 카드의 '보드' 단추 한 번으로 그 인물 보드
    await tab('전체');await p.locator('.kgo').first().click();await p.waitForFunction(()=>UI.mode==='story'&&document.querySelector('.kcard.board.selc'));
    // 타임라인: 마우스를 올리지 않아도 화 메뉴가 보이고, 글자 수와 겹치지 않음
    await tab('타임라인');await p.mouse.move(2,2);await p.waitForTimeout(400);
    const r=await p.evaluate(()=>{const h=document.querySelector('.tlcol .tlhead'),m=h.querySelector('.epmenu'),a=m.getBoundingClientRect(),b=h.querySelector('.epcnt').getBoundingClientRect();return {o:+getComputedStyle(m).opacity,hit:a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top}});
    assert.ok(r.o>.5&&!r.hit,JSON.stringify(r));
    assert.deepEqual(A.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('리포트 · 사용 기록: 붙여넣은 이미지까지 서버로 · 다른 기기에서 보이고 끝냄 · 사용 기록에는 작품 내용이 없음 · 집중 모드 위에도 열림', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const A=await openDevice(browser,url,sb,{viewport:{width:1400,height:860}}),p=A.page;
    await login(p);await appReady(p);await skipTour(p);
    await p.evaluate(()=>act(()=>{S.characters.push(migrate({characters:[{id:'zz',name:'비밀이름'}],cards:[],episodes:[]}).characters.find(c=>c.id==='zz'))}));
    await p.locator('#top').getByText('구상',{exact:true}).click();await p.locator('#left .lchip',{hasText:'비밀이름'}).click();
    await p.locator('.dk-new').click();await p.keyboard.type('비밀내용');await p.keyboard.press('Escape');
    // 집중 모드에서 단축키 → 그 위에 열림 · Esc 는 리포트 창만 닫음
    await p.evaluate(()=>zenOpen());await p.locator('#zen').waitFor();await p.keyboard.press('Control+Shift+B');
    const q=p.locator('.fbq');await q.waitFor();await q.fill('아래 막대가 카드를 가려요');
    assert.ok(await p.evaluate(()=>{const r=document.querySelector('.fbq').getBoundingClientRect();return document.elementFromPoint(r.x+20,r.y+20).className==='fbq'}),'집중 모드에 가려짐');
    await p.keyboard.press('Escape');assert.equal(await q.count()&&await p.locator('#modal.on').count(),0);assert.equal(await p.locator('#zen').count(),1);
    await p.keyboard.press('Control+Shift+B');assert.equal(await q.inputValue(),'아래 막대가 카드를 가려요');      // 적던 글은 남음
    // 캡처한 이미지 붙여넣기 (큰 그림은 줄여서)
    await p.evaluate(async()=>{const c=document.createElement('canvas');c.width=2880;c.height=1800;const x=c.getContext('2d');for(let i=0;i<4000;i++){x.fillStyle=`hsl(${i*7%360} 60% 60%)`;x.fillRect(i*37%2880,i*91%1800,60,40)}
      const b=await new Promise(r=>c.toBlob(r,'image/png')),d=new DataTransfer();d.items.add(new File([b],'a.png',{type:'image/png'}));document.querySelector('.fbq').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))});
    await p.locator('.fbpics.now .fbpic').waitFor();await p.keyboard.press('Control+Enter');
    await p.locator('.fbit',{hasText:'아래 막대가'}).locator('img').waitFor();
    await p.evaluate(async()=>{closeModal();zenClose();fbFlush();await Shell.sync.now()});
    const files=()=>[...sb.db('u1').files].filter(([k])=>k.startsWith('feedback/')).map(([k,v])=>[k,v.content]);
    for(let i=0;i<40&&files().length<3;i++)await p.waitForTimeout(250);
    const fb=files();assert.equal(fb.length,3);
    const use=fb.filter(([k])=>k.startsWith('feedback/u-')).map(x=>x[1]).join();
    assert.match(use,/새 카드/);assert.match(use,/인물 · 보드 바꾸기/);assert.doesNotMatch(use,/비밀이름|비밀내용/);
    for(const [k,v] of fb)assert.ok(v.length<700000,k+' 크기 '+v.length);
    // 폰: 메뉴에서 열고 · 받은 리포트를 끝냄 → 첫 기기에 반영
    const B=await openDevice(browser,url,sb,{viewport:{width:390,height:844},isMobile:true,hasTouch:true}),m=B.page;
    await login(m);await appReady(m);await skipTour(m);await m.evaluate(()=>showReports());
    const it=m.locator('.fbit',{hasText:'아래 막대가'});await it.locator('img').waitFor();
    assert.ok(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'폰에서 옆으로 넘침');
    await it.getByRole('button',{name:'끝냄'}).click();await m.locator('.fblh').getByText('끝난 것 1').waitFor();
    await m.evaluate(()=>Shell.sync.now());await p.evaluate(()=>Shell.sync.now());await p.evaluate(()=>showReports());await p.locator('.fblh').getByText('끝난 것 1').waitFor();
    assert.deepEqual(A.problems,[]);assert.deepEqual(B.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('폰: 메뉴에서 집필실로 → 쓰고 · 화에 놓고 · 세 화면 · 새로고침해도 그대로 · 나오면 폰 화면', {timeout:120000}, async()=>{
  const {out}=build(),{srv,url}=await serve(out),sb=fakeSupabase({key:CLOUD.key}),browser=await chromium.launch();
  const shot=n=>process.env.SHOTS?page.screenshot({path:path.join(process.env.SHOTS,n+'.png')}):null;let page;
  try{
    const d=await openDevice(browser,url,sb,{viewport:{width:390,height:780},hasTouch:true,isMobile:true,deviceScaleFactor:2});page=d.page;
    await page.getByPlaceholder('비밀번호').waitFor();await login(page);await appReady(page);await page.locator('#phone').waitFor();
    await page.evaluate(()=>phMenu());await page.getByText('집필실',{exact:true}).tap();await page.locator('.wrhome').waitFor();
    assert.deepEqual(await page.evaluate(()=>[innerWidth,!!PHONE,!!document.getElementById('tophone'),phPref.get()]),[390,false,false,null]);
    await page.locator('.wrta').tap();await page.keyboard.type('이도윤이 폰에서 쓴다');await page.waitForTimeout(700);await shot('w-home');
    await page.getByRole('button',{name:'화에 놓기'}).tap();await page.waitForTimeout(300);await shot('w-menu');await page.locator('.wrstrip.put .wrep.add').tap();
    assert.ok(await page.evaluate(()=>episodeOf(S.cards.find(c=>c.text==='이도윤이 폰에서 쓴다').id).i===S.episodes.length-1));
    for(const [v,n] of [['화별','board'],['인물','who']]){await page.locator('.dtabs').getByRole('button',{name:v,exact:true}).tap();await page.waitForTimeout(900);await shot('w-'+n);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
    await page.evaluate(()=>wrOpenEp(0));await page.getByRole('button',{name:'장면',exact:true}).first().tap();await page.waitForTimeout(500);await shot('w-side');
    await page.evaluate(()=>{dotSide(false);wrOpen(wrWait()[0].id)});await page.getByRole('button',{name:'장면',exact:true}).first().tap();await page.waitForTimeout(400);await page.getByRole('button',{name:'화에 놓기'}).tap();await page.locator('.side .wrlist.put').waitFor();await page.waitForTimeout(300);await shot('w-put');
    await page.locator('.wrlist.put .wrrow').nth(1).tap();assert.equal(await page.evaluate(()=>S.episodes.findIndex(e=>e.id===wrNow().ep)),1);
    await page.getByRole('button',{name:'집필실 설정'}).tap();await page.waitForTimeout(300);await shot('w-set');assert.ok(await page.evaluate(()=>{const r=document.querySelector('.pop').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight}),'설정이 화면 안에');await page.getByRole('button',{name:'원고 크게'}).tap();await page.touchscreen.tap(195,765);
    await page.waitForTimeout(1500);await page.reload();await appReady(page);await page.locator('.wrhome').waitFor();assert.equal(await page.locator('#phone').count(),0);
    await page.getByRole('button',{name:'집필실 끝내기'}).tap();await page.locator('#phone').waitFor();assert.equal(await page.evaluate(()=>document.documentElement.dataset.dot===undefined),true);
    assert.deepEqual(d.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('폰: 퇴고할 일 · 집필 기록 — 메뉴에서 열고 폰에서 쓴 글자도 셈', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const P=await openDevice(browser,url,sb,{viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const p=P.page,shots=process.env.E2E_SHOTS,wide=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('#mbox *')].every(e=>e.getBoundingClientRect().right<=innerWidth+1));
    await login(p);await appReady(p);const ta=p.locator('textarea.phta');await ta.waitFor();
    const n0=await p.evaluate(()=>wlDays(1,true)[0].n);await ta.focus();await p.keyboard.type('폰에서 쓴 글');
    assert.equal(await p.evaluate(()=>wlDays(1,true)[0].n)-n0,5);
    const id=await p.evaluate(()=>{const c=S.cards.find(c=>!c.discarded&&c.text);todoAdd('3화 대사 고치기',{k:'card',id:c.id});return c.id});assert.ok(id);
    const menu=async()=>{await p.getByRole('button',{name:'카드 목록'}).tap();await p.getByRole('button',{name:'메뉴'}).tap()};
    await menu();await p.locator('.phsheet').getByRole('button',{name:/퇴고할 일/}).tap();await p.locator('.todor',{hasText:'3화 대사'}).waitFor();
    assert.ok(await wide(),'옆으로 넘치지 않음');assert.equal(await p.locator('button.todow').count(),0,'폰에서는 자리로 가는 단추가 없음');if(shots){await p.waitForTimeout(300);await p.screenshot({path:shots+'/ph-todo.png'})}
    await p.locator('.todor input').tap();assert.equal(await p.evaluate(()=>todoLeft().length),0);
    await p.evaluate(()=>{closeModal();showWriteLog()});await p.locator('.wlc').first().waitFor();assert.ok(await wide(),'집필 기록도');if(shots){await p.waitForTimeout(300);await p.screenshot({path:shots+'/ph-log.png'})}
    assert.deepEqual(P.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('터미널 메모: 웹을 열어 둔 채로 두면 새로고침 · 클릭 없이 십몇 초 안에 카드로 · 서버 메모함은 비움', {timeout:120000}, async()=>{
  const {out}=build();
  const {srv,url}=await serve(out);
  const sb=fakeSupabase({key:CLOUD.key});
  const browser=await chromium.launch();
  try{
    const {page,problems}=await openDevice(browser,url,sb,{viewport:{width:1400,height:900}});
    await login(page);await appReady(page);await skipTour(page);
    await page.evaluate(()=>{document.activeElement?.blur();lastInputAt=0});
    const work=await page.evaluate(()=>LIB.current);
    sb.db('u1').inbox.push({id:901,work:'memo_'+work,reason:'',items:[{type:'memo',id:'memo-web-1',at:Date.now(),text:'터미널에서 온 메모'}]});
    await page.waitForFunction(()=>S.cards.some(c=>c.id==='memo-web-1'),null,{timeout:20000});      // 1분마다 하는 확인을 기다리지 않음
    for(let i=0;i<50&&sb.db('u1').inbox.length;i++)await page.waitForTimeout(100);
    assert.deepEqual(sb.db('u1').inbox,[]);
    assert.deepEqual(problems,[]);
  }finally{await browser.close();srv.close()}
});

test('집필실: 아이폰 · 아이패드 · 컴퓨터 어디서든 스크롤 없이 한 화면에', {timeout:120000}, async()=>{
  const {out}=build(),{srv,url}=await serve(out),sb=fakeSupabase({key:CLOUD.key}),browser=await chromium.launch();
  try{
    const d=await openDevice(browser,url,sb,{viewport:{width:1180,height:820},hasTouch:true}),page=d.page;
    await page.getByPlaceholder('비밀번호').waitFor();await login(page);await appReady(page);await page.evaluate(()=>{dotEnter();for(let i=0;i<9;i++)S.cards.unshift(newCard(wrKind(),'비가 그치지 않는 밤. '.repeat(4)));renderAll()});
    for(const [width,height] of [[440,956],[440,760],[956,370],[375,553],[744,1133],[1133,660],[1280,720],[1920,1080]]){await page.setViewportSize({width,height});
      const bad=await page.evaluate(()=>{const out=[];for(const ro of [false,true])for(const v of ['home','all','board','who','ep']){
        dotSet({ro});Object.assign(wrNow(),{all:v==='all',id:null});if(v==='ep')wrOpenEp(0);else wrGo({page:false,ep:null,v:v==='board'||v==='who'?v:null});
        const w=document.querySelector('.wrv'),s=document.scrollingElement;if(w.scrollHeight>w.clientHeight+1||s.scrollHeight>innerHeight||s.scrollWidth>innerWidth)out.push(v+(ro?' 둘러보기':''));
        for(const q of ['.wrpad','.wrdial canvas','.wrcards','.wrstrip','.dpme','.dpmap','.dblanes','.wrpaper']){const e=document.querySelector(q),r=e&&e.getBoundingClientRect();if(r&&r.height&&r.bottom>innerHeight+1)out.push(v+' '+q)}
        if(v==='home'&&!ro&&document.querySelector('.wrwell').offsetHeight<100)out.push('쓰는 칸이 너무 낮음')}return out});
      assert.deepEqual(bad,[],`${width}×${height}`)}
    assert.deepEqual(d.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('집필실: 아이패드에 키보드를 이어 쓸 때 새 글 · 글 넘기기를 해도 커서가 글 칸에 남음', {timeout:120000}, async()=>{
  const {out}=build(),{srv,url}=await serve(out),sb=fakeSupabase({key:CLOUD.key}),browser=await chromium.launch();
  try{
    const d=await openDevice(browser,url,sb,{viewport:{width:1133,height:744},hasTouch:true,isMobile:true}),page=d.page,ta=page.locator('.wrta');
    await page.getByPlaceholder('비밀번호').waitFor();await login(page);await appReady(page);await skipTour(page);
    const on=(id,why)=>page.waitForFunction(id=>document.activeElement.matches('.wrta')&&document.activeElement.dataset.id===id,id,{timeout:3000}).catch(()=>assert.fail(why+': 커서가 글 칸에 없음'));
    await page.evaluate(()=>dotEnter());assert.equal(await page.evaluate(()=>document.activeElement.matches('.wrta')),false,'열기만 했을 때는 화면 키보드가 튀어나오지 않게');
    for(const big of [false,true])for(const key of ['Meta+Enter','Alt+KeyN']){
      await page.evaluate(big=>wrGo({id:null,ep:null,page:big}),big);await ta.first().click();await page.keyboard.type('쓰던 글');await page.keyboard.press(process.platform==='darwin'?key:key.replace('Meta','Control'));
      await on('',(big?'크게 ':'첫 화면 ')+key);await page.keyboard.type('이어서');assert.equal(await page.evaluate(()=>document.activeElement.value),'이어서')}
    const ids=await page.evaluate(()=>wrWait().map(c=>c.id));await page.evaluate(id=>wrOpen(id),ids[0]);await ta.first().click();
    await page.keyboard.press('Alt+ArrowDown');await on(ids[1],'⌥↓');await page.keyboard.press('Alt+ArrowUp');await on(ids[0],'⌥↑');
    assert.deepEqual(d.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('집필실: 아이패드의 나눈 키보드 · 가로는 글 위 · 글자 수와 단추는 가운데, 세로는 키보드 위만 · 점선으로 높이', {timeout:120000}, async()=>{
  const {out}=build(),{srv,url}=await serve(out),sb=fakeSupabase({key:CLOUD.key}),browser=await chromium.launch(),shots=process.env.E2E_SHOTS;
  try{
    const d=await openDevice(browser,url,sb,{viewport:{width:1133,height:744},screen:{width:744,height:1133},hasTouch:true,isMobile:true}),page=d.page,ta=page.locator('.wrta');
    await page.getByPlaceholder('비밀번호').waitFor();await login(page);await appReady(page);await skipTour(page);await page.evaluate(()=>dotEnter());
    const split=()=>page.evaluate(()=>document.documentElement.classList.contains('dotsp')),box=s=>page.locator(s).first().boundingBox();
    const shot=async n=>{if(!shots)return;await page.waitForTimeout(700);      // 나눈 키보드 자리를 덮어 찍음 (사용자 화면에서 잰 크기)
      await page.evaluate(()=>{const W=innerWidth,w=W>innerHeight,add=(l,t,a,b)=>{const e=document.createElement('div');e.className='fakekb';e.style.cssText=`position:fixed;z-index:99;left:${l}px;top:${t}px;width:${a}px;height:${b}px;background:#c6c7ccee;border-radius:10px`;document.body.append(e)};if(w){add(0,innerHeight-428,351,343);add(W-363,innerHeight-428,363,343)}else{add(0,innerHeight-340,317,340);add(W-363,innerHeight-340,363,340)}});
      await page.screenshot({path:path.join(shots,n+'.png')});await page.evaluate(()=>document.querySelectorAll('.fakekb').forEach(e=>e.remove()))};
    await ta.first().tap();assert.equal(await split(),false,'고르지 않았으면 그대로');
    await page.evaluate(()=>{document.activeElement.blur();dotSetup.tab='text'});await page.getByLabel('집필실 설정',{exact:true}).tap();await page.getByRole('button',{name:'나눔',exact:true}).tap();await shot('split-set');
    await page.keyboard.press('Escape');await page.evaluate(()=>{document.activeElement.blur();renderAll()});await page.waitForFunction(()=>!document.documentElement.classList.contains('dotsp'));
    // 가로: 글 칸은 키보드 위, 글자 수 · 단추는 두 키보드 사이 (왼쪽 351 · 오른쪽 363 · 위끝 316)
    await ta.first().tap();await page.waitForFunction(()=>document.documentElement.classList.contains('dotspw'));
    for(let i=0;i<9;i++)await page.keyboard.insertText('바다는 오래 조용했다. 등대의 불빛이 물 위를 천천히 쓸고 지나갔다. 아무도 오지 않았다. ');
    const mid=async s=>{const b=await box(s);assert.ok(b.x>=351&&b.x+b.width<=770&&b.y>=316&&b.y+b.height<=744,`${s} 가 두 키보드 사이에 (${JSON.stringify(b)})`)};
    let b=await box('.wrpad');assert.ok(b.y+b.height<=316&&b.height>240,'글 칸은 키보드 위');for(const s of ['.dmx','.wrgoal','.wrfoot .wrb:last-child','.wrfoot .wrb'])await mid(s);
    const sees=()=>page.evaluate(()=>{const t=document.activeElement,w=t.closest('.wrwin,.wrscr').getBoundingClientRect();wrSee(t);const a=t.getBoundingClientRect();return a.top<w.bottom&&a.bottom>w.top&&w.bottom<=innerHeight-dotSpH()});assert.ok(await sees());
    await shot('split-wide');
    await page.getByLabel('글자 크게',{exact:true}).tap();await page.waitForTimeout(200);assert.ok(await split(),'단추를 눌러도 그대로');
    // 점선을 끌면 높이가 바뀌고 가로 · 세로 따로 기억
    await ta.first().tap();const h0=await page.evaluate(()=>dotSpH()),g=await box('.wrspl');await page.mouse.move(g.x+g.width/2,g.y+16);await page.mouse.down();await page.mouse.move(g.x+g.width/2,g.y-24,{steps:4});await page.mouse.up();
    assert.deepEqual(await page.evaluate(()=>[dotSpH(),dotLS().spw,document.activeElement.matches('.wrta')]),[h0+40,h0+40,true]);await page.evaluate(()=>{dotSet({spw:null});dotFit()});
    // 화에 놓기는 화 띠가 보여야 함 · 커서가 빠지면 원래 화면
    await page.evaluate(()=>wrPut(true));assert.equal(await split(),false);assert.ok(await page.locator('.wrstrip').isVisible());await page.evaluate(()=>wrPut(false));
    // 원고
    await page.evaluate(()=>wrGo({page:true}));await ta.first().tap();await page.waitForFunction(()=>document.documentElement.classList.contains('dotspw'));
    b=await box('.wrpaper');assert.ok(b.y+b.height<=316);for(const s of ['.wrnum','.wracts','.wrfoot'])await mid(s);await shot('split-page');
    // 가로 · 가운데에: 글은 두 키보드 사이에 길게, 글자 수 · 단추는 키보드 위 양옆
    const sides=async(l,r)=>{const P=await box(r[0]);assert.ok(P.x>=351&&P.x+P.width<=770&&P.height>650,'글은 가운데에 길게 '+JSON.stringify(P));
      for(const s of l){const b=await box(s);assert.ok(b.x>=0&&b.x+b.width<=P.x&&b.y>=0&&b.y+b.height<=316,`${s} 는 왼쪽 키보드 위 (${JSON.stringify(b)})`)}
      for(const s of r.slice(1))for(const b of await page.locator(s).evaluateAll(L=>L.map(e=>e.getBoundingClientRect().toJSON())))assert.ok(b.x>=P.x+P.width&&b.x+b.width<=1133&&b.y>=0&&b.y+b.height<=316,`${s} 는 오른쪽 키보드 위 (${JSON.stringify(b)})`)};
    await page.evaluate(()=>{dotSet({spv:'mid'});dotFit()});await ta.first().tap();await page.waitForFunction(()=>document.documentElement.classList.contains('dotspm'));
    await sides(['.wrnum','.wracts','.wrspl'],['.wrpaper','.wrfoot>:not(.wrwho)']);await shot('mid-page');
    await page.evaluate(()=>wrGo({page:false,id:wrNow().id}));await ta.first().tap();await page.evaluate(()=>{const t=document.activeElement;t.setSelectionRange(t.value.length,t.value.length);wrSee(t)});
    await sides(['.dmx','.wrgoal','.wrspl'],['.wrpad','.wrfoot>.wrb']);
    for(const big of [false,true]){if(big){await page.evaluate(()=>wrGo({page:true,id:wrNow().id}));await ta.first().tap()}
      for(const k of await page.evaluate(()=>WG.map(x=>x[0]))){      // 어느 위젯이든 오른쪽 위 한 칸에 들어가고 단추와 겹치지 않음
        await page.evaluate(k=>{dotSet({spg:k});wsSide(document.querySelector('.wrv'))},k);
        const g=await page.evaluate(()=>{const L=[...document.querySelectorAll('.wgbox')].filter(e=>e.offsetWidth),r=L[0].getBoundingClientRect();return {n:L.length,x:r.left,r:r.right,b:r.bottom,foot:Math.min(...[...document.querySelectorAll('.wrfoot>*')].filter(e=>e.offsetWidth).map(e=>e.getBoundingClientRect().top)),cut:[...L[0].children].some(c=>getComputedStyle(c).display!=='none'&&!c.hidden&&c.offsetWidth<20||c.offsetHeight&&(c.getBoundingClientRect().top<r.top||c.getBoundingClientRect().bottom>r.bottom))}});
        assert.ok(g.n===1&&g.x>=770&&g.r<=1133&&g.b<=g.foot&&!g.cut,`${big?'원고':'첫 화면'} ${k} ${JSON.stringify(g)}`);if(['sheet','clock','due','cat'].includes(k))await shot(`wg-${big?'p':'h'}-${k}`)}}
    await page.evaluate(()=>{dotSet({spg:'off'});wsSide(document.querySelector('.wrv'))});assert.equal(await page.evaluate(()=>[...document.querySelectorAll('.wgbox')].filter(e=>e.offsetWidth).length),0);await page.evaluate(()=>{dotSet({spv:''});dotFit()});
    // 붙은 키보드로 바꾸면(보이는 높이가 줄면) 원래 하던 대로
    assert.deepEqual(await page.evaluate(()=>{Object.defineProperty(visualViewport,'height',{value:380,configurable:true});dotFit();const c=document.documentElement.classList,r=[c.contains('dotkb'),c.contains('dotsp')];delete visualViewport.height;dotFit();return r}),[true,false]);
    // 세로: 위 막대 · 글 칸 · 원은 그대로, 키보드에 걸리던 카드만 빠짐
    await page.evaluate(()=>{document.activeElement.blur();wrGo({page:false})});await page.setViewportSize({width:744,height:1133});await ta.first().tap();await page.waitForFunction(()=>document.documentElement.classList.contains('dotsp'));
    assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('dotspw')),false);
    for(const s of ['.wrpad','.wrdial']){b=await box(s);assert.ok(b.y+b.height<=793&&b.height>500,s+' 는 키보드 위')}assert.equal(await page.locator('.wrcards').isVisible(),false);await shot('split-tall');
    await page.evaluate(()=>document.activeElement.blur());await page.waitForFunction(()=>!document.documentElement.classList.contains('dotsp'));assert.ok(await page.locator('.wrcards').isVisible());
    assert.deepEqual(d.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('집필실: 작품 고르기 화면 · 보관함 · 네모 도트 · 앱을 열 때 나올 화면', {timeout:120000}, async()=>{
  const {out}=build(),{srv,url}=await serve(out),sb=fakeSupabase({key:CLOUD.key}),browser=await chromium.launch();
  try{
    const d=await openDevice(browser,url,sb,{viewport:{width:1280,height:800}}),page=d.page,brand=page.locator('.wrtop .workbtn'),mode=()=>page.evaluate(()=>UI.mode);
    await page.getByPlaceholder('비밀번호').waitFor();await login(page);await appReady(page);await skipTour(page);await page.evaluate(()=>dotEnter());
    const first=await page.evaluate(()=>workName());
    await brand.click();await page.getByLabel('새 작품',{exact:true}).click();await page.locator('.dlgin').fill('겨울 항구');await page.keyboard.press('Enter');
    await page.waitForFunction(()=>workName()==='겨울 항구'&&UI.mode==='write');      // 만들어도 집필실 그대로
    await brand.click();await page.locator('.dwgo',{hasText:first}).click();await page.waitForFunction(n=>workName()===n&&UI.mode==='write'&&!wrNow().v,first);
    await brand.click();await page.getByLabel('‘겨울 항구’ 메뉴').click();await page.getByText('보관함으로…').click();await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelectorAll('.dwork').length===1);
    await page.getByLabel('보관함',{exact:true}).click();await page.locator('.dwgo',{hasText:'겨울 항구'}).click();await page.getByText('복구',{exact:true}).click();
    await page.waitForFunction(()=>LIB.novels.every(n=>!n.archived));
    await page.getByLabel('집필실 설정').click();await page.getByRole('tab',{name:'도트'}).click();await page.getByLabel('네모',{exact:true}).click();
    assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.wrtop .dgl svg')).strokeLinecap),'square');await page.keyboard.press('Escape');
    await page.evaluate(()=>{wrGo({v:null});UIP.dayGoal=2000;WRMX.base=1240;wrDial()});const fill=()=>page.evaluate(()=>{const m=WRMX.m;return m.fto.reduce((a,b)=>a+b,0)/m.cells.length}),goal=page.getByLabel('하루 목표 글자 수');
    await page.locator('.dmb').click();assert.ok(Math.abs(await fill()-.38)<.01,'남은 만큼만 차 있음');await page.locator('.dmb').click();assert.ok(Math.abs(await fill()-.62)<.01);
    await page.getByLabel('하루 목표 늘리기').click();assert.equal(await goal.inputValue(),'2,500');await goal.fill('3200');await page.keyboard.press('Enter');assert.deepEqual([await goal.inputValue(),await page.evaluate(()=>dayGoal())],['3,200',3200]);
    await page.getByLabel('하루 목표 줄이기').click();assert.equal(await goal.inputValue(),'3,000');
    for(const big of [false,true]){await page.evaluate(b=>wrGo({page:b}),big);await page.locator('.wrta').first().click();const fs=()=>page.evaluate(()=>parseFloat(getComputedStyle(document.querySelector('.wrta')).fontSize)),a=await fs();
      await page.getByLabel('글자 크게').click();assert.ok(await fs()>a);assert.ok(await page.evaluate(()=>document.activeElement.matches('.wrta')),'글자 크기를 바꿔도 커서는 글에');const b=await fs();await page.getByLabel('글자 작게').click();assert.ok(await fs()<b)}
    for(const [open,want] of [['story','story'],['write','write']]){await page.evaluate(o=>{dotSet({open:o});saveNow()},open);await page.reload();await appReady(page);assert.equal(await mode(),want)}
    await page.evaluate(()=>{dotSet({open:''});dotExit();saveNow()});await page.reload();await appReady(page);assert.equal(await mode(),'story');      // 마지막에 쓰던 화면
    assert.deepEqual(d.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('집필실: 손가락으로 카드를 꾹 눌러 끌기 (화별 · 첫 화면 · 원고) · 그냥 밀면 스크롤', {timeout:120000}, async()=>{
  const {out}=build(),{srv,url}=await serve(out),sb=fakeSupabase({key:CLOUD.key}),browser=await chromium.launch();
  try{
    const d=await openDevice(browser,url,sb,{viewport:{width:1133,height:744},hasTouch:true,isMobile:true}),page=d.page;await page.getByPlaceholder('비밀번호').waitFor();await login(page);await appReady(page);await skipTour(page);
    await page.evaluate(()=>{dotEnter();const mk=t=>{const c=newCard(wrKind(),t);S.cards.unshift(c);return c.id};S.cards=[];S.episodes.forEach(e=>{e.cardIds=[]});S.episodes[0].cardIds=[mk('장면')];['가','나','다'].forEach(mk);idxClear();commit()});
    const cdp=await page.context().newCDPSession(page),send=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{x:p[0],y:p[1]}]:[]}),mid=async q=>{const r=await q.boundingBox();return [r.x+r.width/2,r.y+r.height/2]};
    const drag=async(from,to,hold)=>{const a=await mid(from),b=await mid(to);await send('touchStart',a);await page.waitForTimeout(hold);for(let i=1;i<=8;i++){await send('touchMove',[a[0]+(b[0]-a[0])*i/8,a[1]+(b[1]-a[1])*i/8]);await page.waitForTimeout(16)}await send('touchEnd');await page.waitForTimeout(250)};
    const at=t=>page.evaluate(t=>{const e=episodeOf(S.cards.find(c=>c.text===t).id);return e?e.i:-1},t),card=t=>page.locator('.wrcard',{has:page.locator('.wrl',{hasText:new RegExp('^'+t+'$')})}).first();
    await page.evaluate(()=>wrGo({v:'board'}));await page.waitForTimeout(500);
    await drag(card('가'),page.locator('.dblane[data-i="1"]'),30);assert.equal(await at('가'),-1,'꾹 누르지 않으면 옮기지 않음');
    await drag(card('가'),page.locator('.dblane[data-i="1"]'),450);assert.equal(await at('가'),1);assert.deepEqual(await page.evaluate(()=>[!!DRAG,document.querySelectorAll('.wrfly').length,!!wrNow().page]),[false,0,false]);
    await page.evaluate(()=>wrGo({v:null}));await page.waitForTimeout(500);await drag(card('나'),page.locator('.wrep[data-ep]').nth(2),450);assert.equal(await at('나'),2);
    await page.evaluate(()=>{wrOpenEp(0);wrNow().tab='wait';wrList()});await page.waitForTimeout(400);await drag(page.locator('.wrrow',{hasText:'다'}).first(),page.locator('.wrta').first(),450);assert.equal(await at('다'),0);
    assert.deepEqual(d.problems,[]);
  }finally{await browser.close();srv.close()}
});

test('집필실: 아이폰에서 카드만 누르면 키보드가 안 뜸 · 눌러서 말하기와 말로 고치기 · 기기에 맞춰 밝고 어둡게', {timeout:120000}, async()=>{
  const {out}=build(),{srv,url}=await serve(out),sb=fakeSupabase({key:CLOUD.key}),browser=await chromium.launch();
  try{
    const d=await openDevice(browser,url,sb,{viewport:{width:393,height:852},isMobile:true,hasTouch:true}),page=d.page;
    await page.addInitScript(()=>{window.SpeechRecognition=class{start(){window.REC=this;if(window.DENY)return setTimeout(()=>{this.onerror({error:window.DENY});this.onend()},10);setTimeout(()=>this.onstart(),10)}stop(){setTimeout(()=>this.onend(),10)}abort(){this.stop()}say(t){this.onresult({results:[[{transcript:t}]]})}}});
    await page.reload();await page.getByPlaceholder('비밀번호').waitFor();await login(page);await appReady(page);await skipTour(page);
    await page.evaluate(()=>{dotEnter();act(()=>{S.cards.forEach(c=>{if(!episodeOf(c.id))c.discarded=true});S.cards.unshift(newCard(wrKind(),'바람이 분다.'))})});
    await page.locator('.wrcard').first().tap();await page.waitForFunction(()=>wrTas()[0].value==='바람이 분다.');
    assert.equal(await page.evaluate(()=>document.activeElement.matches('.wrta')),false,'누르기만 했을 때는 키보드가 뜨지 않게');
    await page.waitForFunction(()=>!document.querySelector('.wrswap'));
    const cdp=await page.context().newCDPSession(page),touch=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[p]:[]}),spot=()=>page.evaluate(()=>{const r=document.querySelector('.wrmic').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}}),text=()=>page.evaluate(()=>wrTas()[0].value),hint=()=>page.evaluate(()=>document.getElementById('toast').textContent);
    const say=async t=>{await touch('touchStart',await spot());await page.waitForTimeout(400);await page.evaluate(t=>window.REC.say(t),t);assert.equal(await page.locator('.wrhear p').textContent(),t);await touch('touchEnd');await page.waitForFunction(()=>!VO)};
    await say('밤이 온다 마침표');assert.equal(await text(),'바람이 분다. 밤이 온다.');
    await say('바람을 파도로 바꿔 줘');assert.equal(await text(),'파도가 분다. 밤이 온다.','조사도 받침에 맞게');
    await say('되돌려 줘');assert.equal(await text(),'바람이 분다. 밤이 온다.');
    await say('마지막 문장 지워 줘');assert.equal(await text(),'바람이 분다.');
    await say('칼을 창으로 바꿔 줘');assert.equal(await text(),'바람이 분다. 칼을 창으로 바꿔 줘','글에 없는 말이면 시킨 말이 아니라 쓴 글');
    assert.equal(await page.evaluate(()=>S.cards[0].text),await text());
    // 짧게 누르면 켜진 채 · 쉬어서 브라우저가 먼저 끝내도 이어서 들음 · 다시 누르면 끝
    await touch('touchStart',await spot());await touch('touchEnd');await page.waitForFunction(()=>VO&&VO.live);await page.evaluate(()=>{const r=window.REC;r.say('하나');r.onend()});await page.waitForTimeout(40);await page.evaluate(()=>window.REC.say('둘'));
    await touch('touchStart',await spot());await touch('touchEnd');await page.waitForFunction(()=>!VO);assert.ok((await text()).endsWith('하나 둘'));
    await page.evaluate(()=>{window.DENY='service-not-allowed'});await touch('touchStart',await spot());await page.waitForTimeout(400);await touch('touchEnd');assert.match(await hint(),/키보드의 마이크/);
    // 하루 목표를 고칠 때는 쓰는 칸만 남기지 않음
    assert.deepEqual(await page.evaluate(()=>{const was=visualViewport.height;Object.defineProperty(visualViewport,'height',{value:was-330,configurable:true});const r=[];for(const q of ['.wrgoal input','.wrta']){document.querySelector(q).focus();dotFit();r.push(document.documentElement.classList.contains('dotkb'))}document.activeElement.blur();delete visualViewport.height;dotFit();return r}),[false,true]);
    // 숫자 키보드에는 Enter 가 없으므로 단추로도 화 번호로 감
    await page.evaluate(()=>{dotSet({ro:false});wrGo({id:null,ep:null,page:false,v:'board'})});const num=page.getByLabel('화 번호로 가기',{exact:true}),run=page.getByLabel('화 번호로 가기 실행');assert.equal(await run.isVisible(),false);
    await num.fill('3');await run.tap();await page.waitForFunction(()=>{const r=document.querySelector('.dblane[data-i="2"]').getBoundingClientRect();return r.left>=0&&r.left<60});assert.equal(await num.inputValue(),'');await page.evaluate(()=>wrGo({v:null}));
    // 밝은 색 · 어두운 색
    const now=()=>page.evaluate(()=>dotColor());await page.emulateMedia({colorScheme:'light'});
    await page.evaluate(()=>dotSet({c:'sage'}));assert.equal(await now(),'sage');await page.getByLabel('집필실 설정').tap();await page.getByRole('tab',{name:'색 · 질감'}).tap();
    await page.getByRole('button',{name:'기기에 맞춰'}).tap();await page.getByRole('group',{name:'어두운 색'}).getByLabel('바다').tap();assert.equal(await now(),'sage','쓰던 밝은 색 그대로');
    await page.emulateMedia({colorScheme:'dark'});await page.waitForFunction(()=>document.documentElement.dataset.theme==='ocean');
    await page.getByRole('button',{name:'직접 고르기'}).tap();await page.emulateMedia({colorScheme:'light'});await page.waitForTimeout(100);assert.equal(await now(),'ocean');
    assert.deepEqual(d.problems,[]);
  }finally{await browser.close();srv.close()}
});
