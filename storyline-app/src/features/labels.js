/* ---------- 보드 이름표 글자: 카드를 가까이 모아 두고 빈 곳에 '만남 쪽' · '결말 후보'처럼 글자만 ----------
   상자 없이 글자만 (카드가 아님 · 화에 안 들어감 · 목록에 안 나옴). S.labels=[{id,key,x,y,t}] (key: 어느 보드)
   만들기: 보드 아래 '새 포스트잇' 메뉴의 '이름표 글자' · ⇧ + 빈 곳 더블클릭
   고치기: 두 번 누르기 (비우면 지워짐) · 옮기기: 끌기 · 지우기: 오른쪽 클릭(패드는 꾹 누르기) */
const labelsOf=key=>(S.labels||[]).filter(l=>l.key===key);
function addLabel(key,x,y){
  if(UI.mode==='all'||key==='grave'||key==='all')return;
  const l={id:uid(),key,x:Math.round(x),y:Math.round(y),t:''};
  S.labels=S.labels||[];S.labels.push(l);renderAll();      // 글을 쓰기 전에는 되돌리기 기록에 남기지 않음 (다 쓰면 한 번에 기록 · 비우면 흔적 없이)
  requestAnimationFrame(()=>{const el=document.querySelector(`.blabel[data-lid="${l.id}"]`);if(el)labelEdit(el,l,true);else{S.labels=S.labels.filter(x=>x!==l);commit();toast('보드가 보일 때 이름표를 둘 수 있어요')}});
}
function addLabelHere(){      // 메뉴에서: 지금 보이는 화면 가운데쯤
  const key=UI.sel,v=getView(key),{W,H}=viewSize();
  addLabel(key,(W/2-v.x)/v.k-60,(H/3-v.y)/v.k);
}
function labelEdit(el,l,fresh){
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
    const el=h('div',{class:'blabel','data-lid':l.id,title:'이름표 글자 — 두 번 눌러 고치기 · 끌어서 옮기기 · 오른쪽 클릭으로 지우기',style:`left:${l.x}px;top:${l.y}px`},l.t);
    el.addEventListener('dblclick',e=>{e.stopPropagation();labelEdit(el,l)});
    el.addEventListener('keydown',e=>{if(!el.classList.contains('editing')||e.isComposing)return;e.stopPropagation();if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();if(e.key==='Escape'&&l.t)el.textContent=l.t;el.blur()}});      // 고치는 동안 글자 키가 앱 단축키로 새지 않게
    el.addEventListener('pointerdown',e=>{
      if(e.button!==0||el.classList.contains('editing'))return;e.stopPropagation();
      const k=getView(key).k,sx=e.clientX,sy=e.clientY;let on=false;
      const mv=ev=>{const dx=(ev.clientX-sx)/k,dy=(ev.clientY-sy)/k;if(!on&&Math.hypot(dx*k,dy*k)<4)return;on=true;el.classList.add('moving');el.style.left=l.x+dx+'px';el.style.top=l.y+dy+'px'};
      const up=ev=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);el.classList.remove('moving');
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
