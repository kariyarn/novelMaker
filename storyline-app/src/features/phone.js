/* ============ 폰 화면 (웹 버전 · 좁은 화면): 집중 모드 하나만 ============
   구상 · 타임라인 · 위키 같은 넓은 화면은 없음. 카드 한 장을 크게 두고 마구 쓰기 (규칙은 집중 모드와 같음: --- 이어 쓰기 · 빈 카드 정리)
   더한 것
     위치 표시줄: 지금 어느 작품의 · 어느 인물/설정에 쓰는지 늘 보이고, 눌러서 바꿈 (인물 · 설정은 새로 만들 수도)
     카드 머리: 분류 · ★ · 이 카드에 이어진 인물 (보기만)
     기호 줄: 키보드 바로 위에 … ― 「」 『』 “” ‘’ · ※ 구분선
     카드 목록 · 랜덤 카드
   카드 다루기는 features/zen.js · divider.js 의 집중 모드 함수를 그대로 씀 (ZEN.phone 이면 zenDraw 가 phoneDraw 로 그림)
   켜기: src/boot.js 가 phoneMaybeStart() — 웹 버전이고 화면이 좁을 때만 (앱(Electron)에서는 안 켜짐) */
let PHONE=null;
const PH_KEY='sl-phone';      // 'off': 이 브라우저에서는 PC 화면으로
const PH_SYMS=[['…'],['―'],['「','」'],['『','』'],['“','”'],['‘','’'],['·'],['※'],['---','','구분선']];
const phPref={get:()=>{try{return localStorage.getItem(PH_KEY)}catch(e){return null}},set:v=>{try{v==null?localStorage.removeItem(PH_KEY):localStorage.setItem(PH_KEY,v)}catch(e){}}};
const phoneFits=()=>!!(window.appShell&&appShell.web)&&window.matchMedia('(max-width: 760px)').matches;
function phoneMaybeStart(){if(phoneFits()&&phPref.get()!=='off')phoneStart()}

/* ---------- 켜고 끄기 ---------- */
function phoneStart(){
  if(PHONE)return;
  if(window.appShell&&appShell.web)phPref.set(null);
  closePop();closeModal();if(ZEN&&!ZEN.phone)zenClose();
  document.documentElement.classList.add('phone');
  const el=h('div',{id:'phone'});document.body.append(el);
  PHONE={el,view:'write',sheet:null,ta:null};
  phoneFitViewport();
  if(window.visualViewport){visualViewport.addEventListener('resize',phoneFitViewport);visualViewport.addEventListener('scroll',phoneFitViewport)}
  phoneZen(phoneDefaultKey());
}
function phoneStop(){      // PC 화면으로
  if(!PHONE)return;
  if(ZEN)zenTidy(ZEN.ids[ZEN.i]);ZEN=null;
  phSheetClose();PHONE.el.remove();PHONE=null;
  if(window.visualViewport){visualViewport.removeEventListener('resize',phoneFitViewport);visualViewport.removeEventListener('scroll',phoneFitViewport)}
  document.documentElement.classList.remove('phone');document.documentElement.style.removeProperty('--vvh');
  if(window.appShell&&appShell.web)phPref.set('off');
  idxClear();renderAll();
}
// 키보드가 올라오면 보이는 영역(visualViewport)에 맞춰 줄임: 기호 줄이 키보드 바로 위에 붙고 쓰는 칸이 가려지지 않게
function phoneFitViewport(){
  if(!PHONE)return;const vv=window.visualViewport,r=document.documentElement;
  const hgt=vv?vv.height:window.innerHeight,top=vv?vv.offsetTop:0;
  r.style.setProperty('--vvh',hgt+'px');PHONE.el.style.transform=top?`translateY(${top}px)`:'';
  PHONE.el.classList.toggle('kb',!!vv&&window.innerHeight-hgt>120);      // 키보드가 올라와 있음
}

