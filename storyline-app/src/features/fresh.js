/* ============ 새단장: 정리 전은 노란 포스트잇, 정리된 타임라인은 하얀 색인 카드 · 원고 ============
   앱의 화면 디자인 (하나뿐). 데이터는 그대로 두고 그리는 방법만 바꿈.
   - 칸반: 상자 없는 화 레인 + 색인 카드 (인물은 첫 글자 동그라미, 도구는 마우스를 올릴 때만)
   - 한 줄: 원고 한 장 (화 = 장, 카드 = 문단) · 글 폭 · 글자 크기 · 문단을 두 번 누르면 집중
   - 갈래: 원고엔 겹친 종이 + ⑂ 표시만, 누르면 갈래 지도 (양쪽 · 오른쪽 · 아래로 · 둘레)
   - 창이 좁으면(13인치) 타임라인 화 목록 · 인물 시트를 저절로 접음 (직접 열고 닫으면 그 선택이 우선) */
const FR_NARROW=1500;
/* 인물 첫 글자: 세 글자 이름은 성을 빼고 (이도윤 → 도) */
const frInitial=n=>{n=String(n||'').trim();return /^[가-힣]{3}$/.test(n)?n[1]:(n[0]||'?')};
function frCast(ids){
  const cs=ids.map(charById).filter(Boolean);
  return h('span',{class:'frcast'},...cs.slice(0,castShown(cs.length)).map(c=>h('i',{style:`--c:${c.color}`,title:c.name,'data-ent':c.id},h('span',{class:'frci'},frInitial(c.name)),h('span',{class:'frcn'},c.name))),castMore(cs));      // data-ent: 올리면 위키 엿보기 · 덜어낸 모양에서는 첫 글자 동그라미 대신 이름 + 인물 색 밑줄 (.frcn)
}
/* 타임라인 카드를 새단장 모양으로: kcard(…,'tl') 를 만든 뒤 덧붙임 */
function frCard(el,card,bar){
  el.classList.add('fr');
  if(kindOf(card.kind).id==='memo')el.classList.add('frmemo');
  const n=brs(card).length;if(n)el.classList.add(n>1?'stk2':'stk1');      // 갈래가 있으면 종이가 겹쳐 보임
  if(UI.landId===card.id){el.classList.add('land');setTimeout(()=>{if(UI.landId===card.id)UI.landId=null},1200)}
  if(UI.stkId===card.id){el.classList.add('stkin');setTimeout(()=>{if(UI.stkId===card.id)UI.stkId=null},900)}
  // 아래 줄: 인물 동그라미 + 갈래 표시 (원래 이름표 줄은 고르거나 고칠 때만 보임)
  const cast=eff(card),bb=bar.querySelector('.brbadge');
  if(cast.length||bb){const row=h('div',{class:'frrow'},frCast(cast));if(bb)row.append(bb);el.insertBefore(row,el.querySelector('.kfoot'))}
  else el.classList.add('frbare');      // 보여 줄 것이 없으면 빈 줄도 없게
  // 도구: 휴지통 대신 ↩ 빼기 · 폐기(무덤으로)
  const x=bar.querySelector(':scope>.x');
  const tools=[h('button',{class:'frbk',title:'오른쪽 목록으로 돌려놓기',onclick:e=>{e.stopPropagation();unplaceCard(card.id);toast(card.filed?'화에서 뺐어요 · 위키에는 그대로 있어요':'오른쪽 목록으로 돌려놨어요',{undo:true})}},icon('undo')),
    simpleOn()?null:h('button',{class:'frdc',title:'폐기 — 지우지 않고 무덤으로 보내요 · 왼쪽 목록 맨 아래 ‘무덤’(⌥4)에서 되살릴 수 있어요',onclick:e=>{e.stopPropagation();frDiscard(card.id)}},icon('grave'))];
  if(x)x.replaceWith(...tools.filter(Boolean));else bar.append(...tools.filter(Boolean));
}
function frDiscard(id){
  const c=cardById(id);if(!c)return;
  const el=document.querySelector(`#mid .kcard[data-id="${id}"]`);
  const go=()=>{buryCards([id]);buryToast()};
  if(el&&!matchMedia('(prefers-reduced-motion: reduce)').matches){el.classList.add('frout');setTimeout(go,380)}else go();      // 붉은 X가 그어지며 작아져 사라짐
}

