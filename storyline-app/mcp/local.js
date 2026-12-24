#!/usr/bin/env node
// Claude 연결 · 내 컴퓨터 (MCP stdio 서버): Claude 데스크톱 · Claude Code 가 이 파일을 켜서 노벨메이커 작품을 읽어요
//   앱 설정 → Claude 연결 → ‘Claude 데스크톱에 연결’이 이 파일을 앱 데이터 폴더(claude-mcp/)에 복사하고 Claude 설정에 넣어요
//   Node 를 따로 깔지 않아도 되게 앱 실행 파일을 ELECTRON_RUN_AS_NODE=1 로 켬
//   사용: node mcp/local.js --data <저장 폴더> [--mirror <로컬 사본 폴더>] [--inbox <제안함 폴더>]
//   읽기만 하고 작품 파일은 절대 쓰지 않아요. 제안은 제안함(<inbox>/<작품 id>.jsonl)에만 쓰고, 앱이 가져가요
const fs=require('fs'),path=require('path'),os=require('os');
const {createMcp}=require('./server');

function arg(n){const i=process.argv.indexOf('--'+n);return i>0?process.argv[i+1]:null}
const NAME='캐릭터 스토리라인';
function defaultMain(){
  const icloud=path.join(os.homedir(),'Library','Mobile Documents','com~apple~CloudDocs');
  return path.join(fs.existsSync(icloud)?icloud:path.join(os.homedir(),'Documents'),NAME);
}
const MAIN=arg('data')||process.env.STORYLINE_DATA||defaultMain();
const MIRROR=arg('mirror')||process.env.STORYLINE_MIRROR||null;
const INBOX=arg('inbox')||process.env.STORYLINE_INBOX||(MIRROR?path.join(path.dirname(MIRROR),'claude-inbox'):null);

const readJson=p=>{try{const o=JSON.parse(fs.readFileSync(p,'utf8'));return o&&typeof o==='object'?o:null}catch(e){return null}};
const mtime=p=>{try{return fs.statSync(p).mtimeMs}catch(e){return 0}};
const ls=d=>{try{return fs.readdirSync(d)}catch(e){return []}};

function library(){
  const cands=[...ls(MAIN).filter(n=>/^library( \d+)?\.json$/.test(n)).map(n=>path.join(MAIN,n)),...(MIRROR?[path.join(MIRROR,'library.json')]:[])]
    .map(p=>({p,m:mtime(p)})).filter(c=>c.m).sort((a,b)=>b.m-a.m);
  const novels=new Map(),gone=new Set();let current=null;
  for(const c of cands){const o=readJson(c.p);if(!o||!Array.isArray(o.novels))continue;
    if(current==null)current=o.current||null;(o.deleted||[]).forEach(id=>gone.add(id));
    o.novels.forEach(n=>{if(n&&n.id&&!novels.has(n.id))novels.set(n.id,n)})}
  for(const base of [MAIN,MIRROR].filter(Boolean))ls(path.join(base,'works')).forEach(id=>{if(!novels.has(id)&&!gone.has(id)&&workFile(id))novels.set(id,{id,name:'이름 없는 작품 '+id.slice(-4)})});
  return [...novels.values()].filter(n=>!gone.has(n.id)).map(n=>({id:n.id,name:n.name||'새 작품',archived:!!n.archived,updated:n.updated||0,stats:n.stats||null,current:n.id===current}));
}
function workFile(id){
  if(!/^[\w-]+$/.test(id))return null;
  const ds=[path.join(MAIN,'works',id),...(MIRROR?[path.join(MIRROR,'works',id)]:[])];
  const cs=[];ds.forEach(d=>ls(d).filter(n=>/^storyline( \d+)?\.json$/.test(n)).forEach(n=>{const p=path.join(d,n);cs.push({p,m:mtime(p)})}));
  cs.sort((a,b)=>b.m-a.m);
  for(const c of cs){const o=readJson(c.p);if(o&&Array.isArray(o.characters)&&Array.isArray(o.cards))return {p:c.p,o}}
  return null;
}
const source={
  async works(){return library()},
  async load(id){const f=workFile(id);return f?f.o:null},
  async feedback(kind,id){      // 리포트 · 사용 기록: 로컬 사본 폴더의 feedback/ (동기화로 받은 다른 기기 것도)
    const d=MIRROR&&path.join(MIRROR,'feedback');if(!d)return [];
    return ls(d).filter(n=>id?n===`${kind}-${id}.json`:n.startsWith(kind+'-')&&n.endsWith('.json')).map(n=>readJson(path.join(d,n))).filter(Boolean);
  },
  async propose(id,items,meta){
    if(!INBOX)return {ok:false,message:'제안함 폴더를 모르겠어요 (앱에서 Claude 연결을 다시 해 주세요)'};
    if(!/^[\w-]+$/.test(id))return {ok:false,message:'작품 id 가 이상해요'};
    fs.mkdirSync(INBOX,{recursive:true});
    const rec={id:'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),at:Date.now(),via:'local',reason:meta&&meta.reason||'',items};
    fs.appendFileSync(path.join(INBOX,id+'.jsonl'),JSON.stringify(rec)+'\n');
    return {ok:true,message:'앱이 켜져 있으면 몇 초 안에 들어가고, 꺼져 있으면 다음에 그 작품을 열 때 들어가요.'};
  },
};

const mcp=createMcp({source,version:'1.0.0'});
module.exports={source,library,workFile,mcp};

if(require.main===module){
  let buf='',chain=Promise.resolve();      // 받은 순서대로 하나씩 (끝나기 전에 꺼지지 않게 사슬로 이음)
  const send=o=>{if(o)process.stdout.write(JSON.stringify(o)+'\n')};
  async function one(line){
    let msg;try{msg=JSON.parse(line)}catch(e){return send({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}})}
    try{
      if(Array.isArray(msg)){const rs=(await Promise.all(msg.map(m=>mcp.handle(m)))).filter(Boolean);if(rs.length)send(rs)}
      else send(await mcp.handle(msg));
    }catch(e){process.stderr.write(String(e&&e.stack||e)+'\n')}
  }
  process.stdin.setEncoding('utf8');
  process.stdin.on('data',chunk=>{
    buf+=chunk;let i;
    while((i=buf.indexOf('\n'))>=0){const line=buf.slice(0,i).trim();buf=buf.slice(i+1);if(line)chain=chain.then(()=>one(line))}
  });
  process.stdin.on('end',()=>{const rest=buf.trim();if(rest)chain=chain.then(()=>one(rest));chain.then(()=>process.exit(0))});
  process.stderr.write(`노벨메이커 Claude 연결: ${MAIN}\n`);
}
