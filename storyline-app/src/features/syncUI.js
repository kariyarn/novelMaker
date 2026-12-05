/* ---------- 동기화: 설정 화면 · 동기화 전후 처리 ----------
   실제 주고받기는 앱: main.js → storage/syncCore.js (+ GitHub: storage/sync.js · 클라우드: storage/cloud.js) · 웹: web/boot.js
   클라우드에 로그인하면 GitHub 대신 클라우드: 받기까지 자동 (글을 쓰는 중이면 잠시 뒤) */
const Shell=window.appShell||null;      // 앱(Electron)에만 있음: 동기화 · 포스트잇 창
const agoText=t=>{if(!t)return '아직 안 함';const m=Math.round((Date.now()-t)/60000);return m<1?'방금':m<60?`${m}분 전`:m<1440?`${Math.round(m/60)}시간 전`:fmtFull(t)};

/* 글을 쓰는 중인지: 다른 기기 내용을 자동으로 받기 전에 물어봄 (쓰는 중에 화면을 다시 그리면 커서가 사라짐) */
let lastInputAt=0;
['keydown','input','compositionupdate','pointerdown'].forEach(t=>document.addEventListener(t,()=>{lastInputAt=Date.now()},true));
function syncIdle(){
  if(document.querySelector('.dlg,#modal.on,.pop'))return false;      // 대화상자 · 팝오버가 열려 있으면 기다림: 그사이 작품을 다시 읽으면 대화상자가 고칠 대상(인물 · 카드)이 바뀌어 고친 게 사라짐
  const a=document.activeElement,editing=a&&(a.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
  return Date.now()-lastInputAt>(editing?60:15)*1000;
}
/* main.js 가 동기화 직전에 부름: 쓰고 있던 걸 바로 파일에 씀 */
function flushForSync(){flushWork();return true}
/* 클라우드 로그인이 풀림 (앱): 동기화가 조용히 멈추지 않게 한 번 알림 · 웹은 web/boot.js 가 로그인 화면을 띄움 */
function warnSignedOut(r){
  if(!r||r.status!==401||Shell&&Shell.web||UI.signedOutWarned)return;
  UI.signedOutWarned=true;if(Shell&&Shell.sync&&Shell.sync.cloud)UI.cloudInfo=Shell.sync.cloud.info();
  notice('클라우드 동기화 로그인이 풀려서 동기화를 멈췄어요. 이 컴퓨터의 작품은 그대로 있어요.\n\n설정 → 데이터 → 클라우드 동기화에서 다시 로그인해 주세요.');
}
/* 웹: 이 브라우저에 저장하지 못함 (web/boot.js 가 알려 줌) */
addEventListener('sl-store-error',e=>{notice(String(e.detail||'이 브라우저에 저장하지 못했어요'))});
/* main.js 가 동기화 뒤에 부름 */
function onSyncResult(r){
  warnSignedOut(r);
  UI.syncLast=r;
  if(!r||!r.ok){if(r&&!r.skipped&&r.manual)notice('동기화하지 못했어요: '+r.error);refreshSyncRow();return}
  const cur=LIB&&LIB.current,mine=p=>cur&&p.startsWith(`works/${cur}/`);
  const touched=r.pulled.some(mine)||r.pulled.includes('prefs.json')||(r.merged||[]).some(mine);
  if(touched){      // 이 작품을 다른 기기에서 고쳤거나 합쳤음: 다시 읽음 (그사이 여기서 쓴 게 있으면 먼저 저장 → 저장소 쪽에서 받은 글과 합쳐짐)
    if(saveT)flushWork();else if(uipT)saveUIPNow(true);      // 막 바꾼 보기 설정(0.3초 모아 저장)도 먼저 — 아니면 다시 읽을 때 옛 설정으로 돌아감
    const sel=UI.sel,mode=UI.mode;initWork();if(graveTick())save();resetHistory();UI.mode=mode;UI.sel=sel;fixSel();applySettings();
  }
  if(r.pulled.some(p=>p.startsWith('fonts/'))&&typeof syncFonts==='function')syncFonts().then(n=>{if(n){applySettings();requestAnimationFrame(()=>{fitAll();hlLayoutAll()})}}).catch(e=>logErr('받은 글꼴 불러오기',e));      // 다른 기기에서 올린 글꼴
  if(touched||r.pulled.some(p=>!p.startsWith('fonts/'))||(r.merged||[]).length){afterWorkChange();renderAll();if(document.documentElement.classList.contains('phone'))phoneReload()}      // 받은 게 없으면 화면을 다시 그리지 않음 (쓰던 글 · 열린 칸이 닫히지 않게)
  syncBar(null);      // 받았으니 알림 띠는 닫음
  if((r.needUpdate||[]).length){      // 다른 기기의 더 새 앱이 고친 작품: 받지 않았음
    const names=r.needUpdate.map(p=>{const id=p.split('/')[1],n=LIB&&LIB.novels&&LIB.novels.find(x=>x.id===id);return n?`‘${n.name}’`:'작품'});
    notice(`${[...new Set(names)].join(' · ')}은(는) 다른 기기의 더 새 버전 앱에서 고쳐서 받지 않았어요. ${appUpdateHint()} 그 뒤에 다시 받아요.`);
  }
  const others=r.conflicts.filter(c=>!mine(c.rel));
  if((r.merged||[]).some(mine)&&pendingConflicts().length)showSyncConflicts();
  else if(others.length)notice(`양쪽 기기에서 고친 내용을 합쳤어요. 같은 글을 양쪽에서 다르게 고친 곳은 그 작품을 열면 고를 수 있어요.\n\n${others.map(c=>`${c.name} (${c.asks}곳)`).join('\n')}`);
  else if((r.merged||[]).length)toast('양쪽 기기에서 고친 내용을 합쳤어요');
  else if(r.manual)toast(r.pulled.length?'다른 기기에서 고친 내용을 받았어요':'동기화했어요');
  else if(touched)toast('다른 기기에서 고친 내용을 받았어요');
  refreshSyncRow();
}
/* main.js 가 자동으로 올린 뒤 부름: 조용히 상태만 */
function onSyncPush(r){warnSignedOut(r);if(r&&!r.skipped){UI.syncLast=r;if(r.ok&&UI.syncCfg)UI.syncCfg.last=Date.now();if(r.ok&&UI.cloudInfo)UI.cloudInfo.last=Date.now()}refreshSyncRow()}
/* main.js 가 확인한 뒤 부름: 다른 기기에서 고친 작품이 있으면 위에 알림 띠 (받기는 누를 때만) */
function onSyncCheck(r){
  warnSignedOut(r);
  if(!r||!r.ok)return;
  if(!r.pending||!r.pending.length||r.dismissed)return syncBar(null);
  syncBar(r);
}
const whenText=t=>{if(!t)return '';const d=new Date(t),n=new Date(),hm=`${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`,day=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime(),diff=Math.round((day(n)-day(d))/864e5);
  return diff===0?`오늘 ${hm}`:diff===1?`어제 ${hm}`:`${d.getMonth()+1}월 ${d.getDate()}일 ${hm}`};
function syncBar(r){
  document.querySelector('#syncbar')?.remove();if(!r)return;
  const ids=[...new Set(r.ids||[])],nm=id=>{const n=LIB&&LIB.novels.find(x=>x.id===id);return n?`‘${n.name}’`:'새 작품'};
  const what=ids.length===1?nm(ids[0]):`작품 ${ids.length}개`,when=whenText(r.at);
  const bar=h('div',{id:'syncbar',role:'status'},
    h('span',{},h('b',{},r.from||'다른 기기'),`에서 ${when?when+'에 ':''}고친 내용이 있어요 · ${what}`),
    h('button',{class:'on',onclick:()=>{bar.remove();syncNow()}},'받기'),
    h('button',{class:'quiet',title:'이 내용으로는 다시 묻지 않아요 · 설정 → 데이터 → 받기로 언제든 받을 수 있어요',onclick:()=>{bar.remove();if(Shell)Shell.sync.dismiss(r.sig)}},'나중에'));
  document.body.append(bar);
}
function refreshSyncRow(){
  const e=document.querySelector('.syncst');if(e)e.textContent=cloudStatusText();
  const g=document.querySelector('.syncgh');if(g)g.textContent=syncStatusText();
  if(typeof phSyncMark==='function')phSyncMark();      // 폰 화면 위 줄의 '안 올라감' 표시
}
const cloudUser=()=>UI.cloudInfo&&UI.cloudInfo.user;
function cloudStatusText(){
  const i=UI.cloudInfo;if(!i||!i.user)return '로그인 안 함';
  const r=UI.syncLast;if(r&&!r.ok&&!r.skipped)return '실패: '+r.error;
  return `${i.user.email} · 마지막 동기화 ${agoText(i.last)}`;
}
function syncStatusText(){
  const c=UI.syncCfg;if(!c||!c.repo)return '꺼짐';
  if(cloudUser())return `${c.repo} · 클라우드에 로그인해서 쉬는 중`;
  const r=UI.syncLast;if(r&&!r.ok&&!r.skipped)return '실패: '+r.error;
  return `${c.repo} · 마지막 동기화 ${agoText(c.last)}`+(c.plain?' · ⚠ 토큰이 암호화되지 않았어요':'');
}
async function syncNow(){
  if(!Shell)return;
  for(const e of document.querySelectorAll('.syncst,.syncgh'))e.textContent='받는 중…';
  const r=await Shell.sync.now();UI.syncCfg=Shell.sync.getConfig();if(Shell.sync.cloud)UI.cloudInfo=Shell.sync.cloud.info();onSyncResult({...r,manual:true});
}
/* 설정 → 데이터 탭에 들어가는 줄 */
function syncRows(row){
  if(!Shell||!Shell.sync)return [];
  const C=Shell.sync.cloud,out=[];
  UI.syncCfg=Shell.sync.getConfig();
  if(C){
    UI.cloudInfo=C.info();const u=UI.cloudInfo.user;
    out.push(row('클라우드 동기화',u?'회사 · 집 · 폰이 저절로 맞춰져요 (고치면 몇 초 뒤 올리고, 다른 기기 내용은 1분마다 · 앱을 안 보고 있을 땐 5분마다 받아요)':'로그인하면 회사 · 집 · 폰에서 같은 작품을 이어서 써요',
      h('span',{class:'muted syncst'},cloudStatusText()),
      u?h('button',{title:'지금 바로 받고 올려요',onclick:syncNow},'지금 맞추기'):null,
      u?h('button',{onclick:cloudSignOut},'로그아웃'):h('button',{class:'on',onclick:showCloudLogin},'로그인')));
  }
  const on=!!(UI.syncCfg&&UI.syncCfg.repo&&UI.syncCfg.hasToken);
  if(!Shell.web&&(on||!C))out.push(row('GitHub 동기화',C?'예전 방식 · 클라우드로 옮긴 뒤에는 연결을 끊어도 돼요':'고친 내용은 자동으로 올리고 · 다른 기기 내용은 알림이 오면 받아요',
    h('span',{class:'muted syncgh'},syncStatusText()),
    on&&!cloudUser()?h('button',{title:'다른 기기에서 고친 내용을 받아서 합쳐요',onclick:syncNow},'받기'):null,
    h('button',{onclick:showSyncSetup},on?'설정 바꾸기':'연결하기')));
  return out;
}
/* 클라우드 로그인 (앱): 웹은 처음 화면에서 로그인 (web/boot.js) */
function showCloudLogin(){
  const C=Shell.sync.cloud,i=C.info();
  const inp=(ph,v,type,ac)=>h('input',{type:type||'text',placeholder:ph,value:v||'',spellcheck:'false',autocomplete:ac||'off',style:'width:100%'});
  const email=inp('이메일','','email','username'),pw=inp('비밀번호','','password','current-password'),dev=inp(i.host||'예: 회사 PC',i.device);
  const msg=h('p',{class:'muted'});
  const field=(label,el)=>h('label',{style:'display:block;margin:10px 0'},h('div',{style:'font-weight:600;margin-bottom:4px'},label),el);
  const go=h('button',{class:'on',onclick:async()=>{
    if(!email.value.trim()||!pw.value){msg.textContent='이메일과 비밀번호를 넣어 주세요';return}
    go.disabled=true;msg.textContent='로그인하고 작품을 맞추는 중…';
    flushWork();
    const r=await C.signIn(email.value,pw.value,dev.value);
    go.disabled=false;
    if(!r.signedIn){msg.textContent=r.error||'로그인하지 못했어요';return}
    closeModal();UI.cloudInfo=C.info();UI.syncCfg=Shell.sync.getConfig();UI.signedOutWarned=false;
    if(!r.ok)notice('로그인은 했지만 작품을 맞추지 못했어요: '+r.error+'\n\n잠시 뒤 저절로 다시 해요.');
    onSyncResult({...r,manual:true});showSettings();
  }},'로그인');
  pw.addEventListener('keydown',e=>{if(e.key==='Enter')go.click()});
  openModal(mtitle('클라우드 동기화 로그인'),
    h('p',{class:'muted'},'회사 PC · 집 맥 · 폰(웹)이 같은 계정으로 작품을 주고받아요. 고친 내용은 몇 초 뒤 올리고, 다른 기기에서 고친 내용은 1분마다(앱을 안 보고 있을 땐 5분마다) · 창으로 돌아올 때 저절로 받아요.'),
    h('p',{class:'muted'},'처음 로그인하면 이 컴퓨터의 작품을 서버에 올려요. 서버에 이미 작품이 있으면 받아서 카드 단위로 합쳐요.'),
    i.github?h('p',{style:'color:var(--warn)'},'GitHub 동기화를 쓰고 있었다면: 먼저 GitHub 동기화의 ‘받기’로 다른 기기 내용을 받은 뒤 로그인하세요. 그래야 합칠 일이 줄어요.'):null,
    i.secure===false?h('p',{style:'color:var(--warn)'},'⚠ 이 컴퓨터에서는 OS 열쇠고리를 쓸 수 없어서 로그인 정보를 암호화하지 않고 앱 폴더에 저장해요.'):null,
    field('이메일',email),field('비밀번호',pw),field('이 기기 이름 (다른 기기 알림에 “○○에서 고친 내용”으로 나와요)',dev),msg,
    h('div',{class:'row',style:'margin-top:14px'},h('span',{class:'sp'}),h('button',{onclick:closeModal},'취소'),go));
  setTimeout(()=>email.focus(),30);
}
async function cloudSignOut(){
  const C=Shell.sync.cloud;
  if(!await askConfirm(Shell.web?'로그아웃할까요? 이 브라우저에 남은 작품은 지워져요. (서버와 다른 기기에는 그대로 있어요)':'로그아웃할까요? 이 컴퓨터의 작품은 그대로 있어요. (다시 로그인하면 이어서 맞춰요)'))return;
  flushWork();
  await C.signOut();UI.cloudInfo=C.info();UI.syncLast=null;showSettings();
}
function showSyncSetup(){
  const c=Shell.sync.getConfig()||{};
  const inp=(ph,v,type)=>h('input',{type:type||'text',placeholder:ph,value:v||'',spellcheck:'false',autocomplete:'off',style:'width:100%'});
  const repo=inp('내아이디/저장소이름',c.repo),branch=inp('main',c.branch||'main'),dev=inp(c.host||'예: 집 맥',c.device),token=inp(c.hasToken?'(저장돼 있음 · 바꿀 때만 입력)':'github_pat_…','', 'password');
  const msg=h('p',{class:'muted'});
  const field=(label,el)=>h('label',{style:'display:block;margin:10px 0'},h('div',{style:'font-weight:600;margin-bottom:4px'},label),el);
  openModal(mtitle('GitHub 동기화'),
    h('p',{class:'muted'},'집 맥과 회사 PC가 같은 비공개 저장소로 작품을 주고받아요. 고친 내용은 몇 초 뒤 · 끌 때 자동으로 올려요. 다른 기기에서 고친 내용은 켤 때 · 5분마다 확인해서 위에 알려 주고, 받기를 눌러야 받아요.'),
    h('ol',{class:'muted',style:'padding-left:18px;line-height:1.7'},
      h('li',{},'GitHub에서 ',h('b',{},'비공개(Private)'),' 저장소를 하나 만들어요 (README 포함).'),
      h('li',{},'Settings → Developer settings → ',h('b',{},'Fine-grained tokens'),' 에서 토큰을 만들어요.'),
      h('li',{},'Repository access 는 ',h('b',{},'그 저장소만'),', Permissions 는 ',h('b',{},'Contents: Read and write'),' 하나만 주면 돼요.'),
      h('li',{},'토큰은 이 컴퓨터 안에 암호화해서 보관해요. 두 컴퓨터 모두 같은 저장소 · 토큰을 넣어 주세요.')),
    c.plain||c.secure===false?h('p',{style:'color:var(--warn)'},'⚠ 이 컴퓨터에서는 OS 열쇠고리를 쓸 수 없어서 토큰을 암호화하지 않고 앱 폴더에 저장해요. 그 저장소만 · Contents 권한만 준 토큰을 쓰고, 컴퓨터를 같이 쓴다면 연결하지 않는 걸 권해요.'):null,
    field('저장소',repo),field('브랜치',branch),field('토큰',token),field('이 기기 이름 (다른 기기 알림에 “○○에서 고친 내용”으로 나와요)',dev),msg,
    h('div',{class:'row',style:'margin-top:14px'},
      c.repo?h('button',{class:'quiet',style:'color:var(--warn)',onclick:async()=>{if(!await askConfirm('동기화를 끌까요? (이 컴퓨터의 작품은 그대로 있어요)'))return;Shell.sync.setConfig(null);closeModal();showSettings()}},'연결 끊기'):null,
      h('span',{class:'sp'}),h('button',{onclick:closeModal},'취소'),
      h('button',{class:'on',onclick:async()=>{
        const r=repo.value.trim().replace(/^https?:\/\/github\.com\//,'').replace(/\.git$/,'').replace(/\/$/,'');
        if(!/^[\w.-]+\/[\w.-]+$/.test(r)){msg.textContent='저장소는 “아이디/이름” 모양으로 적어 주세요';return}
        if(!token.value.trim()&&!c.hasToken){msg.textContent='토큰을 넣어 주세요';return}
        const ok=Shell.sync.setConfig({repo:r,branch:branch.value.trim()||'main',token:token.value.trim()||null,device:dev.value.trim()});
        if(!ok||!ok.ok){msg.textContent=(ok&&ok.error)||'저장하지 못했어요';return}
        msg.textContent='연결 확인 중…';
        const res=await Shell.sync.now();
        if(!res.ok){msg.textContent='연결하지 못했어요: '+res.error;return}
        closeModal();UI.syncCfg=Shell.sync.getConfig();onSyncResult({...res,manual:true});showSettings();
      }},'저장하고 연결')));
  setTimeout(()=>repo.focus(),30);
}

/* ---------- 같은 글을 양쪽 기기에서 다르게 고친 곳 고르기 (storage/merge.js 가 S.syncConflicts 에 남겨 둠) ---------- */
const pendingConflicts=()=>Array.isArray(S.syncConflicts)?S.syncConflicts:[];
function conflictTarget(path){      // ['cards','<id>','text'] → {obj, key}: 목록은 id(또는 label)로 찾음
  let o=S;
  for(let i=0;i<path.length-1;i++){
    const k=path[i];
    o=Array.isArray(o)?o.find(x=>x&&(String(x.id)===k||'label:'+x.label===k)):o&&o[k];
    if(!o||typeof o!=='object')return null;
  }
  return {obj:o,key:path[path.length-1]};
}
function keepBothCard(id,text){      // 다른 기기 글을 새 카드로: 원래 카드 옆에 같은 자리 · 같은 화로
  const c=S.cards.find(x=>x.id===id);if(!c)return false;
  const n=JSON.parse(JSON.stringify(c));n.id=uid();n.text=text;n.created=Date.now();S.cards.push(n);
  const near=b=>{if(b&&b[id]){S.z=(S.z||1)+1;b[n.id]={...b[id],x:b[id].x+28,y:b[id].y+28,z:S.z}}};
  S.characters.forEach(ch=>near(ch.board));near(S.allBoard);near(S.noneBoard);
  [...S.episodes,...(S.shelves||[])].forEach(e=>{const i=(e.cardIds||[]).indexOf(id);if(i>=0)e.cardIds.splice(i+1,0,n.id)});
  return true;
}
function resolveConflict(c,how){
  const t=conflictTarget(c.path);
  act(()=>{
    if(t&&how==='theirs')t.obj[t.key]=c.theirs;
    else if(t&&how==='both'){
      const mine=typeof t.obj[t.key]==='string'?t.obj[t.key]:c.mine;      // 지금 글 (창에 '이 기기'로 보인 것): 충돌 뒤에 더 고쳤으면 그것까지
      if(c.path[0]==='wiki'&&c.path[c.path.length-1]==='body')t.obj[t.key]=wkClean(`${mine}${c.theirs}`);      // 위키 본문(HTML)은 문단째 이어 붙임
      else if(!(c.path[0]==='cards'&&c.path[2]==='text'&&keepBothCard(c.path[1],c.theirs)))t.obj[t.key]=`${mine}\n\n${c.theirs}`;
    }
    S.syncConflicts=pendingConflicts().filter(x=>x.id!==c.id);
    if(!S.syncConflicts.length)delete S.syncConflicts;
  });
}
function showSyncConflicts(){
  const list=pendingConflicts();if(!list.length)return closeModal();
  const c=list[0],t=conflictTarget(c.path),now=t?t.obj[t.key]:c.mine,isCard=c.path[0]==='cards';
  const isHtml=c.path[0]==='wiki'&&c.path[c.path.length-1]==='body';      // 위키 본문: 태그 대신 보이는 모양 그대로
  const box=(title,text)=>{const v=h('div',{class:isHtml?'wkpv on':'',style:'white-space:'+(isHtml?'normal':'pre-wrap')+';max-height:40vh;overflow:auto;padding:10px;border-radius:8px;background:var(--acc-soft);font-size:.95em'},isHtml?null:(text||'(비어 있음)'));
    if(isHtml){v.innerHTML=wkClean(text)||'<p>(비어 있음)</p>';wkLinksFix(v)}
    return h('div',{style:'flex:1;min-width:0'},h('div',{style:'font-weight:600;margin-bottom:4px'},title),v)};
  const pick=how=>{resolveConflict(c,how);showSyncConflicts()};
  openModal(mtitle('양쪽 기기에서 다르게 고친 글'),
    h('p',{class:'muted',style:'white-space:pre-line'},`${c.label}${list.length>1?` · 남은 것 ${list.length}곳`:''}\n어느 쪽을 쓸지 골라 주세요. 고르기 전까지는 이 기기 글이 들어가 있어요.`),
    h('div',{style:'display:flex;gap:12px;flex-wrap:wrap'},box('이 기기',now),box('다른 기기',c.theirs)),
    h('div',{class:'row',style:'margin-top:14px'},
      h('button',{class:'quiet',onclick:closeModal},'나중에'),h('span',{class:'sp'}),
      h('button',{onclick:()=>pick('mine')},'이 기기 것'),
      h('button',{onclick:()=>pick('theirs')},'다른 기기 것'),
      h('button',{class:'on',onclick:()=>pick('both')},isCard?'둘 다 (카드 하나 더)':'둘 다 (이어 붙이기)')));
}
