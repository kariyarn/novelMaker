/* ============ 집필실: 쓰는 데만 쓰는 화면 (맨 위 연필 · 메뉴 → 집필실) ============
   포스트잇 모드처럼 들어가고 나오는 모드. 같은 작품 · 같은 카드를 그대로 씀 (따로 저장하는 자료 없음)
   - 첫 화면: 쓰는 판 · 오늘 쓴 글자 · 기다리는 글 · 화 띠  /  원고: 글 하나 또는 화 하나  /  화별 · 인물: features/dotViews.js
   - 폰 · 아이패드도 같은 화면 (폭에 맞춰 CSS 로 바뀜)
   - 쓰는 칸은 하나: 떠오른 대로 쓰면 첫 줄부터 모두 원고 (제목 · 메모 칸을 따로 묻지 않음)
   - 글자 크기 · 글꼴 · 줄 간격 · 색은 이 기기에만, 하루 목표는 모든 기기가 같이 (오른쪽 위 톱니)
   - 빈 칸에 첫 글자를 쓸 때 카드가 생김 → 빈 카드가 남지 않음
   - 글 칸은 카드를 붙잡고 있지 않고 쓸 때마다 id 로 찾음 (동기화 · 되돌리기 뒤에는 카드 객체가 바뀜) */
const DOT_COL=[['beige','베이지','#efe7d9','#b05a28'],['sage','세이지','#dfe5e1','#f26a2e'],['snow','눈','#e6eaf0','#2f5fd0'],['nord','노드','#2e3440','#88c0d0'],['night','밤','#171b19','#ff7a3d'],['ocean','바다','#0f1f2b','#4fb3d9'],['dracula','드라큘라','#150d18','#f0626b'],
  ['hanji','한지','#ece6d6','#b3261e'],['celadon','청자','#cfe0d6','#1f6f5c'],['dancheong','단청','#12302b','#f2674a'],['parch','양피지','#e3d3b0','#7a1f2b'],['deco','아르데코','#121212','#d4af57'],['neon','네온','#0b0a1a','#ff4fa3']];      // 색 값은 styles/themes.css
const DOT_THEME={beige:'cotori',sage:'light',snow:'snow',nord:'nord',night:'dark',ocean:'ocean',dracula:'dracula',hanji:'hanji',celadon:'celadon',dancheong:'dancheong',parch:'parch',deco:'deco',neon:'neon'};
/* 켜짐 · 색은 이 기기에만 (맥에서 켰다고 폰까지 바뀌지 않게) */
let DOT=null;
const dotLS=()=>{if(!DOT){try{DOT=JSON.parse(localStorage.getItem('sl-dot'))}catch(e){}DOT=DOT&&typeof DOT==='object'?DOT:{};if(DOT.open)DOT.on=DOT.open==='write';if(DOT.fs&&!DOT.hs)DOT.hs=Math.round(DOT.fs*1.32)}return DOT};      // open: 앱을 열 때 나올 화면 (없으면 마지막에 쓰던 화면)
const dotSet=o=>{Object.assign(dotLS(),o);try{localStorage.setItem('sl-dot',JSON.stringify(DOT))}catch(e){}};
const dotOn=()=>!!dotLS().on;
const DOT_OPEN=[['','마지막에 쓰던 화면'],['story','일반'],['write','집필실']];
const dotDark=k=>DARK_THEMES.has(DOT_THEME[k]);
/* 기기가 밝을 때 · 어두울 때 저절로 바꾸기 (ca). 정한 적이 없고 색도 고른 적이 없으면 앱의 화면 색이 '자동'인지를 따름 */
const dotAuto=()=>{const d=dotLS();return d.ca==null?!DOT_THEME[d.c]&&themeNow()==='auto':!!d.ca};
const dotPair=dark=>{const k=dotLS()[dark?'cn':'cd'];return DOT_THEME[k]&&dotDark(k)===dark?k:dark?'nord':'beige'};      // 저절로 바뀔 때 쓸 밝은 색 · 어두운 색
function dotColor(){      // 고른 적이 없으면 지금 쓰는 테마에 가까운 색으로
  if(dotAuto())return dotPair(AUTO_DARK.matches);
  const c=dotLS().c;if(DOT_THEME[c])return c;
  const t=themeNow();return Object.keys(DOT_THEME).find(k=>DOT_THEME[k]===t)||'beige';
}
const dotRepaint=()=>{applySettings();const v=document.querySelector('.wrv');if(v){fitAll(v);v.querySelectorAll('canvas').forEach(c=>c._m&&c._m.draw());wrDial()}};
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>{if(UI.mode==='write'&&dotAuto())dotRepaint()});      // 쓰는 중에 기기가 어두워져도 바로
function dotEnter(){
  closePop();if(PHONE){const pref=phPref.get();phoneStop();phPref.set(pref);document.getElementById('tophone')?.remove()}      // 폰 화면에서 들어옴: 고른 화면 설정은 그대로
  dotSet({on:true});UI.peek=null;UI.wr=null;goMode('write');
}
const dotExit=()=>goMode('story');
function dotGone(){if(!dotLS().on)return;dotSet({on:false});document.documentElement.classList.remove('dotkb','dotsp','dotspw','dotspm');if(!PHONE)setTimeout(phoneMaybeStart,0)}      // 어디로 나가든 (찾기 · 바로가기도): 모드를 끄고 폰이면 폰 화면으로

/* 집필실에서만 쓰는 글자: 값이 없으면 앱 설정을 따름 (styles/write.css) */
function dotType(r){
  const d=dotLS(),on=UI.mode==='write',set=(k,v)=>v&&on?r.style.setProperty(k,v):r.style.removeProperty(k);
  set('--w-fs',d.fs?d.fs+'px':'');set('--w-hs',d.hs?d.hs+'px':'');set('--w-lh',d.lh||'');set('--w-ff',d.ff?famCss(d.ff==='base'?'':d.ff):'');
}
const dayGoal=()=>UIP.dayGoal!=null?UIP.dayGoal:epGoal()||2000;      // 하루 목표 (정한 적이 없으면 한 화 목표)

/* 둘러보기: 읽고 옮겨 다니기만 함. 쓰는 칸은 잠그고 고치는 단추는 감춤 (styles/write.css 의 .ro) · 이 기기에만 */
const wrRO=()=>UI.mode==='write'&&!!dotLS().ro;
const wrNo=()=>wrRO()&&(toast('둘러보는 중이에요 · 위의 눈 단추를 누르면 다시 쓸 수 있어요'),true);
function wrLock(v){
  if(!wrRO()||!v)return;v.querySelectorAll('textarea,.wrtitle').forEach(t=>{t.readOnly=true});v.querySelectorAll('[contenteditable]').forEach(t=>t.setAttribute('contenteditable','false'));v.querySelectorAll('.dpname,.dpface').forEach(b=>{b.disabled=true});
}
function wrLook(){const w=wrNow(),on=!dotLS().ro;wkFlushNow();dotSet({ro:on});if(on&&!w.page)w.id=null;w.go=!w.page;renderAll();toast(on?'둘러보기 — 눌러도 글이 바뀌지 않아요':'이제 쓸 수 있어요')}
const wrNow=()=>UI.wr||(UI.wr={id:null,ep:null});      // id 쓰는 카드(없으면 빈 칸) · ep 보고 있는 화 · page 원고 화면 · v 탭(없으면 첫 화면 · board · who · works 작품 고르기) · who 골라 볼 인물 · p 인물 화면의 인물 · tab 목록 탭 · old 앞 화 이어 보기 · go 열면서 글 끝으로 · kind 새 카드 분류 · put 놓을 화를 고르는 중 · sel 고른 카드들(Set) · peek 옆에서 잠깐 보는 글 · from 건너오기 전에 쓰던 곳 · foc 터치 기기라도 커서를 넣음 (새 글 · 키보드로 넘길 때)
const wrFirst=c=>((c.text||'').trim().split('\n')[0]||'빈 글').slice(0,80);
const wrN=t=>(t||'').replace(/\s/g,'').length,wrLen=t=>wrN(t).toLocaleString()+'자';
const wrWait=()=>S.cards.filter(c=>!c.discarded&&!c.filed&&!episodeOf(c.id)).sort((a,b)=>(b.updated||b.created||0)-(a.updated||a.created||0));      // 화에 안 놓은 글 (보관 칸에 든 것도) · 최근에 고친 것부터
const wrKind=()=>{const k=S.kinds.find(x=>x.id===wrNow().kind)||S.kinds.find(x=>kindDest(x)==='draft')||S.kinds[0];return k.id};
const wrGo=o=>{Object.assign(wrNow(),{old:false,go:true,put:false,foc:false,sel:null,peek:null,dial:null,rd:null},o);renderAll()};
const wrMorph=(e,fn)=>{const el=e.currentTarget;morph(fn,()=>el,()=>document.querySelector('.wrpaper'))};      // 누른 카드가 원고가 됨
const wrGrow=(el,fn,to)=>morph(fn,()=>el,()=>document.querySelector(to));      // 누른 줄 · 카드가 그 자리에서 펼쳐져 종이가 됨
function wrBack(){const w=wrNow(),i=S.episodes.findIndex(e=>e.id===w.ep),id=w.id;morph(()=>wrGo({page:false,id:null,ep:null,from:null}),()=>document.querySelector('.wrpaper'),()=>i>=0?document.querySelector(`.wreps [data-ep="${S.episodes[i].id}"]`):document.querySelector(`.wrcards [data-id="${id}"]`))}      // 원고가 제 화 · 제 카드로 돌아감
function wrOpen(id){const e=episodeOf(id);wrGo({id,ep:e?e.ep.id:null,page:true})}
const wrPhone=()=>matchMedia('(pointer: coarse)').matches&&!isTablet();      // 폰: 카드를 누르기만 했을 때는 키보드를 띄우지 않음 (키보드가 화면을 차지해 저절로 전체 화면이 되는 것처럼 보였음). 글 칸을 누르면 그때
function wrBlank(kind){      // 새 글: 원고 화면이면 그 크기 그대로 (화에서는 다음 장면), 아니면 첫 화면의 빈 칸
  if(wrNo())return;const w=wrNow();if(w.page&&w.ep){w.kind=kind||null;return wrScene()}
  wrSwap(()=>wrGo({id:null,ep:null,page:!!w.page,v:w.page?w.v:null,kind:kind||null,foc:true}),dotLS().fresh||'tide');
}
function wrOpenEp(i,foc){const ep=S.episodes[i];if(ep)wrNow().sh=ep.id;if(ep)wrGo({id:ep.cardIds.filter(cardById).pop()||null,ep:ep.id,page:true,tab:null,foc:!!foc})}
/* 쓰다가 다른 글로 건너가면 쓰던 곳(커서 · 스크롤까지)을 적어 두고, 원고 위의 단추로 돌아옴 */
function wrJump(fn){
  const w=wrNow(),t=wrTas().find(x=>x.dataset.id===(w.id||'')),was=w.page&&(w.ep||w.id)?{id:w.id,ep:w.ep,at:t?t.selectionStart:0,top:document.querySelector('.wrscr').scrollTop}:null;
  w.from=null;fn();const n=wrNow();if(was&&n.page&&(was.ep?was.ep!==n.ep:was.id!==n.id)){n.from=was;wrBackTo()}
}
function wrBackTo(){
  const f=wrNow().from,box=document.querySelector('.page .wrtop>div');if(!f||!box)return;const i=S.episodes.findIndex(e=>e.id===f.ep),c=f.id&&cardById(f.id);if(i<0&&!c)return;
  box.append(wrBtn([dotIcon(null,'left'),i>=0?`${i+1}화로 돌아가기`:'쓰던 글로 돌아가기'],()=>{
    wrGo({id:c?c.id:null,ep:i>=0?f.ep:null,page:true,tab:null,from:null});const t=wrTas().find(x=>x.dataset.id===(f.id||''));if(t)t.setSelectionRange(f.at,f.at);document.querySelector('.wrscr').scrollTop=f.top},{class:'wrret'}));
}
const wrTas=()=>[...document.querySelectorAll('#mid .wrta')];

