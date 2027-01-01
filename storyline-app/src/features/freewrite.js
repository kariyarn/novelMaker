/* ---------- 프리라이트 연결 (화면 쪽) ----------
   구글 드라이브의 Postbox 폴더(A · B · C)에 들어온 글을 카드로 받음 (앱: freewriteLink.js 가 파일을 읽어 freewriteBridge 를 부름)
   글 하나 = 카드 한 장. 카드의 fw={src:'A/파일.txt', from, ph, h, n, last, lp}
     from: 이 카드가 맡은 부분이 시작하는 자리(글자 수) · ph: 그 앞부분의 해시 · h: 이 카드에 넣은 글의 해시 (지금 글과 다르면 앱에서 고친 것)
     n · last · lp: 마지막으로 받은 글 전체의 길이 · 해시 · 마지막 한 글자를 뺀 해시 (한글은 이어 쓰면 마지막 글자가 바뀔 수 있어서)
   프리라이트에서 이어 쓰면
     안 고친 카드 → 새 글로 바꿈 · 고친 카드 + 뒤에 덧붙이기만 함 → 덧붙인 부분만 바로 아래 새 카드로 · 앞부분도 고침 → 갈래로
   앱에서 고친 글은 프리라이트로 돌아가지 않음 (한 방향) */
