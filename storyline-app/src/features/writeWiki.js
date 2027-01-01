/* ============ 집필실 원고 옆의 위키: 쓰다가 찾아보고 짧게 고치는 칸 (왼쪽 목록의 '위키') ============
   이 장면에 나온 인물 · 설정이 먼저, 그 아래 위키 문서. 표 · 사진 · 자리 옮기기는 원래 화면의 위키에서
   w.wk: 펼친 것 {ent} 또는 {row} · w.wq: 찾는 말 */
const wwRow=k=>k.ent?entRow(k.ent):rowById(k.row);
function wwOpen(k){const w=wrNow();w.wk=k;w.tab='wiki';wrList();dotSide(true);const b=document.querySelector('.wwback');if(b)b.focus({preventScroll:true})}
const wwWho=()=>{      // 지금 장면(없으면 이 화)에 나온 인물 · 설정
  const w=wrNow(),c=w.id&&cardById(w.id),ep=S.episodes.find(e=>e.id===w.ep),cs=c?[c]:ep?ep.cardIds.map(cardById).filter(Boolean):[];
  return [...new Set(cs.flatMap(eff))].map(charById).filter(Boolean);
};
const wwItem=(k,title,sub,ic)=>h('button',{class:'wrrow wwi',type:'button','data-k':k.ent||k.row,onclick:e=>wrGrow(e.currentTarget,()=>wwOpen(k),'.wwdoc')},h('span',{class:'wrl'},ic,title),sub?h('small',{},sub):null);
const wwEnt=c=>{const r=entRow(c.id);return wwItem({ent:c.id},c.name,(c.summary||(r?wkText(r.body):'')).split('\n')[0].slice(0,60)||'아직 적은 것이 없어요',dotIcon(c))};
const wwDoc=r=>r.ent?wwEnt(charById(r.ent)):wwItem({row:r.id},rowTitle(r),wkText(r.body).split('\n')[0].slice(0,60)||(rowKids(r.id).length?`하위 행 ${rowKids(r.id).length}개`:'비어 있음'));
function wwRows(out,q){
  const live=wikiRows().filter(r=>!r.ent||charById(r.ent)),add=(t,L)=>{if(L.length)out.append(h('h3',{class:'wwh'},t),...L)};out.replaceChildren();
  if(q.trim()){      // 이름 · 다른 이름 · 제목(초성도), 그다음 본문
    const hit=s=>!!nameMatch(s,q),ent=S.characters.filter(c=>[c.name,...(c.aliases||[])].some(hit)),row=live.filter(r=>!r.ent&&hit(rowTitle(r))),k=nameKey(q);
    const body=k.length<2?[]:live.filter(r=>!row.includes(r)&&!ent.some(c=>c.id===r.ent)&&nameKey(wkText(r.body)).includes(k));
    add('이름',[...ent.map(wwEnt),...row.map(wwDoc)].slice(0,40));add('글 속에',body.slice(0,20).map(wwDoc));
    if(!out.childNodes.length)out.append(h('p',{class:'wrhint'},'맞는 문서가 없어요'));return;
  }
  const who=wwWho(),ids=new Set(who.map(c=>c.id));
  add('이 장면에 나와요',who.map(wwEnt));
  add('최근에 고친 문서',live.filter(r=>!ids.has(r.ent)&&!wkBlank(r)).sort((a,b)=>(b.updated||0)-(a.updated||0)).slice(0,20).map(wwDoc));
  if(!out.childNodes.length)out.append(h('p',{class:'wrhint'},'글에 이름이 나오면 그 인물이 여기에 떠요'));
}
function wwList(){      // wrList 가 부름 → 목록 자리에 넣을 것들
  const w=wrNow(),k=w.wk;if(k&&(k.ent?charById(k.ent):rowById(k.row)))return wwPage(k);
  w.wk=null;const out=h('div',{class:'wrrows'}),q=h('input',{class:'wwq',type:'search','aria-label':'위키에서 찾기',value:w.wq||'',oninput:()=>{w.wq=q.value;wwRows(out,q.value)}});
  wwRows(out,w.wq||'');w.wkey=wwWho().map(c=>c.id).join();return [h('label',{class:'dfield in'},dotIcon(null,'find'),q),out];
}
function wwSync(){const w=wrNow();if(w.tab==='wiki'&&!w.wk&&!w.put&&!w.wq&&w.wkey!==wwWho().map(c=>c.id).join()&&document.querySelector('.wwq'))wrList()}      // 다른 장면으로 가거나 새 이름이 나오면
function wwPage(k){
  const w=wrNow(),c=k.ent&&charById(k.ent),r=wwRow(k),kids=r?rowKids(r.id):[];if(r)wkSaw(r);
  const body=h('div',{class:'wkbody',contenteditable:'true',spellcheck:'false',role:'textbox','aria-multiline':'true','aria-label':'문서 글'});
  body.innerHTML=wkClean(r?r.body:'');wkLinksFix(body,true);wkTail(body);const blank=()=>body.classList.toggle('blank',wkEmpty(body));blank();
  let was=wkClean(body.innerHTML);      // 사진 · 링크를 채운 뒤의 글: 안 고쳤으면 저장하지 않음
  const flush=WKFLUSH=()=>{clearTimeout(WKSAVE);WKSAVE=0;const v=wkClean(body.innerHTML);if(v===was)return;was=v;
    if(k.ent?!charById(k.ent):!rowById(k.row))return;      // 그사이 지워진 문서
    edit(()=>{const x=k.ent?wkEnsure(k.ent):rowById(k.row);wkKeep(x,v);x.body=v;x.updated=Date.now();wkSaw(x)})};      // 문서가 없던 인물은 처음 적을 때 생김
  body.addEventListener('input',()=>{blank();clearTimeout(WKSAVE);WKSAVE=setTimeout(flush,350);wkAcCheck(body,r||{id:''})});
  body.addEventListener('blur',()=>{if(body.isConnected)flush();setTimeout(()=>{if(document.activeElement!==body)wkAcClose()},120)});
  body.addEventListener('keydown',e=>wkBodyKey(e,body,r,flush));
  body.addEventListener('paste',e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))});
  body.addEventListener('click',e=>{const a=e.target.closest('a.lk');if(!a)return;e.preventDefault();const t=a.dataset.k,ref=a.dataset.ref;if(!wkLinkName(t,ref))return toast('연결된 곳이 사라졌어요');
    if(t==='ep')wrJump(()=>wrOpenEp(S.episodes.findIndex(x=>x.id===ref)));else wwOpen(t==='ent'?{ent:ref}:{row:ref})});
  try{document.execCommand('defaultParagraphSeparator',false,'p')}catch(x){}
  return [h('div',{class:'wwtop'},dotBtn('left','위키 목록으로',()=>{const q=c?`[data-k="${c.id}"]`:`[data-k="${k.row}"]`;morph(()=>{w.wk=null;wrList()},()=>document.querySelector('.wwdoc'),()=>document.querySelector('.wwi'+q))},{class:'wwback'}),h('b',{},c?c.name:rowTitle(r)),
      dotBtn('exit','원래 화면의 위키에서 열기',()=>{wkFlushNow();if(c)goWikiEnt(c.id);else goWikiRow(r.id)},{class:'wrflat'})),
    h('div',{class:'wrrows wwdoc'},c&&(c.role||c.summary)?h('p',{class:'wwsum'},[c.role,c.summary].filter(Boolean).join(' · ')):null,body,kids.length?h('h3',{class:'wwh'},'아래 문서'):null,...kids.map(wwDoc))];
}
