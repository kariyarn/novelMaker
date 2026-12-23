// Claude 연결: 정리 엔진(mcp/digest.js) · MCP 처리(mcp/server.js) · 내 컴퓨터 서버(mcp/local.js) · 원격 로그인 · 원격 MCP(api/)
const test=require('node:test');
const assert=require('node:assert');
const fs=require('fs'),path=require('path'),os=require('os');
const {spawn}=require('child_process');
const D=require('../mcp/digest');
const {createMcp,TOOLS}=require('../mcp/server');

const APP=path.join(__dirname,'..');
function work(){
  return {version:3,settings:{lock:{hash:'h',salt:'s'}},
    characters:[
      {id:'a',kind:'char',name:'이도윤',aliases:['도윤'],role:'주인공',summary:'배달 라이더',fields:[{group:'히스토리',label:'유년기',value:'반지하'}],relations:[{to:'b',note:'거슬림',stage:'충돌'}],goals:[{text:'빚 갚기',state:'active'}]},
      {id:'b',kind:'char',name:'서하린',aliases:[],fields:[],relations:[]},
      {id:'s',kind:'setting',name:'청운그룹',summary:'하린 집안',fields:[],relations:[]}],
    cards:[
      {id:'c1',kind:'scene',text:'차를 긁는다',chars:['a'],autoChars:['b'],star:true,branches:[{id:'x',text:'다른 버전'}]},
      {id:'c2',kind:'memo',text:'포크 순서',chars:[],autoChars:['a']},
      {id:'c3',kind:'scene',text:'버린 장면',chars:[],autoChars:[],discarded:true},
      {id:'c4',kind:'scene',text:'보관한 장면',chars:[],autoChars:[]}],
    episodes:[{id:'e1',title:'접촉사고',memo:'충돌',cardIds:['c1','없는카드']},{id:'e2',title:'',memo:'',cardIds:[]}],
    shelves:[{id:'sh',name:'나중에',cardIds:['c4']}],
    wiki:[{id:'r1',parent:null,title:'인물',body:''},{id:'r2',parent:'r1',title:'하린 메모',body:'<p>돈 &amp; 얘기</p><ul><li>가격</li></ul><script>x</script>'},{id:'r3',parent:'r1',ent:'a',title:'',body:'<p>도윤 문서</p>'}],
    kinds:[{id:'scene',name:'장면 · 대사'},{id:'memo',name:'메모',dest:'wiki'}],
    work:{longGoal:'계급을 넘는 사랑',fields:[{label:'주제',value:'아비투스'}]}};
}

