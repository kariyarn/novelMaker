// 터미널 모드 (앱 쪽, Electron 메인): 터미널 프로그램을 앱 데이터 폴더에 풀어 두고, 터미널에서 쓴 메모를 대기함에서 가져옴
//   <앱 데이터>/terminal/     terminal/memo.js · mcp/(작품 목록 읽기) · 켜는 파일(윈도우 novel.cmd · 맥 novel.command)
//     앱 안(asar)이나 업데이트 폴더는 버전마다 자리가 바뀌니까 복사해서 씀 (claudeLink.js 와 같은 까닭)
//   <앱 데이터>/memo-inbox/   <작품 id>.jsonl (terminal/memo.js 가 쓰고 inbox.js 가 화면의 terminalBridge 로 넘김)
//   'novel' 명령 등록 (설정에서 눌렀을 때만): 윈도우는 원래 PATH 에 있는 WindowsApps 폴더에 novel.cmd · 맥은 셸 설정(~/.zshrc)에 alias 한 줄
const fs=require('fs'),path=require('path'),os=require('os');
const {createInbox}=require('./inbox');
const {readSettings,writeSettings}=require('./terminal/memo');
const FILES=['terminal/memo.js','terminal/cloud.js','storage/cloud.js','storage/syncCore.js','mcp/local.js','mcp/server.js','mcp/digest.js','mcp/feedback.js'];

