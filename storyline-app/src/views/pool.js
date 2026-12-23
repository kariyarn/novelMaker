/* ---------- 오른쪽: 쓰고 싶은 장면·대사 ---------- */
/* 오른쪽 목록 보기 기준: 분류(보드 · 타임라인과 같은 필터) · 연결(인물 / 설정 노트 / 연결 없음, 기본 모두) · 정렬(등록일 / 수정일, 별 붙인 카드가 늘 위) · 맨 아래 무덤 (features/grave.js) */
const poolKinds=()=>{const on=kindsOn();return on.length?on:S.kinds.map(k=>k.id)};      // 타임라인에서도 모든 분류 (위키로 가는 메모도 보면서 쓰게 · 화에 넣으려 하면 위키로 가라고 알려 줌) · 보고 싶은 분류는 거르기로      // 분류는 보드 · 타임라인과 같은 필터 하나 (features/kindFilter.js)
const poolOwn=()=>Object.assign({char:true,setting:true,none:true},UIP.pown||{});
const poolOwnAll=()=>{const o=poolOwn();return o.char&&o.setting&&o.none};
const poolSort=()=>({by:UIP.psort==='updated'?'updated':'created',dir:UIP.pdir==='asc'?'asc':'desc'});
function cardOwners(c){const ids=eff(c);if(!ids.length)return {none:true};const o={};ids.forEach(id=>{const e=charById(id);if(e)o[e.kind==='setting'?'setting':'char']=true});return o}
function poolPass(c){
  if(c.discarded||shelfOf(c.id)||c.filed)return false;      // 위키에 넣은 메모(filed)도 빠짐      // 무덤 카드 · 보관 칸에 둔 카드는 오른쪽 목록에 안 나옴 (무덤은 맨 아래 따로)
  if(!poolKinds().includes(c.kind))return false;
  if(UI.pnew&&UI.pnew.has(c.id))return true;      // 방금 이 목록에서 만든 카드는 종류와 상관없이 보임
  const own=poolOwn(),o=cardOwners(c);return (own.char&&o.char)||(own.setting&&o.setting)||(own.none&&o.none)||false;
}
/* ④ 구상 탭에서 인물 · 설정 보드를 보고 있으면 '이 인물만 / 전체' (기억함 · 기본은 전체) */
const poolMineKey=()=>UI.mode==='story'&&!UI.folderView&&charById(UI.sel)?UI.sel:null;
const poolMine=()=>!!UIP.pmine&&poolMineKey();
const poolCharF=()=>poolMine()||UI.pchar;      // 지금 거르는 인물 (스위치가 켜져 있으면 그 인물)
const poolMatch=c=>poolPass(c)&&(!poolCharF()||eff(c).includes(poolCharF())||(UI.pnew&&UI.pnew.has(c.id)))&&(!UI.pq.trim()||c.text.toLowerCase().includes(UI.pq.trim().toLowerCase())||(UI.pnew&&UI.pnew.has(c.id)));      // 사용 탭만 빼고 지금 목록 조건 전부 (방금 만든 카드는 인물 · 찾는 말과 상관없이 · 사용 탭도 아래에서 같이)
/* 거르기: 인물 · 분류 · 연결을 한 메뉴에 (예전에는 '이 인물만' 줄 · 분류 칩 줄 · 머리의 필터 아이콘 세 곳). 걸린 조건은 버튼에 글자로 보이고 ✕ 로 모두 풂 */
function poolFilterOff(){UI.pchar='';UIP.pmine=false;S.settings.kindFilter=[];delete UIP.pown;saveUIP();saveNow();renderAll()}
function poolFilterBtn(){
  const mk=poolMineKey(),who=charById(poolCharF()),ks=kindsOn(),own=poolOwn();
  const on=[who&&!poolMine()?who.name:'',ks.map(id=>kindOf(id).name).join(', '),poolOwnAll()?'':[['char','인물 노트'],['setting','설정 노트'],['none','연결 없음']].filter(([k])=>own[k]).map(x=>x[1]).join(', ')||'연결 조건'].filter(Boolean);
  const pick=v=>{UIP.pmine=false;UI.pchar=v;saveUIP();renderPool()};
  const b=h('button',{class:'pfbtn'+(on.length?' fon':''),'data-pop':'1',title:'거르기 — 인물 · 분류 · 연결',onclick:()=>popMenu(b,()=>[{title:'인물'},
    ...(mk?[{label:`${charById(mk).name}만 (보는 보드를 따라감)`,on:!!poolMine(),keep:true,fn:()=>{UIP.pmine=!UIP.pmine;UI.pchar='';saveUIP();renderPool()}}]:[]),
    ...(poolMine()?[]:[{node:S.characters.length>CHAR_FIND_MIN?charFind(UI.pchar,v=>{closePop();pick(v)}):sel([['','모든 인물'],...S.characters.map(c=>[c.id,c.name])],UI.pchar,pick,'psel')}]),
    'sep',{title:'분류'},...S.kinds.map(k=>({label:k.name,sw:k.colorMode==='random'?RANDOM_BG:k.color,on:poolKinds().includes(k.id),keep:true,fn:()=>toggleKind(k.id)})),
    'sep',{title:'연결된 노트'},...[['char','인물 노트'],['setting','설정 노트'],['none','연결 없음']].map(([k,n])=>({label:n,on:!!poolOwn()[k],keep:true,fn:()=>{UIP.pown=Object.assign(poolOwn(),{[k]:!poolOwn()[k]});saveUIP();renderPool()}}))])},
    icon('filter'),h('span',{},on.join(' · ')||'거르기'));
  return h('span',{class:'pfw'},b,on.length?h('button',{class:'pfx',title:'거르기 모두 풀기','aria-label':'거르기 모두 풀기',onclick:poolFilterOff},'✕'):null);
}
/* 보는 보드의 인물만: 자주 켜고 끄므로 거르기 메뉴 밖에도 둠 */
function poolMineBtn(){
  const mk=poolMineKey();if(!mk)return null;const on=!!poolMine();
  return h('button',{class:'pfbtn pfmine'+(on?' fon':''),'aria-pressed':on?'true':'false',title:on?'모든 카드 보기':'보고 있는 보드의 카드만 (보드를 따라감)',onclick:()=>{UIP.pmine=!UIP.pmine;UI.pchar='';saveUIP();renderPool()}},h('span',{},charById(mk).name+'만'));
}
/* 오른쪽 목록은 처음엔 몇 장만 그리고, 아래로 내려 ‘더 보기’ 가까이 가면 저절로 더 그림
   (큰 작품에서 카드 하나만 바꿔도 목록 전체의 글 높이 · 말 표시를 재느라 느려지던 것) */
