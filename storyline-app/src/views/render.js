/* ============ 렌더 ============ */
const FS_OK=window.CSS&&CSS.supports('field-sizing','content');      // 지원하면 높이를 CSS가 알아서 맞춤
const fitOne=t=>{if(FS_OK)return;t.style.height='auto';t.style.height=(t.scrollHeight+t.offsetHeight-t.clientHeight)+'px'};      // 테두리 두께까지 더해야 마지막 줄이 안 잘림
function fitAll(root){      // 읽기/쓰기를 모아서 처리 (칸마다 번갈아 하면 매우 느려짐)
  if(FS_OK)return;
  const list=[...(root||document).querySelectorAll('textarea.autofit')].filter(t=>t.offsetParent);
  list.forEach(t=>{t.style.height='auto'});
  const hs=list.map(t=>t.scrollHeight+t.offsetHeight-t.clientHeight);
  list.forEach((t,i)=>{t.style.height=hs[i]+'px'});
}
/* 카드가 들어가고 움직일 때 부드럽게 (FLIP): 다시 그리기 전 위치를 기억했다가, 새 위치로 미끄러지게 */
let FLIPON=false;
/* 양옆 목록 · 위 줄: 새로 만든 내용이 지난번과 똑같으면 화면은 그대로 둠 (배치를 다시 셈하지 않게) → 바꿔 끼웠으면 true
   refs: 버튼들이 붙잡고 있는 데이터 객체. 글자가 같아도 객체가 바뀌었으면(동기화 · 되돌리기) 새로 끼움
   그린 뒤 누가 직접 고친 화면(입력 · 안쪽 바뀜)은 지난번과 같다고 볼 수 없으니 새로 끼움 (카드 쌓기 · 말 표시 · 저장 표시는 예외) */
