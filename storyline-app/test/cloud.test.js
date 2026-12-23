// 클라우드 동기화 테스트: 가짜 Supabase(메모리) 하나에 기기 두 대를 붙여서 로그인 · 주고받기 · 충돌을 확인
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto');
const {create}=require('../store');
const {createCloud}=require('../storage/cloud');
const {createSyncEngine,SyncError}=require('../storage/syncCore');
const {sha1}=require('../storage/sha1');
const {tooNewData}=require('../storage/dataVersion');

test('sha1: Node crypto 와 같은 값 (한글 · 이모지 · 긴 글)', ()=>{
  for(const t of ['','abc','서하린과 이도윤','😀 카드',JSON.stringify({a:'가'.repeat(5000)}),'x'.repeat(55),'x'.repeat(56),'x'.repeat(64)])
    assert.equal(sha1(t),crypto.createHash('sha1').update(t,'utf8').digest('hex'));
});

const {fakeSupabase}=require('./fakeSupabase');
const tmp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'storyline-cloud-'));
function device(sb,name='기기'){
  const d=tmp();process.env.STORYLINE_DATA_DIR=d;
  const store=create(path.join(d,'userData'));
  let sess=null,st={};const bases=new Map();
  const cloud=createCloud({url:'https://sb.test',key:'key',fetch:(u,o)=>sb.fetch(u,o),session:{read:()=>sess,write:s=>{sess=s}},device:()=>name,sha:sha1,SyncError});
  const sync=createSyncEngine({store,backend:cloud.backend,state:{read:()=>st,write:s=>{st=s}},bases:{get:(rel,s)=>bases.get(rel+'@'+s),set:(rel,s,t)=>bases.set(rel+'@'+s,t)},tooNewData,wait:async()=>{}});
  return {store,sync,cloud,bases,get session(){return sess}};
}
const work=cards=>JSON.stringify({characters:[{id:'c1',name:'조균',board:{}}],cards:cards.map(([id,text])=>({id,kind:'scene',text})),episodes:[{id:'e1',title:'1화',cardIds:cards.map(c=>c[0])}]});
const cardsOf=s=>JSON.parse(s.load('storyline_v1').text).cards.map(c=>[c.id,c.text]);
const names=s=>s.library().novels.map(n=>n.name).sort();
async function signed(sb,name,email='me@x.com'){const D=device(sb,name);const r=await D.cloud.signIn(email,'pw');assert.equal(r.ok,true,r.error);return D}

test('로그인: 틀린 비밀번호는 알려 주고, 로그인 전에는 동기화 꺼짐', async()=>{
  const sb=fakeSupabase(),A=device(sb);
  assert.equal((await A.sync.sync()).skipped,true);
  const bad=await A.cloud.signIn('me@x.com','nope');
  assert.deepEqual(bad,{ok:false,error:'이메일이나 비밀번호가 맞지 않아요'});
  const ok=await A.cloud.signIn('  me@x.com ','pw');
  assert.equal(ok.ok,true);assert.equal(A.cloud.user().email,'me@x.com');
});

test('처음 올리기 → 다른 기기에서 로그인하면 작품이 그대로 보임', async()=>{
  const sb=fakeSupabase(),A=await signed(sb,'회사 PC');
  A.store.renameNovel(A.store.current(),'장편');A.store.save('storyline_v1',work([['k1','첫 장면']]));
  const r=await A.sync.sync();assert.equal(r.ok,true,r.error);
  assert.ok(r.pushed.includes('library.json'));
  const B=await signed(sb,'집 맥');
  const rb=await B.sync.sync();assert.equal(rb.ok,true,rb.error);
  assert.deepEqual(names(B.store),['장편']);
  assert.equal(B.store.current(),A.store.current());
  assert.deepEqual(cardsOf(B.store),[['k1','첫 장면']]);
  sb.count['POST /rest/v1/rpc/sl_list']=0;
  const again=await B.sync.sync();
  assert.deepEqual([again.pulled,again.pushed],[[],[]]);
  assert.equal(sb.count['POST /rest/v1/rpc/sl_list'],1);      // 바뀐 게 없으면 번호만 물어보고 끝
});

test('계정마다 따로: 다른 계정의 작품은 안 보임', async()=>{
  const sb=fakeSupabase(),A=await signed(sb,'A');
  A.store.renameNovel(A.store.current(),'내 글');A.store.save('storyline_v1',work([['k1','비밀']]));await A.sync.sync();
  const C=await signed(sb,'C','you@x.com');await C.sync.sync();
  assert.ok(!names(C.store).includes('내 글'));
});