const POOL_FIRST=24;
const POOLIO=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting&&e.target.isConnected){POOLIO.unobserve(e.target);e.target.click()}}),{root:$('pool'),rootMargin:'0px 0px 500px 0px'});
const poolMoreSoon=b=>{requestAnimationFrame(()=>{if(b.isConnected)POOLIO.observe(b)});return b};
function renderPool(){
  const pl=$('pool'),st=pl.scrollTop,sig0=renderPool.sig;      // 카드를 옮겨도 오른쪽 목록의 보던 자리를 유지 (필터가 바뀌면 처음부터)
  const _fl=FLIPON?null:flipRecord();try{renderPool0();peekWrap('pool')}finally{flipPlay(_fl)}
  if(st&&renderPool.sig===sig0){pl.scrollTop=st;requestAnimationFrame(()=>{pl.scrollTop=st;requestAnimationFrame(()=>{pl.scrollTop=st})})}
}
/* 요약 크기: 3줄을 넘는 글은 3줄까지만 보이고(⋯), 카드를 누르면 펼쳐짐 (같은 곳을 다시 누르면 접힘) */
const XLINES=3;
function markClips(list){
  const on=(UIP.ps||'m')==='x';
  (list||document.querySelector('#pool .plist')||document).querySelectorAll('.kcard.pool').forEach(c=>{
    const w=c.querySelector('.kwrap'),ta=c.querySelector('.ktext');if(!w||!ta)return;
    if(!on){w.style.maxHeight='';c.classList.remove('xclip','xo');return}
    const cs=getComputedStyle(ta),lh=parseFloat(cs.lineHeight)||ta.clientHeight/3,lim=lh*XLINES+(parseFloat(cs.paddingTop)||0)+(parseFloat(cs.paddingBottom)||0);
    const full=ta.scrollHeight>lim+lh*.5;c.classList.toggle('xclip',full);
    w.dataset.lim=lim;if(!w.classList.contains('xanim'))w.style.maxHeight=(full&&!c.classList.contains('xo'))?lim+'px':''})
}
function xpopClose(){document.querySelectorAll('.xpop').forEach(x=>x.remove())}
function xpopOpen(c){      // 팝업으로 보기: 카드 전체를 그 자리 위에 띄움 (바깥을 누르거나 Esc로 닫힘)
  xpopClose();const id=c.dataset.id,card=cardById(id);if(!card)return;
  const r=c.getBoundingClientRect(),pop=h('div',{class:'xpop'},kcard(card,'pool'));
  pop.style.cssText=`left:${Math.max(8,Math.min(innerWidth-r.width-8,r.left))}px;top:${Math.max(8,r.top)}px;width:${r.width}px`;
  document.body.append(pop);fitAll(pop);hlLayoutAll(pop);
  requestAnimationFrame(()=>{const b=pop.getBoundingClientRect();if(b.bottom>innerHeight-8)pop.style.top=Math.max(8,innerHeight-8-b.height)+'px'});
  const off=ev=>{if(pop.contains(ev.target))return;xpopClose();document.removeEventListener('pointerdown',off,true)};setTimeout(()=>document.addEventListener('pointerdown',off,true),0);
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.querySelector('.xpop')){xpopClose()}},true);
document.addEventListener('click',e=>{
  if((UIP.ps||'m')!=='x')return;const w=e.target.closest&&e.target.closest('#pool .kcard.pool .kwrap');if(!w)return;
  const c=w.closest('.kcard.pool');if(!c.classList.contains('xclip')||c.classList.contains('editing'))return;
  if((UIP.xm||'slide')==='pop'){xpopOpen(c);return}
  const ta=c.querySelector('.ktext'),cs=getComputedStyle(ta),full=ta.scrollHeight+(parseFloat(cs.paddingTop)||0)*0,lim=+w.dataset.lim||w.offsetHeight;
  const done=()=>{w.classList.remove('xanim');w.style.transition='';markClips($('pool').querySelector('.plist'));masonry()};
  if(w._xt){clearTimeout(w._xt)}
  w.classList.add('xanim');w.style.transition='max-height .28s ease';
  if(c.classList.contains('xo')){      // 접기: 지금 높이에서 3줄 높이로 부드럽게
    w.style.maxHeight=w.offsetHeight+'px';void w.offsetHeight;w.style.maxHeight=lim+'px';w._xt=setTimeout(()=>{c.classList.remove('xo');done()},300)}
  else{      // 펴기: 3줄 높이에서 전체 높이로 부드럽게
    c.classList.add('xo');w.style.maxHeight=lim+'px';void w.offsetHeight;w.style.maxHeight=full+'px';w._xt=setTimeout(()=>{w.style.maxHeight='';done()},300)}
},true);
/* 오른쪽 목록 배치: 등록 순서대로 가장 짧은 열에 차례로 쌓음 (왼→오른쪽, 위→아래 · 아래 빈틈 최소) */
function masonry(list){
  list=list||document.querySelector('#pool .plist');if(!list||!list._groups)return;
  list._groups.forEach(g=>masonry1(list,g.mrow,g.cards));
}
function masonry1(list,mrow,cards){
  if(!mrow||!mrow.isConnected)return;
  const a=document.activeElement;if(list._mn&&a&&mrow.contains(a)&&/TEXTAREA|INPUT|SELECT/.test(a.tagName))return;      // 쓰는 중인 카드를 옮겨 붙이면 글 쓰기가 풀리고 빈 카드는 지워짐 → 다 쓰고 나갈 때 맞춤(masonSoon)
  const W=mrow.clientWidth;if(!W)return;
  const small=(UIP.ps||'m')==='s',gap=small?8:10,min={s:168,m:230,l:320,x:230}[UIP.ps||'m'];
  const n=Math.max(1,Math.floor((W+gap)/(min+gap)));
  let cols=[...mrow.children];
  if(cols.length!==n){mrow.replaceChildren();cols=Array.from({length:n},()=>h('div',{class:'mcol'}));mrow.append(...cols);cards.forEach((c,i)=>cols[i%n].append(c));fitAll(mrow)}      // 같은 폭에서 높이를 재기 위해 먼저 고르게 나눔
  const hs=cards.map(c=>c.offsetHeight),tot=cols.map(()=>0),pick=cards.map((c,i)=>{let m=0;for(let k=1;k<n;k++)if(tot[k]<tot[m]-.5)m=k;tot[m]+=hs[i]+gap;return m});
  cols.forEach((col,k)=>{const want=cards.filter((c,i)=>pick[i]===k),now=col.children;if(now.length!==want.length||want.some((c,i)=>now[i]!==c))col.append(...want)});      // 열 안에서도 순서대로 · 이미 맞으면 건드리지 않음
  list._mn=n;
}
let masonT=0;const masonSoon=()=>{clearTimeout(masonT);masonT=setTimeout(()=>{const a=document.activeElement;if(a&&a.closest&&a.closest('#pool')&&/TEXTAREA|INPUT|SELECT/.test(a.tagName))return;masonry()},160)};
document.addEventListener('focusout',e=>{if(e.target.closest&&e.target.closest('#pool .plist'))masonSoon()});
/* ① 오른쪽 목록 나누기: 방금(⑤ 보드에 막 쓴 카드) → 별 붙인 카드 → 날짜(오늘 · 어제 · 이번 주 · 지난주 · 이번 달 · 달) 또는 ⑨ 인물별
   날짜는 지금 정렬 기준(등록일 / 수정일)을 따름 · 순서는 정렬된 그대로 (묶음은 처음 나온 순서) */
