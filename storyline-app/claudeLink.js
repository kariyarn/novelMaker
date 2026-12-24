// Claude 연결 (앱 쪽, Electron 메인): Claude 데스크톱에 노벨메이커 MCP 서버 등록 · Claude 제안함 가져오기
//   서버 코드(mcp/)는 앱 데이터 폴더의 claude-mcp/ 로 복사해서 씀: 앱 안(asar)이나 업데이트 폴더는 버전마다 자리가 바뀌니까
//   서버는 앱 실행 파일을 ELECTRON_RUN_AS_NODE=1 로 켜서 Node 처럼 돌림 (Node 를 따로 깔지 않아도 됨)
//   제안함: <앱 데이터>/claude-inbox/<작품 id>.jsonl  (mcp/local.js 가 한 줄씩 쓰고, 지금 연 작품 것만 여기서 화면에 넘김)
const fs=require('fs'),path=require('path');
const KEY='novelmaker';
const MCP_FILES=['server.js','digest.js','local.js','feedback.js'];

function createClaudeLink({app,store,callMain,logError,isReady=()=>true}){
  const userData=app.getPath('userData');
  const serverDir=path.join(userData,'claude-mcp');
  const inboxDir=path.join(userData,'claude-inbox');
  const cfgPath=()=>path.join(app.getPath('appData'),'Claude','claude_desktop_config.json');
  const readCfg=()=>{try{return JSON.parse(fs.readFileSync(cfgPath(),'utf8'))}catch(e){return null}};
  const writeCfg=c=>{const tmp=cfgPath()+'.tmp';fs.writeFileSync(tmp,JSON.stringify(c,null,2));fs.renameSync(tmp,cfgPath())};      // 반쯤 쓴 설정 파일이 남지 않게
  function installServer(){
    fs.mkdirSync(serverDir,{recursive:true});
    for(const f of MCP_FILES)fs.writeFileSync(path.join(serverDir,f),fs.readFileSync(path.join(__dirname,'mcp',f)));      // asar 안에서도 읽힘
    fs.writeFileSync(path.join(serverDir,'package.json'),JSON.stringify({name:'novelmaker-mcp',private:true,type:'commonjs'}));
    return path.join(serverDir,'local.js');
  }
  const args=()=>[path.join(serverDir,'local.js'),'--data',store.dirs.main,'--mirror',store.dirs.mirror,'--inbox',inboxDir];
  const entry=()=>({command:process.execPath,args:args(),env:{ELECTRON_RUN_AS_NODE:'1'}});
  function status(){
    const c=readCfg(),e=c&&c.mcpServers&&c.mcpServers[KEY];
    return {connected:!!e,claudeFound:fs.existsSync(path.dirname(cfgPath())),config:cfgPath(),stale:!!e&&JSON.stringify(e)!==JSON.stringify(entry())};
  }
  function connect(){
    try{
      installServer();
      fs.mkdirSync(path.dirname(cfgPath()),{recursive:true});
      let c=readCfg();
      if(c===null&&fs.existsSync(cfgPath()))return {ok:false,error:'Claude 설정 파일을 읽지 못했어요 (손으로 고친 내용이 깨졌을 수 있어요): '+cfgPath()};
      c=c||{};c.mcpServers=c.mcpServers&&typeof c.mcpServers==='object'?c.mcpServers:{};
      c.mcpServers[KEY]=entry();
      writeCfg(c);
      return {ok:true,...status()};
    }catch(e){logError('Claude 연결',e);return {ok:false,error:e.message||String(e)}}
  }
  function disconnect(){
    try{const c=readCfg();if(c&&c.mcpServers&&c.mcpServers[KEY]){delete c.mcpServers[KEY];writeCfg(c)}return {ok:true,...status()}}
    catch(e){logError('Claude 연결 끊기',e);return {ok:false,error:e.message||String(e)}}
  }
  // Claude Code 에 붙이는 명령 (터미널에 붙여넣기)
  const q=s=>/^[\w./:@=-]+$/.test(s)?s:'"'+String(s).replace(/"/g,'\\"')+'"';      // 빈칸 · 한글 경로는 큰따옴표로 (Windows 경로의 \ 는 그대로: 터미널 · PowerShell 둘 다)
  function codeCommand(){installServer();return `claude mcp add ${KEY} --scope user -e ELECTRON_RUN_AS_NODE=1 -- ${[process.execPath,...args()].map(q).join(' ')}`}

  /* ---------- 제안함: 지금 연 작품의 제안을 화면에 넘김 ---------- */
  let busy=false;
  const readLines=p=>fs.readFileSync(p,'utf8').split('\n').map(l=>{try{return l.trim()?JSON.parse(l):null}catch(e){return null}}).filter(Boolean);
  async function pump(){
    if(busy||!isReady())return;busy=true;
    try{
      const cur=store.library().current;if(!cur)return;
      const file=path.join(inboxDir,cur+'.jsonl'),taking=file+'.taking';
      if(!fs.existsSync(taking)){if(!fs.existsSync(file))return;fs.renameSync(file,taking);await new Promise(r=>setTimeout(r,150))}      // 이름을 바꿔 두면 그사이 새 제안은 새 파일로
      const recs=readLines(taking);
      if(!recs.length){fs.rmSync(taking,{force:true});return}
      const r=await callMain(`typeof claudeBridge==='object'?claudeBridge.ingest(${JSON.stringify(cur)},${JSON.stringify(recs)}):null`);
      if(r&&r.ok)fs.rmSync(taking,{force:true});      // 못 넣었으면(읽기 전용 · 작품이 바뀜) 남겨 두고 다음에
    }catch(e){logError('Claude 제안 가져오기',e)}
    finally{busy=false}
  }
  // 원격(claude.ai 커넥터)으로 들어온 제안을 이 기기 제안함으로 (storage/cloud.js 의 inbox.take)
  function addRemote(rows){
    if(!Array.isArray(rows)||!rows.length)return 0;fs.mkdirSync(inboxDir,{recursive:true});let n=0;
    for(const r of rows){if(!r||!/^[\w-]+$/.test(String(r.work||'')))continue;fs.appendFileSync(path.join(inboxDir,r.work+'.jsonl'),JSON.stringify({id:'r'+r.id,at:Date.parse(r.created_at)||Date.now(),via:'remote',reason:r.reason||'',items:r.items||[]})+'\n');n++}
    if(n)setTimeout(pump,50);return n;
  }
  function start(){
    fs.mkdirSync(inboxDir,{recursive:true});
    try{const w=fs.watch(inboxDir,()=>{clearTimeout(start.t);start.t=setTimeout(pump,300)});w.on('error',()=>{});w.unref()}catch(e){}      // 바로 · 못 지켜보는 곳이면 아래 3초마다로
    setInterval(pump,3000).unref();
    // 연결해 둔 게 이 앱인데(같은 실행 파일) 폴더가 바뀌었거나, 적어 둔 실행 파일이 없어졌으면(앱을 옮김) 맞춰 둠
    //   다른 실행 파일(개발용 electron · 다른 설치본)이 연결해 둔 거면 건드리지 않음: 켤 때마다 서로 덮어쓰지 않게
    const c=readCfg(),e=c&&c.mcpServers&&c.mcpServers[KEY];
    if(e)try{
      installServer();      // 새 버전의 서버 코드로
      if(status().stale&&(e.command===process.execPath||!fs.existsSync(String(e.command||''))))connect();
    }catch(err){logError('Claude 연결 맞추기',err)}
  }
  return {status,connect,disconnect,codeCommand,pump,start,addRemote,inboxDir};
}
module.exports={createClaudeLink};
