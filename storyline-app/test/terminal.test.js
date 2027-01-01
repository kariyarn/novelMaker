// 터미널 모드: 쓰기(terminal/memo.js) · 대기함(inbox.js) · 켜는 파일(terminalLink.js) · 카드로 넣기(src/features/terminal.js)
const test=require('node:test'),assert=require('node:assert');
const fs=require('fs'),path=require('path'),os=require('os'),vm=require('vm');
const {spawnSync}=require('child_process');
const {createMemo,summary,fit,readSettings,writeSettings}=require('../terminal/memo');
const {createSession,createUploader}=require('../terminal/cloud');
const {createTerminalLink,launcherText}=require('../terminalLink');

const WORKS=[{id:'w1',name:'여름 원고',updated:5},{id:'w2',name:'반지하',updated:1,current:true},{id:'w3',name:'보관함',updated:9,archived:true}];
const tmp=t=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'nm-term-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));return d};
function open(inbox,o={}){
  const out=[],M=createMemo({works:()=>WORKS,inbox,say:s=>out.push(s),pid:100,isAlive:()=>false,...o});
  M.start();return {M,out,type:(...L)=>L.map(l=>M.feed(l)).pop(),last:()=>out[out.length-1]};
}
const recs=(inbox,id)=>{try{return fs.readFileSync(path.join(inbox,id+'.jsonl'),'utf8').trim().split('\n').map(l=>JSON.parse(l))}catch(e){return []}};
const texts=(inbox,id)=>recs(inbox,id).map(r=>r.text);
const drafts=inbox=>{try{return fs.readdirSync(path.join(inbox,'drafts'))}catch(e){return []}};

