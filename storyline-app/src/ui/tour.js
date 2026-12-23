/* 처음 실행할 때 첫 화면: 설명 대신 빈 줄 하나. 한 줄 쓰면 그 문장이 첫 포스트잇이 되어 보드에 붙음 (도움말에서 다시 볼 수 있음)
   처음 여는 예시 작품이면 예시를 비우고 시작 · 도움말에서 다시 연 거면 지금 작품에 카드만 더함 (쓰던 글을 지우지 않게) */
const EP_GOAL_NEW=5000;      // 새 작품의 화마다 분량 목표 (공백 빼고 · 웹소설 한 화 안팎 · 설정 → 글쓰기에서 끄거나 바꿈). 이미 있던 작품은 그대로
function showFirst(){
  const fin=()=>{UIP.toured=true;saveUIP();closeModal()};
  const inp=h('input',{class:'fsline',type:'text',maxlength:300,placeholder:'비가 그친 골목에서 그 애가 우산을 접었다','aria-label':'떠오르는 장면 한 줄',autocomplete:'off',
    onkeydown:e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();start()}}});
  const start=()=>{
    const t=inp.value.trim();if(!t){inp.focus();return}
    const from=inp.getBoundingClientRect(),fresh=S.demo&&!UIP.toured;
    if(fresh){clearDemo();S.settings.epGoal=EP_GOAL_NEW}
    fin();
    const c=newCard('scene',t);autoLinkCard(c);
    act(()=>{S.cards.unshift(c)});
    UI.folderView=null;UI.sel=eff(c)[0]||'none';UI.mode='story';ensureKindVisible(c.kind);renderAll();
    firstLand(c.id,from);
    toast(fresh?'첫 포스트잇이 붙었어요. 이어서 쓰려면 오른쪽에 한 줄씩 적어요':'포스트잇으로 붙였어요');
  };
  openModal(h('div',{class:'first'},
    h('h2',{},'떠오르는 장면을 한 줄만 써 보세요'),
    h('p',{class:'muted'},'쓴 문장이 첫 포스트잇이 돼요. 인물도 화도 나중에 정하면 돼요.'),
    h('div',{class:'fsrow'},inp,h('button',{class:'on',onclick:start},'붙이기')),
    h('div',{class:'fsex'},h('span',{class:'muted'},'예시 작품으로 둘러보기'),
      h('div',{class:'fsg'},...GENRES.map(([id,n,d])=>h('button',{onclick:async()=>{if(await loadExample(id))fin()}},h('b',{},n),h('small',{},d))))),
    h('div',{class:'row'},h('button',{class:'quiet',onclick:fin},'건너뛰기'))));
}
function firstLand(id,from){      // 쓴 줄이 있던 자리에서 포스트잇이 보드로 내려앉음
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const el=document.querySelector(`.kcard.board[data-id="${id}"]`);if(!el)return;
  const r=el.getBoundingClientRect(),dx=from.left-r.left,dy=from.top-r.top;
  el.animate([{translate:`${dx}px ${dy}px`,opacity:.2},{opacity:1,offset:.35},{translate:'0 0',opacity:1}],{duration:620,easing:'cubic-bezier(.2,.8,.2,1)'});
}
