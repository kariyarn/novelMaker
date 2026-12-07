/* ============ 집중 모드의 '보기': 포스트잇 · 빗줄기 · 소용돌이 · 윤슬 · 증발 ============
   글은 늘 집중 모드의 편집창(.zta)에 그대로 쓰이고 저장돼요 (구분선 · 이어 쓰기도 같음). 여기서는 보여 주는 모양만 바꿔요.
   - 빗줄기: 세로쓰기. 타자기처럼 쓰는 줄은 화면 가운데에 머물고, 다 쓴 줄은 오른쪽으로 밀려남. 바탕은 줄 · 원고지
   - 소용돌이: 쓰는 자리는 위쪽 바깥에 머물고, 쓴 글은 나선을 따라 가운데로 빨려 들어가며 작아짐. Enter 는 잠깐 비우기
   - 윤슬: 문단마다 화면 어딘가에 새 소용돌이(크기는 저마다 조금씩 다름). 지난 문단은 옅어짐
   - 증발: 포스트잇 자리 그대로, 종이 없이. 쓴 글자는 잠시 뒤 제자리에서 말라 사라짐 (⌥ 누르고 있으면 다시 보임) */
const ZVIEWS=[['note','포스트잇'],['rain','빗줄기'],['spiral','소용돌이'],['ripple','윤슬'],['evap','증발']];
const ZLIFE=[[4,'빨리'],[9,'보통'],[18,'천천히']];
const ZGRID=[['line','줄'],['grid','원고지']];
let ZV=null;
const zvView=()=>ZVIEWS.some(v=>v[0]===UIP.zenView)?UIP.zenView:'note';
const zvName=v=>(ZVIEWS.find(x=>x[0]===v)||ZVIEWS[0])[1];
const zvLife=()=>ZLIFE.some(x=>x[0]===UIP.zenLife)?UIP.zenLife:9;
const zvGrid=()=>UIP.zenGrid==='grid'?'grid':'line';

function zvSet(v){UIP.zenView=v;saveUIP();if(ZEN){zenDraw();toast(`보기: ${zvName(v)}`)}}
function zvCycle(){const i=ZVIEWS.findIndex(x=>x[0]===zvView());zvSet(ZVIEWS[(i+1)%ZVIEWS.length][0])}
function zvMenu(btn){
  const cur=zvView(),sub=[];
  if(cur==='evap')sub.push('sep',{title:'마르는 속도'},...ZLIFE.map(([s,n])=>({label:n,on:s===zvLife(),fn:()=>{UIP.zenLife=s;saveUIP();if(ZV)ZV.spans.forEach(x=>{x._p=-1});zvFocus()}})));
  if(cur==='rain')sub.push('sep',{title:'바탕'},...ZGRID.map(([g,n])=>({label:n,on:g===zvGrid(),fn:()=>{UIP.zenGrid=g;saveUIP();if(ZEN)zenDraw()}})));
  popMenu(btn,[{title:'보기'},...ZVIEWS.map(([v,n])=>({label:n,on:v===cur,fn:()=>zvSet(v)})),...sub]);
}
const zvBtn=()=>{const b=h('button',{class:'zvb','data-pop':'1',title:'보기 바꾸기 (⌥V)',onclick:()=>zvMenu(b)},'보기 · ',h('b',{},zvName(zvView())));return b};
function zvFocus(){if(!ZV)return;const t=ZV.ta,n=t.value.length;t.focus();t.setSelectionRange(n,n)}

