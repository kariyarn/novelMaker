// 웹 버전 시작 (Vercel 에 올리는 쪽): 로그인 → 서버에서 작품 받기 → 앱 화면 코드 불러오기
//   앱(Electron)의 main.js + preload.js 가 하던 일을 브라우저 안에서: window.nativeStore · window.appShell 을 만들어 줌
//   tools/build-web.js 가 storage/ · web/ 의 필요한 파일을 묶어서 web/storage.bundle.js 로 만듦 (이 파일이 시작점)
//   동기화: 고친 내용은 몇 초 뒤 · 다른 앱으로 넘어갈 때 올림 / 다른 기기에서 고친 건 1분마다 · 다시 볼 때 확인해서 바로 받음 (쓰는 중이면 잠시 뒤)
const {openKV,createWebStore}=require('./webStore');
const {createCloud}=require('../storage/cloud');
const {createSyncEngine,SyncError}=require('../storage/syncCore');
const {sha1}=require('../storage/sha1');
const {tooNewData}=require('../storage/dataVersion');
const APP_SCRIPTS=require('./app-scripts');      // index.html 이 불러오던 화면 코드 목록 (빌드할 때 채움)

const SESSION_KEY='sl-cloud-session',DEVICE_KEY='sl-device';
const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};
const session={read:()=>{try{return JSON.parse(ls.get(SESSION_KEY))}catch(e){return null}},write:s=>ls.set(SESSION_KEY,s?JSON.stringify(s):null)};
function guessDevice(){
  const ua=navigator.userAgent||'';
  return /iPhone/.test(ua)?'iPhone':/iPad/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)?'iPad':/Android/.test(ua)?'Android':/Mac/.test(ua)?'Mac (웹)':/Windows/.test(ua)?'Windows (웹)':'웹';
}
const deviceName=()=>(ls.get(DEVICE_KEY)||'').trim()||guessDevice();
const log=(where,e)=>console.error(where,e);
const call=(name,...args)=>{try{return typeof window[name]==='function'?window[name](...args):undefined}catch(e){log(name,e)}};      // 화면 코드의 함수 (아직 안 불러왔으면 건너뜀)

/* ---------- 화면: 불러오는 중 · 로그인 ---------- */
const el=(tag,attrs={},...kids)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(v!=null)e.setAttribute(k,v)}e.append(...kids.filter(x=>x!=null));return e};
let gate=null;
function showGate(...kids){
  if(!gate){gate=el('div',{id:'wgate'});document.body.append(gate)}
  gate.replaceChildren(el('div',{class:'wbox'},el('div',{class:'wbrand'},'캐릭터 스토리라인'),...kids));
}
const hideGate=()=>{if(gate){gate.remove();gate=null}};
const splash=text=>showGate(el('p',{class:'wmuted',role:'status'},text));
function fatal(text,retry){
  showGate(el('p',{class:'werr'},text),retry?el('button',{class:'won',onclick:retry},'다시 해 보기'):null);
}
// 로그인 화면: 성공하면 끝남 (취소 없음). again: 앱을 쓰다가 로그인이 풀렸을 때
function loginScreen(cloud,{again=false}={}){
  return new Promise(done=>{
    const email=el('input',{type:'email',autocomplete:'username',placeholder:'이메일',required:'',inputmode:'email',autocapitalize:'off',spellcheck:'false'});
    const pw=el('input',{type:'password',autocomplete:'current-password',placeholder:'비밀번호',required:''});
    const dev=el('input',{type:'text',placeholder:guessDevice(),value:ls.get(DEVICE_KEY)||'',autocomplete:'off',spellcheck:'false'});
    const msg=el('p',{class:'werr',role:'alert'});
    const btn=el('button',{type:'submit',class:'won'},'로그인');
    const last=session.read();if(last&&last.user&&last.user.email)email.value=last.user.email;
    const form=el('form',{onsubmit:async e=>{
      e.preventDefault();btn.disabled=true;msg.textContent='';btn.textContent='확인 중…';
      ls.set(DEVICE_KEY,dev.value.trim()||null);
      const r=await cloud.signIn(email.value,pw.value);
      btn.disabled=false;btn.textContent='로그인';
      if(!r.ok){msg.textContent=r.error;pw.select();return}
      done(r.user);
    }},
      again?el('p',{class:'wmuted'},'로그인이 풀렸어요. 다시 로그인하면 쓰던 글은 그대로 이어서 올라가요.'):el('p',{class:'wmuted'},'인물에서 시작하는 웹소설 구상 노트.\n회사 · 집 · 폰에서 이어서 써요.'),
      el('label',{},el('span',{},'이메일'),email),
      el('label',{},el('span',{},'비밀번호'),el('div',{class:'wpw'},pw,el('button',{type:'button',class:'wpeek','aria-label':'비밀번호 보기',onclick:e=>{      // 폰에서 잘못 치기 쉬워서
        const show=pw.type==='password';pw.type=show?'text':'password';e.currentTarget.textContent=show?'숨기기':'보기';e.currentTarget.setAttribute('aria-label',show?'비밀번호 숨기기':'비밀번호 보기');pw.focus()}},'보기'))),
      el('details',{},el('summary',{},'이 기기 이름'),el('label',{},el('span',{class:'wmuted'},'다른 기기에 “○○에서 고친 내용”으로 나와요'),dev)),
      msg,btn);
    showGate(form);
    setTimeout(()=>(email.value?pw:email).focus(),30);
  });
}