/* ---------- 지금 쓰는 곳: 인물 · 설정 · 미분류 ---------- */
const phEnts=()=>S.characters.filter(c=>c.kind!=='setting');
const phSets=()=>S.characters.filter(c=>c.kind==='setting');
const phCount=key=>cardsOf(key).filter(c=>!c.discarded&&!c.filed).length;
function phoneDefaultKey(){
  const k=UIP.phoneKey;
  if(k==='none'||(k&&charById(k)))return k;
  const first=phEnts()[0]||phSets()[0];return first?first.id:'none';
}
function phoneZen(key,{at}={}){      // 이 인물(설정 · 미분류)의 카드로 집중 모드 상태를 새로 만듦
  if(ZEN)zenTidy(ZEN.ids[ZEN.i]);
  const list=cardsOf(key).filter(c=>!c.discarded&&!c.filed).sort((a,b)=>(a.created||0)-(b.created||0)).filter(c=>!c.zc||zUnit(c.id)[0]===c);      // 이어 쓴 카드들은 한 덩어리로
  ZEN={key,ids:list.map(c=>c.id),i:Math.max(0,list.length-1),seen:[],made:new Set(),timer:null,el:PHONE.el,phone:true,dir:0};
  if(at&&ZEN.ids.includes(at))ZEN.i=ZEN.ids.indexOf(at);
  UI.sel=key;if(UIP.phoneKey!==key){UIP.phoneKey=key;saveUIP()}
  if(!ZEN.ids.length&&PHONE.view==='write')zenNew();      // 카드가 없으면 바로 빈 카드 (집중 모드와 같음 · 안 쓰고 떠나면 저절로 지워짐)
  else phoneDraw();
}
// 다른 기기에서 받아서 작품을 다시 읽었을 때 (features/syncUI.js) · 작품을 바꿨을 때
function phoneReload(){
  if(!PHONE)return;const cur=ZEN&&ZEN.ids[ZEN.i],key=ZEN&&(ZEN.key==='none'||charById(ZEN.key))?ZEN.key:phoneDefaultKey();
  ZEN=null;phoneZen(key,{at:cur});
}

