/* ============ 질감과 위젯 (집필실) ============
   질감은 색과 따로 고름 (sl-dot 의 tex · 없으면 색에 맞춤). 샌드(paper)는 모래 결을 그려 화면 전체에 얇게 덮고, 나머지는 styles/texture.css 가 판과 단추의 모양을 바꿈 */
const MAT=[['sheet','종이'],['crumple','구긴 종이'],['linen','리넨'],['leather','가죽']],matNow=()=>{const t=S.settings.tex;return themeNow()!=='contrast'&&MAT.some(x=>x[0]===t)?t:''};      // 실제 재질 (styles/tex). 일반 화면은 설정의 tex · 집필실은 sl-dot 의 tex. 고대비에서는 안 깖
const TEX=[['','색에 맞게'],['none','매끈'],['paper','샌드'],['pixel','도트'],['cyber','사이버'],...MAT],TEX_OF={hanji:'paper',parch:'paper',neon:'cyber'};
const texPick=()=>TEX.some(x=>x[0]===dotLS().tex)?dotLS().tex:'',texNow=()=>texPick()||TEX_OF[dotColor()]||'none';
function texTile(dark){      // 되풀이해도 이어지는 모래 결 한 장 (SVG)
  const c=dark?[1,.98,.92]:[.2,.14,.06],a=dark?.44:.8;
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220"><filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" seed="4" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 ${c[0]} 0 0 0 0 ${c[1]} 0 0 0 0 ${c[2]} ${1.1*a} 0 0 0 ${-.46*a}"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`)}")`;
}
function texOn(r,on,dark){
  const t=on?texNow():matNow()||'none';if(t==='none')delete r.dataset.tex;else r.dataset.tex=t;
  r.toggleAttribute('data-mat',MAT.some(x=>x[0]===t));
  if(t==='paper')r.style.setProperty('--tx',texTile(dark));else r.style.removeProperty('--tx');
}
/* ---------- 위젯: 넓은 컴퓨터 창에서만 (styles/write.css 의 .wgbox). 가운데 글 자리는 비워 두고 양옆에서만 끌어 옮김. 폰 · 아이패드 · 좁은 창에서는 안 나옴 ---------- */
const WG=[['clock','시계 · 집중','시계와 집중 시간',0],['note','화 메모','화 메모',0],['week','7일 기록','이번 주 기록',1],['speed','속도','쓰는 속도',1],['due','마감','마감까지 남은 시간',1]];      // [이름, 설정에 쓰는 말, 읽어 주는 말, 처음 자리 (0 왼쪽 · 1 오른쪽)]
const WG_MID=612;      // 가운데 글 자리의 반 + 여백
let WS=null;      // {g: {이름: 위젯}, day: 오늘 쓴 글자, focus: 집중 시간, typed: 방금 친 것 [때, 글자 수]}
function wsSide(v){      // 다시 그려도 같은 위젯을 옮겨 붙임 (집중 시간 · 쓰던 메모가 끊기지 않게)
  if(!WS){
    WS={g:Object.fromEntries(WG.map(([k,,say])=>{const w=h('aside',{class:'wgbox up','aria-label':say});wsDrag(w,k);return [k,w]})),focus:null,typed:[]};
    addEventListener('resize',()=>{wsPlace();WS.face='';wsClock();hgDraw()});setInterval(wsTick,1000);
  }
  const d=dotLS(),at=document.activeElement,memo=WS.g.note.contains(at);WG.forEach(([k])=>{v.append(WS.g[k]);WS.g[k].hidden=d[k]==='off'});if(memo)at.focus();
  WS.day=Repo.feedback?wlDays(1)[0].n:0;WS.face='';wsClock();wsWeek();wsNote();wsSpeed();wsDue();requestAnimationFrame(()=>{wsPlace();hgDraw()});
}
/* 자리: 가로는 화면 가운데에서, 세로는 위에서 떨어진 거리로 기억. 가운데 글 자리로는 못 들어가고, 같은 쪽끼리 겹치면 아래로 밀림 */
function wsPlace(){
  const at=dotLS().wpos||{},side=[[],[]];WG.forEach(([k,,,r])=>{const w=WS.g[k],W=w.offsetWidth;if(!W)return;
    const p=at[k]||[(r?1:-1)*(innerWidth/4+314)-W/2,88],R=p[0]+W/2>0,x=innerWidth/2+p[0];side[+R].push({w,y:p[1],H:w.offsetHeight});
    w.style.left=Math.round(R?Math.min(innerWidth-W-8,Math.max(innerWidth/2+WG_MID,x)):Math.max(8,Math.min(innerWidth/2-WG_MID-W,x)))+'px'});
  side.forEach(L=>{L.sort((a,b)=>a.y-b.y);let y=8;L.forEach(o=>{o.y=Math.max(y,o.y);y=o.y+o.H+16});y=innerHeight-8;[...L].reverse().forEach(o=>{o.y=Math.min(o.y,y-o.H);y=o.y-16});L.forEach(o=>o.w.style.top=Math.round(Math.max(8,o.y))+'px')});
  return side.every(L=>L.reduce((a,o)=>a+o.H+16,0)<=innerHeight);      // 모두 들어갔는지
}
function wsDrag(w,k){      // 5px 넘게 움직여야 끌기: 단추 위에서 시작해도 되고, 그냥 누르면 단추
  w.addEventListener('pointerdown',e=>{
    if(e.button||e.target.closest('textarea,input'))return;const r=w.getBoundingClientRect(),x0=e.clientX,y0=e.clientY,was=dotLS().wpos;let on=false,fit=true;
    const put=(x,y)=>{dotSet({wpos:{...dotLS().wpos,[k]:[Math.round(x-innerWidth/2),Math.round(y)]}});fit=wsPlace()};
    const move=e=>{if(!on){if(Math.hypot(e.clientX-x0,e.clientY-y0)<5)return;on=true;w.setPointerCapture(e.pointerId);w.classList.add('drag')}put(r.left+e.clientX-x0,r.top+e.clientY-y0)};
    const end=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',end);removeEventListener('pointercancel',end);if(!on)return;
      w.classList.remove('drag');const b=w.getBoundingClientRect();if(fit)put(b.left,b.top);else{dotSet({wpos:was});wsPlace();toast('그쪽은 자리가 모자라요')}
      const no=e=>{e.stopPropagation();e.preventDefault()};w.addEventListener('click',no,{capture:true,once:true});setTimeout(()=>w.removeEventListener('click',no,true))};
    addEventListener('pointermove',move);addEventListener('pointerup',end);addEventListener('pointercancel',end);
  });
}
/* 화 메모: 화별 화면의 '한 줄 메모'와 같은 글 (episodes 의 memo) */
function wsNote(){
  const w=WS.g.note,n=wrNow(),i=n.page?S.episodes.findIndex(e=>e.id===n.ep):-1,ep=S.episodes[i];
  if(!ep)return w.replaceChildren(h('small',{},'화를 열면 그 화의 메모를 적어요'));
  let t=w.querySelector('textarea');if(!t||t.dataset.ep!==ep.id){t=h('textarea',{class:'wsmemo in','data-ep':ep.id,placeholder:'복선 · 잊지 말 것',spellcheck:'false',oninput:()=>edit(()=>{const x=S.episodes.find(e=>e.id===t.dataset.ep);if(x)x.memo=t.value})});w.replaceChildren(h('small',{}),t)}
  w.firstChild.textContent=`${i+1}화 메모`;t.setAttribute('aria-label',`${i+1}화 메모`);t.readOnly=wrRO();if(t.value!==(ep.memo||''))t.value=ep.memo||'';
}
/* 속도: 최근 5분 동안 친 글자로 셈 (붙여 넣은 글은 빼고) */
function wsSpeed(){
  const now=Date.now(),L=WS.typed=WS.typed.filter(x=>now-x[0]<3e5),v=L.length?Math.max(0,Math.round(L.reduce((a,x)=>a+x[1],0)/Math.max(.5,(now-L[0][0])/6e4))):0,g=dayGoal()-WS.day,m=Math.ceil(g/v);
  WS.g.speed.replaceChildren(wsDots(v),h('small',{},'1분에 쓰는 글자'),h('small',{},!v?'쓰기 시작하면 재요':dayGoal()&&g<=0?'오늘 목표를 채웠어요':dayGoal()?`이대로면 목표까지 ${m<60?m+'분':`${m/60|0}시간${m%60?` ${m%60}분`:''}`}`:`1시간이면 ${(v*60).toLocaleString()}자`));
}
/* 마감: 작품마다 하나, 이 기기에만. '매주'를 켜면 지날 때마다 다음 주 같은 요일 · 시각으로 */
function wsDue(){
  const w=WS.g.due,id=LIB&&LIB.current||'-',v=(dotLS().due||{})[id]||'',t=v?new Date(v):null,wk=!!(dotLS().dueWk||{})[id];if(t&&wk&&t<=Date.now()){t.setDate(t.getDate()+7*Math.floor((Date.now()-t)/6048e5));while(t<=Date.now())t.setDate(t.getDate()+7)}
  const m=t?Math.ceil((t-Date.now())/6e4):0,D=m/1440|0,H=(m/60|0)%24;
  if(!w.firstChild){const i=h('input',{type:'datetime-local','aria-label':'마감 날짜와 시각',onclick:()=>{try{i.showPicker()}catch(_){}},onchange:()=>{dotSet({due:{...dotLS().due,[LIB&&LIB.current||'-']:i.value}});wsDue();wsPlace()}});w.append(h('span'),h('small'),h('label',{class:'wsdue in'},dotIcon(null,'flag'),h('span'),i),h('button',{class:'wrb wrflat',type:'button',onclick:()=>{const k=LIB&&LIB.current||'-',o=dotLS().dueWk||{};dotSet({dueWk:{...o,[k]:!o[k]}});wsDue();wsPlace()}}))}
  const [face,say,set,rep]=w.children,i=set.lastChild;face.replaceWith(wsDots(!t?'--:--':m<=0?'00:00':D?D:`${p2s(H)}:${p2s(m%60)}`));
  say.textContent=!t?'마감까지 남은 시간':m<=0?'마감이 지났어요':`${D?`${D}일 ${H}시간`:H?`${H}시간 ${m%60}분`:`${m}분`} 남았어요`;
  set.children[1].textContent=t?`${t.getMonth()+1}월 ${t.getDate()}일 ${p2s(t.getHours())}:${p2s(t.getMinutes())}`:'마감 정하기';if(i!==document.activeElement||!v)i.value=v;
  rep.hidden=!t;rep.setAttribute('aria-pressed',String(wk));if(t)rep.textContent=`매주 ${'일월화수목금토'[t.getDay()]}요일 ${p2s(t.getHours())}:${p2s(t.getMinutes())}`;
}
/* 도트 모래시계: 집중을 시작하면 뒤집히고, 남은 시간만큼 위의 모래가 아래로 떨어져 쌓임. 쉴 때는 모래가 모두 아래에 */
const HG_W=19,HG_H=27,HG=(()=>{      // 유리 · 모래 자리 (위: 먼저 빠지는 차례 · 아래: 먼저 쌓이는 차례)
  const glass=[],top=[],low=[],m=9,n=13,hw=d=>Math.min(8,Math.round(.4+d*.85));
  for(let x=1;x<HG_W-1;x++)glass.push([x,0],[x,HG_H-1]);
  for(let d=0;d<=12;d++){const w=d?hw(d):1;for(const y of new Set([n-d,n+d]))glass.push([m-w,y],[m+w,y]);for(let x=1-w;x<w;x++){if(d>0&&d<=10)top.push([m+x,n-d,d*10-Math.abs(x)*3]);if(d>0)low.push([m+x,n+d,(12-d)*10+Math.abs(x)*4])}}
  top.sort((a,b)=>b[2]-a[2]);low.sort((a,b)=>a[2]-b[2]);return {glass,top,low:low.slice(0,top.length)};
})();
function hgDraw(){
  const cv=WS.hg,f=WS.focus;clearTimeout(WS.ht);if(!cv||!cv.isConnected||!cv.clientWidth)return;
  const q=cv.width/HG_W,g=cv.getContext('2d'),cs=getComputedStyle(cv),[off,or,ink]=['--d-off','--d-or','--d-sub'].map(k=>cs.getPropertyValue(k)),sq=!!dotLS().sq,N=HG.top.length,k=f?Math.min(N,Math.floor((1-(f.end-Date.now())/(f.m*6e4))*N)):N;
  const put=(L,c,z)=>{g.fillStyle=c;g.beginPath();L.forEach(([x,y])=>{const X=(x+.5)*q,Y=(y+.5)*q,r=z*q;if(sq)g.rect(X-r,Y-r,r*2,r*2);else{g.moveTo(X+r,Y);g.arc(X,Y,r,0,7)}});g.fill()};
  g.clearRect(0,0,cv.width,cv.height);put([...HG.top.slice(0,k),...HG.low.slice(k)],off,.2);put(HG.glass,ink,.36);put([...HG.top.slice(k),...HG.low.slice(0,k)],or,.42);
  if(f&&k<N){const pile=Math.min(HG_H-1,...HG.low.slice(0,k).filter(c=>c[0]===9).map(c=>c[1])),t=calmMotion()?0:Math.floor(performance.now()/90),L=[];for(let y=13;y<pile;y++)if((y-t%3+3)%3!==1)L.push([9,y]);put(L,or,.34);WS.ht=setTimeout(hgDraw,calmMotion()?1000:90)}
}
const hgFlip=()=>{if(WS.hg&&!calmMotion())WS.hg.animate([{rotate:'-180deg'},{rotate:'0deg'}],{duration:700,easing:'cubic-bezier(.3,1.3,.5,1)'})};
/* 시계: 누른 만큼(분) 집중 시간을 잼 */
const wsDots=t=>h('span',{class:'wsn'},dotNum(t)),p2s=n=>String(n).padStart(2,'0');
function wsClock(){
  const w=WS.g.clock;if(w.hidden||!w.clientWidth&&WS.face)return;const f=WS.focus,left=f&&Math.max(0,Math.ceil((f.end-Date.now())/1000)),t=new Date(),face=f?`${p2s(left/60|0)}:${p2s(left%60)}`:`${p2s(t.getHours())}:${p2s(t.getMinutes())}`,key=face+(f?'f'+f.n:'');
  if(WS.face===key)return;WS.face=key;const sub=f?`집중하는 중 · ${Math.max(0,f.n).toLocaleString()}자`:t.toLocaleDateString('ko-KR',{month:'long',day:'numeric',weekday:'long'});
  if(WS.mode===!!f){w.firstChild.replaceWith(wsDots(face));w.children[1].textContent=sub;if(!WS.ht||!f)hgDraw();return}
  WS.mode=!!f;const go=m=>{WS.focus=m?{end:Date.now()+m*6e4,m,n:0}:null;WS.face='';wsClock();if(m)hgFlip()};
  WS.hg=h('canvas',{width:HG_W*9,height:HG_H*9,'aria-hidden':'true'});
  w.replaceChildren(wsDots(face),h('small',{},sub),h('button',{class:'wshg',type:'button',disabled:!!f,'aria-label':f?'모래시계':'모래시계 뒤집기 · 25분 집중하기','data-tip':f?null:'뒤집으면 25분을 재요',onclick:()=>go(25)},WS.hg),h('div',{class:'wrtabs in',role:'group','aria-label':'집중 시간'},...(f?[dotBtn('x','집중 그만하기',()=>go(0),{class:'wrflat'})]:[15,25,50].map(m=>wrBtn(dotNum(m),()=>go(m),{class:'wrflat','aria-label':`${m}분 집중하기`,'data-tip':`${m}분 집중하기`})))));
  hgDraw();
}
function wsTick(){
  const f=WS.focus;if(f&&Date.now()>=f.end){WS.focus=null;WS.face='';toast(`${f.m}분이 지났어요 · 그동안 ${Math.max(0,f.n).toLocaleString()}자를 썼어요`)}
  if(UI.mode!=='write')return;wsClock();const s=new Date().getSeconds();if(s%5===0){wsSpeed();wsDue()}if(s===0)wsWeek();
}
function wsWeek(){      // 최근 7일: 가장 많이 쓴 날이 점 열 줄
  const w=WS.g.week;if(w.hidden||!Repo.feedback)return;const L=wlDays(7),top=Math.max(1,...L.map(x=>x.n));
  w.replaceChildren(h('div',{class:'wsbars'},...L.map((x,i)=>{const k=x.n?Math.max(1,Math.round(x.n/top*10)):0,e=h('span',{class:i===6?'on':'','data-tip':`${x.t.getMonth()+1}월 ${x.t.getDate()}일`,'data-td':`${x.n.toLocaleString()}자`});
    e.innerHTML=dotSvg(3,10,(_,y)=>y>=10-k)+dotSvg(3,10,(_,y)=>y<10-k);e.append(h('small',{},'일월화수목금토'[x.t.getDay()]));return e})),h('small',{},`7일 동안 ${L.reduce((a,x)=>a+x.n,0).toLocaleString()}자`));
}
const wsType=d=>{if(!WS)return;if(WS.focus)WS.focus.n+=d;if(d&&Math.abs(d)<=20)WS.typed.push([Date.now(),d]);wsGoal(d)};
/* 하루 목표를 채우는 순간 알림. 하루에 한 번 (지웠다 다시 써도 되풀이하지 않고, 목표를 올려 다시 채우면 또) */
function wsGoal(d){
  const g=dayGoal(),was=WS.day,key=fbDay()+':'+g;WS.day+=d;if(!g||was>=g||WS.day<g||dotLS().cheer==='off'||dotLS().met===key)return;
  dotSet({met:key});toast(`오늘 목표 ${g.toLocaleString()}자를 채웠어요!`);
  const b=document.querySelector('.dmb,.wrface');if(b&&!calmMotion())b.animate([{scale:1},{scale:1.08},{scale:.98},{scale:1}],{duration:700,easing:'ease-out'});
}