test('작품 고르기: 최근 작품이 먼저 · 보관한 작품은 빼고 · 틀린 번호는 다시', t=>{
  const d=tmp(t),{type,out,last}=open(d);
  assert.deepEqual(out.filter(l=>/^ {2}\d\./.test(l)),['  1. 반지하 (최근)','  2. 여름 원고']);
  type('3');assert.match(last(),/번호를 적어/);type('0');assert.match(last(),/번호를 적어/);
  type('2');assert.match(last(),/^\[여름 원고\]/);
  assert.equal(open(d).type('/끝'),true);
  const e=open(d);e.type('');assert.match(e.last(),/^\[반지하\]/);      // Enter 만: 1번
});
test('여러 줄 저장 · 이어서 새 메모 · 빈 메모는 안 남김 · 한글 자판 명령 · 다른 작품으로', t=>{
  const d=tmp(t),{type,last}=open(d);
  type('1','','  첫 줄','','둘째 줄','','/저장');assert.match(last(),/1장째/);
  type('/저장');assert.match(last(),/아직 쓴 글이/);
  type('두 번째 메모','/ㄴ');assert.match(last(),/2장째/);
  assert.deepEqual(texts(d,'w2'),['  첫 줄\n\n둘째 줄','두 번째 메모']);
  type('/작품','2','여름 글','/S');assert.deepEqual(texts(d,'w1'),['여름 글']);
  const ids=[...recs(d,'w1'),...recs(d,'w2')].map(r=>r.id);assert.equal(new Set(ids).size,3);assert.deepEqual(drafts(d),[]);
  assert.equal(type('/끝'),true);
});
test('명령과 비슷한 글은 본문 · 풀어쓴 한글(NFD)도 알아들음', t=>{
  const d=tmp(t),{type}=open(d);
  type('1','/저장 버튼을 눌렀다','나는 /끝 이라고 적었다','/저장'.normalize('NFD'));
  assert.deepEqual(texts(d,'w2'),['/저장 버튼을 눌렀다\n나는 /끝 이라고 적었다']);
});
test('쓰던 글이 있을 때 끝내기 · 취소는 먼저 물어봄', t=>{
  const d=tmp(t),{type,last}=open(d);
  type('1','글','/끝');assert.match(last(),/1\. 저장/);type('?');assert.match(last(),/가운데 하나/);
  assert.equal(type('3'),false);type('더','/취소','2','/취소');assert.equal(type('1'),false);
  assert.equal(type('/저장'),false);assert.deepEqual(texts(d,'w2'),[]);
  type('남길 글','/끝');assert.equal(type('1'),true);assert.deepEqual(texts(d,'w2'),['남길 글']);
});
test('화면 정리: 쓰던 글은 그대로 다시 보여 줌 · 고르는 중 · 묻는 중에도', t=>{
  const d=tmp(t);let out=null,n=0;const o=open(d,{wipe:()=>{n++;out.length=0}}),{type}=o;out=o.out;
  type('/clear');assert.equal(n,1);assert.ok(out.includes('  1. 반지하 (최근)'));
  type('1','하나','둘','/정리');assert.equal(n,2);assert.deepEqual(out.slice(-1),['  │ 하나\n  │ 둘']);assert.ok(out.some(l=>/^\[반지하\]/.test(l)));
  type('/끝','/칟ㅁㄱ');assert.match(o.last(),/1\. 저장/);type('3','셋','/저장');
  assert.deepEqual(texts(d,'w2'),['하나\n둘\n셋']);assert.deepEqual(drafts(d),[]);
  const l=open(d,{pid:7,isAlive:()=>true});l.type('1','남은 글');const r=open(d);r.type('1','/clear');assert.match(r.last(),/1\. 이어 쓰기/);r.type('2');assert.equal(texts(d,'w2').pop(),'남은 글');
});
test('보기 · 줄지움 · 목록', t=>{
  const d=tmp(t),{type,out,last}=open(d);type('1','/보기');assert.match(last(),/아직 쓴 글이/);type('/u');assert.match(last(),/아직 쓴 글이/);type('/목록');assert.match(last(),/아직 없어요/);
  type('가 나','다','/ㅍ');assert.equal(last(),'  공백 빼고 3자');assert.equal(out[out.length-2],'  │ 가 나\n  │ 다');
  type('/ㅕ');assert.match(last(),/지웠어요: 다/);assert.equal(fs.readFileSync(path.join(d,'drafts','w2-100.txt'),'utf8'),'가 나');
  type('/저장','/작품','2','','긴'.repeat(50),'/저장','/l');
  assert.deepEqual(out.slice(-2),['  1. [반지하] 가 나','  2. [여름 원고] '+'긴'.repeat(40)+'…']);assert.deepEqual(texts(d,'w2'),['가 나']);
  type('혼자','/줄지움');assert.deepEqual(drafts(d),[]);
});
test('입력이 끝나면(Ctrl+D) 쓰던 글을 저장', t=>{
  const d=tmp(t),{M,type}=open(d);type('1','마지막 글');M.end();
  assert.deepEqual(texts(d,'w2'),['마지막 글']);assert.deepEqual(drafts(d),[]);
});
test('갑자기 닫힌 창의 글: 이어 쓰기 · 저장 · 버리기 · 켜져 있는 다른 창 것은 안 건드림', t=>{
  const d=tmp(t);
  const left=(pid,...L)=>open(d,{pid,isAlive:()=>true}).type(...L);      // 저장하지 않고 닫힌 창
  left(1,'1','버릴 글');left(2,'1','저장할 글');left(3,'1','하나','둘');left(4,'1','쓰는 중');left(5,'2','다른 작품');
  const {type,out}=open(d,{isAlive:p=>p===4}),asked=()=>out.filter(l=>l.includes('│')).pop();
  type('1');assert.match(asked(),/버릴 글/);type('3');assert.match(asked(),/저장할 글/);type('2');assert.match(asked(),/하나\n.*둘/);type('1');
  type('셋','/저장');
  assert.deepEqual(texts(d,'w2'),['저장할 글','하나\n둘\n셋']);assert.deepEqual(drafts(d).sort(),['w1-5.txt','w2-4.txt']);
});
test('저장에 실패하면 저장했다고 하지 않고 글을 남김', t=>{
  const d=tmp(t),{M,type,out}=open(d);
  fs.mkdirSync(path.join(d,'w2.jsonl'));      // 파일을 못 쓰게
  type('1','소중한 글','/저장');assert.ok(out.some(l=>/저장하지 못했어요/.test(l)));assert.ok(!out.some(l=>/✓/.test(l)));assert.equal(M.failed(),true);
  assert.deepEqual(drafts(d),['w2-100.txt']);
  fs.rmdirSync(path.join(d,'w2.jsonl'));type('/저장');assert.deepEqual(texts(d,'w2'),['소중한 글']);assert.equal(M.failed(),false);
});

