/* 설정 노트 시트 */
function renderSettingSheet(p,c){
  p.append(h('div',{class:'shead'},
    h('input',{class:'nm',value:c.name,placeholder:'설정 이름',maxlength:NAME_MAX,title:c.name,onchange:e=>{
      const v=e.target.value.trim(),d=v&&dupName(v,c.id);
      if(!v||d){e.target.value=c.name;return toast(!v?'이름은 비워둘 수 없어요':`'${d.name}'${jo(d.name,'은는')} 이미 있는 이름이에요`)}
      act(()=>{c.name=v;autoLinkAll()})}}),
    h('label',{class:'fl'},'한 줄 정의',h('span',{class:'muted'},'사전처럼 한 줄이면 충분해요')),
    h('textarea',{class:'ghost box autofit',rows:1,placeholder:'한 줄 정의',style:'resize:none;overflow:hidden',oninput:e=>{edit(()=>c.summary=e.target.value);fitOne(e.target)}},c.summary),
    h('label',{class:'fl'},'별칭',h('span',{class:'muted'},'쉼표로 구분 · 글에 나오면 카드가 자동으로 연결돼요')),
    h('textarea',{class:'ghost box autofit',rows:1,placeholder:'예: 지하, 월세방',style:'resize:none;overflow:hidden',onchange:e=>act(()=>{c.aliases=e.target.value.split(/[,，\n]/).map(x=>x.trim()).filter(Boolean);autoLinkAll()}),oninput:e=>fitOne(e.target)},c.aliases.join(', '))));
  sheetProps(p.lastChild,c);
  p.append(wkSheetBlock(c));      // 예전 '설정 메모' 칸 자리: 위키 행 목록 (features/wiki.js)
  p.append(h('div',{class:'sgrp',style:'padding:10px 20px 30px'},h('button',{class:'quiet',style:'color:var(--warn)',onclick:async()=>{if(await askConfirm(`'${c.name}' 설정 노트를 휴지통으로 보낼까요? (카드는 남아요)`)){act(()=>{S.trash.push({id:uid(),type:'char',data:c,at:Date.now()});S.characters=S.characters.filter(x=>x!==c);UI.sel=firstEntity()});toast('휴지통으로 보냈어요',{undo:true})}}},'이 설정 노트 삭제')));
}