test('정리: 개요 · 인물 · 타임라인 · 위키 · 카드 · 찾기', ()=>{
  const st=work();
  const o=D.overview(st,'반지하');
  assert.match(o,/인물 2 · 설정 1 · 카드 3장/);
  assert.match(o,/암호로 잠겨/);
  assert.match(o,/계급을 넘는 사랑/);
  assert.match(o,/1화 · 접촉사고 \(카드 2\)/);
  const e=D.entity(st,'도윤');
  assert.match(e,/^# 이도윤 \(인물\)/);assert.match(e,/→ 서하린 \[충돌\]: 거슬림/);assert.match(e,/유년기\*\*: 반지하/);assert.match(e,/도윤 문서/);
  assert.match(D.entity(st,'서하린'),/← 이도윤 \[충돌\]/);      // 반대쪽 관계도
  assert.match(D.entity(st,'청운'),/\(설정\)/);
  assert.match(D.entity(st,'없는사람'),/찾지 못했어요.*이도윤/);
  const tl=D.timeline(st);
  assert.match(tl,/## 1화 · 접촉사고/);assert.match(tl,/갈래 1개/);assert.match(tl,/## 보관 · 나중에/);assert.doesNotMatch(tl,/버린 장면/);
  assert.match(D.timeline(st,{from:2,to:2}),/아직 넣은 카드가 없어요/);
  const w=D.wiki(st,{query:'하린'});
  assert.match(w,/인물 › 하린 메모/);assert.match(w,/돈 & 얘기/);assert.match(w,/- 가격/);assert.doesNotMatch(w,/<|script/);
  assert.match(D.wiki(st),/- 인물 {2}⟨id:r1⟩\n {2}- 하린 메모 \(\d+자\) {2}⟨id:r2⟩/);assert.match(D.wiki(st),/## 정리할 메모 \(1\)[\s\S]*포크 순서/);
  assert.match(D.cards(st),/포크 순서/);assert.doesNotMatch(D.cards(st),/차를 긁는다|보관한 장면/);      // unused: 화 · 보관 칸에 든 건 빼고
  assert.match(D.cards(st,{filter:'grave'}),/버린 장면/);
  assert.match(D.cards(st,{filter:'star'}),/차를 긁는다/);
  assert.match(D.cards(st,{filter:'all',who:'하린'}),/차를 긁는다/);
  assert.match(D.search(st,'다른 버전'),/차를 긁는다/);      // 갈래 글도 찾음
  assert.match(D.search(st,'반지하'),/유년기/);
  const full=D.fullMarkdown(st,'반지하');
  ['## 이도윤','## 청운그룹','# 타임라인','# 위키','# 아직 안 쓴 카드'].forEach(x=>assert.ok(full.includes(x),x));
});

test('정리: 망가진 · 빈 작품도 멈추지 않음', ()=>{
  for(const st of [{},null,{characters:null,cards:'x'},{characters:[null,1],cards:[{}],episodes:[{cardIds:null}],wiki:[{parent:'nope'}]}]){
    D.overview(st,'x');D.entity(st,'a');D.timeline(st);D.wiki(st);D.wiki(st,{query:'a'});D.cards(st,{filter:'all'});D.search(st,'a');D.fullMarkdown(st,'x');
  }
});

function memSource(){
  const works={w1:work(),w2:{characters:[],cards:[]}},got=[];
  return {got,source:{
    async works(){return [{id:'w1',name:'반지하 로맨스',updated:2,current:true},{id:'w2',name:'다른 작품',updated:5},{id:'w3',name:'보관 작품',archived:true,updated:9}]},
    async load(id){return works[id]||null},
    async propose(id,items,meta){got.push({id,items,meta});return {ok:true,message:'ok'}},
  }};
}
const call=async(m,name,args)=>(await m.handle({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}})).result;

test('MCP: 초기화 · 목록 · 알림 · 모르는 메서드', async()=>{
  const m=createMcp(memSource());
  const i=await m.handle({jsonrpc:'2.0',id:0,method:'initialize',params:{protocolVersion:'2025-03-26'}});
  assert.equal(i.result.protocolVersion,'2025-03-26');assert.ok(i.result.capabilities.tools);
  assert.equal((await m.handle({jsonrpc:'2.0',id:0,method:'initialize',params:{protocolVersion:'1999-01-01'}})).result.protocolVersion,'2025-06-18');
  assert.equal(await m.handle({jsonrpc:'2.0',method:'notifications/initialized'}),null);
  const t=(await m.handle({jsonrpc:'2.0',id:2,method:'tools/list'})).result.tools;
  assert.equal(t.length,TOOLS.length);t.forEach(x=>{assert.ok(x.name&&x.description&&x.inputSchema.type==='object')});
  assert.equal((await m.handle({jsonrpc:'2.0',id:3,method:'nope'})).error.code,-32601);
  assert.equal((await m.handle({jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'nope'}})).error.code,-32602);
  const p=(await m.handle({jsonrpc:'2.0',id:4,method:'prompts/list'})).result.prompts;assert.ok(p.length>=4);
  const g=(await m.handle({jsonrpc:'2.0',id:5,method:'prompts/get',params:{name:'organize_character',arguments:{work:'반지하',name:'도윤'}}})).result;
  assert.match(g.messages[0].content.text,/‘도윤’/);
});

test('MCP: 작품 고르기 · 읽기 · 제안', async()=>{
  const {source,got}=memSource(),m=createMcp({source});
  assert.match((await call(m,'list_works',{})).content[0].text,/반지하 로맨스 \(지금 연 작품\)[\s\S]*보관 작품 \(보관함\)/);
  assert.match((await call(m,'get_overview',{})).content[0].text,/반지하 로맨스/);      // 비우면 지금 연 작품
  assert.match((await call(m,'get_overview',{work:'반지하'})).content[0].text,/인물 2/);
  assert.match((await call(m,'get_overview',{work:'w1'})).content[0].text,/인물 2/);
  const miss=await call(m,'get_overview',{work:'없는 작품'});assert.equal(miss.isError,true);assert.match(miss.content[0].text,/있는 작품: 반지하 로맨스/);
  assert.match((await call(m,'get_entity',{name:'하린'})).content[0].text,/서하린/);
  const p=await call(m,'propose_cards',{work:'반지하',reason:'r',cards:[{text:'  새 장면 ',characters:['서하린'],episode:3},{text:''},{text:'두 번째'}]});
  assert.ok(!p.isError);assert.equal(got[0].id,'w1');assert.deepEqual(got[0].items.map(x=>x.text),['새 장면','두 번째']);assert.equal(got[0].items[0].episode,3);assert.equal(got[0].meta.reason,'r');
  assert.equal((await call(m,'propose_cards',{cards:[{text:'  '}]})).isError,true);
  const pw=await call(m,'propose_wiki',{title:'설정 점검',body:'- 하나'});assert.ok(!pw.isError);assert.equal(got[1].items[0].type,'wiki');
  assert.equal((await call(m,'propose_wiki',{title:'',body:'x'})).isError,true);
  // 위키 옮기기 정리안: 정리할 메모 · 행 id 만 · 자기 안으로는 안 됨 · 틀리면 무엇이 틀렸는지 돌려줌
  const mv=await call(m,'propose_wiki_moves',{reason:'정리',moves:[{item:'c2',to:'r1',why:'인물 얘기'},{item:'r2',to:'root',new_group:'메모 모음',alts:['r1','r1']}]});
  assert.ok(!mv.isError,mv.content[0].text);const it=got[2].items[0];assert.equal(it.type,'moves');assert.equal(got[2].meta.reason,'정리');
  assert.deepEqual(it.moves.map(x=>[x.item,x.to,x.group||null]),[['c2','r1',null],['r2',null,'메모 모음']]);assert.deepEqual(it.moves[1].alts,['r1']);
  for(const bad of [{item:'c1',to:'r1'},{item:'없음'},{item:'r1',to:'r2'},{item:'c2',to:'없는행'},{item:'c3'}]){const r=await call(m,'propose_wiki_moves',{moves:[bad]});assert.equal(r.isError,true,JSON.stringify(bad));assert.match(r.content[0].text,/1번/)}
  assert.equal(got.length,3);      // 틀린 정리안은 넣지 않음
});

/* 내 컴퓨터 서버: 진짜 프로세스로 켜서 stdio 로 주고받음 */
function fixtureDir(){
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'nm-claude-'));
  fs.mkdirSync(path.join(d,'main','works','w1'),{recursive:true});fs.mkdirSync(path.join(d,'mirror','works','w1'),{recursive:true});
  fs.writeFileSync(path.join(d,'main','library.json'),JSON.stringify({version:1,current:'w1',novels:[{id:'w1',name:'반지하 로맨스',updated:1}],deleted:['gone']}));
  const old={...work(),characters:[{id:'z',name:'옛사람',fields:[],relations:[]}]};
  fs.writeFileSync(path.join(d,'main','works','w1','storyline.json'),JSON.stringify(old));
  fs.writeFileSync(path.join(d,'mirror','works','w1','storyline.json'),JSON.stringify(work()));
  const t=Date.now()/1000;fs.utimesSync(path.join(d,'main','works','w1','storyline.json'),t-100,t-100);      // 미러가 더 새 것
  fs.writeFileSync(path.join(d,'main','works','w1','storyline 2.json'),'{망가진');      // iCloud 충돌 사본이 망가져도 건너뜀
  fs.mkdirSync(path.join(d,'main','works','gone'));fs.writeFileSync(path.join(d,'main','works','gone','storyline.json'),JSON.stringify(work()));
  return d;
}
function rpc(args,msgs){return new Promise((res,rej)=>{
  const p=spawn(process.execPath,[path.join(APP,'mcp','local.js'),...args],{stdio:['pipe','pipe','pipe']});
  let out='';p.stdout.on('data',c=>out+=c);p.on('error',rej);
  p.on('close',()=>res(out.trim().split('\n').filter(Boolean).map(l=>JSON.parse(l))));
  p.stdin.end(msgs.map(m=>typeof m==='string'?m:JSON.stringify(m)).join('\n'));      // 마지막 줄은 줄바꿈 없이 (끝날 때 남은 것도 처리)
})}
test('내 컴퓨터 서버: stdio · 미러 중 새 파일 · 지운 작품 빼기 · 제안함', async()=>{
  const d=fixtureDir(),inbox=path.join(d,'inbox');
  const rs=await rpc(['--data',path.join(d,'main'),'--mirror',path.join(d,'mirror'),'--inbox',inbox],[
    {jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18'}},
    {jsonrpc:'2.0',method:'notifications/initialized'},
    {jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'list_works',arguments:{}}},
    {jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'get_overview',arguments:{}}},
    {jsonrpc:'2.0',id:4,method:'tools/call',params:{name:'propose_cards',arguments:{cards:[{text:'제안'}]}}},
    '{망가진 줄',
    {jsonrpc:'2.0',id:5,method:'ping'}]);
  const by=Object.fromEntries(rs.filter(r=>r.id!=null).map(r=>[r.id,r]));
  assert.equal(by[1].result.serverInfo.name,'novelmaker');
  assert.match(by[2].result.content[0].text,/반지하 로맨스/);assert.doesNotMatch(by[2].result.content[0].text,/gone/);
  assert.match(by[3].result.content[0].text,/이도윤/);assert.doesNotMatch(by[3].result.content[0].text,/옛사람/);
  assert.ok(!by[4].result.isError);
  const line=JSON.parse(fs.readFileSync(path.join(inbox,'w1.jsonl'),'utf8').trim());
  assert.equal(line.items[0].text,'제안');assert.equal(line.via,'local');
  assert.ok(rs.some(r=>r.error&&r.error.code===-32700));
  assert.deepEqual(rs.filter(r=>r.id!=null).map(r=>r.id),[1,2,3,4,5]);      // 순서대로 · 끝 줄까지      // 망가진 줄은 Parse error 로 답하고 계속
  assert.equal(JSON.parse(fs.readFileSync(path.join(d,'main','works','w1','storyline.json'),'utf8')).characters[0].name,'옛사람');      // 작품 파일은 건드리지 않음
  fs.rmSync(d,{recursive:true,force:true});
});