/* ---------- 한 줄 보기: 원고 한 장 ---------- */
const frW=()=>UIP.frw||720,frFs=()=>UIP.frfs||16.5;
const frSc=()=>['line','box'].includes(UIP.frsc)?'line':'card';      // 한 줄 보기 모양: 원고(문단으로 이어짐) · 카드(한 장씩 구분, 기본). 예전 '묶음'(box)은 원고와 비슷해서 합침
const frScCls=()=>frSc()==='card'?' sccard':'';
function frSetW(w){UIP.frw=Math.max(520,Math.min(1100,Math.round(w/10)*10));const s=document.querySelector('.frsheet');if(s)s.style.setProperty('--frw',UIP.frw+'px');const r=document.querySelector('#frwr');if(r)r.value=UIP.frw}
function frLineBar(){      // 한 줄 보기 도구: 모양 · 글 폭 · 글자 크기는 '보기 설정' 하나 안에, 보관함만 밖에
  const fs=d=>{UIP.frfs=Math.max(14,Math.min(22,frFs()+d));saveUIP();const s=document.querySelector('.frsheet');if(s)s.style.setProperty('--frfs',UIP.frfs+'px');const o=document.querySelector('.frvfs');if(o)o.textContent=UIP.frfs+'px'};
  const vb=ib('sliders','보기 설정',{pop:true,cls:'frvbtn',desc:'원고 모양 · 글 폭 · 글자 크기 · 보관함',fn:()=>{
    if(POP&&POP._frv){closePop();return}
    popMenu(vb,()=>[{title:'원고 모양'},...[['line','원고 · 문단으로 이어 읽기'],['card','카드 · 한 장씩 구분']].map(([k,n])=>({label:n,on:frSc()===k,keep:true,fn:()=>{UIP.frsc=k;saveUIP();renderMid()}})),
      'sep',{title:'글 폭 (원고 양옆을 끌어도 돼요)'},{node:h('div',{class:'frvrow'},h('input',{id:'frwr','aria-label':'글 폭',type:'range',min:520,max:1100,step:10,value:frW(),oninput:e=>frSetW(+e.target.value),onchange:saveUIP}))},
      {title:'글자 크기'},{node:h('div',{class:'frvrow'},h('button',{class:'quiet','aria-label':'글자 작게',onclick:()=>fs(-1)},'가−'),h('span',{class:'frvfs'},frFs()+'px'),h('button',{class:'quiet','aria-label':'글자 크게',onclick:()=>fs(1)},'가+'))},
      ...(simpleOn()&&!shelfInUse()?[]:['sep',{label:'보관함을 원고 옆에 나란히',on:!!UIP.frshs,keep:true,fn:()=>{UIP.frshs=!UIP.frshs;saveUIP();renderMid()}}])]);
    if(POP)POP._frv=true}});
  return [vb];
}
function frRenderLine(m,E,lo,hi,build){
  const sheet=h('div',{class:'frsheet'+frScCls(),style:`--frw:${frW()}px;--frfs:${frFs()}px`});
  ['l','r'].forEach(side=>{const g=h('span',{class:'freg '+side,title:'끌어서 글 폭 조절'});sheet.append(g);
    g.addEventListener('pointerdown',e=>{e.preventDefault();g.setPointerCapture(e.pointerId);g.classList.add('on');const x0=e.clientX,w0=frW(),dir=side==='r'?1:-1;
      const mv=ev=>frSetW(w0+dir*2*(ev.clientX-x0)),up=()=>{g.classList.remove('on');g.removeEventListener('pointermove',mv);g.removeEventListener('pointerup',up);saveUIP()};
      g.addEventListener('pointermove',mv);g.addEventListener('pointerup',up)})});
  const chapter=idx=>{const parts=build(E[idx],idx),ch=h('section',{class:'frch','data-ep':idx},...parts);bindColDrop(ch,parts[parts.length-1],(id,nb)=>placeCard(id,E[idx].id,nb));return ch};
  // 이어진 빈 화는 한 줄로 접어 둠 · 카드를 끌어 올리면 펼쳐짐
  UI.frOpenRun=UI.frOpenRun||{};
  let run=[];
  const flush=()=>{if(!run.length)return;const a=run[0],b=run[run.length-1],key=E[a].id,open=!!UI.frOpenRun[key];
    const box=h('div',{class:'frrun'+(open?' open':'')},
      h('button',{class:'frrunh',onclick:()=>{UI.frOpenRun[key]=!open;renderMid()}},`${a===b?a+1:(a+1)+'–'+(b+1)}화 · 아직 비어 있어요`,h('span',{},open?' ▾':' ▸')),
      ...run.map(chapter));
    box.addEventListener('dragenter',()=>{if(DRAG)box.classList.add('hov')});
    box.addEventListener('dragleave',e=>{if(!box.contains(e.relatedTarget))box.classList.remove('hov')});
    sheet.append(box);run=[]};
  for(let idx=lo;idx<hi;idx++){const ep=E[idx];
    if(!ep.cardIds.some(cardById)&&!(ep.title||'').trim()&&!(ep.memo||'').trim()){run.push(idx);continue}
    flush();sheet.append(chapter(idx))}
  flush();
  frPager(sheet);
  sheet.append(h('button',{class:'fradd',onclick:()=>addEpisode()},'＋ 화 추가'));
  if(UIP.frshs&&!(simpleOn()&&!shelfInUse())){      // 보관함을 원고 옆에 나란히 (따로 스크롤)
    const side=h('div',{class:'frsheet frshp'+frScCls(),style:`--frw:${frW()}px;--frfs:${frFs()}px`});frShelves(side,true);
    m.append(h('div',{class:'frline frside'},h('div',{class:'frlcol'},sheet),h('div',{class:'frlcol'},side)));return}
  const wrap=h('div',{class:'frline'},sheet);m.append(wrap);
}

/* 한 화 · 한 묶음만 볼 때: 원고 끝에 이전 · 다음 */
function frPager(sheet){
  const sc=UI.tlScope,E=S.episodes;if(!sc)return;
  let prev=null,next=null;
  if(sc.e!==undefined){const go=i=>()=>{UI.tlScope={e:i};renderAll()};
    if(sc.e>0)prev=[`${sc.e}화`,go(sc.e-1)];if(sc.e<E.length-1)next=[`${sc.e+2}화`,go(sc.e+1)]}
  else if(sc.g!==undefined){const gps=tlGroups(),go=gi=>()=>{gps.forEach((_,k)=>{UIP.tg[k]=true});UIP.tg[gi]=false;UI.tlScope={g:gi};saveUIP();renderAll()};
    if(gps[sc.g-1])prev=[grpLab(...gps[sc.g-1]),go(sc.g-1)];if(gps[sc.g+1])next=[grpLab(...gps[sc.g+1]),go(sc.g+1)]}
  if(!prev&&!next)return;
  const b=(d,x)=>x?h('button',{class:'frpg '+d,onclick:x[1]},h('small',{},d==='prev'?'← 이전':'다음 →'),h('b',{},x[0])):h('span',{});
  sheet.append(h('nav',{class:'frpager'},b('prev',prev),b('next',next)));
}

