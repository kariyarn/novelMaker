/* 분류별 보기: 보고 싶은 분류만 (비어 있으면 전체). 설정에서 분류를 추가하면 자동으로 목록에 생김 */
function kindsOn(){const ids=(S.settings.kindFilter||[]).filter(id=>S.kinds.some(k=>k.id===id));return ids.length&&ids.length<S.kinds.length?ids:[]}
function kindOk(c){const f=kindsOn();return !f.length||f.includes(c.kind)}
function setKindFilter(ids){S.settings.kindFilter=ids.length>=S.kinds.length?[]:ids;saveNow();renderAll()}
function ensureKindVisible(kid){      // 필터에 가려질 분류의 카드를 만들면 그 분류도 함께 보이게
  const on=kindsOn();if(on.length&&!on.includes(kid)){S.settings.kindFilter=[...on,kid];saveNow();toast(`‘${kindOf(kid).name}’도 함께 보여줘요`)}
}
function quickKind(){const on=kindsOn();if(!on.length)return S.kinds.some(k=>k.id===UI.qkind)?UI.qkind:'scene';return on.length===1||!on.includes('scene')?on[0]:'scene'}
function toggleKind(id){const c2=kindsOn(),s2=new Set(c2.length?c2:S.kinds.map(x=>x.id));if(s2.has(id))s2.delete(id);else s2.add(id);setKindFilter([...s2])}
function kindFilterItems(){
    const cur=kindsOn(),selSet=new Set(cur.length?cur:S.kinds.map(k=>k.id));
    return [{title:'보고 싶은 분류'},...S.kinds.map(k=>({label:k.name,sw:k.colorMode==='random'?RANDOM_BG:k.color,on:selSet.has(k.id),keep:true,fn:()=>{
      const c2=kindsOn(),s2=new Set(c2.length?c2:S.kinds.map(x=>x.id));if(s2.has(k.id))s2.delete(k.id);else s2.add(k.id);setKindFilter([...s2])}})),
      'sep',{label:'모두 보기',on:!cur.length,fn:()=>setKindFilter([])}];
}
function kindFilterBtn(){      // 거르는 중일 때만 보임 (고르기는 ⋯ 안에서)
  const on=kindsOn();if(!on.length)return null;
  const b=h('button',{class:'menubtn on','data-pop':'1',title:'이 분류만 보는 중 — 눌러서 바꾸기',onclick:()=>popMenu(b,kindFilterItems)},`분류 ${on.length}/${S.kinds.length}`,icon('chevD'));
  return b;
}
/* 보드마다 새 카드 기본 분류: 인물 · 설정 · 미분류 보드에서 더블클릭 · ⌘N · 집중 모드로 만들 때 (설정 → 글쓰기 · 이 작품에만) */
const NEWKIND_DEF={char:'scene',setting:'memo',none:'memo'};
const placeOf=key=>{const e=charById(key);return e?(e.kind==='setting'?'setting':'char'):'none'};
function defKindFor(key){
  const p=placeOf(key),want=((S.settings.newKind||{})[p])||NEWKIND_DEF[p],k=S.kinds.find(x=>x.id===want);
  if(!k)return quickKind();      // 지운 분류를 골라 뒀으면 평소대로
  const on=kindsOn();return on.length&&!on.includes(k.id)?quickKind():k.id;      // 분류 필터로 숨긴 분류면 지금 보이는 분류로
}
function defKindPick(p){const want=((S.settings.newKind||{})[p])||NEWKIND_DEF[p];return S.kinds.some(k=>k.id===want)?want:(S.kinds[0]||{}).id}      // 설정 창에 보일 값
function setNewKind(p,id){S.settings.newKind={...(S.settings.newKind||{}),[p]:id};saveNow()}
const hk=k=>k?(IS_WEB()?'⌘⌥':'⌘')+k:'';
