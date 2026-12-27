/* ============ 쓰는 손맛: 쓰고 옮기고 표시할 때 카드가 가볍게 반응 ============
   장식을 얹지 않고, 쓴 글과 카드 자체가 움직임: 한 줄 → 카드 · 글 속 이름 → 인물 표시 · 끄는 속도 → 기울기
   설정 → 글쓰기에서 끌 수 있고(UIP.feel), 기기의 '움직임 줄이기'를 켜면 저절로 쉼. 데이터는 바꾸지 않음 (이름 자동 연결만 쓰는 중에 미리 함) */
const feelOn=()=>UIP.feel!==false&&!!Element.prototype.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
const FEEL_POP='cubic-bezier(.3,1.6,.5,1)',FEEL_OUT='cubic-bezier(.2,.8,.2,1)';
const feelCards=id=>[...document.querySelectorAll(`#mid .kcard[data-id="${id}"],#pool .kcard[data-id="${id}"]`)];
const feelPop=(el,s=1.25)=>{if(el)el.animate([{scale:1},{scale:s,offset:.35},{scale:1}],{duration:360,easing:FEEL_POP})};

/* 한 줄 쓰고 Enter: 쓰던 줄이 그대로 내려앉아 카드가 됨 (카드가 화면 밖이면 장수만 톡) */
function feelBorn(id,from){
  if(!feelOn())return;feelPop(document.querySelector('#pool .phead small'));
  const el=document.querySelector(`#pool .kcard[data-id="${id}"]`);if(!el)return;
  el.getAnimations().forEach(a=>a.cancel());      // 다시 그릴 때의 기본 등장(flipPlay) 대신
  const r=el.getBoundingClientRect();if(r.top>innerHeight||r.bottom<0)return;
  el.animate([{translate:`${from.left-r.left}px ${from.top-r.top}px`,clipPath:`inset(0 0 ${Math.max(0,r.height-from.height)}px 0 round 10px)`,zIndex:5},{translate:'0 0',clipPath:'inset(-30px round 10px)',zIndex:5}],{duration:420,easing:FEEL_OUT});
}
/* 쓰는 중에: 화 머리의 글자 수가 바로 올라가고, 인물 이름이 나오면 글 속 이름이 그 인물 색으로 물들고 아래에 인물이 톡 붙음 */
function feelType(card,el,opt){
  if(card.idea||!feelOn())return;clearTimeout(feelType.t);
  feelType.t=setTimeout(()=>{
    if(!cardById(card.id)||!el.isConnected)return;if(opt.epId||opt.shelfId)tlRecount(opt);const was=new Set(eff(card));
    if(!autoLinkCard(card))return;save();refreshFoot(card.id);
    eff(card).filter(id=>!was.has(id)).forEach(id=>{
      feelPop(el.querySelector(`.kfoot [data-ent="${id}"]`)||el.querySelector('.kfoot .kmore'),1.3);
      el.querySelectorAll(`.kmir [data-ent="${id}"]`).forEach(x=>x.animate([{color:charById(id).color},{color:charById(id).color,offset:.5},{}],{duration:1100}))});
  },240);
}
/* 다 쓰고 나오면 카드가 살짝 눌렸다가 자리를 잡음 (글을 고쳤을 때만) */
document.addEventListener('input',e=>{if(e.target.matches&&e.target.matches('.kcard .ktext'))e.target._typed=true},true);
document.addEventListener('focusout',e=>{
  const t=e.target,c=t._typed&&t.closest('.kcard');if(!c)return;t._typed=false;const id=c.dataset.id;
  setTimeout(()=>{if(feelOn()&&document.hasFocus())feelCards(id).forEach(x=>x.animate([{scale:1},{scale:.982,offset:.35},{scale:1.006,offset:.7},{scale:1}],{duration:340,easing:'ease-out'}))},30);
});
/* 화의 글자 수: 100자를 넘길 때마다 톡 */
function feelCount(el,n){const was=el._n;el._n=n;if(was===undefined||Math.floor(n/100)<=Math.floor(was/100)||!feelOn())return;
  el.animate([{color:'var(--acc)',translate:'0 0'},{color:'var(--acc)',translate:'0 -3px',offset:.3},{translate:'0 0'}],{duration:700,easing:FEEL_OUT})}