const FW_FOLDERS=[['A','scene'],['B','memo'],['C','memo']];      // [폴더, 처음 고르는 분류]
const fwHash=t=>{let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}return (a>>>0).toString(36)+(b>>>0).toString(36)+t.length.toString(36)};
const fwMark=t=>({n:t.length,last:fwHash(t),lp:fwHash(t.slice(0,-1))});
const fwClean=c=>fwHash(c.text||'')===c.fw.h;
function fwPlaceAfter(c,n){      // 그 카드 바로 아래에 (화 · 보관 칸에 있으면 그 안에서도)
  S.cards.splice(S.cards.indexOf(c)+1,0,n);
  [...S.episodes,...(S.shelves||[])].forEach(b=>{const i=b.cardIds.indexOf(c.id);if(i>=0)b.cardIds.splice(i+1,0,n.id)});
}
/* 이미 카드가 있는 글을 이어 씀 → 'upd' | 'tail' | 'branch' | '' */
function fwContinue(src,text,cs){
  const now=Date.now(),c=cs.reduce((a,b)=>b.fw.from>a.fw.from?b:a),root=cs.reduce((a,b)=>b.fw.from<a.fw.from?b:a);      // 맨 뒷부분을 맡은 카드 · 맨 앞 카드
  const same=fwHash(text.slice(0,c.fw.from))===c.fw.ph,part=same?text.slice(c.fw.from).trim():text,to=same?c:root,f=c.fw;
  let got='';
  const wake=x=>{if(x.discarded){delete x.discarded;delete x.graveAt;x.clock=now}};      // 무덤에 간 글을 이어 썼으면 다시 보이게
  const old=brs(to).find(b=>b.fw&&b.fw===fwHash(b.text||''));      // 앞서 받은 갈래를 안 고쳤으면 그 갈래를 새 글로 (갈래가 자꾸 늘지 않게)
  const cut=same&&fwHash(text.slice(0,f.n))===f.last?f.n:same&&f.n>1&&fwHash(text.slice(0,f.n-1))===f.lp?f.n-1:-1;
  if(to.text===part)to.fw.h=fwHash(part);
  else if(same&&fwClean(to)){to.text=part;to.updated=now;to.fw.h=fwHash(part);autoLinkCard(to);wake(to);got='upd'}
  else if(old){old.text=part;old.updated=now;old.fw=fwHash(part);wake(to);got='branch'}
  else if(cut>=0){
    const tail=text.slice(cut).trim();
    if(tail){const n=newCard(c.kind,tail);n.fw={src,from:cut,ph:fwHash(text.slice(0,cut)),h:fwHash(tail)};autoLinkCard(n);fwPlaceAfter(c,n);cs=[...cs,n];got='tail'}
  }else{(to.branches=brs(to)).push({id:uid(),text:part,chars:[],offChars:[],created:now,updated:now,fw:fwHash(part)});wake(to);got='branch'}
  const m=fwMark(text);cs.forEach(x=>Object.assign(x.fw,m));
  return got;
}
const freewriteBridge={
  /* recs: [{src,text,kind,had}] · force: 방금 '넣기'를 눌렀으니 손을 뗄 때까지 기다리지 않음 → {ok, gone:[카드를 지운 글]} */
  ingest(workId,recs,force){
    const why=claudeBusy(workId);if(why&&!(force&&why==='쓰는 중'))return {ok:false,why};
    const todo=[],gone=[];
    (Array.isArray(recs)?recs:[]).forEach(r=>{
      const cs=S.cards.filter(x=>x.fw&&x.fw.src===r.src);
      if(cs.some(c=>c.fw.last===fwHash(r.text)))return;      // 다른 기기가 이미 넣음
      if(!cs.length&&r.had)return gone.push(r.src);
      todo.push({...r,cs});
    });
    if(!todo.length)return {ok:true,gone};
    const N={made:0,upd:0,tail:0,branch:0};
    act(()=>todo.forEach(({src,text,kind,cs})=>{
      if(cs.length){const k=fwContinue(src,text,cs);if(k)N[k]++;return}
      const c=newCard((S.kinds.find(k=>k.id===kind)||S.kinds[0]).id,text);c.fw={src,from:0,ph:fwHash(''),h:fwHash(text),...fwMark(text)};
      autoLinkCard(c);S.cards.unshift(c);N.made++;
    }));
    const what=[N.made?`새 글 ${N.made}개`:'',N.upd?`이어 쓴 글 ${N.upd}개`:'',N.tail?`이어 쓴 부분 ${N.tail}개(아래 새 카드)`:'',N.branch?`갈래 ${N.branch}개`:''].filter(Boolean).join(' · ');
    if(what)toast(`프리라이트: ${what}를 넣었어요`,{undo:true});
    return {ok:true,gone};
  },
  /* 넣기 · 안 받기로 정한 것을 모든 기기가 같이 기억 (취향에 저장): 글마다 나중에 정한 쪽 */
  share(mine){
    const all={...(UIP.fwLog||{})};let ch=false;
    Object.entries(mine||{}).forEach(([k,v])=>{if(!all[k]||v.t>all[k].t){all[k]=v;ch=true}});
    if(ch&&!UI.noSave){UIP.fwLog=all;saveUIP()}
    return all;
  },
  arrived(n){      // 새 글이 '받은 글'에 들어옴
    if(claudeBusy(LIB&&LIB.current))return false;      // 쓰는 중이면 나중에
    toast(`프리라이트에서 새 글 ${n}개가 왔어요 · 위쪽 ⋯ → 받은 글`);return true;
  },
};
const fwShell=()=>window.appShell&&appShell.freewrite;
function fwMenu(){      // 위쪽 ⋯ 메뉴: 연결했을 때만
  const F=fwShell();if(!F)return [];const st=F.status();if(!st.dir)return [];
  return [{ic:'note',label:'프리라이트 받은 글',hint:st.waiting?String(st.waiting):'',fn:()=>showFwInbox()}];
}
const fwWorks=(...keep)=>LIB.novels.filter(n=>!n.archived||keep.includes(n.id)).sort((a,b)=>(b.updated||0)-(a.updated||0)).map(n=>[n.id,n.name]);
const fwKinds=id=>id===LIB.current?S.kinds:fwShell().kinds(id);
const fwKindOf=(id,want)=>{const K=fwKinds(id);return ((K.find(k=>k.id===want)||K[0])||{}).id||''};
const fwKindSel=(id,val,fn)=>sel(fwKinds(id).map(k=>[k.id,k.name]),fwKindOf(id,val),fn);

