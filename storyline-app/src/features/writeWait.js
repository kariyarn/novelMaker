/* ---------- 기다리는 글 정리해 보기: 순서 · 인물별 · 분류별. 첫 화면의 모두 보기 · 원고 왼쪽 목록 · 화별이 같은 것을 씀 (UIP.wtBy · wtKey · wtRev · 접은 묶음은 wrNow().shut) ---------- */
const WT_BY=[['','한꺼번에','all'],['who','인물별','man'],['kind','분류별','tag']],WT_KEY=[['','고친 날','최근 글부터','오래된 글부터'],['len','글자 수','긴 글부터','짧은 글부터'],['abc','가나다','ㄱ부터','ㅎ부터']];
const wtNow=(L,k)=>L.find(x=>x[0]===(UIP[k]||''))||L[0];
function wtSort(L){
  const k=wtNow(WT_KEY,'wtKey')[0],M=k==='len'?[...L].sort((a,b)=>wrN(b.text)-wrN(a.text)):k==='abc'?[...L].sort((a,b)=>wrFirst(a).localeCompare(wrFirst(b),'ko')):[...L];
  return UIP.wtRev?M.reverse():M;
}
function wtParts(L){      // 묶음 [이름표, 머리, 글들]. 인물이 여럿인 글은 그 인물마다 나옴
  const who=wtNow(WT_BY,'wtBy')[0]==='who',m=new Map(),put=(k,c)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(c)};
  wtSort(L).forEach(c=>{const ks=who?eff(c):[c.kind];(ks.length?ks:['']).forEach(k=>put(k,c))});
  const out=(who?S.characters:S.kinds).filter(x=>m.has(x.id)).map(x=>{const g=m.get(x.id);m.delete(x.id);return [x.id,who?[dotIcon(x),x.name]:[x.name],g]}),rest=[...new Set([...m.values()].flat())];
  return rest.length?[...out,['-',[who?'인물 없는 글':'분류 없는 글'],rest]]:out;
}
/* 글을 차례대로 put(글), 묶음 머리는 head(단추) 로 놓고 · 묶음마다 max 장까지 → 아직 못 보여 준 장수 */
function wtFill(L,max,put,head){
  if(!wtNow(WT_BY,'wtBy')[0]){wtSort(L).slice(0,max).forEach(put);return Math.max(0,L.length-max)}
  const shut=wrNow().shut||(wrNow().shut={});let rest=0;
  wtParts(L).forEach(([k,name,g])=>{
    head(h('button',{class:'wrgh',type:'button','aria-expanded':String(!shut[k]),onclick:()=>{shut[k]=!shut[k];wtAgain()}},dotIcon(null,shut[k]?'right':'down'),...name,h('small',{},String(g.length))));
    if(!shut[k]){g.slice(0,max).forEach(put);rest+=Math.max(0,g.length-max)}});
  return rest;
}
const wtAgain=top=>{const w=wrNow();if(w.page)wrList();else renderAll();if(top)document.querySelectorAll('.wrrows,.wrcards,.dbwait .dblist').forEach(x=>x.scrollTo(0,0))};
function wtBtns(wide){      // wide: 나눠 보기를 펼쳐 놓음 · 아니면 단추 하나의 메뉴로
  const set=(k,v)=>{UIP[k]=v;if(k==='wtKey')UIP.wtRev=false;if(k==='wtBy')wrNow().shut=null;saveUIP();wtAgain(true)},by=wtNow(WT_BY,'wtBy'),key=wtNow(WT_KEY,'wtKey'),rev=!!UIP.wtRev;
  const items=(L,k,now)=>L.map(x=>({label:x[1],on:x===now,fn:()=>set(k,x[0])}));
  const many=dotBtn('fold','나눠 보기 · 순서',()=>popMenu(many,[...(wide?[]:[{title:'나눠 보기'},...items(WT_BY,'wtBy',by)]),{title:'순서'},...items(WT_KEY,'wtKey',key)]),{class:'wrflat','data-pop':'1','data-td':wide?`순서: ${key[1]}`:`${by[1]} · ${key[1]}`});
  return [wide?h('span',{class:'wrtabs wtby in',role:'group','aria-label':'나눠 보기'},...WT_BY.map(x=>dotBtn(x[2],x[1],()=>set('wtBy',x[0]),{class:'wrtab','aria-pressed':String(x===by)}))):null,
    dotBtn((key[0]==='abc')!==rev?'asc':'desc',key[rev?3:2],()=>set('wtRev',!rev),{class:'wrflat','data-td':`누르면 ${key[rev?2:3]}`}),many].filter(Boolean);
}