/* 원격: 로그인(OAuth) · MCP. Supabase 는 가짜 fetch */
function fakeRes(){const r={statusCode:200,headers:{},body:'',setHeader(k,v){this.headers[k.toLowerCase()]=v},end(b){this.body=b||'';this.done=true}};return r}
function fakeReq({method='GET',url='/',headers={},body}={}){
  const r={method,url,headers:{host:'nm.example.app',...headers},body,query:Object.fromEntries(new URL(url,'http://x').searchParams)};
  r[Symbol.asyncIterator]=async function*(){};return r;
}
function withFakeSupabase(fn){
  const real=global.fetch,calls=[];
  global.fetch=async(u,o={})=>{
    calls.push({u,o});const p=new URL(u).pathname+new URL(u).search;
    const ok=(d,s=200)=>({ok:s<300,status:s,text:async()=>JSON.stringify(d)});
    if(p.startsWith('/auth/v1/token?grant_type=password')){const b=JSON.parse(o.body);return b.password==='pw'?ok({access_token:'AT',refresh_token:'RT',expires_in:3600}):ok({error_description:'Invalid login'},400)}
    if(p.startsWith('/auth/v1/token?grant_type=refresh_token')){const b=JSON.parse(o.body);return b.refresh_token==='RT'?ok({access_token:'AT2',refresh_token:'RT2',expires_in:3600}):ok({error:'bad'},400)}
    if(p.startsWith('/auth/v1/user'))return o.headers.Authorization==='Bearer AT'?ok({id:'u'}):ok({msg:'expired'},401);
    if(p.startsWith('/rest/v1/sl_files')){
      if(p.includes('library.json'))return ok([{content:JSON.stringify({version:1,novels:[{id:'w1',name:'반지하 로맨스',updated:1},{id:'del',name:'지움'}],deleted:['del']})}]);
      if(p.includes('works%2Fw1%2Fstoryline.json'))return ok([{content:JSON.stringify(work())}]);
      return ok([]);
    }
    if(p.startsWith('/rest/v1/sl_inbox')&&o.method==='POST')return {ok:true,status:201,text:async()=>''};
    return ok({message:'?'},404);
  };
  process.env.MCP_SECRET='test-secret-0123456789';
  return Promise.resolve(fn(calls)).finally(()=>{global.fetch=real});
}
const oauth=()=>require('../api/oauth.js'),mcpApi=()=>require('../api/mcp.js');
const {pkce}=require('../mcp/remote');

