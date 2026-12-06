/* ---------- 작품 서재: 작품이 많아도 찾기 쉽게 (PC: 서재 창 · ⌘O 빠른 전환 · 폰: 작품 시트) ----------
   작품마다 표지(색 + 그림)와 숫자(인물 · 카드 · 글자)를 보여 줌
   숫자는 저장할 때 작품 목록에 같이 적어 둔 것만 읽음 (storage/libraryCore.js statsOf) → 작품이 많아도 작품 파일을 열지 않음 */
const COVERS=['#e8a33d','#d1617a','#5b8fd6','#4aa37c','#9b72cf','#d9774a','#3fa3b0','#b39a3a','#7a8794'];
const COVER_EMOJI=['📖','✒️','🌙','⭐','🌿','🔥','🌊','🗝️','🎭','🕯️','☕','🌸','🍂','❄️','🏙️','🚪','🦋','🐈','🗡️','👑','💌','🎻','🧭','🪐'];
const workHash=id=>{let x=0;for(const ch of String(id))x=(x*31+ch.charCodeAt(0))>>>0;return x};
const coverOf=n=>n.cover||COVERS[workHash(n.id)%COVERS.length];
const emojiOf=n=>n.emoji||COVER_EMOJI[(workHash(n.id)>>>3)%COVER_EMOJI.length];
function fmtLen(n){      // 글자 수: 820 · 9천 · 3만 2천
  n=n||0;if(n<1000)return String(n);
  if(n<10000)return Math.floor(n/1000)+'천';
  const m=Math.floor(n/10000),k=Math.floor(n%10000/1000);return m+'만'+(k?' '+k+'천':'');
}
function agoStr(t){      // 고친 때: 방금 · 12분 전 · 3시간 전 · 어제 · 3일 전 · 11/2
  if(!t)return '';const d=Date.now()-t;
  if(d<2*60e3)return '방금';if(d<60*60e3)return Math.floor(d/60e3)+'분 전';
  const a=new Date(t),b=new Date();a.setHours(0,0,0,0);b.setHours(0,0,0,0);const days=Math.round((b-a)/864e5);
  if(days<=0)return Math.floor(d/3600e3)+'시간 전';if(days===1)return '어제';if(days<7)return days+'일 전';
  return shortDate(t);
}
/* 이름 찾기: 글자 그대로 또는 초성 (ㅂㄹ → 붉은 실) · 빈칸은 무시 → 맞은 글자 자리(Set) 또는 null */
const CHO='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
function nameMatch(name,q){
  const qs=[...String(q||'').toLowerCase()].filter(c=>!/\s/.test(c));if(!qs.length)return new Set();
  const cs=[];[...String(name)].forEach((c,i)=>{if(/\s/.test(c))return;const k=c.charCodeAt(0);
    cs.push({i,c:c.toLowerCase(),cho:k>=0xAC00&&k<=0xD7A3?CHO[Math.floor((k-0xAC00)/588)]:c.toLowerCase()})});
  const ok=(x,qc)=>x.c===qc||(CHO.includes(qc)&&x.cho===qc);
  for(let s=0;s+qs.length<=cs.length;s++)if(qs.every((qc,j)=>ok(cs[s+j],qc)))return new Set(qs.map((_,j)=>cs[s+j].i));
  return null;
}
function markName(name,hit){      // 맞은 글자만 <mark>
  if(!hit||!hit.size)return name;const f=document.createDocumentFragment();
  [...String(name)].forEach((c,i)=>f.append(hit.has(i)?h('mark',{},c):c));return f;
}
const SHELF_SORTS=[['recent','최근 고친 순'],['name','이름순'],['created','만든 순'],['size','분량순']];
function sortWorks(list,how){
  const by={recent:(a,b)=>(b.updated||0)-(a.updated||0),name:(a,b)=>String(a.name).localeCompare(String(b.name),'ko'),
    created:(a,b)=>(b.created||0)-(a.created||0),size:(a,b)=>((b.stats&&b.stats.n)||0)-((a.stats&&a.stats.n)||0)};
  return [...list].sort(by[how]||by.recent);
}
const openWorks=()=>{refreshLib();return LIB?LIB.novels.filter(n=>!n.archived):[]};
const statLine=n=>n.stats?`인물 ${n.stats.p} · ${fmtLen(n.stats.n)}자`:(n.fresh?'빈 작품':'아직 열어 보지 않은 작품');