/* 화면 쪽 (진짜 terminal.js 를 가짜 작품으로) */
function screen(kinds=[{id:'scene'},{id:'memo'}]){
  let n=0;const ctx={Number,Array,Set,busy:'',toasts:[],flushed:0,S:{cards:[],trash:[],kinds},autoLinkCard(){},act:f=>f(),wlAdd(){},wlNs:s=>s.length,noteBridge:{defaultKind:()=>'scene'}};
  ctx.newCard=(kind,text)=>({id:'u'+(++n),kind,text,created:1});ctx.toast=s=>ctx.toasts.push(s);ctx.flushWork=()=>{ctx.flushed++};ctx.claudeBusy=w=>w!=='w2'?'다른 작품':ctx.busy;
  vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'..','src','features','terminal.js'),'utf8')+';this.terminalBridge=terminalBridge',ctx);
  return ctx;
}
function link(d,scr,o={}){
  const lib={current:'w2'};
  return {lib,L:createTerminalLink({userData:d,store:{library:()=>lib,dirs:{main:path.join(d,'작품들'),mirror:path.join(d,'data')}},logError:(w,e)=>{throw e},openPath:async()=>'',callMain:async js=>vm.runInContext(js,scr),...o})};
}
test('터미널 → 대기함 → 카드: 분류 · 만든 때 · 잠긴 동안 기다림 · 다른 작품은 그대로 · 두 번 안 넣음', async t=>{
  const d=tmp(t),scr=screen(),{L,lib}=link(d,scr),{type}=open(L.inboxDir,{now:()=>777});
  type('1','반지하 메모','/저장','/작품','2','여름 메모','/저장');
  scr.busy='잠김';await L.pump();assert.equal(scr.S.cards.length,0);
  scr.busy='';await L.pump();
  assert.deepEqual(scr.S.cards.map(c=>[c.text,c.kind,c.created]),[['반지하 메모','memo',777]]);assert.equal(scr.flushed,1);
  assert.deepEqual(texts(L.inboxDir,'w1'),['여름 메모']);assert.ok(!fs.readdirSync(L.inboxDir).some(n=>n.startsWith('w2')));
  await L.pump();assert.equal(scr.S.cards.length,1);
  const rec={id:scr.S.cards[0].term.rid,at:1,text:'반지하 메모'},again=screen();      // 앱을 다시 켠 뒤 같은 줄: 카드 · 휴지통의 표시로 앎
  again.S.cards=[...scr.S.cards];again.terminalBridge.ingest('w2',[rec]);assert.equal(again.S.cards.length,1);
  again.S.trash=[{type:'card',data:again.S.cards.pop()}];again.terminalBridge.ingest('w2',[rec]);assert.equal(again.S.cards.length,0);
  assert.equal(scr.terminalBridge.ingest('w2',[null,{},{id:'x',text:' '},{id:3,text:'글'}]).cards,0);assert.equal(lib.current,'w2');
  const no=screen([{id:'scene'}]);no.terminalBridge.ingest('w2',[{id:'a',at:1,text:'글'},{id:'a',at:1,text:'글'}]);assert.deepEqual(no.S.cards.map(c=>c.kind),['scene']);
});
test('켜는 파일: 풀어 둔 프로그램이 혼자서 돌아감 · 같으면 다시 쓰지 않음', async t=>{
  const d=tmp(t),{L}=link(path.join(d,"한글 폴더 it's"),screen());
  const p=L.install(),base=path.dirname(p),m=fs.statSync(p).mtimeMs;L.install();assert.equal(fs.statSync(p).mtimeMs,m);
  const c=await L.command();assert.equal(c.ok,true);assert.ok(c.value.includes('novel.'));assert.equal((await L.open()).ok,true);
  const main=path.join(d,'main');fs.mkdirSync(path.join(main,'works'),{recursive:true});fs.writeFileSync(path.join(main,'library.json'),JSON.stringify({current:'w9',novels:[{id:'w9',name:'혼자'}]}));
  const r=spawnSync(process.execPath,[path.join(base,'terminal','memo.js'),'--data',main,'--inbox',L.inboxDir,'--pipe'],{input:'1\n한글 메모\n둘째 줄\n/저장\n끝나며 저장\n',encoding:'utf8',env:{...process.env,ELECTRON_RUN_AS_NODE:'1'}});
  assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/\[혼자\]/);assert.deepEqual(texts(L.inboxDir,'w9'),['한글 메모\n둘째 줄','끝나며 저장']);
  if(process.platform!=='win32'){const s=spawnSync(p,['--pipe'],{input:'/끝\n',encoding:'utf8'});assert.equal(s.status,0,s.stderr);assert.match(s.stdout,/터미널 메모/)}
});
test('켜는 파일 글: 경로의 % 와 따옴표', ()=>{
  assert.match(launcherText(true,'C:\\앱 100%\\a.exe',['x']),/"C:\\앱 100%%\\a\.exe" "x" %\*\r\n/);
  assert.ok(launcherText(false,"/it's/a",['x']).includes("'/it'\\''s/a' 'x'"));
});
test('novel 명령(윈도우): 등록 · 해제 · 켤 때 맞춤 · 남의 명령은 안 건드림 · PATH 에 없으면 안 함', async t=>{
  const d=tmp(t),apps=path.join(d,'Microsoft','WindowsApps'),shim=path.join(apps,'novel.cmd');
  const mk=(PATH,exe='a.exe')=>link(d,screen(),{platform:'win32',exe,env:{LOCALAPPDATA:d,PATH}}).L,L=mk('C:\\x;'+apps.toUpperCase()+'\\');
  assert.equal((await mk('C:\\x').register()).ok,false);assert.equal(L.registered(),false);
  assert.equal((await L.register()).ok,true);assert.equal(L.registered(),true);assert.equal(fs.readFileSync(shim,'utf8'),fs.readFileSync(L.launcher,'utf8'));
  assert.equal((await L.unregister()).ok,true);assert.ok(!fs.existsSync(shim));
  fs.writeFileSync(shim,'@echo 남의 것');assert.equal((await L.register()).ok,false);await L.unregister();assert.equal(fs.readFileSync(shim,'utf8'),'@echo 남의 것');
});
test('novel 명령(맥): 셸 설정의 다른 줄은 그대로 · 두 번 등록해도 한 줄', async t=>{
  const d=tmp(t),rc=path.join(d,'.zshrc'),{L}=link(path.join(d,"it's 앱"),screen(),{platform:'darwin',home:d,env:{SHELL:'/bin/zsh'}});
  fs.writeFileSync(rc,'export A=1\nalias novel2=x\n');
  await L.register();assert.equal((await L.register()).fresh,true);assert.equal(L.registered(),true);
  const s=fs.readFileSync(rc,'utf8');assert.equal(s.split('\n').filter(l=>l.startsWith('alias novel=')).length,1);assert.ok(s.startsWith('export A=1\nalias novel2=x\n'));
  if(process.platform!=='win32'){const r=spawnSync('bash',['-O','expand_aliases','-c',`source "$1"\neval 'novel --pipe'`,'x',rc],{input:'/끝\n',encoding:'utf8'});assert.match(r.stdout,/터미널 메모/,r.stderr)}
  await L.unregister();assert.equal(fs.readFileSync(rc,'utf8'),'export A=1\nalias novel2=x\n');assert.equal(L.registered(),false);
});