test('원격 로그인: 메타데이터 · 등록 · PKCE 인가 코드 · 토큰 · 새로 받기', ()=>withFakeSupabase(async()=>{
  let res=fakeRes();await oauth()(fakeReq({url:'/.well-known/oauth-protected-resource'}),res);
  assert.equal(JSON.parse(res.body).resource,'https://nm.example.app/api/mcp');
  res=fakeRes();await oauth()(fakeReq({url:'/api/oauth?r=asm'}),res);
  const asm=JSON.parse(res.body);assert.equal(asm.token_endpoint,'https://nm.example.app/oauth/token');assert.deepEqual(asm.code_challenge_methods_supported,['S256']);
  const cb='https://claude.ai/api/mcp/auth_callback';
  res=fakeRes();await oauth()(fakeReq({method:'POST',url:'/oauth/register',body:{redirect_uris:[cb],client_name:'Claude'}}),res);
  assert.equal(res.statusCode,201);const client=JSON.parse(res.body).client_id;
  res=fakeRes();await oauth()(fakeReq({method:'POST',url:'/oauth/register',body:{redirect_uris:['https://evil.example/cb']}}),res);
  assert.equal(res.statusCode,400);
  const verifier='v'.repeat(50),q=new URLSearchParams({response_type:'code',client_id:client,redirect_uri:cb,state:'st',code_challenge:pkce(verifier),code_challenge_method:'S256'});
  res=fakeRes();await oauth()(fakeReq({url:'/oauth/authorize?'+q}),res);
  assert.equal(res.statusCode,200);assert.match(res.body,/<form method="post"/);assert.match(res.body,/name="state" value="st"/);
  res=fakeRes();await oauth()(fakeReq({url:'/oauth/authorize?'+new URLSearchParams({...Object.fromEntries(q),redirect_uri:'https://evil.example/cb'})}),res);
  assert.equal(res.statusCode,400);
  res=fakeRes();await oauth()(fakeReq({method:'POST',url:'/oauth/authorize',body:{...Object.fromEntries(q),email:'a@b.c',password:'틀림'}}),res);
  assert.equal(res.statusCode,400);assert.match(res.body,/맞지 않아요/);assert.match(res.body,/value="a@b.c"/);
  res=fakeRes();await oauth()(fakeReq({method:'POST',url:'/oauth/authorize',body:{...Object.fromEntries(q),email:'a@b.c',password:'pw'}}),res);
  assert.equal(res.statusCode,302);const loc=new URL(res.headers.location);
  assert.equal(loc.origin+loc.pathname,cb);assert.equal(loc.searchParams.get('state'),'st');const code=loc.searchParams.get('code');
  {const raw=Buffer.from(code,'base64url').toString('latin1');assert.ok(!raw.includes('"AT"')&&!raw.includes('"RT"'),'코드 안의 로그인 표는 암호화')}
  res=fakeRes();await oauth()(fakeReq({method:'POST',url:'/oauth/token',body:{grant_type:'authorization_code',code,code_verifier:'틀린값',redirect_uri:cb}}),res);
  assert.equal(res.statusCode,400);
  res=fakeRes();await oauth()(fakeReq({method:'POST',url:'/oauth/token',body:{grant_type:'authorization_code',code:code.slice(0,-3)+'AAA',code_verifier:verifier}}),res);
  assert.equal(res.statusCode,400);
  res=fakeRes();await oauth()(fakeReq({method:'POST',url:'/oauth/token',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',code,code_verifier:verifier,redirect_uri:cb}).toString()}),res);
  assert.equal(res.statusCode,200);const tok=JSON.parse(res.body);assert.equal(tok.access_token,'AT');assert.equal(tok.refresh_token,'RT');
  res=fakeRes();await oauth()(fakeReq({method:'POST',url:'/oauth/token',body:{grant_type:'refresh_token',refresh_token:'RT'}}),res);
  assert.equal(JSON.parse(res.body).access_token,'AT2');
  res=fakeRes();await oauth()(fakeReq({method:'POST',url:'/oauth/token',body:{grant_type:'refresh_token',refresh_token:'X'}}),res);
  assert.equal(JSON.parse(res.body).error,'invalid_grant');
}));

test('원격 로그인: 서버 비밀이 없으면 코드를 만들지 않음', ()=>withFakeSupabase(async()=>{
  delete process.env.MCP_SECRET;
  const q={response_type:'code',redirect_uri:'https://claude.ai/api/mcp/auth_callback',code_challenge:'x',email:'a',password:'pw'};
  const res=fakeRes();await oauth()(fakeReq({method:'POST',url:'/oauth/authorize',body:q}),res);
  assert.equal(res.statusCode,500);assert.match(res.body,/MCP_SECRET/);
}));

test('원격 MCP: 로그인 없으면 401 · 읽기 · 제안 · 만료 표', ()=>withFakeSupabase(async calls=>{
  let res=fakeRes();await mcpApi()(fakeReq({method:'POST',url:'/api/mcp',body:{jsonrpc:'2.0',id:1,method:'initialize',params:{}}}),res);
  assert.equal(res.statusCode,401);assert.match(res.headers['www-authenticate'],/resource_metadata="https:\/\/nm.example.app\/.well-known\/oauth-protected-resource"/);
  const H={authorization:'Bearer AT'};
  res=fakeRes();await mcpApi()(fakeReq({method:'POST',url:'/api/mcp',headers:H,body:{jsonrpc:'2.0',id:1,method:'initialize',params:{}}}),res);
  assert.equal(res.statusCode,200);assert.equal(JSON.parse(res.body).result.serverInfo.name,'novelmaker');
  res=fakeRes();await mcpApi()(fakeReq({method:'POST',url:'/api/mcp',headers:H,body:{jsonrpc:'2.0',method:'notifications/initialized'}}),res);
  assert.equal(res.statusCode,202);
  res=fakeRes();await mcpApi()(fakeReq({method:'POST',url:'/api/mcp',headers:H,body:{jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'list_works',arguments:{}}}}),res);
  const lw=JSON.parse(res.body).result.content[0].text;assert.match(lw,/반지하 로맨스/);assert.doesNotMatch(lw,/지움/);
  res=fakeRes();await mcpApi()(fakeReq({method:'POST',url:'/api/mcp',headers:H,body:JSON.stringify({jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'get_entity',arguments:{work:'반지하',name:'도윤'}}})}),res);
  assert.match(JSON.parse(res.body).result.content[0].text,/이도윤/);
  res=fakeRes();await mcpApi()(fakeReq({method:'POST',url:'/api/mcp',headers:H,body:{jsonrpc:'2.0',id:4,method:'tools/call',params:{name:'propose_cards',arguments:{cards:[{text:'원격 제안'}]}}}}),res);
  assert.ok(!JSON.parse(res.body).result.isError);
  const post=calls.find(c=>c.u.includes('/rest/v1/sl_inbox'));assert.equal(JSON.parse(post.o.body).work,'w1');assert.equal(post.o.headers.Authorization,'Bearer AT');
  res=fakeRes();await mcpApi()(fakeReq({method:'POST',url:'/api/mcp',headers:{authorization:'Bearer OLD'},body:{jsonrpc:'2.0',id:5,method:'tools/call',params:{name:'list_works',arguments:{}}}}),res);
  assert.equal(res.statusCode,401);assert.match(res.headers['www-authenticate'],/invalid_token/);
  res=fakeRes();await mcpApi()(fakeReq({method:'GET',url:'/api/mcp',headers:H}),res);assert.equal(res.statusCode,405);
  res=fakeRes();await mcpApi()(fakeReq({method:'POST',url:'/api/mcp',headers:H,body:'{망가짐'}),res);assert.equal(res.statusCode,400);
}));

test('앱 쪽: 화면 코드 목록에 정리 엔진 · 설치본 · 업데이트 묶음에 서버 파일', ()=>{
  const html=fs.readFileSync(path.join(APP,'index.html'),'utf8');
  assert.ok(html.indexOf('mcp/digest.js')<html.indexOf('src/features/claudeBridge.js'));
  // 맥 · 윈도우 · 업데이트가 모두 tools/bundle.js 가 만든 폴더를 씀 (서버 파일이 들었는지는 bundle.test.js 가 봄)
  const pkg=require('../package.json');assert.equal(pkg.build.beforePack,'./tools/bundle.js');assert.ok(pkg.build.files.some(f=>f.from==='app-dist'));
  assert.match(fs.readFileSync(path.join(APP,'tools','pack-code.js'),'utf8'),/stage\(\)/);assert.match(fs.readFileSync(path.join(APP,'build.sh'),'utf8'),/tools\/bundle\.js/);
  const {createClaudeLink}=require('../claudeLink');assert.equal(typeof createClaudeLink,'function');
});

test('클라우드 제안함: 작품별로 받으면서 지움 · 돌려놓기 · 표가 없는 서버면 조용히 []', async()=>{
  const {createCloud}=require('../storage/cloud');
  const {SyncError}=require('../storage/syncCore');
  const {fakeSupabase}=require('./fakeSupabase');
  const sb=fakeSupabase({key:'key'});let sess=null;
  const mk=fetch=>createCloud({url:'https://sb.test',key:'key',fetch,session:{read:()=>sess,write:s=>{sess=s}},sha:x=>x,SyncError});
  const cloud=mk((u,o)=>sb.fetch(u,o));
  assert.equal((await cloud.signIn('me@x.com','pw')).ok,true);
  sb.inbox('u1','w1',[{type:'card',text:'하나'}],'이유');sb.inbox('u1','w2',[{type:'card',text:'둘'}]);sb.inbox('u2','w1',[{type:'card',text:'남의 것'}]);
  const w1=await cloud.inbox.take('w1');assert.deepEqual(w1.map(r=>r.items[0].text),['하나']);assert.equal(w1[0].reason,'이유');
  assert.deepEqual(await cloud.inbox.take('w1'),[]);      // 두 번째로 받는 쪽(다른 기기)은 빈손
  assert.deepEqual(sb.db('u1').inbox.map(r=>r.work),['w2']);assert.equal(sb.db('u2').inbox.length,1);      // 남의 계정 것은 그대로
  await cloud.inbox.put(w1);assert.deepEqual(sb.db('u1').inbox.map(r=>r.work).sort(),['w1','w2']);
  await cloud.inbox.put([null,{}]);      // 이상한 줄은 무시
  let n=0;const old=mk(async(u,o)=>{if(u.includes('sl_inbox')){n++;return {ok:false,status:404,text:async()=>'{}'}}return sb.fetch(u,o)});
  assert.deepEqual(await old.inbox.take('w1'),[]);await old.inbox.take('w1');assert.equal(n,1);      // 한 번 404 면 다시 묻지 않음
});

test('앱 쪽 연결: Claude 설정에 넣기 · 다른 설정은 그대로 · 끊기 · 다른 실행 파일 것은 켤 때 안 덮음 · 없어진 실행 파일은 맞춤', ()=>{
  const {createClaudeLink}=require('../claudeLink');
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'nm-link-'));
  const app={getPath:k=>k==='userData'?path.join(d,'user'):path.join(d,'appData')};
  const store={dirs:{main:path.join(d,'main'),mirror:path.join(d,'user','data')},library:()=>({current:'w1'})};
  const mk=()=>createClaudeLink({app,store,callMain:async()=>null,logError:()=>{}});
  const cfg=path.join(d,'appData','Claude','claude_desktop_config.json');
  fs.mkdirSync(path.dirname(cfg),{recursive:true});
  fs.writeFileSync(cfg,JSON.stringify({mcpServers:{other:{command:'x'}},theme:'dark'}));
  const L=mk();
  assert.equal(L.status().connected,false);
  assert.equal(L.connect().ok,true);
  let c=JSON.parse(fs.readFileSync(cfg,'utf8'));
  assert.equal(c.theme,'dark');assert.ok(c.mcpServers.other);      // 다른 설정은 그대로
  assert.equal(c.mcpServers.novelmaker.command,process.execPath);
  assert.ok(fs.existsSync(path.join(d,'user','claude-mcp','local.js'))&&fs.existsSync(path.join(d,'user','claude-mcp','digest.js')));
  assert.equal(L.status().stale,false);
  assert.match(L.codeCommand(),/^claude mcp add novelmaker --scope user -e ELECTRON_RUN_AS_NODE=1 -- /);
  // 다른 실행 파일(있는 파일)이 연결해 둔 것: 켤 때 덮어쓰지 않음
  c.mcpServers.novelmaker.command=__filename;fs.writeFileSync(cfg,JSON.stringify(c));
  mk().start();assert.equal(JSON.parse(fs.readFileSync(cfg,'utf8')).mcpServers.novelmaker.command,__filename);
  // 없어진 실행 파일(앱을 옮김): 켤 때 이 앱으로 맞춤
  c.mcpServers.novelmaker.command=path.join(d,'없어진 앱');fs.writeFileSync(cfg,JSON.stringify(c));
  mk().start();assert.equal(JSON.parse(fs.readFileSync(cfg,'utf8')).mcpServers.novelmaker.command,process.execPath);
  // 망가진 설정 파일은 덮어쓰지 않고 알림
  fs.writeFileSync(cfg,'{망가짐');const r=mk().connect();assert.equal(r.ok,false);assert.match(r.error,/읽지 못했어요/);assert.equal(fs.readFileSync(cfg,'utf8'),'{망가짐');
  fs.writeFileSync(cfg,JSON.stringify(c));
  assert.equal(mk().disconnect().ok,true);assert.equal(JSON.parse(fs.readFileSync(cfg,'utf8')).mcpServers.novelmaker,undefined);
  // 서버 제안함 → 이 기기 제안함 파일
  assert.equal(L.addRemote([{id:5,work:'w1',reason:'r',items:[{type:'card',text:'x'}],created_at:'2026-12-06T00:00:00Z'},{id:6,work:'../나쁜',items:[]}]),1);
  const line=JSON.parse(fs.readFileSync(path.join(L.inboxDir,'w1.jsonl'),'utf8'));assert.equal(line.id,'r5');assert.equal(line.via,'remote');
  assert.ok(!fs.readdirSync(L.inboxDir).some(n=>n.includes('나쁜')));      // 이상한 작품 id 로 폴더 밖에 쓰지 않음
  fs.rmSync(d,{recursive:true,force:true});
});

