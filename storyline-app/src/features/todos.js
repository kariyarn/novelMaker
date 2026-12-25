/* ---------- 퇴고할 일: 카드 · 화 · 위키 문서에 붙이는 할 일과 모아 보기 ----------
   글에 섞지 않고 따로 둠 (원고로 내보낼 때 딸려 가지 않게). S.todos=[{id,text,at,ref:{k:'card'|'ep'|'row',id}|없음,done:끝낸 때}] · 작품과 함께 동기화 */
const todos=()=>S.todos||(S.todos=[]);
const todoLeft=()=>(S.todos||[]).filter(t=>!t.done);
const todoOf=(k,id)=>todoLeft().filter(t=>t.ref&&t.ref.k===k&&t.ref.id===id);
function todoWhere(t){      // 어디에 붙인 일인지 (지웠으면 null)
  const r=t.ref;if(!r)return null;
  if(r.k==='card'){const c=cardById(r.id);return c?`${cardWhere(c)} · ${snippet(c.text||'빈 카드',[],34)}`:null}
  if(r.k==='ep'){const i=S.episodes.findIndex(e=>e.id===r.id);return i<0?null:`${i+1}화${S.episodes[i].title?' · '+S.episodes[i].title:''}`}
  const w=rowById(r.id);return w?'위키 · '+rowTitle(w):null;
}
function todoAdd(text,ref){text=String(text||'').trim();if(!text)return false;act(()=>todos().push({id:uid(),text:text.slice(0,500),at:Date.now(),...(ref?{ref}:{})}));return true}
const todoItem=(k,id)=>{const n=todoOf(k,id).length;return {ic:'todo',label:`퇴고할 일 적기${n?` (${n})`:''}`,key:'T',fn:()=>setTimeout(async()=>{const v=await askText('여기에 무엇을 고칠까요?','');if(todoAdd(v,{k,id}))toast('퇴고할 일에 담았어요 · ⋯ 메뉴에서 모아 봐요',{undo:true})},0)}};
function todoGo(t){
  if(PHONE||!todoWhere(t))return;closeModal();
  if(t.ref.k==='card')goToCard(t.ref.id);else wkGoLink({dataset:{k:t.ref.k,ref:t.ref.id}});
}
function showTodos(){
  const box=h('div',{class:'todo'}),inp=h('input',{class:'todoin',type:'text',maxlength:500,placeholder:'고칠 것을 쓰고 Enter','aria-label':'퇴고할 일 쓰기',onkeydown:e=>{if(e.key!=='Enter'||e.isComposing)return;e.preventDefault();e.stopPropagation();if(todoAdd(inp.value)){inp.value='';draw()}}});
  let done=false;
  const line=t=>{const w=todoWhere(t),cb=h('input',{type:'checkbox','aria-label':`끝냄: ${t.text}`,onchange:()=>{act(()=>{if(t.done)delete t.done;else t.done=Date.now()});draw()}});cb.checked=!!t.done;
    return h('div',{class:'todor'+(t.done?' done':'')},h('label',{},cb,h('span',{},t.text)),w?h(PHONE?'span':'button',{class:'todow',title:PHONE?null:'그 자리로 가기',onclick:()=>todoGo(t)},w):null,
      h('button',{class:'cbtn',title:'지우기',onclick:()=>{act(()=>{S.todos=todos().filter(x=>x.id!==t.id)});draw()}},'✕'))};
  const draw=()=>{const L=todoLeft(),D=todos().filter(t=>t.done).sort((a,b)=>b.done-a.done);
    box.replaceChildren(...[...L.map(line),L.length?null:h('p',{class:'muted'},D.length?'남은 일이 없어요.':'카드 · 화 · 위키 문서를 우클릭해서 적으면 그 자리로 바로 갈 수 있어요.'),
      D.length?h('button',{class:'quiet',onclick:()=>{done=!done;draw()}},done?'끝낸 것 접기':`끝낸 것 ${D.length}개 보기`):null,...(done?D.map(line):[])].filter(Boolean))};
  draw();openModal(mtitle('퇴고할 일'),inp,box,closeRow());
}