/* 한 화 안의 장면 나누기: 이어지는 글과 따로 떨어진 장면을 구분 (ep.seps = 새 장면이 시작되는 카드 id) */
function frScenes(body,ep){
  const deco=()=>{
    const els=[...body.querySelectorAll(':scope>.kcard')],ids=els.map(e=>e.dataset.id),seps=new Set((ep.seps||[]).filter(id=>ids.indexOf(id)>0));
    body.classList.toggle('frhassc',!!seps.size);
    const setSeps=fn=>frSetSeps(ep,fn);
    els.forEach((el,i)=>{if(!i)el.classList.add('scfirst');
      else if(seps.has(ids[i])){el.classList.add('scst');
        el.prepend(h('div',{class:'frsep',title:'장면 구분'},h('i',{}),h('button',{class:'frjoin',title:'구분 지우고 앞 장면과 잇기',onclick:e=>{e.stopPropagation();setSeps(a=>a.filter(x=>x!==ids[i]))}},'잇기')))}
      if(i===els.length-1||seps.has(ids[i+1]))el.classList.add('sclast')});
    if(els.length&&!els.slice(1).some(e=>e.classList.contains('scst')))els[els.length-1].classList.add('sclast');
  };
  if(body._fill){const f=body._fill;body._fill=()=>{f();deco()}}else deco();
}

function frSetSeps(ep,fn){act(()=>{ep.seps=fn((ep.seps||[]).filter(id=>ep.cardIds.includes(id)));if(!ep.seps.length)delete ep.seps})}

/* 문단 우클릭: 위 · 아래에 새 문단 / 장면 구분 넣기 · 지우기 / 다른 화로 */
/* 타임라인 카드 우클릭 (칸반 · 한 줄 · 보관 같은 메뉴): 위 · 아래에 새 카드 · 장면 구분(화 안에서만) · 다른 화로 */
const frBox=opt=>opt.shelfId?(S.shelves||[]).find(x=>x.id===opt.shelfId):S.episodes.find(e=>e.id===opt.epId);
function frAddAt(box,at,kind,text){      // 그 화 · 보관 칸의 at 자리에 새 카드 · 바로 그 자리에서 쓰기 (비워 두고 나가면 저절로 지워짐) · 분류는 앞 카드를 따라감
  const prev=cardById(box.cardIds[at-1])||cardById(box.cardIds[at]),c=newCard(kind||(prev?prev.kind:quickKind()),text||'');
  act(()=>{S.cards.push(c);idxClear();box.cardIds.splice(at,0,c.id)});selectCard(c.id);
  requestAnimationFrame(()=>{const el=document.querySelector(`#mid .kcard[data-id="${c.id}"]`);if(!el)return;enterEditList(el,0);el.scrollIntoView({block:'center',inline:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})});
}
/* 카드를 쓰는 중의 키: Esc 끝내기 · ⌘Enter 끝내고 아래에 새 카드 · ⌘⇧Enter 커서 자리에서 두 장으로 나누기 (opt: 타임라인 카드의 자리 · 없으면 끝내기만) */
function frWriteKey(e,card,ta,opt){
  if(e.isComposing||e.keyCode===229)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();ta.blur();return}
  if(e.key!=='Enter'||!modKey(e)||e.altKey)return;
  e.preventDefault();e.stopPropagation();const box=opt&&frBox(opt);if(!box)return ta.blur();
  if(!ta.value.trim())return;
  const n=ta.selectionStart,at=box.cardIds.indexOf(card.id)+1;
  if(!e.shiftKey){ta.blur();return frAddAt(box,at,card.kind)}
  const a=ta.value.slice(0,n).replace(/\s+$/,''),b=ta.value.slice(n).replace(/^\s+/,'');if(!a||!b)return toast('나눌 자리에 커서를 두고 눌러 주세요');
  ta.blur();act(()=>{stamp(card);card.text=a});frAddAt(box,at,card.kind,b);
}
/* 칸 맨 끝의 빈자리 · 카드 사이에 올리면 나오는 ＋ */
const frSlot=box=>h('button',{class:'frslot','aria-label':'새 카드',title:'눌러서 새 카드 · 오른쪽 카드를 끌어다 놓아도 돼요',onclick:e=>{e.stopPropagation();frAddAt(box,box.cardIds.length)}},icon('plus'));
let FRPLUS=null;
function frPlusHide(){if(FRPLUS){FRPLUS.el.remove();FRPLUS=null}}
document.addEventListener('mousemove',e=>{
  if(FRPLUS&&FRPLUS.el.contains(e.target))return;
  const body=e.target.closest&&!DRAG&&!e.buttons&&!POP&&e.target.closest('#mid .tlbody');if(!body||S.settings.readonly)return frPlusHide();
  const L=[...body.querySelectorAll(':scope>.kcard')];let hit=null;
  for(let i=0;i<L.length;i++){const r=L[i].getBoundingClientRect(),pr=i?L[i-1].getBoundingClientRect():null,y=pr?(pr.bottom+r.top)/2:r.top-5,half=pr?Math.max(6,(r.top-pr.bottom)/2+2):6;if(Math.abs(e.clientY-y)<=half){hit={id:L[i].dataset.id,y,r};break}}
  if(!hit||L.some(x=>x.classList.contains('editing')))return frPlusHide();
  if(FRPLUS&&FRPLUS.id===hit.id)return;frPlusHide();
  const sh=body.closest('.shelf[data-sh]'),ep=body.closest('[data-ep]'),box=sh?(S.shelves||[]).find(x=>x.id===sh.dataset.sh):ep?S.episodes[+ep.dataset.ep]:null;if(!box)return;
  const el=h('div',{class:'frplus',style:`left:${hit.r.left}px;top:${hit.y}px;width:${hit.r.width}px`},h('button',{'aria-label':'여기에 새 카드',title:'여기에 새 카드',onclick:()=>{const at=box.cardIds.indexOf(hit.id);frPlusHide();if(at>=0)frAddAt(box,at)}},icon('plus')));
  document.body.append(el);FRPLUS={el,id:hit.id};
},{passive:true});
addEventListener('scroll',frPlusHide,true);document.addEventListener('dragstart',frPlusHide,true);
function frCtx(ev,card,opt){
  const box=frBox(opt);if(!box)return;
  const isEp=!opt.shelfId,ids=box.cardIds.filter(cardById),i=ids.indexOf(card.id),up=ids[i],down=ids[i+1],has=id=>(box.seps||[]).includes(id);
  const sepItem=(id,where,ic)=>isEp&&id&&ids.indexOf(id)>0?(has(id)?{ic,on:true,label:`${where} 장면 구분 지우기`,fn:()=>frSetSeps(box,a=>a.filter(x=>x!==id))}:{ic,label:`${where}에 장면 구분 넣기`,fn:()=>frSetSeps(box,a=>[...a,id])}):null;
  const x=ev.clientX,y=ev.clientY,at=box.cardIds.indexOf(card.id);
  popAt(x,y,[{title:isEp?`${S.episodes.indexOf(box)+1}화의 카드`:`보관 · ${box.name}`},{ic:'cardup',label:'위에 새 카드',fn:()=>frAddAt(box,at,card.kind)},{ic:'carddn',label:'아래에 새 카드',hint:'⌘Enter',fn:()=>frAddAt(box,at+1,card.kind)},
    sepItem(up,'위','sepup'),sepItem(down,'아래','sepdn'),'sep',
    {ic:'move',label:'다른 화로 옮기기',key:'M',fn:()=>setTimeout(()=>msMenuAt(x,y,[card.id]),0)},{...todoItem('card',card.id),ic:'todo'},
    {ic:'star',on:!!card.star,label:card.star?'별 떼기':'꼭 쓸 것',key:'S',fn:()=>act(()=>{stamp(card);if(card.star)delete card.star;else card.star=true})},
    {ic:'zen',label:'이 카드만 크게',key:'F',fn:()=>frFocus(card.id)},{ic:'undo',label:'오른쪽 목록으로 빼기',end:true,fn:()=>{unplaceCard(card.id);toast('오른쪽 목록으로 돌려놨어요',{undo:true})}}]);
}
/* 빈 곳 우클릭: 그 화 · 보관 칸 맨 끝에 새 카드 */
document.addEventListener('contextmenu',e=>{
  const t=e.target;if(!t.closest||t.closest('.kcard,input,textarea,select,button'))return;
  const shEl=t.closest('#mid .shelf'),epEl=shEl?null:t.closest('#mid :is(.tlcol,.frch)[data-ep]');
  const box=shEl?(S.shelves||[]).find(x=>x.id===shEl.dataset.sh):epEl?S.episodes[+epEl.dataset.ep]:null;if(!box)return;
  e.preventDefault();popAt(e.clientX,e.clientY,[{label:'새 카드',fn:()=>frAddAt(box,box.cardIds.length)}]);
});

