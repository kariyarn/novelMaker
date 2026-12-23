// 동기화 엔진(storage/syncCore.js) 동작 테스트: 가짜 Supabase 하나에 기기 여럿을 붙여서 주고받기 · 합치기 · 확인 · 막기를 확인
//   (2026-12 GitHub 동기화를 없애며 test/sync.test.js 에서 옮겨 옴 — 엔진 규칙은 그대로)
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),os=require('os');
const {create}=require('../store');
const {createCloud}=require('../storage/cloud');
const {createSyncEngine,SyncError}=require('../storage/syncCore');
const {sha1}=require('../storage/sha1');
const {tooNewData,DATA_VERSION}=require('../storage/dataVersion');
const {fakeSupabase}=require('./fakeSupabase');

const tmp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'storyline-engine-'));
async function device(sb,name='기기'){
  const d=tmp();process.env.STORYLINE_DATA_DIR=d;
  const store=create(path.join(d,'userData'));
  let sess=null,st={};const bases=new Map();
  const cloud=createCloud({url:'https://sb.test',key:'key',fetch:(u,o)=>sb.fetch(u,o),session:{read:()=>sess,write:s=>{sess=s}},device:()=>name,sha:sha1,SyncError});
  const sync=createSyncEngine({store,backend:cloud.backend,state:{read:()=>st,write:s=>{st=s}},bases:{get:(rel,s)=>bases.get(rel+'@'+s),set:(rel,s,t)=>bases.set(rel+'@'+s,t)},tooNewData,wait:async()=>{}});
  const r=await cloud.signIn('me@x.com','pw');assert.equal(r.ok,true,r.error);
  return {store,sync};
}
const server=(sb,rel)=>{const f=sb.db('u1').files.get(rel);return f&&f.content};
const doc=(...names)=>JSON.stringify({characters:names.map((n,i)=>({id:'c'+i,name:n})),cards:[],episodes:[]});
const names=s=>s.library().novels.map(n=>n.name).sort();
const work=(cards,extra={})=>JSON.stringify({characters:[{id:'c1',name:'조균',board:{}}],cards:cards.map(([id,text])=>({id,kind:'scene',text})),episodes:[{id:'e1',title:'1화',cardIds:cards.map(c=>c[0])}],...extra});
const cardsOf=s=>JSON.parse(s.load('storyline_v1').text).cards.map(c=>[c.id,c.text]);

test('처음 올리기: 지금 연 작품(current)은 올리지 않음 · 바뀐 게 없으면 아무것도 안 함', async()=>{
  const sb=fakeSupabase(),A=await device(sb);
  A.store.save('storyline_v1',doc('서하린'));
  assert.equal((await A.sync.sync()).ok,true);
  assert.equal(server(sb,`works/${A.store.current()}/storyline.json`),doc('서하린'));
  assert.ok(!JSON.parse(server(sb,'library.json')).current);      // 지금 연 작품은 기기마다 따로
  const again=await A.sync.sync();
  assert.deepEqual([again.pulled,again.pushed],[[],[]]);
});

test('한쪽에서 고친 글은 다른 쪽으로 · 새 작품도 따라감', async()=>{
  const sb=fakeSupabase(),A=await device(sb);A.store.save('storyline_v1',doc('가'));await A.sync.sync();
  const B=await device(sb);await B.sync.sync();
  B.store.save('storyline_v1',doc('가','나'));
  const nid=B.store.createNovel('B에서 만든 작품');B.store.openNovel(nid);B.store.save('storyline_v1',doc('다'));
  await B.sync.sync();
  const r=await A.sync.sync();
  assert.equal(r.ok,true,r.error);
  assert.equal(A.store.load('storyline_v1').text,doc('가','나'));
  assert.ok(names(A.store).includes('B에서 만든 작품'));
  A.store.openNovel(nid);assert.equal(A.store.load('storyline_v1').text,doc('다'));
});

