/* ---------- 원고 왼쪽 위의 화수: 양옆 화살표로 앞 · 다음 화, 화수를 누르면 돌리는 다이얼이 펼쳐짐 ----------
   바퀴를 끌거나 · 휠을 굴리거나 · 방향키로 화를 고르고(한 바퀴 스무 화), 연필이나 가운데 숫자를 눌러야 그 화로 감. wrNow().dial: 다이얼이 가리키는 화의 id (닫혀 있으면 없음) */
const WD_STEP=18;
const wdAt=()=>S.episodes.findIndex(e=>e.id===wrNow().dial);
function wrNum(){const box=h('div',{class:'wrnum in'});wdFill(box);return box}
function wdToggle(on){
  const box=document.querySelector('.wrnum');wrNow().dial=on?S.episodes[dotCur()].id:null;wrUnfold(box,()=>wdFill(box));wrDial();box.querySelector(on?'.wrring':'.wrface').focus({preventScroll:true});
}
function wdGo(){const at=wdAt();if(at<0||S.episodes[at].id===wrNow().ep)return wdToggle(false);wrJump(()=>wrOpenEp(at))}
function wdFill(box){
  const w=wrNow(),E=S.episodes,i=E.findIndex(e=>e.id===w.ep),at=wdAt(),open=at>=0,does=wrRO()?'읽기':'쓰기';if(!open)w.dial=null;box.classList.toggle('open',open);
  const face=h('button',{class:'wrface',type:'button','aria-expanded':String(open),'aria-label':open?'고른 화로 가기':i>=0?`${i+1}화 · 화 고르기`:'화 고르기','data-tip':open?null:'화 고르기',onclick:()=>open?wdGo():wdToggle(true)},WRMX.m.el);
  const step=(j,k,l)=>i>=0&&E[j]?dotBtn(k,`${l} 화 · ${j+1}화`,()=>wrOpenEp(j),{class:'wrflat'}):h('i');
  if(!open)return box.replaceChildren(step(i-1,'left','앞'),face,step(i+1,'right','다음'));
  const ring=h('div',{class:'wrring',role:'slider',tabIndex:0,'aria-label':'화 다이얼','aria-valuemin':'1','aria-valuemax':String(E.length)}),cv=h('span',{class:'wrtick','aria-hidden':'true'}),info=h('div',{class:'wdinfo'},h('b',{class:'wrl'}),h('small',{}));
  const p=k=>{const a=k*WD_STEP*Math.PI/180;return `M${(50+45*Math.sin(a)).toFixed(2)} ${(50-45*Math.cos(a)).toFixed(2)}h.01`};
  cv.innerHTML=`<svg viewBox="0 0 100 100"><path d="${Array.from({length:19},(_,k)=>p(k+1)).join('')}"/><path class="wrgrip" d="${p(0)}"/></svg>`;ring.append(cv,face);
  let now=at,rot=0,drag=null,wheel=0;
  const pen=dotBtn(wrRO()?'eye':'pen','',wdGo,{class:'ac'}),go=h('input',{class:'dbgo',inputmode:'numeric','aria-label':'갈 화 번호',autocomplete:'off',oninput:()=>{const v=parseInt(go.value,10);if(v>=1&&v<=E.length)turn(v-1)},onkeydown:e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();wdGo()}}});
  const more=wrRO()?null:dotBtn('more','화 메뉴',()=>dotEpMenu(more,now),{class:'wrflat','data-pop':'1','data-td':'끼워 넣기 · 옮기기 · 지우기'});
  const show=()=>{
    const e=E[now],cs=e.cardIds.map(cardById).filter(Boolean);w.dial=e.id;
    ring.setAttribute('aria-valuenow',String(now+1));ring.setAttribute('aria-valuetext',`${now+1}화 ${e.title||''}`);info.firstChild.textContent=e.title||(cs[0]?wrFirst(cs[0]):'제목 없음');info.lastChild.textContent=e.id===w.ep?'지금 이 화에 있어요':cs.length?`장면 ${cs.length} · ${wrLen(cs.map(c=>c.text).join(''))}`:'아직 비어 있어요';
    pen.setAttribute('aria-label',`${now+1}화 ${does}`);pen.dataset.tip=`${now+1}화 ${does}`;
  };
  const spin=()=>{cv.style.rotate=rot+'deg'},turn=(n,keep)=>{n=Math.max(0,Math.min(E.length-1,n));if(!keep){rot=(n-at)*WD_STEP;spin()}if(n!==now){now=n;show();wrDial()}};
  const ang=e=>{const r=ring.getBoundingClientRect();return Math.atan2(e.clientY-r.top-r.height/2,e.clientX-r.left-r.width/2)*180/Math.PI};
  ring.addEventListener('pointerdown',e=>{if(e.button||e.target.closest('.wrface'))return;drag={a:ang(e),moved:0};ring.setPointerCapture(e.pointerId);ring.classList.add('on')});
  ring.addEventListener('pointermove',e=>{if(!drag)return;const a=ang(e),d=((a-drag.a+540)%360)-180;drag.a=a;drag.moved+=Math.abs(d);rot=Math.max(-at*WD_STEP-7,Math.min((E.length-1-at)*WD_STEP+7,rot+d));spin();turn(at+Math.round(rot/WD_STEP),true)});
  const end=e=>{if(!drag)return;const tap=e.type==='pointerup'&&drag.moved<3,r=ring.getBoundingClientRect();drag=null;ring.classList.remove('on');turn(tap?now+(e.clientX<r.left+r.width/2?-1:1):now)};      // 끌지 않고 누르면 왼쪽 반은 앞 화, 오른쪽 반은 다음 화
  ring.addEventListener('pointerup',end);ring.addEventListener('pointercancel',end);
  ring.addEventListener('wheel',e=>{e.preventDefault();wheel+=e.deltaY||e.deltaX;const n=Math.trunc(wheel/40);if(n){wheel-=n*40;turn(now+n)}},{passive:false});
  ring.addEventListener('keydown',e=>{if(e.target!==ring||e.metaKey||e.ctrlKey||e.altKey)return;const d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1,PageDown:10,PageUp:-10,Home:-E.length,End:E.length}[e.key];if(d)turn(now+d);else if(e.key==='Enter')wdGo();else return;e.preventDefault();e.stopPropagation()});
  box.onkeydown=e=>{if(e.key==='Escape'&&wdAt()>=0){e.preventDefault();e.stopPropagation();wdToggle(false)}};
  show();box.replaceChildren(ring,info,h('div',{class:'wdbar'},dotBtn('up','다이얼 접기',()=>wdToggle(false),{class:'wrflat'}),h('label',{class:'dfield','data-tip':'화 번호를 넣고 Enter'},dotIcon(null,'find'),go),more,pen));
}
