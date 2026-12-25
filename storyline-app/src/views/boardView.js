/* ---------- 가운데: 코르크보드 그리기 · 전체 보기 배치 · 정리 ---------- */
let BOARD_RO=null;
/* 보드 판을 버리지 않고 이어 씀: 같은 보드를 다시 그릴 때는 달라진 카드만 새로 만듦 (카드가 많은 작품에서 하나만 고쳐도 전부 다시 만들어 느리던 것)
   BV.k: 이 값이 달라지면 판째 새로 · el._sig: 카드 한 장이 그려질 때 쓴 값 전부 (kcard 가 새 값을 쓰게 되면 boardSig 에도 넣을 것) */
let BV=null;
const boardKey=()=>{const s=S.settings;return [UI.mode,UI.sel,s.hlStyle,s.bubbleLv,s.bubbleShape,s.noteFull,s.font,s.family,LIB&&LIB.current].join('|')};
const boardKeep=()=>BV&&BV.view.isConnected&&midView().id==='board'&&BV.k===boardKey()&&!(useMode()==='used'&&!UI.usedAsBoard&&!plainBoard(UI.sel))?BV.view:null;
function boardSigs(){      // 한 번 그릴 때 한 번만 셈하는 공통 값 → 카드마다 값
  const s=S.settings,N=(wkNameRe(),WKNSIG),all=S.characters.length,kd=new Map(S.kinds.map(k=>[k.id,`${k.name}|${k.color}|${k.shape}`])),pre=`${N}|${s.noteShape}|${s.pinColor}`;
  return {pre,of:c=>{const e=eff(c),pl=episodeOf(c.id);return `${JSON.stringify(c)}|${kd.get(c.kind)}|${pl?pl.i:''}|${e.map(id=>{const x=charById(id);return id+x.name+x.color}).join()}|${e.length<all}|${graveLeft(c)}|${nearOf(c)}`}};
}
// 빈 곳을 끌면 화면 이동(무한 패닝), 휠/트랙패드 스크롤도 이동, Ctrl(⌘)+휠은 확대·축소 · 판을 만들 때 한 번만 검
function bindBoardView(view,world,key){
  view.addEventListener('pointerdown',e=>{
    if(e.target!==view&&e.target!==world)return;if(e.button!==0&&e.button!==1)return;
    if(e.button===0&&e.pointerType!=='touch'&&(e.shiftKey||modKey(e)))return marquee(view,e);      // ⇧ · ⌘ + 끌기: 네모로 여러 장 고르기
    document.querySelectorAll('.kcard.editing .ktext').forEach(t=>t.blur());clearPinFocus();selectCard(null);
    const v=getView(key),sx=e.clientX,sy=e.clientY,ox=v.x,oy=v.y;view.classList.add('panning');view.setPointerCapture(e.pointerId);
    view._pan={id:e.pointerId,x:e.clientX,y:e.clientY};
    const mv=ev=>{if(ev.pointerId!==e.pointerId)return;view._pan&&(view._pan.x=ev.clientX,view._pan.y=ev.clientY);if(view._pinch)return;v.x=ox+ev.clientX-sx;v.y=oy+ev.clientY-sy;applyView()};
    const up=ev=>{view.classList.remove('panning');view.removeEventListener('pointermove',mv);view._pan=null;saveUIP();
      if(ev&&ev.type==='pointerup'&&e.button===0&&MSEL.size&&Math.hypot(ev.clientX-sx,ev.clientY-sy)<4)msClear()};      // 빈 곳을 한 번 누르면 여러 장 선택도 풂 (끌어서 화면을 옮길 때는 그대로)
    view.addEventListener('pointermove',mv);view.addEventListener('pointerup',up,{once:true});view.addEventListener('pointercancel',up,{once:true});
  });
  // 터치: 빈 곳을 한 손가락으로 끌다가 두 번째 손가락을 대면 벌리고 오므려 확대 · 축소 (아이패드 · 터치 화면)
  view.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'||!view._pan||view._pinch||e.pointerId===view._pan.id)return;
    e.stopPropagation();e.preventDefault();view.setPointerCapture(e.pointerId);
    const r=view.getBoundingClientRect(),v=getView(key),P=new Map([[view._pan.id,{x:view._pan.x,y:view._pan.y}],[e.pointerId,{x:e.clientX,y:e.clientY}]]);
    const geo=()=>{const [a,b]=[...P.values()];return {d:Math.max(10,Math.hypot(a.x-b.x,a.y-b.y)),cx:(a.x+b.x)/2-r.left,cy:(a.y+b.y)/2-r.top}};
    const g0=geo(),k0=v.k,wx=(g0.cx-v.x)/k0,wy=(g0.cy-v.y)/k0;      // 처음 두 손가락 가운데에 있던 보드 위 점이 계속 손가락 가운데에 오게
    view._pinch=true;cancelAnimationFrame(AV.raf);
    const mv=ev=>{if(!P.has(ev.pointerId))return;P.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});const g=geo();
      v.k=clampK(k0*g.d/g0.d);v.x=g.cx-wx*v.k;v.y=g.cy-wy*v.k;applyView()};
    const end=ev=>{if(!P.has(ev.pointerId))return;view._pinch=false;view.removeEventListener('pointermove',mv);view.removeEventListener('pointerup',end);view.removeEventListener('pointercancel',end);saveUIP()};
    view.addEventListener('pointermove',mv);view.addEventListener('pointerup',end);view.addEventListener('pointercancel',end);
  },true);
  view.addEventListener('dblclick',e=>{
    if(e.target!==view&&e.target!==world)return;
    if(UI.mode==='all'||key==='grave')return;      // 전체 보기는 보기 전용 · 무덤에는 새로 만들지 않음
    const r=view.getBoundingClientRect(),v=getView(key);
    if(e.shiftKey)return addLabel(key,(e.clientX-r.left-v.x)/v.k-20,(e.clientY-r.top-v.y)/v.k-12);      // ⇧ + 더블클릭: 이름표 글자
    addBoardCard(defKindFor(key),(e.clientX-r.left-v.x)/v.k,(e.clientY-r.top-v.y)/v.k);
  });
  view.addEventListener('wheel',e=>{
    e.preventDefault();const r=view.getBoundingClientRect();
    if(e.ctrlKey||e.metaKey)zoomAt(e.clientX-r.left,e.clientY-r.top,wheelZoom(e));
    else{cancelAnimationFrame(AV.raf);const v=getView(key);v.x-=e.deltaX;v.y-=e.deltaY;applyView();clearTimeout(zoomAt.t);zoomAt.t=setTimeout(saveUIP,300)}
  },{passive:false});
  view.addEventListener('dragover',e=>{if(DRAG){e.preventDefault();view.classList.add('over');
    if(UI.mode!=='all'){const w=world,r=view.getBoundingClientRect(),v=getView(key),wx=(e.clientX-r.left-v.x)/v.k,wy=(e.clientY-r.top-v.y)/v.k,cw=noteW();
      let g=w.querySelector('.bghost');if(!g){g=h('div',{class:'bghost'},'여기에 놓여요');w.append(g)}
      g.style.width=cw+'px';g.style.height=Math.max(CH-30,noteMinH())+'px';g.style.left=Math.round(wx-cw/2)+'px';g.style.top=Math.round(wy-20)+'px'}}});
  view.addEventListener('dragleave',e=>{if(!view.contains(e.relatedTarget)){view.classList.remove('over');view.querySelectorAll('.bghost').forEach(x=>x.remove())}});
  view.addEventListener('drop',e=>{
    e.preventDefault();view.classList.remove('over');if(!DRAG)return;
    const card=cardById(DRAG.id);DRAG=null;if(!card)return;
    const r=view.getBoundingClientRect(),v=getView(key),wx=(e.clientX-r.left-v.x)/v.k,wy=(e.clientY-r.top-v.y)/v.k;
    if(key==='work')return toast('작품 노트에는 아이디어만 둘 수 있어요 — 새로 적거나 붙여넣어 주세요');
    if(key==='none'&&eff(card).length)return toast('이미 인물에 연결된 카드예요. 인물 보드로 옮겨 주세요');
    if(key==='grave'){if(!card.discarded){buryCards([card.id]);toast('무덤으로 보냈어요',{undo:true})}return}      // 무덤 보드에 놓으면 무덤으로
    act(()=>{if(key!=='none'&&key!=='all'&&!eff(card).includes(key)){card.chars.push(key);card.offChars=card.offChars.filter(x=>x!==key)}
      const B=boardMap(key),old=B[card.id]||{};B[card.id]={x:Math.round(wx-(old.w||noteW())/2),y:Math.round(wy-20),w:old.w||noteW(),h:old.h||CH,z:++S.z}});
  });
}
function renderBoard(m){
  const key=UI.sel,c=charById(key),cards=boardCards(key),hidden=usedHidden(key);if(key==='work')ideaPlace(cards);
  const name=key==='all'?'전체 코르크보드':(key==='none'?'미분류':key==='grave'?'무덤':key==='work'?'작품 노트':(c?c.name:''));
  const uf=useMode(),asList=uf==='used'&&!UI.usedAsBoard&&!plainBoard(key);      // 사용 카드는 정리 목록으로 (가볍고 한눈에)
  const kept=boardKeep(),view=kept||h('div',{class:'bview'+(asList?' ulistview':'')}),world=kept?view.firstChild:h('div',{class:'bworld'});
  view.classList.toggle('lite',cards.length>80);view.classList.toggle('bdef',!!UI.bdef&&!asList);view.classList.remove('over');
  if(kept)[...view.children].forEach(x=>{if(x!==world&&x!==BV.mm)x.remove()});else{view.append(world);m.append(view)}
  // 왼쪽 위: 보드 이름 · 장수 (목표 알약도 여기에)
  const RO=UI.mode==='all',GR=key==='grave',WK=key==='work',on=kindsOn();      // GR: 무덤 보드 (새로 만들지 않음)
  const bhead=UI.mode==='story'&&c?frProfile(c,boardCount(key,cards.length,hidden),key):h('div',{class:'bhead'},WK?sheetIb(null):null,h('b',{},name),boardCount(key,cards.length,hidden),RO?h('span',{class:'robadge',title:'전체 보기는 모아 보기 전용이에요. 만들기 · 고치기는 인물 보드에서 해요 (포스트잇의 ‘보드’ 단추로 이동)'},'보기 전용'):null,
    GR&&cards.length?h('button',{class:'quiet gvall',title:'무덤 카드를 모두 오른쪽 목록으로 (타이머는 처음부터)',onclick:()=>reviveCards(cards.map(x=>x.id))},'모두 되살리기'):null);
  const mm=kept?BV.mm:h('div',{class:'minimap'}),put=x=>{if(mm.parentNode===view)view.insertBefore(x,mm);else view.append(x)};
  put(bhead);
  // 맨 위 줄의 도구 (새 카드 · 집중 · 배치 · 배율 · 더 보기 / 거르기 · 시트 · 목록)
  const pop=(b,items)=>popMenu(b,items);
  const ARR=[['fit','frame','맞춤','모두 한눈에','⌥F',()=>fitView(key,true)],['tidy','grid','정리','격자로 가지런히','⌥T',tidyBoard],['random','shuffle','랜덤','중앙 근처에 흩기','⌥R',()=>scatterBoard('random')],['spread','spread','스프레드','겹치지 않게 펼치기','⌥S',()=>scatterBoard('spread')]];
  const arr=ARR.find(a=>a[0]===UIP.arr)||ARR[0],runArr=a=>{const n=boardCards(key).filter(c=>!c.pin).length;a[5]();if(a[0]!=='fit'&&n&&!RO)toast(`${a[2]}: 카드 ${n}장을 옮겼어요`,{undo:true})};      // 처음 단추는 카드를 안 옮기는 '맞춤'
  // 늘 보이는 건 새 카드 · 집중 · 배치 하나 · 배율, 가끔 쓰는 건 ⋯ 안에
  const step=k=>{const {W,H}=viewSize();zoomAt(W/2,H/2,k)};
  const cut=!GR&&!RO&&!WK?useSplit(key):null,eyeItems=()=>[...(cut?[{title:'보드에 보일 카드'},...[['unused',`안 쓴 카드 ${cut.un}장`,'⌥2'],['used',`쓴 카드 ${cut.us}장`,'⌥3'],['all','전체','⌥1']].map(([k,n,hint])=>({label:n,hint,on:useMode()===k,fn:()=>setSetting('useFilter',k)})),'sep']:[]),
      {label:GR?'무덤 닫기':'무덤 보기',hint:'⌥4',fn:()=>setSel(GR?firstEntity():'grave')},
      ...(GR?[]:['sep',{label:'핀 꽂은 카드는 썼어도 계속 보이기',on:!!S.settings.pinAlways,keep:true,fn:()=>setSetting('pinAlways',!S.settings.pinAlways)}]),
      'sep',{title:'분류 (여러 개 함께)'},...S.kinds.map(k=>({label:k.name,sw:k.colorMode==='random'?RANDOM_BG:k.color,on:!kindsOn().length||kindsOn().includes(k.id),keep:true,fn:()=>toggleKind(k.id)}))];
  const lookItems=()=>[
      {title:'배경 색'},...BOARDS.map(b=>({label:b[1],sw:b[2]||'var(--board)',on:(S.settings.boardBg||'')===b[0],fn:()=>setSetting('boardBg',b[0])})),
      'sep',{title:'배경 무늬'},...PATS.map(([k,n])=>({label:n,on:(S.settings.boardPat||'plain')===k,fn:()=>setSetting('boardPat',k)})),
      'sep',{label:'핀 줄 보이기',on:S.settings.showStrings!==false,fn:()=>setSetting('showStrings',S.settings.showStrings===false)},
      'sep',{title:'말(따옴표 · 대괄호) 표시'},{label:'끄기',on:(S.settings.hlStyle||DEF_HL)==='off',fn:()=>setSetting('hlStyle','off')},{label:'음각 (안으로 눌린 느낌)',on:(S.settings.hlStyle||DEF_HL)==='inset',fn:()=>setSetting('hlStyle','inset')},{label:'양각 (튀어나온 느낌)',on:(S.settings.hlStyle||DEF_HL)==='raised',fn:()=>setSetting('hlStyle','raised')},{label:'말풍선',on:(S.settings.hlStyle||DEF_HL)==='bubble',fn:()=>setSetting('hlStyle','bubble')},
      'sep',
      {label:'미니맵 항상 보기',on:!!UIP.mm,fn:()=>{UIP.mm=!UIP.mm;saveUIP();renderMid()}}];
  const newItems=()=>[{title:'새 카드'},...S.kinds.map(k=>({label:k.name,sw:k.colorMode==='random'?RANDOM_BG:k.color,hint:k.key?hk(k.key):'',fn:()=>addBoardCard(k.id)}))];
  const arrB=asList?null:ib('chevD','다른 배치',{pop:true,cls:'dk-more',desc:'정리 · 랜덤 · 스프레드 · 확대',fn:()=>pop(arrB,[{title:'배치 (고른 것이 단추로 남아요)'},...ARR.map(a=>({label:`${a[2]} — ${a[3]}`,hint:a[4],on:a===arr,fn:()=>{UIP.arr=a[0];saveUIP();runArr(a);renderMid()}})),
      'sep',{label:'확대',keep:true,fn:()=>step(1.28)},{label:'축소',keep:true,fn:()=>step(.78)},{label:'처음 자리로',hint:'Home',fn:()=>goOrigin(key)}])});
  const kn=on.map(id=>kindOf(id).name).join(', '),state=[!cut||uf==='unused'?'':uf==='used'?'쓴 카드':'전체',kn].filter(Boolean).join(' · ');
  setTools([
    RO||GR?null:ib('plus',WK?'새 아이디어':'새 카드',{key:'⌘N',desc:`${kindOf(defKindFor(key)).name} 한 장 · 우클릭하면 분류를 골라서`,cls:'dk-new',fn:()=>newNoteShortcut(),at:{oncontextmenu:e=>{e.preventDefault();pop(e.currentTarget,newItems())}}}),
    RO||GR||asList?null:ib('label','이름표 넣기',{key:'⇧ 두 번 클릭',desc:'보드 빈자리에 글자만',cls:'dk-label',fn:()=>addLabelHere()}),
    RO||GR||WK?null:ib('zen','집중 모드',{key:'⌥Z',desc:'포스트잇 한 장씩 크게',cls:'dk-zen',fn:()=>zenOpen()})],
    asList?[ib('grid','보드로 보기',{desc:'포스트잇을 보드에 펼쳐서 (카드가 많으면 느려질 수 있어요)',fn:()=>{UI.usedAsBoard=true;renderMid()}})]:[
      ib(arr[1],arr[2],{key:arr[4],desc:arr[3],cls:'dk-arr',fn:()=>runArr(arr)}),arrB,
      ib(null,'눌러서 100%로',{key:'⌘0',cls:'zlbl',text:'100%',at:{id:'zoomlbl'},fn:()=>step(1/getView(key).k)}),
      uf==='used'&&UI.usedAsBoard?ib('list','목록으로 보기',{desc:'화별 정리 목록으로',fn:()=>{UI.usedAsBoard=false;renderMid()}}):null],
    [asList?null:ib('brush','꾸미기',{pop:true,cls:'dk-look',desc:'배경 · 무늬 · 줄 · 말 표시',fn:b=>pop(b,lookItems())}),
      WK?null:filterIb(state,eyeItems,{desc:'안 쓴 · 쓴 카드 · 분류'}),poolTb()]);
  if(uf==='all'&&cards.length>300){const nu=cards.filter(c=>episodeOf(c.id)).length;if(nu>150)bhead.append(h('button',{class:'quiet ulhint',title:'이미 쓴 카드는 화별 목록으로 보면 훨씬 빨라요',onclick:()=>setSetting('useFilter','used')},`쓴 카드 ${nu}장 · 목록으로 보기`))}
  if(asList){BV=null;if(BOARD_RO){BOARD_RO.disconnect();BOARD_RO=null}renderUsedList(view,cards,key,RO);return}
  const strings=kept?BV.strings:document.createElementNS('http://www.w3.org/2000/svg','svg');
  {const sg=boardSigs(),old=kept&&BV.pre===sg.pre?BV.els:new Map(),els=new Map(),fresh=[],B=boardMap(key);
   let orig=kept?world.firstChild:null;if(!orig){orig=h('div',{class:'orig',title:'원점 (처음 중앙점)'});world.append(orig)}
   const plan=cards.map(card=>{const sig=sg.of(card),el=old.get(card.id);
     return [card,sig,el&&el._card===card&&el._pos===B[card.id]&&el._sig===sig&&!el.classList.contains('editing')?el:null]});
   const live=new Set(plan.map(x=>x[2]));live.add(orig);[...world.children].forEach(x=>{if(!live.has(x))x.remove()});
   let at=orig.nextSibling;
   plan.forEach(([card,sig,el])=>{
     if(el){el.classList.toggle('selc',SELCARD===card.id);el.classList.toggle('msel',MSEL.has(card.id));el._place()}
     else{el=kcard(card,'board',{key});el._card=card;el._sig=sig;fresh.push(el)}
     if(el===at)at=at.nextSibling;else world.insertBefore(el,at);
     els.set(card.id,el)});
   BV={k:boardKey(),view,mm,strings,els,fresh,cards,pre:sg.pre,col:cards.map(cardColor).join()}}
  boardLabels(world,key);      // 빈 곳의 이름표 글자 (features/labels.js)
  if(!kept){strings.setAttribute('class','strings');strings.setAttribute('width','1');strings.setAttribute('height','1');
  // 줄을 누르면 이 줄만의 색을 고르거나 끊을 수 있음
  strings.addEventListener('click',e=>{
    const id=e.target.dataset&&e.target.dataset.lid,l=id&&S.links.find(x=>x.id===id);if(!l)return;
    const anchor=h('div',{style:`position:fixed;left:${e.clientX}px;top:${e.clientY}px;width:1px;height:1px`});document.body.append(anchor);
    popMenu(anchor,[{title:'이 줄 색'},...STRING_COLORS.map(([c,n])=>({label:n,sw:c,on:(l.color||S.settings.stringColor||'#c8412b')===c,fn:()=>act(()=>{l.color=c})})),{label:'기본 색으로',fn:()=>act(()=>{delete l.color})},'sep',{label:'줄 끊기',fn:()=>act(()=>{S.links=S.links.filter(x=>x.id!==id)})}]);
    anchor.remove();
  })}
  world.append(strings);
  if(!cards.length)put(h('div',{class:'bempty'},key==='grave'?'무덤이 비었어요.':key==='none'?'미분류 카드가 없어요.':WK?'아직 아이디어가 없어요.':(key==='all'?'아직 포스트잇이 없어요.':'아직 카드가 없어요.'),h('br'),GR?'화나 보관 칸에 안 넣고 기한이 지난 카드 · 폐기한 카드가 여기 모여요.':UI.mode==='all'?'구상에서 인물 · 설정 보드에 붙인 포스트잇이 모두 여기 한눈에 모여요. (보기 전용)':'빈 곳을 더블클릭하거나 ⌘N'+(WK?'으로 새 아이디어를 적어요.':', 또는 오른쪽 목록의 카드를 끌어다 놓으세요.'),h('br'),UI.mode==='all'||GR?null:h('button',{class:'on',style:'pointer-events:auto;margin-top:12px',onclick:()=>newNoteShortcut()},'새 카드')));
  if(!kept){view.append(mm);bindMinimap(mm)}
  view.classList.toggle('ro',UI.mode==='all');
  if(!kept)bindBoardView(view,world,key);
  requestAnimationFrame(()=>{
    if(!view.isConnected)return;
    if(!cards.length){const v=getView(key),{W,H}=viewSize();v.x=W/2;v.y=H/2;v.k=1;v.fit=false;applyView();return}      // 포스트잇이 하나도 없으면 화면 중앙(원점)에 맞춤
    if(UI.mode==='all'){const sig=cards.map(c=>c.id).sort().join(',');if(!UIP.allArr&&UIP.allSig!==sig){reflowAll();getView(key).fit=true}}      // 직접 배치해 둔 게 아니면, 카드가 바뀐 때만 자동 정렬
    const v=getView(key),{W,H}=viewSize();if(v.fit||v.fsig===viewSig(v)&&(Math.abs(v.fw-W)>2||Math.abs(v.fh-H)>2))fitView(key);else{if(FITAUTO&&FITAUTO.key!==key)FITAUTO=null;applyView()}applyPinFocus()});
  if(kept)return;
  if(BOARD_RO){BOARD_RO.disconnect();BOARD_RO=null}      // 앞 보드의 감시는 끊음 (보드를 다시 그릴 때마다 쌓이지 않게)
  if(window.ResizeObserver&&!asList){let t=0;BOARD_RO=new ResizeObserver(es=>{const r=es[es.length-1].contentRect;if(!view._rs){view._rs={w:r.width,h:r.height};return}clearTimeout(t);t=setTimeout(()=>refitOnResize(key,view,r.width,r.height),60)}).observe(view)}      // 처음 크기는 바로 기억 (그 뒤 바뀌면 다시 맞춤)
}
/* 전체 보기: 화면 비율에 맞춰 가운데를 중심으로 꽉 차게 가지런히 (서로 가리지 않음).
   처음 열 때 · 카드가 늘거나 줄었을 때만 자동으로 하고, 배치 버튼으로 직접 흩어 놓은 뒤에는 그대로 둠 */
