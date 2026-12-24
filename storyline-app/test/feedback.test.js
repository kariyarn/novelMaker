// 리포트 · 사용 기록 (storage/feedback.js): 기기끼리 동기화 · 합치기 · 지우기 · Claude 연결이 읽기 (mcp/feedback.js)
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),os=require('os');
const {create}=require('../store');
const {createCloud}=require('../storage/cloud');
const {createSyncEngine,SyncError}=require('../storage/syncCore');
const {sha1}=require('../storage/sha1');
const {fbMerge}=require('../storage/feedback');
const {createMcp}=require('../mcp/server');
const {fakeSupabase}=require('./fakeSupabase');
const APP=path.join(__dirname,'..');

async function device(sb,name){
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'storyline-fb-'));process.env.STORYLINE_DATA_DIR=d;
  const store=create(path.join(d,'userData'));let sess=null,st={};
  const cloud=createCloud({url:'https://sb.test',key:'key',fetch:(u,o)=>sb.fetch(u,o),session:{read:()=>sess,write:s=>{sess=s}},device:()=>name,sha:sha1,SyncError});
  const sync=createSyncEngine({store,backend:cloud.backend,state:{read:()=>st,write:s=>{st=s}},wait:async()=>{}});
  assert.equal((await cloud.signIn('me@x.com','pw')).ok,true);
  return {store,sync,dir:d};
}
const put=(D,id,o)=>assert.equal(D.store.feedbackWrite(id,JSON.stringify(o)),true);
const get=(D,id)=>JSON.parse(D.store.feedbackRead(id));

test('리포트와 이미지: 다른 기기로 가고 · 끝냄과 지우기도 따라감 · 바뀐 게 없으면 조용함', async()=>{
  const sb=fakeSupabase(),A=await device(sb,'A'),B=await device(sb,'B');
  await A.sync.sync();await B.sync.sync();
  put(A,'i-p1',{id:'p1',data:'data:image/jpeg;base64,AAAA'});put(A,'r-x',{id:'x',at:1,upd:1,text:'버튼이 겹쳐요',status:'open',images:['p1']});
  assert.equal((await A.sync.push()).ok,true);
  const c=await B.sync.check();assert.deepEqual(c.fonts.sort(),['feedback/i-p1.json','feedback/r-x.json']);      // 받을 게 있다고 알림
  await B.sync.sync();assert.equal(get(B,'r-x').text,'버튼이 겹쳐요');assert.equal(get(B,'i-p1').data,'data:image/jpeg;base64,AAAA');
  assert.deepEqual((await B.sync.check()).fonts||[],[]);
  put(B,'r-x',{...get(B,'r-x'),status:'done',upd:5});await B.sync.sync();
  assert.deepEqual((await A.sync.check()).fonts,['feedback/r-x.json']);await A.sync.sync();assert.equal(get(A,'r-x').status,'done');
  put(A,'r-x',{id:'x',gone:true,upd:6});await A.sync.sync();await B.sync.sync();assert.equal(get(B,'r-x').gone,true);
  const again=await A.sync.sync();assert.deepEqual([again.pulled,again.pushed],[[],[]]);
});

test('두 기기에서 다르게 바뀌면: 리포트는 나중 것 · 지운 건 지운 대로 · 횟수는 큰 쪽', async()=>{
  const j=JSON.stringify,m=(id,a,b)=>JSON.parse(fbMerge(id,j(a),j(b)));
  assert.equal(m('r-x',{text:'a',upd:2},{text:'b',upd:1}).text,'a');assert.equal(m('r-x',{text:'a',upd:1},{text:'b',upd:2}).text,'b');
  assert.equal(m('r-x',{gone:true,upd:1},{text:'b',upd:9}).gone,true);assert.equal(m('r-x',{text:'b',upd:9},{gone:true,upd:1}).gone,true);
  assert.deepEqual(m('u-d',{days:{a:{k:3}}},{days:{a:{k:1,z:2},b:{k:1}}}).days,{a:{k:3,z:2},b:{k:1}});
  assert.deepEqual(m('u-d',{days:{},wr:{a:{w:-5}}},{days:{},wr:{a:{w:-9,z:3}}}).wr,{a:{w:-5,z:3}});      // 집필 기록도
  const sb=fakeSupabase(),A=await device(sb,'A'),B=await device(sb,'B');
  put(A,'r-x',{id:'x',upd:1,text:'처음'});await A.sync.sync();await B.sync.sync();
  put(A,'r-x',{id:'x',upd:2,text:'A'});put(B,'r-x',{id:'x',upd:3,text:'B'});
  await A.sync.sync();await B.sync.sync();await A.sync.sync();
  assert.equal(get(A,'r-x').text,'B');assert.equal(get(B,'r-x').text,'B');
});

