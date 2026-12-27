// 프리라이트 연결: Postbox 폴더 읽기 · 받은 글 고르기 · 이어 쓴 글 · 다른 기기와 맞춤 (freewriteLink.js · src/features/freewrite.js)
const test=require('node:test'),assert=require('node:assert');
const fs=require('fs'),path=require('path'),os=require('os'),vm=require('vm');
const {createFreewriteLink,findPostbox}=require('../freewriteLink');

/* 화면 쪽 (진짜 freewrite.js 를 가짜 작품으로) */
function screen(){
  let n=0;const ctx={Math,Date,String,Object,Array,JSON,console,UIP:{},UI:{},LIB:{current:'w1',novels:[]},busy:'',toasts:[],
    S:{cards:[],episodes:[{cardIds:[]}],shelves:[],kinds:[{id:'scene'},{id:'memo'}]},uid:()=>'u'+(++n),saveUIP(){},autoLinkCard(){},act:f=>f(),brs:c=>c.branches||[]};
  ctx.newCard=(kind,text)=>({id:ctx.uid(),kind,text});ctx.toast=t=>ctx.toasts.push(t);
  ctx.claudeBusy=w=>w!==ctx.LIB.current?'다른 작품':ctx.busy;
  vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'..','src','features','freewrite.js'),'utf8')+';this.B=freewriteBridge',ctx);
  return ctx;
}
function setup(){
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'fw-')),box=path.join(d,'Postbox');
  for(const f of ['A','B','C'])fs.mkdirSync(path.join(box,f),{recursive:true});
  let n=0;const put=(p,t)=>{const x=path.join(box,p);fs.writeFileSync(x,t);const at=new Date(Date.now()-60000+(++n)*1000);fs.utimesSync(x,at,at)};
  const lib={current:'w1',novels:[{id:'w1'},{id:'w2'}]},w=screen();
  const mk=(scr=w,file='freewrite.json')=>createFreewriteLink({file:path.join(d,file),store:{library:()=>lib},logError:()=>{},find:()=>box,
    callMain:async js=>{scr.LIB.current=lib.current;return vm.runInContext(js.replace('typeof freewriteBridge','typeof B').replace(/freewriteBridge\./g,'B.'),scr)}});
  const texts=(scr=w)=>scr.S.cards.map(c=>c.text);
  return {d,box,put,lib,w,mk,texts};
}
const wait=async F=>(await F.inbox()).wait.map(x=>x.src);
const tick=()=>new Promise(r=>setTimeout(r,3));