function reflowAll(){
  const els=[...document.querySelectorAll('.bview .kcard.board')],B=S.allBoard,w=noteW(),gap=24;if(!els.length)return;
  const {W,H}=viewSize(),items=els.map(e=>({e,id:e.dataset.id,h:e.offsetHeight||CH,c:(cardById(e.dataset.id)||{}).created||0})).sort((a,b)=>a.c-b.c);
  const asp=W/Math.max(1,H),total=items.reduce((a,i)=>a+i.h+gap,0);
  let best=1,bs=1e9;      // 열 수: 전체 모양이 화면 비율에 가장 가깝게
  for(let n=1;n<=Math.min(14,items.length);n++){const ww=n*(w+gap)-gap,hh=total/n,sc=Math.abs(Math.log((ww/hh)/asp));if(sc<bs){bs=sc;best=n}}
  const n=best,colH=Array(n).fill(0),pos=[];
  items.forEach(it=>{let k=0;for(let j=1;j<n;j++)if(colH[j]<colH[k]-.5)k=j;pos.push([it,k,colH[k]]);colH[k]+=it.h+gap});
  const ww=n*(w+gap)-gap,hh=Math.max(...colH)-gap,ox=-ww/2,oy=-hh/2;      // 가운데(원점)가 전체의 한가운데
  pos.forEach(([it,k,y])=>{const x=ox+k*(w+gap),yy=oy+y;
    B[it.id]=Object.assign(B[it.id]||{},{x:Math.round(x),y:Math.round(yy),w,h:it.h,r:0});it.e.style.left=Math.round(x)+'px';it.e.style.top=Math.round(yy)+'px';it.e.style.width=w+'px';it.e.style.setProperty('--rot','0deg')});
  UIP.allSig=items.map(i=>i.id).sort().join(',');UIP.allArr=false;saveUIP();
}
/* 이 보드의 안 쓴 · 쓴 카드 수 (쓴 것 = 화 · 보관 칸에 넣은 것) */
function useSplit(key){const all=cardsOf(key).filter(c=>kindOk(c)&&!c.discarded&&!c.filed),us=all.filter(c=>episodeOf(c.id)||shelfOf(c.id)).length;return {us,un:all.length-us}}
/* 보드 머리의 장수: 글자로만 알림. 무엇을 볼지는 맨 위 줄의 거르기에서 (⌥1 · 2 · 3) */
function boardCount(key,shown,hidden){
  if(key==='work')return h('span',{class:'cnt muted'},shown?`아이디어 ${shown}장`:'');
  if(key==='grave'||UI.mode==='all')return h('span',{class:'cnt muted'},`${shown}장${hidden?` · 화에 쓴 ${hidden}장 숨김`:''}`);      // 무덤 · 전체 보기
  const {us,un}=useSplit(key),m=useMode();
  return h('span',{class:'cnt muted'},m==='used'?`쓴 카드 ${us}장`:m==='all'?`${us+un}장`:`안 쓴 카드 ${un}장`);
}
const sheetIb=c=>paneIb('sheet',c&&c.kind!=='setting'?'person':'note',c&&c.kind==='setting'?'설정 노트':c?'인물 시트':'작품 노트');
/* 네모 끌기로 여러 장 고르기: 네모에 걸친 포스트잇을 고른 카드(MSEL)에 더함 → 아래 막대에서 한꺼번에 · 고른 카드 중 하나를 끌면 같이 움직임 */
function marquee(view,e){
  e.preventDefault();document.querySelectorAll('.kcard.editing .ktext').forEach(t=>t.blur());selectCard(null);
  const r0=view.getBoundingClientRect(),sx=e.clientX,sy=e.clientY,box=h('div',{class:'marq'});view.append(box);view.setPointerCapture(e.pointerId);
  const els=[...view.querySelectorAll('.kcard.board[data-id]')].map(el=>({el,r:el.getBoundingClientRect()}));
  let hit=[];
  const mv=ev=>{if(ev.pointerId!==e.pointerId)return;
    const x0=Math.min(sx,ev.clientX),x1=Math.max(sx,ev.clientX),y0=Math.min(sy,ev.clientY),y1=Math.max(sy,ev.clientY);
    Object.assign(box.style,{left:x0-r0.left+'px',top:y0-r0.top+'px',width:x1-x0+'px',height:y1-y0+'px'});
    hit=x1-x0<4&&y1-y0<4?[]:els.filter(({r})=>r.left<x1&&r.right>x0&&r.top<y1&&r.bottom>y0).map(o=>o.el);
    els.forEach(({el})=>el.classList.toggle('mpre',hit.includes(el)))};
  const up=ev=>{if(ev.pointerId!==e.pointerId)return;view.removeEventListener('pointermove',mv);view.removeEventListener('pointerup',up);view.removeEventListener('pointercancel',up);
    box.remove();els.forEach(({el})=>el.classList.remove('mpre'));
    if(ev.type==='pointercancel'||!hit.length)return;
    hit.forEach(el=>MSEL.add(el.dataset.id));
    document.querySelectorAll('.kcard[data-id]').forEach(x=>x.classList.toggle('msel',MSEL.has(x.dataset.id)));msRender()};
  view.addEventListener('pointermove',mv);view.addEventListener('pointerup',up);view.addEventListener('pointercancel',up);
}
/* 예전 아이디어(자리 정보가 없는 것)는 처음 열 때 세 줄로 가지런히 · 그 뒤로는 놓은 자리 그대로 */
function ideaPlace(cs){
  const B=boardMap('work');if(cs.length<2||cs.some(c=>B[c.id]))return;
  const w=noteW(),n=Math.min(3,cs.length),y=Array(n).fill(0);
  cs.forEach(c=>{const k=y.indexOf(Math.min(...y)),ht=52+30*(c.text||'').split('\n').reduce((a,l)=>a+Math.floor(l.length/19),0);
    B[c.id]={x:Math.round((k-n/2)*(w+28)),y:y[k],w,h:ht,mh:noteMinH(),r:0,z:++S.z};y[k]+=Math.max(ht,noteMinH())+28});
}
function addBoardCard(kindId,wx,wy){
  if(UI.mode==='all')return toast('전체 보기에서는 만들 수 없어요 — 인물 보드나 오른쪽 목록에서 만들어 주세요');
  if(UI.sel==='grave')return toast('무덤에는 새로 만들 수 없어요 — 인물 보드나 오른쪽 목록에서 만들어 주세요');
  if(UI.sel!=='work')ensureKindVisible(kindId);
  if(S.settings.useFilter==='used'&&UI.sel!=='work'){S.settings.useFilter='all';toast('새 카드가 보이게 보기를 “전체”로 바꿨어요')}      // 새 카드는 아직 화에 안 쓴 것이라 '사용'만 보면 만들자마자 사라짐
  const key=UI.sel,v=getView(key),{W,H}=viewSize(),w=noteW();
  let moveTo=null;
  act(()=>{const card=newCard(kindId,'');if(key==='work'){card.idea=true;delete card.clock;S.work.ideas.unshift(card)}else{if(key!=='none'&&key!=='all')card.chars.push(key);S.cards.unshift(card);poolJust(card.id)}
    let x,y;
    if(wx!=null){x=wx-w/2;y=wy-20}        // 더블클릭한 자리
    else{      // 지금 보고 있는 화면 안의 빈자리(중앙에 가장 가까운 곳)에 만들고, 빈자리가 없으면 화면 밖 가까운 빈자리에 만든 뒤 화면을 그쪽으로 옮김
      const hh=Math.max(CH,noteMinH()),gap=14,vx0=-v.x/v.k,vy0=-v.y/v.k,vx1=vx0+W/v.k,vy1=vy0+H/v.k,ccx=(vx0+vx1)/2,ccy=(vy0+vy1)/2;
      const R=rectsOf(key,card.id).filter(r=>r.x<vx1+w&&r.x+r.w>vx0-w&&r.y<vy1+hh&&r.y+(r.h||CH)>vy0-hh);      // 화면 근처 카드만
      const hit=(px,py)=>R.some(r=>px<r.x+r.w+gap&&px+w+gap>r.x&&py<r.y+(r.h||CH)+gap&&py+hh+gap>r.y);
      let best=null,bd=Infinity;
      const m=16,st=Math.max(12,Math.round(18/v.k));
      for(let py=vy0+m;py+hh<=vy1-m;py+=st)for(let px=vx0+m;px+w<=vx1-m;px+=st){
        const d=Math.hypot(px+w/2-ccx,py+hh/2-ccy);if(d>=bd||hit(px,py))continue;bd=d;best=[px,py]}
      if(best){x=best[0];y=best[1]}
      else{const sp=freeSpot(key,w,hh,ccx,ccy,card.id);x=sp.x;y=sp.y;moveTo=[x+w/2,y+hh/2]}
    }
    boardMap(key)[card.id]={x:Math.round(x),y:Math.round(y),w,h:Math.max(CH,noteMinH()),mh:noteMinH(),r:+(Math.random()*10-5).toFixed(1),z:++S.z};UI.focusCard=card.id});
  if(moveTo){const v2=getView(key);animateView(v2,W/2-moveTo[0]*v2.k,H/2-moveTo[1]*v2.k,v2.k)}      // (다시 그리는 동안 바뀐 최신 화면 값을 씀)
  //      // 화면 안에 자리가 없을 때만 새 카드 쪽으로 이동
}
const pinnedRects=key=>{const B=boardMap(key);return boardCards(key).filter(c=>c.pin&&B[c.id]).map(c=>B[c.id])};
const hitRect=(x,y,w,hh,R,m)=>R.some(r=>x<r.x+r.w+m&&x+w+m>r.x&&y<r.y+(r.h||CH)+m&&y+hh+m>r.y);
function tidyBoard(){
  if(UI.mode==='all'){reflowAll();save();scheduleMM();const v=getView('all');v.fit=true;fitView('all',true);return}      // 전체 보기의 정리: 화면에 꽉 차게
  const key=UI.sel,all=boardCards(key),cards=all.filter(c=>!c.pin),v=getView(key),{W}=viewSize(),w=noteW(),R=pinnedRects(key);
  if(!all.length)return toast('카드가 없어요');
  if(!cards.length)return toast('핀 꽂힌 포스트잇은 배치로는 움직이지 않아요');
  const limit=Math.max(W/v.k-80,w*2.2);
  const flow=(ox,oy,obst)=>{      // 줄바꿈하며 가지런히. 핀 꽂힌 카드를 만나면 그 오른쪽으로 비켜 감
    const out=[];let x=ox,y=oy,rowH=0,x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
    cards.forEach(c=>{const p=getPos(key,c.id);
      for(let g=0;g<400;g++){
        if(x>ox&&x+p.w>ox+limit){x=ox;y+=rowH+22;rowH=0}
        const hit=obst.find(r=>x<r.x+r.w+18&&x+p.w+18>r.x&&y<r.y+(r.h||CH)+18&&y+p.h+18>r.y);
        if(!hit)break;x=hit.x+hit.w+22;
      }
      out.push([p,x,y]);x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+p.w);y1=Math.max(y1,y+p.h);x+=p.w+22;rowH=Math.max(rowH,p.h)});
    return {out,w:x1-x0,h:y1-y0};
  };
  const place=()=>{const bb=flow(0,0,[]);flow(-bb.w/2,-bb.h/2,R).out.forEach(([p,x,y])=>{p.x=Math.round(x);p.y=Math.round(y);p.r=0})};      // 원점 기준
  act(()=>{place()});
  place();const B=boardMap(key);
  document.querySelectorAll('.kcard.board').forEach(el=>{const p=B[el.dataset.id];if(p){el.style.left=p.x+'px';el.style.top=p.y+'px';el.style.setProperty('--rot',(p.r||0)+'deg')}});
  save();scheduleMM();drawStrings();goOrigin(key);
}
// 보드의 원점(0,0)이 "처음 중앙점": 언제든 돌아올 수 있고, 배치는 항상 여기를 기준으로 시작
function goOrigin(key){const v=getView(key||UI.sel),{W,H}=viewSize();animateView(v,W/2,H/2,v.k)}
function scatterBoard(mode){
  if(UI.mode==='all')UIP.allArr=true;      // 직접 배치한 뒤에는 자동 정렬로 덮어쓰지 않음
  const key=UI.sel,all=boardCards(key),cards=all.filter(c=>!c.pin);
  if(!all.length)return toast('카드가 없어요');
  if(!cards.length)return toast('핀 꽂힌 포스트잇은 배치로는 움직이지 않아요');
  const v=getView(key),{W,H}=viewSize(),aspect=W/H,vw=W/v.k,vh=H/v.k,R=pinnedRects(key);
  const items=cards.map(c=>getPos(key,c.id)),n=items.length;
  const rnd=(a,b)=>a+Math.random()*(b-a),shuf=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  const mw=Math.max(...items.map(p=>p.w)),mh=Math.max(...items.map(p=>p.h));
  act(()=>{
    if(mode==='spread'){      // 칸을 넉넉히 잡고, 핀 꽂힌 카드와 겹치는 칸은 빼고, 일부 칸만 골라 살짝 흔들어 배치 (원점 기준)
      const cw0=mw*1.3+30,ch0=mh*1.3+30;let total=Math.ceil(n*1.25),cols=1,rows=1,f=1,cells=[];
      for(let tries=0;tries<10;tries++){
        cols=Math.max(1,Math.ceil(Math.sqrt(total*aspect*ch0/cw0)));rows=Math.ceil(total/cols);
        f=Math.max(.55,Math.min(1,vw*1.15/(cols*cw0),vh*1.15/(rows*ch0)));
        const cw=cw0*f,ch=ch0*f;cells=[];
        for(let i=0;i<cols*rows;i++){const cc=i%cols,rr=Math.floor(i/cols);if(!hitRect((cc-(cols-1)/2)*cw-cw/2,(rr-(rows-1)/2)*ch-ch/2,cw,ch,R,6))cells.push(i)}
        if(cells.length>=n)break;total=Math.ceil(total*1.35);
      }
      const cw=cw0*f,ch=ch0*f;
      shuf(cells).slice(0,n).forEach((cell,i)=>{
        const p=items[i],cc=cell%cols,rr=Math.floor(cell/cols),jx=Math.max(0,(cw-p.w)/2-8),jy=Math.max(0,(ch-p.h)/2-8);
        p.x=Math.round((cc-(cols-1)/2)*cw-p.w/2+rnd(-jx,jx));p.y=Math.round((rr-(rows-1)/2)*ch-p.h/2+rnd(-jy,jy));
        p.r=+rnd(-3.5,3.5).toFixed(1);p.z=++S.z});
    }else{      // 랜덤: 원점 근처 영역에 무작위로 (핀 꽂힌 카드 자리는 피함)
      const rw=Math.min(Math.sqrt(n*mw*mh*1.1*aspect),vw*1.15),rh=Math.min(rw/aspect,vh*1.15);
      items.forEach(p=>{let x=0,y=0;for(let t=0;t<40;t++){x=Math.round(rnd(-rw/2,rw/2)-p.w/2);y=Math.round(rnd(-rh/2,rh/2)-p.h/2);if(!hitRect(x,y,p.w,p.h,R,10))break}
        p.x=x;p.y=y;p.r=+rnd(-7,7).toFixed(1);p.z=++S.z});
    }
  });
  goOrigin(key);
}

registerMidView({id:'board',order:30,match:onBoard,appClass:()=>UI.mode==='story'?'m-story':'m-tl',render:renderBoard});      // 구상 · 전체 보기