const DAYMS=864e5;
function poolDay(t){
  if(!t)return '날짜 모름';
  const d0=new Date();d0.setHours(0,0,0,0);const t0=d0.getTime();
  if(t>=t0)return t>Date.now()+DAYMS?'날짜 모름':'오늘';      // 기기 시계가 앞서 있던 카드는 '오늘'로 (아주 먼 미래면 모름)
  if(t>=t0-DAYMS)return '어제';
  const w0=t0-((d0.getDay()+6)%7)*DAYMS;      // 이번 주 월요일
  if(t>=w0)return '이번 주';
  if(t>=w0-7*DAYMS)return '지난주';
  const d=new Date(t),n=new Date();
  if(d.getFullYear()===n.getFullYear())return d.getMonth()===n.getMonth()?'이번 달':`${d.getMonth()+1}월`;
  return `${d.getFullYear()}년 ${d.getMonth()+1}월`;
}
function poolCharKey(c){      // 인물별 묶기: 연결된 인물 중 목록 순서가 가장 앞인 인물 (인물이 없으면 설정 노트, 둘 다 없으면 '연결 없음')
  const ids=eff(c).map(charById).filter(Boolean);if(!ids.length)return '';
  const ix=e=>S.characters.indexOf(e)+(e.kind==='setting'?1e6:0);
  return ids.sort((a,b)=>ix(a)-ix(b))[0].id;
}
function poolSections(items,pv,nr){
  const out=[],add=(key,label,cls)=>{let g=out.find(x=>x.key===key);if(!g){g={key,label,cls,cards:[]};out.push(g)}return g};
  const just=UI.pjust&&items.find(c=>c.id===UI.pjust);
  if(just)add('just','방금','just').cards.push(just);
  let rest=items.filter(c=>c!==just);
  if(nr){const nc=rest.filter(c=>{const n=nearOf(c);return n>=nr[0]&&n<=nr[1]});      // ③ 정리하는 날: 보고 있는 화 근처에 연필로 둔 카드를 맨 위에 (화 번호 순)
    if(nc.length){const g=add('near',`✎ 이 근처(${nr[0]}–${nr[1]}화)에 둔 카드`,'near');g.cards=nc;g.n=nc.length;rest=rest.filter(c=>!nc.includes(c))}}
  if(UIP.pgroup==='char'&&!poolMine()){
    rest.forEach(c=>{const k=poolCharKey(c),e=charById(k);add('c:'+k,e?e.name:'연결 없음').cards.push(c)});
    const ix=g=>{const e=charById(g.key.slice(2));return e?S.characters.indexOf(e)+(e.kind==='setting'?1e6:0):2e6};
    const top=out.filter(g=>g.cls),gs=out.filter(g=>!g.cls).sort((a,b)=>ix(a)-ix(b));gs.forEach(g=>g.n=g.cards.length);
    return [...top,...gs];
  }
  rest.forEach(c=>{if(c.star)add('star','꼭 쓸 것').cards.push(c);else add('d:'+poolDay(pv(c)),poolDay(pv(c))).cards.push(c)});
  return out;
}
/* ⑤ '방금': 구상 보드에서 새로 쓴 카드를 목록 맨 위에 잠깐 표시 — 다른 카드를 쓰거나, 그 카드가 아닌 곳을 누르면 사라짐 */
function poolJust(id){UI.pjust=id||null}
document.addEventListener('pointerdown',e=>{
  if(!UI.pjust)return;const t=e.target.closest&&e.target.closest('[data-id]');
  if(t&&t.dataset.id===UI.pjust)return;
  if(e.target.closest&&e.target.closest('.pop,#pool .phead,#pool .pquick'))return;      // 메뉴 · 목록 머리를 만지는 건 그대로
  UI.pjust=null;setTimeout(()=>{if(!UI.pjust)renderPool()},0);
},true);
document.addEventListener('input',e=>{      // 보드에서 쓰는 글이 '방금' 카드에도 바로 보이게 (같은 카드)
  if(!UI.pjust||!e.target.closest)return;const b=e.target.closest('.kcard.board');if(!b||b.dataset.id!==UI.pjust)return;
  const pc=document.querySelector(`#pool .kcard.pool[data-id="${UI.pjust}"]`);if(!pc)return;
  const ta=pc.querySelector('.ktext'),mir=pc.querySelector('.kmir');if(!ta)return;ta.value=e.target.value;if(mir)hlFill(mir,ta.value);
  clearTimeout(poolJust.t);poolJust.t=setTimeout(masonSoon,120);
});
/* 인물이 많을 때: 고르기 상자 대신 글자로 찾아 고르기 (최근에 고른 인물이 위에) */
const CHAR_FIND_MIN=8;
function charFind(cur,onPick){
  const rec=(UIP.pcrec||[]).filter(id=>charById(id));
  const pick=id=>{if(id){UIP.pcrec=[id,...rec.filter(x=>x!==id)].slice(0,5);saveUIP()}onPick(id)};
  const list=h('div',{class:'cfind-l'});
  const row=(id,name,color)=>h('button',{class:'pi'+(id===cur?' on':''),onclick:()=>pick(id)},h('span',{class:'ck'},id===cur?'✓':''),color?h('i',{class:'psw',style:`background:${color}`}):null,h('span',{class:'pl'},name));
  const draw=q=>{q=(q||'').trim().toLowerCase();list.textContent='';
    if(!q){list.append(row('','모든 인물'));
      const r=rec.map(charById);if(r.length){list.append(h('div',{class:'cfind-t'},'최근'),...r.map(c=>row(c.id,c.name,c.color)),h('div',{class:'cfind-t'},'모두'))}}
    const m=S.characters.filter(c=>!q||(c.name||'').toLowerCase().includes(q)||(c.aliases||[]).some(a=>String(a).toLowerCase().includes(q)));
    list.append(...m.map(c=>row(c.id,c.name,c.color)));
    if(q&&!m.length)list.append(h('div',{class:'cfind-t'},'맞는 인물이 없어요'))};
  const inp=h('input',{class:'cfind-i',placeholder:`인물 ${S.characters.length}명 중 찾기`,oninput:e=>draw(e.target.value),
    onkeydown:e=>{if(e.isComposing)return;e.stopPropagation();if(e.key==='Enter'){const b=list.querySelector('button:not(.on)')||list.querySelector('button');if(b&&inp.value.trim())b.click()}else if(e.key==='Escape')closePop()}});
  draw('');setTimeout(()=>inp.focus(),0);
  return h('div',{class:'cfind'},inp,list);
}
function renderPool0(){
  idxClear();
  const p=$('pool'),ps=UIP.ps||'m',refs=[UI.sel,UI.wpOwner,UI.wqkind];if(p.dataset.ps!==ps)p.dataset.ps=ps;if(p.dataset.pu!==UI.pused)p.dataset.pu=UI.pused;
  p.classList.toggle('cl',poolClosed()&&UI.peek!=='pool');
  const ch=paint(p,refs,t=>buildPool(t,refs)),list=p.querySelector('.plist');
  if(!ch)p.querySelectorAll('.kcard[data-id]').forEach(e=>{e.classList.toggle('selc',SELCARD===e.dataset.id);e.classList.toggle('msel',MSEL.has(e.dataset.id))});
  if(!list||!ch&&list._pw===p.clientWidth)return;      // 그대로고 폭도 그대로면 다시 쌓지 않음
  list._pw=p.clientWidth;
  fitAll(p);markClips(list);masonry(list);hlLayoutAll(p);
  requestAnimationFrame(()=>{if(!list.isConnected)return;fitAll(p);markClips(list);masonry(list)});      // 레이아웃이 자리 잡은 뒤 한 번 더 (접힘 판단은 실제 높이가 필요)
}
function buildPool(p,refs){      // refs: 그린 카드 객체를 담아 줌 (render.js paint)
  if(poolClosed()&&UI.peek!=='pool'){p.append(h('button',{class:'ctab ctab-r',onmouseenter:()=>peekSoon('pool'),onfocus:()=>startPeek('pool',true),title:UI.mode==='wiki'?'정리할 메모 펴기':'장면 · 대사 목록 펴기',onclick:()=>togglePool()},icon('panelR')));return}
  if(UI.mode==='wiki'){refs.push(...S.cards.filter(c=>isWikiKind(c.kind)));return renderWikiPool(p)}      // 위키 탭: 아직 정리 안 한 메모만 (features/wiki.js)
  const sizeRow=()=>h('div',{class:'psize'},segOld([['i','아이콘'],['x','요약'],['s','소'],['m','중'],['l','대']],frIcons()?'i':(UIP.ps||'m'),k=>{if(k==='i')UIP.pico=true;else{UIP.pico=false;UIP.ps=k}saveUIP();closePop();renderPool()}));      // ⑥ 크기는 한 줄 (아이콘 → 요약 → 소 · 중 · 대)
  const vb=h('button',{class:'cbtn pvbtn','data-pop':'1',title:'보기 — 크기 · 묶기 · 정렬',onclick:()=>
    popMenu(vb,()=>[{title:'크기'},{node:sizeRow()},
      ...(!frIcons()&&(UIP.ps||'m')==='x'?[{title:'요약 카드를 누르면'},...[['slide','그 자리에서 펼치기'],['pop','팝업으로 보기']].map(([k,n])=>({label:n,on:(UIP.xm||'slide')===k,keep:true,fn:()=>{UIP.xm=k;saveUIP();renderPool()}}))]:[]),
      ...(poolMine()?[]:['sep',{title:'묶기'},{node:h('div',{class:'psize'},segOld([['','없음 (날짜)'],['char','인물별']],UIP.pgroup==='char'?'char':'',k=>{UIP.pgroup=k||undefined;if(!k)delete UIP.pgroup;saveUIP();closePop();renderPool()}))}]),      // ⑨ 인물별로 묶기 (이 인물만 볼 때는 필요 없음)
      'sep',{title:'정렬 (꼭 쓸 것은 늘 위)'},...[['created','등록일'],['updated','수정일']].map(([k,n])=>({label:n,on:poolSort().by===k,keep:true,fn:()=>{UIP.psort=k;saveUIP();renderPool()}})),
      ...[['desc','최신 순 ↓'],['asc','오래된 순 ↑']].map(([k,n])=>({label:n,on:poolSort().dir===k,keep:true,fn:()=>{UIP.pdir=k;saveUIP();renderPool()}}))])},icon('sort'));
  const sb=h('button',{class:'cbtn psbtn'+(UI.pq?' fon':''),title:'이 목록에서 찾기 (전체 검색은 위쪽 돋보기 · ⌘F)',onclick:()=>{UI.psOpen=!UI.psOpen;if(!UI.psOpen)UI.pq='';renderPool();if(UI.psOpen)setTimeout(()=>{const i=document.querySelector('#pool .psearch');if(i)i.focus()})}},icon('search'));
  const left=S.cards.filter(c=>poolMatch(c)&&!episodeOf(c.id)).length;      // 지금 조건에서 아직 화 · 보관 칸에 안 넣은 장수 (미사용 탭에 붙임 · 줄어드는 만큼 정리된 것)
  p.append(h('div',{class:'phead'},h('b',{title:'쓰고 싶은 장면 · 대사'},h('span',{class:'pt-l'},'쓰고 싶은 장면'),h('span',{class:'pt-s'},'장면')),h('span',{class:'sp'}),sb,vb,ptog('pool')));
  const qi=h('input',{placeholder:`한 줄 쓰고 Enter → ${kindOf(quickKind()).name}`,
    onkeydown:e=>{if(e.key!=='Enter'||e.isComposing)return;const v=qi.value.trim();if(!v)return;
      act(()=>{const c=newCard(quickKind(),v);autoLinkCard(c);const pm=poolMine();if(pm&&!eff(c).includes(pm)){c.chars.push(pm);c.offChars=(c.offChars||[]).filter(x=>x!==pm)}S.cards.unshift(c);(UI.pnew=UI.pnew||new Set()).add(c.id);ensureKindVisible(c.kind)});setTimeout(()=>{const i=document.querySelector('#pool .pquick input');if(i)i.focus()})}});
  qi.placeholder='한 줄 쓰고 Enter';qi.title=`Enter → ${kindOf(quickKind()).name}`;
  const si=UI.psOpen||UI.pq?h('input',{class:'psearch',placeholder:'이 목록에서 찾기 (Esc 닫기)',value:UI.pq,oninput:e=>{UI.pq=e.target.value;clearTimeout(renderPool.t);renderPool.t=setTimeout(()=>{const a=document.activeElement===e.target,s=e.target.selectionStart;renderPool();if(a){const i=document.querySelector('#pool .psearch');if(i){i.focus();i.setSelectionRange(s,s)}}},220)},
    onkeydown:e=>{if(e.key==='Escape'&&!e.isComposing){e.stopPropagation();UI.pq='';UI.psOpen=false;renderPool()}}}):null;
  p.append(h('div',{class:'pquick'},qi,si,h('div',{class:'ptabrow'},tabs([['unused',`안 쓴 ${left}`],['used','쓴'],['all','전체']],UI.pused,k=>{UI.pused=k;renderPool()}),h('span',{class:'sp'}),poolMineBtn(),poolFilterBtn())));
  const list=h('div',{class:'plist'});
  const sig=`${poolKinds().join()}|${JSON.stringify(poolOwn())}|${poolSort().by}${poolSort().dir}|${poolCharF()}|${UIP.pgroup||''}|${UI.pused}|${UI.pq}`;if(renderPool.sig!==sig){UI.poolLimit=POOL_FIRST;renderPool.sig=sig}      // 필터가 바뀌면 처음부터
  const ICON=frIcons(),lim=ICON?Math.max(UI.poolLimit||POOL_FIRST,300):UI.poolLimit||POOL_FIRST;      // 새단장 아이콘은 가벼워서 한 번에 더 많이
  const ps=poolSort(),pv=c=>ps.by==='updated'?(c.updated||c.created||0):(c.created||0),pd=ps.dir==='asc'?1:-1;
  const cmp=(a,b)=>(b[0].star?1:0)-(a[0].star?1:0)||(pv(a[0])-pv(b[0]))*pd||(a[1]-b[1])*(ps.dir==='asc'?-1:1);      // 별(꼭 쓸 것) → 고른 기준
  const items=S.cards.filter(c=>{const u=!!episodeOf(c.id);return poolMatch(c)&&(UI.pused==='all'||(UI.pused==='used'?u:!u)||(UI.pnew&&UI.pnew.has(c.id)))})
    .map((c,i)=>[c,i]).sort(cmp).map(x=>x[0]);
  const nr=UI.pused==='used'?null:nearRange();
  if(nr){const inR=c=>{const n=nearOf(c);return n>=nr[0]&&n<=nr[1]};const nc=items.filter(inR).sort((a,b)=>nearOf(a)-nearOf(b));if(nc.length){const rest=items.filter(c=>!inR(c));items.length=0;items.push(...nc,...rest)}}      // 근처 카드는 '더 보기'에 묻히지 않게 맨 앞으로
  const secs=poolSections(items,pv,nr);list._groups=[];      // 묶음은 전체로 나눈 뒤(묶음 옆 숫자가 진짜 개수) 보이는 순서대로 lim 장까지만 그림
  {let left=lim;secs.forEach(sec=>{sec.cards=sec.cards.slice(0,Math.max(0,left));left-=sec.cards.length});for(let i=secs.length-1;i>=0;i--)if(!secs[i].cards.length)secs.splice(i,1)}
  if(ICON)list.classList.add('frics');      // 새단장: 작은 포스트잇 아이콘 (features/fresh.js)
  secs.forEach(sec=>refs.push(...sec.cards));
  secs.forEach(sec=>{
    if(sec.label&&sec.cls!=='just'&&(sec.cls==='near'||(UIP.pgroup==='char'&&!poolMine())||secs.filter(x=>x.cls!=='just').length>1))list.append(h('div',{class:'pdiv'+(sec.cls?' '+sec.cls:'')},h('span',{},sec.label),sec.n?h('small',{},sec.n):null));      // 묶음이 하나뿐이면(예: 다 오늘 쓴 것) 머리 없이 · '방금'은 카드 안에 표시
    const mark=el=>{if(sec.cls==='just'){el.classList.add('pjust')}return tlWikiMark(el,cardById(el.dataset.id))};
    if(ICON){sec.cards.forEach(c=>list.append(mark(frIcon(c))));return}
    const mrow=h('div',{class:'mrow'}),cards=sec.cards.map(c=>{const el=mark(kcard(c,'pool'));if(sec.cls==='just'){const b=el.querySelector('.khead');if(b)b.insertBefore(h('span',{class:'kjust',title:'방금 보드에 쓴 카드 — 보드와 같은 카드예요'},'방금'),b.children[1]||null)}return el});      // 많을 때는 나눠서 그림 (스크롤하면 더 불러옴)
    if(cards.length){list.append(mrow);list._groups.push({mrow,cards})}
  });
  if(items.length>lim)list.append(poolMoreSoon(h('button',{class:'quiet morebtn',style:'width:100%;margin-top:10px',onclick:()=>{const st=$('pool').scrollTop;UI.poolLimit=lim+(ICON?300:80);renderPool();$('pool').scrollTop=st}},`＋ ${items.length-lim}장 더 보기`)));
  const tidy=UI.pused==='unused'&&S.cards.length&&!S.cards.some(c=>!c.discarded&&!shelfOf(c.id)&&!episodeOf(c.id));      // 필터 때문이 아니라 다 정리해서 빈 것
  if(!list.children.length)list.append(h('div',{class:'empty'},tidy?'다 정리했어요. 남은 카드를 모두 화나 보관 칸에 넣었어요.':S.cards.length?'조건에 맞는 카드가 없어요.':'쓰고 싶은 장면이나 대사를 위에 한 줄씩 적어 보세요.',
    tidy?null:S.cards.length?h('div',{},h('button',{class:'quiet',style:'margin-top:8px',onclick:()=>{UI.pq='';UI.psOpen=false;UI.pused='all';poolFilterOff()}},'필터 모두 풀기')):h('div',{},h('button',{class:'on',style:'margin-top:10px',onclick:()=>{const i=document.querySelector('#pool .pquick input');if(i)i.focus()}},'첫 카드 쓰기'))));
  const back=id=>{const c=cardById(id);return c&&(c.discarded||episodeOf(id)||shelfOf(id))};      // 목록으로 돌아올 수 있는 카드 (화 · 보관 칸 · 무덤)
  list.addEventListener('dragover',e=>{if(BRDRAG||DRAG&&back(DRAG.id)){e.preventDefault();list.classList.add('over')}});
  list.addEventListener('dragleave',e=>{if(!list.contains(e.relatedTarget))list.classList.remove('over')});
  list.addEventListener('drop',e=>{e.preventDefault();list.classList.remove('over');if(BRDRAG)return brDropPool();if(DRAG){const id=DRAG.id;DRAG=null;if((cardById(id)||{}).discarded)reviveCards([id]);else unplaceCard(id)}});
  p.append(list);
  // 맨 아래 무덤: 기한이 지났거나 폐기한 카드 (접어 둠 · 열어서 누르면 되살리기, 끌어서 화 · 보관 칸에 넣어도 되살아남)
  const gc=UI.pused==='used'?[]:graveCards().filter(c=>poolKinds().includes(c.kind));
  if(gc.length){
    const open=!!UIP.pgrave,gs=h('div',{class:'pgrave'+(open?' open':'')},
      h('button',{class:'pgh',title:open?'무덤 접기':'무덤 열기 — 눌러서 보고 되살려요',onclick:()=>{UIP.pgrave=!open;saveUIP();renderPool()}},h('span',{class:'car'},open?'▾':'▸'),'무덤',h('small',{},gc.length+'장')));
    if(open){const g=h('div',{class:'frics pgl'});gc.sort((a,b)=>(b.graveAt||0)-(a.graveAt||0)).slice(0,300).forEach(c=>g.append(frIcon(c)));gs.append(g)}
    p.append(gs);
  }
}