/* 별을 붙이면 톡 */
document.addEventListener('click',e=>{
  const c=e.target.closest&&e.target.closest('.kcard .stars')&&e.target.closest('.kcard');if(!c)return;const id=c.dataset.id;
  setTimeout(()=>{const k=cardById(id);if(k&&k.star&&feelOn())feelCards(id).forEach(x=>{feelPop(x.querySelector('.stars'),1.5);feelPop(x.querySelector('.kstar'),1.2)})},30);
},true);
/* 보드에서 끌면 움직이는 쪽으로 기울고, 놓으면 흔들리다 멈춤 */
let FEELD=null;
function feelDrag(el,x){
  if(!FEELD||FEELD.el!==el){if(!feelOn())return;const d=FEELD={el,x,v:0,a:0};
    const step=()=>{if(FEELD!==d)return;if(!el.isConnected){FEELD=null;return}d.v*=.84;d.a+=(Math.max(-5,Math.min(5,d.v*.45))-d.a)*.18;el.style.rotate=d.a.toFixed(2)+'deg';requestAnimationFrame(step)};requestAnimationFrame(step)}
  FEELD.v+=(x-FEELD.x)*.35;FEELD.x=x;
}
function feelDrop(el){
  if(!FEELD||FEELD.el!==el)return;const a=FEELD.a;FEELD=null;el.style.rotate='';
  el.animate([{rotate:a+'deg',scale:1.02},{rotate:-a*.4+'deg',scale:.988,offset:.45},{rotate:a*.12+'deg',scale:1.004,offset:.75},{rotate:'0deg',scale:1}],{duration:420,easing:'ease-out'});
}
/* 지우면 카드가 떨어지며 사라짐 (화면에서 막 빠진 카드의 그림만) */
function feelGone(id){
  if(!feelOn())return;
  feelCards(id).forEach(el=>{const r=el.getBoundingClientRect();if(!r.width||r.top>innerHeight||r.bottom<0)return;
    const g=el.cloneNode(true),k=r.width/el.offsetWidth;g.removeAttribute('data-id');g.setAttribute('aria-hidden','true');g.inert=true;
    const cs=getComputedStyle(el);['--kc','--k-quiet','--k-ring','--fs'].forEach(v=>g.style.setProperty(v,cs.getPropertyValue(v)));
    Object.assign(g.style,{position:'fixed',left:r.left+'px',top:r.top+'px',width:el.offsetWidth+'px',height:el.offsetHeight+'px',margin:0,zIndex:60,transformOrigin:'0 0',transform:`scale(${k})`,pointerEvents:'none',opacity:0});
    document.body.append(g);
    g.animate([{translate:'0 0',rotate:'0deg',opacity:1},{translate:'10px 90px',rotate:'7deg',opacity:0}],{duration:460,easing:'cubic-bezier(.5,0,.8,.6)'}).onfinish=()=>g.remove();setTimeout(()=>g.remove(),900)});
}
/* 카드를 화에 넣거나 빼면: 머리의 글자 수가 지난 수에서 새 수로 차르륵 (같은 화 · 같은 거르기일 때만) */
const FEELN=new Map();
function feelRoll(el,id,n){
  const k=[id,UI.tlChar,kindsOn().join()].join('|'),to=el._n||0,was=FEELN.get(k);FEELN.set(k,to);if(was===undefined||was===to||!feelOn())return;
  const t0=performance.now(),step=t=>{if(!el.isConnected||el._n!==to)return;const p=Math.min(1,Math.max(0,(t-t0)/520)),v=Math.round(was+(to-was)*(1-(1-p)**3));el.textContent=cntText(n,v);if(p<1)requestAnimationFrame(step)};
  el.textContent=cntText(n,was);requestAnimationFrame(step);el.animate([{color:'var(--acc)'},{color:'var(--acc)',offset:.7},{}],{duration:900});
}
/* 끄는 동안 놓을 자리가 바뀌면 옆 카드들이 미끄러지며 비켜 줌 · feelRest: 움직이는 중이어도 멈출 자리로 계산 (자리가 떨리지 않게) */
function feelRest(c){const r=c.getBoundingClientRect(),y=c._part&&c._part.playState==='running'?parseFloat((getComputedStyle(c).translate||'').split(' ')[1])||0:0;return y?new DOMRect(r.x,r.y-y,r.width,r.height):r}
function feelPart(body,move){
  if(!feelOn())return move();const L=[...body.children].filter(c=>c.classList.contains('kcard')),a=L.map(c=>c.getBoundingClientRect().top);L.forEach(c=>{if(c._part)c._part.cancel()});move();
  L.forEach((c,i)=>{const d=a[i]-c.getBoundingClientRect().top;if(Math.abs(d)>1&&Math.abs(d)<600)c._part=c.animate([{translate:`0 ${d}px`},{translate:'0 0'}],{duration:200,easing:FEEL_OUT})});
}
/* 인물 이름(왼쪽 목록 · 카드 아래 이름)에 마우스를 올리고 잠깐 있으면: 그 인물이 나오는 카드만 또렷하게 */
let FEELF=null,FEELFT=0;
function feelFocus(id){
  clearTimeout(FEELFT);if(id===FEELF)return;FEELF=id;document.body.classList.toggle('pfocus',!!id);
  document.querySelectorAll('.kcard.pfon').forEach(x=>x.classList.remove('pfon'));
  if(id)document.querySelectorAll('#mid .kcard[data-id],#pool .kcard[data-id]').forEach(x=>{const c=cardById(x.dataset.id);if(c&&eff(c).includes(id))x.classList.add('pfon')});
}
document.addEventListener('mouseover',e=>{
  const t=e.target.closest&&e.target.closest('#left [data-eid],#mid .kcard [data-ent],#pool .kcard [data-ent]'),id=t&&!t.closest('.editing')&&(t.dataset.eid||t.dataset.ent);clearTimeout(FEELFT);
  if(!id||e.buttons||DRAG||UIP.feel===false||!charById(id))return feelFocus(null);
  if(id!==FEELF)FEELFT=setTimeout(()=>{if(t.matches(':hover'))feelFocus(id)},FEELF?60:260);
});
for(const ev of ['pointerdown','keydown'])document.addEventListener(ev,()=>feelFocus(null),true);
document.documentElement.addEventListener('mouseleave',()=>feelFocus(null));