test('양쪽에서 고치면 카드 단위로 합침 · 서버가 예전 글을 안 가지고 있어도 기기에 남긴 기준으로', async()=>{
  const sb=fakeSupabase(),A=await signed(sb,'A');
  A.store.save('storyline_v1',work([['k1','처음'],['k2','메모']]));await A.sync.sync();
  const B=await signed(sb,'B');await B.sync.sync();
  A.store.save('storyline_v1',work([['k1','처음'],['k2','메모'],['k3','A가 쓴 장면']]));await A.sync.sync();
  B.store.save('storyline_v1',work([['k1','처음 (B가 고침)'],['k2','메모']]));
  const r=await B.sync.sync();assert.equal(r.ok,true,r.error);
  assert.equal(r.merged.length,1);assert.deepEqual(r.conflicts,[]);
  assert.deepEqual(cardsOf(B.store),[['k1','처음 (B가 고침)'],['k2','메모'],['k3','A가 쓴 장면']]);
  await A.sync.sync();
  assert.deepEqual(cardsOf(A.store),cardsOf(B.store));
});

test('같은 카드를 양쪽에서 다르게 고치면 고르게 남겨 둠', async()=>{
  const sb=fakeSupabase(),A=await signed(sb,'A');
  A.store.save('storyline_v1',work([['k1','처음']]));await A.sync.sync();
  const B=await signed(sb,'B');await B.sync.sync();
  A.store.save('storyline_v1',work([['k1','A 글']]));await A.sync.sync();
  B.store.save('storyline_v1',work([['k1','B 글']]));
  const r=await B.sync.sync();assert.equal(r.conflicts.length,1);
  const st=JSON.parse(B.store.load('storyline_v1').text);
  assert.deepEqual(st.syncConflicts.map(c=>[c.mine,c.theirs]),[['B 글','A 글']]);
});

test('올리는 사이 다른 기기가 먼저 올리면: 다시 받아서 합친 뒤 올림', async()=>{
  const sb=fakeSupabase(),A=await signed(sb,'A');
  A.store.save('storyline_v1',work([['k1','처음']]));await A.sync.sync();
  const id=A.store.current(),rel=`works/${id}/storyline.json`;
  A.store.save('storyline_v1',work([['k1','처음'],['k2','A']]));
  const orig=sb.fetch;let once=true;
  sb.fetch=async(u,o)=>{if(once&&u.endsWith('/rpc/sl_push')){once=false;sb.setFile('u1',rel,work([['k1','처음'],['k9','다른 기기']]))}return orig(u,o)};
  const r=await A.sync.sync();assert.equal(r.ok,true,r.error);
  assert.ok(r.merged.includes(rel));
  const server=sb.db('u1').files.get(rel).content;
  assert.deepEqual(JSON.parse(server).cards.map(c=>c.id).sort(),['k1','k2','k9']);
});

test('받는 사이에 이 기기에서 쓴 글: 받은 글로 덮지 않고 합침', async()=>{
  const sb=fakeSupabase(),A=await signed(sb,'A');A.store.save('storyline_v1',work([['k1','처음']]));await A.sync.sync();
  const B=await signed(sb,'B');await B.sync.sync();B.store.load('storyline_v1');
  A.store.save('storyline_v1',work([['k1','처음'],['k2','A가 쓴 장면']]));await A.sync.sync();
  const f0=sb.fetch;let once=false;
  sb.fetch=async(u,o)=>{      // 서버 글을 받아 오는 사이에 화면이 새 카드를 저장
    const r=await f0(u,o);
    if(!once&&u.includes('/sl_files')&&decodeURIComponent(u).includes('/storyline.json')){once=true;B.store.save('storyline_v1',work([['k1','처음'],['k3','B가 방금 쓴 장면']]))}
    return r;
  };
  const r=await B.sync.sync();assert.equal(r.ok,true,r.error);assert.ok(once);
  assert.deepEqual(cardsOf(B.store).sort(),[['k1','처음'],['k2','A가 쓴 장면'],['k3','B가 방금 쓴 장면']]);
  await A.sync.sync();assert.deepEqual(cardsOf(A.store).sort(),cardsOf(B.store).sort());
});

test('로그인 표가 만료되면 새로 받아서 계속 · refresh 도 안 되면 로그아웃', async()=>{
  const sb=fakeSupabase(),A=await signed(sb,'A');
  sb.expire();
  const r=await A.sync.sync();assert.equal(r.ok,true,r.error);
  A.session.refresh='없는것';A.session.access='없는것';
  const r2=await A.sync.sync();
  assert.equal(r2.ok,false);assert.match(r2.error,/다시 로그인/);
  assert.equal(A.cloud.user(),null);
});

