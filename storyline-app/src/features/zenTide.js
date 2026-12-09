/* ============ 집중 모드의 '밀물': 오늘 목표 장수만큼 바닥에서 물이 차오름 ============
   - 위쪽 막대의 🌊 버튼으로 켜고 끔. 한 번 켜면 계속 켜져 있고 목표 장수도 기억 (UIP.zenTide = {on, goal, hit})
   - 셈: 이 작품에서 오늘(자정부터) 만든, 글이 있는 카드 장수 (버린 카드 빼고). 카드를 만든 날짜로 세서 집중 모드를 껐다 켜도 이어지고, 자정에 0부터
   - 물은 어느 보기에서나 바닥에서 차오르고(목표면 화면 거의 가득), 목표에 닿으면 물결이 한 번 크게 일고 알림 (하루 한 번)
   - 넘침: 목표를 넘기면 버튼에 +몇 장, 물결이 높고 빨라지고, 한 장 더 쓸 때마다 위로 찰랑 넘쳐흐름 */
const ZTIDE_GOALS=[5,10,20,30];
const zTideOn=()=>!!(UIP.zenTide&&UIP.zenTide.on);
const zTideGoal=()=>(UIP.zenTide&&UIP.zenTide.goal)||10;
const zTideDay=()=>{const d=new Date();return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`};
function zTideCount(){const t0=new Date().setHours(0,0,0,0);return S.cards.filter(c=>!c.discarded&&(c.created||0)>=t0&&(c.text||'').trim()).length}
function zTideSet(o){UIP.zenTide={...(UIP.zenTide||{}),...o};saveUIP();zenTideUpdate();const t=ZEN&&ZEN.el.querySelector('.zta');if(t)t.focus()}
function zenTideBtn(){
  const b=h('button',{class:'ztm ztb','data-pop':'1',title:'밀물 — 오늘 쓴 카드가 목표 장수에 가까워질수록 바닥에서 물이 차올라요',onclick:()=>zenTideMenu(b)},'🌊',h('span',{class:'tv'}));
  return b;
}
function zenTideMenu(btn){
  const g=zTideGoal(),on=zTideOn();
  popMenu(btn,[{title:on?`밀물 · 오늘 ${zTideCount()} / ${g}장`:'밀물 · 오늘 목표 장수'},
    ...ZTIDE_GOALS.map(n=>({label:`${n}장`,on:on&&g===n,fn:()=>zTideSet({on:true,goal:n})})),
    {label:'직접 입력…',fn:async()=>{const n=parseInt(await askText('오늘 몇 장을 쓸까요? (숫자)',String(g)),10);if(n>0)zTideSet({on:true,goal:Math.min(n,500)})}},
    ...(on?['sep',{label:'밀물 끄기',fn:()=>zTideSet({on:false})}]:[])]);
}
/* 물 높이 · 버튼 숫자를 지금 셈에 맞춤. 카드를 쓰거나 지울 때마다 부름 (features/divider.js) */
function zenTideUpdate(){
  if(!ZEN||ZEN.phone||!ZEN.el)return;const el=ZEN.el,on=zTideOn();
  const tv=el.querySelector('.ztb .tv'),n=on?zTideCount():0,g=zTideGoal();
  if(tv)tv.textContent=on?(n>g?`${g}/${g} +${n-g}`:`${n}/${g}`):'';
  const bt=el.querySelector('.ztb');if(bt)bt.classList.toggle('over',on&&n>g);
  let w=el.querySelector('.ztide');
  if(!on){if(w)w.remove();return}
  if(!w){const bk=el.querySelector('.zbk');if(!bk)return;w=h('div',{class:'ztide','aria-hidden':'true'},h('i',{class:'zwave'}),h('i',{class:'zwave z2'}),h('i',{class:'zspill'}));bk.append(w)}
  const f=Math.min(1,n/g);w.style.setProperty('--tide',f.toFixed(3));w.classList.toggle('full',f>=1);w.classList.toggle('over',n>g);
  const was=ZEN.tideN;ZEN.tideN=n;      // 새 카드마다 화면을 다시 그려서 물 요소도 새로 생김 → 지난 셈은 집중 모드 쪽에
  if(n>g&&was>=g&&n>was){w.classList.remove('spill');void w.offsetWidth;w.classList.add('spill')}      // 목표를 넘긴 뒤 한 장 더: 찰랑 넘침
  if(f>=1&&UIP.zenTide.hit!==zTideDay()){      // 목표에 처음 닿은 순간: 하루 한 번만 알림
    UIP.zenTide={...UIP.zenTide,hit:zTideDay()};saveUIP();
    w.classList.remove('swell');void w.offsetWidth;w.classList.add('swell');
    toast(`🌊 오늘 목표 ${g}장을 채웠어요`);
  }
}
