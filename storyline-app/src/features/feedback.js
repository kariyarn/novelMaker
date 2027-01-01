/* ---------- 앱 개선용 기록: 사용 기록(기능마다 몇 번) · 리포트(버그 · 고칠 점 + 화면 이미지) ----------
   저장 모양과 동기화는 storage/feedback.js · 나중에 Claude 가 읽는 도구는 mcp/feedback.js
   사용 기록에는 여기 적힌 기능 이름과 횟수만 남김 — 인물 이름 · 카드 글 같은 작품 내용은 담지 않음 */
const FB=()=>Repo.feedback;
const fbLs={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){}}};
const fbGet=id=>{try{const o=JSON.parse(FB().read(id));return o&&typeof o==='object'?o:null}catch(e){return null}};
const fbPut=(id,o)=>{try{return !!FB().write(id,JSON.stringify(o))}catch(e){logErr('리포트 저장',e);return false}};

/* ===== 사용 기록 ===== */
// 세는 기능: 화면 코드의 함수 이름 → 기록에 남는 이름. 사용자가 누르거나 키를 친 바로 그때 불린 것만 셈 (앱이 저절로 부른 건 빼고)
const FB_FEATS={newNoteShortcut:'새 카드 (단축키)',addBoardCard:'새 카드 (보드)',tidyBoard:'보드 정리',scatterBoard:'보드 랜덤 · 스프레드',fitView:'보드 맞춤',goOrigin:'보드 원점으로',addLabelHere:'이름표',
  setKindFilter:'분류로 거르기',setPin:'카드 핀',setNear:'가까운 카드',setFull:'전체 화면',setSel:'인물 · 보드 바꾸기',addEntity:'새 인물 · 설정',addFolder:'새 폴더',openFolderTable:'설정 표',showBulkAdd:'여러 개 한꺼번에 추가',
  addEpisode:'새 화',mergeEpisode:'화 합치기',delEpisode:'화 지우기',msMove:'여러 장 → 화로',msShelve:'여러 장 → 보관',msBulkMenu:'여러 장 한꺼번에',brMake:'갈래 만들기',brMerge:'갈래 합치기',
  zenOpen:'집중 모드',zenRandom:'랜덤 카드',zenTimerMenu:'집중 타이머',zenMemo:'집중 · 옆 메모',zenPeek:'집중 · 인물 슬쩍 보기',zenBoardMenu:'집중 · 보드 바꾸기',zenJump:'집중 · 카드 찾기',
  wkNewRow:'위키 새 행',wkFile:'메모 → 위키',wkMove:'위키 행 옮기기',wkReadView:'위키 몰아 보기',wkMapView:'위키 가지 그림',wkTableNew:'위키 표 넣기',wkPicFiles:'위키 사진 넣기',showWkHist:'위키 지난 글',dialOpen:'바로가기판',showTodos:'퇴고할 일',showWriteLog:'집필 기록',showKeys:'단축키 바꾸기',navGo:'뒤로 · 앞으로',showWkPlan:'위키 정리안',
  openSearch:'전체 검색',showSettings:'설정',showTrash:'휴지통',showShortcuts:'도움말',showClaudeAsk:'Claude 에게 물어보기',showShelf:'서재',openWorkSwitch:'작품 빠른 전환',newNovel:'새 작품',
  undo:'되돌리기',redo:'다시 하기',keepNow:'지금 시점 백업',showRestore:'자동 백업 복구',showCloudRestore:'서버 백업 복구',exportJson:'백업 파일 만들기',
  showManuscriptExport:'원고 내보내기',exportTimelineMd:'타임라인 내보내기',exportSheetsMd:'시트 내보내기',exportBoardPng:'보드 이미지 내보내기',exportWikiMd:'위키 내보내기',
  phoneStart:'폰 화면으로',phNewCard:'폰 · 새 카드',phFindAll:'폰 · 모든 카드에서 찾기',phTimerStart:'폰 · 타이머',phViewSheet:'폰 · 글자 보기',phShowList:'폰 · 목록',showReports:'리포트 열기'};
