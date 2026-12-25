/* 포스트잇 선택: 한 번 누르면 선택 (Delete · ⌘⌫로 삭제) · 빈 곳 클릭 / Esc로 해제 */
let SELCARD=null;
/* 편집 중인 포스트잇 위에서 휠: 그 노트 안에서만 스크롤. 끝에 닿아도 바깥(보드 · 칸반 · 목록)으로 넘어가지 않음 — 편집을 마치거나 바깥을 누르면 풀림 */
document.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey)return;
  const ed=e.target.closest&&e.target.closest('.kcard.editing');if(!ed||ed.closest('.wboard'))return;
  const ta=ed.querySelector('textarea.ktext,textarea.fval');
  e.stopPropagation();e.preventDefault();
  if(!ta)return;const max=ta.scrollHeight-ta.clientHeight;
  if(max>1&&e.deltaY)ta.scrollTop=Math.max(0,Math.min(max,ta.scrollTop+(e.deltaMode===1?e.deltaY*40:e.deltaY)));
},{capture:true,passive:false});
document.addEventListener('pointerdown',e=>{      // 노트 · 메뉴 · 팝업 바깥을 누르면 선택 강조를 풀어줌
  if(!SELCARD&&!document.querySelector('.kcard.selc'))return;
  if(e.target.closest&&e.target.closest('.kcard,.pop,.dlg,#modal,.toast'))return;selectCard(null)},true);
function selectCard(id){SELCARD=id;document.querySelectorAll('.kcard.selc').forEach(x=>{if(x.dataset.id!==id)x.classList.remove('selc')});if(id)document.querySelectorAll(`.kcard[data-id="${id}"]`).forEach(x=>x.classList.add('selc'))}
/* 여러 장 선택 (⌘ 또는 ⇧ + 클릭): 보드 · 오른쪽 목록 · 타임라인 어디서든 → 아래 막대에서 한꺼번에 화로 옮기기 */
const MSEL=new Set();
const msPrune=()=>{[...MSEL].forEach(id=>{if(!cardById(id))MSEL.delete(id)});(S.shelves||[]).forEach(x=>{if(x.cardIds.some(id=>!cardById(id)))x.cardIds=x.cardIds.filter(id=>cardById(id))})};
function msToggle(id){if(MSEL.has(id))MSEL.delete(id);else MSEL.add(id);document.querySelectorAll(`.kcard[data-id="${id}"]`).forEach(e=>e.classList.toggle('msel',MSEL.has(id)));msRender()}
function msClear(){MSEL.clear();document.querySelectorAll('.kcard.msel').forEach(e=>e.classList.remove('msel'));msRender()}
document.addEventListener('pointerdown',e=>{
  if(!(modKey(e)||e.shiftKey)||e.button!==0)return;
  const c=e.target.closest&&e.target.closest('.kcard[data-id]');if(!c||c.classList.contains('editing'))return;
  if(e.target.closest('select,button,input,.stars,.rz,a'))return;
  e.preventDefault();e.stopPropagation();
  if(!MSEL.size&&SELCARD&&SELCARD!==c.dataset.id&&cardById(SELCARD)){MSEL.add(SELCARD);document.querySelectorAll(`.kcard[data-id="${SELCARD}"]`).forEach(x=>x.classList.add('msel'))}      // 한 장 고른 채 ⇧ · ⌘ + 클릭: 처음 고른 카드도 함께 (보이는 선택과 막대의 장수가 같게)
  msToggle(c.dataset.id);
  addEventListener('pointerup',()=>{const sup=ev=>{ev.stopPropagation();ev.preventDefault()};addEventListener('click',sup,{capture:true,once:true});setTimeout(()=>removeEventListener('click',sup,true),80)},{once:true,capture:true})},true);      // 같은 클릭의 뒤따르는 click만 막음