/* 원고 맨 아래: 보관 — 몇 화에 쓸지 아직 안 정한 장면 (보관 탭과 같은 칸) */
function frShelves(sheet,side){
  const shs=S.shelves||[],newShelf=async()=>{const name=((await askName('새 보관 칸 이름 (예: 30화 이후)','보관'))||'').trim();if(name)act(()=>S.shelves.push({id:uid(),name,cardIds:[]}))};
  if(simpleOn()&&!shelfInUse()&&!side)return;      // 간단하게: 비어 있으면 안 보임
  if(!shs.length&&!side){sheet.append(h('button',{class:'fradd frshadd',onclick:newShelf},'＋ 보관 칸 · 몇 화에 쓸지 안 정한 장면'));return}
  sheet.append(h('div',{class:'frshdiv'},h('b',{},'보관'),h('span',{},'몇 화에 쓸지 아직 안 정한 장면'),side?h('button',{class:'cbtn frshx',title:'보관함 닫기',onclick:()=>{UIP.frshs=false;saveUIP();renderMid()}},'✕'):null));
  shs.forEach(sh=>{
    const cards=sh.cardIds.map(cardById).filter(Boolean).filter(kindOk);
    const body=h('div',{class:'tlbody'},...cards.map(c=>kcard(c,'tl',{shelfId:sh.id})));
    body.append(frSlot(sh));
    body.addEventListener('dragover',e=>{if(DRAG){e.preventDefault();body.classList.add('over');ghostByY(body,e.clientY)}});
    body.addEventListener('dragleave',e=>{if(!body.contains(e.relatedTarget)){body.classList.remove('over');ghostClearSoon()}});
    body.addEventListener('drop',e=>{e.preventDefault();body.classList.remove('over');if(DRAG){const id=DRAG.id,nb=ghostBeforeId(body);DRAG=null;shelfPlace(id,sh.id,nb)}});
    const send=cards.length?(()=>{const b=h('button',{class:'quiet frsend','data-pop':'1',title:'이 칸의 카드를 순서 그대로 한 화로 보내기',onclick:()=>shelfSendMenu(b,sh)},'화로 보내기 ▾');return b})():null;
    const head=h('div',{class:'tlhead'},h('input',{value:sh.name,placeholder:'칸 이름',oninput:e=>edit(()=>sh.name=e.target.value)}),h('small',{class:'epcnt'},cntLabel(cards.map(c=>c.id),cards.length)),send);
    const sec=h('section',{class:'frch shelf','data-sh':sh.id},head,body);      // .shelf: 빈칸에 놓을 때 보관 칸으로 들어가게 (dragDrop.js)
    bindColDrop(sec,body,(id,nb)=>shelfPlace(id,sh.id,nb));sheet.append(sec)});
  sheet.append(h('button',{class:'fradd',onclick:newShelf},'＋ 보관 칸'));
}