/* ---------- 도트 그림: 숫자가 점으로 채워짐 ---------- */
const DOT_NUM=['01110100011000110001100011000101110','00100011000010000100001000010001110','01110100010000100010001000100011111','11111000100010000010000011000101110','00010001100101010010111110001000010','11111100001111000001000011000101110','00110010001000011110100011000101110','11111000010001000100010000100001000','01110100011000101110100011000101110','01110100011000101111000010001001100'];      // 5×7
/* 하루 목표만큼 원이 차오르는 차례: 점마다 값을 매겨 작은 것부터 채움 (x · y 는 가운데에서 잰 자리) */
const DOT_RING=(x,y)=>Math.round(Math.hypot(x,y))*10,DOT_TURN=(x,y)=>(Math.atan2(y,x)+Math.PI*2.5+1e-6)%(Math.PI*2);      // 몇째 고리 · 맨 위에서 시계 방향으로
const DOT_FILL={up:['아래부터',(x,y)=>x-y*100],down:['위부터',(x,y)=>x+y*100],out:['바깥부터',(x,y)=>DOT_TURN(x,y)-DOT_RING(x,y)],in:['안쪽부터',(x,y)=>DOT_TURN(x,y)+DOT_RING(x,y)],rand:['여기저기',(x,y)=>{const s=Math.sin(x*12.9898+y*78.233)*43758.5453;return s-Math.floor(s)}]};      // 여기저기: 자리마다 늘 같은 값이라 쓰는 동안 점이 뛰어다니지 않음
const dotFillKey=()=>DOT_FILL[dotLS().fill]?dotLS().fill:'up';
const DOT_EX=4;      // 원 밖으로 넘칠 수 있는 고리 수
DOT_NUM['-']='0'.repeat(15)+'11111'+'0'.repeat(15);DOT_NUM[':']=[...'0010000'].map((_,y)=>y===2||y===4?'00100':'00000').join('');
class DotMatrix{
  constructor(n,px,round){
    const q=Math.max(2,devicePixelRatio);this.n=n;this.px=px;this.el=h('canvas',{class:'dmx','aria-hidden':'true',width:px*q,height:px*q,style:`--px:${px}px`});this.el._m=this;this.g=this.el.getContext('2d');this.g.scale(q,q);
    this.v=new Float32Array(n*n);this.to=new Float32Array(n*n);this.acc=new Uint8Array(n*n);this.raf=0;
    const m=(n-1)/2;this.cells=[...this.v.keys()].filter(i=>!round||Math.hypot(i%n-m,(i/n|0)-m)<=m+.45);
    this.f=new Float32Array(n*n);this.fto=new Float32Array(n*n);this.mid=m;
    this.o=new Float32Array(n*n);this.oto=new Float32Array(n*n);this.z=this.zto=1;      // o: 목표를 넘긴 만큼 다른 색으로 · ex: 원 바깥으로 넘치는 점 · z: 넘칠 자리를 내느라 줄인 크기
    this.ex=[];if(round)for(let y=-DOT_EX;y<n+DOT_EX;y++)for(let x=-DOT_EX;x<n+DOT_EX;x++){const d=Math.hypot(x-m,y-m);if(d>m+.45&&d<=m+DOT_EX+.45)this.ex.push([x,y])}
    this.ex.sort((a,b)=>DOT_RING(a[0]-m,a[1]-m)+DOT_TURN(a[0]-m,a[1]-m)-DOT_RING(b[0]-m,b[1]-m)-DOT_TURN(b[0]-m,b[1]-m));this.x=new Float32Array(this.ex.length);this.xto=new Float32Array(this.ex.length);
  }
  order(){      // 채우는 차례 (고른 방식이 바뀌면 다시)
    const k=dotFillKey(),{n,mid:m}=this;if(this.ok!==k){const w=DOT_FILL[k][1],v=new Map(this.cells.map(i=>[i,w(i%n-m,(i/n|0)-m)]));this.ok=k;this.up=[...this.cells].sort((a,b)=>v.get(a)-v.get(b))}
    return this.up;
  }
  set(num,part=0,left){      // 숫자 · 원을 채운 만큼(0~1) · left: 채우고 남은 자리를 칠함 (남은 글자: 쓴 글자와 꼭 맞물리게 반대쪽부터)
    const t=String(num),n=this.n,[D,W,H]=t.length*6-1>n?[DOT_NUM3,3,5]:[DOT_NUM,5,7],w=t.length*(W+1)-1,s=Math.max(1,Math.min(2,Math.floor((n-2)/w))),x0=Math.round((n-w*s)/2),y0=Math.round((n-H*s)/2);this.to.fill(0);      // 길면(−12345) 작은 숫자로
    [...t].forEach((d,j)=>[...D[d]].forEach((on,i)=>{if(on==='1')for(let a=0;a<s;a++)for(let b=0;b<s;b++){const x=x0+(j*(W+1)+i%W)*s+b,y=y0+(i/W|0)*s+a;if(x>=0&&x<n)this.to[y*n+x]=1}}));
    const k=Math.ceil(Math.min(1,part)*this.cells.length);this.order().forEach((i,j)=>{this.fto[i]=j<k!==!!left?1:0});
    /* 넘긴 만큼: 안쪽부터 채웠으면 원 밖으로 고리가 더 생기고, 나머지는 채운 차례를 거꾸로 되짚으며 다른 색이 됨. 목표의 두 배면 끝까지 */
    const over=dotLS().over==='off'?0:Math.max(0,Math.min(1,part-1)),spill=!!over&&dotFillKey()==='in',N=this.up.length,a=spill?0:Math.ceil(over*N),b=spill?Math.ceil(over*this.ex.length):0;
    this.up.forEach((i,j)=>{this.oto[i]=j>=N-a?1:0});this.xto.forEach((_,j)=>{this.xto[j]=j<b?1:0});this.zto=spill?n/(n+DOT_EX*2):1;
    this.play();
  }
  glyph(bits){      // 9×9 표식을 두 배로 가운데에
    const n=this.n,o=Math.round((n-18)/2);this.to.fill(0);
    [...bits].forEach((b,i)=>{if(b==='1')for(let y=0;y<2;y++)for(let x=0;x<2;x++){const k=(o+(i/9|0)*2+y)*n+o+(i%9)*2+x;this.to[k]=1;this.acc[k]=1}});this.play();
  }
  play(){if(!this.raf)this.raf=requestAnimationFrame(()=>this.tick())}
  tick(){
    this.raf=0;let more=false;const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const go=(v,to,i)=>{const d=to[i]-v[i];if(calm||Math.abs(d)<.01)v[i]=to[i];else{v[i]+=d*.24;more=true}};
    for(const [v,to] of [[this.v,this.to],[this.f,this.fto],[this.o,this.oto]])this.cells.forEach(i=>go(v,to,i));
    this.x.forEach((_,i)=>go(this.x,this.xto,i));const dz=this.zto-this.z;if(calm||Math.abs(dz)<.002)this.z=this.zto;else{this.z+=dz*.16;more=true}
    this.draw();if(more&&this.el.isConnected)this.raf=requestAnimationFrame(()=>this.tick());
  }
  draw(){
    const {g,n,px}=this,p=px/n*this.z,at=px*(1-this.z)/2,sq=dotLS().sq,cs=getComputedStyle(this.el),[off,ink,acc,ov]=['--d-off','--ink','--d-or','--d-ov'].map(k=>cs.getPropertyValue(k)),put=(X,Y,r,c,a)=>{g.globalAlpha=a;g.fillStyle=c;const x=at+(X+.5)*p,y=at+(Y+.5)*p,s=p*r*.92;g.beginPath();if(sq)g.rect(x-s,y-s,s*2,s*2);else g.arc(x,y,p*r,0,7);g.fill()},dot=(i,r,c,a)=>put(i%n,i/n|0,r,c,a);
    g.clearRect(0,0,px,px);this.cells.forEach(i=>{dot(i,.25,off,1);if(this.f[i]>.01&&this.v[i]<.99)dot(i,.25+.09*this.f[i],acc,this.f[i]*.72*(1-this.o[i]));if(this.o[i]>.01&&this.v[i]<.99)dot(i,.25+.13*this.o[i],ov,this.o[i]*.8);if(this.v[i]>.01)dot(i,.25+.17*this.v[i],this.acc[i]?acc:ink,this.v[i])});
    this.ex.forEach(([x,y],i)=>{if(this.x[i]>.01)put(x,y,.38*this.x[i],ov,this.x[i])});
  }
}
/* 원을 누르면 쓴 글자 ↔ 목표까지 남은 글자 */
const dotLeft=()=>dotLS().view==='left'&&dayGoal()>0;
const dotToday=()=>Math.min(99999,Math.max(0,WRMX.base+(wrNow().add||0)));
/* 하루 목표: 원 아래에서 바로 고침 (− ＋ 는 500자씩 · 숫자를 눌러 직접) */
function dotGoalSet(n){UIP.dayGoal=Math.max(0,Math.min(99999,n));saveUIP();wrDial()}
function dotGoal(){
  const q=h('input',{type:'text',inputmode:'numeric',maxlength:6,'aria-label':'하루 목표 글자 수','data-tip':'하루 목표','data-td':'눌러서 바로 고쳐요. 0으로 두면 원을 채우지 않아요',onfocus:()=>q.select(),
    oninput:()=>{const v=q.value.replace(/\D/g,'');if(v)dotGoalSet(+v)},onblur:()=>wrDial(),onkeydown:e=>{if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();e.stopPropagation();q.blur()}}});
  const b=(k,l,d)=>dotBtn(k,l,()=>dotGoalSet(d<0?Math.ceil(dayGoal()/500)*500-500:Math.floor(dayGoal()/500)*500+500),{class:'wrflat'});
  return h('div',{class:'wrgoal',role:'group'},b('minus','하루 목표 줄이기',-1),h('label',{},h('span',{class:'wrgi'}),q),b('plus','하루 목표 늘리기',1));
}
/* 쓰는 글자 크기: 쓰는 칸 아래에서 바로 (누르는 동안 커서는 글에 그대로) · 첫 화면(hs)과 원고(fs)를 따로 기억 */
const wrFs=k=>dotLS()[k]||Math.round((S.settings.font||DEF_FONT)*1.429*(k==='hs'?1.32:1)),wrFsTo=(k,n)=>({[k]:Math.max(14,Math.min(48,n))});
function wrFsBtns(){
  const b=(k,l,d)=>dotBtn(k,l,()=>{const k=wrNow().page?'fs':'hs';dotSet(wrFsTo(k,wrFs(k)+d));applySettings();fitAll(document.querySelector('.wrv'))},{class:'wrflat wrfs',onmousedown:e=>e.preventDefault()});
  return [b('gaS','글자 작게',-1),b('gaL','글자 크게',1)];
}
let WRMX=null;      // 지금 화면의 도트 그림 {m, kind}
function wrDial(){
  if(!WRMX)return;const w=wrNow();
  if(WRMX.day){
    const n=dotToday(),g=dayGoal(),left=dotLeft(),full=!!g&&n>=g,q=WRMX.goal.querySelector('input');if(left)WRMX.m.set(g-n,n/g,true);else WRMX.m.set(n,g?n/g:0);
    WRMX.cap.textContent='';WRMX.b.setAttribute('aria-label',left?'쓴 글자로 보기':'남은 글자로 보기');WRMX.b.dataset.tip=left?'남은 글자':'오늘 쓴 글자';WRMX.b.dataset.td=`누르면 ${left?'오늘 쓴':'목표까지 남은'} 글자로 바뀌어요`;
    WRMX.goal.querySelector('.wrgi').replaceChildren(dotIcon(null,full?'star':'flag'));WRMX.goal.classList.toggle('full',full);if(document.activeElement!==q)q.value=g.toLocaleString();q.style.width=Math.max(1,q.value.length)+.5+'ch';
    WRMX.goal.setAttribute('aria-label',`오늘 쓴 글자 ${n.toLocaleString()}자${!g?'':full?`, 목표 ${g.toLocaleString()}자를 채우고 ${(n-g).toLocaleString()}자 더 썼어요`:`, 목표 ${g.toLocaleString()}자`}`)}
  else{const i=w.dial?wdAt():S.episodes.findIndex(e=>e.id===w.ep),c=w.id&&cardById(w.id);WRMX.m.set(i>=0?i+1:Math.min(wrN(c&&c.text),9999))}
}