/* 작품 하나에 하는 일 (지금 연 작품이 아니어도) */
function shelfAfter(){refreshLib();renderTop();if(SHELF)SHELF.draw();if(PHONE&&PHONE.sheet&&PHONE.sheet.classList.contains('phshelf'))phWorkSheet()}
function togglePin(n){Repo.novels.meta(n.id,{pin:!n.pin});shelfAfter();toast(n.pin?`‘${n.name}’ 고정을 풀었어요`:`‘${n.name}’을(를) 고정했어요`)}
async function renameWork(n){
  const v=((await askText('작품 이름',n.name))||'').trim();if(!v||v===n.name)return;
  Repo.novels.rename(n.id,v);if(n.id===LIB.current)afterWorkChange();shelfAfter();
}
function dupWork(n){
  if(n.id===LIB.current)flushWork();
  const id=Repo.novels.duplicate(n.id,n.name+' (복사)');if(!id)return toast('복제하지 못했어요');
  shelfAfter();toast(`‘${n.name}’을(를) 복제했어요`);
}
async function archiveWork(n){
  if(n.id===LIB.current){await archiveCurrent();shelfAfter();return}
  if(!await askConfirm(`‘${n.name}’ 작품을 보관함으로 보낼까요?\n지우는 게 아니라서 보관함에서 언제든 복구할 수 있어요.`))return;
  if(!Repo.novels.archive(n.id))return toast('보관하지 못했어요');
  shelfAfter();toast(`‘${n.name}’을(를) 보관함으로 보냈어요`);
}
function restoreWork(n){Repo.novels.restore(n.id);shelfAfter();toast(`‘${n.name}’을(를) 복구했어요`)}
async function purgeWork(n){
  if(!await askConfirm(`‘${n.name}’을(를) 영구 삭제할까요?\n파일까지 완전히 지워져서 되돌릴 수 없어요.`))return;
  if(!await askConfirm('정말 영구 삭제할까요? 이 작품의 노트와 백업이 모두 사라져요.',{ok:'영구 삭제',danger:true}))return;
  Repo.novels.remove(n.id);shelfAfter();toast('영구 삭제했어요');
}
function setCover(n,patch){Repo.novels.meta(n.id,patch);shelfAfter()}
function coverPicker(n){      // 표지 색 · 그림 고르기 (팝오버 안에 넣는 칸)
  const sw=(c,label)=>h('button',{class:'cvsw'+((n.cover||'')===c?' on':''),style:c?`--c:${c}`:null,title:label||'',
    'aria-label':label||'표지 색',onclick:()=>{closePop();setCover(n,{cover:c})}},c?null:'자동');
  const em=e=>h('button',{class:'cvem'+((n.emoji||'')===e?' on':''),onclick:()=>{closePop();setCover(n,{emoji:e})}},e||'자동');
  return h('div',{class:'cvpick'},h('div',{class:'cvt'},'표지 색'),h('div',{class:'cvrow'},sw('','자동'),...COVERS.map(c=>sw(c))),
    h('div',{class:'cvt'},'표지 그림'),h('div',{class:'cvgrid'},em(''),...COVER_EMOJI.map(em)));
}
function workMenu(btn,n){
  const cur=n.id===LIB.current;
  popMenu(btn,[{title:n.name},
    cur?null:{label:'열기',fn:()=>{closeShelf();switchNovel(n.id)}},
    {label:n.pin?'고정 풀기':'고정',fn:()=>togglePin(n)},
    {label:'표지 바꾸기…',fn:()=>setTimeout(()=>popMenu(btn,[{node:coverPicker(n)}]),0)},
    {label:'이름 바꾸기…',fn:()=>renameWork(n)},{label:'복제',fn:()=>dupWork(n)},'sep',
    {label:'보관함으로…',fn:()=>archiveWork(n)}]);
}

