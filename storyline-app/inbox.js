// 대기함: 앱 바깥(Claude 서버 · 터미널)이 <폴더>/<작품 id>.jsonl 에 한 줄씩 남긴 것을, 지금 연 작품 것만 화면에 넘김 (claudeLink.js · terminalLink.js 가 같이 씀)
//   작품 파일은 앱만 고침: 바깥에서 바로 고치면 앱이 저장할 때 서로 덮어쓰니까
//   bridge: 받을 화면 쪽 이름. bridge.ingest(작품 id, [줄…]) 이 {ok:true} 를 주면 지우고, 못 넣었으면(읽기 전용 · 잠김 · 작품이 바뀜) 남겨 두고 다음에
const fs=require('fs'),path=require('path');

function createInbox({dir,bridge,what,store,callMain,logError,isReady=()=>true}){
  let busy=false,timer=null;
  const readLines=p=>fs.readFileSync(p,'utf8').split('\n').map(l=>{try{return l.trim()?JSON.parse(l):null}catch(e){return null}}).filter(Boolean);
  async function pump(){
    if(busy||!isReady())return;busy=true;
    try{
      const cur=store.library().current;if(!cur)return;
      const file=path.join(dir,cur+'.jsonl'),taking=file+'.taking';
      if(!fs.existsSync(taking)){if(!fs.existsSync(file))return;fs.renameSync(file,taking);await new Promise(r=>setTimeout(r,150))}      // 이름을 바꿔 두면 그사이 새 줄은 새 파일로
      const recs=readLines(taking);
      if(!recs.length){fs.rmSync(taking,{force:true});return}
      const r=await callMain(`typeof ${bridge}==='object'?${bridge}.ingest(${JSON.stringify(cur)},${JSON.stringify(recs)}):null`);
      if(r&&r.ok)fs.rmSync(taking,{force:true});
    }catch(e){logError(what,e)}
    finally{busy=false}
  }
  function start(){
    fs.mkdirSync(dir,{recursive:true});
    try{const w=fs.watch(dir,()=>{clearTimeout(timer);timer=setTimeout(pump,300)});w.on('error',()=>{});w.unref()}catch(e){}      // 바로 · 못 지켜보는 곳이면 아래 3초마다로
    setInterval(pump,3000).unref();
  }
  return {pump,start};
}
module.exports={createInbox};
