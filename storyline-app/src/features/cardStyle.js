/* 폐기 = 무덤으로 바로 보내기: 지우기엔 아깝지만 안 쓸 것 같은 포스트잇. 무덤 보드에만 보이고 다른 곳에는 안 나옴 (features/grave.js) */
async function discardCard(id){
  const c=cardById(id);if(!c)return;const used=episodeOf(id);
  if(used&&!await askConfirm(`${used.i+1}화에 쓴 카드예요. 무덤으로 보내면 타임라인에서도 빠져요. 보낼까요?`,{ok:'무덤으로'}))return;
  buryCards([id]);
  buryToast();
}
function trashCard(id){
  const c=cardById(id);if(!c)return;
  const empty=!(c.text||'').trim();
  act(()=>{if(!empty)S.trash.push({id:uid(),type:'card',data:c,at:Date.now()});cutCards([id]);S.episodes.forEach(e=>e.cardIds=e.cardIds.filter(x=>x!==id))});
  if(SELCARD===id)SELCARD=null;toast(empty?'빈 포스트잇을 지웠어요':'휴지통으로 보냈어요',{undo:true});
}
async function deleteCardKey(id){      // ⌘⌫: 내용이 없으면 바로, 있으면 확인 후 삭제
  const c=cardById(id);if(!c)return;
  if(UI.mode==='all'&&document.querySelector('.bview'))return toast('전체 보기에서는 지울 수 없어요 — 인물 보드에서 지워 주세요');
  if((c.text||'').trim()){const used=episodeOf(id);
    if(!await askConfirm(`이 포스트잇을 삭제할까요?${used?`\n(${used.i+1}화에 사용 중이라 타임라인에서도 빠져요)`:''}\n휴지통에서 되살릴 수 있어요.`,{ok:'삭제',danger:true}))return}
  const a=document.activeElement;if(a&&a.blur)a.blur();
  trashCard(id);
}
async function deleteCardsKey(ids){      // 여러 장 고른 채 ⌘⌫: 한 번 확인하고 모두 휴지통으로 (되돌리기 한 번에 모두 돌아옴)
  const cs=ids.map(cardById).filter(Boolean);if(!cs.length)return;
  if(UI.mode==='all'&&document.querySelector('.bview'))return toast('전체 보기에서는 지울 수 없어요 — 인물 보드에서 지워 주세요');
  const full=cs.filter(c=>(c.text||'').trim()),used=cs.filter(c=>episodeOf(c.id)).length;
  if(full.length&&!await askConfirm(`고른 ${cs.length}장을 삭제할까요?${used?`\n(${used}장은 화에 사용 중이라 타임라인에서도 빠져요)`:''}\n휴지통에서 되살릴 수 있어요.`,{ok:'삭제',danger:true}))return;
  const del=new Set(cs.map(c=>c.id));
  wrSwirl([...del],()=>act(()=>{full.forEach(c=>S.trash.push({id:uid(),type:'card',data:c,at:Date.now()}));cutCards([...del]);S.episodes.forEach(e=>e.cardIds=e.cardIds.filter(x=>!del.has(x)))}));
  if(del.has(SELCARD))SELCARD=null;msClear();toast(`${cs.length}장을 휴지통으로 보냈어요`,{undo:true});
}
/* 포스트잇 모양: 분류마다 따로 (전체 설정 따름 / 모양 하나 / 랜덤 — 랜덤은 카드마다 고정된 모양) */
const SHAPE_IDS=['','index','tape','spiral','round','polaroid','washi','bubble','dogear','receipt'];
function cardShape(card){const k=kindOf(card.kind),v=k&&k.shape;
  if(v==='random'){let h2=0;for(const ch of card.id)h2=(h2*31+ch.charCodeAt(0))>>>0;return SHAPE_IDS[h2%SHAPE_IDS.length]}
  return (v===undefined||v===null||v==='global')?(S.settings.noteShape||''):v}
