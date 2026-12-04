/* ---------- 연필 자리: '대충 40화쯤' ----------
   구상할 때는 화 번호를 생각하지 않으니, 정리할 때 '이 근처에 들어갈 것 같다'만 연필로 적어 둠.
   화에 넣은 게 아니라서 '안 쓴 카드' 그대로 · 화에 넣으면 연필 표시는 지워짐.
   card.near = 화 번호(1부터). 화를 넣고 빼서 번호가 밀려도 그대로 둠 (어차피 대충이라서)
   놓는 곳: 타임라인 화 띠에 끌어 놓기 · 카드 메뉴(오른쪽 클릭 · 패드는 꾹 누르기)의 '몇 화쯤…' */
const NEAR_PAD=3;      // 정리하는 날: 보고 있는 화 앞뒤로 이만큼까지를 '이 근처'로
const nearOf=c=>c&&c.near>0&&!c.discarded&&!episodeOf(c.id)&&!isWikiKind(c.kind)?c.near:0;      // 위키로 가는 분류로 바꾼 카드는 연필 자리를 숨김 (되돌리면 다시 보임)
function setNear(ids,n){
  ids=ids.filter(id=>{const c=cardById(id);return c&&!episodeOf(id)});if(!ids.length)return;
  act(()=>ids.forEach(id=>{const c=cardById(id);if(n>0)c.near=Math.max(1,Math.round(n));else delete c.near}));
}
async function askNear(ids){
  const free=ids.filter(id=>cardById(id)&&!episodeOf(id));
  if(!free.length)return toast('이미 화에 쓴 카드예요');
  const c=cardById(free[0]),N=S.episodes.length;
  const v=await askText(`몇 화쯤에 둘까요? 대충이면 돼요 (화에는 안 넣어요)${N?` · 지금 ${N}화까지 있어요`:''}`,c.near?String(c.near):'');
  if(v===null||v===undefined)return;
  if(!String(v).trim())return setNear(free,0);      // 비우면 지우기
  const n=parseInt(String(v).replace(/[^\d]/g,''),10);
  if(!(n>=1))return toast('화 번호를 숫자로 넣어 주세요');
  setNear(free,Math.min(n,9999));
  toast(`✎ ${n}화쯤에 연필로 뒀어요${free.length>1?` (${free.length}장)`:''}`,{undo:true});
}
/* 카드 메뉴에 넣을 항목 (안 쓴 카드가 하나라도 있을 때만) */
function nearMenuItems(ids){
  const free=ids.filter(id=>{const c=cardById(id);return c&&!episodeOf(id)&&!isWikiKind(c.kind)});if(!free.length)return [];      // 위키로 가는 메모는 화에 안 들어가니 연필 자리도 없음
  const has=free.some(id=>nearOf(cardById(id)));
  return [{label:has?'✎ 연필 자리 바꾸기…':'✎ 몇 화쯤에 연필로…',fn:()=>setTimeout(()=>askNear(free),0)},
    has?{label:'✎ 연필 지우기',fn:()=>setNear(free,0)}:null].filter(Boolean);
}
/* 카드 아래 조용한 표시 '✎ 40화쯤' — 누르면 바꾸기 / 지우기 */
function nearTag(card){
  const n=nearOf(card);if(!n)return null;
  const b=h('button',{class:'knear','data-pop':'1',title:'연필 자리 — 대충 이 화 근처 (화에는 안 넣었어요) · 눌러서 바꾸기 · 지우기',
    onclick:e=>{e.stopPropagation();popMenu(b,[{title:`✎ ${n}화쯤`},{label:'바꾸기…',fn:()=>setTimeout(()=>askNear([card.id]),0)},{label:'연필 지우기',fn:()=>setNear([card.id],0)}])}},`✎ ${n}화쯤`);
  b.addEventListener('pointerdown',e=>e.stopPropagation());      // 보드 카드를 끌거나 고르지 않게
  return b;
}
/* 정리하는 날: 타임라인에서 보고 있는 화 범위(1부터, 양끝 포함) — 그 앞뒤 NEAR_PAD 화까지를 '이 근처'로 */
function nearRange(){
  if(UI.mode!=='tl'||!S.episodes.length)return null;
  let a,b;
  if(UI.tlScope){const [lo,hi]=tlRange();a=lo+1;b=hi}
  else if(UI.tlVis){a=UI.tlVis[0]+1;b=UI.tlVis[1]}
  else return null;
  return [Math.max(1,a-NEAR_PAD),b+NEAR_PAD];
}
/* 타임라인 가로 스크롤로 보이는 화가 바뀌면 기억 (오른쪽 목록의 '이 근처'가 따라옴 · 바뀐 게 있을 때만 다시 그림) */
function nearTrack(cols){
  const upd=()=>{const cl=[...cols.querySelectorAll('.tlcol[data-ep]')];if(!cl.length)return;
    const L=cols.scrollLeft+cols.offsetLeft,R=L+cols.clientWidth,vis=cl.filter(c=>c.offsetLeft+c.offsetWidth>L+8&&c.offsetLeft<R-8).map(c=>+c.dataset.ep);
    if(!vis.length)return;const v=[Math.min(...vis),Math.max(...vis)+1];
    if(UI.tlVis&&UI.tlVis[0]===v[0]&&UI.tlVis[1]===v[1])return;
    const before=nearSig();UI.tlVis=v;if(nearSig()!==before)renderPool()};
  let t=0;cols.addEventListener('scroll',()=>{clearTimeout(t);t=setTimeout(upd,250)},{passive:true});
  requestAnimationFrame(upd);
}
const nearSig=()=>{const r=nearRange();if(!r)return '';const ids=S.cards.filter(c=>{const n=nearOf(c);return n>=r[0]&&n<=r[1]}).map(c=>c.id).join(',');return ids?r.join('-')+':'+ids:''};      // 근처 카드가 없으면 범위가 바뀌어도 그대로