test('다른 기기에서 고친 게 있는지 확인: 어느 기기에서', async()=>{
  const sb=fakeSupabase(),A=await signed(sb,'회사 PC');
  A.store.save('storyline_v1',work([['k1','처음']]));await A.sync.sync();
  const B=await signed(sb,'집 맥');await B.sync.sync();
  A.store.save('storyline_v1',work([['k1','고침']]));await A.sync.sync();
  const c=await B.sync.check();
  assert.equal(c.ok,true);assert.equal(c.pending.length,1);assert.equal(c.from,'회사 PC');assert.ok(c.at);
});

test('서버가 답하지 않으면: 오래 기다리지 않고 연결 오류로 (요청도 끊음)', async()=>{
  let aborted=false,sess=null;
  const hang=(u,o)=>new Promise((_,no)=>{if(o.signal)o.signal.addEventListener('abort',()=>{aborted=true;no(new Error('aborted'))})});
  const cloud=createCloud({url:'https://sb.test',key:'key',fetch:hang,session:{read:()=>sess,write:s=>{sess=s}},sha:sha1,SyncError,timeout:50});
  const t=Date.now(),r=await cloud.signIn('me@x.com','pw');
  assert.equal(r.ok,false);assert.match(r.error,/오래 답하지 않아요/);
  assert.ok(Date.now()-t<2000);assert.equal(aborted,true);
  // 머리는 왔는데 본문이 끊긴 채 멈춤
  const slowBody=async()=>({ok:true,status:200,text:()=>new Promise(()=>{})});
  const c2=createCloud({url:'https://sb.test',key:'key',fetch:slowBody,session:{read:()=>sess,write:s=>{sess=s}},sha:sha1,SyncError,timeout:50});
  const r2=await c2.signIn('me@x.com','pw');
  assert.equal(r2.ok,false);assert.match(r2.error,/오래 답하지 않아요/);
});

test('올린 글꼴: 다른 기기도 받음 · 확인만 해도 알려 줌 · 이 기기에서 지운 건 다시 안 받음 · 큰 글꼴은 안 올림', async()=>{
  const sb=fakeSupabase(),A=await signed(sb,'회사 PC'),B=await signed(sb,'집 맥');
  await A.sync.sync();await B.sync.sync();
  const font=JSON.stringify({name:'나눔손글씨',data:Buffer.from('가짜 글꼴').toString('base64')});
  assert.equal(A.store.fontWrite('f1',font),true);
  const big=JSON.stringify({name:'큰 글꼴',data:'A'.repeat(13*1024*1024)});
  assert.equal(A.store.fontWrite('big',big),true);
  const pa=await A.sync.push();assert.equal(pa.ok,true,pa.error);
  assert.ok(pa.pushed.includes('fonts/f1.json'));assert.ok(!pa.pushed.includes('fonts/big.json'));
  const c=await B.sync.check();assert.deepEqual(c.fonts,['fonts/f1.json']);
  const rb=await B.sync.sync();assert.equal(rb.ok,true,rb.error);
  assert.ok(rb.pulled.includes('fonts/f1.json'));
  assert.deepEqual(B.store.fontList().map(x=>[x.id,x.name]),[['f1','나눔손글씨']]);
  assert.equal(B.store.fontRead('f1'),font);
  B.store.fontRemove('f1');
  const again=await B.sync.sync();assert.equal(again.ok,true,again.error);
  assert.deepEqual(B.store.fontList(),[]);assert.ok(!again.pulled.includes('fonts/f1.json'));
  assert.deepEqual((await B.sync.check()).fonts,[]);
});

test('글꼴 올리기가 서버에서 거절돼도 작품은 올라감 (글꼴은 따로 · 다음에 다시)', async()=>{
  const sb=fakeSupabase(),A=await signed(sb,'회사 PC');await A.sync.sync();
  const real=sb.fetch.bind(sb);
  sb.fetch=async(u,o)=>{if(/sl_push/.test(u)&&o&&/fonts\//.test(o.body||''))return {ok:false,status:413,text:async()=>'{"message":"Payload Too Large"}'};return real(u,o)};
  A.store.fontWrite('f1',JSON.stringify({name:'큰 글꼴',data:'QUJD'}));
  A.store.save('storyline_v1',work([['k1','새 장면']]));
  const r=await A.sync.push();
  assert.equal(r.ok,true,r.error);
  assert.ok(r.pushed.some(p=>p.endsWith('storyline.json')));assert.deepEqual(r.fontFailed,['fonts/f1.json']);
  sb.fetch=real;
  const r2=await A.sync.push();assert.equal(r2.ok,true,r2.error);assert.deepEqual(r2.pushed,['fonts/f1.json']);
});