/* ---------- 구상 보드 머리: 인물 소개 한 줄 (시트는 필요할 때만 펼침) ---------- */
function frProfile(c,cntEl,key){      // 왼쪽은 누구인지(이름 · 역할), 옆에 장수, 아래에 소개 · 목표 한 줄씩. 이름을 누르면 접히고 펴짐 (UIP.hdf 로 기억)
  const open=!UIP.cl.sheet,goal=(c.longGoal||'').trim(),sum=(c.summary||'').trim(),isSet=c.kind==='setting',fd=!!UIP.hdf,m=useMode();
  const fold=()=>{UIP.hdf=!fd;saveUIP();const auto=FITAUTO&&FITAUTO.key===key&&viewSig(getView(key))===FITAUTO.sig;renderMid();document.querySelector('.frname')?.focus({preventScroll:true});if(auto)requestAnimationFrame(()=>fitView(key))};      // 저절로 맞춘 모습이었으면 바뀐 높이에 다시 맞춤
  const name=h('button',{class:'frname','aria-expanded':fd?'false':'true',title:(cntEl&&cntEl.textContent?cntEl.textContent+' · ':'')+(fd?'눌러서 소개 펴기':'눌러서 이름만 남기기'),onclick:fold},
    h('b',{},c.name||'(이름 없음)'),fd&&m!=='unused'?h('small',{},m==='used'?'쓴 카드':'전체'):null);
  if(open)return h('div',{class:'bhead frprof'},h('div',{class:'frnm'},sheetIb(c),cntEl));      // 시트에 이름 · 역할이 있으니 장수만
  if(fd)return h('div',{class:'bhead frprof frfold'},h('div',{class:'frnm'},sheetIb(c),name));
  const line=(lb,t)=>h('button',{class:'frln',title:t+'\n눌러서 시트에서 고치기',onclick:()=>slidePanel('sheet',false)},lb?h('span',{class:'frlk'},lb):null,h('span',{class:'frlv'},t));
  const lines=[sum?line('',sum):null,!isSet&&goal?line('목표',goal):null].filter(Boolean);
  return h('div',{class:'bhead frprof'},
    h('div',{class:'frnm'},sheetIb(c),name,c.role?h('small',{class:'frrole'},c.role):null),
    lines.length?h('div',{class:'frsum'},...lines):null);
}

/* ---------- 집중: 원고에서 문단을 두 번 누르면 그 카드 한 장만 크게 ---------- */
function frFocus(id){
  const c=cardById(id);if(!c)return;
  document.querySelector('.frfocus')?.remove();
  const pl=episodeOf(id),ta=h('textarea',{class:'frft','aria-label':'카드 글',spellcheck:false,oninput:e=>{edit(()=>{c.text=e.target.value;stamp(c)})}},c.text||'');
  const o=h('div',{class:'frfocus',role:'dialog','aria-modal':'true'},
    h('div',{class:'frfp'},h('div',{class:'frlb'},pl?`${pl.i+1}화${pl.ep.title?' · '+pl.ep.title:''}`:'카드'),ta,
      h('div',{class:'frff'},h('span',{},'쓰는 대로 저장돼요'),h('span',{},'Esc 또는 바깥을 눌러 닫기'))));
  const close=()=>{o.remove();document.removeEventListener('keydown',key,true);if(autoLinkCard(c))save();renderAll()};
  const key=e=>{if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopPropagation();close()}};
  o.addEventListener('mousedown',e=>{if(e.target===o)close()});
  document.addEventListener('keydown',key,true);document.body.append(o);
  ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length);
}

