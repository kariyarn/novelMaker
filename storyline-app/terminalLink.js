// 터미널 모드 (앱 쪽, Electron 메인): 터미널 프로그램을 앱 데이터 폴더에 풀어 두고, 터미널에서 쓴 메모를 대기함에서 가져옴
//   <앱 데이터>/terminal/     terminal/memo.js · mcp/(작품 목록 읽기) · 켜는 파일(윈도우 novel.cmd · 맥 novel.command)
//     앱 안(asar)이나 업데이트 폴더는 버전마다 자리가 바뀌니까 복사해서 씀 (claudeLink.js 와 같은 까닭)
//   <앱 데이터>/memo-inbox/   <작품 id>.jsonl (terminal/memo.js 가 쓰고 inbox.js 가 화면의 terminalBridge 로 넘김)
const fs=require('fs'),path=require('path');
const {createInbox}=require('./inbox');
const FILES=['terminal/memo.js','mcp/local.js','mcp/server.js','mcp/digest.js','mcp/feedback.js'];

const shq=s=>"'"+String(s).replace(/'/g,"'\\''")+"'";
const cmdq=s=>'"'+String(s).replace(/%/g,'%%')+'"';
/* 켜는 파일의 내용 */
function launcherText(win,exe,args){
  if(win)return ['@echo off','setlocal','chcp 65001 >nul','title 노벨메이커 메모','set ELECTRON_RUN_AS_NODE=1',      // chcp: 아래 한글 경로를 읽게
    [exe,...args].map(cmdq).join(' '),'if errorlevel 1 pause',''].join('\r\n');
  return ['#!/bin/sh',`ELECTRON_RUN_AS_NODE=1 exec ${[exe,...args].map(shq).join(' ')}`,''].join('\n');
}

function createTerminalLink({userData,store,callMain,logError,openPath,isReady=()=>true,platform=process.platform,exe=process.execPath}){
  const dir=path.join(userData,'terminal'),inboxDir=path.join(userData,'memo-inbox'),win=platform==='win32';
  const launcher=path.join(dir,win?'novel.cmd':'novel.command');
  const box=createInbox({dir:inboxDir,bridge:'terminalBridge',what:'터미널 메모 가져오기',store,callMain,logError,isReady});
  const put=(p,data)=>{let old=null;try{old=fs.readFileSync(p)}catch(e){}      // 같으면 그대로: 윈도우는 켜져 있는 .cmd 를 바꾸면 그 창이 엉킴
    if(old&&old.equals(data))return;fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,data)};
  function install(){
    for(const f of FILES)put(path.join(dir,f),fs.readFileSync(path.join(__dirname,f)));      // asar 안에서도 읽힘
    put(path.join(dir,'package.json'),Buffer.from(JSON.stringify({name:'novelmaker-terminal',private:true,type:'commonjs'})));
    put(launcher,Buffer.from(launcherText(win,exe,[path.join(dir,'terminal','memo.js'),'--data',store.dirs.main,'--mirror',store.dirs.mirror,'--inbox',inboxDir])));
    if(!win)fs.chmodSync(launcher,0o755);
    return launcher;
  }
  const safe=fn=>async()=>{try{return await fn()}catch(e){logError('터미널 모드',e);return {ok:false,error:e.message||String(e)}}};
  const open=safe(async()=>{const err=await openPath(install());return err?{ok:false,error:err}:{ok:true}});      // .cmd · .command 는 열면 터미널 창으로 켜짐
  const command=safe(async()=>{const p=install();return {ok:true,value:win?`cmd /c "${p}"`:shq(p)}});      // 윈도우: 명령 프롬프트 · PowerShell 둘 다에서 되는 모양
  function start(){box.start();try{install()}catch(e){logError('터미널 모드 준비',e)}}
  return {start,install,open,command,pump:box.pump,inboxDir,launcher};
}
module.exports={createTerminalLink,launcherText};