/* ---------- 클라우드로 바로 올리기 ---------- */
const {fakeSupabase}=require('./fakeSupabase');
const {createCloud}=require('../storage/cloud');
const {SyncError}=require('../storage/syncCore');
async function account(sb,login=true){
  let s=null;const c=createCloud({url:'http://x',key:'k',fetch:sb.fetch,session:{read:()=>s,write:v=>{s=v}},sha:x=>x,SyncError});
  if(login)assert.equal((await c.signIn(sb.email,sb.pw)).ok,true);return c;
}
const server=()=>Object.assign(fakeSupabase({key:'k'}),{email:'me@x.com',pw:'pw'});
test('사무실에서 저장 → 서버 → 집 앱의 카드: 앱을 안 열어도 · 다른 작품은 서버에 남고 · 한 번만', async t=>{
  const sb=server(),A=link(tmp(t),screen(),{cloud:await account(sb)}).L,scr=screen(),B=link(tmp(t),scr,{cloud:await account(sb)}).L;
  open(A.inboxDir,{now:()=>777}).type('1','사무실 글','/저장','/작품','2','여름 글','/저장');
  assert.deepEqual(await A.upload(),{ok:true,n:2});assert.deepEqual(texts(A.inboxDir,'w2'),[]);
  assert.deepEqual((await (await account(sb)).inbox.take('w2')),[]);      // 메모를 모르는 옛 앱이 가져가 지우지 않음
  scr.busy='쓰는 중';await B.take();assert.equal(sb.db('u1').inbox.length,2);
  scr.busy='';await B.take();
  assert.deepEqual(scr.S.cards.map(c=>[c.text,c.created]),[['사무실 글',777]]);assert.equal(scr.S.cards[0].id,scr.S.cards[0].term.rid);
  assert.deepEqual(sb.db('u1').inbox.map(r=>r.work),['memo_w1']);await B.take();assert.equal(scr.S.cards.length,1);
});
test('못 올리면 대기함에 그대로 · 까닭을 남김 · 다시 되면 올림', async t=>{
  const d=tmp(t),sb=server(),cloud=await account(sb),{L}=link(d,screen(),{cloud}),{type}=open(L.inboxDir);type('1','글','/저장');
  const put=cloud.memos.put;cloud.memos.put=async()=>{throw new Error('끊김')};
  const errs=[];const L2=link(d,screen(),{cloud,logError:(w,e)=>errs.push(e.message)}).L;
  assert.equal((await L2.upload()).ok,false);assert.deepEqual(errs,['끊김']);assert.equal(JSON.parse(fs.readFileSync(path.join(L.inboxDir,'cloud.json'),'utf8')).error,'끊김');
  type('둘째','/저장');cloud.memos.put=put;assert.equal((await L.upload()).n,2);
  assert.deepEqual(sb.db('u1').inbox.map(r=>r.items[0].text),['글','둘째']);
  const o=link(tmp(t),screen(),{cloud:await account(sb,false)}).L;open(o.inboxDir).type('1','로그인 전','/저장');
  assert.match((await o.upload()).error,/로그인/);assert.deepEqual(texts(o.inboxDir,'w2'),['로그인 전']);
});
test('켜진 앱: 지금 연 작품은 카드로 넣게 두고 다른 작품만 올림 · 오래 못 넣으면 그것도', async t=>{
  const sb=server(),d=tmp(t),{L}=link(d,screen(),{cloud:await account(sb)});open(L.inboxDir).type('1','지금 작품','/저장','/작품','2','다른 작품','/저장');
  await L.upload({keep:'w2'});assert.deepEqual(sb.db('u1').inbox.map(r=>r.work),['memo_w1']);assert.deepEqual(texts(L.inboxDir,'w2'),['지금 작품']);
  const old=new Date(Date.now()-3*60*1000);fs.utimesSync(path.join(L.inboxDir,'w2.jsonl'),old,old);
  await L.upload({keep:'w2'});assert.equal(sb.db('u1').inbox.length,2);
});
test('설정: 저장하면 화면 비우기 · 단축키 바꾸기 · 쓰던 글은 그대로', t=>{
  const d=tmp(t);let n=0;const {type,out,last}=open(d,{wipe:()=>{n++}});
  type('1','하나','/저장');assert.equal(n,1);assert.match(last(),/1장째/);assert.equal(out.filter(l=>/✓/.test(l)).length,1);
  type('쓰던 글','/설정','1');assert.equal(readSettings(d).clear,false);type('2');assert.equal(readSettings(d).key,'f2');type('2');assert.equal(readSettings(d).key,'');
  type('','/저장');assert.equal(n,1);assert.deepEqual(texts(d,'w2'),['하나','쓰던 글']);
  writeSettings(d,{key:'이상한 값'});assert.equal(readSettings(d).key,'ctrl+s');
});
test('터미널에서 바로 올리기: 모든 작품 · 못 보내면 되돌려 놓음 · 꺼진 창이 보내던 것도 · 켜진 창 것은 안 건드림', async t=>{
  const d=tmp(t),sb=server(),cloud=await account(sb),mk=o=>createUploader({inbox:d,cloud,pid:100,isAlive:p=>p===4,wait:async()=>{},...o});
  open(d).type('1','하나','/저장','/작품','2','여름','/저장');
  const U=mk(),put=cloud.memos.put;cloud.memos.put=async()=>{throw new Error('끊김')};
  const bad=await U.run();assert.equal(bad.error,'끊김');assert.equal(U.waiting(),true);assert.deepEqual([texts(d,'w1'),texts(d,'w2')],[['여름'],['하나']]);assert.ok(!fs.readdirSync(d).some(n=>/sending/.test(n)));
  cloud.memos.put=put;
  const line=x=>JSON.stringify({id:x,at:1,text:x})+'\n';fs.writeFileSync(path.join(d,'w2.3.sending'),line('꺼진 창'));fs.writeFileSync(path.join(d,'w2.4.sending'),line('켜진 창'));
  const [a,b]=await Promise.all([U.run(),U.run()]);assert.equal(a.n,3);assert.equal(a,b);assert.equal(U.waiting(),false);
  assert.deepEqual(sb.db('u1').inbox.map(r=>r.items[0].text).sort(),['꺼진 창','여름','하나']);assert.ok(fs.existsSync(path.join(d,'w2.4.sending')));
  const out=createUploader({inbox:d,cloud:await account(sb,false)});open(d).type('1','로그인 전','/저장');assert.equal((await out.run()).login,true);assert.deepEqual(texts(d,'w2'),['로그인 전']);
});
test('로그인 정보: 잠가서 남김 · 다른 창이 바꾸면 따라감 · 못 풀면 로그아웃된 것으로 · 못 남기면 이 창에서만', t=>{
  const file=path.join(tmp(t),'session.json'),warns=[];let opened=0;
  const lock={seal:x=>Buffer.from(x).toString('hex'),open:x=>{opened++;return Buffer.from(x,'hex').toString()}},mk=(l=lock)=>createSession({file,lock:l,warn:w=>warns.push(w)});
  const A=mk(),B=mk();assert.equal(A.read(),null);A.write({refresh:'비밀1'});assert.ok(!fs.readFileSync(file,'utf8').includes('비밀1'));
  assert.equal(B.read().refresh,'비밀1');B.read();assert.equal(opened,1);B.write({refresh:'비밀2'});assert.equal(A.read().refresh,'비밀2');
  const C=mk({...lock,open(){throw new Error('x')}});assert.equal(C.read(),null);C.read();assert.equal(warns.length,1);
  A.write(null);assert.equal(B.read(),null);assert.ok(!fs.existsSync(file));
  const D=mk({...lock,seal(){throw new Error('x')}});D.write({refresh:'r'});assert.equal(D.read().refresh,'r');assert.equal(warns.length,2);
  const real=createSession({file});real.write({refresh:'진짜'});assert.equal(createSession({file}).read().refresh,'진짜');      // 이 컴퓨터의 진짜 잠금
  if(process.platform==='win32')assert.ok(!fs.readFileSync(file,'utf8').includes('진짜'));else assert.equal(fs.statSync(file).mode&0o777,0o600);
});
test('/로그인 · /로그아웃: 비밀번호는 다듬지 않고 넘김 · 쓰던 글은 그대로 · 글에 섞이지 않음', async t=>{
  const d=tmp(t),asked=[];let me=null,n=0;
  const account={user:()=>me,signIn:async(e,p)=>{asked.push([e,p]);if(p!==' /끝 ')return {ok:false,error:'틀림'};me={email:e};return {ok:true}},signOut:async()=>{me=null}};
  const {M,type,out,last}=open(d,{account,onLogin:()=>{n++}});
  type('/로그인','');assert.equal(M.secret(),false);
  type('1','쓰던 글','/로그인',' me@x.com ');assert.equal(M.secret(),true);type('아님');assert.equal(M.secret(),false);await M.pending();assert.match(last(),/틀림/);
  type('/login','me@x.com',' /끝 ');await M.pending();assert.match(last(),/✓ 로그인/);assert.equal(n,1);assert.deepEqual(asked[1],['me@x.com',' /끝 ']);
  type('/로그인');assert.match(last(),/이미/);type('/저장','/로그아웃');await M.pending();assert.equal(me,null);
  assert.deepEqual(texts(d,'w2'),['쓰던 글']);assert.ok(!out.some(l=>l.includes('아님')));
});
test('/메모장: 쓰던 글을 열고 고친 글을 가져옴 (BOM · CRLF) · 비우기 · 고치는 중에 닫힌 창', t=>{
  const d=tmp(t);let file='';const {M,type,out,last}=open(d,{editor:f=>{file=f}});
  type('1','하나','둘','/메모장');assert.equal(fs.readFileSync(file,'utf8'),'\uFEFF하나\r\n둘');
  type('딴 글');assert.match(last(),/고치는 중/);
  fs.writeFileSync(file,'\uFEFF하나\r\n고친 둘\r\n셋\r\n');M.edited();assert.ok(out.includes('  │ 하나\n  │ 고친 둘\n  │ 셋'));M.edited();
  type('넷','/저장');assert.deepEqual(texts(d,'w2'),['하나\n고친 둘\n셋\n넷']);
  type('지울 글','/e');fs.writeFileSync(file,'\uFEFF');type('');assert.match(last(),/비어 있어요/);type('/저장');assert.equal(texts(d,'w2').length,1);
  type('/ㄷ');fs.writeFileSync(file,'\uFEFF새 글\r\n둘째');const r=open(d,{pid:7});r.type('1');assert.ok(r.out.includes('  │ 새 글\n  │ 둘째'));r.type('2');assert.equal(texts(d,'w2').pop(),'새 글\n둘째');
});
test('작은 창의 작품 목록: 한 화면씩 · 화살표 · 긴 이름은 잘라서 한 줄에', t=>{
  const many=Array.from({length:12},(_,i)=>({id:'k'+i,name:(i===1?'아주'.repeat(30):'작품')+i,updated:99-i}));
  const o=open(tmp(t),{works:()=>many,size:()=>({rows:9,cols:30}),wipe:()=>{o.out.length=0}}),{M,out,type,last}=o;
  const nums=()=>out.map(l=>/^([> ]) (\d+)\./.exec(l)).filter(Boolean).map(m=>m[1].trim()+m[2]);
  assert.deepEqual(nums(),['>1','2','3','4']);assert.ok(out.length<=8);assert.ok(out.every(l=>[...l].reduce((n,c)=>n+(c>'\u1100'?2:1),0)<=30),out.join('\n'));
  M.move('down');assert.deepEqual(nums(),['1','>2','3','4']);M.move('pagedown');assert.deepEqual(nums(),['5','>6','7','8']);assert.match(last(),/2\/3쪽/);
  M.move('end');assert.deepEqual(nums(),['9','10','11','>12']);M.move('down');M.move('up');assert.equal(M.move('x'),false);
  type('');assert.match(last(),/^\[작품10\]/);assert.equal(M.move('up'),false);assert.equal(fit('가나다',6),'가나다');assert.equal(fit('가나다라',6),'가나…');
});
test('끝낼 때의 한 줄 · 윈도우는 화면이 지워진 뒤에 보여 줌', t=>{
  assert.match(summary({count:2,r:{ok:true,n:1},waiting:false}),/^✓ .*2장.*클라우드로 보냈어요/);
  assert.match(summary({count:1,r:{ok:false,login:true,error:'로그인 안 함'},waiting:true}),/^! .*1장[^]*로그인 안 함[^]*\/로그인/);
  assert.match(summary({count:0,r:{ok:true,n:0},waiting:false}),/메모 없이/);
  const c=launcherText(true,'a.exe',['x'],{result:'C:\\r.txt',hold:true});assert.match(c,/"x" "--result" "C:\\r\.txt" %\*/);assert.ok(c.indexOf('type "C:\\r.txt"')>c.lastIndexOf('chcp %NM_CP%'));assert.match(c,/& pause & exit/);
});