/* ---------- 그리기 ---------- */
const phName=key=>{const e=charById(key);return e?e.name:'미분류'};
const phDot=key=>{const e=charById(key);return e?e.color:'var(--sub)'};
function phoneDraw(){
  if(!PHONE||!ZEN)return;
  const el=PHONE.el,list=zenCards(),c=list[ZEN.i];
  const ent=charById(ZEN.key),isSet=ent&&ent.kind==='setting';
  const workBtn=h('button',{class:'phwork',onclick:phWorkSheet},h('span',{},(Repo.novels&&LIB&&curNovel())?curNovel().name:'작품'),icon('chevD'));
  const entBtn=h('button',{class:'phent',onclick:phEntSheet},h('i',{style:`background:${phDot(ZEN.key)}`}),h('span',{},phName(ZEN.key)),h('small',{},isSet?'설정':ent?'인물':''),icon('chevD'));
  const top=h('header',{class:'phtop'},h('div',{class:'phwhere'},workBtn,h('span',{class:'phsep'},'›'),entBtn),
    h('button',{class:'phmore','aria-label':'메뉴',onclick:phMenu},'⋯'));
  el.textContent='';el.append(top);
  if(PHONE.view==='list'){el.append(phListView(list));PHONE.ta=null;return}
  if(!c){
    el.append(h('div',{class:'phempty'},h('p',{},`‘${phName(ZEN.key)}’에 아직 카드가 없어요`),h('button',{class:'phpri',onclick:()=>zenNew()},'＋ 새 카드로 쓰기')));
    PHONE.ta=null;return;
  }
  const k=kindOf(c.kind),rid=c.id,U0=zUnit(rid);
  const kb=h('button',{class:'phkind',onclick:()=>phKindSheet(c)},h('i',{style:`background:${k.colorMode==='random'?cardColor(c):k.color}`}),k.name);
  const star=h('button',{class:'phstar'+(c.star?' starred':''),'aria-label':c.star?'꼭 쓸 것 해제':'꼭 쓸 것',onclick:()=>{edit(()=>{if(c.star)delete c.star;else c.star=true});phoneDraw()}},c.star?'★':'☆');
  const chips=()=>h('span',{class:'phchips','aria-label':'이 카드에 이어진 인물 · 설정'},...eff(c).map(id=>charById(id)).filter(Boolean).map(x=>h('span',{class:'uchip'},h('i',{style:`background:${x.color}`}),x.name)));
  const link=h('span',{class:'phlinkn',hidden:U0.length<2},`${U0.length}장 이어짐`);
  const ta=h('textarea',{class:'phta',placeholder:'생각나는 대로 적어요…\n(구분선을 넣고 이어 쓰면 새 카드가 이어져요)',spellcheck:false,autocapitalize:'off',
    oninput:e=>{
      if(e.inputType==='insertText'&&e.data==='-'){const v=ta.value,p=ta.selectionStart,ls=v.lastIndexOf('\n',p-1)+1;      // 줄에 --- 를 치면 구분선으로 (집중 모드와 같음)
        if(v.slice(ls,p)==='---'&&ta.selectionEnd===p&&(p===v.length||v[p]==='\n'))ta.setRangeText(ZDIV,ls,p,'end')}
      edit(()=>zenSync(rid,ta.value));const n=zUnit(rid).length;link.hidden=n<2;link.textContent=`${n}장 이어짐`},
    onchange:()=>{zUnit(rid).forEach(x=>autoLinkCard(x));save();const ch=el.querySelector('.phchips');if(ch)ch.replaceWith(chips())}},U0.map(x=>x.text||'').join('\n'+ZDIV+'\n'));
  PHONE.ta=ta;
  const card=h('div',{class:'phcard'+(ZEN.dir>0?' fromr':ZEN.dir<0?' froml':''),style:`--kc0:${cardColor(c)}`},
    h('div',{class:'phhead'},kb,chips(),link,h('span',{class:'sp'}),star),ta);
  phSwipe(card);
  const i=ZEN.i,n=list.length;
  const foot=h('div',{class:'phfoot'},
    h('button',{class:'phnav','aria-label':'이전 카드',disabled:i<=0,onclick:()=>zenGo(i-1)},'‹'),
    h('button',{class:'phpos',onclick:()=>{PHONE.view='list';phoneDraw()}},`${i+1} / ${n}`),
    h('button',{class:'phnav','aria-label':'다음 카드',disabled:i>=n-1,onclick:()=>zenGo(i+1)},'›'),
    h('span',{class:'sp'}),
    h('button',{class:'phnew phpri',onclick:()=>zenNew()},'＋ 새 카드'));
  el.append(card,foot,phSymBar());
  ZEN.dir=0;
}
function phSwipe(card){      // 좌우로 밀면 이전 · 다음 카드
  let x0=0,y0=0,t0=0;
  card.addEventListener('touchstart',e=>{const t=e.touches[0];x0=t.clientX;y0=t.clientY;t0=Date.now()},{passive:true});
  card.addEventListener('touchend',e=>{const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;
    if(Date.now()-t0<600&&Math.abs(dx)>70&&Math.abs(dy)<50)zenGo(ZEN.i+(dx<0?1:-1))},{passive:true});
}
/* 기호 줄: 누르면 커서 자리에 (괄호는 한 쌍을 넣고 가운데로) · 쓰는 칸에서 손을 떼지 않게 누르는 순간 넣음 */
function phSymBar(){
  return h('div',{class:'phsym',role:'toolbar','aria-label':'자주 쓰는 기호'},...PH_SYMS.map(([a,b,label])=>h('button',{'aria-label':label||a+(b||''),
    onpointerdown:e=>{e.preventDefault();phInsert(a,b||'')},onclick:e=>e.preventDefault()},label||a+(b||''))));
}
function phInsert(a,b){
  const ta=PHONE&&PHONE.ta;if(!ta)return;
  const s=ta.selectionStart,e=ta.selectionEnd,v=ta.value;
  if(a==='---'){      // 구분선은 줄 하나를 차지: 앞뒤로 줄을 바꿔 넣고 그 아래에서 계속
    const pre=s>0&&v[s-1]!=='\n'?'\n':'',post=v[e]==='\n'?'':'\n';
    ta.setRangeText(pre+ZDIV+post,s,e,'end');
  }else{
    const mid=v.slice(s,e);ta.setRangeText(a+mid+b,s,e,'end');
    if(b&&!mid)ta.setSelectionRange(s+a.length,s+a.length);
  }
  ta.dispatchEvent(new Event('input'));ta.focus();
}
function phListView(list){      // 카드 목록: 첫 줄만 · 누르면 그 카드로
  const rows=list.map((c,i)=>{const U=zUnit(c.id),first=((c.text||'').split('\n').find(l=>l.trim())||'(빈 카드)').trim();
    return h('button',{class:'phli'+(i===ZEN.i?' sel':''),onclick:()=>{PHONE.view='write';ZEN.dir=0;zenGo(i);if(i===ZEN.i)phoneDraw()}},
      h('i',{style:`background:${cardColor(c)}`}),h('span',{class:'phlt'},first),U.length>1?h('small',{},`${U.length}장`):null,c.star?h('b',{},'★'):null)});
  return h('div',{class:'phlistv'},
    h('div',{class:'phlh'},h('b',{},`카드 ${list.length}장`),h('span',{class:'sp'}),h('button',{onclick:()=>{PHONE.view='write';phoneDraw()}},'닫기')),
    h('div',{class:'phls'},...(rows.length?rows:[h('p',{class:'muted'},'아직 카드가 없어요')])),
    h('div',{class:'phfoot'},h('span',{class:'sp'}),h('button',{class:'phnew phpri',onclick:()=>{PHONE.view='write';zenNew()}},'＋ 새 카드')));
}