test('같은 카드에 양쪽에서 갈래를 따로 만들면: 갈래 둘 다 남음', async()=>{
  const sb=fakeSupabase(),A=await device(sb);A.store.save('storyline_v1',work([['k1','처음']]));await A.sync.sync();
  const B=await device(sb);await B.sync.sync();
  const withBr=brs=>{const w=JSON.parse(work([['k1','처음']]));w.cards[0].branches=brs.map(([id,text])=>({id,text,stars:0,chars:[],offChars:[]}));return JSON.stringify(w)};
  A.store.save('storyline_v1',withBr([['b1','A의 갈래']]));await A.sync.sync();
  B.store.save('storyline_v1',withBr([['b2','B의 갈래']]));
  const r=await B.sync.sync();
  assert.equal(r.ok,true,r.error);
  assert.deepEqual(r.conflicts,[]);
  assert.deepEqual(JSON.parse(B.store.load('storyline_v1').text).cards[0].branches.map(b=>b.text),['B의 갈래','A의 갈래']);
});

test('한쪽이 지운 카드: 다른 쪽이 안 고쳤으면 지우고, 고쳤으면 남김', async()=>{
  const sb=fakeSupabase(),A=await device(sb);A.store.save('storyline_v1',work([['k1','하나'],['k2','둘'],['k3','셋']]));await A.sync.sync();
  const B=await device(sb);await B.sync.sync();
  A.store.save('storyline_v1',work([['k1','하나'],['k3','셋 고침']]));await A.sync.sync();
  B.store.save('storyline_v1',work([['k1','하나 고침'],['k2','둘']]));      // B 는 k3 를 지움 (A 는 k3 를 고쳤음)
  const r=await B.sync.sync();assert.equal(r.ok,true,r.error);
  assert.deepEqual(cardsOf(B.store),[['k1','하나 고침'],['k3','셋 고침']]);
});

test('동기화 도중에 쓴 글: 화면이 받은 글을 다시 읽기 전에 저장해도 다른 기기에서 고친 게 사라지지 않음', async()=>{
  const sb=fakeSupabase(),A=await device(sb);A.store.save('storyline_v1',work([['k1','처음']]));await A.sync.sync();
  const B=await device(sb);await B.sync.sync();
  B.store.load('storyline_v1');      // 화면이 작품을 읽어 둠
  A.store.save('storyline_v1',work([['k1','처음'],['k2','A가 쓴 장면']]));await A.sync.sync();
  await B.sync.sync();      // B 가 받음 — 그런데 화면은 아직 예전 글을 들고 있음
  B.store.save('storyline_v1',work([['k1','처음 고침']]));
  assert.deepEqual(cardsOf(B.store),[['k1','처음 고침'],['k2','A가 쓴 장면']]);
  await B.sync.sync();await A.sync.sync();
  assert.deepEqual(cardsOf(A.store),[['k1','처음 고침'],['k2','A가 쓴 장면']]);
});

test('받은 글을 화면이 다시 읽기 전에 여러 번 저장해도: 내 글끼리 충돌로 안 잡히고 · 새로 만들었다 지운 카드는 안 되살아남', async()=>{
  const sb=fakeSupabase(),A=await device(sb);A.store.save('storyline_v1',work([['k1','가']]));await A.sync.sync();
  const B=await device(sb);await B.sync.sync();B.store.load('storyline_v1');
  A.store.save('storyline_v1',work([['k1','가'],['k2','A가 쓴 장면']]));await A.sync.sync();await B.sync.sync();
  for(const c of [[['k1','가나']],[['k1','가나다']],[['k1','가나다'],['k9','잠깐']],[['k1','가나다라']]])B.store.save('storyline_v1',work(c));
  assert.deepEqual(cardsOf(B.store),[['k1','가나다라'],['k2','A가 쓴 장면']]);
  assert.equal(JSON.parse(B.store.load('storyline_v1').text).syncConflicts,undefined);
});

