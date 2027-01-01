/* ============ 집필실: 쓰는 데만 쓰는 화면 (맨 위 연필 · 메뉴 → 집필실) ============
   포스트잇 모드처럼 들어가고 나오는 모드. 같은 작품 · 같은 카드를 그대로 씀 (따로 저장하는 자료 없음)
   - 첫 화면: 쓰는 판 · 오늘 쓴 글자 · 기다리는 글 · 화 띠  /  원고: 글 하나 또는 화 하나  /  화별 · 인물: features/dotViews.js
   - 폰 · 아이패드도 같은 화면 (폭에 맞춰 CSS 로 바뀜)
   - 쓰는 칸은 하나: 떠오른 대로 쓰면 첫 줄부터 모두 원고 (제목 · 메모 칸을 따로 묻지 않음)
   - 글자 크기 · 글꼴 · 줄 간격 · 색은 이 기기에만, 하루 목표는 모든 기기가 같이 (오른쪽 위 톱니)
   - 빈 칸에 첫 글자를 쓸 때 카드가 생김 → 빈 카드가 남지 않음
   - 글 칸은 카드를 붙잡고 있지 않고 쓸 때마다 id 로 찾음 (동기화 · 되돌리기 뒤에는 카드 객체가 바뀜) */
const DOT_COL=[['beige','베이지','#efe7d9','#b05a28'],['sage','세이지','#dfe5e1','#f26a2e'],['snow','눈','#e6eaf0','#2f5fd0'],['nord','노드','#2e3440','#88c0d0'],['night','밤','#171b19','#ff7a3d'],['ocean','바다','#0f1f2b','#4fb3d9'],['dracula','드라큘라','#150d18','#f0626b']];      // 색 값은 styles/write.css
const DOT_THEME={beige:'cotori',sage:'light',snow:'snow',nord:'nord',night:'dark',ocean:'ocean',dracula:'dracula'};
/* 켜짐 · 색은 이 기기에만 (맥에서 켰다고 폰까지 바뀌지 않게) */
let DOT=null;
const dotLS=()=>{if(!DOT){try{DOT=JSON.parse(localStorage.getItem('sl-dot'))}catch(e){}DOT=DOT&&typeof DOT==='object'?DOT:{};if(DOT.open)DOT.on=DOT.open==='write'}return DOT};      // open: 앱을 열 때 나올 화면 (없으면 마지막에 쓰던 화면)
const dotSet=o=>{Object.assign(dotLS(),o);try{localStorage.setItem('sl-dot',JSON.stringify(DOT))}catch(e){}};
const dotOn=()=>!!dotLS().on;
const DOT_OPEN=[['','마지막에 쓰던 화면'],['story','일반'],['write','집필실']];
function dotColor(){      // 고른 적이 없으면 지금 쓰는 테마에 가까운 색으로
  const c=dotLS().c;if(DOT_THEME[c])return c;
  const t=themeNow(),now=t==='auto'&&AUTO_DARK.matches?AUTO_NIGHT:t;
  return Object.keys(DOT_THEME).find(k=>DOT_THEME[k]===now)||'beige';
}
function dotEnter(){
  closePop();if(PHONE){const pref=phPref.get();phoneStop();phPref.set(pref);document.getElementById('tophone')?.remove()}      // 폰 화면에서 들어옴: 고른 화면 설정은 그대로
  dotSet({on:true});UI.peek=null;UI.wr=null;goMode('write');
}
const dotExit=()=>goMode('story');
function dotGone(){if(!dotLS().on)return;dotSet({on:false});document.documentElement.classList.remove('dotkb');if(!PHONE)setTimeout(phoneMaybeStart,0)}      // 어디로 나가든 (찾기 · 바로가기도): 모드를 끄고 폰이면 폰 화면으로

/* 집필실에서만 쓰는 글자: 값이 없으면 앱 설정을 따름 (styles/write.css) */
function dotType(r){
  const d=dotLS(),on=UI.mode==='write',set=(k,v)=>v&&on?r.style.setProperty(k,v):r.style.removeProperty(k);
  set('--w-fs',d.fs?d.fs+'px':'');set('--w-lh',d.lh||'');set('--w-ff',d.ff?famCss(d.ff==='base'?'':d.ff):'');
}
const dayGoal=()=>UIP.dayGoal!=null?UIP.dayGoal:epGoal()||2000;      // 하루 목표 (정한 적이 없으면 한 화 목표)