/* zenDraw 가 끝날 때마다 부름: 지금 보기에 맞는 화면을 붙임 */
function zvMount(ta,rid){
  const el=ZEN.el,v=ZEN.phone?'note':zvView(),grid=v==='rain'&&zvGrid()==='grid';el.dataset.zv=v;
  const prev=ZV&&ZV.rid===rid&&ZV.v===v&&ZV.text===ta.value?ZV:null;      // 같은 카드 · 같은 보기로 다시 그릴 때(분류 바꾸기 등)는 글자 시간을 이어 감
  if(ZV&&ZV.raf)cancelAnimationFrame(ZV.raf);ZV=null;
  if(v==='note')return;
  const now=performance.now();
  ZV={v,ta,rid,grid,text:ta.value,times:prev?prev.times:Array(ta.value.length).fill(v==='evap'?now:-1e6),centers:prev?prev.centers:[],last:0,peek:false,spans:[],
    shift:0,total:null,col:prev?prev.col:null,seed:prev?prev.seed:Math.floor(Math.random()*2147483646)+1};
  ta.addEventListener('input',zvInput);
  ta.addEventListener('keydown',e=>{if(!e.altKey&&!e.metaKey&&!e.ctrlKey&&/^(Arrow|Home|End|Page)/.test(e.key))e.preventDefault()});      // 흐르듯 쓰기: 커서는 늘 글 끝
  ta.addEventListener('select',()=>{if(ta.selectionStart===ta.selectionEnd)zvFocus()});
  const grab=e=>{if(e.button===0){e.preventDefault();zvFocus()}};
  if(v==='evap'){
    const box=h('div',{class:'zevap',onmousedown:grab},h('div',{class:'zevt'}));ta.parentNode.append(box);ZV.box=box.firstChild;
    const pk=h('button',{class:'zpeek',title:'누르고 있는 동안 사라진 글이 다시 보여요 (⌥ 를 누르고 있어도 돼요)'},'꾹 눌러 다시 보기');
    pk.addEventListener('pointerdown',e=>{e.preventDefault();zvPeek(true)});
    ['pointerup','pointerleave','pointercancel'].forEach(t=>pk.addEventListener(t,()=>{zvPeek(false);zvFocus()}));
    const foot=el.querySelector('.zfoot');if(foot)foot.insertBefore(pk,foot.querySelector('.zhint'));
  }else{
    const lay=h('div',{class:'zviz',onmousedown:grab},h('div',{class:'zvhint'},'Esc 닫기 · ⌥V 보기 바꾸기 · ⌥←→ 카드 넘기기 · ⌘N 새 카드'));
    if(v==='rain'&&!grid){ZV.vt=h('span',{});ZV.vc=h('span',{class:'zvc'});lay.prepend(h('div',{class:'zvert'},h('div',{class:'zvin'},ZV.vt,ZV.vc)))}
    else{ZV.cv=h('canvas',{});ZV.ctx=ZV.cv.getContext('2d');ZV.mw=new Map();lay.prepend(ZV.cv)}
    el.querySelector('.zrow').after(lay);ZV.lay=lay;
  }
  zvColors();zvRender();
  if(ZV.cv||v==='evap')ZV.raf=requestAnimationFrame(zvLoop);
  setTimeout(zvFocus,30);
}
function zvColors(){
  if(!ZV)return;const cs=getComputedStyle(ZEN.el),c=document.createElement('canvas').getContext('2d');
  ZV.ink=cs.getPropertyValue('--ink').trim()||'#1d1d1f';ZV.acc=cs.getPropertyValue('--acc').trim()||'#2f5b86';
  c.fillStyle=ZV.ink;const f=c.fillStyle;      // #rrggbb 또는 rgba(…) 로 바뀜
  ZV.rgb=f[0]==='#'?[1,3,5].map(i=>parseInt(f.slice(i,i+2),16)).join(','):(f.match(/[\d.]+/g)||[0,0,0]).slice(0,3).join(',');
  ZV.font=getComputedStyle(ZV.lay||ZV.box||ZEN.el).fontFamily;
}
function zvInput(){
  if(!ZV)return;const nv=ZV.ta.value,ov=ZV.text,now=performance.now();
  let p=0;while(p<ov.length&&p<nv.length&&ov[p]===nv[p])p++;
  let s=0;while(s<ov.length-p&&s<nv.length-p&&ov[ov.length-1-s]===nv[nv.length-1-s])s++;
  ZV.times=ZV.times.slice(0,p).concat(Array(nv.length-p-s).fill(now),ZV.times.slice(ov.length-s));
  ZV.text=nv;ZV.last=now;ZEN.el.classList.add('zvtyping');zvRender();
}
document.addEventListener('mousemove',()=>{if(ZEN&&ZEN.el.classList.contains('zvtyping'))ZEN.el.classList.remove('zvtyping')});
function zvRender(){
  if(!ZV)return;
  if(ZV.v==='rain'&&!ZV.grid){      // 줄 바탕: 쓰는 줄(맨 왼쪽 줄)이 늘 화면 가운데 — 상자 왼쪽 끝을 가운데에 고정하면 다 쓴 줄은 오른쪽으로 밀려남
    const fs=Math.round((UIP.zenFs||26)*.92),lh=Math.round(fs*1.95),vin=ZV.vt.parentNode,t=ZV.text;
    vin.style.fontSize=fs+'px';vin.style.lineHeight=lh+'px';vin.style.setProperty('--zlh',lh+'px');
    let st=Math.max(0,t.length-4000);if(st>0){const nl=t.indexOf('\n',st);st=nl<0?st:nl+1}
    ZV.vt.textContent=t.slice(st);
  }
  if(ZV.v==='spiral'&&ZV.mw){      // 새로 쓴 만큼 나선을 따라 밀어 넣는 움직임 (한 번에 휙 넘어가지 않게)
    const tot=zvVortexLen(ZV.text);if(ZV.total!==null)ZV.shift=Math.max(-6,Math.min(6,ZV.shift+tot-ZV.total));ZV.total=tot;
  }
  if(ZV.v==='evap')zvBuildEvap();
}

