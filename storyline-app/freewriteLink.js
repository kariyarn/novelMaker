// 프리라이트 연결 (앱 쪽, Electron 메인): 구글 드라이브의 Postbox 폴더(A · B · C)에 들어온 글을 작품의 카드로
//   한 방향: 드라이브의 파일은 읽기만 하고 절대 고치거나 지우지 않음
//   새 글은 '받은 글'에 모이고(wait), 사용자가 넣기(in) · 안 받기(skip)를 고름. 폴더를 '바로 넣기'로 두면 묻지 않고 in
//   넣기로 한 글은 그 작품을 열었을 때 들어가고, 이어 쓰면 묻지 않고 따라감. 카드를 지운 글을 이어 쓰면 다시 '받은 글'로 (gone)
//   이 컴퓨터의 기록: <앱 데이터>/freewrite.json {dir, folders:{A:{work,kind,auto}}, items:{'A/파일.txt':{st,work,kind,h,had,m,s,t}}}
//     h: 마지막으로 넣은 글의 해시 (null 이면 아직) · had: 카드로 넣은 적 있음 · m,s: 그때의 고친 때 · 크기 (같으면 다시 읽지 않음) · t: 정한 때
//     정한 것(in · skip)은 화면 쪽 취향(UIP.fwLog)에도 남겨 다른 기기와 맞춤: 거기서 다시 들어오지 않게
const fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto');
const {atomicWrite}=require('./storage/files');
const FOLDERS=['A','B','C'];
const hash=t=>crypto.createHash('sha1').update(t,'utf8').digest('hex');
const clean=t=>String(t).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
const within=(p,ms)=>{let t;return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no(new Error('드라이브가 대답하지 않아요')),ms)})]).finally(()=>clearTimeout(t))};      // 인터넷이 끊기면 드라이브 파일 읽기가 멈춰 있을 수 있음

function findPostbox(home=os.homedir()){
  const roots=[],ls=d=>{try{return fs.readdirSync(d)}catch(e){return []}};
  if(process.platform==='win32')for(const l of 'GHIDEF')roots.push(l+':\\');
  else{const c=path.join(home,'Library','CloudStorage');ls(c).filter(n=>n.startsWith('GoogleDrive')).forEach(n=>roots.push(path.join(c,n)))}
  for(const r of roots)for(const my of ['내 드라이브','My Drive']){
    const d=path.join(r,my),n=ls(d).find(x=>x.normalize('NFC').toLowerCase()==='postbox');
    if(n)return path.join(d,n);
  }
  return null;
}