/* ---------- 갈래 지도: 집중 모드처럼 창을 띄우고, 가운데 본선 둘레에 갈래를 마인드맵처럼 ---------- */
let FRMAP=null;      // {id, sel(키보드로 고른 갈래 번호), editLast}
const FR_ML=[['both','양쪽'],['right','오른쪽'],['down','아래로'],['radial','둘레']];
function frMap(id,opt={}){
  if(!cardById(id))return;
  if(!episodeOf(id)&&UI.mode!=='tl')return toast('타임라인 화에 놓은 카드만 갈래 지도를 열 수 있어요');
  FRMAP={id,sel:-1,editLast:!!opt.editLast};frMapDraw(true);
}
function frMapClose(){const o=document.querySelector('.frmap');if(o)o.remove();FRMAP=null;document.removeEventListener('keydown',frMapKey,true)}
function frMapKey(e){
  if(!FRMAP||document.querySelector('.dlg')||e.isComposing)return;
  const a=document.activeElement;if(a&&a.tagName==='TEXTAREA'&&!a.readOnly){if(e.key==='Escape'){e.preventDefault();a.blur()}return}      // 고치는 중이면 Esc는 고치기만 끝냄
  const L=brs(cardById(FRMAP.id)||{});
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();frMapClose()}
  else if(e.key==='ArrowRight'||e.key==='ArrowDown'){e.preventDefault();if(L.length){FRMAP.sel=(FRMAP.sel+1)%L.length;frMapDraw()}}
  else if(e.key==='ArrowLeft'||e.key==='ArrowUp'){e.preventDefault();if(L.length){FRMAP.sel=(FRMAP.sel-1+L.length)%L.length;frMapDraw()}}
  else if(e.key==='Enter'&&FRMAP.sel>=0&&L[FRMAP.sel]){e.preventDefault();brKeep(FRMAP.id,L[FRMAP.sel].id)}
}
onStateChange(()=>{if(FRMAP)frMapDraw()});      // 되돌리기 · 다른 곳에서 고친 것도 지도에 바로
function frMapDraw(first){
  const c=FRMAP&&cardById(FRMAP.id);if(!c){frMapClose();return}
  let o=document.querySelector('.frmap');
  if(!o){o=h('div',{class:'frmap',role:'dialog','aria-modal':'true','aria-label':'갈래 지도'});document.body.append(o);document.addEventListener('keydown',frMapKey,true);
    o.addEventListener('mousedown',e=>{if(e.target===o||e.target.classList.contains('frlinks'))frMapClose()})}
  else if(first)o.classList.remove('quiet');
  if(!first)o.classList.add('quiet');
  o.innerHTML='';
  const L=brs(c),ml=UIP.frml||'both',pl=episodeOf(c.id);
  const W=innerWidth,H=innerHeight,nodes=[...L.map((b,j)=>({b,j})),{add:true}],N=nodes.length;
  let cx=W/2,cy=H/2+20;
  if(ml==='both'){const rx=Math.min(430,W*.3),gap=Math.min(230,(H-200)/Math.ceil(N/2)),R=[],Lf=[];nodes.forEach((n,k)=>(k%2?Lf:R).push(n));
    const put=(arr,side)=>arr.forEach((n,j)=>{n.x=cx+side*rx;n.y=cy+(j-(arr.length-1)/2)*gap;n.side=side});put(R,1);put(Lf,-1)}
  else if(ml==='right'){cx=W*.27;const gap=Math.min(190,(H-180)/N);nodes.forEach((n,j)=>{n.x=W*.68;n.y=cy+(j-(N-1)/2)*gap;n.side=1})}
  else if(ml==='down'){cy=Math.max(200,H*.26);const per=Math.min(N,4),gx=Math.min(320,(W-160)/per);nodes.forEach((n,j)=>{const r=Math.floor(j/per),k=j%per,cnt=Math.min(per,N-r*per);n.x=cx+(k-(cnt-1)/2)*gx;n.y=cy+250+r*220})}
  else{const rx=Math.min(470,W*.33),ry=Math.min(270,H*.33);nodes.forEach((n,j)=>{const a=-Math.PI/2+Math.PI*2*j/N+(N%2?0:Math.PI/N);n.x=cx+rx*Math.cos(a);n.y=cy+ry*Math.sin(a)})}
  const link=n=>{if(ml==='down'){const y1=cy+70,y2=n.y-80,my=(y1+y2)/2;return `M${cx} ${y1} C ${cx} ${my}, ${n.x} ${my}, ${n.x} ${y2}`}
    if(ml==='radial')return `M${cx} ${cy} L ${n.x} ${n.y}`;
    const x1=cx+n.side*170,x2=n.x-n.side*140,mx=(x1+x2)/2;return `M${x1} ${cy} C ${mx} ${cy}, ${mx} ${n.y}, ${x2} ${n.y}`};
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','frlinks');svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  svg.innerHTML=nodes.map(n=>`<path d="${link(n)}" fill="none" stroke="var(--br)" stroke-width="1.5"${n.add||n.b&&n.b.discarded?' stroke-dasharray="4 5"':''} opacity="${n.add?.4:.55}"/>`).join('');
  // 글은 두 번 눌러 고침 (갈래 · 본선 모두)
  const txt=(val,save)=>{const ta=h('textarea',{class:'frnt autofit',rows:1,readonly:true,spellcheck:false,title:'두 번 눌러 고치기',oninput:e=>{edit(()=>save(e.target.value));fitOne(e.target)}},val||'');
    ta.addEventListener('dblclick',()=>{ta.readOnly=false;ta.focus()});ta.addEventListener('blur',()=>{ta.readOnly=true});return ta};
  const mainN=h('div',{class:'frn main',style:`left:${cx}px;top:${cy}px`},
    h('div',{class:'frtag'},'본선',h('span',{class:'st'},c.star?'★':'')),
    txt(c.text,v=>{c.text=v;stamp(c)}),frCast(eff(c)));
  const live=L.filter(b=>!b.discarded).length;
  o.append(h('header',{},h('b',{},'갈래 지도'),h('span',{},`${pl?`${pl.i+1}화${pl.ep.title?' · '+pl.ep.title:''} · `:''}갈래 ${live}개${live<L.length?` · 폐기 ${L.length-live}`:''}`),
      h('nav',{class:'frml'},...FR_ML.map(([k,n])=>h('button',{class:ml===k?'on':'',onclick:()=>{UIP.frml=k;saveUIP();frMapDraw()}},n))),
      h('button',{class:'frx',onclick:frMapClose},'닫기 · Esc')),
    svg,mainN,
    ...nodes.map(n=>{
      if(n.add)return h('button',{class:'frn add',style:`left:${n.x}px;top:${n.y}px`,onclick:()=>{act(()=>{const b=brSnap(c);b.created=b.updated=Date.now();(c.branches=brs(c)).push(b)});FRMAP.editLast=true;frMapDraw()}},'＋ 지금 본선을 복사해',h('br'),'새 갈래 쓰기');
      const {b,j}=n,off=!!b.discarded;
      return h('div',{class:'frn alt'+(off?' off':'')+(FRMAP.sel===j?' sel':''),style:`left:${n.x}px;top:${n.y}px`,'data-bid':b.id},
        h('div',{class:'frtag'},`갈래 ${j+1}`,h('small',{},(off?'폐기 · ':'')+(b.note||''))),
        txt(b.text,v=>{b.text=v;b.updated=Date.now()}),
        frCast(brChars(b)),
        h('div',{class:'fraa'},
          h('button',{class:'pick',title:'본선과 자리 바꾸기 · 원래 본선은 갈래로 남아요 (Enter)',onclick:()=>brKeep(c.id,b.id)},'이걸로'),
          h('button',{title:'문장을 골라 합친 글을 본선으로',onclick:()=>brMerge(c.id,b.id)},'합치기'),
          h('button',{title:'따로 된 카드로 오른쪽 목록에',onclick:()=>brDetach(c.id,b.id)},'↩ 떼어내기'),
          h('button',{class:'del',title:off?'폐기 취소':'폐기 — 지우지 않고 갈래로 남겨 두고 X만 표시해요',onclick:()=>{act(()=>{const y=brFind(c.id,b.id);if(!y)return;if(off)delete y.b.discarded;else y.b.discarded=true;y.b.updated=Date.now()});if(!off)toast('갈래를 폐기했어요 · 지도에 X로 남아 있어요',{undo:true})}},off?'되살리기':'폐기')))}),
    h('footer',{},'← → 갈래 고르기 · Enter 이걸로 · Esc 닫기 · 이걸로 · 합치기 해도 원래 본선은 갈래로 남아요'));
  fitAll(o);
  if(FRMAP.editLast){FRMAP.editLast=false;const t=[...o.querySelectorAll('.frn.alt .frnt')].pop();if(t){t.readOnly=false;t.focus();t.setSelectionRange(t.value.length,t.value.length)}}
}