test('영구 삭제한 작품은 다른 기기에서 되살아나지 않음', async()=>{
  const sb=fakeSupabase(),A=await device(sb);A.store.save('storyline_v1',doc('남김'));
  const gone=A.store.createNovel('지울 작품');await A.sync.sync();
  const B=await device(sb);await B.sync.sync();assert.ok(names(B.store).includes('지울 작품'));
  A.store.archiveNovel(gone);A.store.deleteNovel(gone);await A.sync.sync();
  await B.sync.sync();
  assert.ok(!names(B.store).includes('지울 작품'));
});

test('동기화로 덮어쓰기 전에 이 기기 글을 백업', async()=>{
  const sb=fakeSupabase(),A=await device(sb);A.store.save('storyline_v1',doc('가'));await A.sync.sync();
  const B=await device(sb);await B.sync.sync();
  A.store.save('storyline_v1',doc('가','나'));await A.sync.sync();
  await B.sync.sync();
  assert.ok(B.store.listBackups().some(b=>B.store.readBackup(b.name)===doc('가')));
});

test('올리기만: 다른 기기 글은 받지 않고, 다른 기기가 고친 작품은 덮어쓰지 않음', async()=>{
  const sb=fakeSupabase(),A=await device(sb,'집 맥');A.store.save('storyline_v1',doc('가'));await A.sync.sync();
  const B=await device(sb,'회사 PC');await B.sync.sync();
  B.store.save('storyline_v1',doc('가','B'));
  const pb=await B.sync.push();
  assert.equal(pb.ok,true,pb.error);assert.ok(pb.pushed.some(r=>r.endsWith('/storyline.json')));
  A.store.save('storyline_v1',doc('가','A'));
  const pa=await A.sync.push();
  assert.equal(pa.ok,true,pa.error);
  assert.deepEqual(pa.pulled,[]);
  assert.ok(pa.blocked.some(r=>r.endsWith('/storyline.json')));      // 받기 전까지 안 올림
  assert.equal(A.store.load('storyline_v1').text,doc('가','A'));
  assert.equal(server(sb,`works/${A.store.current()}/storyline.json`),doc('가','B'));      // 서버는 B 글 그대로
});

test('확인만: 어느 기기에서 고쳤는지 알려 주고, 나중에를 누르면 같은 내용은 다시 안 물음', async()=>{
  const sb=fakeSupabase(),A=await device(sb,'집 맥');A.store.save('storyline_v1',doc('가'));await A.sync.sync();
  const B=await device(sb,'회사 PC');await B.sync.sync();
  assert.deepEqual((await A.sync.check()).pending,[]);
  B.store.save('storyline_v1',doc('가','나'));await B.sync.push();
  const c=await A.sync.check();
  assert.equal(c.ok,true,c.error);
  assert.equal(c.pending.length,1);assert.equal(c.from,'회사 PC');assert.equal(c.dismissed,false);
  assert.equal(A.store.load('storyline_v1').text,doc('가'));      // 확인만 했으니 그대로
  A.sync.dismiss(c.sig);
  assert.equal((await A.sync.check()).dismissed,true);
  const r=await A.sync.sync();
  assert.equal(r.ok,true,r.error);
  assert.equal(A.store.load('storyline_v1').text,doc('가','나'));
  assert.deepEqual((await A.sync.check()).pending,[]);
});

test('확인만: 보기 상태 · 취향만 바뀐 건 알리지 않음', async()=>{
  const sb=fakeSupabase(),A=await device(sb);A.store.save('storyline_v1',doc('가'));await A.sync.sync();
  const B=await device(sb);await B.sync.sync();
  B.store.save('storyline_ui_v1',JSON.stringify({zoom:2}));B.store.savePrefs(JSON.stringify({theme:'dark'}));await B.sync.push();
  assert.deepEqual((await A.sync.check()).pending,[]);
});