/* 둘러보기: 읽고 옮겨 다니기만 함. 쓰는 칸은 잠그고 고치는 단추는 감춤 (styles/write.css 의 .ro) · 이 기기에만 */
const wrRO=()=>UI.mode==='write'&&!!dotLS().ro;
const wrNo=()=>wrRO()&&(toast('둘러보는 중이에요 · 위의 눈 단추를 누르면 다시 쓸 수 있어요'),true);
function wrLock(v){
  if(!wrRO()||!v)return;v.querySelectorAll('textarea,.wrtitle').forEach(t=>{t.readOnly=true});v.querySelectorAll('[contenteditable]').forEach(t=>t.setAttribute('contenteditable','false'));v.querySelectorAll('.dpname,.dpface').forEach(b=>{b.disabled=true});
}
function wrLook(){const w=wrNow(),on=!dotLS().ro;wkFlushNow();dotSet({ro:on});if(on&&!w.page)w.id=null;w.go=!w.page;renderAll();toast(on?'둘러보기 — 눌러도 글이 바뀌지 않아요':'이제 쓸 수 있어요')}
const wrNow=()=>UI.wr||(UI.wr={id:null,ep:null});      // id 쓰는 카드(없으면 빈 칸) · ep 보고 있는 화 · page 원고 화면 · v 탭(없으면 첫 화면 · board · who · works 작품 고르기) · who 골라 볼 인물 · p 인물 화면의 인물 · tab 목록 탭 · old 앞 화 이어 보기 · go 열면서 글 끝으로 · kind 새 카드 분류 · put 놓을 화를 고르는 중 · foc 터치 기기라도 커서를 넣음 (새 글 · 키보드로 넘길 때)
const wrFirst=c=>((c.text||'').trim().split('\n')[0]||'빈 글').slice(0,80);
const wrN=t=>(t||'').replace(/\s/g,'').length,wrLen=t=>wrN(t).toLocaleString()+'자';
const wrWait=()=>S.cards.filter(c=>!c.discarded&&!c.filed&&!episodeOf(c.id)).sort((a,b)=>(b.updated||b.created||0)-(a.updated||a.created||0));      // 화에 안 놓은 글 (보관 칸에 든 것도) · 최근에 고친 것부터
const wrKind=()=>{const k=S.kinds.find(x=>x.id===wrNow().kind)||S.kinds.find(x=>kindDest(x)==='draft')||S.kinds[0];return k.id};
const wrGo=o=>{Object.assign(wrNow(),{old:false,go:true,put:false,foc:false},o);renderAll()};
const wrMorph=(e,fn)=>{const el=e.currentTarget;morph(fn,()=>el,()=>document.querySelector('.wrpaper'))};      // 누른 카드가 원고가 됨
function wrBack(){const w=wrNow(),i=S.episodes.findIndex(e=>e.id===w.ep),id=w.id;morph(()=>wrGo({page:false,id:null,ep:null}),()=>document.querySelector('.wrpaper'),()=>i>=0?document.querySelectorAll('.wreps .wrep')[i]:document.querySelector(`.wrcards [data-id="${id}"]`))}      // 원고가 제 화 · 제 카드로 돌아감
function wrOpen(id){const e=episodeOf(id);wrGo({id,ep:e?e.ep.id:null,page:true})}
function wrBlank(kind){      // 새 글: 원고 화면이면 그 크기 그대로 (화에서는 다음 장면), 아니면 첫 화면의 빈 칸
  if(wrNo())return;const w=wrNow();if(w.page&&w.ep){w.kind=kind||null;return wrScene()}
  wrGo({id:null,ep:null,page:!!w.page,v:w.page?w.v:null,kind:kind||null,foc:true});
}
function wrOpenEp(i,foc){const ep=S.episodes[i];if(ep)wrGo({id:ep.cardIds.filter(cardById).pop()||null,ep:ep.id,page:true,tab:null,foc:!!foc})}
const wrTas=()=>[...document.querySelectorAll('#mid .wrta')];

