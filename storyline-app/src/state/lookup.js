/* ============ 조회 도우미 ============ */
/* 찾아보기 색인: 한 번 그리는 동안만 쓰고 버림 (데이터가 바뀌면 다시 만듦) — 카드 · 인물이 많아도 빠르게 */
let IDX=null;
const idxClear=()=>{IDX=null};
function idx(){
  if(IDX&&IDX.S===S&&IDX.nc===S.characters.length&&IDX.nk===S.cards.length&&IDX.ne===S.episodes.length)return IDX;
  const X={S,nc:S.characters.length,nk:S.cards.length,ne:S.episodes.length,ch:new Map(),cd:new Map(),ep:new Map(),sh:new Map(),ef:new WeakMap(),by:null};
  S.characters.forEach(c=>X.ch.set(c.id,c));S.cards.forEach(c=>X.cd.set(c.id,c));
  S.episodes.forEach((e,i)=>e.cardIds.forEach(id=>{if(!X.ep.has(id))X.ep.set(id,{ep:e,i})}));
  (S.shelves||[]).forEach(sh=>sh.cardIds.forEach(id=>{if(!X.sh.has(id))X.sh.set(id,sh)}));
  IDX=X;Promise.resolve().then(()=>{if(IDX===X)IDX=null});      // 다음 틱에는 새로
  return X;
}
const charById=id=>idx().ch.get(id);
const cardById=id=>idx().cd.get(id);
const kindOf=id=>S.kinds.find(k=>k.id===id)||S.kinds[0];
const isWikiKind=id=>kindDest(kindOf(id))==='wiki';      // 위키로 가는 분류 (기본: 메모)
/* 위키로 가는 분류는 화 · 보관 칸에 새로 넣지 않음 (이미 들어 있던 카드는 그대로 옮길 수 있음) */
function draftOnly(ids){
  const no=ids.map(cardById).filter(c=>c&&isWikiKind(c.kind)&&!episodeOf(c.id)&&!shelfOf(c.id));
  if(no.length)toast(`‘${kindOf(no[0].kind).name}’ 분류는 위키로 가요 · 위쪽 ‘위키’ 탭에서 정리해요 (설정 → 글쓰기에서 바꿀 수 있어요)`);
  return ids.filter(id=>!no.some(c=>c.id===id));
}
/* 타임라인에서 화 · 보관 칸에 못 넣는 카드(위키로 가는 분류): 끌기 전부터 흐리게 보이고, 끌면 바로 알려 줌 */
const tlWikiOnly=c=>UI.mode==='tl'&&!!c&&isWikiKind(c.kind)&&!episodeOf(c.id)&&!shelfOf(c.id);
function tlWikiMark(el,c){if(tlWikiOnly(c)){el.classList.add('towiki');el.title=`‘${kindOf(c.kind).name}’ 분류는 화에 넣지 않고 위키에서 정리해요`}return el}
function tlWikiStop(e,c){if(!tlWikiOnly(c))return false;e.preventDefault();draftOnly([c.id]);return true}
/* 위키 행 찾기 (features/wiki.js) */
const wikiRows=()=>S.wiki||(S.wiki=[]);
const rowById=id=>id?wikiRows().find(r=>r.id===id):null;
const rowKids=parent=>wikiRows().filter(r=>(r.parent||null)===(parent||null));      // 이 행 바로 아래 (null = 작품 바로 아래)
const entRow=id=>wikiRows().find(r=>r.ent===id)||null;      // 이 인물 · 설정과 이어진 위키 문서
const rowTitle=r=>{if(r.ent){const c=charById(r.ent);if(c)return c.name}return r.title||'제목 없음'};      // 이어진 문서는 인물 이름을 따라감
function rowDesc(id){const out=[],walk=p=>wikiRows().forEach(r=>{if(r.parent===p){out.push(r);walk(r.id)}});walk(id);return out}
function rowChain(r){const out=[];let x=r,n=0;while(x&&n++<200){out.unshift(x);x=x.parent?rowById(x.parent):null}return out}      // 맨 위 행 → 이 행
const eff=c=>{const X=idx(),k=c.chars.join()+'|'+c.autoChars.join(),o=X.ef.get(c);if(o&&o.k===k)return o.v;
  const v=[...new Set([...c.chars,...c.autoChars])].filter(id=>X.ch.has(id));X.ef.set(c,{k,v});return v};
