/* ---------- Claude 위키 정리안: 보고 고른 뒤 적용 ----------
   Claude 가 MCP 도구 propose_wiki_moves 로 보낸 '옮기기' 목록(claudeBridge.js 가 S.wkPlans 에 담아 둠)을
   바로 바꾸지 않고 한 건씩 보여 줌 → 사용자가 켜고 끄고 · 애매한 건 후보 중에 고르고 → '적용' 한 번 (되돌리기 한 번에 전부 돌아감)
   한 건: {item: 메모 카드 id | 위키 행 id, to: 행 id | null(작품 바로 아래), group?: 새 묶음 제목, alts?: [다른 후보 자리], why?: 까닭}
   정리안: {id, rid(제안 묶음 id · 같은 제안을 두 번 받지 않게), at, reason, moves, done?(적용 · 버린 때), applied?(적용한 건수)} */
const wkPlansOpen=()=>(S.wkPlans||[]).filter(p=>p&&!p.done&&Array.isArray(p.moves));
const wkPlanNorm=t=>String(t||'').replace(/\s+/g,'').toLowerCase();
function wkPlanWhat(m){      // 옮길 것: {kind:'memo'|'row', label} · 없어졌거나 이미 정리했으면 null
  const r=rowById(m.item);if(r)return {kind:'row',row:r,label:rowChain(r).map(rowTitle).join(' › ')};
  const c=cardById(m.item);if(c&&wkFree(c))return {kind:'memo',card:c,label:String(c.text||'').replace(/\s+/g,' ').trim().slice(0,80)||'(빈 메모)'};
  return null;
}
const wkPlanSpot=id=>id?(rowById(id)?rowChain(rowById(id)).map(rowTitle).join(' › '):null):`${wkWorkName()} 바로 아래`;
function wkPlanBad(m,to){      // 이 자리로 옮길 수 없는 까닭 ('' 이면 됨)
  const w=wkPlanWhat(m);if(!w)return cardById(m.item)?'이미 정리했어요':'없어졌어요';
  if(to&&!rowById(to))return '넣을 자리가 없어졌어요';
  if(w.kind==='row'&&to&&(to===w.row.id||rowDesc(w.row.id).some(x=>x.id===to)))return '자기 안으로는 옮길 수 없어요';
  if(w.kind==='row'&&!m.group&&(w.row.parent||null)===(to||null))return '이미 그 자리에 있어요';
  return '';
}
function wkPlanApply(plan,pick){      // pick: [{m, to}] — act 안에서 한 번에
  let n=0;const groups=new Map();
  const groupOf=(to,title)=>{
    const k=(to||'@root')+'\n'+wkPlanNorm(title);if(groups.has(k))return groups.get(k);
    let g=rowKids(to).find(r=>!r.ent&&wkPlanNorm(r.title)===wkPlanNorm(title));
    if(!g){g=newWikiRow(to,title.slice(0,200),'');g.claude={at:plan.at||Date.now(),rid:plan.rid||''};wkInsert(g)}
    groups.set(k,g.id);return g.id;
  };
  pick.forEach(({m,to})=>{
    if(wkPlanBad(m,to))return;
    const w=wkPlanWhat(m),parent=m.group?groupOf(to,m.group):to;
    if(w.kind==='memo'){wkMemoRow([w.card],parent);n++;return}
    const r=w.row;if(parent===r.id||rowDesc(r.id).some(x=>x.id===parent))return;
    const L=wikiRows();L.splice(L.indexOf(r),1);r.parent=parent||null;wkInsert(r);r.updated=Date.now();wkSaw(r);n++;
  });
  plan.done=Date.now();plan.applied=n;
  return n;
}
function showWkPlan(id){
  const open=wkPlansOpen();if(!open.length)return toast('검토할 정리안이 없어요');
  const plan=open.find(p=>p.id===id)||open[0],idx=open.indexOf(plan);
  const st=plan.moves.map(m=>{const bad=wkPlanBad(m,m.to);return {m,on:!bad,to:m.to}});      // 처음엔 할 수 있는 건 다 켬 · 자리는 Claude 가 먼저 고른 곳
  const list=h('div',{class:'wpl-list'});
  const go=h('button',{class:'on'});
  const paint=()=>{
    list.replaceChildren(...st.map(s=>{
      const w=wkPlanWhat(s.m),bad=wkPlanBad(s.m,s.to),cands=[s.m.to,...(s.m.alts||[])].filter((x,i,A)=>A.indexOf(x)===i&&(x===null||rowById(x)));
      const cb=h('input',{type:'checkbox','aria-label':'이 건 적용하기'});cb.checked=s.on&&!bad;cb.disabled=!!bad&&!w;
      cb.addEventListener('change',()=>{s.on=cb.checked;paint()});
      const spot=id=>h('span',{},wkPlanSpot(id)||'(없어진 행)',s.m.group?h('span',{class:'wpl-new'},` › 새 묶음 ‘${s.m.group}’`):null);
      const to=cands.length>1?h('div',{class:'wpl-pick',role:'radiogroup','aria-label':'넣을 자리 고르기'},h('span',{class:'wpl-amb',title:'Claude 가 하나로 정하기 어려워한 것 — 골라 주세요'},'애매해요'),
          ...cands.map(c=>h('button',{class:'wpl-c'+(c===s.to?' on':''),role:'radio','aria-checked':c===s.to?'true':'false',onclick:()=>{s.to=c;s.on=!wkPlanBad(s.m,c);paint()}},wkPlanSpot(c))),
          s.m.group?h('span',{class:'wpl-new'},` › 새 묶음 ‘${s.m.group}’`):null)
        :h('div',{class:'wpl-to'},'→ ',spot(s.to));
      return h('div',{class:'wpl-row'+(s.on&&!bad?'':' off')+(bad?' bad':'')},cb,
        h('div',{class:'wpl-main'},
          h('div',{class:'wpl-what'},h('span',{class:'wpl-k'+(w&&w.kind==='row'?' row':'')},w?(w.kind==='row'?'행':'메모'):'—'),h('span',{class:'wpl-t'},w?w.label:'(없어짐)')),
          to,
          bad?h('div',{class:'wpl-why'},bad):s.m.why?h('div',{class:'wpl-why'},s.m.why):null));
    }));
    const n=st.filter(s=>s.on&&!wkPlanBad(s.m,s.to)).length;
    go.textContent=n?`${n}건 적용`:'적용할 것 없음';go.disabled=!n;
  };
  go.onclick=()=>{
    const pick=st.filter(s=>s.on&&!wkPlanBad(s.m,s.to)).map(s=>({m:s.m,to:s.to}));if(!pick.length)return;
    let n=0;act(()=>{n=wkPlanApply(plan,pick)});closeModal();
    if(UI.mode!=='wiki')goMode('wiki');else renderAll();
    toast(`✦ 정리안 ${n}건을 적용했어요`,{undo:true});
  };
  const all=on=>{st.forEach(s=>{s.on=on&&!wkPlanBad(s.m,s.to)});paint()};
  openModal(mtitle('✦ Claude 위키 정리안'),
    h('p',{class:'muted wpl-sub'},`${wkDate(plan.at)} · ${plan.moves.length}건${open.length>1?` · 정리안 ${idx+1}/${open.length}`:''}${plan.reason?' — '+plan.reason:''}`),
    h('p',{class:'muted wpl-sub'},'켠 것만 옮겨요. 글은 고치거나 지우지 않고, 적용한 뒤에도 되돌리기(⌘Z) 한 번에 전부 돌아가요.'),
    h('div',{class:'wpl-bar'},h('button',{class:'quiet',onclick:()=>all(true)},'모두 켜기'),h('button',{class:'quiet',onclick:()=>all(false)},'모두 끄기')),
    list,
    h('div',{class:'dlgrow wpl-foot'},
      h('button',{class:'quiet',title:'이 정리안을 쓰지 않고 치워요',onclick:()=>{act(()=>{plan.done=Date.now();plan.applied=0});closeModal();toast('정리안을 치웠어요',{undo:true})}},'버리기'),
      open.length>1?h('button',{onclick:()=>showWkPlan(open[(idx+1)%open.length].id)},'다음 정리안'):null,
      h('span',{class:'sp'}),
      h('button',{onclick:closeModal},'나중에'),go));
  $('mbox').style.width='min(640px,94vw)';
  paint();
}
/* 위키 화면에 띄울 알림 (작품 첫 화면: 띠 · 다른 화면: 경로 줄의 작은 버튼) */
function wkPlanBar(){
  const open=wkPlansOpen();if(!open.length)return null;
  const n=open.reduce((a,p)=>a+p.moves.length,0),why=open[0].reason;
  return h('div',{class:'wkplan'},h('span',{class:'wkai big'},'✦ Claude 정리안'),
    h('span',{class:'t'},`위키 정리안 ${n}건이 왔어요${why?' — '+why:''}`),h('span',{class:'sp'}),
    h('button',{class:'on',onclick:()=>showWkPlan()},'보고 적용하기'));
}
function wkPlanBtn(){
  const open=wkPlansOpen();if(!open.length)return null;
  return h('button',{class:'wkrdbtn wkplanbtn',title:'Claude 가 보낸 위키 정리안을 보고 적용해요',onclick:()=>showWkPlan()},'✦ 정리안 ',String(open.reduce((a,p)=>a+p.moves.length,0)));
}
function wkPlanBadge(){if(UI.mode==='wiki')renderMid()}      // 정리안이 막 들어왔을 때 (claudeBridge.ingest)