/* ---------- 도트 그림: 숫자가 점으로 채워짐 ---------- */
const DOT_NUM=['01110100011000110001100011000101110','00100011000010000100001000010001110','01110100010000100010001000100011111','11111000100010000010000011000101110','00010001100101010010111110001000010','11111100001111000001000011000101110','00110010001000011110100011000101110','11111000010001000100010000100001000','01110100011000101110100011000101110','01110100011000101111000010001001100'];      // 5×7
/* 하루 목표만큼 원이 차오르는 차례: 점마다 값을 매겨 작은 것부터 채움 (x · y 는 가운데에서 잰 자리) */
const DOT_RING=(x,y)=>Math.round(Math.hypot(x,y))*10,DOT_TURN=(x,y)=>(Math.atan2(y,x)+Math.PI*2.5+1e-6)%(Math.PI*2);      // 몇째 고리 · 맨 위에서 시계 방향으로
const DOT_FILL={up:['아래부터',(x,y)=>x-y*100],down:['위부터',(x,y)=>x+y*100],out:['바깥부터',(x,y)=>DOT_TURN(x,y)-DOT_RING(x,y)],in:['안쪽부터',(x,y)=>DOT_TURN(x,y)+DOT_RING(x,y)],rand:['여기저기',(x,y)=>{const s=Math.sin(x*12.9898+y*78.233)*43758.5453;return s-Math.floor(s)}]};      // 여기저기: 자리마다 늘 같은 값이라 쓰는 동안 점이 뛰어다니지 않음
const dotFillKey=()=>DOT_FILL[dotLS().fill]?dotLS().fill:'up';
class DotMatrix{
  constructor(n,px,round){
    const q=Math.max(2,devicePixelRatio);this.n=n;this.px=px;this.el=h('canvas',{class:'dmx','aria-hidden':'true',width:px*q,height:px*q,style:`--px:${px}px`});this.el._m=this;this.g=this.el.getContext('2d');this.g.scale(q,q);
    this.v=new Float32Array(n*n);this.to=new Float32Array(n*n);this.acc=new Uint8Array(n*n);this.raf=0;
    const m=(n-1)/2;this.cells=[...this.v.keys()].filter(i=>!round||Math.hypot(i%n-m,(i/n|0)-m)<=m+.45);
    this.f=new Float32Array(n*n);this.fto=new Float32Array(n*n);this.mid=m;
  }
  order(){      // 채우는 차례 (고른 방식이 바뀌면 다시)
    const k=dotFillKey(),{n,mid:m}=this;if(this.ok!==k){const w=DOT_FILL[k][1],v=new Map(this.cells.map(i=>[i,w(i%n-m,(i/n|0)-m)]));this.ok=k;this.up=[...this.cells].sort((a,b)=>v.get(a)-v.get(b))}
    return this.up;
  }
  set(num,part=0){      // 숫자 · 원을 채운 만큼(0~1)
    const t=String(num),w=t.length*6-1,n=this.n,s=Math.max(1,Math.min(2,Math.floor((n-2)/w))),x0=Math.round((n-w*s)/2),y0=Math.round((n-7*s)/2);this.to.fill(0);
    [...t].forEach((d,j)=>[...DOT_NUM[d]].forEach((on,i)=>{if(on==='1')for(let a=0;a<s;a++)for(let b=0;b<s;b++){const x=x0+(j*6+i%5)*s+b,y=y0+(i/5|0)*s+a;if(x>=0&&x<n)this.to[y*n+x]=1}}));
    const k=Math.ceil(Math.min(1,part)*this.cells.length);this.order().forEach((i,j)=>{this.fto[i]=j<k?1:0});
    this.play();
  }
  glyph(bits){      // 9×9 표식을 두 배로 가운데에
    const n=this.n,o=Math.round((n-18)/2);this.to.fill(0);
    [...bits].forEach((b,i)=>{if(b==='1')for(let y=0;y<2;y++)for(let x=0;x<2;x++){const k=(o+(i/9|0)*2+y)*n+o+(i%9)*2+x;this.to[k]=1;this.acc[k]=1}});this.play();
  }
  play(){if(!this.raf)this.raf=requestAnimationFrame(()=>this.tick())}
  tick(){
    this.raf=0;let more=false;const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
    for(const [v,to] of [[this.v,this.to],[this.f,this.fto]])this.cells.forEach(i=>{const d=to[i]-v[i];if(calm||Math.abs(d)<.01)v[i]=to[i];else{v[i]+=d*.24;more=true}});
    this.draw();if(more&&this.el.isConnected)this.raf=requestAnimationFrame(()=>this.tick());
  }
  draw(){
    const {g,n,px}=this,p=px/n,sq=dotLS().sq,cs=getComputedStyle(this.el),[off,ink,acc]=['--d-off','--ink','--d-or'].map(k=>cs.getPropertyValue(k)),dot=(i,r,c,a)=>{g.globalAlpha=a;g.fillStyle=c;const x=(i%n+.5)*p,y=((i/n|0)+.5)*p,s=p*r*.92;g.beginPath();if(sq)g.rect(x-s,y-s,s*2,s*2);else g.arc(x,y,p*r,0,7);g.fill()};
    g.clearRect(0,0,px,px);this.cells.forEach(i=>{dot(i,.25,off,1);if(this.f[i]>.01&&this.v[i]<.99)dot(i,.25+.09*this.f[i],acc,this.f[i]*.72);if(this.v[i]>.01)dot(i,.25+.17*this.v[i],this.acc[i]?acc:ink,this.v[i])});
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
/* 쓰는 글자 크기: 쓰는 칸 아래에서 바로 (누르는 동안 커서는 글에 그대로) */
const wrFs=()=>dotLS().fs||Math.round((S.settings.font||DEF_FONT)*1.429);
function wrFsBtns(){
  const b=(k,l,d)=>dotBtn(k,l,()=>{dotSet({fs:Math.max(14,Math.min(36,wrFs()+d))});applySettings();fitAll(document.querySelector('.wrv'))},{class:'wrflat wrfs',onmousedown:e=>e.preventDefault()});
  return [b('gaS','글자 작게',-1),b('gaL','글자 크게',1)];
}
let WRMX=null;      // 지금 화면의 도트 그림 {m, kind}
function wrDial(){
  if(!WRMX)return;const w=wrNow();
  if(WRMX.day){
    const n=dotToday(),g=dayGoal(),left=dotLeft(),full=!!g&&n>=g,q=WRMX.goal.querySelector('input');if(left)WRMX.m.set(Math.max(0,g-n),1-n/g);else WRMX.m.set(n,g?n/g:0);
    WRMX.cap.textContent='';WRMX.b.setAttribute('aria-label',left?'쓴 글자로 보기':'남은 글자로 보기');WRMX.b.dataset.tip=left?'남은 글자':'오늘 쓴 글자';WRMX.b.dataset.td=`누르면 ${left?'오늘 쓴':'목표까지 남은'} 글자로 바뀌어요`;
    WRMX.goal.querySelector('.wrgi').replaceChildren(dotIcon(null,full?'star':'flag'));WRMX.goal.classList.toggle('full',full);if(document.activeElement!==q)q.value=g.toLocaleString();q.style.width=Math.max(1,q.value.length)+.5+'ch';
    WRMX.goal.setAttribute('aria-label',`오늘 쓴 글자 ${n.toLocaleString()}자${!g?'':full?`, 목표 ${g.toLocaleString()}자를 채웠어요`:`, 목표 ${g.toLocaleString()}자`}`)}
  else{const i=S.episodes.findIndex(e=>e.id===w.ep),c=w.id&&cardById(w.id);WRMX.m.set(i>=0?i+1:Math.min(wrN(c&&c.text),9999))}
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
  const w=wrNow(),n=wrN(ta.value);let c=cardById(ta.dataset.id);w.add=(w.add||0)+n-ta._n;ta._n=n;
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
  const row=document.querySelector(`.wrrow[data-id="${c.id}"]`);if(row){row.firstChild.textContent=wrFirst(c);row.lastChild.textContent=wrLen(c.text)}
}
const wrWho=cs=>{const who=[...new Set(cs.flatMap(eff))].map(charById);return h('span',{class:'wrwho'},...who.slice(0,castShown(who.length)).map(x=>h('span',{'data-ent':x.id},dotIcon(x),x.name)),castMore(who))};
const wrBtn=(t,fn,o={})=>h('button',{type:'button',...o,class:'wrb '+(o.class||''),onclick:fn},t);
/* 화에 놓기: 누르면 화 목록(첫 화면은 아래 화 띠)이 놓을 곳으로 바뀌고, 단추를 끌어 화에 바로 놓아도 됨 */
const wrSend=(t,o)=>dotBtn('put',t,()=>wrPut(!wrNow().put),{'data-td':'누른 뒤 화를 고르거나, 이 단추를 화로 끌어 놓아요',draggable:!o.disabled,'aria-pressed':String(!!wrNow().put),
  ondragstart:e=>{DRAG={id:wrNow().id};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','');setTimeout(()=>wrPut(true),0)},ondragend:()=>{const miss=DRAG;DRAG=null;dotClearHot();wrDial();if(miss)wrPut(false)},...o});
function wrPut(on){
  const w=wrNow();if(on&&(wrRO()||!(w.id&&cardById(w.id))))return;w.put=on;
  if(w.page){wrList();dotSide(on)}
  else{const s=document.querySelector('.wrstrip');s.classList.toggle('put',on);s.parentNode.classList.toggle('putting',on);s.querySelectorAll('.wrputbar').forEach(x=>x.remove());if(on){s.prepend(wrPutBar());s.scrollIntoView({block:'nearest',behavior:smoothly()})}}
  const now=document.querySelector('.wrstrip .wrgo');if(now)now.replaceChildren(dotIcon(null,on?'put':'pen'));
  document.querySelectorAll('.wrb[draggable]').forEach(b=>b.setAttribute('aria-pressed',String(on)));
}
function wrPutBar(){
  const E=S.episodes,more=wrBtn('다른 곳…',()=>msMenu(more,[wrNow().id]),{class:'wrflat','data-pop':'1',title:'보관 칸 · 위키 · 몇 화쯤'});
  const go=h('input',{class:'dbgo',inputmode:'numeric','aria-label':'놓을 화 번호를 넣고 Enter',autocomplete:'off',onkeydown:e=>{if(e.key!=='Enter'||e.isComposing)return;e.preventDefault();
    const v=parseInt(go.value,10);if(!(v>=1&&v<=E.length))return toast(`1화부터 ${E.length}화까지 있어요`);wrPutAt(v-1)}});
  return h('div',{class:'wrputbar'},h('b',{},'어느 화에 놓을까요?'),h('label',{class:'dfield in','data-tip':'화 번호를 넣고 Enter'},dotIcon(null,'find'),go),more,wrBtn('그만두기',()=>wrPut(false),{class:'wrflat'}));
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
    foot.replaceChildren(wrWho(cs),...wrFsBtns(),dotBtn('big','크게 쓰기',()=>morph(()=>wrGo({page:true}),()=>document.querySelector('.wrpad'),()=>document.querySelector('.wrpaper'))),wrSend('화에 놓기',{disabled:off}),
      dotBtn('plus','새 글',()=>wrBlank(),{class:c?'ac':'',disabled:off,'data-tk':keyText('⌘Enter')}));
    return;
  }
  const ep=S.episodes.find(e=>e.id===w.ep),cs=ep?ep.cardIds.map(cardById).filter(Boolean):c?[c]:[],n=wrN(cs.map(x=>x.text).join(''));
  foot.replaceChildren(h('span',{class:'wrbar','aria-hidden':'true'},h('i',{style:`transform:scaleX(${Math.min(1,n/(epGoal()||5000))})`})),wrWho(cs),h('b',{class:'wrcnt'},n.toLocaleString()+'자'),...wrFsBtns());
  const acts=document.querySelector('.wracts');
  if(acts)acts.replaceChildren(...[dotBtn('plus',ep?'새 장면':'새 글',()=>wrBlank(),{disabled:off&&!ep,'data-tk':keyText('⌘Enter')}),wrSend(ep?'다른 화로':'화에 놓기',{disabled:off,class:ep?'':'ac'}),ep?dotBtn('out','빼 두기',()=>unplaceCard(wrNow().id),{disabled:off}):null,
    ep?dotBtn('copy','원고 복사',()=>copyEpisodeText(S.episodes.findIndex(e=>e.id===wrNow().ep))):null,dotBtn('trash','지우기',()=>delCard(wrNow().id),{disabled:off})].filter(Boolean));
  wrMark();wwSync();
}
/* 원고 화면 왼쪽 목록: 이 화의 장면 · 화에 안 놓은 글 · 화 */
function wrList(){
  const box=document.querySelector('.wrlist');if(!box)return;wkFlushNow();
  const w=wrNow(),ep=S.episodes.find(e=>e.id===w.ep),tab=w.put?'ep':w.tab||(ep?'sc':'wait'),wait=wrWait(),max=w.max||100,list=h('div',{class:'wrrows'});
  const card=(c,fn)=>{const sh=shelfOf(c.id);list.append(h('button',{class:'wrrow',type:'button','data-id':c.id,onclick:fn},h('span',{class:'wrl'},wrFirst(c)),sh?h('small',{},sh.name):null,h('small',{},wrLen(c.text))))};
  if(tab==='sc'&&ep)ep.cardIds.map(cardById).filter(Boolean).forEach(c=>card(c,()=>{const t=wrTas().find(x=>x.dataset.id===c.id);if(!t)return;dotSide(false);t.focus({preventScroll:true});t.scrollIntoView({block:'start',behavior:smoothly()})}));
  else if(tab==='ep'){S.episodes.forEach((e,i)=>{const cs=e.cardIds.map(cardById).filter(Boolean),here=w.put&&e===ep;
    list.append(dotDrop(h('button',{class:'wrrow',type:'button','data-ep':e.id,disabled:here,onclick:()=>{if(w.put)wrPutAt(i);else wrOpenEp(i)}},h('span',{class:'wrl'},h('b',{},`${i+1}화`),' ',e.title||(cs[0]?wrFirst(cs[0]):'비어 있음')),h('small',{},here?'지금 이 화에 있어요':cs.length?wrLen(cs.map(c=>c.text).join('')):'')),i))});
    if(w.put)list.append(dotDrop(h('button',{class:'wrrow',type:'button',onclick:()=>wrPutAt(S.episodes.length)},h('span',{class:'wrl'},h('b',{},'맨 뒤에 새 화'))),S.episodes.length))}
  else if(tab!=='wiki'){
    wait.slice(0,max).forEach(c=>card(c,()=>wrOpen(c.id)));
    if(wait.length>max)list.append(wrBtn(`더 보기 (${wait.length-max})`,()=>{w.max=max+200;wrList()},{class:'wrflat'}));
  }
  box.classList.toggle('put',!!w.put);
  box.classList.toggle('wiki',tab==='wiki');
  box.replaceChildren(w.put?wrPutBar():h('div',{class:'wrtabs in',role:'group','aria-label':'목록 고르기'},...[ep?['sc','장면','text']:null,['wait','기다리는 글','hour'],['ep','화','cells'],['wiki','위키','wiki']].filter(Boolean).map(([k,l,ic])=>dotBtn(ic,l,()=>{w.tab=k;w.wk=null;wrList();const on=document.querySelector('.wrrow.on');if(on)on.scrollIntoView({block:'center'})},{class:'wrtab','aria-pressed':String(tab===k)}))),...(tab==='wiki'?wwList():[list]));
  wrLock(box);wrMark();if(w.put){const on=list.querySelector('.on')||list.children[dotCur()];if(on)on.scrollIntoView({block:'center'})}
}
function wrMark(){
  const w=wrNow();document.querySelectorAll('.wrrow').forEach(b=>{const on=b.dataset.ep?b.dataset.ep===w.ep:b.dataset.id===w.id;b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')});
  const tas=wrTas();tas.forEach(t=>t.classList.toggle('now',tas.length>1&&!!w.id&&t.dataset.id===w.id));      // 한 화에 여러 장면이면 지금 장면에 줄 (지우기 · 빼기가 어느 것인지)
}

/* ---------- 첫 화면 ---------- */
const dotWait=n=>h('b',{class:'dwait','data-tip':'기다리는 글','data-td':'아직 화에 놓지 않은 글이에요. 끌어서 화에 놓아요','aria-label':`기다리는 글 ${n}`,role:'img'},dotIcon(null,'hour'),String(n));
function wrHome(c){
  const w=wrNow(),wait=wrWait().filter(x=>x!==c),shown=w.all||wrRO()?wait.slice(0,w.max||100):wait.slice(0,4),cap=h('span',{class:'wrhint'}),day=Repo.feedback?wlDays(1)[0].n:0;
  w.add=0;WRMX={m:new DotMatrix(29,262,true),day:true,base:day,cap,b:h('button',{class:'dmb',type:'button',onclick:()=>{dotSet({view:dotLS().view==='left'?'':'left'});wrDial()}}),goal:dotGoal()};WRMX.b.append(WRMX.m.el);
  const cards=shown.map(x=>dotCard(x,false,wrRO()?null:()=>wrGo({id:x.id,page:false}))),cur=dotCur();
  const strip=h('div',{class:'wreps'},...S.episodes.map((e,i)=>{const n=e.cardIds.filter(cardById).length;
    return dotDrop(h('button',{class:'wrep'+(i===cur?' cur':''),type:'button','aria-label':`${i+1}화 ${e.title||''} 장면 ${n}개 열기`,onclick:ev=>{if(wrNow().put)wrPutAt(i);else wrMorph(ev,()=>wrOpenEp(i))}},h('b',{},String(i+1),h('small',{},'화')),i===cur?h('span',{class:'wrl'},e.title||'제목 없음'):null,
      i===cur?h('span',{class:'wrgo','aria-hidden':'true'},dotIcon(null,wrRO()?'eye':'pen')):h('span',{class:'wrbars','aria-hidden':'true'},...Array.from({length:Math.min(n,5)},()=>h('i')))),i)}),
    dotDrop(h('button',{class:'wrep add',type:'button',onclick:()=>{if(wrNow().put)wrPutAt(S.episodes.length);else dotNewEp()},'aria-label':'새 화','data-tip':'맨 뒤에 새 화'},dotIcon(null,'plus')),S.episodes.length));
  const pad=h('section',{class:'wrpad up'},h('div',{class:'wrwell in',onclick:e=>{if(e.target===e.currentTarget)wrTas()[0].focus()}},wrTa(c||null,'새 글')),h('div',{class:'wrfoot'}));
  return h('div',{class:'wrhome'+(w.all?' all':'')},pad,h('section',{class:'wrdial up'},WRMX.b,h('div',{class:'wrday'},cap,WRMX.goal)),
    h('div',{class:'wrlab'},dotWait(wait.length),wait.length>4&&!wrRO()?dotBtn(w.all?'up':'all',w.all?'접기':'모두 보기',()=>{w.all=!w.all;w.max=100;renderAll()},{class:'wrflat'}):null),
    h('section',{class:'wrcards'},...(cards.length?cards:[h('p',{class:'wrhint',role:'img','aria-label':'기다리는 글이 없어요'},dotIcon(null,'hour'))]),(w.all||wrRO())&&wait.length>shown.length?wrBtn(`더 보기 (${wait.length-shown.length})`,()=>{w.max=(w.max||100)+200;renderAll()}):null),
    h('section',{class:'wrstrip in','aria-label':'화'},strip));
}
/* ---------- 원고: 글 하나 또는 화 하나 ---------- */
function wrPage(c,ep,i){
  const w=wrNow(),page=h('div',{class:'wrpage'});
  if(ep){
    const prev=S.episodes[i-1],next=S.episodes[i+1],old=prev?prev.cardIds.map(cardById).filter(x=>x&&(x.text||'').trim()).map(x=>x.text.trim()).join('\n\n'):'';
    page.append(h('div',{class:'wrnav'},wrBtn([dotIcon(null,'left'),`${i}화`],()=>wrOpenEp(i-1),{class:'wrflat'+(prev?'':' gone'),disabled:!prev}),
      old?dotBtn('up',w.old?`${i}화 접기`:`${i}화 이어 보기`,()=>{w.old=!w.old;renderAll();const o=document.querySelector('.wrold');if(o)o.scrollIntoView({block:'end'})},{class:'wrflat','aria-expanded':String(!!w.old)}):null,
      wrBtn([`${i+2}화`,dotIcon(null,'right')],()=>wrOpenEp(i+1),{class:'wrflat'+(next?'':' gone'),disabled:!next})));
    if(w.old&&old)page.append(h('div',{class:'wrold'},old));
    page.append(h('input',{class:'wrtitle',value:ep.title||'',placeholder:' ','data-tip':ep.title?null:`${i+1}화 제목`,onkeydown:e=>wrKey(e,e.currentTarget),'aria-label':`${i+1}화 제목`,oninput:e=>edit(()=>{const x=S.episodes.find(y=>y.id===w.ep);if(x)x.title=e.target.value})}));
    const cs=ep.cardIds.map(cardById).filter(Boolean);cs.forEach(x=>page.append(wrTa(x,'')));page.append(wrTa(null,'다음 장면'));
  }else page.append(wrTa(c||null,'새 글'));
  WRMX={m:new DotMatrix(c&&!ep?25:17,130,false)};
  return h('div',{class:'wrtwo'},h('div',{class:'dscrim',onclick:()=>dotSide(false)}),h('aside',{class:'wrside up'},h('div',{class:'wrnum in'},WRMX.m.el),h('div',{class:'wrlist'}),h('div',{class:'wracts'})),
    h('section',{class:'wrpaper'},h('div',{class:'wrscr',onclick:e=>{if(e.target.matches('.wrscr,.wrpage')){const t=wrTas().pop();t.focus();t.setSelectionRange(t.value.length,t.value.length)}}},page),h('div',{class:'wrfoot',onclick:e=>{const t=e.target.closest('[data-ent]');if(t)wwOpen({ent:t.dataset.ent})}})));      // 아래 줄의 이름을 누르면 옆에 그 위키 · 글 아래 빈 곳을 눌러도 이어 쓰기
}
/* ---------- 집필실 설정: 고르는 대로 뒤 화면이 바로 바뀜 ---------- */
function dotSetup(btn){
  const box=h('div',{class:'dset'}),d=dotLS(),base=S.settings.font||DEF_FONT;
  const use=o=>{dotSet(o);applySettings();const v=document.querySelector('.wrv');fitAll(v);v.querySelectorAll('canvas').forEach(c=>c._m&&c._m.draw());wrDial();draw()};
  const row=(l,...c)=>h('div',{class:'dsrow',role:'group','aria-label':l},h('span',{},l),h('div',{},...c));
  const size=(l,k,now,lo,hi)=>{const b=(t,n)=>h('button',{type:'button','aria-label':`${l} ${n<now?'작게':'크게'}`,disabled:n<lo||n>hi,onclick:()=>use({[k]:n})},t);return row(l,b('−',now-1),h('b',{},now+'px'),b('＋',now+1))};
  const pick=(l,k,now,L)=>row(l,segOld(L,now,v=>use({[k]:v})));
  const draw=()=>{
    const at=document.activeElement,key=box.contains(at)?at.getAttribute('aria-label')||at.textContent:null;
    box.replaceChildren(
      size('쓰는 글자','fs',wrFs(),14,36),
      size('화면 글자','ui',d.ui||base,12,18),
      pick('줄 간격','lh',d.lh||'1.95',[['1.65','좁게'],['1.95','보통'],['2.3','넓게']]),
      pick('글꼴','ff',d.ff||'',[['','앱과 같게'],['base','기본'],['sans','고딕'],['serif','명조'],...fontLabels().map(([id,n])=>['u:'+id,n])]),
      pick('도트 모양','sq',d.sq||'',[['','동그라미'],['1','네모']]),
      pick('차오르기','fill',dotFillKey(),Object.entries(DOT_FILL).map(([k,[n]])=>[k,n])),
      row('색',...DOT_COL.map(([k,n,a,b])=>h('button',{type:'button',class:'dsc','aria-label':n,title:n,'aria-pressed':String(dotColor()===k),onclick:()=>use({c:k})},h('i',{style:`background:linear-gradient(135deg,${a} 50%,${b} 50%)`})))),
      pick('앱을 열 때','open',d.open||'',DOT_OPEN),
      h('p',{},'여기서 고른 것은 이 기기에만 저장돼요.'),
      h('button',{type:'button',class:'quiet',onclick:()=>use({fs:null,ui:null,lh:null,ff:null})},'글자 처음대로'));
    if(key){const b=[...box.querySelectorAll('button')].find(x=>(x.getAttribute('aria-label')||x.textContent)===key);if(b)b.focus()}
  };
  draw();popMenu(btn,[{title:'집필실 설정'},{node:box}]);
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
  w.put=false;
  if(c){const e=episodeOf(c.id);if(e&&!w.page){c=null;w.id=null}else w.ep=e?e.ep.id:null}      // 첫 화면에서 화에 놓았으면 칸을 비우고 새로
  const i=w.page?S.episodes.findIndex(e=>e.id===w.ep):-1,ep=S.episodes[i];if(!ep)w.ep=null;
  setTools();
  const v=h('div',{class:'wrv'+(wrRO()?' ro':'')+(w.page?' page':w.v?' v-'+w.v:''),onkeydown:e=>{if(e.key==='Escape'&&w.put){e.stopPropagation();wrPut(false)}},onpointermove:e=>{if(e.pointerType==='mouse'&&Math.abs(e.movementX)+Math.abs(e.movementY)>2)v.classList.remove('typing')}},wrHead(w),w.page?wrPage(c,ep,i):w.v==='board'?dotBoard():w.v==='who'?dotPeople():w.v==='works'?dotWorks():wrHome(c));
  m.append(v);wrLock(v);dotTabMove(v,w._v||'home',w.v||'home');w._v=w.v;
  if(!w.page&&w.v==='works'){w.go=false;w.keep=null;return}
  if(!w.page&&(w.v==='board'||w.v==='who')){w.go=false;w.keep=null;fitAll(v);(w.v==='board'?dotBoardOn:dotPeopleOn)(v);return}
  wrList();wrFoot();wrDial();fitAll(v);
  const go=w.go,foc=w.foc,k=go?null:w.keep,q=s=>v.querySelector(s),scr=q('.wrscr')||v,eps=q('.wreps');w.go=w.foc=false;w.keep=null;      // k: 다시 그리기 전에 쓰던 자리
  const at=id=>wrTas().find(t=>t.dataset.id===(id||''))||wrTas().pop();
  if(eps){const on=q('.wrep.cur');eps.scrollLeft=k&&k.eps!=null?k.eps:on?on.offsetLeft-eps.offsetLeft-eps.clientWidth/3:0}
  if(wrRO()){if(!k)scr.scrollTop=0}
  else if(!k){const t=at(w.id);if(foc||!matchMedia('(pointer: coarse)').matches||!w.page&&w.id)t.focus({preventScroll:!w.page});t.setSelectionRange(t.value.length,t.value.length);if(w.page)t.scrollIntoView({block:t.offsetHeight>scr.clientHeight?'end':'nearest'});const on=q('.wrrow.on');if(on)on.scrollIntoView({block:'center'})}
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
registerMidView({id:'write',order:1,match:()=>UI.mode==='write',appClass:()=>'m-write',render:renderWrite});      // 집필실
