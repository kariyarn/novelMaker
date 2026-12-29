/* ---------- 보드 이름표 글자: 카드를 가까이 모아 두고 빈 곳에 '만남 쪽' · '결말 후보'처럼 글자만 ----------
   상자 없이 글자만 (카드가 아님 · 화에 안 들어감 · 목록에 안 나옴). S.labels=[{id,key,x,y,t}] (key: 어느 보드)
   만들기: 보드 '꾸미기' 메뉴의 '빈 곳에 글자 적기' · ⇧ + 빈 곳 더블클릭
   고치기: 누르기 (비우면 지워짐) · 옮기기: 끌기 · 지우기: 오른쪽 클릭(패드는 꾹 누르기) */
const labelsOf=key=>(S.labels||[]).filter(l=>l.key===key);
function addLabel(key,x,y){
  if(UI.mode==='all'||key==='grave'||key==='all')return;
  const l={id:uid(),key,x:Math.round(x),y:Math.round(y),t:''};
  S.labels=S.labels||[];S.labels.push(l);renderAll();      // 글을 쓰기 전에는 되돌리기 기록에 남기지 않음 (다 쓰면 한 번에 기록 · 비우면 흔적 없이)
  requestAnimationFrame(()=>{const el=document.querySelector(`.blabel[data-lid="${l.id}"]`);if(el)labelEdit(el,l,true);else{S.labels=S.labels.filter(x=>x!==l);commit();toast('보드가 보일 때 이름표를 둘 수 있어요')}});
}
function addLabelHere(){      // 단추에서: 지금 보이는 화면에서 위쪽 가운데에 가장 가까운 빈자리 (카드 · 다른 이름표 뒤에 숨지 않게)
  const key=UI.sel,v=getView(key),{W,H}=viewSize(),w=180,hh=44,top=boardTop()+8,cx=W/2,cy=Math.max(top,H/4);
  const R=[...rectsOf(key).map(r=>({x:r.x,y:r.y,w:r.w,h:r.h||CH})),...labelsOf(key).map(l=>({x:l.x,y:l.y,w:140,h:32}))].map(r=>({x:r.x*v.k+v.x-10,y:r.y*v.k+v.y-10,w:r.w*v.k+20,h:r.h*v.k+20}));      // 화면 좌표로
  let best=null,bd=Infinity;
  for(let y=top;y+hh<H-70;y+=14)for(let x=16;x+w<W-16;x+=20){const d=Math.hypot(x+w/2-cx,y-cy);if(d<bd&&!R.some(r=>x<r.x+r.w&&x+w>r.x&&y<r.y+r.h&&y+hh>r.y)){bd=d;best=[x,y]}}
  if(best)return addLabel(key,(best[0]-v.x)/v.k,(best[1]-v.y)/v.k);
  const t=rectsOf(key).reduce((a,r)=>r.y<a.y?r:a),ly=Math.min(...R.map(r=>(r.y-v.y)/v.k))-hh/v.k;      // 화면에 빈자리가 없으면 맨 위 카드 바로 위에 두고 그쪽으로 옮겨 감
  addLabel(key,t.x,ly);const v2=getView(key);animateView(v2,Math.max(16-t.x*v2.k,Math.min(W-16-w-t.x*v2.k,v2.x)),top-ly*v2.k,v2.k);
}
function labelEdit(el,l,fresh){
  if(el.classList.contains('editing'))return;
  el.contentEditable='plaintext-only';if(el.contentEditable!=='plaintext-only')el.contentEditable='true';
  el.classList.add('editing');el.focus();
  const r=document.createRange();r.selectNodeContents(el);const s=getSelection();s.removeAllRanges();s.addRange(r);
  const done=()=>{el.removeEventListener('blur',done);el.contentEditable='false';el.classList.remove('editing');
    const t=(el.textContent||'').replace(/\s+/g,' ').trim().slice(0,80);
    if(fresh){S.labels=(S.labels||[]).filter(x=>x.id!==l.id);if(t)act(()=>S.labels.push({...l,t}));else commit();return}      // 새로 만든 것: 글이 있을 때만 기록
    if(!t)act(()=>{S.labels=(S.labels||[]).filter(x=>x.id!==l.id)});
    else if(t!==l.t)act(()=>{const x=(S.labels||[]).find(y=>y.id===l.id);if(x)x.t=t});
    else el.textContent=l.t};
  el.addEventListener('blur',done);
}
function boardLabels(world,key){
  if(UI.mode==='all'||key==='grave')return;
  labelsOf(key).forEach(l=>{
    const el=h('div',{class:'blabel','data-lid':l.id,title:'이름표 글자 — 눌러서 고치기 · 끌어서 옮기기 · 오른쪽 클릭으로 지우기',style:`left:${l.x}px;top:${l.y}px`},l.t);
    el.addEventListener('dblclick',e=>e.stopPropagation());      // 빈 곳 더블클릭(새 카드)으로 새지 않게
    el.addEventListener('keydown',e=>{if(!el.classList.contains('editing')||e.isComposing)return;e.stopPropagation();if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();if(e.key==='Escape'&&l.t)el.textContent=l.t;el.blur()}});      // 고치는 동안 글자 키가 앱 단축키로 새지 않게
    el.addEventListener('pointerdown',e=>{
      if(e.button!==0||el.classList.contains('editing'))return;e.stopPropagation();
      const k=getView(key).k,sx=e.clientX,sy=e.clientY;let on=false;
      const mv=ev=>{const dx=(ev.clientX-sx)/k,dy=(ev.clientY-sy)/k;if(!on&&Math.hypot(dx*k,dy*k)<4)return;on=true;el.classList.add('moving');el.style.left=l.x+dx+'px';el.style.top=l.y+dy+'px'};
      const up=ev=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);el.classList.remove('moving');
        if(!on&&ev.type==='pointerup')setTimeout(()=>{if(el.isConnected&&!POP)labelEdit(el,l)},0);      // 끌지 않고 누르기만: 바로 고치기 (꾹 눌러 메뉴가 떴으면 그대로)
        if(on){const dx=(ev.clientX-sx)/k,dy=(ev.clientY-sy)/k;act(()=>{const x=(S.labels||[]).find(y=>y.id===l.id);if(x){x.x=Math.round(l.x+dx);x.y=Math.round(l.y+dy)}})}};
      addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up);
    });
    el.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();
      const a=h('div',{style:`position:fixed;left:${e.clientX}px;top:${e.clientY}px;width:1px;height:1px`});document.body.append(a);
      popMenu(a,[{title:'이름표 글자'},{label:'고치기',fn:()=>labelEdit(el,l)},{label:'지우기',fn:()=>act(()=>{S.labels=(S.labels||[]).filter(x=>x.id!==l.id)})}]);a.remove()});
    longPress(el);
    world.append(el);
  });
}
