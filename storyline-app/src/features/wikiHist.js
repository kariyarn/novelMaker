/* ---------- 위키: 지난 글 (문서마다 20개) · 최근 바뀐 문서 ----------
   지난 글은 행 안에 r.hist=[{id, at(그 글을 마지막으로 고친 때), k(남긴 때), b(본문)}] 로 남아서 작품과 함께 동기화 · 백업됨 */
const WH_MAX=20,WH_GAP=10*60*1000,WH_BYTES=60000;
function wkKeep(r,next){      // 본문을 바꾸기 직전에 부름 (edit · act 안): 10분에 하나 · 한꺼번에 많이 지울 때는 바로
  const old=r.body||'',t=wkText(old).trim();if((!t&&!/<img |<table/.test(old))||old===next)return;
  const L=Array.isArray(r.hist)?r.hist:[],last=L[L.length-1];if(last&&last.b===old)return;
  const cut=t.length>=60&&wkText(next).trim().length<t.length*.6;
  if(last&&Date.now()-last.k<WH_GAP&&!cut)return;
  const n=[...L,{id:uid(),at:r.updated||r.created||Date.now(),k:Date.now(),b:old}];
  while(n.length>WH_MAX||n.length>1&&n.reduce((a,x)=>a+x.b.length,0)>WH_BYTES)n.shift();      // 아주 긴 문서는 개수를 줄여 작품 파일이 커지지 않게
  r.hist=n;
}
const wkWhen=t=>t?fmtFull(t):'';
function showWkHist(id){
  wkFlushNow();const r=rowById(id);if(!r)return;
  const L=[...(r.hist||[])].sort((a,b)=>b.at-a.at);
  if(!L.length)return openModal(mtitle(`지난 글 · ${rowTitle(r)}`),h('p',{class:'muted'},'아직 지난 글이 없어요. 이 문서를 고치면 고치기 전 글이 여기에 남아요 (10분에 하나 · 20개까지).'),closeRow());
  let cur=L[0];
  const view=h('div',{class:'wkrdb whv'}),list=h('div',{class:'whl',role:'listbox','aria-label':'지난 글'});
  const paint=()=>{
    list.replaceChildren(...L.map(x=>h('button',{class:'whi'+(x===cur?' on':''),role:'option','aria-selected':x===cur?'true':'false',onclick:()=>{cur=x;paint()}},wkWhen(x.at),h('small',{},`${wkText(x.b).trim().length}자`))));
    view.innerHTML=wkClean(cur.b);wkLinksFix(view)};
  paint();view.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()});
  openModal(mtitle(`지난 글 · ${rowTitle(r)}`),h('p',{class:'muted'},`지금 글은 ${wkText(r.body).trim().length}자예요. 되돌려도 지금 글은 여기에 남아요.`),h('div',{class:'whg'},list,view),
    closeRow(h('button',{onclick:()=>wkHistBack(id,cur)},'이 글로 되돌리기')));
}
function wkHistBack(id,x){
  const r=rowById(id);if(!r)return;
  act(()=>{const b=wkClean(x.b);if(b!==r.body){const L=(r.hist||[]).filter(y=>y.b!==r.body);if(wkText(r.body).trim())L.push({id:uid(),at:r.updated||Date.now(),k:Date.now(),b:r.body});r.hist=L.slice(-WH_MAX);r.body=b;r.updated=Date.now();wkSaw(r)}});
  closeModal();toast('지난 글로 되돌렸어요',{undo:true});
}

/* 최근 14일 안에 바뀐 문서 · 다른 기기나 Claude 가 바꿔서 아직 안 연 문서에는 파란 점 (연 때는 이 작품의 보기 상태 UIP.wkSeen 에) */
const WR_DAYS=14*864e5;
function wkSaw(r){
  if(!r)return;const m=UIP.wkSeen=UIP.wkSeen||{},was=wkUnseen(r);m[r.id]=Math.max(r.updated||0,Date.now());
  for(const k in m)if(Date.now()-m[k]>WR_DAYS)delete m[k];
  if(was)saveUIP();
}
function wkUnseen(r){
  if(!UIP.wkSeen0){UIP.wkSeen0=Date.now();saveUIP()}      // 처음 켠 때보다 앞서 바뀐 것은 본 것으로
  const u=r.updated||0;return u>UIP.wkSeen0&&Date.now()-u<WR_DAYS&&u>((UIP.wkSeen||{})[r.id]||0);
}
const wkNewDot=r=>wkUnseen(r)?h('i',{class:'wknew',title:'다른 기기나 Claude가 바꾼 뒤 아직 안 연 문서','aria-label':'안 본 문서'}):null;
const wkBlank=r=>!wkText(r.body).trim()&&!/<img |<table/.test(r.body)&&!rowKids(r.id).length;      // 아직 안 쓴 문서 (하위 행이 있으면 묶음이라 빼고)
function wkRecent(){      // 작품 첫 화면에 넣을 '최근 바뀐 문서' (문서가 몇 개 없으면 아래 묶음에 다 보여서 안 그림)
  const all=wikiRows(),fresh=all.filter(r=>Date.now()-(r.updated||0)<WR_DAYS&&(!wkBlank(r)||wkUnseen(r))&&(wkText(r.body).trim()||wkUnseen(r))),un=fresh.filter(wkUnseen).length;
  if(!fresh.length||all.length<7&&!un)return null;
  const L=fresh.sort((a,b)=>wkUnseen(b)-wkUnseen(a)||b.updated-a.updated).slice(0,6);
  return h('div',{class:'wkrec'},h('div',{class:'wkrech'},'최근 바뀐 문서',un?h('span',{},`안 본 것 ${un}개`):null),
    ...L.map(r=>h('button',{class:'wkrc',onclick:()=>goWikiRow(r.id)},h('span',{class:'wkrd0'},wkNewDot(r)),h('b',{},rowTitle(r)),h('span',{class:'wkrcp'},rowChain(r).slice(0,-1).map(rowTitle).join(' › ')),h('small',{},agoText(r.updated)))));
}