/* ---------- 쓰는 칸 ---------- */
function wrTa(c,name){
  const ta=h('textarea',{class:'wrta autofit',rows:1,'aria-label':c?'글':name,'data-id':c?c.id:'','data-cmdenter':'1',spellcheck:'false',
    oninput:()=>wrInput(ta),onfocus:()=>{wrNow().id=ta.dataset.id||null;wrFoot()},
    onkeydown:e=>wrKey(e,ta),
    onblur:()=>{document.querySelector('.wrv')?.classList.remove('typing');if(ta.dataset.id){if(!ta.value.trim())dropIfEmpty(ta.dataset.id)}else if(wrNow().ep)setTimeout(()=>{if(ta.isConnected&&!ta.value&&!ta.dataset.id&&document.activeElement!==ta&&document.hasFocus()&&ta!==wrTas().pop())ta.remove()},0)}},c?c.text:'');      // 쓰지 않은 사이 칸은 떠나면 치움
  ta._n=wrN(ta.value);return ta;
}
function wrInput(ta){
  const w=wrNow(),n=wrN(ta.value);let c=cardById(ta.dataset.id);w.add=(w.add||0)+n-ta._n;wsType(n-ta._n);ta._n=n;
  if(c)edit(()=>{c.text=ta.value;stamp(c)});
  else{
    if(!ta.value.trim())return;
    const kid=wrKind(),ep=w.page&&S.episodes.find(e=>e.id===w.ep);ensureKindVisible(kid);
    snap();lastEdit=Date.now();c=newCard(kid,ta.value);S.cards.unshift(c);
    if(ep){const tas=wrTas(),prev=tas[tas.indexOf(ta)-1],i=prev?ep.cardIds.indexOf(prev.dataset.id):-1;ep.cardIds.splice(i<0?ep.cardIds.length:i+1,0,c.id)}      // 앞 칸 바로 다음 자리
    ta.dataset.id=w.id=c.id;idxClear();save();wrList();
    if(ep&&ta===wrTas().pop())ta.after(wrTa(null,'다음 장면'));
  }
  autoLinkCard(c);fitOne(ta);if(w.page)document.querySelector('.wrv').classList.add('typing');wrFoot();wrDial();
  document.querySelectorAll(`.wrrow[data-id="${c.id}"]`).forEach(row=>{row.firstChild.textContent=wrFirst(c);row.lastChild.textContent=wrLen(c.text)});
}
const wrWho=cs=>{const who=[...new Set(cs.flatMap(eff))].map(charById);return h('span',{class:'wrwho'},...who.slice(0,castShown(who.length)).map(x=>h('span',{'data-ent':x.id},dotIcon(x),x.name)),castMore(who))};
const wrBtn=(t,fn,o={})=>h('button',{type:'button',...o,class:'wrb '+(o.class||''),onclick:fn},t);
/* 화에 놓기: 누르면 화 목록(첫 화면은 아래 화 띠)이 놓을 곳으로 바뀌고, 단추를 끌어 화에 바로 놓아도 됨 */
const wrSend=(t,o)=>dotBtn('put',t,()=>wrPut(!wrNow().put),{'data-td':'누른 뒤 화를 고르거나, 이 단추를 화로 끌어 놓아요',draggable:!o.disabled,'aria-pressed':String(!!wrNow().put),
  ondragstart:e=>{DRAG={id:wrNow().id};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','');setTimeout(()=>wrPut(true),0)},ondragend:()=>{const miss=DRAG;DRAG=null;dotClearHot();wrDial();if(miss)wrPut(false)},...o});
function wrPut(on){
  const w=wrNow();if(on&&(wrRO()||!(w.id&&cardById(w.id))))return;if(on&&document.documentElement.classList.contains('dotsp')){document.activeElement.blur();dotFit()}w.put=on;      // 나눈 키보드: 화 띠 · 화 목록이 보이게 키보드를 내림
 
  if(w.page){wrList();dotSide(on)}
  else{const s=document.querySelector('.wrstrip');s.classList.toggle('put',on);s.parentNode.classList.toggle('putting',on);s.querySelectorAll('.wrputbar').forEach(x=>x.remove());if(on){s.prepend(wrPutBar());s.scrollIntoView({block:'nearest',behavior:smoothly()})}}
  const now=document.querySelector('.wrstrip .wrgo');if(now)now.replaceChildren(dotIcon(null,on?'put':'pen'));
  document.querySelectorAll('.wrb[draggable]').forEach(b=>b.setAttribute('aria-pressed',String(on)));
}
function wrPutBar(){
  const more=wrBtn('다른 곳…',()=>msMenu(more,[wrNow().id]),{class:'wrflat','data-pop':'1',title:'보관 칸 · 위키 · 몇 화쯤'});
  return h('div',{class:'wrputbar'},h('b',{},'어느 화에 놓을까요?'),dotGoEp('놓을 화 번호',wrPutAt),more,wrBtn('그만두기',()=>wrPut(false),{class:'wrflat'}));
}
function wrPutAt(i){      // 지금 쓰는 글을 i화 맨 뒤에 (화 수와 같으면 새 화)
  const w=wrNow(),id=w.id,E=S.episodes;if(!id||!cardById(id))return;
  Object.assign(w,{put:false,tab:null,go:true});
  if(i>=E.length)return msMove([id],{newEnd:true});
  if(E[i].cardIds.includes(id))return wrPut(false);
  placeCard(id,E[i].id,null);toast(`${i+1}화에 놓았어요`,{undo:true});
}

/* ---------- 쓰는 동안 바뀌는 곳: 글자 수 · 나온 인물 · 단추 ---------- */
function wrFoot(){
  const w=wrNow(),c=w.id&&cardById(w.id),off=!c,foot=document.querySelector('.wrfoot');if(!foot)return;
  if(!w.page){
    const cs=c?[c]:[];
    foot.replaceChildren(wrWho(cs),...wrMic(),...wrFsBtns(),wrRO()?'':dotBtn('trash','지우기',()=>delCard(wrNow().id),{disabled:off,class:'wrflat'}),dotBtn('big','크게 쓰기',()=>morph(()=>wrGo({page:true}),()=>document.querySelector('.wrpad'),()=>document.querySelector('.wrpaper'))),wrSend('화에 놓기',{disabled:off}),
      dotBtn('plus','새 글',()=>wrBlank(),{class:c?'ac':'',disabled:off,'data-tk':keyText('⌘Enter')}));
    return;
  }
  const ep=S.episodes.find(e=>e.id===w.ep),cs=ep?ep.cardIds.map(cardById).filter(Boolean):c?[c]:[],n=wrN(cs.map(x=>x.text).join(''));
  foot.replaceChildren(h('span',{class:'wrbar','aria-hidden':'true'},h('i',{style:`clip-path:inset(0 ${100-Math.min(100,n/(epGoal()||5000)*100)}% 0 0)`})),wrWho(cs),h('b',{class:'wrcnt'},n.toLocaleString()+'자'),...wrMic(),...wrFsBtns());
  const acts=document.querySelector('.wracts');
  if(acts)acts.replaceChildren(...[dotBtn('plus',ep?'새 장면':'새 글',()=>wrBlank(),{disabled:off&&!ep,'data-tk':keyText('⌘Enter')}),wrSend(ep?'다른 화로':'화에 놓기',{disabled:off,class:ep?'':'ac'}),
    ep?dotBtn('copy','원고 복사',()=>copyEpisodeText(S.episodes.findIndex(e=>e.id===wrNow().ep))):null,dotBtn('trash','지우기',()=>delCard(wrNow().id),{disabled:off})].filter(Boolean));
  wrMark();wwSync();
}
/* 원고 화면 왼쪽 목록: 이 화의 장면 · 화에 안 놓은 글 · 화 */
function wrList(){
  const box=document.querySelector('.wrlist');if(!box)return;wkFlushNow();
  const w=wrNow(),ep=S.episodes.find(e=>e.id===w.ep),tab=w.put?'ep':w.tab||(ep?'sc':'wait'),wait=wrWait(),max=w.max||100,list=h('div',{class:'wrrows'});
  const card=(c,fn)=>{const sh=shelfOf(c.id);list.append(dotDrag(h('button',{class:'wrrow',type:'button','data-id':c.id,onclick:fn},h('span',{class:'wrl'},wrFirst(c)),sh?h('small',{},sh.name):null,h('small',{},wrLen(c.text))),c.id))};
  if(tab==='sc'&&ep)ep.cardIds.map(cardById).filter(Boolean).forEach(c=>card(c,()=>{const t=wrTas().find(x=>x.dataset.id===c.id);if(!t)return;dotSide(false);t.focus({preventScroll:true});t.scrollIntoView({block:'start',behavior:smoothly()})}));
  else if(tab==='ep'){const gs=w.put?[]:wrGroups(),row=i=>{const e=S.episodes[i],cs=e.cardIds.map(cardById).filter(Boolean),here=w.put&&e===ep;
    list.append(dotDrop(h('button',{class:'wrrow',type:'button','data-ep':e.id,disabled:here,onclick:()=>{if(w.put)wrPutAt(i);else wrJump(()=>wrOpenEp(i))}},h('span',{class:'wrl'},dotNum(i+1),e.title||(cs[0]?wrFirst(cs[0]):'비어 있음')),h('small',{},here?'지금 이 화에 있어요':cs.length?wrLen(cs.map(c=>c.text).join('')):'')),i))},add=(a,b)=>wrOrder(a,b).forEach(row);
    if(gs.length)(wrDesc()?[...gs].reverse():gs).forEach(([a,b])=>{const g=tlGroups().findIndex(x=>x[0]===a),shut=!!UIP.tg[g];list.append(h('button',{class:'wrgh',type:'button','aria-expanded':String(!shut),onclick:()=>wrFold(g)},dotIcon(null,shut?'right':'down'),grpLab(a,b)));if(!shut)add(a,b)});
    else add(0,S.episodes.length);
    if(w.put)list.append(dotDrop(h('button',{class:'wrrow',type:'button',onclick:()=>wrPutAt(S.episodes.length)},h('span',{class:'wrl'},h('b',{},'맨 뒤에 새 화'))),S.episodes.length))}
  else if(tab!=='wiki'){
    const rest=wtFill(wait,max,c=>{card(c,e=>{if(ep)wrPeek(c.id,e.currentTarget.parentNode);else wrJump(()=>wrOpen(c.id))});
      if(ep){const row=list.lastChild,box=h('div',{class:'wrcase','data-c':c.id});row.setAttribute('aria-expanded','false');row.replaceWith(box);box.append(row);if(w.peek===c.id&&!list.querySelector('.wrpk'))wrPeekIn(box,c.id)}},b=>list.append(b));
    if(rest)list.append(wrBtn(`더 보기 (${rest})`,()=>{w.max=max+200;wrList()},{class:'wrflat'}));
  }
  box.classList.toggle('put',!!w.put);
  if(w.peek&&!(tab==='wait'&&ep&&wait.some(c=>c.id===w.peek)))w.peek=null;
  box.classList.toggle('wiki',tab==='wiki');
  box.replaceChildren(w.put?wrPutBar():h('div',{class:'wrtabs in',role:'group','aria-label':'목록 고르기'},...[ep?['sc','장면','text']:null,['wait','기다리는 글','hour'],['ep','화','cells'],['wiki','위키','wiki']].filter(Boolean).map(([k,l,ic])=>dotBtn(ic,l,()=>{w.tab=k;w.wk=w.peek=null;wrList();const on=document.querySelector('.wrrow.on');if(on)on.scrollIntoView({block:'center'})},{class:'wrtab','aria-pressed':String(tab===k)}))),...(tab==='wiki'?wwList():tab==='ep'&&!w.put?[h('div',{class:'wrord'},...wrOrderBtns()),list]:tab==='wait'&&wait.length>1?[h('div',{class:'wrord'},...wtBtns()),list]:[list]));
  wrLock(box);wrMark();fitAll(box);if(w.put){const on=list.querySelector('.on')||list.children[dotCur()];if(on)on.scrollIntoView({block:'center'})}
}
/* 왼쪽 목록의 글을 원고로 끌어 놓기: 화를 열어 두었으면 놓은 자리의 장면으로(같은 화의 장면이면 순서 바꾸기), 글 하나를 열어 두었으면 그 글 끝에 이어 붙임 */
function wrPaperDrop(el){
  let before=null;const clear=()=>{el.classList.remove('hot');document.querySelectorAll('.wrpage .drop').forEach(x=>x.classList.remove('drop'))};
  el.addEventListener('dragover',e=>{const w=wrNow();if(!DRAG||wrRO()||!w.ep&&DRAG.id===w.id)return;e.preventDefault();e.stopPropagation();
    const L=wrTas();before=w.ep?L.find(t=>{const r=t.getBoundingClientRect();return t.dataset.id!==DRAG.id&&e.clientY<r.top+r.height/2})||L[L.length-1]:null;
    clear();el.classList.add('hot');if(before)before.classList.add('drop')});
  el.addEventListener('dragleave',e=>{if(!el.contains(e.relatedTarget))clear()});
  el.addEventListener('drop',e=>{if(!DRAG||wrRO())return;e.preventDefault();e.stopPropagation();const w=wrNow(),id=DRAG.id;DRAG=null;clear();
    if(w.ep){const i=S.episodes.findIndex(x=>x.id===w.ep);w.peek=null;placeCard(id,w.ep,before&&before.dataset.id||null);return toast(`${i+1}화에 넣었어요`,{undo:true})}
    wrAppend(id)});
  return el;
}
function wrAppend(id){      // 끌어온 글을 지금 글 끝에. 원래 카드는 휴지통에 남음
  const to=wrNow().id&&cardById(wrNow().id),c=cardById(id);if(!c||to===c)return;if(!to)return wrJump(()=>wrOpen(id));
  act(()=>{to.text=[to.text.trimEnd(),c.text.trim()].filter(Boolean).join('\n\n');stamp(to);S.trash.push({id:uid(),type:'card',data:c,at:Date.now()});cutCards([id]);detach([id]);autoLinkCard(to)});
  toast('지금 글 끝에 이어 붙였어요 · 원래 카드는 휴지통에 있어요',{undo:true});
}
/* 화를 쓰다가 기다리는 글을 누르면: 목록은 그대로 두고 그 줄만 제자리에서 펼쳐짐 (보고 고치고 이 화에 넣기). 다시 누르거나 다른 줄을 누르면 접힘 */
function wrUnfold(box,fn){const a=box.offsetHeight;fn();const b=box.offsetHeight;if(!calmMotion()&&a!==b)box.animate([{height:a+'px'},{height:b+'px'}],{duration:260,easing:'cubic-bezier(.23,1,.32,1)'})}
function wrPeek(id,box){      // id 가 없으면 접기만
  const was=document.querySelector('.wrcase.on');wrNow().peek=id;
  if(was)wrUnfold(was,()=>{was.classList.remove('on');was.lastChild.remove();was.firstChild.setAttribute('aria-expanded','false')});
  if(box){wrUnfold(box,()=>wrPeekIn(box,id));box.scrollIntoView({block:'nearest',behavior:smoothly()})}
}
function wrPeekIn(box,id){
  const c=cardById(id),row=box.firstChild,cnt=h('small',{},wrLen(c.text));
  const ta=h('textarea',{class:'wrpk autofit',rows:1,spellcheck:'false','aria-label':'기다리는 글',oninput:()=>{const x=cardById(id);if(!x)return;edit(()=>{x.text=ta.value;stamp(x)});autoLinkCard(x);fitOne(ta);row.firstChild.textContent=wrFirst(x);row.lastChild.textContent=cnt.textContent=wrLen(x.text)}},c.text);
  const put=()=>{const w=wrNow(),ep=S.episodes.find(e=>e.id===w.ep);if(!ep)return;const L=ep.cardIds,i=L.indexOf(w.id),n=i<0?null:L[i+1]||null;w.peek=null;placeCard(id,ep.id,n);toast('이 화에 넣었어요',{undo:true})};
  const b=(k,l,fn,o={})=>dotBtn(k,l,fn,{...o,class:'wrflat'});
  box.classList.add('on');row.setAttribute('aria-expanded','true');
  box.append(h('div',{class:'wropen'},ta,h('div',{class:'wrpkb'},cnt,...(wrRO()?[]:[b('put','이 화에 넣기',put,{'data-td':'지금 장면 바로 다음에 들어가요'}),b('big','원고로 열기',()=>wrJump(()=>wrOpen(id))),b('trash','이 글 지우기',()=>delCard(id))]),b('up','접기',()=>{wrPeek(null);row.focus()}))));
  wrLock(box);fitOne(ta);
}
function wrMark(){
  const w=wrNow();document.querySelectorAll('.wrrow').forEach(b=>{const on=b.dataset.ep?b.dataset.ep===w.ep:b.dataset.id===w.id;b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')});
  const tas=wrTas();tas.forEach(t=>t.classList.toggle('now',tas.length>1&&!!w.id&&t.dataset.id===w.id));      // 한 화에 여러 장면이면 지금 장면에 줄 (지우기 · 빼기가 어느 것인지)
  wrOutAt();
}
function wrOutAt(){      // « 는 지금 장면의 세로 가운데. 장면이 길면 화면에 보이는 만큼의 가운데
  const out=document.querySelector('.wrout');if(!out)return;const t=wrTas().find(x=>x.dataset.id&&x.dataset.id===wrNow().id);out.hidden=!t;if(!t)return;
  const r=t.getBoundingClientRect(),s=t.closest('.wrscr').getBoundingClientRect(),a=Math.max(r.top,s.top+24),b=Math.min(r.bottom,s.bottom-24);
  out.style.top=(a<b?(a+b)/2:(r.top+r.bottom)/2)-out.parentNode.getBoundingClientRect().top-out.offsetHeight/2+'px';
}

/* ---------- 화 순서 · 묶음: 첫 화면의 화 띠와 원고 옆 화 목록이 같이 씀. 묶음 크기 · 접은 묶음은 일반 화면의 화 목록과 같은 것 (views/left.js) ---------- */
const wrDesc=()=>!!UIP.epDesc,wrGroups=()=>{const g=tlGroups();return g.length>1?g:[]};
const wrOrder=(a,b)=>{const L=Array.from({length:b-a},(_,i)=>a+i);return wrDesc()?L.reverse():L};
function wrEpsAgain(){const s=document.querySelector('.wreps');if(s){const x=s.scrollLeft;s.replaceChildren(...wrTiles());s.scrollLeft=x;s.parentNode.querySelector('.wrord').replaceChildren(...wrOrderBtns())}else wrList()}
function wrFold(g){(UIP.tg||(UIP.tg={}))[g]=!UIP.tg[g];saveUIP();wrEpsAgain()}
function wrOrderBtns(){
  const on=wrDesc(),n=S.episodes.length,many=dotBtn('fold','화 묶기',()=>popMenu(many,epListMenu()),{class:'wrflat','data-pop':'1','data-td':'몇 화씩 묶어서 접고 펴요'});
  return [dotBtn(on?'desc':'asc',on?'뒤 화부터 보는 중':'앞 화부터 보는 중',()=>{UIP.epDesc=!on;saveUIP();wrEpsAgain();const s=document.querySelector('.wreps,.wrrows');if(s)s.scrollTo(0,0)},{class:'wrflat','data-td':`누르면 ${on?'1화':n+'화'}부터`}),many];
}
const wrShown=()=>{const i=S.episodes.findIndex(e=>e.id===wrNow().sh);return i<0?dotCur():i};      // 화 띠에서 펼쳐 둔 화 (고른 적이 없으면 지금 쓰는 화)
function wrShow(el){      // 누른 화가 펼쳐지고 펼쳐 있던 화는 접힘. 여는 것은 연필 단추로
  wrNow().sh=el.dataset.ep;document.querySelectorAll('.wreps .wrep[data-ep]').forEach(x=>{const on=x===el;x.classList.toggle('cur',on);x.firstChild.setAttribute('aria-expanded',String(on));x.querySelector('.wrgo').tabIndex=on?0:-1});
  setTimeout(()=>{if(el.isConnected)el.scrollIntoView({block:'nearest',inline:'nearest',behavior:smoothly()})},270);
}
function wrTiles(){
  const E=S.episodes,cur=wrShown(),gs=wrGroups(),tg=UIP.tg||(UIP.tg={});
  const tile=i=>{const e=E[i],cs=e.cardIds.map(cardById).filter(Boolean),n=cs.length,on=i===cur,ro=wrRO(),open=()=>el.classList.contains('cur');
    const go=h('button',{class:'wrgo',type:'button',tabIndex:on?0:-1,'aria-label':`${i+1}화 ${ro?'읽기':'쓰기'}`,'data-tip':`${i+1}화 ${ro?'읽기':'쓰기'}`,onclick:()=>{if(wrNow().put)wrPutAt(i);else morph(()=>wrOpenEp(i),()=>el,()=>document.querySelector('.wrpaper'))}},dotIcon(null,ro?'eye':wrNow().put?'put':'pen'));
    const el=h('div',{class:'wrep'+(on?' cur':''),'data-ep':e.id},h('button',{class:'wrepb',type:'button','aria-expanded':String(on),'aria-label':`${i+1}화 ${e.title||''} 장면 ${n}개`,onclick:()=>{if(wrNow().put)wrPutAt(i);else if(!open())wrShow(el)}}),
      dotNum(i+1),h('span',{class:'wrbars','aria-hidden':'true'},...Array.from({length:Math.min(n,5)},()=>h('i'))),h('span',{class:'wrinfo'},h('span',{class:'wrl'},e.title||'제목 없음'),h('small',{},n?`장면 ${n} · ${wrLen(cs.map(c=>c.text).join(''))}`:'아직 비어 있어요')),go);
    return dotDrop(el,i)};
  const fold=([a,b])=>{const g=tlGroups().findIndex(x=>x[0]===a),shut=!!tg[g],here=cur>=a&&cur<b;let t=0;
    const el=h('button',{class:'wrgrp'+(shut?' shut':'')+(shut&&here?' here':''),type:'button','aria-expanded':String(!shut),'aria-label':`${grpLab(a,b)} ${shut?'펴기':'접기'}`,'data-tip':`${grpLab(a,b)} ${shut?'펴기':'접기'}`,onclick:()=>wrFold(g),
      ondragover:()=>{if(DRAG&&shut&&!t)t=setTimeout(()=>{if(DRAG&&el.isConnected)wrFold(g)},500)},ondragleave:()=>{clearTimeout(t);t=0}},...(shut?[dotNum(a+1),h('i',{}),dotNum(b)]:[dotIcon(null,wrDesc()?'right':'left')]));      // 카드를 끌고 잠깐 머물면 펴짐
    return [el,...(shut?[]:wrOrder(a,b).map(tile))]};
  const add=dotDrop(h('button',{class:'wrep add',type:'button',onclick:()=>{if(wrNow().put)wrPutAt(E.length);else dotNewEp()},'aria-label':'새 화','data-tip':'맨 뒤에 새 화'},dotIcon(null,'plus')),E.length);
  const L=gs.length?(wrDesc()?[...gs].reverse():gs).flatMap(fold):wrOrder(0,E.length).map(tile);return wrDesc()?[add,...L]:[...L,add];
}
function wrOut(ids){      // 화에서 빼서 기다리는 글로. 쓰던 화는 떠나지 않고 옆 장면으로
  const w=wrNow(),L=ids.filter(id=>episodeOf(id));if(!L.length)return toast('이미 기다리는 글이에요');
  if(document.activeElement)document.activeElement.blur();      // 빠지는 장면에 커서가 있으면 다시 그릴 때 빈 칸으로 옮겨 가 지금 장면을 잃음
  if(w.page&&w.ep&&L.includes(w.id)){const a=S.episodes.find(e=>e.id===w.ep).cardIds.filter(cardById),i=a.indexOf(w.id);w.id=a[i+1]||a[i-1]||null}
  wrSuck(L,()=>act(()=>detach(L)));toast(L.length>1?`${L.length}장을 기다리는 글로 빼 두었어요`:'기다리는 글로 빼 두었어요',{undo:true});
}
/* ---------- 여러 장 고르기: 첫 화면 · 화별의 카드를 눌러 고르고 아래 막대에서 한꺼번에 ---------- */
const wrSel=()=>wrNow().sel,wrSelAt=()=>[...wrSel()].map(id=>{const e=episodeOf(id);return e?e.ep.id:cardById(id)?'':'x'}).join();      // 고른 카드가 옮겨졌거나 지워졌으면 고르기를 마침
const wrSelBtn=n=>wrRO()||!n?null:dotBtn('pick',wrSel()?'고르기 끝내기':'여러 장 고르기',()=>wrSelOn(!wrSel()),{class:'wrflat wrpick','aria-pressed':String(!!wrSel())});
function wrSelOn(on){const w=wrNow();w.sel=on?new Set():null;w.selAt='';if(on&&!w.v)w.all=true;renderAll()}
function wrPick(ids,on){const s=wrSel();ids.forEach(id=>{const v=on===undefined?!s.has(id):on;if(v)s.add(id);else s.delete(id)});wrNow().selAt=wrSelAt();wrSelShow()}
function wrSelShow(){
  const s=wrSel(),bar=document.querySelector('.wrselbar');if(!s||!bar)return;
  document.querySelectorAll('.wrv .wrcard').forEach(e=>{const on=s.has(e.dataset.id);e.classList.toggle('sel',on);e.firstChild.setAttribute('aria-pressed',String(on))});
  bar.querySelector('b').textContent=`${s.size}장`;bar.querySelectorAll('[data-need]').forEach(b=>{b.disabled=!s.size});
}
function wrSelBar(){
  const ids=()=>[...wrSel()].filter(cardById),move=dotBtn('put','고른 글을 화에 놓기',()=>msMenu(move,ids()),{'data-pop':'1','data-need':'1'});
  return h('div',{class:'wrselbar up',role:'toolbar','aria-label':'고른 글'},h('b',{'aria-live':'polite'},'0장'),
    wrBtn('모두',()=>{const L=wrWait().map(c=>c.id);wrPick(L,!L.every(id=>wrSel().has(id)))},{class:'wrflat','data-tip':'기다리는 글 모두 고르기 · 다시 누르면 풀기'}),
    move,wrNow().v==='board'?dotBtn('back','고른 글을 기다리는 글로',()=>wrOut(ids()),{'data-need':'1'}):null,dotBtn('trash','고른 글 지우기',()=>deleteCardsKey(ids()),{'data-need':'1'}),dotBtn('x','고르기 끝내기',()=>wrSelOn(false),{class:'wrflat'}));
}
/* ---------- 첫 화면 ---------- */
const dotWait=n=>h('b',{class:'dwait','data-tip':'기다리는 글','data-td':'아직 화에 놓지 않은 글이에요. 끌어서 화에 놓아요','aria-label':`기다리는 글 ${n}`,role:'img'},dotIcon(null,'hour'),dotNum(n));
function wrHome(c){
  const w=wrNow(),wait=wrWait().filter(x=>x!==c),all=!!w.all||wrRO(),cap=h('span',{class:'wrhint'}),day=Repo.feedback?wlDays(1)[0].n:0;
  w.add=0;WRMX={m:new DotMatrix(29,262,true),day:true,base:day,cap,b:h('button',{class:'dmb',type:'button',onclick:()=>{dotSet({view:dotLS().view==='left'?'':'left'});wrDial()}}),goal:dotGoal()};WRMX.b.append(WRMX.m.el);
  const cards=[],card=x=>cards.push(dotCard(x,false,wrRO()?null:()=>wrSwap(()=>wrGo({id:x.id,page:false}),dotLS().swap||'dot'))),rest=all?wtFill(wait,w.max||100,card,b=>cards.push(b)):(wait.slice(0,4).forEach(card),0);
  const strip=h('div',{class:'wreps'},...wrTiles());
  const pad=h('section',{class:'wrpad up'},h('div',{class:'wrwell in',onclick:e=>{if(!e.target.matches('.wrta'))wrTas()[0].focus()}},h('div',{class:'wrwin'},wrTa(c||null,'새 글'))),h('div',{class:'wrfoot'}));
  return h('div',{class:'wrhome'+(w.all?' all':'')},pad,h('section',{class:'wrdial up'},WRMX.b,h('div',{class:'wrday'},cap,WRMX.goal)),
    h('div',{class:'wrlab'},dotWait(wait.length),wait.length>4&&!wrRO()?dotBtn(w.all?'up':'all',w.all?'접기':'모두 보기',()=>{w.all=!w.all;w.max=100;renderAll()},{class:'wrflat'}):null,wrSelBtn(wait.length),all&&wait.length>1?h('div',{class:'wrord'},...wtBtns(innerWidth>900)):null),
    h('section',{class:'wrcards'},...(cards.length?cards:[h('p',{class:'wrhint',role:'img','aria-label':'기다리는 글이 없어요'},dotIcon(null,'hour'))]),rest?wrBtn(`더 보기 (${rest})`,()=>{w.max=(w.max||100)+200;renderAll()}):null),
    h('section',{class:'wrstrip in','aria-label':'화'},h('div',{class:'wrrail'},strip,h('div',{class:'wrord'},...wrOrderBtns()))));
}
/* ---------- 원고: 글 하나 또는 화 하나 ---------- */
function wrPage(c,ep,i){
  const w=wrNow(),page=h('div',{class:'wrpage'});
  if(ep){
    const prev=S.episodes[i-1],next=S.episodes[i+1],old=prev?prev.cardIds.map(cardById).filter(x=>x&&(x.text||'').trim()).map(x=>x.text.trim()).join('\n\n'):'';
    if(prev||next)page.append(h('div',{class:'wrnav'+(old?'':' bare')},wrBtn([dotIcon(null,'left'),dotNum(Math.max(i,1))],()=>wrOpenEp(i-1),{'aria-label':`앞 화 · ${i}화`,class:'wrflat'+(prev?'':' gone'),disabled:!prev}),
      old?dotBtn('up',w.old?`${i}화 접기`:`${i}화 이어 보기`,()=>{w.old=!w.old;renderAll();const o=document.querySelector('.wrold');if(o)o.scrollIntoView({block:'end'})},{class:'wrflat','aria-expanded':String(!!w.old)}):null,
      wrBtn([dotNum(i+2),dotIcon(null,'right')],()=>wrOpenEp(i+1),{'aria-label':`다음 화 · ${i+2}화`,class:'wrflat'+(next?'':' gone'),disabled:!next})));
    if(w.old&&old)page.append(h('div',{class:'wrold'},old));
    page.append(h('input',{class:'wrtitle',value:ep.title||'',placeholder:' ','data-tip':ep.title?null:`${i+1}화 제목`,onkeydown:e=>wrKey(e,e.currentTarget),'aria-label':`${i+1}화 제목`,oninput:e=>edit(()=>{const x=S.episodes.find(y=>y.id===w.ep);if(x)x.title=e.target.value})}));
    const cs=ep.cardIds.map(cardById).filter(Boolean);cs.forEach(x=>page.append(wrTa(x,'')));page.append(wrTa(null,'다음 장면'));page.classList.add('wrscenes');
    if(!wrRO())page.append(dotBtn('back','기다리는 글로',()=>wrOut([wrNow().id]),{class:'wrflat wrout','data-td':'이 장면을 화에서 빼 두어요. 글은 그대로 남아요'}));
  }else page.append(wrTa(c||null,'새 글'));
  WRMX={m:new DotMatrix(c&&!ep?25:17,130,false)};
  return h('div',{class:'wrtwo'},h('div',{class:'dscrim',onclick:()=>dotSide(false)}),h('aside',{class:'wrside up'},wrNum(),h('div',{class:'wrlist'}),h('div',{class:'wracts'})),
    wrPaperDrop(h('section',{class:'wrpaper'},h('div',{class:'wrscr',onscroll:wrOutAt,onclick:e=>{if(e.target.matches('.wrscr,.wrpage')){const t=wrTas().pop();t.focus();t.setSelectionRange(t.value.length,t.value.length)}}},page),h('div',{class:'wrfoot',onclick:e=>{const t=e.target.closest('[data-ent]');if(t)wwOpen({ent:t.dataset.ent})}}))));      // 아래 줄의 이름을 누르면 옆에 그 위키 · 글 아래 빈 곳을 눌러도 이어 쓰기
}
/* ---------- 집필실 설정: 고르는 대로 뒤 화면이 바로 바뀜 ---------- */
function dotSetup(btn){
  const box=h('div',{class:'dset'}),d=dotLS(),base=S.settings.font||DEF_FONT;
  const use=o=>{dotSet(o);dotRepaint();draw()};
  const row=(l,...c)=>h('div',{class:'dsrow',role:'group','aria-label':l},h('span',{},l),h('div',{},...c));
  const size=(l,now,to)=>{const b=(k,t,n)=>h('button',{type:'button',class:'wrb wrdot','aria-label':`${l} ${t}`,disabled:!to(n),onclick:()=>use(to(n))},dotIcon(null,k));return row(l,b('minus','작게',now-1),h('b',{},dotNum(now)),b('plus','크게',now+1))};
  const wsize=(l,k)=>size(l,wrFs(k),n=>n>=14&&n<=48&&{[k]:n});
  const pick=(l,k,now,L,to)=>row(l,h('span',{class:'dsseg in'},...L.map(([v,n,pic])=>h('button',{type:'button',class:'wrb','aria-label':n,'data-tip':pic?n:null,'aria-pressed':String(v===now),onclick:()=>use(to?to(v):{[k]:v})},pic||n))));
  const pv=(f,sq)=>{const cs=[...Array(81).keys()].map(i=>[i%9-4,(i/9|0)-4]).filter(([x,y])=>Math.hypot(x,y)<4.5),on=new Set(f?cs.map(p=>[f(p[0],p[1]),p]).sort((a,b)=>a[0]-b[0]).slice(0,34).map(x=>x[1].join()):cs.map(String)),path=t=>cs.filter(p=>on.has(p.join())===t).map(([x,y])=>`M${x+4.5} ${y+4.5}h.01`).join('');
    const e=h('span',{class:'dgl dspv'+(sq?' '+sq:''),'aria-hidden':'true'});e.innerHTML=`<svg viewBox="0 0 9 9"><path class="off" d="${path(false)}"/><path d="${path(true)}"/></svg>`;return e};
  let more=false,tab=dotSetup.tab||'text';const fonts=[['','앱과 같게'],['base','기본'],['sans','고딕'],['serif','명조'],...fontLabels().map(([id,n])=>['u:'+id,n])],fam=v=>v?`font-family:${famCss(v==='base'?'':v)}`:null;      // 글꼴 이름은 제 글꼴로
  const draw=()=>{
    const at=document.activeElement,key=box.contains(at)?at.getAttribute('aria-label')||at.textContent:null,wide=matchMedia('(hover:hover) and (pointer:fine)').matches;if(tab==='side'&&!wide)tab='text';const auto=dotAuto();
    const page={text:()=>[
      wsize('첫 화면','hs'),wsize('원고','fs'),size('단추 · 목록',d.ui||base,n=>n>=12&&n<=18&&{ui:n}),
      pick('줄 간격','lh',d.lh||'1.95',[['1.65','좁게'],['1.95','보통'],['2.3','넓게']]),
      row('글꼴',h('button',{type:'button',class:'wrb dsfont','aria-label':'글꼴 고르기','aria-expanded':String(more),style:fam(d.ff||''),onclick:()=>{more=!more;draw()}},(fonts.find(x=>x[0]===(d.ff||''))||fonts[0])[1],dotIcon(null,more?'up':'down'))),
      more?h('div',{class:'dsfonts in',role:'group','aria-label':'글꼴'},...fonts.map(([v,n])=>h('button',{type:'button',class:'wrb','aria-pressed':String(v===(d.ff||'')),style:fam(v),onclick:()=>{more=false;use({ff:v})}},n))):null,
      isTablet()?pick('화면 키보드','kbd',d.kbd||'',[['','붙임'],['split','나눔']]):null,
      isTablet()&&d.kbd==='split'?pick('가로일 때 글 자리','spv',d.spv||'',[['','위에 넓게'],['mid','가운데에']]):null,
      ...(isTablet()&&d.kbd==='split'&&d.spv==='mid'?[row('오른쪽 위 위젯'),h('div',{class:'dsfonts in',role:'group','aria-label':'오른쪽 위 위젯'},...[['off','없음'],...WG].map(([k,n])=>h('button',{type:'button',class:'wrb','aria-pressed':String((d.spg||'sheet')===k),onclick:()=>{use({spg:k});wsSide(document.querySelector('.wrv'))}},n)))]:[]),
      isTablet()&&d.kbd==='split'?h('p',{class:'dsnote'},'글 칸을 누르면 글이 나눈 키보드를 피해 자리를 바꿔요. 키보드와 높이가 어긋나면 점선을 끌어 맞춰요. 따로 연결한 키보드를 쓸 때는 붙임으로 두세요'):null,
      wrBtn('글자 처음대로',()=>use({fs:null,hs:null,ui:null,lh:null,ff:null}),{class:'wrflat'})],
    dot:()=>[
      pick('모양','sq',d.sq||'',[['','동그라미',pv(null,'rnd')],['1','네모',pv(null,'sqr')]]),
      pick('차오르기','fill',dotFillKey(),Object.entries(DOT_FILL).map(([k,[n,f]])=>[k,n,pv(f)])),
      pick('목표 넘김','over',d.over||'',[['','다른 색으로'],['off','끄기']])],
    move:()=>[
      pick('글 바꿀 때','swap',d.swap||'dot',SWAP.map(([k,n])=>[k,n])),
      pick('새 글','fresh',d.fresh||'tide',SWAP.map(([k,n])=>[k,k==='dot'?'쏟아지기':n])),
      pick('« 로 뺄 때','suck',d.suck==='off'?'off':'',[['','빨려 들기'],['off','끄기']]),
      pick('목표 채움','cheer',d.cheer==='off'?'off':'',[['','알려 주기'],['off','끄기']])],
    side:()=>[
      h('div',{class:'dsfonts in',role:'group','aria-label':'보일 위젯'},...WG.map(([k,n])=>h('button',{type:'button',class:'wrb','aria-pressed':String(wgOn(k)),onclick:()=>{use({[k]:wgOn(k)?'off':'on'});wsSide(document.querySelector('.wrv'));requestAnimationFrame(()=>{if(wgOn(k)&&!wsPlace())toast('자리가 모자라 겹쳐요 · 다른 위젯을 꺼 주세요')})}},n))),
      pick('끌 때','snap',d.snap==='off'?'off':'',[['','딱 맞추기'],['off','자유롭게']]),
      h('p',{class:'dsnote'},'위젯을 끌면 글 양옆의 빈 자리에서 옮겨요. 딱 맞추기여도 Option(Alt)을 누르고 끌면 자유롭게 놓여요. 창이 넓을 때만 나와요'),
      d.wpos?wrBtn('위젯 자리 처음대로',()=>{use({wpos:null});wsPlace()},{class:'wrflat'}):null],
    color:()=>[
      h('h3',{},'질감'),
      h('div',{class:'dstex',role:'group','aria-label':'질감'},...TEX.map(([k,n])=>h('button',{type:'button',class:'dsc','aria-label':n,'aria-pressed':String(texPick()===k),onclick:()=>use({tex:k})},h('i',{'data-t':k||texNow(),style:(k||texNow())==='paper'?`background-image:${texTile(document.documentElement.style.colorScheme==='dark')}`:null},k?null:dotIcon(null,'set')),h('small',{},n)))),
      pick('밝기','ca',auto?1:0,[[1,'기기에 맞춰'],[0,'직접 고르기']],v=>v?{ca:1,[dotDark(dotColor())?'cn':'cd']:dotColor()}:{ca:0,c:dotColor()}),
      ...[false,true].flatMap(dark=>[h('h3',{},(dark?'어두운 색':'밝은 색'),auto?h('small',{},dark?'기기가 어두울 때':'기기가 밝을 때'):null),
        h('div',{class:'dscol',role:'group','aria-label':dark?'어두운 색':'밝은 색'},...DOT_COL.filter(x=>dotDark(x[0])===dark).map(([k,n,a,b])=>h('button',{type:'button',class:'dsc','aria-label':n,'aria-pressed':String((auto?dotPair(dark):dotColor())===k),onclick:()=>use(auto?{ca:1,[dark?'cn':'cd']:k}:{ca:0,c:k})},h('i',{style:`background:${a};color:${b}`},dotIcon(null,'pen')),h('small',{},n))))])]};
    const tabs=[['text','글자','gaL'],['color','색 · 질감','eye'],['dot','도트','all'],['move','움직임','hour'],wide?['side','위젯','cols']:null].filter(Boolean);
    box.replaceChildren(h('header',{},h('b',{},'집필실 설정'),dotBtn('x','설정 닫기',()=>{closePop();btn.focus()},{class:'wrflat'})),
      h('nav',{role:'tablist','aria-label':'설정 갈래'},...tabs.map(([k,n,ic])=>wrBtn([dotIcon(null,ic),n],()=>{tab=dotSetup.tab=k;draw();box.lastChild.scrollTop=0},{role:'tab','aria-selected':String(k===tab)}))),
      h('div',{class:'dsbody',role:'tabpanel','aria-label':tabs.find(t=>t[0]===tab)[1]},...page[tab]().filter(Boolean)));
    if(key){const b=[...box.querySelectorAll('button')].find(x=>(x.getAttribute('aria-label')||x.textContent)===key);if(b)b.focus()}
  };
  draw();popMenu(btn,[{node:box}]);if(box.parentNode){box.parentNode.classList.add('dpop');box.parentNode.removeAttribute('style');box.parentNode.setAttribute('role','dialog');box.parentNode.setAttribute('aria-label','집필실 설정')}
}
const DOT_TABS=[['home','첫 화면','pen'],['board','화별','cols'],['who','인물','man']];
function wrHead(w){
  const set=h('button',{class:'wrb wrdot',type:'button','data-pop':'1','aria-label':'집필실 설정','data-tip':'집필실 설정','data-td':'글자 · 도트 모양 · 색',onclick:()=>dotSetup(set)},dotIcon(null,'set')),now=w.v||'home';
  const back={home:'첫 화면으로',board:'화별 화면으로',who:'인물 화면으로',works:'첫 화면으로'}[now];
  return h('header',{class:'wrtop'},h('div',{},w.page?dotBtn('left',back,wrBack):w.v==='works'?dotBtn('left',back,()=>wrGo({v:null})):null,dotBrand()),
    h('nav',{class:'wrtabs dtabs in','aria-label':'집필실 화면'},...DOT_TABS.map(([k,l,ic])=>dotBtn(ic,l,()=>wrGo({page:false,id:null,ep:null,v:k}),{class:'wrtab','data-v':k,'aria-pressed':String(now===k)}))),
    h('div',{},w.page?dotBtn('text','장면',()=>dotSide(true),{class:'dside'}):null,dotBtn('eye','둘러보기',wrLook,{class:'dlook','aria-pressed':String(wrRO()),'data-td':wrRO()?'누르면 다시 쓸 수 있어요':'글이 바뀌지 않게 잠그고 읽기만 해요'}),dotBtn('find','찾기',openSearch,{class:'dfind','data-tk':keyText('⌘F')}),set,dotBtn('exit','집필실 끝내기',()=>morph(dotExit),{class:'dexit'})));
}
function dotTabMove(v,was,now){      // 탭을 옮기면 눌린 자리가 앞 탭에서 미끄러져 옴
  const a=v.querySelector(`.dtabs [data-v="${was}"]`),b=v.querySelector(`.dtabs [data-v="${now}"]`);if(!a||!b||was===now||calmMotion())return;
  b.animate([{transform:`translateX(${a.offsetLeft-b.offsetLeft}px) scaleX(${a.offsetWidth/b.offsetWidth})`,color:'transparent'},{transform:'none'}],{duration:260,easing:'cubic-bezier(.23,1,.32,1)'});
}
const dotSide=on=>{const v=document.querySelector('.wrv.page');if(v)v.classList.toggle('side',on)};      // 폰: 장면 목록은 아래에서 올라오는 판
function renderWrite(m){
  const w=wrNow();let c=w.id&&cardById(w.id);if(!c)w.id=null;
  if(w.v==='home')w.v=null;
  w.put=false;if(w.sel&&(w.page||wrSelAt()!==w.selAt))w.sel=null;
  if(c){const e=episodeOf(c.id);if(e&&!w.page){c=null;w.id=null}else w.ep=e?e.ep.id:null}      // 첫 화면에서 화에 놓았으면 칸을 비우고 새로
  const i=w.page?S.episodes.findIndex(e=>e.id===w.ep):-1,ep=S.episodes[i];if(!ep)w.ep=null;
  setTools();
  const v=h('div',{class:'wrv'+(wrRO()?' ro':'')+(w.page?' page':w.v?' v-'+w.v:''),onkeydown:e=>{if(e.key==='Escape'&&(w.put||w.sel)){e.stopPropagation();if(w.put)wrPut(false);else wrSelOn(false)}},onpointermove:e=>{if(e.pointerType==='mouse'&&Math.abs(e.movementX)+Math.abs(e.movementY)>2)v.classList.remove('typing')}},wrHead(w),w.page?wrPage(c,ep,i):w.v==='board'?dotBoard():w.v==='who'?dotPeople():w.v==='works'?dotWorks():wrHome(c));
  if(w.sel&&(!w.v||w.v==='board')){v.classList.add('picking');v.append(wrSelBar())}
  if(dotSpOn()){v.append(dotSpBar());setTimeout(dotFit,0)}m.append(v);wsSide(v);wrLock(v);wrSelShow();if(w.page)wrBackTo();dotTabMove(v,w._v||'home',w.v||'home');w._v=w.v;
  if(!w.page&&w.v==='works'){w.go=false;w.keep=null;return}
  if(!w.page&&(w.v==='board'||w.v==='who')){w.go=false;w.keep=null;fitAll(v);(w.v==='board'?dotBoardOn:dotPeopleOn)(v);return}
  wrList();wrFoot();wrDial();fitAll(v);
  const go=w.go,foc=w.foc,k=go?null:w.keep,q=s=>v.querySelector(s),scr=q('.wrscr')||v,eps=q('.wreps');w.go=w.foc=false;w.keep=null;      // k: 다시 그리기 전에 쓰던 자리
  const at=id=>wrTas().find(t=>t.dataset.id===(id||''))||wrTas().pop();
  if(eps){const on=q('.wrep.cur')||q('.wrgrp.here');eps.scrollLeft=k&&k.eps!=null?k.eps:on?on.offsetLeft-eps.offsetLeft-Math.max(16,Math.min(eps.clientWidth/3,eps.clientWidth-on.offsetWidth-16)):0}
  if(wrRO()){if(!k)scr.scrollTop=0}
  else if(!k){const t=at(w.id);if(foc||!matchMedia('(pointer: coarse)').matches||!w.page&&w.id&&!wrPhone())t.focus({preventScroll:!w.page});t.setSelectionRange(t.value.length,t.value.length);if(w.page)t.scrollIntoView({block:t.offsetHeight>scr.clientHeight?'end':'nearest'});const on=q('.wrrow.on');if(on)on.scrollIntoView({block:'center'})}
  else if(k.foc){const t=at(k.id);t.focus({preventScroll:true});t.setSelectionRange(k.a,k.b)}
  else{const t=at(w.id);t.setSelectionRange(t.value.length,t.value.length)}
  if(k){const cs=q('.wrcards');if(cs)cs.scrollTo(k.cx,k.cy);const r=q('.wrrows');if(r)r.scrollTop=k.rows;if(k.at===(!!w.page&&(w.ep||w.id)))scr.scrollTop=k.top}
  onMidClear(()=>{wkFlushNow();
    const a=document.activeElement,foc=!!(a&&a.matches('.wrta')),rows=q('.wrrows'),cs=q('.wrcards');
    w.keep=UI.mode==='write'?{foc,id:foc?a.dataset.id:null,a:foc?a.selectionStart:0,b:foc?a.selectionEnd:0,top:scr.scrollTop,rows:rows?rows.scrollTop:0,cx:cs?cs.scrollLeft:0,cy:cs?cs.scrollTop:0,eps:eps?eps.scrollLeft:null,at:!!w._page&&(w._ep||w._id)}:null;
    if(UI.mode!=='write'){WRMX=null;wrTas().forEach(t=>{if(t.dataset.id&&!t.value.trim())dropIfEmpty(t.dataset.id)})}
  });
  Object.assign(w,{_page:w.page,_ep:w.ep,_id:w.id});      // 지금 그린 화면 (다시 그릴 때 같은 글이면 스크롤을 지킴)
}
/* 높이를 글에 맞춰 둔 칸은 폭이나 글꼴이 바뀌면 다시 잼 (아이패드를 돌리거나 글꼴이 늦게 오면 글이 칸 밖으로 나갔음) */
const wrRefit=()=>{if(UI.mode==='write'){fitAll(document.querySelector('.wrv'));wrMark()}};
addEventListener('resize',wrRefit);if(document.fonts)document.fonts.addEventListener('loadingdone',wrRefit);
registerMidView({id:'write',order:1,match:()=>UI.mode==='write',appClass:()=>'m-write',render:renderWrite});      // 집필실
