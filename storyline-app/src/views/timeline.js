/* ---------- 가운데: 타임라인 ---------- */
function addEpisode(){      // 화 추가: 보고 있던 자리를 지키고, 새 화가 보이게
  const i=S.episodes.length,[lo,hi]=UI.mode==='tl'?tlRange():[0,i];
  act(()=>{S.episodes.push(newEp());
    if(UI.tlScope&&!(i>=lo&&i<hi+1&&UI.tlScope.g!==undefined))UI.tlScope=null;      // 한 화만 보고 있었다면 전체로
    const g=tlGroups().findIndex(([a,b])=>i>=a&&i<b);if(g>=0&&UIP.tg)UIP.tg[g]=false;      // 접힌 묶음이면 펴기
    UI.scrollEp=i});
}

const keepSep=(box,id)=>!!(box&&box.cardIds.includes(id)&&(box.seps||[]).includes(id));      // 같은 화 · 칸 안에서 자리만 옮기면 장면 구분은 카드를 따라감
function placeCard(cardId,epId,beforeId){
  if(!draftOnly([cardId]).length)return;
  {const c0=cardById(cardId);if(c0)ensureKindVisible(c0.kind)}
  if(!episodeOf(cardId))UI.landId=cardId;      // 새단장: 목록에서 처음 들어온 카드는 노란 종이가 하얀 카드로 바뀌며 자리를 잡음
  act(()=>{const ep=S.episodes.find(e=>e.id===epId),keep=keepSep(ep,cardId);detach([cardId]);
    let i=beforeId?ep.cardIds.indexOf(beforeId):-1;if(i<0)i=ep.cardIds.length;ep.cardIds.splice(i,0,cardId);if(keep)ep.seps=[...(ep.seps||[]),cardId];
    const c=cardById(cardId);if(c)delete c.near});      // 화에 넣으면 연필 자리는 지움 (features/near.js)
}
const unplaceCard=id=>act(()=>detach([id]));
function tlRecount(opt){      // 글을 고치고 나왔을 때 화 · 보관 칸 머리의 카드 수 · 글자 수만 새로 (전체를 다시 그리지 않음)
  const tc=c=>UI.tlChar==='all'||eff(c).includes(UI.tlChar);
  if(opt.epId){const i=S.episodes.findIndex(e=>e.id===opt.epId);if(i<0)return;const cs=S.episodes[i].cardIds.map(cardById).filter(Boolean).filter(kindOk).filter(tc);
    document.querySelectorAll(`#mid [data-ep="${i}"] .tlhead .epcnt`).forEach(x=>epCntSet(x,cs.map(c=>c.id),cs.length))}
  else if(opt.shelfId){const sh=(S.shelves||[]).find(x=>x.id===opt.shelfId);if(!sh)return;const cs=sh.cardIds.map(cardById).filter(Boolean).filter(kindOk);
    document.querySelectorAll(`#mid [data-sh="${sh.id}"] .tlhead .epcnt`).forEach(x=>x.textContent=cntLabel(cs.map(c=>c.id),cs.length))}
}
function shelfPlace(cardId,shelfId,beforeId){      // 보관 칸에 넣기 (칸 안 순서도 지정)
  if(!draftOnly([cardId]).length)return;
  act(()=>{const sh=S.shelves.find(x=>x.id===shelfId),keep=keepSep(sh,cardId);detach([cardId]);if(!sh)return;let i=beforeId?sh.cardIds.indexOf(beforeId):-1;if(i<0)i=sh.cardIds.length;sh.cardIds.splice(i,0,cardId);if(keep)sh.seps=[...(sh.seps||[]),cardId]});
}
let TLIO=null;
/* 빈 곳을 잡고 끌어서 이동 (휠 · 트랙패드 이동은 그대로) */
function bindPanScroll(el){
  el.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch'||e.button!==0||e.target.closest('.kcard,input,textarea,select,button,.tlhead,.tlmemo,.rbadge,[contenteditable]'))return;      // 터치는 브라우저가 밀어 줌
    const sx=e.clientX,sy=e.clientY,sl=el.scrollLeft,st=el.scrollTop;let on=false;
    const mv=ev=>{const dx=ev.clientX-sx,dy=ev.clientY-sy;if(!on&&Math.hypot(dx,dy)<5)return;
      if(!on){on=true;el.classList.add('panning');document.body.style.userSelect='none'}
      el.scrollLeft=sl-dx;el.scrollTop=st-dy};
    const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);
      el.classList.remove('panning');document.body.style.userSelect='';
      if(on){const sup=ev=>{ev.stopPropagation();ev.preventDefault()};addEventListener('click',sup,{capture:true,once:true});setTimeout(()=>removeEventListener('click',sup,true),0)}};
    addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up);
  });
}
/* 길어서 스크롤되는 화 칸: 위 · 아래에 더 있으면 그쪽 끝을 살짝 흐리게 */
function tlCue(b){const up=b.scrollTop>2,dn=b.scrollTop<b.scrollHeight-b.clientHeight-2&&b.scrollHeight>b.clientHeight+2;b.classList.toggle('mu',up);b.classList.toggle('md',dn)}
function tlCues(root){
  const go=()=>root.querySelectorAll('.tlbody').forEach(b=>{if(!b._cue){b._cue=1;b.addEventListener('scroll',()=>tlCue(b),{passive:true});if(window.ResizeObserver)new ResizeObserver(()=>tlCue(b)).observe(b)}tlCue(b)});
  requestAnimationFrame(go);setTimeout(go,400);
}
/* 한 화의 카드를 순서대로 이어 붙여 원고 글로 복사 (카드 사이는 빈 줄 하나) */
async function copyEpisodeText(i){
  const ep=S.episodes[i];if(!ep)return;
  const parts=ep.cardIds.map(cardById).filter(Boolean).map(c=>(c.text||'').replace(/^\s*\n/,'').replace(/\s+$/,'')).filter(t=>t.trim());
  if(!parts.length)return toast('복사할 글이 없어요');
  const txt=parts.join('\n\n');
  try{await navigator.clipboard.writeText(txt)}catch(e){const ta=h('textarea',{style:'position:fixed;left:-999px;top:0'},txt);document.body.append(ta);ta.select();document.execCommand('copy');ta.remove()}
  toast(`${i+1}화 원고를 복사했어요 · 카드 ${parts.length}장 · 공백 빼고 ${txt.replace(/\s/g,'').length}자`);
}
/* 보관: 화 번호 없이 이름만 붙인 칸에 장면을 순서대로 이어 둠 — 몇 화에 쓸지 정해지면 화로 보냄 */
async function copyCardsText(ids,label){
  const parts=ids.map(cardById).filter(Boolean).map(c=>(c.text||'').replace(/^\s*\n/,'').replace(/\s+$/,'')).filter(t=>t.trim());
  if(!parts.length)return toast('복사할 글이 없어요');
  const txt=parts.join('\n\n');
  try{await navigator.clipboard.writeText(txt)}catch(e){const ta=h('textarea',{style:'position:fixed;left:-999px;top:0'},txt);document.body.append(ta);ta.select();document.execCommand('copy');ta.remove()}
  toast(`${label} 원고를 복사했어요 · 카드 ${parts.length}장 · 공백 빼고 ${txt.replace(/\s/g,'').length}자`);
}
/* 카드 몇 장 · 글자 수 (공백 빼고) 요약 */
const textLen=ids=>ids.map(cardById).filter(Boolean).reduce((n,c)=>n+(c.text||'').replace(/\s/g,'').length,0);
const cntLabel=(ids,n)=>{if(!n)return '비어 있음';const t=textLen(ids);return t?`${n}장 · ${t.toLocaleString()}자`:`${n}장`};
const epGoal=()=>+S.settings.epGoal||0;      // 화마다 분량 목표 (공백 빼고 글자 수 · 0 이면 끔 · 작품마다 따로)
function epCntSet(el,ids,n){      // 화 머리의 '3장 · 4,210자' + 목표가 있으면 머리 아래 얇은 막대 (모자람 · 알맞음 · 넘침)
  el.textContent=cntLabel(ids,n);const hd=el.closest('.tlhead'),g=epGoal();if(!hd)return;
  if(!g||!n){hd.classList.remove('goal','gshort','gok','gover');hd.style.removeProperty('--gp');el.title='카드 수 · 공백 빼고 글자 수';return}
  const t=textLen(ids),r=t/g,st=r<.9?'gshort':r>1.3?'gover':'gok';
  hd.classList.add('goal');hd.classList.remove('gshort','gok','gover');hd.classList.add(st);hd.style.setProperty('--gp',Math.min(r,1)*100+'%');
  el.title=`카드 수 · 공백 빼고 글자 수 — 목표 ${g.toLocaleString()}자의 ${Math.round(r*100)}%`+(st==='gshort'?` · ${(g-t).toLocaleString()}자 모자라요`:st==='gover'?' · 많이 넘쳤어요 (나눠도 좋아요)':' · 알맞아요');
}
/* 보관 칸 → 화로 보내기: 칸 통째로(ids 생략) 또는 그 칸에서 고른 카드만. 칸 안의 순서 그대로 */
function shelfSendMenu(btn,sh,picked){
  const ids=picked||sh.cardIds.filter(cardById),whole=!picked,E=S.episodes;
  if(!ids.length)return toast('보낼 카드가 없어요');
  const done=()=>{if(whole&&UIP.shDel&&S.shelves.length>1){const i=S.shelves.indexOf(sh);if(i>=0&&!sh.cardIds.length)S.shelves.splice(i,1)}};      // 다 보낸 빈 칸 지우기 (같은 되돌리기 안에서)
  const go=t=>msMove(ids,t,done);
  popMenu(btn,()=>{
    const items=[{title:whole?`‘${sh.name}’ ${ids.length}장을 보낼 곳`:`고른 ${ids.length}장을 보낼 곳`},
      {label:'맨 뒤에 새 화로',fn:()=>go({newEnd:true})},
      {label:'화 번호 입력…',fn:async()=>{const v=parseInt(await askText(`몇 화로 보낼까요? (1~${E.length||1}, 그보다 크면 맨 뒤 새 화)`,String(E.length||1)),10);if(!(v>=1))return;go(v>E.length?{newEnd:true}:{ep:v-1})}}];
    const recent=[...new Set([...E.map((e,i)=>e.cardIds.length?i:-1).filter(i=>i>=0),...E.map((_,i)=>i).slice(-3)])].sort((a,b)=>b-a).slice(0,12);      // 카드가 든 화 + 맨 뒤 몇 화
    if(recent.length){items.push('sep',{title:'바로 보내기'});recent.forEach(i=>items.push({label:`${i+1}화${E[i].title?' · '+E[i].title:''}`,hint:E[i].cardIds.length?`${E[i].cardIds.length}장`:'',fn:()=>go({ep:i})}))}
    const others=S.shelves.filter(x=>x!==sh);
    items.push('sep',{title:'다른 보관 칸으로'});
    others.forEach(x=>items.push({label:`보관 · ${x.name}`,fn:()=>msShelve(ids,x.id,done)}));
    items.push({label:'새 보관 칸…',fn:()=>msShelve(ids,'__ask',done)});
    if(whole)items.push('sep',{label:'다 보낸 빈 칸은 지우기',on:!!UIP.shDel,keep:true,fn:()=>{UIP.shDel=!UIP.shDel;saveUIP()}});
    return items});
}
/* 여러 장 선택 중 그 칸에 든 카드가 있으면 칸 머리에 “고른 n장 보내기” */
function syncShelfSel(){
  document.querySelectorAll('.shelf[data-sh]').forEach(el=>{
    const sh=(S.shelves||[]).find(x=>x.id===el.dataset.sh),slot=el.querySelector('.shselslot');if(!sh||!slot)return;
    const ids=sh.cardIds.filter(id=>MSEL.has(id));
    slot.replaceChildren(ids.length?(()=>{const b=h('button',{class:'on shsel','data-pop':'1',title:'이 칸에서 고른 카드만 보내기',onclick:()=>shelfSendMenu(b,sh,sh.cardIds.filter(id=>MSEL.has(id)))},`고른 ${ids.length}장 보내기 ▾`);return b})():'');
  });
}
function renderShelf(m){
  if(!S.shelves.length){S.shelves.push({id:uid(),name:'보관',cardIds:[]});save()}
  const wrap=h('div',{class:'shelfwrap'});m.append(wrap);bindPanScroll(wrap);
  UIP.shf=UIP.shf||{};
  S.shelves.forEach((sh,si)=>{
    const cards=sh.cardIds.map(cardById).filter(Boolean),body=h('div',{class:'tlbody shbody'}),folded=!!UIP.shf[sh.id]&&cards.length>0;
    cards.forEach(c=>body.append(kcard(c,'tl',{shelfId:sh.id})));
    if(!cards.length)body.append(h('div',{class:'shhint'},
      h('span',{},'오른쪽 목록의 카드를 여기로 끌어다 놓으세요'),
      h('span',{},'여러 장은 ',h('kbd',{class:'kbd'},'⌘'),'클릭으로 고른 뒤 아래 막대의 ',h('b',{},'화로 보내기 → 보관'))));
    body.addEventListener('dragover',e=>{if(DRAG){e.preventDefault();body.classList.add('over');ghostByY(body,e.clientY)}});
    body.addEventListener('dragleave',e=>{if(!body.contains(e.relatedTarget)){body.classList.remove('over');ghostClearSoon()}});
    body.addEventListener('drop',e=>{e.preventDefault();body.classList.remove('over');if(DRAG){const id=DRAG.id,nb=ghostBeforeId(body);DRAG=null;shelfPlace(id,sh.id,nb)}});
    const send=cards.length?(()=>{const b=h('button',{class:'quiet shsend','data-pop':'1',title:'이 칸의 카드를 순서 그대로 한 화로 보내기',onclick:()=>shelfSendMenu(b,sh)},'화로 보내기 ▾');return b})():null;
    const shEl=h('div',{class:'shelf'+(folded?' folded':''),'data-sh':sh.id},
      h('div',{class:'shhead'},
        cards.length?h('button',{class:'cbtn shfold',title:folded?'펴기':'접기',onclick:()=>{UIP.shf[sh.id]=!folded;saveUIP();renderMid()}},icon(folded?'chevR':'chevD')):null,
        h('b',{class:'shno'},'보관'),h('input',{value:sh.name,placeholder:'칸 이름 (예: 25화쯤)',oninput:e=>edit(()=>sh.name=e.target.value)}),
        h('small',{class:'shcnt epcnt'},cntLabel(sh.cardIds,cards.length)),
        h('span',{class:'shselslot'}),
        send,
        cards.length?h('button',{class:'cbtn tlcopy shcopy',title:'이 칸의 글을 이어 붙여서 복사',onclick:()=>copyCardsText(sh.cardIds,`‘${sh.name}’`)},icon('copy')):null,
        S.shelves.length>1||cards.length?h('button',{class:'x',title:'칸 삭제 (카드는 오른쪽 목록으로 돌아가요)',onclick:async()=>{if(cards.length&&!await askConfirm(`‘${sh.name}’ 칸을 지울까요? 카드 ${cards.length}장은 오른쪽 목록으로 돌아가요.`))return;act(()=>{S.shelves=S.shelves.filter(x=>x!==sh);if(!S.shelves.length)S.shelves.push({id:uid(),name:'보관',cardIds:[]})})}},'✕'):null),
      body);
    bindColDrop(shEl,body,(id,nb)=>shelfPlace(id,sh.id,nb));      // 칸의 머리 · 여백에 놓아도 마우스 높이에 맞는 자리로
    wrap.append(shEl)});
  wrap.addEventListener('dragover',e=>{if(DRAG&&!e.target.closest('.shelf'))e.preventDefault()});      // 칸 사이 · 아래 빈 곳에 놓으면 가장 가까운 칸으로
  wrap.addEventListener('drop',e=>{if(!DRAG||e.target.closest('.shelf'))return;e.preventDefault();
    const shs=[...wrap.querySelectorAll('.shelf')];let best=null,bd=1e9;shs.forEach(el=>{const r=el.getBoundingClientRect(),d=e.clientY<r.top?r.top-e.clientY:(e.clientY>r.bottom?e.clientY-r.bottom:0);if(d<bd){bd=d;best=el}});
    if(best){const id=DRAG.id;DRAG=null;shelfPlace(id,best.dataset.sh,null)}});
  wrap.append(h('div',{class:'addcol shadd',onclick:async()=>{const name=((await askName('새 보관 칸 이름 (예: 30화 이후)','보관'))||'').trim();if(!name)return;act(()=>S.shelves.push({id:uid(),name,cardIds:[]}))}},'＋ 보관 칸 추가'));
  syncShelfSel();
}
/* 화 통째로: 순서 옮기기 · 이웃 화와 합치기 · 카드 전부 다른 화/보관 칸으로 */
function moveEpisode(i,to){
  const E=S.episodes;to=Math.max(0,Math.min(E.length-1,to));if(to===i)return;
  act(()=>{const [ep]=E.splice(i,1);E.splice(to,0,ep);UI.tlScope=null;UI.scrollEp=to});
  toast(`${i+1}화를 ${to+1}화 자리로 옮겼어요`,{undo:true});
}
function mergeEpisode(a,b){      // b화를 a화 뒤에 이어 붙이고 b화는 지움
  const E=S.episodes,A=E[a],B=E[b];if(!A||!B)return;
  act(()=>{
    if(b===a+1)A.cardIds.push(...B.cardIds);else A.cardIds.unshift(...B.cardIds);
    const seps=[...new Set([...(A.seps||[]),...(B.seps||[])])];if(seps.length)A.seps=seps;      // 장면 구분도 같이 (안 옮기면 합친 화에서 사라짐)
    if(!(A.title||'').trim())A.title=B.title||'';
    const memo=[...(b===a+1?[A.memo,B.memo]:[B.memo,A.memo])].map(x=>(x||'').trim()).filter(Boolean);A.memo=memo.join('\n');
    E.splice(b,1);UI.tlScope=null;UI.scrollEp=E.indexOf(A)});
  toast(`${Math.min(a,b)+1}화와 ${Math.max(a,b)+1}화를 합쳤어요`,{undo:true});
}
function epMenu(btn,idx){
  const E=S.episodes,ep=E[idx],n=ep.cardIds.filter(cardById).length;
  popMenu(btn,[{title:`${idx+1}화${ep.title?' · '+ep.title:''}`},
    ...(n?[{label:`카드 ${n}장 모두 보내기…`,fn:()=>setTimeout(()=>msMenu(btn,ep.cardIds.filter(cardById)),0)},{label:'이 화 원고 .txt로 내보내기',fn:()=>exportManuscriptTxt(idx,idx+1)}]:[]),todoItem('ep',ep.id),
    'sep',{title:'화 순서'},
    ...(idx>0?[{label:`앞으로 한 칸 (${idx}화 자리)`,fn:()=>moveEpisode(idx,idx-1)}]:[]),
    ...(idx<E.length-1?[{label:`뒤로 한 칸 (${idx+2}화 자리)`,fn:()=>moveEpisode(idx,idx+1)}]:[]),
    {label:'몇 화 자리로…',fn:async()=>{const v=parseInt(await askText(`몇 화 자리로 옮길까요? (1~${E.length})`,String(idx+1)),10);if(v>=1)moveEpisode(idx,v-1)}},
    'sep',{title:'합치기'},
    ...(idx>0?[{label:`${idx}화 뒤에 이어 붙이기`,fn:()=>mergeEpisode(idx-1,idx)}]:[]),
    ...(idx<E.length-1?[{label:`${idx+2}화를 이 화 뒤에 이어 붙이기`,fn:()=>mergeEpisode(idx,idx+1)}]:[]),
    'sep',{label:'이 화 지우기',fn:()=>delEpisode(idx)}]);
}
function delEpisode(idx){      // 묻지 않고 바로 지우고, 알림의 되돌리기로 살림 (카드는 오른쪽 목록으로)
  const ep=S.episodes[idx];if(!ep)return;const n=ep.cardIds.filter(cardById).length;
  act(()=>{S.episodes=S.episodes.filter(x=>x!==ep);if(!S.episodes.length)S.episodes.push(newEp());UI.tlScope=null});
  toast(n?`${idx+1}화를 지웠어요 · 카드 ${n}장은 오른쪽 목록으로 돌아갔어요`:`${idx+1}화를 지웠어요`,{undo:true});
}
function renderTimeline(m){
  const E=S.episodes,[lo,hi]=tlRange(),sc=UI.tlScope;
  const noShelf=simpleOn()&&!shelfInUse(),mode=(simpleOn()&&UIP.tlMode==='matrix')||(noShelf&&UIP.tlMode==='shelf')?'kanban':(UIP.tlMode||'kanban');      // 간단하게: 등장표 없음 · 보관은 쓰고 있을 때만
  const chip=(label,on,fn,col)=>h('span',{class:'chip'+(on?' on':''),onclick:fn},col&&!on?h('i',{style:`display:inline-block;width:7px;height:7px;border-radius:50%;background:${col};margin-right:5px`}):null,label);
  const tlRangeSel=()=>{      // 전체 / 묶음 / 한 화 범위를 드롭다운 하나로 (왼쪽 화 목록과 같은 동작)
    const gps=tlGroups(),useG=gps.length>1&&(UIP.gs===undefined?10:UIP.gs)>0;
    const opts=[['all',`전체 ${E.length}화`],...(useG?gps.map(([a,b],gi)=>['g'+gi,grpLab(a,b)]):[])];
    let cur=!sc?'all':(sc.g!==undefined?'g'+sc.g:'e');
    if(cur==='e')opts.push(['e',`${sc.e+1}화`]);
    const s=sel(opts,cur,v=>{if(v==='all')UI.tlScope=null;else if(v[0]==='g'){const gi=+v.slice(1);gps.forEach((_,k)=>{UIP.tg[k]=true});UIP.tg[gi]=false;UI.tlScope={g:gi}}saveUIP();renderAll()},'seg2');
    s.setAttribute('aria-label','보여 줄 화 범위');return s;
  };
  const more=h('button',{class:'cbtn tlmore','data-pop':'1',title:'더 보기 — 분류 · 칸 폭 · 내보내기','aria-label':'더 보기',onclick:()=>popMenu(more,[
    {label:'보이는 분류 고르기…',fn:()=>setTimeout(()=>popMenu(more,kindFilterItems),0)},
    ...(mode==='kanban'?[{title:'칸 폭'},{node:h('div',{class:'frvrow'},h('input',{'aria-label':'칸 폭',type:'range',min:200,max:480,step:10,value:UIP.tlw||250,oninput:e=>{UIP.tlw=+e.target.value;applyLayout()},onchange:saveUIP}))}]:[]),
    'sep',{label:'원고 내보내기…',fn:()=>showManuscriptExport()}])},icon('more'));
  m.append(h('div',{class:'mbar'},...[
    tabs([['kanban','칸반'],['line','한 줄'],simpleOn()?null:['matrix','등장표'],noShelf?null:['shelf','보관']].filter(Boolean),mode,k=>{UIP.tlMode=k;saveUIP();renderAll()}),
    h('span',{class:'sp'}),
    kindFilterBtn(),
    ...(mode==='line'?frLineBar():[]),
    ...(mode==='matrix'?[h('span',{class:'muted'},'표시'),seg([['c','인물만'],['cs','인물 + 설정']],UIP.mxSet?'cs':'c',k=>{UIP.mxSet=k==='cs';saveUIP();renderAll()})]:(()=>{const tc=UI.tlChar!=='all'&&charById(UI.tlChar);if(UI.tlChar!=='all'&&!tc)UI.tlChar='all';return tc?[chip('인물: '+tc.name+'  ✕',true,()=>{UI.tlChar='all';renderAll()},tc.color)]:[]})()),
    tlRangeSel(),
    more,
    h('button',{class:'on',title:'새 화',onclick:()=>addEpisode()},icon('plus'),'화')].filter(Boolean)));
  if(mode==='matrix')return renderMatrix(m,lo,hi);
  if(mode==='shelf')return renderShelf(m);
  const shown=()=>true;      // 전체 보기는 말 그대로 전체 (왼쪽 목록에서 접은 묶음과 상관없음)
  if(TLIO)TLIO.disconnect();
  const LAZY=E.slice(lo,hi).reduce((x,e)=>x+e.cardIds.length,0)>150;
  TLIO=new IntersectionObserver(es=>es.forEach(en=>{if(!en.isIntersecting)return;const b=en.target;TLIO.unobserve(b);if(b._fill){b._fill();b._fill=null;fitAll(b);hlLayoutAll(b)}}),{rootMargin:'500px'});
  // 한 화의 머리(제목·메모)와 카드 목록: 칸반과 한 줄 모드가 같이 씀
  const build=(ep,idx)=>{
    const body=h('div',{class:'tlbody'});
    const one=c=>kcard(c,'tl',{epId:ep.id});      // 한 줄 보기 + 갈래 켬: 본선 옆에 갈래를 펼침 (새단장은 갈래 지도에서)
    const cards=ep.cardIds.map(cardById).filter(Boolean).filter(kindOk).filter(c=>UI.tlChar==='all'||eff(c).includes(UI.tlChar));
    if(LAZY&&cards.length){      // 카드가 많으면 화면에 보일 때 채움
      body.style.minHeight=Math.min(cards.length*74,1600)+'px';
      body._fill=()=>{body.style.minHeight='';cards.forEach(c=>body.append(one(c)))};TLIO.observe(body);
    }else cards.forEach(c=>body.append(one(c)));
    if(cards.length>1)frScenes(body,ep);      // 새단장: 장면 나누기
    if(!cards.length)body.append(h('div',{class:'tlhint'},UI.tlChar==='all'?'오른쪽 카드를 끌어다 놓기':'이 인물의 카드가 없어요'));
    body.addEventListener('dragover',e=>{if(DRAG){e.preventDefault();body.classList.add('over');ghostByY(body,e.clientY)}});
    body.addEventListener('dragleave',e=>{if(!body.contains(e.relatedTarget)){body.classList.remove('over');ghostClearSoon()}});
    body.addEventListener('drop',e=>{e.preventDefault();body.classList.remove('over');if(DRAG){const id=DRAG.id,nb=ghostBeforeId(body);DRAG=null;placeCard(id,ep.id,nb)}});
    const cnt=h('small',{class:'epcnt',title:'카드 수 · 공백 빼고 글자 수'});
    const head=h('div',{class:'tlhead'},h('b',{class:'frno'},String(idx+1),h('small',{},'화')),h('input',{value:ep.title,placeholder:'제목',oninput:e=>edit(()=>ep.title=e.target.value)}),cnt,
        ep.cardIds.length?h('button',{class:'cbtn tlcopy',title:'이 화의 글을 원고로 이어 붙여서 복사',onclick:()=>copyEpisodeText(idx)},icon('copy')):null,
        (()=>{const b=h('button',{class:'cbtn epmenu','data-pop':'1',title:'화 순서 옮기기 · 합치기 · 카드 모두 보내기 · 원고 내보내기 · 화 지우기',onclick:()=>epMenu(b,idx)},icon('more'));return b})());
    epCntSet(cnt,cards.map(c=>c.id),cards.length);
    return [head,
      h('textarea',{class:'tlmemo autofit',rows:1,placeholder:'한 줄 메모',oninput:e=>{edit(()=>ep.memo=e.target.value);fitOne(e.target)}},ep.memo),body];
  };
  if(mode==='line')return frRenderLine(m,E,lo,hi,build);      // 원고 한 장 (features/fresh.js)
  const cols=h('div',{class:'tlcols'});
  // 칸반 휠: 세로로만 도는 휠은 빈 곳에서 좌우 이동 (부드럽게) · 길어서 스크롤되는 화 칸 위에서는 그 칸이 위아래로 (⌥ / ⇧ 휠은 어디서든 좌우) · 좌우 성분이 있는 스크롤(트랙패드)은 그대로
  {let tgt=null,raf=0;
   const step=()=>{raf=0;const d=tgt-cols.scrollLeft;if(Math.abs(d)<.6){cols.scrollLeft=tgt;tgt=null;return}cols.scrollLeft+=d*.28;raf=requestAnimationFrame(step)};
   cols.addEventListener('wheel',e=>{
     if(e.ctrlKey||e.metaKey)return;
     const ax=Math.abs(e.deltaX),ay=Math.abs(e.deltaY);if(ax>ay*.5&&ax>0)return;      // 좌우 성분이 있으면 브라우저 기본 이동
     if(!ay)return;
     const body=e.target.closest&&e.target.closest('.tlbody');
     if(body&&body.scrollHeight>body.clientHeight+1&&!e.altKey&&!e.shiftKey){const down=e.deltaY>0;if(down?body.scrollTop<body.scrollHeight-body.clientHeight-1:body.scrollTop>0)return}      // 길어서 스크롤되는 화 칸 위에서는 그 칸이 위아래로
     e.preventDefault();
     const d=e.deltaMode===1?e.deltaY*40:e.deltaY,max=cols.scrollWidth-cols.clientWidth;
     if(!tgt)tgt=cols.scrollLeft;tgt=Math.max(0,Math.min(max,tgt+d));
     if(!raf)raf=requestAnimationFrame(step);
   },{passive:false});
   cols.addEventListener('pointerdown',()=>{tgt=null});}
  // 화가 많으면 화면 가까운 칸만 채우고 나머지는 같은 폭의 빈 틀 (밀어서 가까워지면 채움) — 큰 작품에서 무엇을 바꿔도 300칸을 다 그리고 재느라 느리던 것
  const VIRT=hi-lo>24,cw=(UIP.tlw||250)+26,x0=((RMKEEP.tlcols||[0])[0])||0;
  const a=lo+Math.floor(x0/cw)-3,b=a+Math.ceil(innerWidth/cw)+6;
  if(TLCIO)TLCIO.disconnect();TLCIO=VIRT?new IntersectionObserver(es=>es.forEach(en=>{if(en.isIntersecting){TLCIO.unobserve(en.target);tlFillCol(en.target,true)}}),{rootMargin:'0px 1200px'}):null;
  E.slice(lo,hi).forEach((ep,j)=>{if(!shown(lo+j))return;const i=lo+j,col=h('div',{class:'tlcol','data-ep':i});
    col._fill=()=>{const parts=build(ep,i);col.append(...parts);bindColDrop(col,parts[parts.length-1],(id,nb)=>placeCard(id,ep.id,nb))};
    if(!VIRT||(i>=a&&i<=b)||i===UI.scrollEp)tlFillCol(col);else{col.classList.add('tlv');TLCIO.observe(col)}
    cols.append(col)});
  cols.append(h('div',{class:'addcol',onclick:()=>addEpisode()},'＋ 화 추가'));
  bindPanScroll(cols);
  if(hi-lo>=STRIP_MIN)m.append(tlStrip(cols,lo,hi));      // 화가 많으면 한눈에 보는 띠 + 몇 화로 가기
  m.append(cols);
  tlCues(cols);nearTrack(cols);      // 보이는 화가 바뀌면 오른쪽 목록의 '이 근처' 카드도 따라감 (features/near.js)
}
/* 300화 작품을 위한 개요 띠: 화 하나가 한 칸 (비었음 · 카드 있음 · 분량 목표 채움) · 지금 보이는 곳은 테두리 · 누르거나 끌면 그 화로 · 오른쪽 칸에 번호를 넣고 Enter */
const STRIP_MIN=20;
let TLCIO=null;
function tlFillCol(col,measure){      // 빈 틀로 둔 화 칸을 채움 (measure: 화면에 붙은 뒤라 글 높이 · 말 표시도 맞춤)
  if(!col||!col._fill)return;const f=col._fill;col._fill=null;col.classList.remove('tlv');f();
  if(measure){fitAll(col);hlLayoutAll(col)}
}
function tlGoEp(n,cols){      // n화(0부터)로 칸반을 옮기고 반짝 (지금 범위 밖이면 전체로 넓혀서)
  const E=S.episodes;if(!E.length)return;n=Math.max(0,Math.min(E.length-1,n));
  const [lo,hi]=tlRange();
  if(n<lo||n>=hi||!cols||!cols.isConnected){UI.tlScope=null;renderAll();cols=document.querySelector('#mid .tlcols')}
  const col=cols&&cols.querySelector(`.tlcol[data-ep="${n}"]`);if(!col)return;tlFillCol(col,true);
  const x=Math.max(0,col.offsetLeft-cols.offsetLeft-28);cols.scrollTo({left:x,behavior:Math.abs(x-cols.scrollLeft)>cols.clientWidth*3?'auto':'smooth'});flashEl(col);      // 멀면 바로 (몇십 화를 부드럽게 미끄러지면 1초 넘게 걸려서)
}
function tlStrip(cols,lo,hi){
  const E=S.episodes,g=epGoal(),gs=UIP.gs===undefined?10:UIP.gs;
  const cells=h('div',{class:'tscells'}),win=h('i',{class:'tswin'});
  for(let i=lo;i<hi;i++){const ep=E[i],cs=ep.cardIds.map(cardById).filter(c=>c&&!c.discarded),t=g&&cs.length?textLen(cs.map(c=>c.id)):0;
    const st=!cs.length?'e0':g&&t>=g*.9?'e2':'e1';
    cells.append(h('span',{class:'tsc '+st+(gs>0&&i>lo&&i%gs===0?' gst':''),title:`${i+1}화${ep.title?' · '+ep.title:''} — ${cs.length?cs.length+'장'+(t?` · ${t.toLocaleString()}자`:''):'비어 있음'}`}))}
  const labs=h('div',{class:'tslabs'});
  const ls=gs>0?gs*Math.ceil((hi-lo)/gs/10):0;      // 번호는 많아야 10개 남짓 (묶음 단위의 배수로)
  if(ls)for(let i=lo;i<hi;i++)if(i===lo||i%ls===0)labs.append(h('span',{style:`left:${(i-lo)/(hi-lo)*100}%`},String(i+1)));
  const nm=h('div',{class:'tsnear'}),cnt={};      // 연필 자리: 그 화 근처에 연필로 둔 카드가 있으면 띠 위에 ✎ (features/near.js)
  S.cards.forEach(c=>{const n=nearOf(c);if(n&&n-1>=lo&&n-1<hi&&!shelfOf(c.id)&&!c.filed)cnt[n-1]=(cnt[n-1]||0)+1});
  Object.entries(cnt).forEach(([i,k])=>nm.append(h('span',{style:`left:${(i-lo+.5)/(hi-lo)*100}%`,title:`${+i+1}화쯤 연필 ${k}장`},'✎'+(k>1?k:''))));
  const bar=h('div',{class:'tsbar'},nm,labs,cells,win);
  const at=x=>{const r=cells.getBoundingClientRect();return lo+Math.min(hi-lo-1,Math.max(0,Math.floor((x-r.left)/r.width*(hi-lo))))};
  bar.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();tlGoEp(at(e.clientX),cols);
    const mv=ev=>{const c=cols.querySelector(`.tlcol[data-ep="${at(ev.clientX)}"]`);if(c)cols.scrollLeft=c.offsetLeft-cols.offsetLeft-28};
    const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up)};addEventListener('pointermove',mv);addEventListener('pointerup',up)});
  // 오른쪽 목록의 카드를 띠에 끌어 놓으면 '그 화쯤'에 연필로 (화에는 안 넣음)
  const tip=h('div',{class:'tsdtip'});
  bar.addEventListener('dragover',e=>{if(!DRAG)return;const c=cardById(DRAG.id);if(!c||episodeOf(c.id)||isWikiKind(c.kind))return;e.preventDefault();e.dataTransfer.dropEffect='copy';
    const n=at(e.clientX),r=cells.getBoundingClientRect();bar.classList.add('ndrop');tip.textContent=`여기쯤 놓기 → ✎ ${n+1}화쯤`;tip.style.left=Math.max(0,Math.min(r.width,e.clientX-r.left))+'px';if(!tip.isConnected)bar.append(tip)});
  bar.addEventListener('dragleave',e=>{if(!bar.contains(e.relatedTarget)){bar.classList.remove('ndrop');tip.remove()}});
  bar.addEventListener('drop',e=>{bar.classList.remove('ndrop');tip.remove();if(!DRAG)return;e.preventDefault();e.stopPropagation();const id=DRAG.id,n=at(e.clientX)+1;DRAG=null;
    setNear([id],n);toast(`✎ ${n}화쯤에 연필로 뒀어요 — 화에는 안 넣었어요`,{undo:true})});
  const sync=()=>{const cl=[...cols.querySelectorAll('.tlcol[data-ep]')];if(!cl.length)return;
    const L=cols.scrollLeft+cols.offsetLeft,R=L+cols.clientWidth,vis=cl.filter(c=>c.offsetLeft+c.offsetWidth>L+8&&c.offsetLeft<R-8).map(c=>+c.dataset.ep);
    if(!vis.length)return;const a=Math.min(...vis),b=Math.max(...vis)+1;
    win.style.left=(a-lo)/(hi-lo)*100+'%';win.style.width=(b-a)/(hi-lo)*100+'%';win.title=grpLab(a,b)+' 보는 중'};
  let raf=0;cols.addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;sync()})},{passive:true});requestAnimationFrame(sync);
  const go=h('input',{class:'tsgo',type:'text',inputmode:'numeric',placeholder:'몇 화',title:`몇 화로 갈까요? (1~${E.length}) 번호를 넣고 Enter`,'aria-label':'몇 화로 가기',
    onkeydown:e=>{if(e.key!=='Enter'||e.isComposing)return;const v=parseInt(e.target.value,10);if(!(v>=1))return toast(`1~${E.length} 사이 번호를 넣어 주세요`);e.target.value='';e.target.blur();tlGoEp(v-1,cols)}});
  return h('div',{class:'tstrip'},bar,go);
}

registerMidView({id:'timeline',order:90,match:()=>true,appClass:()=>UI.mode==='tl'?'m-tl2':'m-tl',render:renderTimeline});      // 나머지: 타임라인