test('원격: 진짜 HTTP 로 처음부터 끝까지 (401 → 메타데이터 → 등록 → 로그인 화면 → 코드 → 토큰 → 도구)', ()=>withFakeSupabase(async()=>{
  const http=require('http');
  const srv=http.createServer((req,res)=>{      // Vercel 처럼: 몸통을 미리 읽지 않고, rewrites 뒤에도 원래 주소가 남는 경우
    req.headers['x-forwarded-host']=req.headers.host;
    (req.url.startsWith('/api/mcp')?mcpApi():oauth())(req,res);
  });
  await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  const base=`http://127.0.0.1:${srv.address().port}`;
  const go=(p,o={})=>new Promise((ok,no)=>{const r=http.request(base+p,{method:o.method||'GET',headers:o.headers||{}},res=>{let b='';res.on('data',c=>b+=c);res.on('end',()=>ok({status:res.statusCode,headers:res.headers,body:b}))});r.on('error',no);if(o.body)r.write(o.body);r.end()});
  try{
    const init=JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize',params:{}});
    let r=await go('/api/mcp',{method:'POST',headers:{'content-type':'application/json'},body:init});
    assert.equal(r.status,401);
    const prmUrl=new URL(r.headers['www-authenticate'].match(/resource_metadata="([^"]+)"/)[1]);
    r=await go(prmUrl.pathname+'/api/mcp');assert.equal(JSON.parse(r.body).resource.endsWith('/api/mcp'),true);
    r=await go('/.well-known/oauth-authorization-server');const as=JSON.parse(r.body);
    r=await go(new URL(as.registration_endpoint).pathname,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({redirect_uris:['https://claude.ai/api/mcp/auth_callback']})});
    assert.equal(r.status,201);
    const verifier='x'.repeat(64),q={response_type:'code',client_id:JSON.parse(r.body).client_id,redirect_uri:'https://claude.ai/api/mcp/auth_callback',state:'s1',code_challenge:pkce(verifier),code_challenge_method:'S256'};
    r=await go('/oauth/authorize?'+new URLSearchParams(q));assert.equal(r.status,200);assert.match(r.headers['content-security-policy'],/form-action 'self' https:\/\/claude.ai/);
    r=await go('/oauth/authorize',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({...q,email:'a@b.c',password:'pw'}).toString()});
    assert.equal(r.status,302);const code=new URL(r.headers.location).searchParams.get('code');
    r=await go('/oauth/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'authorization_code',code,code_verifier:verifier,redirect_uri:q.redirect_uri,client_id:q.client_id}).toString()});
    const tok=JSON.parse(r.body);assert.equal(tok.token_type,'Bearer');
    r=await go('/api/mcp',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+tok.access_token},body:JSON.stringify([{jsonrpc:'2.0',id:1,method:'initialize',params:{}},{jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'get_overview',arguments:{}}}])});
    const out=JSON.parse(r.body);assert.equal(out.length,2);assert.match(out[1].result.content[0].text,/반지하 로맨스 · 개요/);
  }finally{srv.close()}
}));