/* ---------- 창 폭에 따라 저절로: 타임라인의 화 목록 ---------- */
/* 구상 인물 목록과 타임라인 화 목록은 같은 접기 값을 쓰므로, 새단장에서는 화면을 바꿀 때 따로 기억해 둠 */
function frLeftSwap(from,to){
  const kf=from==='tl'?'tl':'etc',kt=to==='tl'?'tl':'etc';if(kf===kt)return;
  UIP.frCl=UIP.frCl||{};UIP.frCl[kf]=!!UIP.cl.left;
  if(UIP.frCl[kt]!==undefined)UIP.cl.left=UIP.frCl[kt];
  if(kt==='tl'&&!UIP.frLeftUser)UIP.cl.left=innerWidth<FR_NARROW;
}
function frAutoLeft(){      // 직접 접거나 편 적이 없으면: 좁은 창에선 접고, 넓은 창에선 폄
  if(UI.mode!=='tl'||UIP.frLeftUser)return false;
  const want=innerWidth<FR_NARROW;if(!!UIP.cl.left===want)return false;
  UIP.cl.left=want;return true;
}

/* ============ 작게 보기 (데포르메): 구상 보드를 줄여 글이 안 읽힐 만큼 작아지면 포스트잇을 모양만 ============
   분류 색 종이 · 글 줄 · 인물 색 점 · 별(점 개수) · 핀 · 실은 그대로, 글만 지움.
   올리면 원래 크기 미리보기, 누르면 또렷한 원본(바로 고침), 두 번 누르면 그 자리로 확대.
   오른쪽 목록의 작은 아이콘도 같은 모양 (frIcon) */
const frDefPx=()=>{const v=S.settings.defPx;return v===undefined||v===null?8:+v};      // 0 이면 끔 · 간단하게에서도 그대로 (줄였을 때 보드를 읽게 해 주는 기능이라 끄지 않음, 설정 줄만 숨김)
const frBars=t=>Math.max(2,Math.min(4,Math.ceil(String(t||'').replace(/\s+/g,'').length/22)));
function frDefLayer(card){      // 보드 포스트잇 안에 넣어 두는 모양 층 (작게 보기에서만 보임)
  return h('div',{class:'kdf','aria-hidden':'true'},...Array.from({length:frBars(card.text)},()=>h('i')),
    h('span',{class:'dd'},...eff(card).map(charById).filter(Boolean).map(c=>h('b',{style:`--c:${c.color}`}))),
    h('span',{class:'ds'},card.star?h('b'):null));
}
const frDefOn=()=>onBoard()&&!!UI.bdef&&!!document.querySelector('.bview');      // 보드를 다시 그려도 상태를 기억 (UI.bdef)
const frDefNow=()=>frDefOn()&&(S.settings.font||DEF_FONT)*1.04*getView(UI.sel).k<frDefPx()*1.12;      // 보드를 막 옮겨 UI.bdef 가 앞 보드 것일 때: 지금 보드의 실제 크기로
function frBoardDef(view,k){      // applyView 에서 부름: 줄일 땐 기준에서, 키울 땐 12% 더 커져야 돌아옴 (경계에서 깜빡이지 않게)
  const T=frDefPx(),was=!!UI.bdef;
  const px=(S.settings.font||DEF_FONT)*1.04*k,on=!!T&&(was?px<T*1.12:px<T);
  UI.bdef=on;view.classList.toggle('bdef',on);if(was&&!on){frPeekHide();requestAnimationFrame(()=>hlLayoutAll(view))}      // 글이 다시 보이면 말 표시 위치를 맞춤
  if(FRFL)frFloatPlace();
}