/* --- 증발 --- */
function zvBuildEvap(){
  const t=ZV.text;let start=Math.max(0,t.length-1600);
  if(start>0){const nl=t.indexOf('\n',start);start=nl<0?start:nl+1}
  const f=document.createDocumentFragment();ZV.spans=[];
  for(let i=start;i<t.length;i++){
    if(t[i]==='\n'){f.append('\n');continue}
    const s=document.createElement('span');s.textContent=t[i];s._i=i;s._p=-1;ZV.spans.push(s);f.append(s);
  }
  f.append(h('span',{class:'zvc'}));ZV.box.replaceChildren(f);
}
function zvEvapStep(now){
  const L=zvLife()*1000,hold=L*.35;
  for(const s of ZV.spans){
    let p=ZV.peek?0:Math.min(1,Math.max(0,(now-ZV.times[s._i]-hold)/(L-hold)));
    p=Math.round(p*48)/48;if(p===s._p)continue;s._p=p;
    if(p===0){s.style.color=ZV.peek?`rgba(${ZV.rgb},.55)`:'';s.style.textShadow='';continue}
    const e=p*p*(3-2*p);
    s.style.color='transparent';s.style.textShadow=p>=1?'none':`0 0 ${(e*2.2).toFixed(1)}px rgba(${ZV.rgb},${(1-e).toFixed(3)})`;
  }
}
function zvPeek(v){if(!ZV||ZV.peek===v)return;ZV.peek=v;ZV.spans.forEach(s=>{s._p=-1})}
document.addEventListener('keydown',e=>{if(e.key==='Alt'&&ZV&&ZV.v==='evap')zvPeek(true)});
document.addEventListener('keyup',e=>{if(e.key==='Alt')zvPeek(false)});
addEventListener('blur',()=>zvPeek(false));

/* --- 캔버스 공통 --- */
function zvMeasure(ch,fs){const k=fs+ch;let w=ZV.mw.get(k);if(w===undefined){ZV.ctx.font=`${fs}px ${ZV.font}`;w=ZV.ctx.measureText(ch).width||fs*.5;ZV.mw.set(k,w)}return w}
const zvFade=(i,now)=>Math.min(1,(now-ZV.times[i])/160);
function zvPut(ch,x,y,a,sc,alpha){      // (x,y) 에 a 만큼 돌려 sc 배 크기로 한 글자
  const D=ZV.dpr,c=Math.cos(a)*sc*D,s=Math.sin(a)*sc*D;ZV.ctx.globalAlpha=alpha;ZV.ctx.setTransform(c,s,-s,c,D*x,D*y);ZV.ctx.fillText(ch,0,0);
}
function zvBlinkOff(now){return now-ZV.last>600&&now%1060>530}

