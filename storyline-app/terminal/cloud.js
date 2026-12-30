// 터미널 모드의 클라우드: 터미널에서 따로 로그인하고, 저장한 메모를 서버 메모함(sl_inbox 의 memo_<작품 id>)으로 바로 올림 (앱을 켜지 않음)
//   로그인 정보는 <대기함>/session.json: 윈도우는 계정 암호화(DPAPI)로 잠그고, 맥은 나만 읽는 파일(0600)로. 비밀번호는 남기지 않음
//   앱의 로그인과 따로 둠: refresh token 은 쓸 때마다 바뀌어서, 하나를 같이 쓰면 서로 로그아웃시킴
const fs=require('fs'),path=require('path');
const {spawnSync}=require('child_process');
const {createCloud}=require('../storage/cloud');
const {SyncError}=require('../storage/syncCore');

/* 잠그기 · 풀기 (윈도우: PowerShell 로 DPAPI. 글은 명령줄이 아니라 표준 입력으로 넘겨 다른 프로그램에 보이지 않게) */
function dpapi(verb,b64){
  const ps=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
  const r=spawnSync(ps,['-NoProfile','-NonInteractive','-Command',`$ErrorActionPreference='Stop';Add-Type -AssemblyName System.Security;$b=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim());[Console]::Out.Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::${verb}($b,$null,'CurrentUser')))`],{input:b64,encoding:'utf8',windowsHide:true,timeout:20000});
  if(r.error||r.status!==0||!r.stdout.trim())throw new Error('윈도우 암호화를 쓰지 못했어요');
  return r.stdout.trim();
}
const LOCK=process.platform==='win32'
  ?{seal:t=>dpapi('Protect',Buffer.from(t,'utf8').toString('base64')),open:d=>Buffer.from(dpapi('Unprotect',d),'base64').toString('utf8')}
  :{seal:t=>t,open:t=>t};

/* 로그인 정보 보관. 파일이 그대로면 풀어 둔 것을 씀 · 다른 터미널 창이 바꿨으면 다시 읽음 */
function createSession({file,lock=LOCK,warn=()=>{}}){
  let raw=null,val=null,only=false;      // only: 파일에 못 남겨서 이 창에서만 가지고 있음
  return {
    read(){
      if(only)return val;
      let t=null;try{t=fs.readFileSync(file,'utf8')}catch(e){}
      if(t===raw)return val;
      raw=t;val=null;
      if(t!==null)try{val=JSON.parse(lock.open(JSON.parse(t).data))}catch(e){warn('로그인 정보를 풀지 못했어요. /로그인 으로 다시 로그인해 주세요')}
      return val;
    },
    write(s){
      val=s;only=false;
      if(!s){raw=null;fs.rmSync(file,{force:true});return}
      try{
        const t=JSON.stringify({data:lock.seal(JSON.stringify(s))}),tmp=`${file}.${process.pid}.tmp`;
        fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(tmp,t,{mode:0o600});fs.renameSync(tmp,file);raw=t;
      }catch(e){only=true;warn('로그인 정보를 남기지 못해서 이 창에서만 로그인돼요: '+e.message)}
    },
  };
}
const openCloud=({inbox,warn,url=process.env.STORYLINE_CLOUD_URL})=>createCloud({...(url?{url}:{}),fetch:(u,o)=>fetch(u,o),session:createSession({file:path.join(inbox,'session.json'),warn}),sha:x=>x,SyncError});

/* 올리기: 대기함의 <작품 id>.jsonl 을 <작품 id>.<프로세스 번호>.sending 으로 바꿔 혼자 차지한 뒤 보냄 (켜져 있는 앱 · 다른 터미널 창과 같은 줄을 두고 겹치지 않게)
   못 보내면 대기함에 되돌려 놓고, 보내다 꺼진 것은 다음에 켠 터미널이 이어서 보냄 */
const alive=pid=>{try{process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}};
function createUploader({inbox,cloud,pid=process.pid,isAlive=alive,wait=ms=>new Promise(r=>setTimeout(r,ms))}){
  let running=null,again=false;
  const queue=()=>{let names=[];try{names=fs.readdirSync(inbox)}catch(e){}
    return names.map(n=>{const m=/^([\w-]+)\.(?:jsonl|(\d+)\.sending)$/.exec(n);return m&&{name:n,work:m[1],pid:m[2]?+m[2]:0}}).filter(x=>x&&(!x.pid||x.pid===pid||!isAlive(x.pid))).sort((a,b)=>(b.pid===pid)-(a.pid===pid))};
  async function sendOne(x){
    const from=path.join(inbox,x.name),mine=path.join(inbox,`${x.work}.${pid}.sending`);
    if(from!==mine){
      try{fs.renameSync(from,mine)}catch(e){if(e.code==='ENOENT')return 0;throw e}      // 그사이 앱이 가져갔음
      await wait(150);      // 막 쓰던 줄이 다 들어올 때까지
    }
    const text=fs.readFileSync(mine,'utf8');
    const recs=text.split('\n').map(l=>{try{return JSON.parse(l)}catch(e){return null}}).filter(r=>r&&typeof r.text==='string');
    try{await cloud.memos.put(x.work,recs)}
    catch(e){fs.appendFileSync(path.join(inbox,x.work+'.jsonl'),text.endsWith('\n')?text:text+'\n');fs.rmSync(mine,{force:true});throw e}
    fs.rmSync(mine,{force:true});return recs.length;
  }
  async function go(){
    let n=0;
    try{do{again=false;for(const x of queue())n+=await sendOne(x)}while(again);return {ok:true,n}}
    catch(e){return {ok:false,n,error:e.message||String(e)}}
  }
  function run(){      // 올리는 사이에 또 부르면 한 번 더 훑음
    if(!cloud.user())return Promise.resolve({ok:false,n:0,login:true,error:'클라우드에 로그인하지 않았어요'});
    if(running){again=true;return running}
    return running=go().finally(()=>{running=null});
  }
  return {run,waiting:()=>queue().length>0,busy:()=>!!running};
}
module.exports={createSession,createUploader,openCloud};