test('받은 글에 모으고 · 넣기 · 안 받기 · 꺼내기 · 두 번 안 넣음 · 파일은 그대로', async()=>{
  const {box,put,lib,w,mk,texts}=setup();
  put('A/004.txt','\uFEFF004\r\n본문\n');put('A/시험.txt','ㅁㄴㅇ');put('B/메모.txt','생각');put('C/일기.txt','오늘');put('A/빈.txt',' \n');fs.writeFileSync(path.join(box,'A','x.docx'),'x');
  let F=mk();assert.equal((await F.connect()).ok,true);assert.deepEqual(await wait(F),[]);      // 작품을 고르기 전에는 아무것도
  assert.equal((await F.setFolder('A',{work:'w1',kind:'scene'})).waiting,2);await F.setFolder('B',{work:'w2',kind:'memo'});
  assert.deepEqual((await wait(F)).sort(),['A/004.txt','A/시험.txt','B/메모.txt']);assert.deepEqual(texts(),[]);
  w.busy='쓰는 중';await F.decide('put',[{src:'A/004.txt',work:'w1',kind:'memo'}]);      // 눌러서 넣는 건 기다리지 않음
  assert.deepEqual(w.S.cards.map(c=>[c.text,c.kind]),[['004\n본문','memo']]);w.busy='';
  await F.decide('skip',[{src:'A/시험.txt'}]);await F.decide('put',[{src:'B/메모.txt',work:'w2',kind:'memo'}]);
  assert.equal((await F.inbox()).queued,1);assert.equal(texts().length,1);      // 다른 작품 글은 그 작품을 열 때까지 기다림
  put('A/시험.txt','ㅁㄴㅇ 이어서');F=mk();assert.deepEqual(await wait(F),[]);assert.equal(texts().length,1);      // 다시 켜도 · 안 받은 글을 이어 써도 안 물어봄
  assert.deepEqual((await F.inbox()).skip,['A/시험.txt']);await F.decide('back',[{src:'A/시험.txt'}]);assert.deepEqual(await wait(F),['A/시험.txt']);
  lib.current='w2';await F.pump();assert.ok(texts().includes('생각'));assert.equal((await F.inbox()).queued,0);
  assert.equal(fs.readFileSync(path.join(box,'C','일기.txt'),'utf8'),'오늘');assert.equal(fs.readdirSync(path.join(box,'A')).length,4);
});
test('바로 넣기 · 쓰는 중이면 기다림 · 이어 쓰면 따라감 · 지운 글을 이어 쓰면 받은 글로', async()=>{
  const {put,w,mk,texts}=setup(),F=mk();await F.connect();await F.setFolder('A',{work:'w1',kind:'scene',auto:true});
  w.busy='쓰는 중';put('A/a.txt','가나');await F.pump();assert.deepEqual(texts(),[]);w.busy='';await F.pump();assert.deepEqual(texts(),['가나']);
  put('A/a.txt','가나다');await F.pump();assert.deepEqual(texts(),['가나다']);
  w.S.cards=[];await F.pump();assert.deepEqual(texts(),[]);      // 지운 그대로
  put('A/a.txt','가나다라');await F.pump();assert.deepEqual(texts(),[]);
  const b=await F.inbox();assert.deepEqual(b.wait.map(x=>[x.src,x.gone]),[['A/a.txt',true]]);
  await F.decide('put',[{src:'A/a.txt',work:'w1',kind:'scene'}]);assert.deepEqual(texts(),['가나다라']);
});
test('다른 기기: 넣은 글 · 안 받은 글이 거기서 다시 들어오지 않음', async()=>{
  const {put,w,mk,texts}=setup(),F=mk();await F.connect();put('A/a.txt','하나');put('A/b.txt','둘');await F.setFolder('A',{work:'w1',kind:'scene'});
  await F.decide('put',[{src:'A/a.txt',work:'w1'}]);await F.decide('skip',[{src:'A/b.txt'}]);await F.pump();
  const w2=screen(),G=mk(w2,'other.json');w2.UIP=JSON.parse(JSON.stringify(w.UIP));      // 취향만 동기화됨 (그 작품에서 카드는 지웠다고 침)
  await G.connect();await G.setFolder('A',{work:'w1',kind:'scene',auto:true});await G.pump();
  assert.deepEqual(texts(w2),[]);assert.deepEqual(await wait(G),[]);
  await tick();await G.decide('back',[{src:'A/b.txt'}]);await G.pump();assert.deepEqual(await wait(G),['A/b.txt']);      // 여기서 꺼낸 건 예전 기록에 덮이지 않음
});
test('지워진 작품 · 막 내려오는 파일 · 받지 않기 · 드라이브 꺼짐', async()=>{
  const {box,put,lib,mk,texts}=setup(),F=mk();await F.connect();await F.setFolder('A',{work:'w2',kind:'scene',auto:true});
  fs.writeFileSync(path.join(box,'A','막.txt'),'쓰는 중');await F.pump();assert.deepEqual(await wait(F),[]);
  put('A/a.txt','글');await F.pump();lib.novels=[{id:'w1'}];await F.pump();assert.deepEqual(await wait(F),['A/a.txt']);assert.deepEqual(texts(),[]);
  await F.setFolder('A',null);assert.deepEqual(await wait(F),[]);await F.setFolder('A',{work:'w1',kind:'scene'});
  fs.renameSync(box,box+'-x');await F.pump();assert.match(F.status().error,/안 보여요/);
  fs.renameSync(box+'-x',box);await F.pump();assert.equal(F.status().error,'');
});
test('양쪽에서 이어 씀: 덧붙인 부분만 바로 아래 새 카드 · 앞을 고쳤으면 갈래', ()=>{
  const w=screen(),send=t=>w.B.ingest('w1',[{src:'A/a.txt',text:t,kind:'scene',had:true}]),texts=()=>w.S.cards.map(c=>c.text);
  w.B.ingest('w1',[{src:'A/a.txt',text:'가나',kind:'scene'}]);const c=w.S.cards[0];w.S.cards.push({id:'z',text:'다른 카드'});w.S.episodes[0].cardIds=[c.id,'z'];
  c.text='가나 내가 이어 씀';send('가나 마바');
  assert.deepEqual(texts(),['가나 내가 이어 씀','마바','다른 카드']);assert.equal(w.S.episodes[0].cardIds[1],w.S.cards[1].id);      // 화 안에서도 바로 아래
  send('가나 마바사');assert.deepEqual(texts(),['가나 내가 이어 씀','마바사','다른 카드']);      // 또 이어 쓰면 그 카드가 따라감
  w.S.cards[1].text='마바사 고침';send('가나 마바사 아자');assert.deepEqual(texts(),['가나 내가 이어 씀','마바사 고침','아자','다른 카드']);
  send('가나 마바사 아자');assert.equal(w.S.cards.length,4);
  send('앞을 고침 마바사 아자');assert.deepEqual([...c.branches.map(b=>b.text)],['앞을 고침 마바사 아자']);assert.equal(w.S.cards.length,4);
  send('앞을 또 고침');assert.deepEqual([...c.branches.map(b=>b.text)],['앞을 또 고침']);      // 안 고친 갈래는 새 글로
  assert.equal(c.text,'가나 내가 이어 씀');
  // 한글 마지막 글자가 바뀌며 이어진 경우
  const v=screen();v.B.ingest('w1',[{src:'s',text:'글을 쓰',kind:'scene'}]);v.S.cards[0].text+=' (고침)';v.B.ingest('w1',[{src:'s',text:'글을 쓴다',had:true}]);
  assert.deepEqual(v.S.cards.map(x=>x.text),['글을 쓰 (고침)','쓴다']);
  // 덧붙인 카드를 지웠으면 그 뒤에 쓴 것만
  const u=screen(),s2=t=>u.B.ingest('w1',[{src:'s',text:t,had:true}]);u.B.ingest('w1',[{src:'s',text:'하나',kind:'scene'}]);u.S.cards[0].text='하나!';s2('하나 둘');u.S.cards.splice(1,1);s2('하나 둘 셋');
  assert.deepEqual(u.S.cards.map(x=>x.text),['하나!','셋']);
});
test('맥 구글 드라이브에서 Postbox 찾기', {skip:process.platform==='win32'}, ()=>{
  const h=fs.mkdtempSync(path.join(os.tmpdir(),'fwh-')),p=path.join(h,'Library','CloudStorage','GoogleDrive-a@b.c','내 드라이브','Postbox');
  assert.equal(findPostbox(h),null);fs.mkdirSync(p,{recursive:true});assert.equal(findPostbox(h),p);
});