/* --- 빗줄기 · 원고지: 한 칸에 한 글자. 문단 첫 칸은 비움. 쓰는 줄은 화면 가운데, 다 쓴 줄은 오른쪽으로 --- */
function zvManuscript(now,W,H){
  const c2=ZV.ctx,D=ZV.dpr,fs=Math.round((UIP.zenFs||26)*.9),C=Math.round(fs*1.32),G=Math.round(C*.3),P=C+G;
  const rows=Math.max(6,Math.floor(Math.min(H-150,C*20)/C)),top=Math.round((H-rows*C)/2),t=ZV.text;
  const cells=[];let col=0,row=1;
  for(let i=0;i<t.length;i++){
    const ch=t[i];if(ch==='\n'){col++;row=1;continue}
    if(row>=rows){col++;row=0}
    cells.push([col,row,ch,i]);row++;
  }
  if(row>=rows){col++;row=0}
  if(ZV.col===null)ZV.col=col;ZV.col+=(col-ZV.col)*.2;if(Math.abs(col-ZV.col)<.002)ZV.col=col;
  const X=c=>W/2+(ZV.col-c)*P,fadeR=x=>x<=W/2?1:Math.max(0,1-(x-W/2)/(W/2)*.92);      // 오른쪽(다 쓴 줄)으로 갈수록 옅게
  c2.setTransform(D,0,0,D,0,0);c2.lineWidth=1;c2.strokeStyle='rgb(206,84,64)';
  const c0=Math.floor(ZV.col-(W/2)/P)-1,c1=Math.ceil(ZV.col+(W/2)/P)+1;
  for(let c=c0;c<=c1;c++){
    const x=Math.round(X(c)-C/2)+.5,a=fadeR(X(c))*(c>col?.35:.5);if(a<=.02)continue;
    c2.globalAlpha=a;c2.strokeRect(x,top+.5,C,rows*C);c2.beginPath();
    for(let r=1;r<rows;r++){c2.moveTo(x,top+r*C+.5);c2.lineTo(x+C,top+r*C+.5)}
    c2.stroke();
  }
  c2.font=`${fs}px ${ZV.font}`;c2.textAlign='center';c2.textBaseline='middle';c2.fillStyle=ZV.ink;
  for(const [c,r,ch,i] of cells){
    const x=X(c);if(x<-C||x>W+C)continue;const a=fadeR(x)*zvFade(i,now);if(a<=.01)continue;
    const pu='.,·。、!?'.includes(ch),y=top+r*C+C/2;      // 마침표 · 쉼표는 칸의 오른쪽 위
    zvPut(ch,pu?x+C*.26:x,pu?y-C*.26:y,0,1,a);
  }
  c2.globalAlpha=1;
  if(!zvBlinkOff(now)){c2.setTransform(D,0,0,D,0,0);c2.fillStyle=ZV.acc;c2.fillRect(X(col)-C*.38,top+row*C+2,C*.76,2)}
}

/* --- 소용돌이: 로그 나선. 쓰는 자리(위쪽 바깥)는 그대로, 쓴 글은 안쪽으로 빨려 들며 작아짐 --- */
const zvVortexFs=()=>Math.round((UIP.zenFs||26)*.95);
function zvVortexR(){const cv=ZV.cv;return Math.min(cv.clientWidth,cv.clientHeight)*.39}
function zvVortexLen(t){const fs=zvVortexFs(),R=zvVortexR()||300;let s=0;for(const ch of t)s+=ch==='\n'?fs*1.8/R:zvMeasure(ch,fs)*1.05/R;return s}
function zvVortex(now,W,H){
  const c2=ZV.ctx,D=ZV.dpr,fs=zvVortexFs(),R=zvVortexR(),q=Math.max(.55,1-1.75*fs/R),k=-Math.log(q)/(2*Math.PI),cx=W/2,cy=H/2+12,top=-Math.PI/2,min=.07;
  ZV.shift*=.84;if(Math.abs(ZV.shift)<1e-4)ZV.shift=0;
  const at=p=>{const r=R*Math.exp(-k*p),th=top-p;return{x:cx+r*Math.cos(th),y:cy+r*Math.sin(th),s:r/R,a:Math.atan2(k*Math.sin(th)+Math.cos(th),k*Math.cos(th)-Math.sin(th))}};
  c2.setTransform(D,0,0,D,0,0);c2.strokeStyle=ZV.ink;c2.lineWidth=1;c2.globalAlpha=.07;c2.beginPath();      // 물길: 글이 아직 짧아도 소용돌이 모양이 보이게
  for(let p=0;;p+=.05){const P=at(p);if(P.s<min)break;const o=fs*.62*P.s,x=P.x-Math.cos(top-p)*o,y=P.y-Math.sin(top-p)*o;if(p)c2.lineTo(x,y);else c2.moveTo(x,y)}      // 글자 밑을 따라감
  c2.stroke();
  c2.font=`${fs}px ${ZV.font}`;c2.textAlign='center';c2.textBaseline='middle';c2.fillStyle=ZV.ink;
  const t=ZV.text;let p=fs*.35/R-ZV.shift;
  for(let i=t.length-1;i>=0;i--){
    const ch=t[i];if(ch==='\n'){p+=fs*1.8/R;continue}      // Enter: 물길에 잠깐 빈자리
    const w=zvMeasure(ch,fs)*1.05/R,P=at(p+w/2);p+=w;
    if(P.s>1.25)continue;if(P.s<min)break;
    const a=Math.min(1,(P.s-min)/.22)*Math.min(1,(1.25-P.s)/.2)*zvFade(i,now);if(a>.01)zvPut(ch,P.x,P.y,P.a,P.s,a);
  }
  c2.globalAlpha=1;
  if(!zvBlinkOff(now)){const P=at(0);const c=Math.cos(P.a)*D,s=Math.sin(P.a)*D;c2.setTransform(c,s,-s,c,D*P.x,D*P.y);c2.fillStyle=ZV.acc;c2.fillRect(-1,-fs*.55,2,fs*1.1)}
}