/* ---------- 서재 창 (PC) ---------- */
let SHELF=null;
function closeShelf(){if(!SHELF)return;const r=SHELF.ret;SHELF.el.remove();document.removeEventListener('keydown',SHELF.key,true);SHELF=null;closePop();if(r&&document.contains(r))try{r.focus()}catch(e){}}
function showShelf(tab){
  if(!Repo.novels||!LIB)return;
  closePop();closeSearch();
  if(SHELF){SHELF.tab=tab||SHELF.tab;SHELF.draw();return}
  const st={tab:tab||'works',q:''};
  const q=h('input',{class:'wsq',type:'search',placeholder:'작품 이름으로 찾기 (초성도 돼요)','aria-label':'작품 찾기',
    oninput:()=>{st.q=q.value;drawBody()},onkeydown:e=>{if(e.key==='Enter'&&!e.isComposing){const t=body.querySelector('.wt,.wrow');if(t)t.click()}}});
  const tabs=h('div',{class:'seg wstabs'}),sortB=h('button',{class:'wssel','data-pop':'1',onclick:()=>popMenu(sortB,()=>SHELF_SORTS.map(([k,l])=>({label:l,on:(UIP.shSort||'recent')===k,fn:()=>{UIP.shSort=k;saveUIP();SHELF.draw()}})))});
  const viewB=h('div',{class:'seg wsview'});
  const body=h('div',{class:'wsb'});
  const box=h('div',{class:'wsbox',role:'dialog','aria-modal':'true','aria-label':'작품 서재'},
    h('div',{class:'wsh'},h('h2',{},'작품 서재'),tabs,h('label',{class:'wss'},icon('search'),q,h('kbd',{},IS_MAC?'⌘O':'Ctrl O')),sortB,viewB,
      h('button',{class:'on wsnew',onclick:async()=>{closeShelf();await newNovel()}},'＋ 새 작품'),
      h('button',{class:'cbtn',title:'닫기 (Esc)','aria-label':'닫기',onclick:closeShelf},'✕')),body);
  const el=h('div',{class:'wshelf',onmousedown:e=>{if(e.target===el)closeShelf()}},box);
  function drawHead(){
    refreshLib();const arch=LIB.novels.filter(n=>n.archived).length,act=LIB.novels.length-arch;
    tabs.replaceChildren(...[['works','작품',act],['archive','보관함',arch]].map(([k,l,c])=>h('button',{class:st.tab===k?'on':'','aria-pressed':String(st.tab===k),onclick:()=>{st.tab=k;SHELF.draw()}},l,' ',h('small',{},c))));
    sortB.replaceChildren((SHELF_SORTS.find(x=>x[0]===(UIP.shSort||'recent'))||SHELF_SORTS[0])[1],icon('chevD'));
    const v=UIP.shView||'grid';
    viewB.replaceChildren(...[['grid','grid','격자로 보기'],['list','list','목록으로 보기']].map(([k,ic,t])=>h('button',{class:v===k?'on':'',title:t,'aria-label':t,'aria-pressed':String(v===k),onclick:()=>{UIP.shView=k;saveUIP();drawBody()}},icon(ic))));
  }
  function tile(n,hit){
    const cur=n.id===LIB.current,more=h('button',{class:'wmore','data-pop':'1',title:'더 보기','aria-label':`‘${n.name}’ 더 보기`,onclick:e=>{e.stopPropagation();workMenu(more,n)}},'⋯');
    const open=()=>{if(cur)return closeShelf();closeShelf();switchNovel(n.id)};
    const s=n.stats;
    if((UIP.shView||'grid')==='list')return h('div',{class:'wrow'+(cur?' cur':''),role:'button',tabindex:'0',style:`--c:${coverOf(n)}`,onclick:open},
      h('span',{class:'wico'},emojiOf(n)),h('span',{class:'wnm'},markName(n.name,hit)),cur?h('span',{class:'wnow'},'지금 연 작품'):null,
      h('span',{class:'wst'},s?`인물 ${s.p} · 카드 ${s.c} · ${fmtLen(s.n)}자`:''),h('span',{class:'wft'},agoStr(n.updated)),n.pin?h('span',{class:'wpin',title:'고정'},'📌'):null,more);
    return h('div',{class:'wt'+(cur?' cur':''),role:'button',tabindex:'0',style:`--c:${coverOf(n)}`,onclick:open,'aria-label':n.name+(cur?' (지금 연 작품)':'')},
      h('div',{class:'wcv'},cur?h('span',{class:'wnow'},'지금 연 작품'):null,h('span',{class:'wem'},emojiOf(n))),more,
      h('div',{class:'wbd'},h('div',{class:'wnm'},markName(n.name,hit)),
        h('div',{class:'wst'},s?[h('span',{},'인물 ',h('b',{},s.p)),h('span',{},'카드 ',h('b',{},s.c)),h('span',{},h('b',{},fmtLen(s.n)),'자')]:h('span',{},n.fresh?'빈 작품':'열면 숫자가 보여요')),
        h('div',{class:'wft'},h('span',{},agoStr(n.updated)+' 고침'),n.pin?h('span',{class:'wpin',title:'고정'},'📌'):null)));
  }
  function drawBody(){
    const list=UIP.shView==='list'?'wsl':'wsg';body.textContent='';
    if(st.tab==='archive'){
      const arch=LIB.novels.filter(n=>n.archived).sort((a,b)=>(b.archivedAt||0)-(a.archivedAt||0));
      body.append(h('p',{class:'wsnote'},'보관한 작품은 지워지지 않고 여기에 있어요. 복구하면 다시 작품 목록에 나타나요.'));
      if(!arch.length)return body.append(h('p',{class:'wsempty'},'보관한 작품이 없어요.'));
      body.append(h('div',{class:'wsl'},...arch.map(n=>h('div',{class:'wrow arch',style:`--c:${coverOf(n)}`},h('span',{class:'wico'},emojiOf(n)),h('span',{class:'wnm'},n.name),
        h('span',{class:'wft'},`보관한 날 ${fmtFull(n.archivedAt||n.updated)}`),
        h('button',{onclick:()=>restoreWork(n)},'복구'),h('button',{class:'quiet danger',title:'디스크에서도 완전히 지워요',onclick:()=>purgeWork(n)},'영구 삭제')))));
      return;
    }
    let all=sortWorks(openWorks(),UIP.shSort);
    const hits=new Map();if(st.q.trim())all=all.filter(n=>{const m=nameMatch(n.name,st.q);if(m)hits.set(n.id,m);return !!m});
    if(!all.length)return body.append(h('p',{class:'wsempty'},st.q.trim()?`‘${st.q.trim()}’에 맞는 작품이 없어요.`:'작품이 없어요.'));
    const pins=st.q.trim()?[]:all.filter(n=>n.pin),rest=st.q.trim()?all:all.filter(n=>!n.pin);
    const sec=(t,arr)=>arr.length?[h('div',{class:'wssec'},t,h('small',{},arr.length)),h('div',{class:list},...arr.map(n=>tile(n,hits.get(n.id))))]:[];
    body.append(...sec('📌 고정',pins),...sec(st.q.trim()?'찾은 작품':pins.length?'모든 작품':'작품',rest));
  }
  const key=e=>{
    if(e.key==='Escape'&&!document.querySelector('.dlg')){if(POP){closePop();e.stopPropagation();return}e.preventDefault();e.stopPropagation();closeShelf();return}
    if(e.key==='Tab'&&!document.querySelector('.dlg')&&!POP){      // 창 안에서만 포커스 이동
      const f=[...box.querySelectorAll('button,input,[tabindex="0"]')].filter(x=>x.offsetParent);if(!f.length)return;
      const i=f.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus()}
    }
    if(e.key==='Enter'&&!e.isComposing&&e.target&&e.target.getAttribute&&e.target.getAttribute('role')==='button'&&box.contains(e.target)){e.preventDefault();e.stopPropagation();e.target.click()}
  };
  document.addEventListener('keydown',key,true);
  SHELF={el,key,ret:document.activeElement,get tab(){return st.tab},set tab(v){st.tab=v},draw:()=>{drawHead();drawBody()}};
  document.body.append(el);SHELF.draw();q.focus();
}

