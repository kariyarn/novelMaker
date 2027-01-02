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
const WG=[['clock','시계 · 집중','시계와 집중 시간',0],['note','화 메모','화 메모',0],['week','7일 기록','이번 주 기록',1],['speed','속도','쓰는 속도',1],['due','마감','마감까지 남은 시간',1],
  ['cat','고양이','고양이',0,1],['sheet','원고지','오늘 채운 원고지',1,1],['dice','될까?','될까? 주사위',1,1],['gone','오래 못 본 인물','오래 못 본 인물',0,1]];      // [이름, 설정에 쓰는 말, 읽어 주는 말, 처음 자리 (0 왼쪽 · 1 오른쪽), 처음에는 꺼 둠 (writeToys.js)]
const wgOn=k=>{const v=dotLS()[k];return WG.find(x=>x[0]===k)[4]?v==='on':v!=='off'};
const wgSp=k=>dotSpOn()&&dotLS().spv==='mid'&&(dotLS().spg||'sheet')===k;      // 아이패드의 나눈 키보드 · 가운데에: 오른쪽 키보드 위에 놓을 위젯 하나 (처음은 원고지)
const WG_MID=612;      // 가운데 글 자리의 반 + 여백
let WS=null;      // {g: {이름: 위젯}, day: 오늘 쓴 글자, focus: 집중 시간, typed: 방금 친 것 [때, 글자 수]}
function wsSide(v){      // 다시 그려도 같은 위젯을 옮겨 붙임 (집중 시간 · 쓰던 메모가 끊기지 않게)
  if(!WS){
    WS={g:Object.fromEntries(WG.map(([k,,say])=>{const w=h('aside',{class:'wgbox up','aria-label':say});wsDrag(w,k);return [k,w]})),focus:null,typed:[],born:Date.now()};
    addEventListener('resize',()=>{wsPlace();WS.face='';wsClock();hgDraw()});setInterval(wsTick,1000);
  }
  const at=document.activeElement,memo=WS.g.note.contains(at);WG.forEach(([k])=>{v.append(WS.g[k]);WS.g[k].hidden=!wgOn(k)&&!wgSp(k);WS.g[k].classList.toggle('sp',wgSp(k))});if(memo)at.focus();
  WS.day=Repo.feedback?wlDays(1)[0].n:0;WS.face='';wsClock();wsWeek();wsNote();wsSpeed();wsDue();wsToys();requestAnimationFrame(()=>{wsPlace();hgDraw()});
}
/* 자리: 가로는 화면 가운데에서, 세로는 위에서 떨어진 거리로 기억. 가운데 글 자리로는 못 들어가고, 같은 쪽끼리 겹치면 아래로 밀림 */
function wsPlace(){
  const at=dotLS().wpos||{},side=[[],[]];WG.forEach(([k,,,r])=>{const w=WS.g[k],W=w.offsetWidth;if(w.classList.contains('sp')){w.style.left=w.style.top='';return}if(!W)return;
    const p=at[k]||[(r?1:-1)*(innerWidth/4+314)-W/2,88],R=p[0]+W/2>0,x=innerWidth/2+p[0];side[+R].push({w,y:p[1],H:w.offsetHeight});
    w.style.left=Math.round(R?Math.min(innerWidth-W-8,Math.max(innerWidth/2+WG_MID,x)):Math.max(8,Math.min(innerWidth/2-WG_MID-W,x)))+'px'});
  side.forEach(L=>{L.sort((a,b)=>a.y-b.y);let y=8;L.forEach(o=>{o.y=Math.max(y,o.y);y=o.y+o.H+16});y=innerHeight-8;[...L].reverse().forEach(o=>{o.y=Math.min(o.y,y-o.H);y=o.y-16});L.forEach(o=>o.w.style.top=Math.round(Math.max(8,o.y))+'px')});
  return side.every(L=>L.reduce((a,o)=>a+o.H+16,0)<=innerHeight);      // 모두 들어갔는지
}
/* 딱 맞추기: 다른 위젯의 줄 · 반대쪽과 대칭인 자리 · 글판의 위아래에 먼저 붙고, 가까운 게 없으면 24px 모눈에. Option(Alt)을 누르고 끌면 자유롭게 */
const WG_G=24;
function wsSnap(w,k,x,y,box){
  const W=w.offsetWidth,H=w.offsetHeight,mid=innerWidth/2,R=x+W/2>mid,cx=mid+(R?1:-1)*(innerWidth/4+314)-W/2,same=box.filter(b=>b.left+W/2>mid===R),board=document.querySelector('.wrv :is(.wrpaper,.wrside,.wrpad,.up:not(.wgbox))'),B=board&&board.getBoundingClientRect();
  const near=(v,L)=>L.filter(c=>Math.abs(c[0]-v)<=10).sort((a,b)=>Math.abs(a[0]-v)-Math.abs(b[0]-v))[0],all=[...box,...(B?[B]:[])];
  const X=near(x,[...same.map(b=>[b.left,b.left]),...box.filter(b=>!same.includes(b)).map(b=>[innerWidth-b.right,innerWidth-b.right]),[cx,null]]);
  const Y=near(y,[...all.flatMap(b=>[[b.top,b.top],[b.bottom-H,b.bottom]]),...same.flatMap(b=>[[b.bottom+16,null],[b.top-16-H,null]])]);
  const lo=R?mid+WG_MID:0,g=WS.grid;g.style.left=lo+'px';g.style.width=mid-WG_MID+'px';g.style.backgroundPosition=`${cx-lo-WG_G/2}px ${88-WG_G/2}px`;
  const [v,z]=g.children;v.hidden=!X||X[1]===null;z.hidden=!Y||Y[1]===null;if(X)v.style.left=X[0]-lo+'px';if(Y&&Y[1]!==null)z.style.top=Y[1]+'px';
  return [X?X[0]:cx+Math.round((x-cx)/WG_G)*WG_G,Y?Y[0]:88+Math.round((y-88)/WG_G)*WG_G];
}
function wsDrag(w,k){      // 5px 넘게 움직여야 끌기: 단추 위에서 시작해도 되고, 그냥 누르면 단추
  const sp=()=>document.documentElement.classList.contains('dotspm');w.addEventListener('mousedown',e=>{if(sp()&&!e.target.closest('textarea,input'))e.preventDefault()});      // 눌러도 커서는 글에 그대로
  w.addEventListener('pointerdown',e=>{
    if(sp()||e.button||e.target.closest('textarea,input'))return;const r=w.getBoundingClientRect(),x0=e.clientX,y0=e.clientY,was=dotLS().wpos;let on=false,fit=true,box=[];
    const rel=(x,y)=>[Math.round(x-innerWidth/2),Math.round(y)],put=(x,y)=>{dotSet({wpos:{...dotLS().wpos,[k]:rel(x,y)}});fit=wsPlace()};
    const start=()=>{      // 나머지는 지금 자리에 그대로 둠 (하나를 빼도 딸려 올라오지 않게)
      const all={...was};WG.forEach(([n])=>{const b=WS.g[n].getBoundingClientRect();if(!b.width)return;all[n]=rel(b.left,b.top);if(n!==k)box.push(b)});dotSet({wpos:all});
      w.setPointerCapture(e.pointerId);w.classList.add('drag');if(dotLS().snap!=='off'){WS.grid=h('div',{class:'wsgrid','aria-hidden':'true'},h('i'),h('b'));w.parentNode.append(WS.grid)}};
    const move=e=>{if(!on){if(Math.hypot(e.clientX-x0,e.clientY-y0)<5)return;on=true;start()}
      const x=r.left+e.clientX-x0,y=r.top+e.clientY-y0,free=!WS.grid||e.altKey;if(WS.grid)WS.grid.hidden=free;put(...(free?[x,y]:wsSnap(w,k,x,y,box)))};
    const end=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',end);removeEventListener('pointercancel',end);if(!on)return;
      if(WS.grid){WS.grid.remove();WS.grid=null}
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
/* 마감: 작품마다 하나, 이 기기에만. 요일을 고르면(몇 개든) 매주 그 요일마다 같은 시각이 마감 */
const wsDays=id=>{const o=(dotLS().dueWk||{})[id],v=(dotLS().due||{})[id];return Array.isArray(o)?o:o&&v?[new Date(v).getDay()]:[]};      // true: 하루만 되풀이하던 때의 값
const wsAt=(v,k)=>{const t=new Date(v),x=new Date();x.setDate(x.getDate()+k);x.setHours(t.getHours(),t.getMinutes(),0,0);return x};      // 오늘부터 k일째의 마감 시각
const wsIso=t=>`${t.getFullYear()}-${p2s(t.getMonth()+1)}-${p2s(t.getDate())}T${p2s(t.getHours())}:${p2s(t.getMinutes())}`;
const wsNext=(v,D)=>[0,1,2,3,4,5,6,7].map(k=>wsAt(v,k)).find(x=>D.includes(x.getDay())&&x>Date.now());
function wsDueDay(n){      // 요일 하나 켜고 끄기. 모두 끄면 다가오던 마감 하나만 남음
  const id=LIB&&LIB.current||'-',L=wsDays(id),v=(dotLS().due||{})[id]||wsIso(wsAt(new Date().setHours(18,0),0)),D=L.includes(n)?L.filter(x=>x!==n):[...L,n];
  dotSet({due:{...dotLS().due,[id]:D.length?v:wsIso(wsNext(v,L))},dueWk:{...dotLS().dueWk,[id]:D}});wsDue();wsPlace();
}
function wsDue(){
  const w=WS.g.due,id=LIB&&LIB.current||'-',v=(dotLS().due||{})[id]||'',D=wsDays(id),n=D.length,t=!v?null:n?wsNext(v,D):new Date(v);
  const m=t?Math.ceil((t-Date.now())/6e4):0,d=m/1440|0,H=(m/60|0)%24;
  if(!w.firstChild){const i=h('input',{'aria-label':'마감 날짜와 시각',onclick:()=>{try{i.showPicker()}catch(_){}},onchange:()=>{const k=LIB&&LIB.current||'-',o=(dotLS().due||{})[k]||'';dotSet({due:{...dotLS().due,[k]:i.type==='time'&&i.value?o.slice(0,11)+i.value:i.type==='time'?o:i.value}});wsDue();wsPlace()}});
    w.append(h('span'),h('small'),h('label',{class:'wsdue in'},dotIcon(null,'flag'),h('span'),i),h('div',{class:'wsdays',role:'group','aria-label':'매주 마감하는 요일'},...[1,2,3,4,5,6,0].map(k=>h('button',{type:'button','data-d':k,'aria-label':`매주 ${'일월화수목금토'[k]}요일`,onclick:()=>wsDueDay(k)},'일월화수목금토'[k]))),h('small'))}
  const [face,say,set,days,week]=w.children,i=set.lastChild;face.replaceWith(wsDots(!t?'--:--':m<=0?'00:00':d?d:`${p2s(H)}:${p2s(m%60)}`));
  say.textContent=!t?'마감까지 남은 시간':m<=0?'마감이 지났어요':`${d?`${d}일 ${H}시간`:H?`${H}시간 ${m%60}분`:`${m}분`} 남았어요`;
  i.type=n?'time':'datetime-local';i.setAttribute('aria-label',n?'마감 시각':'마감 날짜와 시각');if(i!==document.activeElement||!v)i.value=n?v.slice(11,16):v;
  set.children[1].textContent=!t?'마감 정하기':n?`${n===7?'매일':n===1?`매주 ${'일월화수목금토'[D[0]]}요일`:`주 ${n}회`} ${v.slice(11,16)}`:`${t.getMonth()+1}월 ${t.getDate()}일 ${p2s(t.getHours())}:${p2s(t.getMinutes())}`;
  const now=new Date(),mon=(now.getDay()+6)%7,left=n?[0,1,2,3,4,5,6].filter(k=>k>=mon).map(k=>wsAt(v,k-mon)).filter(x=>D.includes(x.getDay())&&x>now).length:0;
  for(const b of days.children){const k=+b.dataset.d;b.setAttribute('aria-pressed',String(D.includes(k)));b.toggleAttribute('data-next',!!n&&t.getDay()===k)}
  week.hidden=n<2;week.textContent=left?`이번 주 마감 ${n}번 중 ${left}번 남음`:'이번 주 마감은 끝났어요';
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
  if(UI.mode!=='write')return;wsClock();wsCat();const s=new Date().getSeconds();if(s%5===0){wsSpeed();wsDue()}if(s===0)wsWeek();
}
function wsWeek(){      // 최근 7일: 가장 많이 쓴 날이 점 열 줄
  const w=WS.g.week;if(w.hidden||!Repo.feedback)return;const L=wlDays(7),top=Math.max(1,...L.map(x=>x.n));
  w.replaceChildren(h('div',{class:'wsbars'},...L.map((x,i)=>{const k=x.n?Math.max(1,Math.round(x.n/top*10)):0,e=h('span',{class:i===6?'on':'','data-tip':`${x.t.getMonth()+1}월 ${x.t.getDate()}일`,'data-td':`${x.n.toLocaleString()}자`});
    e.innerHTML=dotSvg(3,10,(_,y)=>y>=10-k)+dotSvg(3,10,(_,y)=>y<10-k);e.append(h('small',{},'일월화수목금토'[x.t.getDay()]));return e})),h('small',{},`7일 동안 ${L.reduce((a,x)=>a+x.n,0).toLocaleString()}자`));
}
const wsType=d=>{if(!WS)return;if(WS.focus)WS.focus.n+=d;if(d&&Math.abs(d)<=20)WS.typed.push([Date.now(),d]);wsGoal(d)};
/* 하루 목표를 채우는 순간 알림. 하루에 한 번 (지웠다 다시 써도 되풀이하지 않고, 목표를 올려 다시 채우면 또) */
function wsGoal(d){
  const g=dayGoal(),was=WS.day,key=fbDay()+':'+g;WS.day+=d;wsSheet();if(!g||was>=g||WS.day<g||dotLS().cheer==='off'||dotLS().met===key)return;
  dotSet({met:key});toast(`오늘 목표 ${g.toLocaleString()}자를 채웠어요!`);
  const b=document.querySelector('.dmb,.wrface');if(b&&!calmMotion())b.animate([{scale:1},{scale:1.08},{scale:.98},{scale:1}],{duration:700,easing:'ease-out'});
}