test('사용 기록만 바뀐 건 다른 기기를 깨우지 않음 · 이상한 이름은 저장하지 않음', async()=>{
  const sb=fakeSupabase(),A=await device(sb,'A'),B=await device(sb,'B');await A.sync.sync();await B.sync.sync();
  put(A,'u-a',{dev:'a',days:{'2026-12-24':{'집중 모드':2}}});await A.sync.push();
  assert.deepEqual((await B.sync.check()).fonts||[],[]);
  await B.sync.sync();assert.equal(get(B,'u-a').days['2026-12-24']['집중 모드'],2);
  for(const id of ['../x','r-../x','x-a','r-'])assert.equal(A.store.feedbackWrite(id,'{}'),false);
  assert.equal(A.store.feedbackWrite('r-a','깨진 글'),false);
});

test('Claude 연결: 사용 기록 · 리포트 목록 · 리포트 하나(이미지까지) — 원격과 내 컴퓨터', async()=>{
  const sb=fakeSupabase(),A=await device(sb,'A');
  put(A,'i-p1',{id:'p1',data:'data:image/jpeg;base64,AAAA'});put(A,'r-x',{id:'x',at:Date.now(),upd:1,text:'버튼이 겹쳐요',status:'open',images:['p1','없음'],ctx:{screen:'구상'}});
  put(A,'r-y',{id:'y',at:1,upd:1,text:'끝난 일',status:'done',images:[]});put(A,'r-z',{id:'z',gone:true,upd:1});
  put(A,'u-a',{dev:'a',name:'맥',days:{[new Date().toISOString().slice(0,10)]:{'집중 모드':7,'보드 정리':2,'화면 시간: 구상':30},'2020-01-01':{'옛 기능':9}}});
  await A.sync.sync();
  const {remoteSource}=require('../mcp/remote'),real=global.fetch;
  const tok=JSON.parse(await (await sb.fetch('https://sb.test/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:'key'},body:JSON.stringify({email:'me@x.com',password:'pw'})})).text()).access_token;
  global.fetch=(u,o)=>sb.fetch(u,{...o,headers:{...o.headers,apikey:'key'}});
  process.argv.push('--mirror',path.join(A.store.dirs.mirror));
  try{
    const local=require('../mcp/local').source;
    for(const source of [remoteSource(tok),local]){
      const m=createMcp({source}),one=async(n,a)=>{const r=await m.callTool(n,a);assert.ok(!r.isError,JSON.stringify(r));return r.content};
      const u=(await one('get_app_usage',{}))[0].text;assert.match(u,/- 구상: 30[\s\S]*- 집중 모드: 7\n- 보드 정리: 2/);assert.doesNotMatch(u,/옛 기능/);
      const l=(await one('list_app_reports',{}))[0].text;assert.match(l,/버튼이 겹쳐요 · 이미지 2장 {2}⟨id:x⟩/);assert.doesNotMatch(l,/끝난 일/);
      assert.match((await one('list_app_reports',{status:'all'}))[0].text,/끝난 일/);
      const r=await one('get_app_report',{id:'x'});assert.match(r[0].text,/화면: 구상[\s\S]*버튼이 겹쳐요[\s\S]*이미지 1장은 아직/);assert.deepEqual(r[1],{type:'image',mimeType:'image/jpeg',data:'AAAA'});
      for(const id of ['z','../x','*',''])assert.equal((await m.callTool('get_app_report',{id})).isError,true);
    }
  }finally{global.fetch=real;process.argv.splice(-2)}
});

test('세는 기능의 함수가 화면 코드에 있음 (이름을 바꾸면 조용히 안 세어지지 않게)', ()=>{
  const page=[...fs.readFileSync(path.join(APP,'index.html'),'utf8').matchAll(/<script src="([^"]+)"/g)].map(m=>fs.readFileSync(path.join(APP,m[1]),'utf8')).join('\n');
  const body=/FB_FEATS=\{([\s\S]*?)\};/.exec(fs.readFileSync(path.join(APP,'src/features/feedback.js'),'utf8'))[1];
  const names=[...body.matchAll(/(?:^|[,\s])([A-Za-z]\w+):'/g)].map(m=>m[1]).concat('goMode','setSetting');assert.ok(names.length>40);
  assert.deepEqual(names.filter(n=>!new RegExp(`(^|\\n)(async )?function ${n}\\(`).test(page)),[]);
});
