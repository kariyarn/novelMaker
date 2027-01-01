/* ---------- 2) 전체 검색 (⌘F) ---------- */
let SPOT=null;
function closeSearch(){if(SPOT){SPOT.remove();SPOT=null}}
const normQ=t=>String(t||'').toLowerCase();
function snippet(text,toks,len=80){
  const t=String(text||'').replace(/\s+/g,' ').trim(),lo=normQ(t);let i=-1;
  for(const k of toks){const j=lo.indexOf(k);if(j>=0&&(i<0||j<i))i=j}
  const a=Math.max(0,(i<0?0:i)-22);return (a>0?'…':'')+t.slice(a,a+len)+(t.length>a+len?'…':'');
}
function markNodes(text,toks){
  const frag=document.createDocumentFragment(),lo=normQ(text);let i=0;
  const hits=[];toks.forEach(k=>{let p=0;while(k&&(p=lo.indexOf(k,p))>=0){hits.push([p,p+k.length]);p+=k.length}});
  hits.sort((a,b)=>a[0]-b[0]);
  hits.forEach(([a,b])=>{if(a<i)return;if(a>i)frag.append(text.slice(i,a));frag.append(h('mark',{},text.slice(a,b)));i=b});
  if(i<text.length)frag.append(text.slice(i));return frag;
}
const cardWhere=c=>{const e=episodeOf(c.id);return e?`${e.i+1}화`:shelfOf(c.id)?'보관':c.discarded?'무덤':c.filed?'위키':'안 씀'};      // 검색 결과 줄 끝에: 이 카드가 지금 어디 있는지
/* 검색 범위: 무엇을(전체 · 카드 · 인물/설정 · 위키 · 화) · 어느 인물의 카드만 */
const SGRP=[['','전체'],['card','카드'],['ent','인물 · 설정'],['wiki','위키'],['ep','화']];
const occOf=(text,toks)=>{const lo=normQ(text),o=[];toks.forEach(k=>{let p=0;while(k&&(p=lo.indexOf(k,p))>=0){o.push([p,k.length]);p+=k.length}});return o.sort((a,b)=>a[0]-b[0]).slice(0,9)};      // 카드 안에서 찾은 자리들 (앞에서부터 9곳까지)
const hitCount=(text,toks)=>{const lo=normQ(text);let n=0;toks.forEach(k=>{let p=0;while(k&&(p=lo.indexOf(k,p))>=0){n++;p+=k.length}});return n};
/* 오른쪽 미리 보기에 넣을 글 전체 */
const entFull=c=>[c.role,c.summary,c.memo,c.longGoal&&'장기 목표 — '+c.longGoal,...(c.goals||[]).map(g=>g.text&&'· '+g.text),...(c.fields||[]).map(f=>f.value&&`${f.label} — ${f.value}`)].filter(Boolean).join('\n\n');
const epFull=e=>[e.memo,...e.cardIds.map(cardById).filter(Boolean).map(c=>c.text)].filter(Boolean).join('\n\n');
const wkPlain=b=>{const d=document.createElement('div');d.innerHTML=wkClean(b).replace(/<br>|<\/(p|li|h3|h4|blockquote|tr)>/g,'$&\n').replace(/<\/t[dh]>/g,'$&  ');return d.textContent.trim()};
function recentRows(f={}){      // 검색어가 없을 때: 최근 고친 카드 · 위키 문서 (범위를 골랐으면 그 안에서)
  const who=f.who&&charById(f.who)?f.who:'',L=[];
  if(!f.grp||f.grp==='card')S.cards.forEach(c=>{if((c.text||'').trim()&&!c.discarded&&!c.filed&&(!who||eff(c).includes(who)))L.push({at:c.updated||c.created||0,kind:kindOf(c.kind).name,title:snippet(c.text,[],60),sub:eff(c).map(id=>charById(id).name).join(', ')||'미분류',color:kindOf(c.kind).color,card:c,where:cardWhere(c),full:()=>c.text,go:()=>goToCard(c.id)})});
  if((!f.grp||f.grp==='wiki')&&!who)wikiRows().forEach(r=>{const t=wkText(r.body);if(t.trim())L.push({at:r.updated||0,kind:'위키',title:rowTitle(r),sub:rowChain(r).slice(0,-1).map(rowTitle).join(' › '),color:'var(--acc)',full:()=>wkPlain(r.body),go:()=>goWikiRow(r.id)})});
  return L.sort((a,b)=>b.at-a.at).slice(0,12);
}
function runSearch(q,f={}){
  const toks=normQ(q).split(/\s+/).filter(Boolean),out=[];if(!toks.length)return {out,toks,all:0};
  const has=hay=>{const lo=normQ(hay);return toks.every(k=>lo.includes(k))};
  const want=g=>!f.grp||f.grp===g,who=f.who&&charById(f.who)?f.who:'';
  if(want('ent'))S.characters.forEach(c=>{
    if(who&&c.id!==who)return;
    const base=[c.name,(c.aliases||[]).join(' '),c.role,c.summary,c.memo,c.longGoal,(c.goals||[]).map(g=>g.text).join(' ')].join(' ');
    if(has(base))out.push({kind:c.kind==='setting'?'설정':'인물',title:c.name,sub:snippet([c.role,c.summary,c.memo,c.longGoal?'장기 목표 '+c.longGoal:'',(c.goals||[]).map(g=>g.text).join(' ')].filter(Boolean).join(' · '),toks),color:c.color,full:()=>entFull(c),go:()=>{if(UI.mode==='write')return dotWho(c.id);UI.mode='story';setSel(c.id)}});
    (c.fields||[]).filter(fd=>has(fd.label+' '+fd.value)).slice(0,6).forEach(fd=>out.push({kind:c.kind==='setting'?'설정':'인물',title:c.name+' · '+fd.label,sub:snippet(fd.value,toks),color:c.color,full:()=>fd.value,go:()=>{UI.mode='story';UIP.cl.sheet=false;setSel(c.id);UIP.cl.sheet=false;renderAll();setTimeout(()=>revealField(fd.id),80)}}));      // 시트 안의 여러 칸에서 찾으면 칸마다 한 줄 (누르면 그 칸으로)
  });
  if(want('card'))S.cards.forEach(c=>{if(who&&!eff(c).includes(who))return;
    if(has(c.text)){const n=hitCount(c.text,toks);out.push({kind:kindOf(c.kind).name,title:snippet(c.text,toks,60),sub:eff(c).map(id=>charById(id).name).join(', ')||'미분류',color:kindOf(c.kind).color,card:c,where:cardWhere(c),hits:n,occ:occOf(c.text,toks),full:()=>c.text,go:()=>goToCard(c.id)})}
    else{const b=(c.branches||[]).find(x=>has(x.text||''));      // 갈래에만 쓴 글도 찾음 → 그 카드의 갈래 지도로
      if(b)out.push({kind:'갈래',title:snippet(b.text,toks,60),sub:'본선: '+snippet(c.text,[],40),color:kindOf(c.kind).color,where:cardWhere(c),full:()=>b.text,go:()=>{goToCard(c.id);if(episodeOf(c.id))setTimeout(()=>brShow(c.id),50)}})}});
  if(want('card')&&!who)S.work.ideas.forEach(c=>{if(has(c.text))out.push({kind:'아이디어',title:snippet(c.text,toks,60),sub:'작품 노트',color:kindOf(c.kind).color,occ:occOf(c.text,toks),card:c,full:()=>c.text,go:()=>goToCard(c.id)})});
  if(!f.grp&&!who)[...DIAL_ALL.filter(d=>d[0]!=='find'&&(!d[3]||modeOn(d[3]))),['note','작품 노트',()=>{UI.mode='story';UI.folderView=null;setSel('work')}],['set','설정',()=>showSettings()],['help','도움말',()=>showShortcuts()],['trash','휴지통',()=>showTrash()]].forEach(([,n,fn])=>{      // 화면 · 기능 이름으로도: 마우스 없이 바로 가기
    if(has(n))out.push({kind:'바로가기',title:n,sub:'',color:'var(--acc)',go:fn})});
  if(want('ep')&&!who)S.episodes.forEach((e,i)=>{if(has((e.title||'')+' '+(e.memo||'')))out.push({kind:'화',title:`${i+1}화${e.title?' · '+e.title:''}`,sub:snippet(e.memo,toks),color:'var(--acc)',full:()=>epFull(e),go:()=>{if(UI.mode==='write')return wrOpenEp(i);UI.mode='tl';UI.tlScope=null;if((UIP.tlMode||'kanban')==='matrix')UIP.tlMode='kanban';renderAll();setTimeout(()=>{const col=document.querySelector(`[data-ep="${i}"]`);if(col){col.scrollIntoView({inline:'center',block:'start',behavior:smoothly()});flashEl(col)}},60)}})});
  if(want('wiki')&&!who)wikiRows().forEach(r=>{const t=wkText(r.body),tt=rowTitle(r);if(has(tt+' '+t))out.push({kind:'위키',title:tt,sub:rowChain(r).slice(0,-1).map(rowTitle).join(' › ')+(t?' · '+snippet(t,toks):''),color:'var(--acc)',full:()=>wkPlain(r.body),go:()=>goWikiRow(r.id)})});
  const order={'바로가기':-1,'인물':0,'설정':0,'위키':1,'화':1};
  out.sort((a,b)=>((order[a.kind]??2)-(order[b.kind]??2)));
  return {out:out.slice(0,60),toks,all:out.length};
}
function goTlCard(id,i,at){
  UI.tlScope=null;if(['matrix','shelf'].includes(UIP.tlMode))UIP.tlMode='kanban';renderAll();
  setTimeout(()=>{const col=document.querySelector(`#mid [data-ep="${i}"]`);if(col)tlFillCol(col,true);const el=document.querySelector(`#mid .kcard[data-id="${id}"]`),ta=el&&el.querySelector('.ktext');if(!el)return;
    el.scrollIntoView({block:'center',inline:'center'});selectCard(id);flashEl(el);if(at&&ta){enterEditList(el);ta.setSelectionRange(at[0],at[0]+at[1])}},60);
}
function goToCard(id,at){      // 카드가 있는 보드로 가서 보여줌 (필터에 가려져 있으면 보기를 '전체'로) · at=[위치, 길이]면 카드 글에서 그 자리를 골라 둠
  const c=cardById(id);if(!c)return;
  if(c.filed&&rowById(c.filed))return goWikiRow(c.filed);      // 위키에 넣은 메모는 그 행으로
  if(UI.mode==='write'&&!c.discarded&&!c.idea){wrJump(()=>wrOpen(id));const t=at&&wrTas().find(x=>x.dataset.id===id);if(t)t.setSelectionRange(at[0],at[0]+at[1]);return}      // 쓰기 화면에서 찾았으면 거기서 바로 열기
  UI.folderView=null;
  const E=UI.mode==='tl'&&episodeOf(id);if(E)return goTlCard(id,E.i,at);      // 타임라인에서 찾은, 화에 쓴 카드: 화면을 바꾸지 않고 그 화의 그 카드로
  if(!(onBoard()&&validSel()&&cardsOf(UI.sel).some(x=>x.id===id))){
    if(!onBoard())UI.mode='story';      // 타임라인 · 위키 · 관계망에서 부르면 구상으로
    const ids=eff(c);UI.sel=c.discarded?'grave':c.idea?'work':(ids[0]||'none');      // 무덤 카드는 무덤 보드에서
   sheetFor(UI.sel);saveUIP();
  }
  if(onBoard()&&!boardCards(UI.sel).some(x=>x.id===id)){S.settings.useFilter='all';S.settings.kindFilter=[];toast('보기를 “전체”로 바꿨어요')}
  UI.pused='all';renderAll();setTimeout(()=>{if(!panToBoardCard(id))revealCard(id);selectCard(id)},60);      // 보드에 있으면 보드에서만 (오른쪽 목록을 일부러 펴지 않음)
  if(at)setTimeout(()=>{const el=document.querySelector(`#mid .kcard.board[data-id="${id}"]`)||document.querySelector(`#pool .kcard[data-id="${id}"]`),ta=el&&el.querySelector('.ktext');if(!ta)return;
    if(el.classList.contains('board'))enterEdit(el);else enterEditList(el);ta.setSelectionRange(at[0],at[0]+at[1]);      // 그 자리를 칠해 둠 (textarea 는 칠한 곳까지 스크롤)
    const lh=parseFloat(getComputedStyle(ta).lineHeight)||20,ln=ta.value.slice(0,at[0]).split('\n').length-1;ta.scrollTop=Math.max(0,ln*lh-ta.clientHeight/2)},420);
}
function openSearch(){
  closeSearch();closePop();
  const inp=h('input',{class:'spotin',placeholder:'카드 · 인물 · 설정 · 위키 · 화 검색   (↑↓ 이동 · ←→ 분류 · Enter 열기 · Esc 닫기)',autofocus:true});
  const list=h('div',{class:'sres'}),prev=h('div',{class:'spv'}),box=h('div',{class:'spotbox find'},inp,h('div',{class:'spgrid'},list,prev)),ov=h('div',{class:'spot',onmousedown:e=>{if(e.target===ov)closeSearch()}},box);
  let res=[],cur=0;const F={grp:UI.sgrp||'',who:UI.swho||''};      // 검색 범위는 창을 다시 열어도 이어감 (앱을 다시 켜면 처음부터)
  const chipsBox=h('div',{class:'sfilt'});
  const drawChips=()=>{chipsBox.replaceChildren(...SGRP.map(([k,l])=>h('button',{class:'sfc'+(F.grp===k?' on':''),onmousedown:e=>e.preventDefault(),onclick:()=>{F.grp=UI.sgrp=k;drawChips();cur=0;draw();inp.focus()}},l)),
    h('span',{class:'sp'}),(()=>{const people=S.characters.filter(c=>c.kind!=='setting');if(!people.length)return null;
const sl=sel([['','모든 인물'],...people.map(c=>[c.id,c.name,c.color])],charById(F.who)?F.who:'',v=>{F.who=UI.swho=v;cur=0;draw();inp.focus()},'sfwho');sl.title='이 인물이 나오는 카드만';return sl})())};
  drawChips();box.insertBefore(chipsBox,box.lastChild);
  const rows=()=>[...list.querySelectorAll('.sr')];
  const show=()=>{      // 고른 줄 표시 + 오른쪽 미리 보기 (좁은 창에서는 CSS 가 숨김)
    rows().forEach((x,j)=>x.classList.toggle('on',j===cur));const r=res[cur];prev.replaceChildren();prev.scrollTop=0;if(!r)return;
    const t=r.full?String(r.full()||''):'',toks=normQ(inp.value).split(/\s+/).filter(Boolean);
    prev.append(h('div',{class:'spvh'},[r.kind,r.where].filter(Boolean).join(' · ')),h('div',{class:'spvt'},t?markNodes(t.slice(0,6000),toks):r.kind==='바로가기'?'Enter 를 누르면 바로 가요':'아직 쓴 글이 없어요'));
    const m=prev.querySelector('mark');if(m)prev.scrollTop=Math.max(0,m.offsetTop-90)};
  const draw=()=>{
    list.textContent='';
    const blank=!inp.value.trim(),{out,toks,all}=blank?{out:recentRows(F),toks:[],all:0}:runSearch(inp.value,F);res=out;cur=Math.min(cur,Math.max(0,res.length-1));
    box.classList.toggle('nores',!res.length);
    if(blank){if(!res.length){show();list.append(h('div',{class:'sempty'},'찾고 싶은 말을 입력하세요. 카드 글, 인물 시트, 설정 메모, 화 제목까지 한 번에 찾아요.'));return}list.append(h('div',{class:'srh'},'최근 고친 것'))}
    if(!res.length){show();list.append(h('div',{class:'sempty'},(F.grp||F.who)?'이 범위에서는 결과가 없어요. 위에서 범위를 ‘전체’로 바꿔 보세요.':'결과가 없어요.'));return}
    res.forEach((r,i)=>{
      const row=h('div',{class:'sr'+(i===cur?' on':''),onmousemove:()=>{if(cur===i)return;cur=i;show()/* 마우스를 실제로 움직일 때만 (가만히 있는 커서 밑에 결과가 새로 그려져도 고른 줄이 바뀌지 않게 → Enter 가 엉뚱한 데로 가지 않게) */},onclick:()=>{closeSearch();r.go()}},
        h('i',{class:'sdot',style:`background:${r.color}`}),h('span',{class:'stag'},r.kind),
        h('span',{class:'sbody'},h('span',{class:'stitle'},markNodes(r.title,toks)),r.sub?h('span',{class:'ssub'},markNodes(r.sub,toks)):null),r.occ&&r.occ.length>1?h('span',{class:'socc',title:'카드 안에서 찾은 자리 — 눌러서 그 자리로'},...r.occ.map((o,k)=>h('button',{onclick:e=>{e.stopPropagation();closeSearch();goToCard(r.card.id,o)}},String(k+1))),r.hits>r.occ.length?h('small',{},'…'):null):null,
        r.where?h('span',{class:'swhere'+(r.where==='안 씀'?' no':'')},r.where):null);
      list.append(row);
    });
    show();
    if(all>res.length)list.append(h('div',{class:'sempty'},`${all}개 중 ${res.length}개만 보여요 — 위에서 범위를 좁히거나 말을 더 넣어 보세요`));
  };
  let cat=false;      // 분류를 오가는 중: 글을 다시 쓰기 전까지 ← → 는 분류만 옮김
  const goCat=d=>{cat=true;const i=SGRP.findIndex(x=>x[0]===F.grp);F.grp=UI.sgrp=SGRP[(i+d+SGRP.length)%SGRP.length][0];drawChips();chipsBox.querySelector('.on')?.scrollIntoView({block:'nearest',inline:'nearest'});cur=0;draw()};
  inp.addEventListener('input',()=>{cat=false;cur=0;draw()});inp.addEventListener('pointerdown',()=>{cat=false});
  inp.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0,plain=!e.metaKey&&!e.ctrlKey&&!e.altKey;
    if(e.key==='Tab'&&plain){e.preventDefault();goCat(e.shiftKey?-1:1)}
    else if(d&&plain&&!e.shiftKey){if(cat||(inp.selectionStart===inp.selectionEnd&&inp.selectionStart===(d>0?inp.value.length:0))){e.preventDefault();goCat(d)}}      // 글 끝에서 → · 글 앞에서 ← (글 가운데서는 커서만)
    else if(e.key==='ArrowDown'){e.preventDefault();cur=Math.min(res.length-1,cur+1);show();rows()[cur]&&rows()[cur].scrollIntoView({block:'nearest'})}
    else if(e.key==='ArrowUp'){e.preventDefault();cur=Math.max(0,cur-1);show();rows()[cur]&&rows()[cur].scrollIntoView({block:'nearest'})}
    else if(e.key==='Enter'){e.preventDefault();const r=res[cur];if(r){closeSearch();r.go()}}
    else if(e.key==='Escape'){e.preventDefault();closeSearch()}
  });
  document.body.append(ov);SPOT=ov;draw();inp.focus();
}