const dupName=(name,exceptId)=>S.characters.find(c=>c.id!==exceptId&&nameKey(c.name)===nameKey(name));
function episodeOf(cardId){return idx().ep.get(cardId)||null}
const shelfOf=id=>idx().sh.get(id)||null;
const detach=ids=>{const set=new Set(ids);[...S.episodes,...(S.shelves||[])].forEach(b=>{b.cardIds=b.cardIds.filter(x=>!set.has(x));if(b.seps){b.seps=b.seps.filter(x=>!set.has(x));if(!b.seps.length)delete b.seps}})};      // 화와 보관 칸 어디에서든 빼기 (그 카드의 장면 구분도: 남겨 두면 다시 넣을 때 옛 구분이 되살아남)
const cardsOf=key=>{if(key==='all')return S.cards.slice();if(key==='grave')return S.cards.filter(c=>c.discarded);const X=idx();
  if(!X.by){X.by=new Map();X.by.set('none',[]);S.cards.forEach(c=>{const e=eff(c);if(!e.length)X.by.get('none').push(c);e.forEach(id=>{let a=X.by.get(id);if(!a)X.by.set(id,a=[]);a.push(c)})})}
  return (X.by.get(key)||[]).slice()};
// 타임라인에 이미 쓴 카드는 보드에서 기본으로 숨김 (설정/보드 위 버튼으로 보이기)
const useMode=()=>S.settings.useFilter||'unused';
const boardCards=key=>cardsOf(key).filter(c=>{
  if(!kindOk(c))return false;      // 분류 필터 · 사용 여부 모두 핀 꽂힌 카드도 똑같이 따름
  if(key==='grave')return true;      // 무덤 보드: 무덤 카드 전부
  if(c.discarded)return false;      // 무덤 카드는 다른 보드에는 안 나옴 (features/grave.js)
  if(c.filed)return false;      // 위키에 넣은 메모는 위키에서만 (features/wiki.js)
  const m=useMode();
  if(m==='all')return true;
  if(c.pin&&S.settings.pinAlways)return true;      // (켜 두면) 핀 꽂은 카드는 사용했어도 계속 보임
  const u=!!(episodeOf(c.id)||shelfOf(c.id));return m==='used'?u:!u});      // 보관 칸의 카드는 사용한 카드처럼: 미사용 보기에선 숨고, 사용 · 전체 보기에서 보임
const usedHidden=key=>cardsOf(key).filter(c=>!c.filed).length-boardCards(key).length;      // 위키에 넣은 메모는 '숨김' 수에 안 셈

/* 이름 자동 연결: 글 안에 인물 이름·별칭(2글자 이상)이 있으면 연결. 직접 뺀 인물은 다시 붙이지 않음 */
const terms=c=>[c.name,...c.aliases].map(x=>String(x).trim()).filter(x=>x.length>=2).map(x=>x.toLowerCase());
function autoLinkCard(card){
  const tx=card.text.toLowerCase(),prev=JSON.stringify(card.autoChars),auto=[];
  S.characters.forEach(c=>{if(card.offChars.includes(c.id)||card.chars.includes(c.id))return;if(terms(c).some(t=>tx.includes(t)))auto.push(c.id)});
  card.autoChars=auto;IDX&&(IDX.by=null);return JSON.stringify(auto)!==prev;
}
const autoLinkAll=()=>S.cards.forEach(autoLinkCard);
autoLinkAll();