/* 브라우저 위 막대 색(theme-color)을 앱 테마 배경색에 맞춤 (밤하늘 · 모카 같은 테마를 골라도 막대만 따로 놀지 않게) */
function followThemeColor(){
  const metas=[...document.querySelectorAll('meta[name="theme-color"]')];if(!metas.length)return;
  let last='',lastKey='';
  const dark=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):null;
  const apply=()=>{
    const de=document.documentElement,key=[de.getAttribute('data-theme'),de.classList.contains('phone'),!!document.getElementById('phone'),dark&&dark.matches].join('|');
    if(key===lastKey)return;lastKey=key;      // 테마가 그대로면 색을 다시 읽지 않음 (읽을 때마다 스타일을 다시 계산해서 화면을 고칠 때 느려짐)
    const bg=getComputedStyle(document.getElementById('phone')||document.body).backgroundColor;
    if(!bg||bg===last||/rgba\(0, 0, 0, 0\)|transparent/.test(bg))return;last=bg;
    metas.forEach(m=>{m.removeAttribute('media');m.setAttribute('content',bg)});
  };
  apply();
  let q=0;const soon=()=>{if(!q)q=requestAnimationFrame(()=>{q=0;apply()})};      // 한 프레임에 한 번만
  const mo=new MutationObserver(soon);
  mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','class']});
  mo.observe(document.body,{childList:true});      // 폰 화면이 켜지고 꺼질 때
  if(dark)dark.addEventListener('change',soon);
}

/* ---------- 화면 코드 불러오기: 순서대로 ---------- */
function loadScripts(list){
  return new Promise((ok,fail)=>{
    if(!list.length)return ok();
    let left=list.length;
    for(const src of list){
      const s=el('script',{src});s.async=false;      // async=false: 붙인 순서대로 실행
      s.onload=()=>{if(--left===0)ok()};
      s.onerror=()=>fail(new Error('불러오지 못함: '+src));
      document.body.append(s);
    }
  });
}

// 인터넷이 없어도 열리게 (web/sw.js). 안 되는 브라우저 · 주소(file:)면 그냥 넘어감
if('serviceWorker' in navigator&&location.protocol!=='file:'){
  window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').then(reg=>{
    setInterval(()=>{if(document.visibilityState==='visible')reg.update().catch(()=>{})},30*60*1000);      // 오래 열어 둔 탭 · 홈 화면 앱도 새 버전을 알아챔
  }).catch(e=>log('서비스 워커',e)));
  // 새 버전이 올라옴 (전에 이미 서비스 워커가 있었을 때만 = 처음 설치가 아님): 아래에 '새로고침' 알림
  const had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!tabAsleep)newVersionBar()});
}
let reloadForUpdate=()=>location.reload();
function newVersionBar(){
  if(document.getElementById('wupd'))return;
  const go=el('button',{class:'won',onclick:async()=>{go.disabled=true;try{await reloadForUpdate()}finally{location.reload()}}},'새로고침');
  document.body.append(el('div',{id:'wupd',role:'status'},el('span',{},'새 버전이 나왔어요'),go,el('button',{class:'wx','aria-label':'닫기',onclick:e=>e.currentTarget.parentElement.remove()},'✕')));
}

/* ---------- 탭 여러 개: 마지막에 연 탭만 씀 ----------
   탭마다 작품을 열 때 읽어 둔 걸 들고 있어서, 두 탭에서 쓰면 나중에 저장한 탭이 다른 탭의 글을 덮어씀
   → 새 탭이 열리면 앞 탭은 쓰던 걸 저장하고 쉼 ('이 탭에서 쓰기'를 누르면 다시 읽어서 이어 씀) */
