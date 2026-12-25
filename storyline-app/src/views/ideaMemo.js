/* 작품 노트 가운데: 아이디어 카드 — 생김새는 구상 포스트잇과 같고, 자리는 폭에 맞춘 칸에 차례대로 (자유 배치 · 확대 없음 · 끌면 차례만 바뀜) */
function renderIdeas(m){
  const cards=boardCards('work'),grid=h('div',{class:'wgrid'},...cards.map(c=>kcard(c,'board',{flow:true}))),box=h('div',{class:'wboard'},grid);
  const newItems=()=>[{title:'새 아이디어'},...S.kinds.map(k=>({label:k.name,sw:k.colorMode==='random'?RANDOM_BG:k.color,hint:k.key?hk(k.key):'',fn:()=>addBoardCard(k.id)}))];
  setTools([ib('plus','새 아이디어',{key:'⌘N',desc:'작품 노트에만 있어요 · 우클릭하면 분류를 골라서',cls:'dk-new',fn:()=>newNoteShortcut(),at:{oncontextmenu:e=>{e.preventDefault();popMenu(e.currentTarget,newItems())}}})],[poolTb()]);
  if(!cards.length)box.append(h('div',{class:'bempty'},'아직 아이디어가 없어요.',h('br'),'빈 곳을 더블클릭하거나 ⌘N 으로 적어요.'));
  box.addEventListener('dblclick',e=>{if(e.target===box||e.target===grid)newNoteShortcut()});
  m.append(h('div',{class:'wview'},h('div',{class:'bhead'},sheetIb(null),UIP.cl.sheet?h('b',{},'작품 노트'):null,boardCount('work',cards.length,0)),box));
  const els=[...grid.children],gap=24;let w0=0;
  const lay=()=>{const W=grid.clientWidth;if(!W||!els.length)return;
    const n=Math.max(1,Math.floor((W+gap)/(noteW()*.82+gap))),w=Math.min(noteW()*1.25,Math.floor((W-gap*(n-1))/n)),y=Array(n).fill(0);
    if(w!==w0){w0=w;els.forEach(e=>{e.style.width=w+'px'});fitAll(grid);hlLayoutAll(grid)}
    els.map(e=>e.offsetHeight).forEach((ht,i)=>{let k=0;for(let j=1;j<n;j++)if(y[j]<y[k]-.5)k=j;els[i].style.left=k*(w+gap)+'px';els[i].style.top=y[k]+'px';y[k]+=ht+gap});      // 차례대로 가장 짧은 칸에
    grid.style.height=Math.max(...y)+'px'};
  lay();const ro=new ResizeObserver(lay);ro.observe(grid);els.forEach(e=>ro.observe(e));      // 글이 길어지거나 폭이 바뀌면 다시 쌓음
}
function ideaMove(ids,before){      // before: 이 카드 앞으로 (null 이면 맨 뒤)
  const set=new Set(ids),mv=S.work.ideas.filter(c=>set.has(c.id)),rest=S.work.ideas.filter(c=>!set.has(c.id)),i=before?rest.findIndex(c=>c.id===before):rest.length;
  const out=[...rest.slice(0,i<0?rest.length:i),...mv,...rest.slice(i<0?rest.length:i)];
  if(out.some((c,j)=>c!==S.work.ideas[j]))act(()=>{S.work.ideas=out});
}
function ideaInteract(el,card,ta){
  el.addEventListener('pointerdown',e=>{
    if(e.button!==0||e.target.closest('select,button,label')||el.classList.contains('editing'))return;
    const was=SELCARD===card.id,box=el.closest('.wboard'),sx=e.clientX,sy=e.clientY,st=box.scrollTop,mark=h('i',{class:'wmark'});let on=false,to;
    selectCard(card.id);if(e.pointerType!=='touch')e.preventDefault();
    const ids=MSEL.has(card.id)?[...MSEL]:[card.id],mine=x=>ids.includes(x.dataset.id);
    const mv=ev=>{
      if(!on){if(ev.pointerType==='touch'||Math.hypot(ev.clientX-sx,ev.clientY-sy)<5)return;on=true;el.classList.add('lift')}      // 손가락으로 밀면 화면이 움직임 (차례는 메뉴의 ‘맨 앞으로’)
      const r=box.getBoundingClientRect();if(ev.clientY<r.top+40)box.scrollTop-=12;else if(ev.clientY>r.bottom-40)box.scrollTop+=12;
      el.style.translate=`${ev.clientX-sx}px ${ev.clientY-sy+box.scrollTop-st}px`;
      const L=[...box.querySelectorAll('.kcard')];let best=null,bd=1e9;
      L.forEach(x=>{if(x===el)return;const q=x.getBoundingClientRect(),d=Math.hypot(Math.max(q.left-ev.clientX,0,ev.clientX-q.right),Math.max(q.top-ev.clientY,0,ev.clientY-q.bottom));if(d<bd){bd=d;best=x}});
      if(!best)return;
      const q=best.getBoundingClientRect(),aft=ev.clientY>q.top+q.height/2;let i=L.indexOf(best)+(aft?1:0);while(L[i]&&mine(L[i]))i++;
      to=L[i]?L[i].dataset.id:null;mark.style.cssText=`left:${best.style.left};top:${parseFloat(best.style.top)+(aft?q.height+11:-13)}px;width:${best.style.width}`;best.parentNode.append(mark)};
    const up=ev=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);mark.remove();el.classList.remove('lift');el.style.translate='';
      if(ev.type==='pointercancel')return;
      if(on){if(to!==undefined)ideaMove(ids,to)}else if(was)setTimeout(()=>enterEdit(el),0)};
    addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up);
  });
  el.addEventListener('dblclick',e=>{if(!e.target.closest('select,button,label'))enterEdit(el)});
  ta.addEventListener('blur',()=>{el.classList.remove('editing');ta.readOnly=true;dropIfEmpty(card.id)});
}

/* 설정 노트 시트 */
function renderSettingSheet(p,c){
  p.append(h('div',{class:'shead'},
    h('input',{class:'nm',value:c.name,placeholder:'설정 이름',maxlength:NAME_MAX,title:c.name,onchange:e=>{
      const v=e.target.value.trim(),d=v&&dupName(v,c.id);
      if(!v||d){e.target.value=c.name;return toast(!v?'이름은 비워둘 수 없어요':`'${d.name}'${jo(d.name,'은는')} 이미 있는 이름이에요`)}
      act(()=>{c.name=v;autoLinkAll()})}}),
    h('label',{class:'fl'},'한 줄 정의',h('span',{class:'muted'},'사전처럼 한 줄이면 충분해요')),
    h('textarea',{class:'ghost box autofit',rows:1,placeholder:'한 줄 정의',style:'resize:none;overflow:hidden',oninput:e=>{edit(()=>c.summary=e.target.value);fitOne(e.target)}},c.summary),
    h('label',{class:'fl'},'별칭',h('span',{class:'muted'},'쉼표로 구분 · 글에 나오면 카드가 자동으로 연결돼요')),
    h('textarea',{class:'ghost box autofit',rows:1,placeholder:'예: 지하, 월세방',style:'resize:none;overflow:hidden',onchange:e=>act(()=>{c.aliases=e.target.value.split(/[,，\n]/).map(x=>x.trim()).filter(Boolean);autoLinkAll()}),oninput:e=>fitOne(e.target)},c.aliases.join(', '))));
  sheetProps(p.lastChild,c);
  p.append(wkSheetBlock(c));      // 예전 '설정 메모' 칸 자리: 위키 행 목록 (features/wiki.js)
}