let FBN={},FBG=null,FB_IN=0,FB_LAST=0;      // FBN: 아직 저장하지 않은 횟수 · FBG: 지금 누른 한 번에 이미 센 것
const fbDay=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`};
const fbUseOn=()=>!!FB()&&fbLs.get('fb-use-off')!=='1';
const fbDev=()=>{let d=fbLs.get('fb-dev');if(!d){d=uid()+uid();fbLs.set('fb-dev',d)}return d};
const fbDevName=()=>{try{const i=Shell&&Shell.sync&&Shell.sync.cloud.info();return i&&(i.device||i.host)||'이 기기'}catch(e){return '이 기기'}};
const fbScreen=()=>ZEN?(ZEN.phone?'폰':'집중 · '+zvName(zvView())):PHONE?'폰':UI.mode==='write'?'도트 모드':(MODES.find(m=>m[0]===UI.mode)||['','?'])[1];
function fbCount(k,n=1){if(!fbUseOn())return;const d=FBN[fbDay()]=FBN[fbDay()]||{};d[k]=(d[k]||0)+n}
function fbGesture(e){if(e.repeat)return;FB_LAST=Date.now();const g=FBG=new Set();setTimeout(()=>{if(FBG===g)FBG=null},0)}
function fbTouch(k){if(FBG&&!FBG.has(k)){FBG.add(k);fbCount(k)}}
function fbWrap(){
  const wrap=(name,label)=>{const f=window[name];if(typeof f!=='function')return;
    window[name]=function(...a){      // 기능 안에서 부르는 다른 기능은 세지 않음
      if(!FB_IN)fbTouch(typeof label==='function'?label(a):label);
      FB_IN++;try{return f.apply(this,a)}finally{FB_IN--}}};
  for(const k of Object.keys(FB_FEATS))wrap(k,FB_FEATS[k]);
  wrap('goMode',a=>'화면 열기: '+((MODES.find(m=>m[0]===a[0])||[])[1]||'?'));
  wrap('setSetting',a=>'설정 바꿈: '+String(a[0]).slice(0,30));      // 설정 이름만 (고른 값은 남기지 않음)
}
function fbFlush(){      // 모은 횟수를 이 기기의 기록 파일에 더함
  if(!FB()||!Object.keys(FBN).length)return;
  const id='u-'+fbDev(),o=fbGet(id)||{},days=o.days||{},add=FBN;FBN={};
  for(const d of Object.keys(add)){const t=days[d]=days[d]||{};for(const [k,n] of Object.entries(add[d]))t[k]=(t[k]||0)+n}
  for(const d of Object.keys(days).sort().slice(0,-180))delete days[d];      // 쓴 날 180일치만
  fbPut(id,{...o,dev:fbDev(),name:fbDevName(),days});
}
function fbUsage(days=30){      // 모든 기기를 더한 것 → {기능:횟수}
  fbFlush();const from=Date.now()-days*864e5,out={};
  for(const id of FB().ids())if(id[0]==='u'){const o=fbGet(id);for(const [d,m] of Object.entries(o&&o.days||{}))if(new Date(d).getTime()>=from)for(const [k,n] of Object.entries(m))out[k]=(out[k]||0)+n}
  return out;
}

/* ===== 리포트 ===== */
const FB_PICS=5,FB_PIC_MAX=600000;      // 한 건에 붙이는 이미지 수 · 이미지 하나의 크기(글자 수, 약 450KB)
let FBD={text:'',pics:[]},FB_TAB='write',FB_SHOW='open',FB_BUSY=false;      // FBD: 적던 리포트 (창을 닫아도 남음)
const fbOpen=()=>$('modal').classList.contains('on')&&!!document.querySelector('#mbox .fbw');
const fbReports=()=>FB().ids().filter(id=>id[0]==='r').map(fbGet).filter(r=>r&&r.id&&!r.gone).sort((a,b)=>(b.at||0)-(a.at||0));
async function fbShrink(src){      // 이미지 → 크기를 줄인 JPEG (글자가 읽히는 크기는 지킴)
  const im=new Image();im.src=src;await im.decode();
  let k=Math.min(1,2000/Math.max(im.naturalWidth,im.naturalHeight)),out='';
  for(let i=0;i<7;i++){
    const c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));
    const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
    out=c.toDataURL('image/jpeg',i%2?.72:.88);if(out.length<=FB_PIC_MAX)break;if(i%2)k*=.75;
  }
  if(out.length>FB_PIC_MAX)throw new Error('이미지가 너무 커요');
  return out;
}
async function fbAddPic(src){
  if(FBD.pics.length>=FB_PICS){toast(`이미지는 ${FB_PICS}장까지 붙일 수 있어요`);return false}
  try{const d=await fbShrink(src);if(FBD.pics.length>=FB_PICS)return false;FBD.pics.push(d);fbDrawPics();return true}
  catch(e){logErr('리포트 이미지',e);notice('이 이미지는 읽지 못했어요. png 나 jpg 로 넣어 주세요');return false}
}
async function fbAddFiles(files){for(const f of [...files].filter(f=>/^image\//.test(f.type))){const u=URL.createObjectURL(f);try{await fbAddPic(u)}finally{URL.revokeObjectURL(u)}}}
const fbCanShot=()=>!!(FB().capture||(!PHONE&&navigator.mediaDevices&&navigator.mediaDevices.getDisplayMedia&&!matchMedia('(pointer:coarse)').matches));
async function fbShot(){      // 지금 화면 찍기 → 그림 주소 (못 찍으면 null). 앱: 이 창을 바로 · 웹: 브라우저가 어느 화면인지 물어봄
  const m=$('modal'),hide=m.classList.contains('on');
  const frames=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,60))));
  let st=null;
  try{
    if(!FB().capture)st=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false,preferCurrentTab:true});
    if(hide)m.style.visibility='hidden';
    await frames();
    if(FB().capture)return await FB().capture();
    const v=document.createElement('video');v.muted=true;v.srcObject=st;await v.play();await new Promise(r=>setTimeout(r,350));
    const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);return c.toDataURL('image/png');
  }catch(e){if(e&&e.name!=='NotAllowedError')logErr('화면 찍기',e);return null}
  finally{m.style.visibility='';if(st)st.getTracks().forEach(t=>t.stop())}
}
const fbCtx=()=>({screen:FBD.screen||fbScreen(),size:`${innerWidth}×${innerHeight}`,device:fbDevName(),version:typeof AppUpd!=='undefined'&&AppUpd?String((AppUpd.info()||{}).running||''):'웹',theme:String(S.settings.theme||'auto'),browser:navigator.userAgent.slice(0,200)});
function fbSave(){
  const t=FBD.text.trim();if(!t&&!FBD.pics.length){toast('글을 쓰거나 이미지를 넣어 주세요');return}
  const images=[];
  for(const p of FBD.pics){const id=uid()+uid();if(!fbPut('i-'+id,{id,data:p}))return notice('이미지를 저장하지 못했어요. 적은 글은 그대로 있어요');images.push(id)}
  const id=uid()+uid(),now=Date.now();
  if(!fbPut('r-'+id,{id,at:now,upd:now,text:t,status:'open',images,ctx:fbCtx()}))return notice('리포트를 저장하지 못했어요. 적은 글은 그대로 있어요');
  FBD={text:'',pics:[],screen:FBD.screen};FB_SHOW='open';toast('리포트를 담았어요');fbDraw();
}
const fbMark=(r,status)=>{fbPut('r-'+r.id,{...r,status,upd:Date.now()});fbDraw()};
async function fbDel(r){
  if(!await askConfirm('이 리포트를 지울까요? 되돌릴 수 없어요.',{ok:'지우기',danger:true}))return;
  for(const i of r.images||[])fbPut('i-'+i,{id:i,gone:true});
  fbPut('r-'+r.id,{id:r.id,gone:true,upd:Date.now()});fbDraw();
}
function fbView(src){      // 이미지 크게 보기: 누르거나 Esc 로 닫음
  const o=h('div',{class:'dlg fbview',role:'dialog','aria-label':'이미지 크게 보기',onclick:()=>o.remove()},h('img',{src,alt:'리포트 이미지'}));document.body.append(o);
}
const fbThumb=(src,del)=>h('span',{class:'fbpic'},h('button',{class:'fbth','aria-label':'이미지 크게 보기',onclick:()=>fbView(src)},h('img',{src,alt:''})),del?h('button',{class:'cbtn fbpx',title:'이미지 빼기',onclick:del},'✕'):null);
function fbDrawPics(){const b=document.querySelector('#mbox .fbpics.now');if(b)b.replaceChildren(...FBD.pics.map((p,i)=>fbThumb(p,()=>{FBD.pics.splice(i,1);fbDrawPics()})))}
function fbWriteTab(){
  const ta=h('textarea',{class:'fbq',placeholder:'어떤 점이 이상하거나 불편했나요?','aria-label':'리포트 글',oninput:()=>{FBD.text=ta.value}});ta.value=FBD.text;
  const file=h('input',{type:'file',accept:'image/*',multiple:true,style:'display:none',onchange:e=>{const f=[...e.target.files];e.target.value='';fbAddFiles(f)}});
  const all=fbReports(),n=all.filter(r=>r.status!=='done').length,L=all.filter(r=>(r.status==='done')===(FB_SHOW==='done'));
  return [ta,h('div',{class:'fbpics now'}),
    h('div',{class:'fbrow'},
      fbCanShot()?h('button',{class:'quiet',onclick:async()=>{if(FB_BUSY)return;FB_BUSY=true;try{const p=await fbShot();if(p)await fbAddPic(p)}finally{FB_BUSY=false}}},'지금 화면 찍기'):null,
      h('button',{class:'quiet',onclick:()=>file.click()},'이미지 고르기'),file,
      h('span',{class:'muted fbhint'},PHONE?'':'캡처한 이미지는 ⌘V 로 붙여넣기'),h('span',{class:'sp'}),h('button',{class:'on fbsave',title:'담기 (⌘Enter)',onclick:fbSave},'담기')),
    h('div',{class:'fblh'},seg([['open','남은 것'+(n?' '+n:'')],['done','끝난 것'+(all.length-n?' '+(all.length-n):'')]],FB_SHOW,v=>{FB_SHOW=v;fbDraw()})),
    L.length?h('div',{class:'fblist'},...L.map(r=>h('div',{class:'fbit'},
      r.text?h('p',{class:'fbt'},r.text):null,
      (r.images||[]).length?h('div',{class:'fbpics'},...r.images.map(i=>{const o=fbGet('i-'+i);return o&&o.data?fbThumb(o.data):h('span',{class:'muted'},'이미지 받는 중')})):null,
      h('div',{class:'fbrow'},h('span',{class:'muted'},[agoText(r.at),r.ctx&&r.ctx.screen,r.ctx&&r.ctx.device].filter(Boolean).join(' · ')),h('span',{class:'sp'}),
        h('button',{class:'quiet',onclick:()=>fbMark(r,r.status==='done'?'open':'done')},r.status==='done'?'다시 열기':'끝냄'),h('button',{class:'quiet',onclick:()=>fbDel(r)},'지우기')))))
      :h('p',{class:'muted'},FB_SHOW==='done'?'끝난 리포트가 없어요.':'남은 리포트가 없어요.')];
}
function fbUseTab(){
  const u=fbUsage(30),T='화면 시간: ',rows=Object.entries(u).sort((a,b)=>b[1]-a[1]);
  const list=(title,L,unit)=>{const max=L.length?L[0][1]:1;return [h('h4',{class:'fbh'},title),L.length?h('div',{class:'fbuse'},...L.map(([k,n])=>h('div',{class:'fbu'},h('span',{},k),h('i',{style:`--w:${Math.max(2,Math.round(n/max*100))}%`}),h('b',{},n.toLocaleString()+unit)))):h('p',{class:'muted'},'아직 기록이 없어요.')]};
  return [h('p',{class:'muted'},'최근 30일 · 모든 기기. 기능 이름과 횟수만 남기고 소설 내용은 담지 않아요.'),
    ...list('화면별 쓴 시간',rows.filter(([k])=>k.startsWith(T)).map(([k,n])=>[k.slice(T.length),n]),'분'),
    ...list('많이 쓴 기능',rows.filter(([k])=>!k.startsWith(T)).slice(0,30),'번'),
    h('div',{class:'fbrow'},h('span',{class:'muted'},'이 기기의 사용 기록'),h('span',{class:'sp'}),seg([['on','켜기'],['off','끄기']],fbUseOn()?'on':'off',v=>{if(v==='off')FBN={};fbLs.set('fb-use-off',v==='off'?'1':null);fbDraw()}))];
}
function fbDraw(){
  const w=document.querySelector('#mbox .fbw');if(!w)return;
  w.replaceChildren(tabs([['write','리포트'],['use','사용 기록']],FB_TAB,v=>{FB_TAB=v;fbDraw()}),...(FB_TAB==='use'?fbUseTab():fbWriteTab()).filter(Boolean));
  fbDrawPics();
}
function fbRefresh(){if(fbOpen()&&document.activeElement!==document.querySelector('#mbox .fbq'))fbDraw()}      // 다른 기기에서 받은 리포트 (쓰는 중이면 그대로 둠)
function showReports(){
  if(!FB())return;
  FBD.screen=fbScreen();FB_TAB='write';
  openModal(mtitle('버그 · 고칠 점'),h('div',{class:'fbw'}));fbDraw();
  if(!PHONE)setTimeout(()=>{const t=document.querySelector('#mbox .fbq');if(t)t.focus()},0);
}
async function reportShortcut(){      // ⌘⇧B: 앱에서는 지금 화면을 찍어 붙인 채로 엶
  if(!FB()||FB_BUSY||fbOpen()||document.body.classList.contains('locked'))return;
  FB_BUSY=true;
  try{const p=FB().capture?await fbShot():null;showReports();if(p)await fbAddPic(p)}finally{FB_BUSY=false}
}

if(FB()){
  fbWrap();
  for(const t of ['pointerdown','pointerup','click','dblclick','keydown','change','drop'])window.addEventListener(t,fbGesture,true);
  setInterval(()=>{if(document.visibilityState==='visible'&&Date.now()-FB_LAST<2*60000)fbCount('화면 시간: '+fbScreen())},60000);
  setInterval(fbFlush,5*60000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')fbFlush()});
  window.addEventListener('pagehide',fbFlush);window.addEventListener('beforeunload',fbFlush);
  window.addEventListener('keydown',e=>{      // 다른 단축키(집중 모드 등)보다 먼저
    const v=document.querySelector('.fbview');if(v&&e.key==='Escape'){e.preventDefault();e.stopPropagation();v.remove();return}
    if((e.metaKey||e.ctrlKey)&&e.shiftKey&&!e.altKey&&e.code==='KeyB'&&!document.querySelector('.dlg')){e.preventDefault();e.stopPropagation();reportShortcut();return}
    if(!fbOpen()||document.querySelector('.dlg')||e.isComposing)return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeModal()}
    else if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)&&FB_TAB==='write'){e.preventDefault();e.stopPropagation();fbSave()}
    else if(e.key!=='Tab'&&e.target&&e.target.classList&&e.target.classList.contains('fbq'))e.stopPropagation();      // 리포트를 쓰는 동안 앱 단축키가 끼어들지 않게
  },true);
  document.addEventListener('paste',e=>{
    if(!fbOpen()||FB_TAB!=='write')return;
    const f=[...(e.clipboardData&&e.clipboardData.files||[])].filter(x=>/^image\//.test(x.type));if(!f.length)return;
    e.preventDefault();e.stopPropagation();fbAddFiles(f)},true);
  $('modal').addEventListener('dragover',e=>{if(fbOpen()&&[...e.dataTransfer.types].includes('Files')){e.preventDefault();e.stopPropagation()}});
  $('modal').addEventListener('drop',e=>{if(fbOpen()&&e.dataTransfer.files.length){e.preventDefault();e.stopPropagation();if(FB_TAB==='write')fbAddFiles(e.dataTransfer.files)}});
}
