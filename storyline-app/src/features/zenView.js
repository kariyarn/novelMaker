/* ============ 집중 모드의 '보기': 포스트잇 · 빗줄기 · 소용돌이 · 윤슬 · 증발 ============
   글은 늘 집중 모드의 편집창(.zta)에 그대로 쓰이고 저장돼요 (구분선 · 이어 쓰기도 같음). 여기서는 보여 주는 모양만 바꿔요.
   - 빗줄기: 오른쪽 위에서부터 세로쓰기, 줄은 왼쪽으로
   - 소용돌이: 가운데에서 시계 방향으로 감겨 나감. Enter 는 한 바퀴 바깥으로
   - 윤슬: 문단마다 화면 어딘가에 새 소용돌이. 지난 문단은 반짝이며 옅어짐
   - 증발: 포스트잇 자리 그대로, 종이 없이. 쓴 글자는 잠시 뒤 제자리에서 말라 사라짐 (⌥ 누르고 있으면 다시 보임) */
const ZVIEWS=[['note','포스트잇'],['rain','빗줄기'],['spiral','소용돌이'],['ripple','윤슬'],['evap','증발']];
const ZLIFE=[[4,'빨리'],[9,'보통'],[18,'천천히']];
let ZV=null;
const zvView=()=>ZVIEWS.some(v=>v[0]===UIP.zenView)?UIP.zenView:'note';
const zvName=v=>(ZVIEWS.find(x=>x[0]===v)||ZVIEWS[0])[1];
const zvLife=()=>ZLIFE.some(x=>x[0]===UIP.zenLife)?UIP.zenLife:9;

function zvSet(v){UIP.zenView=v;saveUIP();if(ZEN){zenDraw();toast(`보기: ${zvName(v)}`)}}
function zvCycle(){const i=ZVIEWS.findIndex(x=>x[0]===zvView());zvSet(ZVIEWS[(i+1)%ZVIEWS.length][0])}
function zvMenu(btn){
  const cur=zvView();
  popMenu(btn,[{title:'보기'},...ZVIEWS.map(([v,n])=>({label:n,on:v===cur,fn:()=>zvSet(v)})),
    cur==='evap'?'sep':null,cur==='evap'?{title:'마르는 속도'}:null,
    ...(cur==='evap'?ZLIFE.map(([s,n])=>({label:n,on:s===zvLife(),fn:()=>{UIP.zenLife=s;saveUIP();if(ZV)ZV.spans.forEach(x=>{x._p=-1});zvFocus()}})):[])]);
}
const zvBtn=()=>{const b=h('button',{class:'zvb','data-pop':'1',title:'보기 바꾸기 (⌥V)',onclick:()=>zvMenu(b)},'보기 · ',h('b',{},zvName(zvView())));return b};
function zvFocus(){if(!ZV)return;const t=ZV.ta,n=t.value.length;t.focus();t.setSelectionRange(n,n)}