/* ---------- 아래에서 올라오는 목록 ---------- */
function phSheetClose(){if(PHONE&&PHONE.sheet){PHONE.sheet.remove();PHONE.sheet=null}}
function phSheet(title,body){
  phSheetClose();
  const wrap=h('div',{class:'phsheetw'},h('div',{class:'phsbg',onclick:phSheetClose}),h('div',{class:'phsheet',role:'dialog','aria-label':title},h('div',{class:'phgrip'}),h('div',{class:'phst'},title),...body));
  PHONE.sheet=wrap;document.body.append(wrap);
}
const phRow=({label,sub,dot,on,fn,cls})=>h('button',{class:'phrow'+(on?' sel':'')+(cls?' '+cls:''),onclick:()=>{phSheetClose();fn()}},
  dot?h('i',{style:`background:${dot}`}):null,h('span',{class:'phl'},label),sub!=null?h('small',{},sub):null,on?h('b',{},'✓'):null);
function phWorkSheet(){
  if(!Repo.novels||!LIB)return;
  const act=LIB.novels.filter(n=>!n.archived).sort((a,b)=>(b.updated||0)-(a.updated||0));
  phSheet('작품',[h('div',{class:'phrows'},...act.map(n=>phRow({label:n.name,sub:shortDate(n.updated),on:n.id===LIB.current,fn:()=>{if(n.id===LIB.current)return;switchNovel(n.id);ZEN=null;phoneZen(phoneDefaultKey())}})))]);
}
function phEntSheet(){
  const row=e=>phRow({label:e.name,dot:e.color,sub:phCount(e.id)+'장',on:ZEN.key===e.id,fn:()=>{PHONE.view='write';phoneZen(e.id)}});
  const add=kind=>h('button',{class:'phrow phadd',onclick:async()=>{phSheetClose();await phNewEnt(kind)}},'＋ ',kind==='setting'?'새 설정':'새 인물');
  phSheet('어디에 쓸까요',[h('div',{class:'phrows'},
    h('div',{class:'phsec'},'인물'),...phEnts().map(row),add('char'),
    h('div',{class:'phsec'},'설정'),...phSets().map(row),add('setting'),
    h('div',{class:'phsec'},'그 밖에'),phRow({label:'미분류',dot:'var(--sub)',sub:phCount('none')+'장',on:ZEN.key==='none',fn:()=>{PHONE.view='write';phoneZen('none')}}))]);
}
async function phNewEnt(kind){
  const name=((await askText(kind==='setting'?'새 설정 이름':'새 인물 이름',''))||'').trim();if(!name)return;
  let id=null;
  act(()=>{const c=kind==='setting'?newSetting(name):newChar(name,PAL[S.characters.length%PAL.length]);S.characters.push(c);id=c.id;autoLinkAll()});
  PHONE.view='write';phoneZen(id);toast(`‘${name}’을(를) 만들었어요`);
}
function phKindSheet(c){
  phSheet('분류',[h('div',{class:'phrows'},...S.kinds.map(k=>phRow({label:k.name,dot:k.colorMode==='random'?RANDOM_BG:k.color,on:k.id===c.kind,fn:()=>{edit(()=>{c.kind=k.id});phoneDraw()}})))]);
}
function phMenu(){
  const C=window.appShell&&appShell.sync&&appShell.sync.cloud,info=C?C.info():null;
  phSheet('메뉴',[h('div',{class:'phrows'},
    phRow({label:'카드 목록',fn:()=>{PHONE.view='list';phoneDraw()}}),
    phRow({label:'랜덤 카드',sub:'아무 카드나 하나 꺼내 보기',fn:()=>{PHONE.view='write';zenRandom()}}),
    info&&info.user?phRow({label:'지금 맞추기',sub:'마지막 동기화 '+agoText(info.last),fn:async()=>{flushWork();const r=await appShell.sync.now();onSyncResult({...r,manual:true})}}):null,
    phRow({label:'PC 화면으로 보기',sub:'구상 · 타임라인 · 위키',fn:phoneStop}),
    info&&info.user?phRow({label:'로그아웃',sub:info.user.email,cls:'warn',fn:cloudSignOut}):null)]);
}