/* 받은 글: 새 글을 어느 작품 · 분류로 넣을지 · 안 받을지 */
async function showFwInbox(){
  const F=fwShell();if(!F)return;
  refreshLib();const B=await F.inbox();
  const go=async(what,L,msg)=>{await F.decide(what,L);if(msg)toast(msg);showFwInbox()};
  const put=L=>{const other=L.find(x=>x.work!==LIB.current);return go('put',L,other?`‘${(LIB.novels.find(n=>n.id===other.work)||{}).name}’ 작품을 열면 들어가요`:'')};
  const rows=B.wait.map(x=>{
    if(!LIB.novels.some(n=>n.id===x.work))x.work=LIB.current;
    x.kind=fwKindOf(x.work,x.kind);
    const ks=h('span',{}),kind=()=>ks.replaceChildren(fwKindSel(x.work,x.kind,v=>{x.kind=v}));kind();
    return h('div',{class:'fwitem'},
      h('div',{class:'fwhead'},h('b',{},x.src[0]),h('span',{class:'muted'},x.src.slice(2).replace(/\.txt$/i,'')),x.gone?h('span',{class:'fwgone'},'전에 지운 글'):null),
      h('div',{class:'fwtext',tabindex:'0'},x.text),
      h('div',{class:'fwact'},sel(fwWorks(x.work),x.work,v=>{x.work=v;x.kind=fwKindOf(v,x.kind);kind()}),ks,h('span',{class:'sp'}),
        h('button',{onclick:()=>go('skip',[{src:x.src}])},'안 받기'),h('button',{class:'on',onclick:()=>put([x])},'넣기')));
  });
  const open=!!UI.fwSkip;
  openModal(mtitle('프리라이트 받은 글'+(rows.length?` (${rows.length})`:'')),
    h('p',{class:'muted'},B.error||(rows.length?'작품과 분류를 고르고 넣어요. 드라이브의 글은 그대로 있어요.':'새 글이 없어요. 프리라이트에서 쓴 글이 드라이브에 올라오면 여기에 모여요.')),
    B.queued?h('p',{class:'muted'},`작품을 열면 들어갈 글이 ${B.queued}개 있어요.`):null,
    rows.length>1?h('div',{class:'fwact'},h('span',{class:'sp'}),h('button',{onclick:()=>go('skip',B.wait.map(x=>({src:x.src})))},'모두 안 받기'),h('button',{onclick:()=>put(B.wait)},'모두 넣기')):null,
    ...rows,
    B.skip.length?h('button',{class:'sfold',onclick:()=>{UI.fwSkip=!open;showFwInbox()}},icon(open?'chevD':'chevR'),h('span',{},'안 받은 글'),h('small',{},B.skip.length)):null,
    ...(open?B.skip.map(src=>h('div',{class:'mrow'},h('span',{class:'l'},src.replace(/\.txt$/i,'')),h('button',{onclick:()=>go('back',[{src}])},'꺼내기'))):[]),
    h('div',{class:'dlgrow'},h('button',{onclick:()=>{UI.setTab='data';showSettings()}},'연결 설정…')));
}

/* 설정 → 데이터 → 프리라이트 */
function freewriteRows(row){
  const F=fwShell();if(!F||!LIB)return [];
  const st=F.status(),done=async p=>{const r=await p;if(r&&!r.ok&&r.error)toast(r.error);showSettings()};
  if(!st.dir)return [row('프리라이트','구글 드라이브 Postbox 폴더의 글을 카드로 받아요 · 드라이브의 글은 읽기만 해요',
    h('button',{class:'on',onclick:()=>done(F.connect())},'연결하기'),h('button',{onclick:()=>done(F.choose())},'폴더 고르기…'))];
  const set=async(f,to)=>{const r=await F.setFolder(f,to);if(r.error)toast(r.error);else if(to&&r.waiting)toast(`받은 글이 ${r.waiting}개 있어요`);showSettings()};
  return [row('프리라이트',st.error||'폴더마다 글을 받을 작품과 분류를 골라요 · 앱에서 고친 글은 프리라이트로 돌아가지 않아요',
      h('button',{class:st.waiting?'on':'',onclick:()=>showFwInbox()},`받은 글${st.waiting?` (${st.waiting})`:''}…`),h('button',{onclick:()=>done(F.choose())},'폴더 고르기…'),h('button',{onclick:()=>done(F.disconnect())},'끊기')),
    ...FW_FOLDERS.map(([f,dk])=>{
      const to=st.folders[f],on=!!to&&LIB.novels.some(n=>n.id===to.work);
      const r=row(`${f} 폴더`,null,sel([['','받지 않기'],...fwWorks(to&&to.work)],on?to.work:'',v=>set(f,v?{auto:!!(to&&to.auto),work:v,kind:fwKindOf(v,to?to.kind:dk)}:null)),
        on?fwKindSel(to.work,to.kind,v=>set(f,{...to,kind:v})):null,
        on?segOld([['0','물어보고 넣기'],['1','바로 넣기']],to.auto?'1':'0',v=>set(f,{...to,auto:v==='1'})):null);
      r.classList.add('fwrow');return r})];
}