/* zenDraw 가 끝날 때마다 부름: 지금 보기에 맞는 화면을 붙임 */
function zvMount(ta,rid){
  const el=ZEN.el,v=ZEN.phone?'note':zvView();el.dataset.zv=v;
  const prev=ZV&&ZV.rid===rid&&ZV.v===v&&ZV.text===ta.value?ZV:null;      // 같은 카드 · 같은 보기로 다시 그릴 때(분류 바꾸기 등)는 글자 시간을 이어 감
  if(ZV&&ZV.raf)cancelAnimationFrame(ZV.raf);ZV=null;
  if(v==='note')return;
  const now=performance.now();
  ZV={v,ta,rid,text:ta.value,times:prev?prev.times:Array(ta.value.length).fill(v==='evap'?now:-1e6),centers:prev?prev.centers:[],zoom:prev?prev.zoom:1,last:0,peek:false,spans:[],seed:prev?prev.seed:Math.floor(Math.random()*2147483646)+1};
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
    if(v==='rain'){ZV.vt=h('span',{});ZV.vc=h('span',{class:'zvc'});lay.prepend(h('div',{class:'zvert'},ZV.vt,ZV.vc))}
    else{ZV.cv=h('canvas',{});ZV.ctx=ZV.cv.getContext('2d');ZV.mw=new Map();lay.prepend(ZV.cv)}
    el.querySelector('.zrow').after(lay);ZV.lay=lay;
  }
  zvColors();zvRender();
  if(v!=='rain')ZV.raf=requestAnimationFrame(zvLoop);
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
  if(ZV.v==='rain'){
    const fs=Math.round((UIP.zenFs||26)*.92),lh=Math.round(fs*1.95),vert=ZV.vt.parentNode;
    vert.style.fontSize=fs+'px';vert.style.lineHeight=lh+'px';vert.style.setProperty('--zlh',lh+'px');
    ZV.vt.textContent=ZV.text;ZV.vc.scrollIntoView({block:'nearest',inline:'nearest'});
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

/* --- 소용돌이 · 윤슬 (캔버스) --- */
function zvMeasure(ch,fs){const k=fs+ch;let w=ZV.mw.get(k);if(w===undefined){ZV.ctx.font=`${fs}px ${ZV.font}`;w=ZV.ctx.measureText(ch).width||fs*.5;ZV.mw.set(k,w)}return w}
function zvSpiral(str,base,fs,th0,ring){      // 아르키메데스 나선 r = r0 + b(θ-θ0), 시계 방향, 글자 머리는 바깥쪽
  const b=ring/(2*Math.PI),r0=fs*1.15,R=t=>r0+b*(t-th0),out=[];
  const at=t=>{const r=R(t),c=Math.cos(t),s=Math.sin(t);return{x:r*c,y:r*s,r,a:Math.atan2(b*s+r*c,b*c-r*s)}};
  let t=th0,maxR=r0;
  for(let i=0;i<str.length;i++){
    const ch=str[i];if(ch==='\n'){t+=2*Math.PI;continue}
    const d=zvMeasure(ch,fs)*1.05/Math.hypot(R(t),b),p=at(t+d/2);p.ch=ch;p.i=base+i;out.push(p);t+=d;if(p.r>maxR)maxR=p.r;
  }
  const caret=at(t+fs*.25/Math.hypot(R(t),b));return{g:out,caret,maxR:Math.max(maxR,caret.r)};
}
function zvGlyphs(g,ox,oy,sc,fs,alpha,now){
  const c2=ZV.ctx,D=ZV.dpr;c2.font=`${fs}px ${ZV.font}`;c2.textAlign='center';c2.textBaseline='middle';c2.fillStyle=ZV.ink;
  for(const p of g){
    const a=alpha(p)*Math.min(1,(now-ZV.times[p.i])/160);if(a<=.01)continue;
    const c=Math.cos(p.a)*sc*D,s=Math.sin(p.a)*sc*D;c2.globalAlpha=a;c2.setTransform(c,s,-s,c,D*(ox+sc*p.x),D*(oy+sc*p.y));c2.fillText(p.ch,0,0);
  }
  c2.globalAlpha=1;
}
function zvCaret(p,ox,oy,sc,fs,now){
  if(now-ZV.last>600&&now%1060>530)return;
  const c=Math.cos(p.a)*sc*ZV.dpr,s=Math.sin(p.a)*sc*ZV.dpr;ZV.ctx.setTransform(c,s,-s,c,ZV.dpr*(ox+sc*p.x),ZV.dpr*(oy+sc*p.y));ZV.ctx.fillStyle=ZV.acc;ZV.ctx.fillRect(-1,-fs*.55,2,fs*1.1);
}
function zvRand(){ZV.seed=(ZV.seed*16807)%2147483647;return ZV.seed/2147483647}
function zvCanvas(now){
  const cv=ZV.cv,W=cv.clientWidth,H=cv.clientHeight,D=Math.min(2,devicePixelRatio||1);
  if(cv.width!==Math.round(W*D)||cv.height!==Math.round(H*D)){cv.width=Math.round(W*D);cv.height=Math.round(H*D)}
  ZV.dpr=D;const c2=ZV.ctx;c2.setTransform(1,0,0,1,0,0);c2.clearRect(0,0,cv.width,cv.height);
  const FS=UIP.zenFs||26;
  if(ZV.v==='spiral'){
    const fs=Math.round(FS*.92),L=zvSpiral(ZV.text,0,fs,-Math.PI/2,fs*1.8),want=Math.min(1,(Math.min(W,H)*.44)/(L.maxR+fs));
    ZV.zoom+=(want-ZV.zoom)*.08;zvGlyphs(L.g,W/2,H/2,ZV.zoom,fs,()=>1,now);zvCaret(L.caret,W/2,H/2,ZV.zoom,fs,now);return;
  }
  const paras=ZV.text.split('\n'),n=paras.length,fs=Math.round(FS*.74),C=ZV.centers;
  while(C.length<n){      // 새 문단: 최근 소용돌이들에서 가장 먼 빈자리
    let best=null,bs=-1;const recent=C.slice(-5);
    for(let k=0;k<28;k++){const c={x:.16+zvRand()*.68,y:.2+zvRand()*.62};const sc=recent.length?Math.min(...recent.map(o=>Math.hypot((o.x-c.x)*W,(o.y-c.y)*H))):1;if(sc>bs){bs=sc;best=c}}
    best.th=zvRand()*Math.PI*2;best.born=ZV.ready?now:-1e6;C.push(best);
  }
  C.length=n;ZV.ready=true;let base=0;
  paras.forEach((str,i)=>{
    const c=C[i],ox=c.x*W,oy=c.y*H,k=n-1-i,L=zvSpiral(str,base,fs,c.th,fs*1.7),q=(now-c.born)/1800;
    if(q<1){c2.setTransform(D,0,0,D,0,0);c2.strokeStyle=ZV.acc;c2.lineWidth=1.2;
      for(const d of [0,.25]){const qq=q-d;if(qq<=0)continue;c2.globalAlpha=(1-qq)*.5;c2.beginPath();c2.arc(ox,oy,10+qq*110,0,Math.PI*2);c2.stroke()}c2.globalAlpha=1}
    const ba=Math.max(.12,.72-(k-1)*.14);
    zvGlyphs(L.g,ox,oy,1,fs,k===0?()=>1:p=>ba*(.62+.38*Math.sin(now/520*(1+(p.i%5)*.17)+p.i*1.7)),now);
    if(k===0)zvCaret(L.caret,ox,oy,1,fs,now);
    base+=str.length+1;
  });
}
function zvLoop(now){
  if(!ZEN||!ZV||!ZV.ta.isConnected){if(ZV&&ZV.raf)cancelAnimationFrame(ZV.raf);ZV=null;return}
  ZV.raf=requestAnimationFrame(zvLoop);
  if(ZV.v==='evap')zvEvapStep(now);else zvCanvas(now);
}