const MARK='노벨메이커 터미널 모드';      // 우리가 만든 파일 · 줄이라는 표시: 남의 novel 명령은 건드리지 않게
const shq=s=>"'"+String(s).replace(/'/g,"'\\''")+"'";
const cmdq=s=>'"'+String(s).replace(/%/g,'%%')+'"';
/* 켜는 파일의 내용 */
//   윈도우의 chcp 는 화면을 지우므로 끝낸 결과(result)는 그 뒤에 보여 줌 · hold: 끝나면 닫히는 창이라 키를 누를 때까지 기다림
function launcherText(win,exe,args,{result='',hold=false}={}){
  if(win)return ['@echo off','setlocal','for /f "tokens=2 delims=:." %%a in (\'chcp\') do set "NM_CP=%%a"','chcp 65001 >nul','rem '+MARK,'set ELECTRON_RUN_AS_NODE=1',      // chcp: 아래 한글 경로를 읽게 (끝나면 쓰던 값으로)
    [exe,...args,...(result?['--result',result]:[])].map(cmdq).join(' ')+' %*','set "NM_ERR=%errorlevel%"','if not "%NM_ERR%"=="0" pause',`chcp %NM_CP% >nul${result?` & type ${cmdq(result)} 2>nul`:''}${hold?' & pause':''} & exit /b %NM_ERR%`,''].join('\r\n');
  return ['#!/bin/sh',`ELECTRON_RUN_AS_NODE=1 exec ${[exe,...args].map(shq).join(' ')} "$@"`,''].join('\n');
}

function createTerminalLink({userData,store,callMain,logError,openPath,isReady=()=>true,platform=process.platform,exe=process.execPath,env=process.env,home=os.homedir(),cloud=null,now=Date.now}){
  const dir=path.join(userData,'terminal'),inboxDir=path.join(userData,'memo-inbox'),win=platform==='win32';
  const launcher=path.join(dir,win?'novel.cmd':'novel.command'),windowed=path.join(dir,'novel-window.cmd');      // windowed: 앱의 '터미널로 열기' (윈도우)
  const box=createInbox({dir:inboxDir,bridge:'terminalBridge',what:'터미널 메모 가져오기',store,callMain,logError,isReady});
  const put=(p,data)=>{let old=null;try{old=fs.readFileSync(p)}catch(e){}      // 같으면 그대로: 윈도우는 켜져 있는 .cmd 를 바꾸면 그 창이 엉킴
    if(old&&old.equals(data))return;fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,data)};
  const launcherData=hold=>Buffer.from(launcherText(win,exe,[path.join(dir,'terminal','memo.js'),'--data',store.dirs.main,'--mirror',store.dirs.mirror,'--inbox',inboxDir],{result:win?path.join(dir,'result.txt'):'',hold}));
  function install(){
    for(const f of FILES)put(path.join(dir,f),fs.readFileSync(path.join(__dirname,f)));      // asar 안에서도 읽힘
    put(path.join(dir,'package.json'),Buffer.from(JSON.stringify({name:'novelmaker-terminal',private:true,type:'commonjs'})));
    put(launcher,launcherData());if(win)put(windowed,launcherData(true));
    if(!win)fs.chmodSync(launcher,0o755);
    return launcher;
  }
  const safe=fn=>async()=>{try{return await fn()}catch(e){logError('터미널 모드',e);return {ok:false,error:e.message||String(e)}}};
  const open=safe(async()=>{const err=await openPath((install(),win?windowed:launcher));return err?{ok:false,error:err}:{ok:true}});      // .cmd · .command 는 열면 터미널 창으로 켜짐
  const command=safe(async()=>{const p=install();return {ok:true,value:win?`cmd /c "${p}"`:shq(p)}});      // 윈도우: 명령 프롬프트 · PowerShell 둘 다에서 되는 모양

  /* ---------- novel 명령 ---------- */
  const readOr=(p,none)=>{try{return fs.readFileSync(p,'utf8')}catch(e){if(e.code==='ENOENT')return none;throw e}};      // 없는 것만 '없음': 못 읽은 설정 파일을 덮어쓰지 않게
  const appsDir=path.join(env.LOCALAPPDATA||path.join(home,'AppData','Local'),'Microsoft','WindowsApps'),shim=path.join(appsDir,'novel.cmd');
  const rc=path.join(home,/bash$/.test(env.SHELL||'')?'.bash_profile':'.zshrc');
  const aliasLine=()=>`alias novel=${shq(shq(launcher))}  # ${MARK}`;
  const others=t=>t.split('\n').filter(l=>!(l.startsWith('alias novel=')&&l.endsWith('# '+MARK)));
  function registered(){try{const t=readOr(win?shim:rc,'');return win?t.includes('rem '+MARK):others(t).length!==t.split('\n').length}catch(e){return false}}
  const onPath=()=>String(env.PATH||env.Path||'').split(';').some(p=>p.trim().replace(/[\\/]+$/,'').toLowerCase()===appsDir.toLowerCase());
  const register=safe(async()=>{
    install();
    if(win){
      if(!onPath())return {ok:false,error:'이 컴퓨터에서는 등록할 수 없어요 · ‘명령 복사’를 써 주세요'};
      const t=readOr(shim,null);if(t!==null&&!t.includes('rem '+MARK))return {ok:false,error:'novel 이라는 다른 명령이 이미 있어요 · ‘명령 복사’를 써 주세요'};
      put(shim,launcherData());return {ok:true,fresh:false};
    }
    const L=others(readOr(rc,''));while(L.length&&!L[L.length-1])L.pop();
    fs.writeFileSync(rc,[...L,aliasLine(),''].join('\n'));return {ok:true,fresh:true};      // fresh: 새로 연 터미널부터
  });
  const unregister=safe(async()=>{
    if(!registered())return {ok:true};
    if(win)fs.rmSync(shim,{force:true});else fs.writeFileSync(rc,others(readOr(rc,'')).join('\n'));
    return {ok:true};
  });
  /* ---------- 클라우드로: 이 기기 대기함 → 서버 메모함 → (어느 기기든 그 작품을 연 앱 · 웹) 카드 ---------- */
  let nextUp=0;
  const note=o=>{try{put(path.join(inboxDir,'cloud.json'),Buffer.from(JSON.stringify({at:now(),...o})))}catch(e){logError('터미널 메모: 결과 남기기',e)}};      // 마지막 결과 (문제를 찾을 때 봄)
  async function upload({keep=null}={}){      // keep: 지금 연 작품 (이 앱이 곧 카드로 넣으니 2분은 기다림 · 잠겨 있거나 쓰는 중이라 못 넣으면 올림)
    if(!box.waiting())return {ok:true,n:0};
    try{
      if(!cloud||!cloud.user())throw Object.assign(new Error('클라우드에 로그인하지 않았어요'),{login:true});
      const n=await box.send((work,recs)=>cloud.memos.put(work,recs),(id,f)=>{if(id!==keep)return false;try{return now()-fs.statSync(f).mtimeMs<2*60*1000}catch(e){return true}});
      if(n)note({ok:true});return {ok:true,n};
    }catch(e){nextUp=now()+30*1000;note({ok:false,error:e.message||String(e)});if(!e.login)logError('터미널 메모 올리기',e);return {ok:false,error:e.message||String(e)}}
  }
  let taking=false;
  async function take(){      // 서버 메모함 → 지금 연 작품의 카드. 지금 못 넣으면(쓰는 중 · 잠김) 서버에 그대로 두고 다음에
    const cur=store.library().current;if(taking||!cur||!cloud||!cloud.user()||!isReady())return;taking=true;
    try{const {ids,recs}=await cloud.memos.list(cur);if(!ids.length)return;
      const r=await callMain(`typeof terminalBridge==='object'?terminalBridge.ingest(${JSON.stringify(cur)},${JSON.stringify(recs)}):null`);
      if(r&&r.ok)await cloud.memos.drop(ids);
    }catch(e){logError('터미널 메모 받기 (서버)',e)}
    finally{taking=false}
  }
  function tick(){if(cloud&&cloud.user()&&now()>=nextUp&&box.waiting())upload({keep:store.library().current})}      // 앱이 켜져 있는 동안: 열지 않은 작품의 메모도 올림

  /* ---------- 터미널 설정 (터미널의 /설정 과 같은 파일) ---------- */
  const settings=()=>readSettings(inboxDir),setSettings=o=>writeSettings(inboxDir,o);
  function start(){box.start();setInterval(tick,3000).unref();try{install();if(win&&registered())put(shim,launcherData())}catch(e){logError('터미널 모드 준비',e)}}
  return {start,install,open,command,registered,register,unregister,upload,take,settings,setSettings,pump:box.pump,inboxDir,launcher};
}
module.exports={createTerminalLink,launcherText};