function msMove(ids,target,after){      // target: {ep:index} | {newAfter:index} | {newEnd:true} · after: 같은 되돌리기 안에서 할 뒷처리
  const list=ids.filter(cardById);if(!list.length)return;
  list.forEach(id=>{const c=cardById(id);if(c)ensureKindVisible(c.kind)});
  act(()=>{
    const scene=list.filter(id=>[...S.episodes,...(S.shelves||[])].some(b=>(b.seps||[]).includes(id)&&b.cardIds.includes(id)));      // 원래 칸에서 새 장면을 시작하던 카드: 옮겨도 장면 구분 그대로
    detach(list);
    let ep;
    if(target.newEnd){ep=newEp();S.episodes.push(ep)}
    else if(target.newAfter!=null){ep=newEp();S.episodes.splice(target.newAfter+1,0,ep)}
    else ep=S.episodes[target.ep];
    list.forEach(id=>{ep.cardIds.push(id);const c=cardById(id);if(c)delete c.near});      // 화에 넣으면 연필 자리는 지움
    if(scene.length)ep.seps=[...new Set([...(ep.seps||[]),...scene])];
    if(after)after();
    UI.scrollEp=S.episodes.indexOf(ep)});
  const n=list.length,at=S.episodes.findIndex(e=>e.cardIds.includes(list[0]));
  MSEL.clear();toast(`${n}장을 ${at+1}화로 옮겼어요`,{undo:true});msRender();
}
async function msShelve(ids,shelfId,after){
  const list=ids.filter(cardById);if(!list.length)return;
  let sh=S.shelves.find(x=>x.id===shelfId),add=null;
  if(shelfId==='__ask'||shelfId==='__new'||!sh){
    let name='보관';if(shelfId==='__ask'){name=((await askName('보관 칸 이름 (예: 25화쯤, 30화 이후)','보관'))||'').trim();if(!name)return}
    sh=add={id:uid(),name,cardIds:[]}}
  act(()=>{if(add)S.shelves.push(add);detach(list);sh.cardIds.push(...list);if(after)after()});      // 새 칸도 같은 되돌리기 안에서 (한 번 되돌리면 빈 칸이 남지 않게)
  MSEL.clear();toast(`${list.length}장을 ‘${sh.name}’ 칸에 보관했어요`,{undo:true});msRender();
}
const msMenuAt=(x,y,ids,opt)=>{const a=h('div',{style:`position:fixed;left:${x}px;top:${y}px;width:1px;height:1px`});document.body.append(a);msMenu(a,ids,{at:'left',...opt});a.remove()};
async function msMenu(btn,only,opt){      // opt.focus: 키보드(⌥E)로 열면 첫 항목에 포커스
  const ids=only||[...MSEL],E=S.episodes,here=[...new Set(ids.map(id=>{const e=episodeOf(id);return e?e.i:-1}).filter(i=>i>=0))].sort((a,b)=>a-b);
  const items=only?[{title:only.length>1?`${only.length}장을 보낼 화`:'이 카드를 보낼 화'}]:[];
  {const nm=nearMenuItems(ids);if(nm.length)items.push(...nm,'sep')}      // 연필 자리: 화에 넣지 않고 '몇 화쯤'만 (features/near.js)
  if(here.length)items.push({label:`${here[here.length-1]+1}화 다음에 새 화로`,key:'A',fn:()=>msMove(ids,{newAfter:here[here.length-1]})});
  items.push({label:'맨 뒤에 새 화로',key:'N',fn:()=>msMove(ids,{newEnd:true})},{label:'화 번호 입력…',key:'G',fn:async()=>{
      const v=parseInt(await askText(`몇 화로 보낼까요? (1~${E.length||1})`,String(here[0]!=null?here[0]+1:E.length)),10);
      if(!(v>=1))return;if(v>E.length)return msMove(ids,{newEnd:true});msMove(ids,{ep:v-1})}});
  if(only&&ids.length===1)items.push('sep',todoItem('card',ids[0]));
  if(!simpleOn()||shelfInUse()){      // 간단하게: 보관 칸을 쓰고 있을 때만
  items.push('sep',{title:'보관 (화 번호 없이 모아두기)'});
  (S.shelves.length?S.shelves:[{id:'__new',name:'보관'}]).forEach(x=>items.push({label:`보관 · ${x.name}`,fn:()=>msShelve(ids,x.id)}));
  if(!simpleOn())items.push({label:'새 보관 칸…',fn:()=>msShelve(ids,'__ask')});}
  {const wk=opt&&opt.noWiki?[]:ids.map(cardById).filter(c=>c&&!c.filed);      // 위키로 (features/wiki.js): 어느 분류든 · 메모뿐이면 맨 위에
   if(wk.length){const at={x:PTR.x,y:PTR.y},it={label:wk.length>1?`${wk.length}장을 위키에 넣기…`:'위키에 넣기…',fn:()=>setTimeout(()=>wkPlaceMenu(at,wk.map(c=>c.id)),0)};
     if(wk.every(c=>isWikiKind(c.kind)))items.unshift(it,'sep');else items.push('sep',it)}}
  const show=[...new Set([...here,...E.map((_,i)=>i).slice(-8)])].filter(i=>E[i]).sort((a,b)=>b-a).slice(0,12);
  if(show.length){items.push('sep',{title:'바로 보내기'});show.forEach(i=>items.push({label:`${i+1}화${E[i].title?' · '+E[i].title:''}`,fn:()=>msMove(ids,{ep:i})}))}
  popMenu(btn,items,opt);
}
/* ⌥E: 고른 카드(여러 장이면 모두)를 화 · 보관 칸으로 보내는 메뉴를 키보드로 — 끌어놓기 없이 */
function msMenuKey(){
  const ids=MSEL.size?[...MSEL]:(SELCARD&&cardById(SELCARD)?[SELCARD]:[]);if(!ids.length)return toast('먼저 카드를 눌러 골라 주세요');
  const el=document.querySelector(`.kcard[data-id="${ids[0]}"],.frico[data-id="${ids[0]}"]`),r=el?el.getBoundingClientRect():{left:innerWidth/2,top:innerHeight/2,width:0,height:0};
  const a=h('div',{style:`position:fixed;left:${Math.max(0,Math.min(innerWidth-1,r.left+r.width/2))}px;top:${Math.max(0,Math.min(innerHeight-1,r.top+Math.min(r.height,40)))}px;width:1px;height:1px`});document.body.append(a);
  msMenu(a,ids,{focus:true});a.remove();
}
function msRender(){
  syncShelfSel();
  let bar=document.getElementById('msel');
  if(!MSEL.size){if(bar)bar.remove();return}
  if(!bar){bar=h('div',{id:'msel'});document.body.append(bar)}
  const toWiki=[...MSEL].every(id=>{const c=cardById(id);return c&&!c.filed&&(UI.mode==='wiki'||isWikiKind(c.kind))}),dead=[...MSEL].filter(id=>{const c=cardById(id);return c&&c.discarded}),key=MSEL.size+'|'+toWiki+'|'+dead.length;
  if(bar._k===key&&bar.isConnected)return;bar._k=key;      // 바뀐 게 없으면 그대로 (떠 있는 편집 창이 닫히며 전체를 다시 그릴 때 누르던 버튼이 바뀌어 클릭이 사라지지 않게)
  bar.replaceChildren(...[h('b',{},`${MSEL.size}장 선택`),
    dead.length?h('button',{class:'on',title:'무덤 카드를 오른쪽 목록으로 (타이머는 처음부터)',onclick:()=>{reviveCards([...MSEL]);msClear()}},dead.length<MSEL.size?`무덤 ${dead.length}장 되살리기`:'되살리기'):null,
    dead.length===MSEL.size||!toWiki?null:(()=>{const b=h('button',{class:'on','data-pop':'1',title:'고른 카드를 행 하나로 정리',onclick:()=>wkPlaceMenu(b,[...MSEL])},'위키로 ▾');return b})(),
    dead.length===MSEL.size?null:(()=>{const b=h('button',{class:toWiki?'':'on','data-pop':'1',onclick:()=>msMenu(b,null,{noWiki:toWiki})},'화로 보내기 ▾');return b})(),
    (()=>{const b=h('button',{'data-pop':'1',title:'고른 카드 모두의 분류를 한 번에 바꾸기',onclick:()=>popMenu(b,()=>[{title:'분류 바꾸기'},...S.kinds.map(k=>({label:k.name,sw:k.colorMode==='random'?RANDOM_BG:k.color,on:msCards().every(c=>c.kind===k.id),fn:()=>msKindTo(k)}))])},'분류 ▾');return b})(),
    (()=>{const b=h('button',{'data-pop':'1',title:'별 · 인물 · 무덤을 고른 카드 모두에',onclick:()=>msBulkMenu(b)},'한꺼번에 ▾');return b})(),
    h('button',{class:'quiet',onclick:msClear},'해제')].filter(Boolean));
}
/* 한꺼번에 ▾: 고른 카드 모두의 분류 · 별 · 인물을 한 번에 (한 번 되돌리기로 모두 돌아감) */
const msCards=()=>[...MSEL].map(cardById).filter(Boolean);
function msKindTo(k){const cs=msCards();act(()=>cs.forEach(c=>{stamp(c);c.kind=k.id;delete c.color;if(k.colorMode==='random')c.color=randomCardColor()}));ensureKindVisible(k.id);toast(`${cs.length}장을 ‘${k.name}’(으)로 바꿨어요`,{undo:true})}
function msBulkMenu(btn){
  const cs=msCards,all=f=>{const l=cs();return l.length&&l.every(f)};
  const charTg=ch=>{const on=all(c=>eff(c).includes(ch.id));act(()=>cs().forEach(c=>{stamp(c);
    if(on){c.chars=c.chars.filter(x=>x!==ch.id);c.autoChars=c.autoChars.filter(x=>x!==ch.id);if(!c.offChars.includes(ch.id))c.offChars.push(ch.id)}
    else{if(!c.chars.includes(ch.id))c.chars.push(ch.id);c.offChars=c.offChars.filter(x=>x!==ch.id)}}))};
  const chars=S.characters.filter(ch=>(ch.kind||'char')==='char').slice(0,14);
  popMenu(btn,()=>[
    all(c=>c.star)?{label:'별 떼기',fn:()=>act(()=>cs().forEach(c=>{delete c.star}))}:{label:'별 붙이기 (꼭 쓸 것 · 무덤에 안 가요)',fn:()=>act(()=>cs().forEach(c=>{c.star=true}))},
    chars.length?'sep':null,chars.length?{title:'인물 (누르면 붙이기 · 다시 누르면 떼기)'}:null,
    ...chars.map(ch=>({label:ch.name,sw:ch.color,on:all(c=>eff(c).includes(ch.id)),keep:true,fn:()=>charTg(ch)})),
    simpleOn()||all(c=>c.discarded)?null:'sep',simpleOn()||all(c=>c.discarded)?null:{label:'무덤으로 보내기',fn:()=>{const ids=[...MSEL];buryCards(ids);msClear();buryToast()}}]);
}
/* 화살표로 카드 옮겨 고르기 · ⇧+화살표로 여러 장 고르기 (글을 쓰는 중이 아닐 때) — 화면에서 그 방향으로 가장 가까운 카드 */
function cardNear(el,key){
  const root=el.closest('#mid,#pool,#left,#sheet')||document,r=el.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  const dx={ArrowLeft:-1,ArrowRight:1}[key]||0,dy={ArrowUp:-1,ArrowDown:1}[key]||0;let best=null,bd=1e9;
  root.querySelectorAll('.kcard[data-id]').forEach(x=>{if(x===el||x.dataset.id===el.dataset.id||!x.getClientRects().length)return;
    const q=x.getBoundingClientRect(),px=q.left+q.width/2-cx,py=q.top+q.height/2-cy,main=dx?px*dx:py*dy,side=Math.abs(dx?py:px);
    if(main<=4)return;const d=main+side*2;if(d<bd){bd=d;best=x}});
  return best;
}
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||!/^Arrow(Up|Down|Left|Right)$/.test(e.key)||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
  const a=document.activeElement;if(a&&(a.tagName==='INPUT'||a.tagName==='SELECT'||(a.tagName==='TEXTAREA'&&!a.readOnly)||a.isContentEditable))return;
  if($('modal').classList.contains('on')||document.querySelector('.dlg')||POP||(typeof ZEN!=='undefined'&&ZEN))return;
  const {id:cur,el}=selEl();
  if(!el){const f=onBoard()||UI.mode==='tl'?firstCard():null;if(f){e.preventDefault();selShow(f)}return}      // 고른 카드가 없으면 화면 맨 앞의 카드부터
  let nx=cardNear(el,e.key);e.preventDefault();
  if(!nx&&e.key==='ArrowRight'&&el.closest('#mid')&&!poolClosed())nx=[...document.querySelectorAll('#pool .kcard[data-id]')].find(x=>x.getClientRects().length);      // 끝에서 더 가면 오른쪽 목록으로 · 거기서 ← 면 가운데로
  if(!nx&&e.key==='ArrowLeft'&&el.closest('#pool'))nx=firstCard();
  if(!nx)return;
  const id=nx.dataset.id;
  if(e.shiftKey){if(!MSEL.has(cur))msToggle(cur);if(!MSEL.has(id))msToggle(id)}
  selShow(nx);
});
/* 고른 카드와 지금 화면에 보이는 그 카드 */
function selEl(){const id=SELCARD||[...MSEL].pop();return {id,el:id?[...document.querySelectorAll(`#mid .kcard[data-id="${id}"],#pool .kcard[data-id="${id}"]`)].find(x=>x.getClientRects().length):null}}
function firstCard(){const r=$('mid').getBoundingClientRect();return [...document.querySelectorAll('#mid .kcard[data-id]')].map(el=>({el,q:el.getBoundingClientRect()})).filter(({q})=>q.width&&q.right>r.left+20&&q.left<r.right-20&&q.bottom>r.top+60&&q.top<r.bottom-20).sort((a,b)=>(a.q.left+a.q.top*1.5)-(b.q.left+b.q.top*1.5)).map(x=>x.el)[0]||null}
function selShow(el){
  selectCard(el.dataset.id);
  if(!el.closest('.bview'))return el.scrollIntoView({block:'nearest',inline:'nearest'});
  const r=$('mid').getBoundingClientRect(),q=el.getBoundingClientRect();if(q.left<r.left||q.right>r.right||q.top<r.top+48||q.bottom>r.bottom){const p=boardMap(UI.sel)[el.dataset.id],v=getView(UI.sel),{W,H}=viewSize();animateView(v,W/2-(p.x+p.w/2)*v.k,H/2-(p.y+(p.h||CH)/2)*v.k,v.k)}      // 보드 밖이면 화면이 따라감
}
/* 고른 카드에서 Enter: 글쓰기 · Space: 우클릭 판 (화살표로 고르고 Enter, 또는 판에 적힌 글자 키) */
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||(e.key!=='Enter'&&e.key!==' ')||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.isComposing||e.repeat)return;
  const a=document.activeElement;if(a&&a!==document.body&&!(a.tagName==='TEXTAREA'&&a.readOnly&&a.closest('.kcard')))return;
  if($('modal').classList.contains('on')||document.querySelector('.dlg,.spot,.frmap,.frpk.open,.dial')||POP||(typeof ZEN!=='undefined'&&ZEN)||UI.mode==='all')return;
  const {el}=selEl();if(!el)return;e.preventDefault();e.stopPropagation();
  if(e.key==='Enter')return el.classList.contains('board')?enterEdit(el):enterEditList(el);
  const r=el.getBoundingClientRect();el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.left+Math.min(r.width/2,120),clientY:r.top+Math.min(r.height/2,40)}));
  if(POP){const f=POP.querySelector('button');if(f)f.focus({preventScroll:true})}
},true);
/* Delete (맥의 delete 키는 Backspace 로 들어옴): 고른 포스트잇 지우기 — ⌘⌫ 와 같지만 글을 쓰는 중에는 글자만 지움. 꾹 눌러도 한 번만 */
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||(e.key!=='Delete'&&e.key!=='Backspace')||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.isComposing||e.repeat)return;
  const a=document.activeElement;if(a&&(a.tagName==='INPUT'||a.tagName==='SELECT'||(a.tagName==='TEXTAREA'&&!a.readOnly)||a.isContentEditable))return;
  if($('modal').classList.contains('on')||document.querySelector('.dlg,.spot,.frmap,.frpk.open')||POP||(typeof ZEN!=='undefined'&&ZEN))return;
  if(MSEL.size>1){e.preventDefault();deleteCardsKey([...MSEL]);return}
  const id=SELCARD||[...MSEL][0];if(!id||![...document.querySelectorAll(`.kcard[data-id="${id}"]`)].some(x=>x.getClientRects().length))return;
  e.preventDefault();deleteCardKey(id);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&MSEL.size&&!document.querySelector('.dlg')&&!POP){msClear()}},true);