/* ---------- 떠오르는 원본: 미리보기 (반투명 · 누를 수 없음) / 열기 (또렷 · 고침) ---------- */
let FRFL=null;      // 열린 원본 {id, el}
function frRectOf(id){const el=document.querySelector(`.bview .kcard.board[data-id="${id}"]`)||document.querySelector(`#pool .frico[data-id="${id}"]`)||document.querySelector(`#mid .kcard.tl[data-id="${id}"]`);return el?el.getBoundingClientRect():null}
function frPlace(box,r,prefer){      // 카드 옆(오른쪽, 모자라면 왼쪽)에 원래 크기로
  const W=box.offsetWidth||260,H=box.offsetHeight||160;let x=prefer==='left'?r.left-W-12:r.right+12;
  if(x+W>innerWidth-8)x=r.left-W-12;if(x<8)x=Math.min(innerWidth-W-8,Math.max(8,r.left+(r.width-W)/2));
  const y=Math.max(8,Math.min(innerHeight-H-8,r.top-8));box.style.left=x+'px';box.style.top=y+'px';
}
function frPeek(card,r,prefer){
  if(FRFL)return;let p=document.querySelector('.frpk:not(.open)');
  if(!p){p=h('div',{class:'frpk','aria-hidden':'true'});document.body.append(p)}
  const k=kindOf(card.kind);p.style.setProperty('--bg',cardColor(card));p.innerHTML='';
  p.append(h('small',{},h('span',{},k.name),h('span',{class:'s'},card.star?'★':''),card.discarded?h('span',{class:'dday gone'},'무덤'):ddayEl(card)),h('p',{},card.text||'(빈 포스트잇)'),
    h('div',{class:'who'},...eff(card).map(charById).filter(Boolean).map(c=>h('span',{'data-ent':c.id},h('i',{style:`--c:${c.color}`}),c.name))));
  frPlace(p,r,prefer);requestAnimationFrame(()=>{frPlace(p,r,prefer);p.classList.add('on')});
}
function frPeekHide(){document.querySelectorAll('.frpk:not(.open)').forEach(p=>p.classList.remove('on'))}
function frOpen(id,prefer){
  const card=cardById(id);if(!card)return;
  frClose(true);frPeekHide();
  const ta=h('textarea',{class:'frpt',spellcheck:false,placeholder:'쓰고 싶은 장면 · 대사','aria-label':'포스트잇 글',oninput:e=>{edit(()=>{card.text=e.target.value;stamp(card)});fitOne(e.target)}},card.text||'');
  const head=h('div',{class:'frph'}),foot=h('div',{class:'frpf'});
  const el=h('div',{class:'frpk open',role:'dialog','aria-label':'포스트잇'},head,ta,foot,
    UI.mode==='story'&&frDefOn()?h('div',{class:'frpn'},'두 번 누르면 확대'):null);
  el.classList.toggle('flat',UI.mode!=='story');      // 포스트잇 모양은 구상 보드에서만
  el.style.setProperty('--bg',cardColor(card));
  FRFL={id,el,head,foot,prefer};frFloatFill();
  el.addEventListener('dblclick',e=>{if(e.target===ta)return;const c=cardById(id);if(c&&UI.mode==='story')frZoomTo(c)});
  document.body.append(el);fitOne(ta);frFloatPlace();
  ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length);
  setTimeout(()=>{document.addEventListener('pointerdown',frOutside,true);document.addEventListener('keydown',frKey,true)},0);
}
function frFloatFill(){      // 분류 · 별 · 지우기 · 인물 줄 (데이터가 바뀌면 다시 채움, 글 칸은 그대로라 쓰던 자리 유지)
  if(!FRFL)return;const card=cardById(FRFL.id);if(!card)return frClose(true);
  FRFL.el.style.setProperty('--bg',cardColor(card));
  FRFL.head.replaceChildren(...[kindSelect(card),starsEl(card),h('span',{class:'sp'}),card.discarded?reviveBtn(card):ddayEl(card),h('button',{class:'x',title:'삭제 (휴지통)',onclick:()=>{const id=card.id;frClose(true);delCard(id)}},'✕')].filter(Boolean));
  FRFL.foot.replaceChildren(footEl(card));
}
onStateChange(()=>{if(FRFL)frFloatFill()});
function frFloatPlace(){if(!FRFL)return;const r=frRectOf(FRFL.id);if(r)frPlace(FRFL.el,r,FRFL.prefer)}
function frOutside(e){if(!FRFL||FRFL.el.contains(e.target)||e.target.closest('.pop,.dlg,#modal'))return;frClose()}
function frKey(e){if(e.key==='Escape'&&FRFL&&!e.isComposing){e.preventDefault();e.stopPropagation();frClose()}}
function frClose(quiet){
  if(!FRFL)return;const {id,el}=FRFL;FRFL=null;el.remove();
  document.removeEventListener('pointerdown',frOutside,true);document.removeEventListener('keydown',frKey,true);
  if(quiet)return;
  const c=cardById(id);if(c&&autoLinkCard(c))save();
  if(c&&!(c.text||'').trim()){S.cards=S.cards.filter(x=>x!==c);detach([id]);if(SELCARD===id)SELCARD=null;idxClear();commit();return}      // 빈 포스트잇은 저장하지 않고 지움
  renderAll();
}
function frZoomTo(card){      // 두 번 누르면: 그 포스트잇이 화면 가운데에 오게 100%로
  frClose(true);frPeekHide();const v=getView(UI.sel),{W,H}=viewSize(),p=boardMap(UI.sel)[card.id];if(!p)return;
  animateView(v,W/2-(p.x+p.w/2),H/2-(p.y+(p.h||CH)/2),1);
}

/* ---------- 오른쪽 목록: 같은 모양의 작은 포스트잇 아이콘 ---------- */
const frIcons=()=>UIP.pico===true;      // 기본은 글이 보이는 목록 (한눈에 무슨 카드인지) · 작은 아이콘은 고른 사람만
function frIcon(card){
  const used=episodeOf(card.id),dd=graveLeft(card);
  const el=h('div',{class:'frico'+(used?' used':'')+(dd?' wilt':'')+(card.discarded?' gone':''),'data-id':card.id,'data-dd':dd?'D-'+dd:'',draggable:true,tabindex:0,style:`--kc0:${cardColor(card)}`,'aria-label':(card.text||'빈 포스트잇').slice(0,60)+(used?` · ${used.i+1}화 사용`:''),title:used?`${used.i+1}화 사용`:dd?`${dd}일 뒤 무덤으로 — 화나 보관 칸에 넣거나 별을 붙이면 안 가요`:card.discarded?'무덤 — 눌러서 되살리기':''},
    ...Array.from({length:Math.min(3,frBars(card.text))},()=>h('i')),
    h('span',{class:'dd'},...eff(card).map(charById).filter(Boolean).slice(0,4).map(c=>h('b',{style:`--c:${c.color}`}))),
    nearOf(card)?h('em',{class:'frnear',title:`✎ ${nearOf(card)}화쯤`},'✎'):null);      // 연필 자리 (오른쪽 아래 · 오른쪽 위는 D-n 자리)
  el.addEventListener('mouseenter',()=>{if(!DRAG)frPeek(card,el.getBoundingClientRect(),'left')});
  el.addEventListener('mouseleave',frPeekHide);
  el.addEventListener('click',()=>{selectCard(card.id);frPeekHide();if(!panToBoardCard(card.id))frOpen(card.id,'left')});      // 보드에 있는 카드면 보드에서 보여 줌 (따로 띄우지 않음)
  el.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();frOpen(card.id,'left')}});
  el.addEventListener('contextmenu',e=>{e.preventDefault();msMenuAt(e.clientX,e.clientY,MSEL.has(card.id)&&MSEL.size>1?[...MSEL]:[card.id])});
  el.addEventListener('dragstart',e=>{frPeekHide();DRAG={id:card.id};e.dataTransfer.setData('text/plain',card.id);e.dataTransfer.effectAllowed='move';
    const g=h('div',{class:'frdragimg',style:`background:${cardColor(card)}`},(card.text||'').slice(0,160));document.body.append(g);e.dataTransfer.setDragImage(g,40,24);setTimeout(()=>g.remove(),0);      // 끌면 원래 크기 포스트잇이 따라옴
    setTimeout(()=>el.classList.add('dragging'))});
  el.addEventListener('dragend',()=>{DRAG=null;document.querySelectorAll('.dragging,.drop-before,.drop-after,.over').forEach(x=>x.classList.remove('dragging','drop-before','drop-after','over'))});
  return el;
}