const TAB_ID=Math.random().toString(36).slice(2);
const tabs=typeof BroadcastChannel==='function'?new BroadcastChannel('storyline-tabs'):null;
let tabAsleep=false,onTabSleep=async()=>{};
function tabSleep(){
  tabAsleep=true;
  showGate(el('p',{class:'wmuted',role:'status'},'다른 탭(창)에서 열었어요. 같은 글을 두 곳에서 고치면 덮어써질 수 있어서 이 탭은 쉬어요.'),
    el('button',{class:'won',onclick:()=>location.reload()},'이 탭에서 쓰기'));
}
if(tabs)tabs.onmessage=async e=>{
  const m=e.data||{};
  if(m.t!=='hello'||m.id===TAB_ID||tabAsleep)return;
  tabs.postMessage({t:'wait',to:m.id});      // 저장할 때까지 기다려 달라고 (큰 작품 · 느린 기기)
  try{await onTabSleep()}catch(err){log('탭 넘기기',err)}      // 쓰던 걸 먼저 저장
  tabSleep();
  tabs.postMessage({t:'bye',to:m.id});
};
function tabHello(){      // 앞 탭들이 저장을 마칠 때까지 잠깐 기다림 (없으면 바로)
  if(!tabs)return Promise.resolve();
  return new Promise(ok=>{
    let t=setTimeout(ok,250);
    const prev=tabs.onmessage;
    let waiting=0;
    tabs.onmessage=e=>{const d=e.data||{};
      if(d.to!==TAB_ID){if(prev)prev(e);return}
      if(d.t==='wait'){waiting++;clearTimeout(t);t=setTimeout(ok,3000)}      // 앞 탭이 저장 중: 끝날 때까지 (아무리 늦어도 3초)
      else if(d.t==='bye'){clearTimeout(t);t=setTimeout(ok,--waiting>0?3000:150)}};      // 다 끝났으면 조금만 더 (다른 탭도 있을 수 있어서)
    setTimeout(()=>{tabs.onmessage=prev},4000);
    tabs.postMessage({t:'hello',id:TAB_ID});
  });
}