function kcard(card,mode,opt={}){
  const pl=episodeOf(card.id),isB=mode==='board';
  const el=h('div',{class:'kcard '+mode+(card.claude?' byai':'')+(pl&&mode!=='tl'?' used':'')+(SELCARD===card.id?' selc':''),'data-id':card.id,'data-stars':card.star?1:0,style:`--kc0:${cardColor(card)}`});
  if(MSEL.has(card.id))el.classList.add('msel');
  const bar=h('div',{class:isB?'kbar':'khead'},isB?null:h('span',{class:'grip',title:'카드 어디든 잡고 끌어서 옮길 수 있어요'},'⠿'),kindSelect(card),card.idea?null:starsEl(card),card.claude?h('span',{class:'kai',title:`Claude 가 제안한 카드${card.claude.at?` · ${new Date(card.claude.at).getMonth()+1}월 ${new Date(card.claude.at).getDate()}일`:''} · 고르지 않으면 카드 무덤 규칙대로 사라져요`},'✦ Claude'):null,isB?null:brBadge(card,opt),h('span',{class:'sp'}),
    pl&&mode==='pool'?h('span',{class:'placed use',title:'타임라인에 배치됨 (이미 쓴 카드)'},`${pl.i+1}화에 씀`):null,
    !pl&&mode==='pool'?ddayEl(card):null,
    mode==='tl'&&opt.epId&&!simpleOn()?h('button',{class:'cbtn brmk',title:'갈래 만들기 — 지금 글을 복사해서 다르게 써 보기',onclick:()=>brMake(card.id)},'⑂'):null,
    h('button',{class:'x',title:'삭제 (휴지통)',onclick:()=>delCard(card.id)},'✕'));
  const ta=h('textarea',{class:'ktext autofit',rows:1,readonly:true,placeholder:mode==='tl'?'':'더블클릭해서 쓰기',
    oninput:e=>{edit(()=>{card.text=e.target.value;stamp(card)});fitOne(e.target);if(isB)syncOne(el);feelType(card,el,opt)},
    onchange:()=>{if(!card.idea&&autoLinkCard(card)){save();refreshFoot(card.id);toast('인물 자동 연결을 갱신했어요')}}},card.text);
  const mir=h('div',{class:'kmir','aria-hidden':'true'});hlFill(mir,card.text||'');
  const blk=h('div',{class:'kblk'},h('div',{class:'kbi'}));
  const wrap=h('div',{class:'kwrap'},blk,mir,ta);
  ta.addEventListener('input',()=>{hlFill(mir,ta.value);hlBlocks(wrap);if(mir.scrollTop!==ta.scrollTop){mir.scrollTop=ta.scrollTop;blk.firstChild.style.transform=`translateY(${-mir.scrollTop}px)`}});      // 글을 고친 뒤에도 두 층의 스크롤을 맞춤 (한글 조합 중 포함)
  ta.addEventListener('scroll',()=>{mir.scrollTop=ta.scrollTop;blk.firstChild.style.transform=`translateY(${-mir.scrollTop}px)`});      // 글자는 mir이 보여주므로 mir의 실제 스크롤 위치를 따라감
  if(card.pin&&!opt.flow)el.classList.add('pinned');
  if(isB){
    {const sh=cardShape(card);if(sh)el.setAttribute('data-shp',sh)}
    el.append(bar,wrap);
    if(opt.flow)ideaInteract(el,card,ta);
    else{
    el.append(footEl(card),frDefLayer(card));      // 작게 보기에서만 보이는 모양 층
    if(card.discarded){el.classList.add('disc');el.prepend(h('i',{class:'kx','aria-hidden':'true'}))}      // 무덤 카드: 바탕에 붉은 X (글자 아래)
    else{const d=ddayEl(card);if(d){el.classList.add('wilt');el.append(d)}}      // 무덤 3일 전부터 흐려지며 모서리에 D-3 · D-2 · D-1
    if(pl)el.querySelector('.kfoot').append(h('span',{class:'placed use',title:'타임라인에 배치됨 (이미 쓴 카드)'},`${pl.i+1}화에 씀`));
    el.append(h('div',{class:'rz',title:'좌우로 끌어서 너비 조절'}),h('div',{class:'rzb',title:'위아래로 끌어서 높이 조절 · 더블클릭하면 내용에 맞춤'}),h('div',{class:'rzc',title:'끌어서 가로·세로 조절 · 더블클릭하면 높이를 내용에 맞춤'}));
    const pinB=h('button',{class:'pin',title:card.pin?'핀 빼기 · 핀 머리를 다른 핀 쪽으로 끌면 줄로 연결 · 꾹 누르면 연결된 것만 강조':'핀 꽂기 — 꽂으면 배치(정리·랜덤 등)에서 안 움직여요 · 직접 끌어서는 옮길 수 있어요 (핀 머리를 끌면 줄로 연결)'});
    const pinDraw=()=>{if(!pinB.firstChild)pinB.innerHTML=pinSvg(card.pinColor||S.settings.pinColor||'black')};
    if(card.pin)pinDraw();else for(const ev of ['pointerenter','focusin'])el.addEventListener(ev,pinDraw,{once:true});      // 안 꽂은 핀은 카드에 올렸을 때만 보임 → 그때 그림
    pinB.style.setProperty('--pa',(card.pinAngle||0)+'deg');
    pinB.setAttribute('data-pop','1');
    pinB.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();if(!card.pin)return;      // 오른쪽 클릭: 이 핀만 색 바꾸기
      const cur=card.pinColor||S.settings.pinColor||'black';
      popMenu(pinB,[{title:'이 핀 색'},...PIN_COLORS.map(pc=>({label:pc[1],sw:pc[2],on:cur===pc[0],fn:()=>act(()=>{card.pinColor=pc[0]})})),{label:'기본 색으로',fn:()=>act(()=>{delete card.pinColor})}])});
    el.append(h('i',{class:'ktape','aria-hidden':'true'}),pinB);bindPin(el,card,pinB,opt.key);
    if(UI.mode==='all'){const to=charById(eff(card)[0]),go=h('button',{class:'kgo',title:`${to?to.name:'미분류'} 보드에서 이 카드 열기`,onclick:e=>{e.stopPropagation();boardGo(card)}},'보드',icon('chevR'));el.querySelector('.kfoot').append(go)}      // 전체 보기: 한 번에 그 카드의 보드로
    boardInteract(el,card,ta,opt.key);
    }
    longPress(el);      // 터치: 꾹 누르면 아래 메뉴
    if(UI.mode!=='all')el.addEventListener('contextmenu',e=>{      // 오른쪽 클릭: 무덤으로 / 되살리기
      if(e.target.closest('.pin'))return;e.preventDefault();e.stopPropagation();selectCard(card.id);
      const x=e.clientX,y=e.clientY,ids=MSEL.has(card.id)&&MSEL.size>1?[...MSEL]:[card.id],n=ids.length,used=ids.some(episodeOf);
      const wk=ids.filter(id=>{const c=cardById(id);return c&&!c.filed});
      if(card.idea)return popAt(x,y,[{title:n>1?`아이디어 ${n}장`:'아이디어'},
        {ic:'note',label:'구상 카드로 꺼내기',key:'K',fn:()=>{act(()=>ideaOut(ids));msClear();toast(`${n>1?n+'장을 ':''}카드로 꺼냈어요 · 오른쪽 목록에 있어요`,{undo:true})}},
        {ic:'move',label:'화에 넣기',key:'M',fn:()=>setTimeout(()=>msMenuAt(x,y,ids),0)},
        {ic:'book',label:'위키에 넣기',key:'W',fn:()=>setTimeout(()=>wkPlaceMenu({x,y},ids),0)},
        {ic:'undo',label:'맨 앞으로',key:'T',fn:()=>{const f=S.work.ideas.find(c=>!ids.includes(c.id));if(f)ideaMove(ids,f.id)}},
        {ic:'trash',end:true,label:'지우기',fn:()=>n>1?deleteCardsKey(ids):delCard(card.id)}]);
      popAt(x,y,[{title:n>1?`카드 ${n}장`:`${kindOf(card.kind).name} 카드`},
        {ic:'move',label:used?'다른 화로 옮기기':'화에 넣기',key:'M',fn:()=>setTimeout(()=>msMenuAt(x,y,ids),0)},
        ...(card.discarded?[]:nearMenuItems(ids)),
        wk.length?{ic:'book',label:n>1?`${wk.length}장을 위키에 넣기`:'위키에 넣기',key:'W',fn:()=>setTimeout(()=>wkPlaceMenu({x,y},wk),0)}:null,
        ...(n===1&&!card.discarded?[{ic:'star',on:!!card.star,label:card.star?'별 떼기':'꼭 쓸 것 (무덤에 안 가요)',key:'S',fn:()=>act(()=>{stamp(card);if(card.star)delete card.star;else card.star=true})},{...todoItem('card',card.id),ic:'todo'}]:[]),
        {ic:'sparkle',label:'Claude에게',key:'C',fn:popNext(x,y,claudeMenuItems(null,ids))},
        card.discarded?{ic:'undo',label:n>1?`${n}장 되살리기`:'되살리기',fn:()=>reviveCards(ids)}:simpleOn()?null:{ic:'grave',end:true,label:'무덤으로 보내기',fn:()=>n>1?(buryCards(ids),toast(`${n}장을 무덤으로 보냈어요`,{undo:true})):discardCard(card.id)}]);
    });
  }else{
    el.append(bar,wrap,footEl(card));
    if(mode==='pool'&&graveLeft(card))el.classList.add('wilt');
    if(mode==='pool')el.prepend(h('i',{class:'kdot',title:kindOf(card.kind).name,style:`--kd:${kdark(cardColor(card))}`}));
    if(mode==='tl')frCard(el,card,bar);      // 새단장: 색인 카드 · 원고 문단 (features/fresh.js)
    {const le=mode==='pool'?linksEl(card):null;if(le)el.append(le)}
    bar.insertBefore(h('button',{class:'pinx'+(card.pin?' isp':''),title:'핀 · 꽂으면 코르크보드의 자동 배치에서 안 움직여요 (직접 끌어서는 옮길 수 있어요)',onclick:()=>act(()=>setPin(card,!card.pin))},'📌'),bar.querySelector('.sp'));
    // 편집 중이 아닐 때는 카드의 어느 부분을 잡아도 끌 수 있고, 더블클릭하면 편집
    el.addEventListener('pointerdown',e=>{if(e.button===0&&!e.target.closest('select,button,label,.stars'))selectCard(card.id)});
    el.draggable=true;
    el.addEventListener('dragstart',e=>{if(e.target!==el)return;DRAG={id:card.id};e.dataTransfer.setData('text/plain',card.id);e.dataTransfer.effectAllowed='move';e.dataTransfer.setDragImage(el,12,12);setTimeout(()=>el.classList.add('dragging'))});
    el.addEventListener('dragend',()=>{DRAG=null;document.querySelectorAll('.dragging,.drop-before,.drop-after,.over').forEach(x=>x.classList.remove('dragging','drop-before','drop-after','over'))});
    // 타임라인(칸반 · 한 줄 · 보관): 누르면 그 카드 안에서, 누른 자리에 커서를 두고 바로 씀. 글 밖을 두 번 누르면 집중 모드
    if(mode==='tl')el.addEventListener('click',e=>{if(e.button||e.metaKey||e.ctrlKey||e.shiftKey||el.classList.contains('editing')||e.target.closest('select,button,label,.stars,input,a'))return;
      selectCard(card.id);enterEditList(el);const p=document.caretPositionFromPoint&&document.caretPositionFromPoint(e.clientX,e.clientY);if(p&&p.offsetNode===ta)ta.setSelectionRange(p.offset,p.offset)});
    el.addEventListener('dblclick',e=>{if(e.target.closest('select,button,label,.stars'))return;if(mode!=='tl')return enterEditList(el);if(e.target!==ta){ta.blur();frFocus(card.id)}});
    ta.addEventListener('blur',()=>{el.classList.remove('editing');el.draggable=true;ta.readOnly=true;dropIfEmpty(card.id);if(mode==='tl')tlRecount(opt)});
    ta.addEventListener('keydown',e=>{if(ta.readOnly&&e.key==='Enter'&&!e.isComposing&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey){e.preventDefault();enterEditList(el);return}      // 키보드: Tab 으로 와서 Enter
      if(!ta.readOnly)frWriteKey(e,card,ta,mode==='tl'?opt:null)});
    el.addEventListener('contextmenu',ev=>{if(ev.target.closest('input,select'))return;ev.preventDefault();ev.stopPropagation();      // 우클릭: 이 카드(또는 선택한 카드들)를 다른 화로
      if(mode==='tl'&&(opt.epId||opt.shelfId)&&!(MSEL.has(card.id)&&MSEL.size>1))return frCtx(ev,card,opt);      // 위 · 아래에 새 카드 · 장면 구분 · 다른 화로
      msMenuAt(ev.clientX,ev.clientY,MSEL.has(card.id)&&MSEL.size>1?[...MSEL]:[card.id])});
    if(mode==='tl'){
      const row=()=>el.closest('.brfork')||el;      // 갈래를 펼친 카드는 본선 · 갈래 묶음 전체가 한 줄
      el.addEventListener('dragover',e=>{if(brDragOver(e,el,card,opt))return;if(!DRAG||DRAG.id===card.id)return;e.preventDefault();e.stopPropagation();const rw=row(),r=rw.getBoundingClientRect();
        const gh=GHOST&&GHOST.parentNode===rw.parentElement&&GHOST.classList.contains('on')?GHOST:null,shift=(gh&&(gh.compareDocumentPosition(rw)&Node.DOCUMENT_POSITION_FOLLOWING))?gh.offsetHeight+9:0;      // 빈칸이 아래로 밀어낸 만큼 빼고, 원래 자리 기준으로 판단
        const mid=r.top-shift+r.height/2,cur=gh?(gh.nextElementSibling===rw?'b':(gh.previousElementSibling===rw?'a':'')):'',dead=Math.min(14,r.height*.2);      // 경계 근처에서는 지금 자리를 유지 (히스테리시스)
        const b=cur==='b'?e.clientY<mid+dead:(cur==='a'?e.clientY<mid-dead:e.clientY<mid);el.classList.toggle('drop-before',b);el.classList.toggle('drop-after',!b);
        let nx=b?rw:rw.nextElementSibling;if(nx&&nx===GHOST)nx=nx.nextElementSibling;ghostPlace(rw.parentElement,nx)});
      el.addEventListener('dragleave',()=>{el.classList.remove('drop-before','drop-after','brdrop','brwait');el._brAt=0});
      el.addEventListener('drop',e=>{
        el.classList.remove('brwait');el._brAt=0;
        if(brDrop(e,el,card))return;
        if(!DRAG||DRAG.id===card.id)return;e.preventDefault();e.stopPropagation();
        const before=el.classList.contains('drop-before'),ep=opt.shelfId?S.shelves.find(x=>x.id===opt.shelfId):S.episodes.find(x=>x.id===opt.epId);
        let nextId=card.id;if(!before){const i=ep.cardIds.indexOf(card.id);nextId=ep.cardIds.slice(i+1).find(x=>x!==DRAG.id)||null}
        if(opt.shelfId)shelfPlace(DRAG.id,opt.shelfId,nextId);else placeCard(DRAG.id,opt.epId,nextId);
      });
    }
  }
  return el;
}