const paintBad=r=>{const t=r.target.nodeType===1?r.target:r.target.parentElement;return !(t&&(t.matches('.kbi,.mcol,.mrow')||t.closest('#savedInd,#tools')))};
function paint(p,refs,build){
  let k=p._k;
  if(!k){k=p._k={html:null,refs:[],mo:new MutationObserver(rs=>{if(rs.some(paintBad))k.html=null})};
    k.mo.observe(p,{childList:true,subtree:true,characterData:true});for(const ev of ['input','change'])p.addEventListener(ev,()=>{k.html=null},true)}
  if(k.mo.takeRecords().some(paintBad))k.html=null;
  const t=document.createElement('div');build(t);const html=t.innerHTML;
  if(k.html===html&&k.refs.length===refs.length&&refs.every((r,i)=>r===k.refs[i]))return false;
  p.replaceChildren(...t.childNodes);k.mo.takeRecords();k.html=html;k.refs=refs;return true;
}
function flipRecord(){
  if(document.hidden)return null;const rec={};let n=0;
  document.querySelectorAll('#pool .kcard[data-id],#mid .kcard.tl[data-id]').forEach(el=>{if(n++>160)return;const r=el.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;rec[(el.closest('#pool')?'p':'m')+el.dataset.id]=[r.left,r.top]});
  return n?rec:null;
}
function flipPlay(rec){
  if(!rec||!Element.prototype.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;let n=0;
  document.querySelectorAll('#pool .kcard[data-id],#mid .kcard.tl[data-id]').forEach(el=>{
    if(n>60)return;const k=(el.closest('#pool')?'p':'m')+el.dataset.id,r=el.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;
    const o=rec[k]||(k[0]==='m'?rec['p'+el.dataset.id]:null);
    if(o){const dx=o[0]-r.left,dy=o[1]-r.top;if(Math.abs(dx)<2&&Math.abs(dy)<2)return;n++;
      el.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:300,easing:'cubic-bezier(.2,.8,.2,1)'})}
    else if(Object.keys(rec).length){n++;el.animate([{opacity:0,transform:'translateY(-10px) scale(.97)'},{opacity:1,transform:'none'}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'})}
  });
}
function renderAll(){
  feelFocus(null);
  if(document.documentElement.classList.contains('phone')){phoneAfterChange();return}      // 폰 화면: 큰 화면은 그리지 않음 (features/phone.js 가 따로 그림)
  const _fl=flipRecord();FLIPON=true;try{renderAll0()}finally{FLIPON=false}flipPlay(_fl);
}
/* 상태가 바뀌면 다시 그림 · 저장 상태를 위쪽 표시에 반영 (history.js 가 알려 줌) */
onStateChange(()=>renderAll());
/* 위쪽 “자동 저장됨” 표시 */
function savedMark(st){const e=$('savedInd');if(!e)return;e.dataset.st=st;e.lastChild.textContent=st==='saving'?'저장 중…':st==='fail'?'저장 실패':'자동 저장됨'}
onSaveStatus(st=>{if(st==='fail')toast('저장 실패! 백업을 내려받아 주세요');savedMark(st)});
/* 가운데 화면 등록: 화면마다 언제 보일지(match) · 앱 테두리 class · 그리는 함수를 각자 파일에서 등록. 새 화면을 더해도 이 파일은 고치지 않아도 됨
   order 가 작은 것부터 match 를 물어 처음 맞는 화면을 씀 */
const MID_VIEWS=[];
const midOffs=[];
const onMidClear=fn=>{midOffs.push(fn)};      // 가운데 화면이 document · 타이머에 건 것을 다음에 다시 그리기 전에 정리
function midClear(){midOffs.splice(0).forEach(f=>{try{f()}catch(e){}})}
function registerMidView(v){MID_VIEWS.push(v);MID_VIEWS.sort((a,b)=>a.order-b.order)}
const midView=()=>MID_VIEWS.find(v=>v.match());
let RMKEEP={};
function renderMid(){
  const m=$('mid');
  const SC='.wboard,.tlcols,.tlline,.tlmx,.ftabwrap,.shelfwrap',keep={},kb={};      // 다시 그려도 보던 스크롤 위치 그대로 (화 · 보관 칸 안의 스크롤 포함)
  m.querySelectorAll(SC).forEach(el=>{keep[el.className.split(' ')[0]]=[el.scrollLeft,el.scrollTop]});
  const bkey=el=>{const p=el.closest('[data-ep],[data-sh]');return p?(p.dataset.ep!==undefined?'e'+p.dataset.ep:'s'+p.dataset.sh):null};
  m.querySelectorAll('.tlbody').forEach(el=>{const k=bkey(el);if(k&&el.scrollTop)kb[k]=el.scrollTop});
  Object.assign(keep,navNote(m));      // 뒤로 가기로 돌아온 화면이면 그때 보던 스크롤 자리로 (features/navBack.js)
  midClear();{const kv=boardKeep();if(kv)[...m.children].forEach(x=>{if(x!==kv)x.remove()});else{BV=null;m.innerHTML=''}}
  setTools.done=false;RMKEEP=keep;midView().render(m);RMKEEP={};if(!setTools.done)setTools();else toolsMount();      // 도구를 안 넘긴 화면이면 앞 화면 것을 치움      // 타임라인이 보던 자리 가까운 칸부터 채우도록 알려 줌
  fitAll(m);if(BV)hlBatch(BV.fresh.map(e=>e.querySelector('.kwrap')));else hlLayoutAll(m);      // 다시 그린 뒤 글 높이를 다시 맞춤
  m.querySelectorAll(SC).forEach(el=>{const k=keep[el.className.split(' ')[0]];if(k){el.scrollLeft=k[0];el.scrollTop=k[1]}});
  m.querySelectorAll('.tlbody').forEach(el=>{const k=bkey(el);if(k&&kb[k])el.scrollTop=kb[k]});
  if(UI.scrollEp!=null){const i=UI.scrollEp;UI.scrollEp=null;      // 새로 만든 화로 부드럽게 이동
    const el=m.querySelector(`.tlcol[data-ep="${i}"],.tlseg[data-ep="${i}"]`);if(el){tlFillCol(el,true);el.scrollIntoView({behavior:smoothly(),block:'nearest',inline:'nearest'});flashEl(el);const t=el.querySelector('.tlhead input');if(t)setTimeout(()=>t.focus({preventScroll:true}),350)}}
}
function renderAll0(){
  idxClear();msPrune();
  {const at=(typeof LIB!=='undefined'&&LIB?LIB.current:'')+'|'+UI.mode+'|'+UI.sel;if(renderAll0.at&&renderAll0.at!==at){closePop();if(MSEL.size){MSEL.clear();msRender()}}renderAll0.at=at}      // 다른 보드 · 화면 · 작품으로 가면 여러 장 선택 · 열린 메뉴는 닫음 (안 보이는 카드가 아래 막대 · 메뉴에 남지 않게)
  if(!modeOn(UI.mode)){const v=modesShown().map(m=>m[0]);UI.mode=['story','wiki','tl','graph','all'].find(k=>v.includes(k));if(UI.mode==='all')UI.sel='all';else fixSel()}      // 간단하게(전체 · 관계망 없음) · 이 작품에서 숨긴 화면이면 보이는 화면으로
  applySettings();renderTop();renderBanner();
  {const c=midView().appClass();if($('app').className!==c)$('app').className=c}
  applyLayout();
  renderLeft();renderSheet();renderMid();renderPool();
  fitAll();syncBoard();['left','sheet'].forEach(k=>hlLayoutAll($(k)));msRender();      // 가운데 · 오른쪽 목록은 그릴 때 이미 맞춤 (큰 작품에서 같은 카드를 두 번 재지 않게)
  if(UI.focusCard){
    const el=document.querySelector(`.kcard[data-id="${UI.focusCard}"]`);
    if(el){if(el.classList.contains('board'))enterEdit(el);else enterEditList(el)}
    UI.focusCard=null;
  }
}
/* 위쪽 화면 탭: 간단하게면 전체 · 관계망 빼고, 작품마다 숨긴 화면(S.settings.hideModes — 작품마다 따로)도 뺌. 다 숨기면 숨기지 않은 것처럼 */
const MODES=[['all','전체','mAll'],['story','구상','sticky'],['tl','타임라인','mTl'],['graph','관계망','graph'],['wiki','위키','book']];
function modesShown(){
  const L=MODES.filter(([k])=>!(simpleOn()&&(k==='all'||k==='graph')));
  const hid=new Set(Array.isArray(S.settings.hideModes)?S.settings.hideModes:[]),v=L.filter(([k])=>!hid.has(k));
  return v.length?v:L;
}
const modeOn=k=>k==='write'||modesShown().some(m=>m[0]===k);
function goMode(k){
  if(!modeOn(k))return;      // 이 작품에서 숨긴 화면으로는 가지 않음
  UI.folderView=null;if(k==='graph'&&UI.mode!=='graph'){UI.prevMode=UI.mode;GC.reset()}      // 처음 열 때는 새로 자리 잡기
  if(k==='all'){if(UI.sel!=='all')UI.prevSel=UI.sel;UI.sel='all';UIP.pc=UIP.pc||{};UIP.pc.all=true}      // 전체 보기는 오른쪽 목록을 접고 시작
  else if(UI.sel==='all')UI.sel=(UI.prevSel&&(UI.prevSel==='none'||UI.prevSel==='grave'||charById(UI.prevSel)))?UI.prevSel:firstEntity();
  frLeftSwap(UI.mode,k);      // 새단장: 타임라인의 화 목록은 구상의 인물 목록과 따로 접고 폄
  UI.mode=k;renderAll();
}
function topMenuItems(){      // 모두 아이콘 + 이름 목록 (백업 · 불러오기는 설정 → 데이터)
  const full=document.body.classList.contains('full'),td=todoLeft().length;
  return [{title:'메뉴'},{ic:'undo',label:'되돌리기',hint:'⌘Z',fn:undo},{ic:'redo',label:'다시 하기',hint:'⌘⇧Z',fn:redo},{ic:'trash',label:`휴지통${S.trash.length?' ('+S.trash.length+')':''}`,fn:showTrash},{ic:'gear',label:'설정',hint:'⌘,',fn:showSettings},{ic:'help',label:'도움말',hint:'?',fn:showShortcuts},
    'sep',...fwMenu(),{ic:'todo',label:'퇴고할 일',hint:td?String(td):'',fn:()=>showTodos()},Repo.feedback?{ic:'clock',label:'집필 기록',fn:()=>showWriteLog()}:null,{ic:'download',label:'내보내기',fn:()=>{UI.setTab='data';showSettings()}},Repo.feedback?{ic:'flag',label:'고칠 점 적기',hint:'⌘⇧B',fn:()=>showReports()}:null,
    'sep',Shell&&Shell.note?{ic:'notewin',label:'포스트잇 모드',hint:'⌘⌥N',fn:()=>Shell.note.show()}:null,{ic:'pencil',label:'집필실',fn:()=>morph(dotEnter)},Shell&&Shell.web?{ic:'phone',label:'폰 화면으로 보기',fn:phoneStart}:null,{ic:full?'shrink':'expand',label:full?'전체 화면 끝내기':'전체 화면',hint:'⌘.',fn:()=>setFull(!full)}];
}
function renderTop2(t){      // 맨 위 줄: 왼쪽 작품 이름 · 가운데 화면 탭 · 오른쪽 그 화면의 도구(views/tools.js)와 앱 단추
  const m=modesShown();
  t.append(h('div',{class:'topl'},...[brandEl(),ib('chevL','뒤로',{key:'⌘[',desc:'방금 보던 화면으로 · 앞으로는 ⌘]',cls:'navback',fn:()=>navGo(-1)}),S.demo?h('button',{class:'demotag',title:'예시 데이터예요 — 눌러서 지우고 시작',onclick:async()=>{if(await askConfirm('예시 데이터를 모두 지우고 빈 작품으로 시작할까요?'))clearDemo()}},'예시'):null].filter(Boolean)),
    m.length>1?iconTabs(m,UI.mode,goMode):h('span',{class:'tabs1'}),      // 화면이 하나뿐이면 탭 줄을 그리지 않음
    h('div',{class:'topr'},
      h('span',{id:'savedInd',class:'saved','data-st':'saved',title:'작품마다 자동으로 저장돼요'},icon('check'),h('span',{},'자동 저장됨')),
      h('span',{class:'tgrp tapp'},...[
        Shell&&Shell.note?ib('notewin','포스트잇 모드',{key:'⌘⌥N',desc:'작은 포스트잇 창만 띄우기',fn:()=>Shell.note.show()}):null,
        ib('pencil','집필실',{desc:'쓰는 데만 쓰는 화면 · 같은 작품을 그대로 써요',cls:'tb-dot',fn:()=>morph(dotEnter)}),
        ib('sparkle','Claude에게 물어보기',{key:'⌘J',cls:'claude-top',fn:()=>showClaudeAsk()}),
        ib('search','전체 검색',{key:'⌘F',cls:'tb-search',fn:openSearch}),
        ib('more','메뉴',{pop:true,cls:'tb-menu',fn:b=>popMenu(b,topMenuItems())})].filter(Boolean)),
      h('input',{id:'imp',type:'file',accept:'.json',style:'display:none',onchange:importJson})));
}
function renderTop(){
  paint($('top'),[],renderTop2);
}
function renderBanner(){
  const b=$('banner');b.innerHTML='';b.classList.toggle('on',!!UI.noSave);
  if(!UI.noSave&&typeof appUpdBanner==='function'&&appUpdBanner(b)){b.classList.add('on');return}      // 새 앱 버전 알림
  if(UI.tooNew){b.append(h('span',{},EM('⚠ ','alert'),'이 작품은 더 새 버전의 앱에서 고쳤어요. 내용을 지키려고 읽기만 해요 (고친 건 저장되지 않아요). '+appUpdateHint()),
    AppUpd?h('button',{class:'quiet',onclick:async e=>{e.target.disabled=true;e.target.textContent='확인 중…';const r=await AppUpd.check();onAppUpdate(r);
      if(r&&r.ready)askConfirm('새 버전을 받아 뒀어요. 지금 다시 시작할까요?').then(ok=>ok&&appUpdRelaunch());else if(r&&r.needInstaller)AppUpd.openReleases();else toast(r&&r.error?r.error:'아직 받을 새 버전이 없어요')}},'업데이트 확인'):null);return}
  if(UI.noSave)b.append(h('span',{},EM('⚠ ','alert'),'이 작품의 파일을 읽지 못해서 저장을 잠시 멈췄어요 (원본을 덮어쓰지 않기 위해서예요).'),
    h('button',{class:'quiet',onclick:showRestore},'백업에서 복구'),
    h('button',{class:'quiet',onclick:async()=>{if(await askConfirm('이 작품을 빈 상태로 시작할까요?\n(읽지 못한 기존 파일이 있다면 그 파일은 새 내용으로 바뀌어요)')){UI.noSave=false;saveNow();saveUIP();renderAll()}}},'빈 작품으로 시작'));
}
function clearDemo(){snap();const keep=S.settings,kinds=S.kinds;S=migrate({characters:[],cards:[],episodes:[],kinds,settings:keep,demo:false});UI.sel='none';commit()}

/* 패널 너비 / 접기 */
const lineMode=()=>UI.mode==='tl'&&(UIP.tlMode||'kanban')==='line';
const LEFTW=300;      // 왼쪽 인물 · 설정 목록 기본 폭 (인물 시트 폭과는 따로)
const LSTRIP=88;       // 접은 왼쪽 목록에 남는 띠 (이름만)
const MIDMIN=460;      // 구상 보드가 이보다 좁아지지 않게 인물 시트 폭을 줄여서 보여 줌 (저장된 폭은 그대로라 창을 넓히면 돌아옴)
/* 오른쪽 목록 폭은 화면마다 따로 기억: 구상 · 타임라인 · 등장표 · 전체 (예전 하나짜리 값은 처음 값으로) */
function poolW(){UIP.rwm=UIP.rwm||{};return UIP.rwm[poolKey()]||(poolKey()==='wiki'?300:UIP.rw||330)}
function setPoolW(v){UIP.rwm=UIP.rwm||{};UIP.rwm[poolKey()]=v}
/* 태블릿 · 좁은 창(761~1079px): 양옆 목록이 자리를 차지하지 않고 가운데 위에 서랍처럼 열림 — 가운데 보드는 늘 창 전체 폭
   좁아질 때 넓은 창의 열림 상태를 기억해 두고 모두 접음 · 다시 넓어지면 되돌림 · 한쪽을 열면 반대쪽은 닫힘 · 가운데를 누르면 닫힘 */
const DRAWER_W=1080;
const drawerOn=()=>document.body.classList.contains('drawer');
function drawerSync(){
  const on=innerWidth<DRAWER_W&&(innerWidth>760||isTablet())&&Math.min(screen.width||999,screen.height||999)>=600;      // 760 아래 · 폰 기기는 제외 (폰의 ‘PC 화면으로 보기’는 예전처럼 넓게 그려 줄여 보여 줌 — 내용 폭에 따라 창 폭이 바뀌어 켜졌다 꺼졌다 하지 않게)
  document.body.classList.toggle('drawer',on);
  if(on===!!UIP.drw)return false;
  UIP.pc=UIP.pc||{};
  if(on){UIP.drw={left:!!UIP.cl.left,sheet:!!UIP.cl.sheet,pc:{...UIP.pc}};UIP.cl.left=true;UIP.cl.sheet=true;['story','tl','mx','all','wiki'].forEach(k=>{UIP.pc[k]=true})}
  else{const d=UIP.drw;UIP.cl.left=d.left;UIP.cl.sheet=d.sheet;UIP.pc=d.pc||{};UIP.drw=null}
  UI.peek=null;return true;
}
function drawerCloseAll(){      // 서랍 모두 닫기 (가운데를 눌렀을 때)
  if(!drawerOn())return;const open=k=>k==='pool'?!poolClosed():!UIP.cl[k];
  const ks=['left','sheet','pool'].filter(k=>open(k)&&getComputedStyle($(k)).display!=='none');if(!ks.length)return;
  ks.forEach(k=>{if(k==='pool')setPoolClosed(true);else UIP.cl[k]=true});saveUIP();applyLayout();ks.forEach(rerenderPanel);      // 가운데는 폭이 그대로라 다시 그리지 않음 (누르는 중인 보드가 바뀌지 않게)
}
document.addEventListener('pointerdown',e=>{if(drawerOn()&&e.button===0&&e.target.closest&&e.target.closest('#mid')&&!e.target.closest('.pop,.dlg'))drawerCloseAll()},true);
/* 미분류 · 무덤에는 보여 줄 시트가 없음 → 칸을 아예 안 냄. 펴고 접은 기억(UIP.cl.sheet)은 그대로 두어, 인물을 고르면 쓰던 대로 */
const noSheet=()=>UI.sel!=='work'&&!charById(UI.sel),sheetCl=()=>noSheet()||!!UIP.cl.sheet,sheetHid=()=>noSheet()||!!UIP.cl.sheet&&UI.peek!=='sheet';
function sheetW(){
  const want=UIP.sw||340;if(drawerOn())return Math.max(260,Math.min(want,innerWidth-(UIP.cl.left?0:LEFTW)-60));if(UI.mode!=='story')return want;
  const left=UIP.cl.left?foldW():LEFTW,pool=poolClosed()?0:Math.min(poolW(),330);
  return Math.max(280,Math.min(want,innerWidth-left-pool-MIDMIN-3));
}
/* 타임라인의 화 목록을 접으면 화 번호만 남은 좁은 띠로. 구상의 인물 · 설정 목록은 남기지 않고 다 접음 (아이콘에 마우스를 올리면 잠깐 열림) */
function leftStrip(){
  if(!UIP.cl.left||UI.peek==='left'||drawerOn())return false;
  return UI.mode==='tl';
}
const foldW=()=>leftStrip()?LSTRIP:0;
function maxPoolW(){if(drawerOn())return Math.max(260,innerWidth-60);const lw=UI.mode==='story'?(UIP.cl.left?foldW():LEFTW)+(sheetCl()?0:sheetW())+2:(UI.mode==='tl'?(UIP.cl.left?foldW():240)+2:0);return Math.max(330,innerWidth-lw-440)}
function applyLayout(){
  const r=document.documentElement.style,r0={setProperty:(k,v)=>{if(r.getPropertyValue(k)!==v)r.setProperty(k,v)}};      // 같은 값이면 안 씀 (문서 전체를 다시 셈하지 않게)
  r0.setProperty('--lw',(UIP.cl.left&&UI.peek!=='left')?foldW()+'px':(UI.mode==='tl'?'240px':LEFTW+'px'));
  r0.setProperty('--sw',sheetHid()?'0px':sheetW()+'px');
  r0.setProperty('--rw',(poolClosed()&&UI.peek!=='pool')?'0px':Math.min(poolW(),maxPoolW())+'px');      // 새단장 한 줄 보기는 원고가 주인공이라 목록은 보통 폭      // 가운데 보드가 너무 좁아지지 않게 제한
  r0.setProperty('--tlw',(UIP.tlw||250)+'px');r0.setProperty('--tll',(UIP.tll||420)+'px');
  const sig=['--lw','--sw','--rw','--tlw','--tll'].map(k=>r.getPropertyValue(k)).join();if(sig!==applyLayout.sig){applyLayout.sig=sig;hlLater();if($('left').classList.contains('strip')!==leftStrip())renderLeft()}      // 폭이 바뀐 때만 말 표시를 다시 잼
}
/* 접힌 패널 살짝 보기: 아이콘에 마우스를 올리거나 포커스를 주면 잠깐 열리고, 벗어나면 다시 접힘 */
let PEEKT=0,PEEKC=0;
function peekSoon(k){clearTimeout(PEEKT);PEEKT=setTimeout(()=>startPeek(k),420);const el=$(k);el.addEventListener('mouseleave',()=>clearTimeout(PEEKT),{once:true})}
function startPeek(k,fromKey){clearTimeout(PEEKT);clearTimeout(PEEKC);if(UI.peek===k)return;const old=UI.peek;UI.peek=k;applyLayout();if(old)rerenderPanel(old);rerenderPanel(k);
  if(fromKey)setTimeout(()=>{const t=$(k).querySelector('.ptog,.phead button,button');if(t)t.focus({preventScroll:true})},0);      // 키보드로 열었다면 포커스를 패널 안으로 (벗어날 때 닫히도록)
  PEEKC=setTimeout(endPeekCheck,1600)}      // 아무도 안 보고 있으면 알아서 닫힘
function rerenderPanel(k){if(k==='left')renderLeft();else if(k==='sheet'){renderSheet();fitAll($('sheet'))}else renderPool()}
function peekWrap(k){
  const el=$(k),closed=k==='pool'?poolClosed():!!UIP.cl[k];
  el.classList.remove('peek');el.classList.toggle('peeking',UI.peek===k&&closed);
  if(UI.peek===k&&!closed)UI.peek=null;
}
function endPeekCheck(){
  clearTimeout(PEEKC);if(!UI.peek)return;const el=$(UI.peek);
  const busy=el.matches(':hover')||!!document.querySelector(`.tb-${UI.peek}:hover`)||el.contains(document.activeElement)||DRAG||DRAGE||DRAGF||POP||document.querySelector('.dlg')||$('modal').classList.contains('on');
  if(busy){PEEKC=setTimeout(endPeekCheck,400);return}
  const k=UI.peek;
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){el.classList.add('fadeout');setTimeout(()=>{el.classList.remove('fadeout');if(UI.peek===k){UI.peek=null;applyLayout();rerenderPanel(k)}},140)}      // 닫힐 때도 스르르
  else{UI.peek=null;applyLayout();rerenderPanel(k)}
}
['left','sheet','pool'].forEach(id=>{const el=$(id);
  el.addEventListener('mouseenter',()=>clearTimeout(PEEKC));
  el.addEventListener('mouseleave',()=>{if(UI.peek===id)PEEKC=setTimeout(endPeekCheck,350)});
  el.addEventListener('focusout',()=>{if(UI.peek===id)PEEKC=setTimeout(endPeekCheck,350)});
});
document.addEventListener('dragend',()=>{if(UI.peek)PEEKC=setTimeout(endPeekCheck,350)});
/* 패널 열고 닫기: 닫을 땐 내용이 먼저 옅어지고, 열 땐 폭이 늘어난 뒤 내용이 스르르 나타남 */
/* 창이 좁아서 가운데 보드가 500px 아래가 되면 인물 시트를 자동으로 접고, 다시 넓어지면 펴줌 (직접 열어 둔 경우는 그대로 둠) */
function autoFitSheet(){
  if(UI.mode!=='story'||UI.folderView)return false;
  if(noSheet())return autoFitLeft();
  const left=UIP.cl.left?foldW():LEFTW,sw=Math.min(UIP.sw||340,340),pool=poolClosed()?0:Math.min(poolW(),maxPoolW());
  const fits=innerWidth-left-sw-pool-2>=500&&innerWidth>=FR_NARROW;      // 새단장: 13인치처럼 좁은 창에선 보드에 자리를 줌
  if(!UIP.cl.sheet){if(fits){UIP.noAuto=false;return false}if(UIP.noAuto)return false;UIP.cl.sheet=true;UIP.autoSh=true;return true}
  if(UIP.autoSh&&fits){UIP.cl.sheet=false;UIP.autoSh=false;return true}
  return autoFitLeft();
}
/* 인물 시트를 직접 편 좁은 창: 보드가 너무 좁아지지 않게 왼쪽 이름 목록을 대신 접음 · 자리가 생기면 다시 폄 (직접 편 목록은 그대로) */
function autoFitLeft(){
  if(UI.mode!=='story'||UI.folderView||drawerOn())return false;
  const pool=poolClosed()?0:Math.min(poolW(),maxPoolW()),tight=!sheetCl()&&innerWidth-LEFTW-280-pool-2<MIDMIN;
  if(tight&&!UIP.cl.left&&!UIP.noAutoL){UIP.cl.left=true;UIP.autoL=true;return true}
  if(!tight){UIP.noAutoL=false;if(UIP.autoL&&UIP.cl.left){UIP.cl.left=false;UIP.autoL=false;return true}}
  return false;
}
function slidePanel(k,close){
  if(k==='left'&&UI.mode==='tl')UIP.frLeftUser=true;      // 직접 접거나 편 뒤에는 창 폭을 따르지 않음
  if(k==='sheet'){UIP.autoSh=false;if(!close)UIP.noAuto=true;const c=charById(UI.sel);if(c&&c.kind!=='setting')UIP.chCl=!!close}      // 인물 시트를 직접 접고 편 상태를 기억
  if(k==='left'){UIP.autoL=false;if(!close)UIP.noAutoL=true}      // 이름 목록을 직접 펴면 좁아도 접지 않음
  UI.peek=null;const el=$(k),closed=k==='pool'?poolClosed():!!UIP.cl[k];
  const apply=()=>{if(k==='pool')setPoolClosed(close);else UIP.cl[k]=close;
    if(!close&&drawerOn()){if(k==='pool'){UIP.cl.left=true;UIP.cl.sheet=true}else setPoolClosed(true)}      // 서랍: 한쪽을 열면 반대쪽은 닫음
   if(k!=='left')autoFitLeft();saveUIP();document.body.classList.add('slide');renderAll();
    const kids=[...el.children];kids.forEach(c=>c.classList.add('fadein'));setTimeout(()=>{kids.forEach(c=>c.classList.remove('fadein'));document.body.classList.remove('slide')},320)};
  if(close&&!closed&&!matchMedia('(prefers-reduced-motion: reduce)').matches){el.classList.add('fadeout');setTimeout(()=>{el.classList.remove('fadeout');apply()},140)}
  else apply();
}
const toggleCl=k=>{if(k==='pool')return togglePool();slidePanel(k,!UIP.cl[k])};
/* 열고 접는 버튼: 열려 있을 때도 접혀 있을 때와 같은 자리의 같은 아이콘 (누르면 접고, 접힌 아이콘을 누르면 펴짐) */
const ptog=()=>h('button',{class:'ptog',title:'접기 · 펴기'},icon(UI.mode==='tl'?'list':'sheet'));      // 왼쪽 목록만. 인물 시트 · 오른쪽 목록은 맨 위 줄에서 여닫음 (views/tools.js paneIb)
/* 접힌 패널 아이콘: 누르는 순간 바로 고정 (살짝 열리는 중에 아이콘이 바뀌어도 클릭이 사라지지 않게 pointerdown 에서 처리) */
let ICLICK=0;
document.addEventListener('pointerdown',e=>{
  const b=e.target.closest&&e.target.closest('.panel .ctab,.panel .peekic,.panel .ptog');if(!b||e.button!==0)return;
  const id=b.closest('.panel').id;if(!['left','sheet','pool'].includes(id))return;
  e.preventDefault();e.stopPropagation();ICLICK=Date.now();clearTimeout(PEEKT);slidePanel(id,b.classList.contains('ptog')&&!b.closest('.panel').classList.contains('peeking'));
},true);
document.addEventListener('click',e=>{if(Date.now()-ICLICK<700&&e.target.closest&&e.target.closest('.panel .ctab,.panel .peekic,.panel .ptog')){e.stopPropagation();e.preventDefault()}},true);
/* 오른쪽 사이드바 열림/닫힘은 화면마다 따로 기억: 구상 · 타임라인(칸반/한 줄) · 등장표 · 전체. 구상 · 등장표 · 전체는 기본으로 닫아둠 */
const poolKey=()=>UI.mode==='tl'?((UIP.tlMode||'kanban')==='matrix'?'mx':'tl'):(UI.mode==='all'?'all':UI.mode==='wiki'?'wiki':'story');
const poolClosed=()=>{UIP.pc=UIP.pc||{};const k=poolKey(),v=UIP.pc[k];return v===undefined?(k==='mx'||k==='all'||k==='story'):!!v};
const setPoolClosed=v=>{UIP.pc=UIP.pc||{};UIP.pc[poolKey()]=!!v};
const togglePool=()=>slidePanel('pool',!poolClosed());
(function(){
  const drag=(el,fn)=>{
    el.addEventListener('pointerdown',e=>{el.setPointerCapture(e.pointerId);el.classList.add('drag');document.body.classList.add('resizing');e.preventDefault()});
    el.addEventListener('pointermove',e=>{if(el.classList.contains('drag'))fn(e)});
    const end=()=>{if(el.classList.contains('drag')){el.classList.remove('drag');document.body.classList.remove('resizing');saveUIP()}};
    el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
  };
  drag($('sp1'),e=>{const l=$('sheet').getBoundingClientRect().left;UIP.sw=Math.round(Math.max(280,Math.min(640,innerWidth-(UIP.cl.left?foldW():LEFTW)-(poolClosed()?0:Math.min(poolW(),330))-MIDMIN-3,e.clientX-l)));applyLayout()});
  drag($('sp2'),e=>{setPoolW(Math.round(Math.max(260,Math.min(maxPoolW(),innerWidth-e.clientX-3))));applyLayout()});
  $('sp2').addEventListener('dblclick',()=>{setPoolW(330);saveUIP();applyLayout()});
  $('sp1').addEventListener('dblclick',()=>{UIP.sw=340;saveUIP();applyLayout()});
})();