function createFreewriteLink({file,store,callMain,logError,isReady=()=>true,find=findPostbox,settle=5000}){
  let cfg;try{cfg=JSON.parse(fs.readFileSync(file,'utf8'))}catch(e){cfg={}}
  cfg={dir:cfg.dir||null,folders:cfg.folders||{},items:cfg.items||{}};
  const save=()=>{try{atomicWrite(file,JSON.stringify(cfg,null,1))}catch(e){logError('프리라이트 설정 저장',e)}};
  const cache=new Map();      // 아직 못 넣은 글: src → {m,s,text,h} (작품을 열 때까지 되풀이해 읽지 않게)
  let waiting=[],error='',busy=null,errSaid='';
  const works=()=>new Set((store.library().novels||[]).map(n=>n.id));

  async function list(f){      // 폴더 하나의 글 목록
    const d=path.join(cfg.dir,f);let names;
    try{names=await within(fs.promises.readdir(d),15000)}catch(e){if(e.code==='ENOENT'&&fs.existsSync(cfg.dir))return [];throw e}
    const out=[];
    for(const n of names)if(/\.txt$/i.test(n)&&!n.startsWith('.')){
      const p=path.join(d,n);let st;try{st=await within(fs.promises.stat(p),15000)}catch(e){if(e.code==='ENOENT')continue;throw e}
      if(st.isFile())out.push({src:f+'/'+n.normalize('NFC'),p,m:Math.round(st.mtimeMs),s:st.size});
    }
    return out.sort((a,b)=>a.src<b.src?-1:1);
  }
  async function read(x){
    const c=cache.get(x.src);if(c&&c.m===x.m&&c.s===x.s)return c;
    const text=clean(await within(fs.promises.readFile(x.p,'utf8'),20000)),r={m:x.m,s:x.s,text,h:hash(text)};
    cache.set(x.src,r);return r;
  }
  // 정한 것을 다른 기기와 맞춤: 나중에 정한 쪽을 따름
  async function share(){
    const mine={};for(const [src,it] of Object.entries(cfg.items))if(it.st==='skip'||it.st==='in'&&it.h)mine[src]={st:it.st,work:it.work,kind:it.kind,h:it.h,t:it.t};
    const all=await callMain(`typeof freewriteBridge==='object'?freewriteBridge.share(${JSON.stringify(mine)}):null`);let ch=false;
    for(const [src,o] of Object.entries(all||{})){
      const it=cfg.items[src];if(!o||!(o.t>(it?it.t:0)))continue;
      cfg.items[src]={st:o.st,work:o.work,kind:o.kind,h:o.h||null,had:o.st==='in',t:o.t};ch=true;
    }
    return ch;
  }
  async function scan(force){
    if(!cfg.dir||!FOLDERS.some(f=>cfg.folders[f])||!isReady()){waiting=[];return}
    const have=works(),cur=store.library().current,send=[],wait=[];let dirty=await share();
    for(const f of FOLDERS){
      const to=cfg.folders[f];if(!to)continue;
      for(const x of await list(f)){
        let it=cfg.items[x.src];
        if(it&&(it.st==='skip'||it.st==='in'&&it.h&&it.m===x.m&&it.s===x.s))continue;
        if(Date.now()-x.m<settle)continue;      // 막 내려오는 중인 파일은 다음번에
        const r=await read(x);if(!r.text)continue;
        if(!it){it=cfg.items[x.src]={st:to.auto&&have.has(to.work)?'in':'wait',work:to.work,kind:to.kind,h:null,t:Date.now()};dirty=true}
        if(it.st==='in'&&!have.has(it.work)){Object.assign(it,{st:'wait',h:null,had:false,t:Date.now()});dirty=true}      // 넣을 작품이 지워짐: 다시 고르게
        if(it.st==='wait'){wait.push({x,it,r,f});continue}
        if(it.h===r.h){it.m=x.m;it.s=x.s;dirty=true;cache.delete(x.src);continue}      // 때만 바뀌고 글은 그대로
        if(it.work===cur)send.push({x,it,r,f});
      }
    }
    if(send.length){
      const recs=send.map(({x,it,r})=>({src:x.src,text:r.text,kind:it.kind,had:!!it.had}));
      const ans=await callMain(`typeof freewriteBridge==='object'?freewriteBridge.ingest(${JSON.stringify(cur)},${JSON.stringify(recs)},${!!force}):null`);
      if(ans&&ans.ok)for(const o of send){      // 못 넣었으면(쓰는 중 · 잠김 · 다른 작품) 다음번에
        const {x,it,r}=o;if(cfg.items[x.src]!==it||it.st!=='in')continue;dirty=true;
        if((ans.gone||[]).includes(x.src)){Object.assign(it,{st:'wait',gone:true,t:Date.now()});wait.push(o)}
        else{Object.assign(it,{h:r.h,had:true,m:x.m,s:x.s,t:Date.now()});delete it.gone;cache.delete(x.src)}
      }
    }
    waiting=wait.filter(o=>cfg.items[o.x.src]===o.it&&o.it.st==='wait');
    const fresh=waiting.filter(o=>!o.it.told);
    if(fresh.length&&await callMain(`typeof freewriteBridge==='object'?freewriteBridge.arrived(${fresh.length}):null`)){fresh.forEach(o=>{o.it.told=true});dirty=true}
    if(dirty)save();
  }
  function pump(force){
    if(busy)return busy;
    return busy=scan(force===true).then(()=>{error='';errSaid=''},e=>{
      error=e.code==='ENOENT'?'Postbox 폴더가 안 보여요 · 구글 드라이브 앱이 켜져 있는지 봐 주세요':e.code==='EPERM'||e.code==='EACCES'?'이 폴더를 볼 권한이 없어요 · 맥 설정 → 개인정보 보호 및 보안 → 파일 및 폴더에서 켜 주세요':e.message||String(e);
      if(error!==errSaid){errSaid=error;logError('프리라이트 글 가져오기',e)}      // 드라이브를 꺼 둔 동안 같은 오류가 쌓이지 않게
    }).finally(()=>{busy=null});
  }
  const status=()=>({dir:cfg.dir,folders:JSON.parse(JSON.stringify(cfg.folders)),waiting:waiting.length,error});
  async function setDir(d){
    let names=[];try{names=await within(fs.promises.readdir(d),15000)}catch(e){logError('프리라이트 폴더 열기',e);return {ok:false,error:'폴더를 열지 못했어요'}}
    if(!names.some(n=>FOLDERS.includes(n)))return {ok:false,error:'A · B · C 폴더가 들어 있는 Postbox 폴더를 골라 주세요'};
    await busy;cfg.dir=d;save();error='';cache.clear();await pump();return {ok:true};
  }
  async function connect(){const d=find();return d?setDir(d):{ok:false,error:'Postbox 폴더를 찾지 못했어요 · ‘폴더 고르기’로 직접 골라 주세요'}}
  async function disconnect(){await busy;cfg.dir=null;save();cache.clear();waiting=[];error='';return {ok:true}}      // 고른 작품 · 넣은 기록은 남김: 다시 연결해도 두 번 들어오지 않게
  // 폴더의 글이 갈 작품 · 분류 · 바로 넣기 (to 가 없으면 받지 않기)
  async function setFolder(f,to){
    if(!FOLDERS.includes(f))return {ok:false,error:'없는 폴더예요'};
    await busy;
    if(!to||!to.work)delete cfg.folders[f];else cfg.folders[f]={work:String(to.work),kind:String(to.kind||''),auto:!!to.auto};
    save();await pump();return {ok:!error,error,waiting:waiting.length};
  }
  /* 받은 글: 고르기 기다리는 글 · 안 받은 글 · 작품을 열면 들어갈 글의 수 */
  async function inbox(){
    await busy;await pump();
    return {error,
      wait:waiting.map(({x,it,r,f})=>{const to=it.gone?it:cfg.folders[f]||it;return {src:x.src,text:r.text,at:x.m,gone:!!it.gone,work:to.work,kind:to.kind}}),
      skip:Object.keys(cfg.items).filter(k=>cfg.items[k].st==='skip').sort().reverse(),
      queued:Object.values(cfg.items).filter(it=>it.st==='in'&&!it.h).length};
  }
  // what: 'put'(넣기) · 'skip'(안 받기) · 'back'(안 받은 글을 다시 꺼내기) · L: [{src,work,kind}]
  async function decide(what,L){
    await busy;const t=Date.now();
    for(const o of Array.isArray(L)?L:[]){
      const it=o&&cfg.items[o.src];if(!it)continue;
      if(what==='put'&&it.st==='wait'&&o.work)cfg.items[o.src]={st:'in',work:String(o.work),kind:String(o.kind||''),h:null,had:false,t};
      else if(what==='skip'&&it.st==='wait')cfg.items[o.src]={st:'skip',h:null,t};
      else if(what==='back'&&it.st==='skip')cfg.items[o.src]={st:'wait',h:null,t,told:true};
    }
    save();await pump(true);return {ok:true};
  }
  function start(every=20000){setInterval(pump,every).unref();setTimeout(pump,3000).unref()}
  return {status,connect,disconnect,setDir,setFolder,inbox,decide,pump,start};
}
module.exports={createFreewriteLink,findPostbox};