test('켜자마자 로그인: 틀리면 다시 · 되면 작품 고르기 · Enter 는 건너뛰기 · 이미 로그인했으면 바로', async t=>{
  let me=null,n=0;const account={user:()=>me,signIn:async(e,p)=>{if(p!=='pw')return {ok:false,error:'틀림'};me={email:e};return {ok:true}},signOut:async()=>{me=null}};
  const mk=()=>{const out=[],M=createMemo({works:()=>[{id:'w1',name:'여름',updated:1}],inbox:tmp(t),say:s=>out.push(s),account,askLogin:true,onLogin:()=>{n++}});return {M,out,end:M.start()}};
  const listed=o=>o.some(l=>/1\. 여름/.test(l));
  const a=mk();assert.equal(a.end,false);assert.ok(a.out.some(l=>/이메일/.test(l)));assert.ok(!listed(a.out));
  a.M.feed('me@x.com');assert.equal(a.M.secret(),true);a.M.feed('아님');await a.M.pending();assert.ok(a.out.some(l=>/틀림/.test(l)));assert.ok(!listed(a.out));
  a.M.feed('me@x.com');a.M.feed('pw');await a.M.pending();assert.ok(listed(a.out));assert.equal(n,1);
  assert.ok(listed(mk().out));
  me=null;const b=mk();assert.equal(b.M.feed(''),false);assert.ok(listed(b.out));assert.equal(me,null);
  assert.equal(mk().M.feed('/끝'),true);
});