(async function main(){
  document.documentElement.classList.add('web');
  splash('불러오는 중…');
  await tabHello();
  let kv;
  try{kv=await openKV()}
  catch(e){log('브라우저 저장소',e);return fatal('브라우저 저장소를 열 수 없어요. 사생활 보호(시크릿) 창이면 일반 창에서 열어 주세요.',()=>location.reload())}
  const cloud=createCloud({fetch:(u,o)=>window.fetch(u,o),session,device:deviceName,sha:sha1,SyncError});
  if(!cloud.user())await loginScreen(cloud);
  let storeWarned=false;
  kv.onError=err=>{      // 이 브라우저에 저장하지 못함 (저장 공간 부족 등): '자동 저장됨'만 믿지 않게 한 번 알림
    if(storeWarned)return;storeWarned=true;
    const msg='이 브라우저에 저장하지 못했어요'+(err&&err.name==='QuotaExceededError'?' (저장 공간이 모자라요)':'')+'. 인터넷이 되면 서버에는 그대로 올라가요. 저장 공간을 비우거나 다른 브라우저로 열어 주세요.';
    log('저장 실패',msg);window.dispatchEvent(new CustomEvent('sl-store-error',{detail:msg}));      // 화면 코드(features/syncUI.js)가 알림 창으로
  };
  // 이 브라우저에 다른 계정의 작품이 남아 있으면 지움 (같이 쓰는 컴퓨터)
  const owner=kv.mem.get('owner'),me=cloud.user().id;
  if(owner&&owner!==me)await kv.clear();
  kv.put('owner',me);
  // 브라우저가 저장 공간을 비울 때 이 사이트 데이터는 지우지 말아 달라고 (아직 못 올린 글이 남아 있을 수 있어서)
  //   Firefox 는 묻는 창을 띄워서 건너뜀 (거기선 잘 지우지 않음)
  try{if(navigator.storage&&navigator.storage.persist&&!/Firefox\//.test(navigator.userAgent))navigator.storage.persisted().then(p=>p||navigator.storage.persist()).catch(()=>{})}catch(e){}

  reloadForUpdate=async()=>{call('flushForSync');await kv.flush()};      // 새로고침 전에 쓰던 걸 저장
  onTabSleep=async()=>{      // 다른 탭이 열림: 쓰던 걸 저장하고 이 탭은 더 저장하지 않음
    call('flushForSync');await kv.flush();
    kv.stop();
    clearTimeout(pushTimer);pushTimer=0;
  };
  let syncing=false,pushTimer=0,pushFirst=0;
  const ws=createWebStore(kv,{onChange:()=>{if(!syncing)pushSoon()}});
  const engine=createSyncEngine({store:ws.core,backend:cloud.backend,log,tooNewData,
    state:{read:()=>kv.mem.get('sync-state')||{},write:st=>kv.put('sync-state',JSON.parse(JSON.stringify(st)))},
    bases:{get:(rel,s)=>{const b=kv.mem.get('base/'+rel);return b&&b.sha===s?b.text:null},set:(rel,s,text)=>kv.put('base/'+rel,{sha:s,text})}});
  const guard=async fn=>{syncing=true;try{return await fn()}finally{syncing=false}};

  // 처음: 서버에서 받고 나서 화면을 띄움 (인터넷이 안 되면 이 브라우저에 남은 걸로)
  //   전에 받아 둔 게 있으면 오래 기다리지 않음: 1.5초 안에 끝나면 받은 걸로 열고, 아니면 이 브라우저에 있는 걸로 먼저 열고 뒤에서 마저 받음
  //   (느린 망 · 큰 작품에서 '작품을 받는 중…'에 오래 멈춰 있지 않게)
  splash('작품을 받는 중…');
  let lateFirst=null;
  for(;;){
    const job=guard(()=>engine.sync());
    let r;
    if(engine.lastSync()){
      r=await Promise.race([job,new Promise(ok=>setTimeout(()=>ok(null),1500))]);
      if(!r){lateFirst=job;break}
    }else r=await job;
    if(r.ok)break;
    if(r.status===401){await loginScreen(cloud,{again:true});if(cloud.user().id!==me){await kv.clear();kv.stop();location.reload();return}continue}
    if(engine.lastSync())break;      // 전에 받아 둔 게 있으면 그걸로 (다시 연결되면 맞춤)
    log('처음 받기',r.error);
    await new Promise(ok=>fatal('작품을 받지 못했어요: '+r.error,ok));splash('작품을 받는 중…');
  }

  /* ---------- 앱 화면 코드가 쓰는 창구 (preload.js 와 같은 모양) ---------- */
  async function runSync({notify=true,manual=false}={}){
    if(tabAsleep)return {ok:false,skipped:true,error:'다른 탭에서 쓰는 중'};
    clearTimeout(pushTimer);pushTimer=0;pushFirst=0;
    call('flushForSync');      // 쓰던 걸 먼저 저장
    const r=await guard(()=>engine.sync());
    if(r.status===401)relogin();
    if(notify)call('onSyncResult',{...r,manual});
    return r;
  }
  async function runPush(){
    if(tabAsleep)return {ok:false,skipped:true,error:'다른 탭에서 쓰는 중'};
    clearTimeout(pushTimer);pushTimer=0;pushFirst=0;
    call('flushForSync');
    const r=await guard(()=>engine.push());
    if(r.status===401)relogin();
    call('onSyncPush',r);
    if(r.ok&&r.blocked&&r.blocked.length)runCheck();      // 다른 기기가 먼저 고친 작품: 받아서 합침
    return r;
  }
  let lastCheck=Date.now();
  async function runCheck(){
    if(tabAsleep)return {ok:false,skipped:true,error:'다른 탭에서 쓰는 중'};
    lastCheck=Date.now();
    const r=await engine.check();
    if(r.status===401)return relogin();
    if(r.ok)takeClaude();
    const memos=()=>{if(r.ok)takeMemos()};      // 다른 기기 글을 먼저 받은 뒤에
    if(r.ok&&(r.pending&&r.pending.length||r.fonts&&r.fonts.length)&&call('syncIdle')!==false)return runSync().finally(memos);      // 쓰는 중이 아니면 바로 받음
    memos();
    call('onSyncCheck',r);
    return r;
  }
  // claude.ai 커넥터가 넣은 제안 (서버 제안함): 지금 연 작품 것만 받아 'Claude 제안'으로 넣고 서버에서 지움 (다른 작품 것은 그 작품을 열 때)
  let claudeTaking=false;
  async function takeClaude(){
    const work=call('claudeWorkId');if(claudeTaking||!work)return;claudeTaking=true;
    try{
      if(call('claudeReady',work)!==true)return;      // 지금 넣을 수 있을 때만 받음 (쓰는 중 · 잠김 · 읽기 전용이면 서버에 둠)
      const rows=await cloud.inbox.take(work);if(!rows.length)return;
      const r=call('claudeIngestRows',work,rows);
      if(!(r&&r.ok))await cloud.inbox.put(rows);      // 그사이 못 넣게 됐으면 돌려놓음
    }catch(e){log('Claude 제안 받기',e)}
    finally{claudeTaking=false}
  }
  // 터미널에서 쓴 메모 (서버 메모함): 지금 연 작품 것을 카드로 넣은 뒤에 서버에서 지움
  let memoTaking=false,memoRest=0;      // memoRest: 서버에 못 닿았으면 이때까지 쉼
  async function takeMemos(){
    const work=call('claudeWorkId');if(tabAsleep||memoTaking||!work||Date.now()<memoRest)return;memoTaking=true;
    try{
      if(call('claudeReady',work)!==true)return;
      const {ids,recs}=await cloud.memos.list(work);if(!ids.length)return;
      const r=call('terminalIngest',work,recs);
      if(r&&r.ok)await cloud.memos.drop(ids);
    }catch(e){memoRest=Date.now()+60*1000;log('터미널 메모 받기',e)}
    finally{memoTaking=false}
  }
  function pushSoon(){
    if(tabAsleep)return;      // 마지막으로 고친 뒤 5초쯤 지나면 올림 (쉬지 않고 써도 1분에 한 번은)
    clearTimeout(pushTimer);if(!pushFirst)pushFirst=Date.now();
    pushTimer=setTimeout(()=>{pushFirst=0;runPush()},Date.now()-pushFirst>60*1000?0:5*1000);
  }
  let relogging=null;
  function relogin(){      // 로그인이 풀림: 쓰던 건 그대로 두고 다시 로그인만
    if(relogging)return relogging;
    relogging=(async()=>{
      await loginScreen(cloud,{again:true});
      if(cloud.user().id!==me){await kv.clear();kv.stop();location.reload();return}
      hideGate();runSync();
    })().finally(()=>{relogging=null});
    return relogging;
  }
  async function signOut(){      // 로그아웃: 못 올린 걸 올리고, 이 브라우저에 남은 작품은 지움 (같이 쓰는 컴퓨터에 남지 않게)
    const r=await runPush();
    if(!r.ok&&!window.confirm(`아직 서버에 못 올린 내용이 있을 수 있어요 (${r.error}).\n그래도 로그아웃할까요? 이 브라우저에 남은 작품은 지워져요.`))return {ok:false};
    await cloud.signOut();await kv.clear();await kv.flush();kv.stop();location.reload();return {ok:true};
  }
  window.nativeStore=ws.nativeStore;
  window.appShell={
    web:true,
    sync:{
      now:()=>runSync({notify:false}),
      check:()=>runCheck(),
      dismiss:sig=>engine.dismiss(sig),
      cloud:{
        info:()=>({user:cloud.user(),last:engine.lastSync(),device:ls.get(DEVICE_KEY)||'',host:guessDevice(),secure:true,web:true}),
        signIn:async()=>({ok:false,error:'이미 로그인돼 있어요'}),
        signOut,
        setDevice:d=>{ls.set(DEVICE_KEY,String(d||'').trim()||null);return true},
        backups:Object.fromEntries(['list','read','keep'].map(k=>[k,async x=>{try{return {ok:true,value:await cloud.backups[k](x)}}catch(e){return {ok:false,error:e.message||String(e)}}}])),
      },
    },
    log:(where,msg)=>log(where,msg),
  };

  try{await loadScripts(APP_SCRIPTS)}
  catch(e){log('화면 코드',e);return fatal('앱을 불러오지 못했어요. 새로고침해 주세요.',()=>location.reload())}
  hideGate();
  followThemeColor();
  if(lateFirst)lateFirst.then(r=>{if(r.status===401)relogin();call('onSyncResult',r);pushSoon()});      // 뒤에서 마저 받은 것: 이 작품이 바뀌었으면 화면을 다시 그림

  setInterval(()=>{if(document.visibilityState==='visible')runCheck()},60*1000);
  setInterval(()=>{if(document.visibilityState==='visible')takeMemos()},10*1000);      // 터미널 메모함만 자주 봄 (작품 전체 확인보다 가벼움)
  window.addEventListener('focus',()=>{if(Date.now()-lastCheck>10*1000)runCheck()});      // 터미널 창 옆에 띄워 둔 탭은 visibilitychange 가 오지 않아서
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='hidden')runPush();      // 다른 앱 · 탭으로 넘어갈 때 (폰에서는 이게 마지막 기회일 수 있음)
    else if(Date.now()-lastCheck>10*1000)runCheck();      // 다시 볼 때: 그사이 다른 기기에서 고친 게 있으면 받음
  });
  window.addEventListener('pagehide',()=>{if(pushTimer)runPush()});
  window.addEventListener('online',()=>runSync());
})();