test('아주 큰 작품: 타임라인은 화 단위로 끊고 이어 읽는 법을 알려 줌 · 도구 출력은 상한 · 정리본 파일은 자르지 않음', async()=>{
  const cards=Array.from({length:3000},(_,i)=>({id:'k'+i,kind:'scene',text:'장면 내용 '.repeat(40),chars:[],autoChars:[]}));
  const st={characters:[],cards,episodes:Array.from({length:300},(_,i)=>({id:'e'+i,title:'화'+i,cardIds:cards.slice(i*10,i*10+10).map(c=>c.id)}))};
  const tl=D.timeline(st);const m=tl.match(/이어서: get_timeline\(from=(\d+)\)/);
  assert.ok(m&&tl.length<D.BUDGET*1.2);
  assert.match(D.timeline(st,{from:+m[1]}),new RegExp(`## ${m[1]}화`));      // 이어 읽기
  assert.ok(D.fullMarkdown(st,'x').includes('## 300화'));      // 정리본 파일은 끝까지
  const mcp=createMcp({source:{works:async()=>[{id:'w',name:'n'}],load:async()=>st,propose:async()=>({ok:true})}});
  const out=(await mcp.callTool('get_full_text',{})).content[0].text;
  assert.ok(out.length<160000);assert.match(out,/너무 길어서 여기까지만/);
});