/* --- 윤슬: 문단마다 작은 나선 (아르키메데스 r = r0 + b(θ-θ0), 시계 방향, 글자 머리는 바깥쪽) --- */
function zvSpiral(str,base,fs,th0,ring){
  const b=ring/(2*Math.PI),r0=fs*1.15,R=t=>r0+b*(t-th0),out=[];
  const at=t=>{const r=R(t),c=Math.cos(t),s=Math.sin(t);return{x:r*c,y:r*s,a:Math.atan2(b*s+r*c,b*c-r*s)}};
  let t=th0;
  for(let i=0;i<str.length;i++){const d=zvMeasure(str[i],fs)*1.05/Math.hypot(R(t),b),p=at(t+d/2);p.ch=str[i];p.i=base+i;out.push(p);t+=d}
  return{g:out,caret:at(t+fs*.25/Math.hypot(R(t),b))};
}
function zvRand(){ZV.seed=(ZV.seed*16807)%2147483647;return ZV.seed/2147483647}
function zvRipple(now,W,H){
  const c2=ZV.ctx,D=ZV.dpr,paras=ZV.text.split('\n'),n=paras.length,base0=(UIP.zenFs||26)*.74,C=ZV.centers;
  while(C.length<n){      // 새 문단: 최근 소용돌이들에서 가장 먼 빈자리 · 글씨 크기는 저마다 조금씩 다르게
    let best=null,bs=-1;const recent=C.slice(-5);
    for(let k=0;k<28;k++){const c={x:.16+zvRand()*.68,y:.2+zvRand()*.62};const sc=recent.length?Math.min(...recent.map(o=>Math.hypot((o.x-c.x)*W,(o.y-c.y)*H))):1;if(sc>bs){bs=sc;best=c}}
    best.th=zvRand()*Math.PI*2;best.k=.62+zvRand()*.62;best.born=ZV.ready?now:-1e6;C.push(best);
  }
  C.length=n;ZV.ready=true;let base=0;
  paras.forEach((str,i)=>{
    const c=C[i],ox=c.x*W,oy=c.y*H,k=n-1-i,fs=Math.round(base0*c.k),L=zvSpiral(str,base,fs,c.th,fs*1.7),q=(now-c.born)/1800;
    if(q<1){c2.setTransform(D,0,0,D,0,0);c2.strokeStyle=ZV.acc;c2.lineWidth=1.2;
      for(const d of [0,.25]){const qq=q-d;if(qq<=0)continue;c2.globalAlpha=(1-qq)*.5;c2.beginPath();c2.arc(ox,oy,10+qq*110*c.k,0,Math.PI*2);c2.stroke()}}
    const ba=k===0?1:Math.max(.14,.66-(k-1)*.13);
    c2.font=`${fs}px ${ZV.font}`;c2.textAlign='center';c2.textBaseline='middle';c2.fillStyle=ZV.ink;
    for(const p of L.g){const a=ba*zvFade(p.i,now);if(a>.01)zvPut(p.ch,ox+p.x,oy+p.y,p.a,1,a)}
    c2.globalAlpha=1;
    if(k===0&&!zvBlinkOff(now)){const P=L.caret,cc=Math.cos(P.a)*D,s=Math.sin(P.a)*D;c2.setTransform(cc,s,-s,cc,D*(ox+P.x),D*(oy+P.y));c2.fillStyle=ZV.acc;c2.fillRect(-1,-fs*.55,2,fs*1.1)}
    base+=str.length+1;
  });
}

function zvLoop(now){
  if(!ZEN||!ZV||!ZV.ta.isConnected){if(ZV&&ZV.raf)cancelAnimationFrame(ZV.raf);ZV=null;return}
  ZV.raf=requestAnimationFrame(zvLoop);
  if(ZV.v==='evap')return zvEvapStep(now);
  const cv=ZV.cv,W=cv.clientWidth,H=cv.clientHeight,D=Math.min(2,devicePixelRatio||1);
  if(cv.width!==Math.round(W*D)||cv.height!==Math.round(H*D)){cv.width=Math.round(W*D);cv.height=Math.round(H*D)}
  ZV.dpr=D;ZV.ctx.setTransform(1,0,0,1,0,0);ZV.ctx.clearRect(0,0,cv.width,cv.height);
  if(ZV.v==='rain')zvManuscript(now,W,H);else if(ZV.v==='spiral')zvVortex(now,W,H);else zvRipple(now,W,H);
}