test('올리기만: 양쪽에서 작품 목록이 바뀌어도 새 작품은 목록에 실려 올라가고, 다른 기기에서 받으면 보임', async()=>{
  const sb=fakeSupabase(),A=await device(sb,'집 맥');A.store.renameNovel(A.store.current(),'장편');A.store.save('storyline_v1',doc('가'));await A.sync.sync();
  const B=await device(sb,'회사 PC');await B.sync.sync();
  A.store.openNovel(A.store.current());await A.sync.push();
  const nid=B.store.createNovel('새 작품');B.store.openNovel(nid);B.store.save('storyline_v1',doc('나'));
  const pb=await B.sync.push();
  assert.equal(pb.ok,true,pb.error);
  assert.deepEqual(pb.blocked,[]);      // 목록이 막히면 새 작품이 다른 기기에 영영 안 보임
  assert.ok(JSON.parse(server(sb,'library.json')).novels.some(n=>n.id===nid));
  const c=await A.sync.check();assert.ok(c.ids.includes(nid));
  const r=await A.sync.sync();
  assert.equal(r.ok,true,r.error);
  assert.deepEqual(names(A.store),['새 작품','장편']);
  A.store.openNovel(nid);
  assert.equal(A.store.load('storyline_v1').text,doc('나'));
});

test('다른 기기가 예전과 똑같은 내용을 다시 올려도 막히지 않고 합침', async()=>{
  const sb=fakeSupabase(),A=await device(sb);A.store.save('storyline_v1',work([['k1','처음']]));await A.sync.sync();
  const rel=`works/${A.store.current()}/storyline.json`,old=server(sb,rel);
  A.store.save('storyline_v1',work([['k1','처음 고침']]));await A.sync.sync();
  sb.setFile('u1',rel,old);      // 다른 기기가 예전 내용 그대로를 새로 올림 (지문이 예전 것과 같음)
  A.store.save('storyline_v1',work([['k1','처음 고침'],['k2','새 장면']]));
  const r=await A.sync.sync();assert.equal(r.ok,true,r.error);
  assert.deepEqual(JSON.parse(server(sb,rel)).cards.map(c=>c.id),['k1','k2']);
});

/* 데이터 버전: 다른 기기의 더 새 앱이 고친 작품은 받지도 합치지도 않음 (storage/dataVersion.js) */
test('더 새 앱이 고친 작품은 받지 않고 알림 · 이 기기 글도 그대로', async()=>{
  const sb=fakeSupabase(),A=await device(sb);A.store.save('storyline_v1',work([['k1','처음']],{version:DATA_VERSION}));await A.sync.sync();
  const B=await device(sb);await B.sync.sync();
  const rel=`works/${A.store.current()}/storyline.json`,newer=work([['k1','새 앱이 고침']],{version:DATA_VERSION+1});
  sb.setFile('u1',rel,newer);      // 새 앱을 쓰는 다른 기기가 올림
  let r=await B.sync.sync();
  assert.equal(r.ok,true,r.error);
  assert.deepEqual(r.needUpdate,[rel]);
  assert.deepEqual(cardsOf(B.store),[['k1','처음']]);      // 받지 않음
  B.store.save('storyline_v1',work([['k1','B가 고침']],{version:DATA_VERSION}));
  r=await B.sync.sync();
  assert.deepEqual(r.needUpdate,[rel]);
  assert.deepEqual(cardsOf(B.store),[['k1','B가 고침']]);      // 합치지 않고
  assert.equal(server(sb,rel),newer);      // 서버의 새 글을 덮어쓰지도 않음
  await B.sync.push();
  assert.equal(server(sb,rel),newer);      // 자동 올리기도 막힘
});

test('양쪽에서 고쳐 합치면 데이터 버전은 높은 쪽', async()=>{
  const sb=fakeSupabase(),A=await device(sb);A.store.save('storyline_v1',work([['k1','처음']]));await A.sync.sync();
  const B=await device(sb);await B.sync.sync();
  A.store.save('storyline_v1',work([['k1','처음'],['k2','A']],{version:2}));await A.sync.sync();
  B.store.save('storyline_v1',work([['k1','B']]));
  const r=await B.sync.sync();
  assert.equal(r.ok,true,r.error);
  assert.equal(JSON.parse(B.store.load('storyline_v1').text).version,2);
});