/* ---------- 빠른 전환 (⌘O): 몇 글자 치고 Enter ---------- */
function openWorkSwitch(){
  if(!Repo.novels||!LIB)return;
  if(PHONE)return phWorkSheet();
  closeShelf();closeSearch();closePop();
  const inp=h('input',{class:'spotin',placeholder:'작품 이름 (초성도 돼요)   ↑↓ 고르기 · Enter 열기','aria-label':'작품 찾기'});
  const list=h('div',{class:'sres'}),foot=h('div',{class:'qsf'},h('span',{},'↑↓ 고르기'),h('span',{},'↵ 열기'),h('span',{},(IS_MAC?'⌘':'Ctrl ')+'P 고정 · 풀기'),h('button',{class:'quiet',onclick:()=>{closeSearch();showShelf()}},'작품 서재…'));
  const box=h('div',{class:'spotbox qsw'},inp,list,foot),ov=h('div',{class:'spot',onmousedown:e=>{if(e.target===ov)closeSearch()}},box);
  let res=[],cur=0;
  const draw=()=>{
    list.textContent='';const q=inp.value;
    let all=openWorks();
    if(q.trim()){const hits=new Map();all=sortWorks(all.filter(n=>{const m=nameMatch(n.name,q);if(m)hits.set(n.id,m);return !!m}),'recent');res=all.map(n=>({n,hit:hits.get(n.id)}))}
    else{const s=sortWorks(all,'recent');res=[...s.filter(n=>n.pin),...s.filter(n=>!n.pin)].map(n=>({n}))}
    cur=Math.max(0,Math.min(cur,res.length-1));
    if(!res.length){list.append(h('div',{class:'sempty'},'맞는 작품이 없어요.'));return}
    res.forEach(({n,hit},i)=>list.append(h('div',{class:'sr'+(i===cur?' on':''),onmousemove:()=>{if(cur===i)return;cur=i;draw()},onclick:()=>go(i)},
      h('i',{class:'sdot',style:`--c:${coverOf(n)};background:${coverOf(n)}`}),
      h('span',{class:'sbody'},h('span',{class:'stitle'},markName(n.name,hit),n.pin?' 📌':'')),
      h('span',{class:'swhere no'},(n.id===LIB.current?'지금 연 작품 · ':'')+agoStr(n.updated)+(n.stats?' · 인물 '+n.stats.p:'')))));
  };
  const go=i=>{const r=res[i];if(!r)return;closeSearch();if(r.n.id!==LIB.current)switchNovel(r.n.id)};
  inp.addEventListener('input',()=>{cur=0;draw()});
  inp.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if(e.key==='ArrowDown'){e.preventDefault();cur=Math.min(res.length-1,cur+1);draw();list.children[cur]&&list.children[cur].scrollIntoView({block:'nearest'})}
    else if(e.key==='ArrowUp'){e.preventDefault();cur=Math.max(0,cur-1);draw();list.children[cur]&&list.children[cur].scrollIntoView({block:'nearest'})}
    else if(e.key==='Enter'){e.preventDefault();go(cur)}
    else if(e.key==='Escape'){e.preventDefault();closeSearch()}
    else if((e.metaKey||e.ctrlKey)&&e.code==='KeyP'){e.preventDefault();const r=res[cur];if(r){Repo.novels.meta(r.n.id,{pin:!r.n.pin});refreshLib();renderTop();draw()}}
  });
  document.body.append(ov);SPOT=ov;draw();inp.focus();
}
