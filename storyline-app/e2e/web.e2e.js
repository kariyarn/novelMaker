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
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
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
    assert.equal(files.get(work).device,'웹');      // 올린 기기 이름이 남음 (리눅스 브라우저는 그냥 '웹')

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

    // 설정 → 데이터: 클라우드 줄 (GitHub 줄은 웹에 없음)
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

    assert.deepEqual(A.problems.filter(p=>!/status of 400/.test(p)),[]);      // 400: 일부러 틀린 비밀번호assert.deepEqual(B.problems.filter(p=>!/net::ERR_ABORTED/.test(p)),[]);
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
