/* ============ 도트 모드: 쓰는 데만 쓰는 화면 (맨 위 연필 · 메뉴 → 도트 모드) ============
   포스트잇 모드처럼 들어가고 나오는 모드. 같은 작품 · 같은 카드를 그대로 씀 (따로 저장하는 자료 없음)
   - 첫 화면: 쓰는 판 · 오늘 쓴 글자 · 기다리는 글 · 화 띠  /  원고: 글 하나 또는 화 하나  /  화별 · 인물: features/dotViews.js
   - 폰 · 아이패드도 같은 화면 (폭에 맞춰 CSS 로 바뀜)
   - 쓰는 칸은 하나: 떠오른 대로 쓰면 첫 줄부터 모두 원고 (제목 · 메모 칸을 따로 묻지 않음)
   - 빈 칸에 첫 글자를 쓸 때 카드가 생김 → 빈 카드가 남지 않음
   - 글 칸은 카드를 붙잡고 있지 않고 쓸 때마다 id 로 찾음 (동기화 · 되돌리기 뒤에는 카드 객체가 바뀜) */
const DOT_COL=[['beige','베이지','#efe7d9','#b05a28'],['sage','세이지','#dfe5e1','#f26a2e'],['snow','눈','#e6eaf0','#2f5fd0'],['nord','노드','#2e3440','#88c0d0'],['night','밤','#171b19','#ff7a3d'],['ocean','바다','#0f1f2b','#4fb3d9'],['dracula','드라큘라','#150d18','#f0626b']];      // 색 값은 styles/write.css
const DOT_THEME={beige:'cotori',sage:'light',snow:'snow',nord:'nord',night:'dark',ocean:'ocean',dracula:'dracula'};
/* 켜짐 · 색은 이 기기에만 (맥에서 켰다고 폰까지 바뀌지 않게) */
let DOT=null;
const dotLS=()=>{if(!DOT){try{DOT=JSON.parse(localStorage.getItem('sl-dot'))}catch(e){}DOT=DOT&&typeof DOT==='object'?DOT:{}}return DOT};
const dotSet=o=>{Object.assign(dotLS(),o);try{localStorage.setItem('sl-dot',JSON.stringify(DOT))}catch(e){}};
const dotOn=()=>!!dotLS().on;
function dotColor(){      // 고른 적이 없으면 지금 쓰는 테마에 가까운 색으로
  const c=dotLS().c;if(DOT_THEME[c])return c;
  const t=S.settings.theme,near=Object.keys(DOT_THEME).find(k=>DOT_THEME[k]===t);
  return near||(DARK_THEMES.has(t)||(!t||t==='auto')&&AUTO_DARK.matches?'nord':'beige');
}
function dotEnter(){
  closePop();if(PHONE){const pref=phPref.get();phoneStop();phPref.set(pref);document.getElementById('tophone')?.remove()}      // 폰 화면에서 들어옴: 고른 화면 설정은 그대로
  dotSet({on:true});UI.peek=null;UI.wr=null;goMode('write');
}
const dotExit=()=>goMode('story');
function dotGone(){if(!dotLS().on)return;dotSet({on:false});document.documentElement.classList.remove('dotkb');if(!PHONE)setTimeout(phoneMaybeStart,0)}      // 어디로 나가든 (찾기 · 바로가기도): 모드를 끄고 폰이면 폰 화면으로

const wrNow=()=>UI.wr||(UI.wr={id:null,ep:null});      // id 쓰는 카드(없으면 빈 칸) · ep 보고 있는 화 · page 원고 화면 · v 탭(없으면 첫 화면 · board · who) · who 골라 볼 인물 · p 인물 화면의 인물 · tab 목록 탭 · old 앞 화 이어 보기 · go 열면서 글 끝으로 · kind 새 카드 분류
const wrFirst=c=>((c.text||'').trim().split('\n')[0]||'빈 글').slice(0,80);
const wrN=t=>(t||'').replace(/\s/g,'').length,wrLen=t=>wrN(t).toLocaleString()+'자';
const wrWait=()=>S.cards.filter(c=>!c.discarded&&!c.filed&&!episodeOf(c.id)).sort((a,b)=>(b.updated||b.created||0)-(a.updated||a.created||0));      // 화에 안 놓은 글 (보관 칸에 든 것도) · 최근에 고친 것부터
const wrKind=()=>{const k=S.kinds.find(x=>x.id===wrNow().kind)||S.kinds.find(x=>kindDest(x)==='draft')||S.kinds[0];return k.id};
const wrGo=o=>{Object.assign(wrNow(),{old:false,go:true},o);renderAll()};
function wrOpen(id){const e=episodeOf(id);wrGo({id,ep:e?e.ep.id:null,page:true})}
const wrBlank=kind=>wrGo({id:null,ep:null,page:false,v:null,kind:kind||null});      // 첫 화면의 빈 칸
function wrOpenEp(i){const ep=S.episodes[i];if(ep)wrGo({id:ep.cardIds.filter(cardById).pop()||null,ep:ep.id,page:true,tab:null})}
const wrTas=()=>[...document.querySelectorAll('#mid .wrta')];

/* ---------- 도트 그림: 숫자가 점으로 채워짐 ---------- */
const DOT_NUM=['01110100011000110001100011000101110','00100011000010000100001000010001110','01110100010000100010001000100011111','11111000100010000010000011000101110','00010001100101010010111110001000010','11111100001111000001000011000101110','00110010001000011110100011000101110','11111000010001000100010000100001000','01110100011000101110100011000101110','01110100011000101111000010001001100'];      // 5×7
class DotMatrix{
  constructor(n,px,round){
    const q=Math.max(2,devicePixelRatio);this.n=n;this.px=px;this.el=h('canvas',{'aria-hidden':'true',width:px*q,height:px*q,style:`width:${px}px;height:${px}px`});this.g=this.el.getContext('2d');this.g.scale(q,q);
    this.v=new Float32Array(n*n);this.to=new Float32Array(n*n);this.acc=new Uint8Array(n*n);this.raf=0;
    const m=(n-1)/2,at=i=>[i%n-m,(i/n|0)-m],ang=i=>{const [x,y]=at(i);return (Math.atan2(y,x)+Math.PI*2.5+1e-6)%(Math.PI*2)};
    this.cells=[...this.v.keys()].filter(i=>!round||Math.hypot(...at(i))<=m+.45);
    this.ring=round?this.cells.filter(i=>Math.hypot(...at(i))>m-.55).sort((a,b)=>ang(a)-ang(b)):[];
  }
  set(num,part=0){      // 숫자 · 둘레를 채운 만큼(0~1)
    const t=String(num),w=t.length*6-1,n=this.n,s=Math.max(1,Math.min(2,Math.floor((n-2)/w))),x0=Math.round((n-w*s)/2),y0=Math.round((n-7*s)/2);this.to.fill(0);
    [...t].forEach((d,j)=>[...DOT_NUM[d]].forEach((on,i)=>{if(on==='1')for(let a=0;a<s;a++)for(let b=0;b<s;b++){const x=x0+(j*6+i%5)*s+b,y=y0+(i/5|0)*s+a;if(x>=0&&x<n)this.to[y*n+x]=1}}));
    const k=Math.round(Math.min(1,part)*this.ring.length);this.ring.forEach((i,j)=>{this.to[i]=j<k?1:0;this.acc[i]=1});
    this.play();
  }
  glyph(bits){      // 9×9 표식을 두 배로 가운데에
    const n=this.n,o=Math.round((n-18)/2);this.to.fill(0);
    [...bits].forEach((b,i)=>{if(b==='1')for(let y=0;y<2;y++)for(let x=0;x<2;x++){const k=(o+(i/9|0)*2+y)*n+o+(i%9)*2+x;this.to[k]=1;this.acc[k]=1}});this.play();
  }
  play(){if(!this.raf)this.raf=requestAnimationFrame(()=>this.tick())}
  tick(){
    this.raf=0;let more=false;const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.cells.forEach(i=>{const d=this.to[i]-this.v[i];if(calm||Math.abs(d)<.01)this.v[i]=this.to[i];else{this.v[i]+=d*.24;more=true}});
    this.draw();if(more&&this.el.isConnected)this.raf=requestAnimationFrame(()=>this.tick());
  }
  draw(){
    const {g,n,px}=this,p=px/n,cs=getComputedStyle(this.el),[off,ink,acc]=['--d-off','--ink','--d-or'].map(k=>cs.getPropertyValue(k)),dot=(i,r,c,a)=>{g.globalAlpha=a;g.fillStyle=c;g.beginPath();g.arc((i%n+.5)*p,((i/n|0)+.5)*p,p*r,0,7);g.fill()};
    g.clearRect(0,0,px,px);this.cells.forEach(i=>{dot(i,.25,off,1);if(this.v[i]>.01)dot(i,.25+.17*this.v[i],this.acc[i]?acc:ink,this.v[i])});
  }
}
let WRMX=null;      // 지금 화면의 도트 그림 {m, kind}
function wrDial(){
  if(!WRMX)return;const w=wrNow();
  if(WRMX.day){const n=Math.max(0,WRMX.base+(w.add||0));WRMX.m.set(Math.min(n,99999),n/(epGoal()||2000));WRMX.cap.textContent=`오늘 쓴 글자 ${n.toLocaleString()}자`}
  else{const i=S.episodes.findIndex(e=>e.id===w.ep),c=w.id&&cardById(w.id);WRMX.m.set(i>=0?i+1:Math.min(wrN(c&&c.text),9999))}
}

/* ---------- 쓰는 칸 ---------- */
function wrTa(c,ph){
  const ta=h('textarea',{class:'wrta autofit',rows:1,placeholder:ph,'aria-label':c?'글':ph,'data-id':c?c.id:'','data-cmdenter':wrNow().page?null:'1',spellcheck:'false',
    oninput:()=>wrInput(ta),onfocus:()=>{wrNow().id=ta.dataset.id||null;wrFoot()},
    onkeydown:e=>{if((e.key==='Enter'||e.code==='Enter'||e.code==='NumpadEnter')&&modKey(e)&&!wrNow().page){e.preventDefault();e.stopPropagation();if(e.isComposing||e.keyCode===229){ta.blur();setTimeout(()=>wrBlank(),0)}else wrBlank()}},      // 한글 조합 중이면 글자가 확정된 뒤에
    onblur:()=>{document.querySelector('.wrv')?.classList.remove('typing');if(ta.dataset.id&&!ta.value.trim())dropIfEmpty(ta.dataset.id)}},c?c.text:'');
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
const wrSend=(t,o)=>{const b=wrBtn(t,()=>msMenu(b,[wrNow().id]),{'data-pop':'1',...o});return b};

/* ---------- 쓰는 동안 바뀌는 곳: 글자 수 · 나온 인물 · 단추 ---------- */
function wrFoot(){
  const w=wrNow(),c=w.id&&cardById(w.id),off=!c,foot=document.querySelector('.wrfoot');if(!foot)return;
  if(!w.page){
    const cs=c?[c]:[];
    foot.replaceChildren(c?wrWho(cs):h('span',{class:'wrhint'},'글에 나온 이름은 여기에 저절로 떠요'),wrBtn('크게 쓰기',()=>wrGo({page:true})),wrSend('화에 놓기',{disabled:off}),
      wrBtn(icon('goR'),()=>wrBlank(),{class:'wrput'+(c?' ac':''),disabled:off,'aria-label':'다 썼어요 · 새로 쓰기',title:keyText('다 썼어요 · 새로 쓰기 (⌘Enter)')}));
    return;
  }
  const ep=S.episodes.find(e=>e.id===w.ep),cs=ep?ep.cardIds.map(cardById).filter(Boolean):c?[c]:[],n=wrN(cs.map(x=>x.text).join(''));
  foot.replaceChildren(h('span',{class:'wrbar','aria-hidden':'true'},h('i',{style:`transform:scaleX(${Math.min(1,n/(epGoal()||5000))})`})),wrWho(cs),h('b',{class:'wrcnt'},n.toLocaleString()+'자'));
  const acts=document.querySelector('.wracts');
  if(acts)acts.replaceChildren(...[wrSend(ep?'다른 화로':'화에 놓기',{disabled:off,class:ep?'':'ac'}),ep?wrBtn('빼 두기',()=>unplaceCard(wrNow().id),{disabled:off}):null,
    ep?wrBtn('원고 복사',()=>copyEpisodeText(S.episodes.findIndex(e=>e.id===wrNow().ep)),{class:'wrflat'}):null,wrBtn('지우기',()=>delCard(wrNow().id),{disabled:off,class:'wrflat'})].filter(Boolean));
  wrMark();
}
/* 원고 화면 왼쪽 목록: 이 화의 장면 · 화에 안 놓은 글 · 화 */
function wrList(){
  const box=document.querySelector('.wrlist');if(!box)return;
  const w=wrNow(),ep=S.episodes.find(e=>e.id===w.ep),tab=w.tab||(ep?'sc':'wait'),wait=wrWait(),max=w.max||100,list=h('div',{class:'wrrows'});
  const card=(c,fn)=>{const sh=shelfOf(c.id);list.append(h('button',{class:'wrrow',type:'button','data-id':c.id,onclick:fn},h('span',{class:'wrl'},wrFirst(c)),sh?h('small',{},sh.name):null,h('small',{},wrLen(c.text))))};
  if(tab==='sc'&&ep)ep.cardIds.map(cardById).filter(Boolean).forEach(c=>card(c,()=>{const t=wrTas().find(x=>x.dataset.id===c.id);if(!t)return;dotSide(false);t.focus({preventScroll:true});t.scrollIntoView({block:'start',behavior:smoothly()})}));
  else if(tab==='ep')S.episodes.forEach((e,i)=>{const cs=e.cardIds.map(cardById).filter(Boolean);
    list.append(h('button',{class:'wrrow',type:'button','data-ep':e.id,onclick:()=>{wrOpenEp(i)}},h('span',{class:'wrl'},h('b',{},`${i+1}화`),' ',e.title||(cs[0]?wrFirst(cs[0]):'비어 있음')),h('small',{},cs.length?wrLen(cs.map(c=>c.text).join('')):'')))});
  else{
    wait.slice(0,max).forEach(c=>card(c,()=>wrOpen(c.id)));
    if(wait.length>max)list.append(wrBtn(`더 보기 (${wait.length-max})`,()=>{w.max=max+200;wrList()},{class:'wrflat'}));
  }
  if(!list.childNodes.length)list.append(h('p',{class:'wrhint'},tab==='sc'?'아직 비어 있는 화예요':'기다리는 글이 없어요'));
  box.replaceChildren(h('div',{class:'wrtabs in',role:'group','aria-label':'목록 고르기'},...[ep?['sc','장면']:null,['wait','기다리는 글'],['ep','화']].filter(Boolean).map(([k,l])=>wrBtn(l,()=>{w.tab=k;wrList();const on=document.querySelector('.wrrow.on');if(on)on.scrollIntoView({block:'center'})},{class:'wrtab','aria-pressed':String(tab===k)}))),list);
  wrMark();
}
function wrMark(){
  const w=wrNow();document.querySelectorAll('.wrrow').forEach(b=>{const on=b.dataset.ep?b.dataset.ep===w.ep:b.dataset.id===w.id;b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')});
  const tas=wrTas();tas.forEach(t=>t.classList.toggle('now',tas.length>1&&!!w.id&&t.dataset.id===w.id));      // 한 화에 여러 장면이면 지금 장면에 줄 (지우기 · 빼기가 어느 것인지)
}

/* ---------- 첫 화면 ---------- */
function wrHome(c){
  const w=wrNow(),wait=wrWait().filter(x=>x!==c),shown=w.all?wait.slice(0,w.max||100):wait.slice(0,4),cap=h('span',{class:'wrhint'}),day=Repo.feedback?wlDays(1)[0].n:0;
  w.add=0;WRMX={m:new DotMatrix(29,262,true),day:true,base:day,cap};
  const cards=shown.map(x=>dotCard(x)),cur=dotCur();
  const strip=h('div',{class:'wreps'},...S.episodes.map((e,i)=>{const n=e.cardIds.filter(cardById).length;
    return dotDrop(h('button',{class:'wrep'+(i===cur?' cur':''),type:'button','aria-label':`${i+1}화 ${e.title||''} 장면 ${n}개 열기`,onclick:()=>wrOpenEp(i)},h('b',{},String(i+1),h('small',{},'화')),i===cur?h('span',{class:'wrl'},e.title||'제목 없음'):null,
      i===cur?h('span',{class:'wrgo'},n?'이어 쓰기':'바로 쓰기'):h('span',{class:'wrbars','aria-hidden':'true'},...Array.from({length:Math.min(n,5)},()=>h('i'))),h('small',{},n?`${n}장면`:'빈 화')),i)}),
    dotDrop(h('button',{class:'wrep add',type:'button',onclick:dotNewEp},icon('plus'),h('small',{},'새 화')),S.episodes.length));
  const pad=h('section',{class:'wrpad up'},h('div',{class:'wrwell in',onclick:e=>{if(e.target===e.currentTarget)wrTas()[0].focus()}},wrTa(c||null,'떠오른 대로 바로 써요')),h('div',{class:'wrfoot'}));
  return h('div',{class:'wrhome'},pad,h('section',{class:'wrdial up'},WRMX.m.el,cap),
    h('div',{class:'wrlab'},h('b',{},`기다리는 글 ${wait.length}`),wait.length>4?wrBtn(w.all?'접기':'모두 보기',()=>{w.all=!w.all;w.max=100;renderAll()},{class:'wrlink'}):null,h('span',{class:'wrhint'},wait.length?matchMedia('(pointer: coarse)').matches?'누르면 이어 써요':'누르면 이어 쓰고, 끌면 화에 놓아요':'')),
    h('section',{class:'wrcards'},...(cards.length?cards:[h('p',{class:'wrhint'},'쓴 글이 여기에 카드로 모여요')]),w.all&&wait.length>shown.length?wrBtn(`더 보기 (${wait.length-shown.length})`,()=>{w.max=(w.max||100)+200;renderAll()}):null),
    h('section',{class:'wrstrip in','aria-label':'화'},strip));
}
/* ---------- 원고: 글 하나 또는 화 하나 ---------- */
function wrPage(c,ep,i){
  const w=wrNow(),page=h('div',{class:'wrpage'});
  if(ep){
    const prev=S.episodes[i-1],next=S.episodes[i+1],old=prev?prev.cardIds.map(cardById).filter(x=>x&&(x.text||'').trim()).map(x=>x.text.trim()).join('\n\n'):'';
    page.append(h('div',{class:'wrnav'},wrBtn(`‹ ${i}화`,()=>wrOpenEp(i-1),{class:'wrflat'+(prev?'':' gone'),disabled:!prev}),
      old?wrBtn(w.old?`${i}화 접기`:`${i}화 이어 보기`,()=>{w.old=!w.old;renderAll();const o=document.querySelector('.wrold');if(o)o.scrollIntoView({block:'end'})},{class:'wrflat','aria-expanded':String(!!w.old)}):null,
      wrBtn(`${i+2}화 ›`,()=>wrOpenEp(i+1),{class:'wrflat'+(next?'':' gone'),disabled:!next})));
    if(w.old&&old)page.append(h('div',{class:'wrold'},old));
    page.append(h('input',{class:'wrtitle',value:ep.title||'',placeholder:`${i+1}화 제목`,'aria-label':`${i+1}화 제목`,oninput:e=>edit(()=>{const x=S.episodes.find(y=>y.id===w.ep);if(x)x.title=e.target.value})}));
    const cs=ep.cardIds.map(cardById).filter(Boolean);cs.forEach(x=>page.append(wrTa(x,'')));page.append(wrTa(null,cs.length?'다음 장면':'여기에 바로 써요'));
  }else page.append(wrTa(c||null,'떠오른 대로 바로 써요'));
  WRMX={m:new DotMatrix(c&&!ep?25:17,130,false)};
  return h('div',{class:'wrtwo'},h('div',{class:'dscrim',onclick:()=>dotSide(false)}),h('aside',{class:'wrside up'},h('div',{class:'wrnum in'},WRMX.m.el),h('div',{class:'wrlist'}),h('div',{class:'wracts'})),
    h('section',{class:'wrpaper'},h('div',{class:'wrscr',onclick:e=>{if(e.target.matches('.wrscr,.wrpage')){const t=wrTas().pop();t.focus();t.setSelectionRange(t.value.length,t.value.length)}}},page),h('div',{class:'wrfoot'})));      // 글 아래 빈 곳을 눌러도 이어 쓰기
}
const DOT_TABS=[['home','첫 화면'],['board','화별'],['who','인물']];
function wrHead(w){
  const col=h('button',{class:'wrb wrcol',type:'button','data-pop':'1','aria-label':'색 바꾸기',title:'색 바꾸기',onclick:()=>popMenu(col,[{title:'색'},...DOT_COL.map(([k,n,a,b])=>({label:n,sw:`linear-gradient(135deg,${a} 50%,${b} 50%)`,on:dotColor()===k,fn:()=>{dotSet({c:k});renderAll()}}))])},h('i')),now=w.v||'home';
  const back={home:'첫 화면으로',board:'화별 화면으로',who:'인물 화면으로'}[now];
  return h('header',{class:'wrtop'},h('div',{},w.page?wrBtn(icon('chevL'),()=>wrGo({page:false,id:null,ep:null}),{class:'wrround','aria-label':back,title:back}):null,brandEl()),
    h('nav',{class:'wrtabs dtabs in','aria-label':'도트 모드 화면'},...DOT_TABS.map(([k,l])=>wrBtn(l,()=>wrGo({page:false,id:null,ep:null,v:k}),{class:'wrtab','data-v':k,'aria-pressed':String(now===k)}))),
    h('div',{},w.page?wrBtn('장면',()=>dotSide(true),{class:'dside'}):null,wrBtn([icon('search'),h('span',{},'찾기')],openSearch,{class:'dfind','aria-label':'찾기'}),col,wrBtn('원래 화면',dotExit,{class:'dexit',title:'도트 모드 끝내기'})));
}
function dotTabMove(v,was,now){      // 탭을 옮기면 눌린 자리가 앞 탭에서 미끄러져 옴
  const a=v.querySelector(`.dtabs [data-v="${was}"]`),b=v.querySelector(`.dtabs [data-v="${now}"]`);if(!a||!b||was===now||calmMotion())return;
  b.animate([{transform:`translateX(${a.offsetLeft-b.offsetLeft}px) scaleX(${a.offsetWidth/b.offsetWidth})`,color:'transparent'},{transform:'none'}],{duration:260,easing:'cubic-bezier(.23,1,.32,1)'});
}
const dotSide=on=>{const v=document.querySelector('.wrv.page');if(v)v.classList.toggle('side',on)};      // 폰: 장면 목록은 아래에서 올라오는 판
function renderWrite(m){
  const w=wrNow();let c=w.id&&cardById(w.id);if(!c)w.id=null;
  if(w.v==='home')w.v=null;
  if(c){const e=episodeOf(c.id);if(e&&!w.page){c=null;w.id=null}else w.ep=e?e.ep.id:null}      // 첫 화면에서 화에 놓았으면 칸을 비우고 새로
  const i=w.page?S.episodes.findIndex(e=>e.id===w.ep):-1,ep=S.episodes[i];if(!ep)w.ep=null;
  setTools();
  const v=h('div',{class:'wrv'+(w.page?' page':w.v?' v-'+w.v:''),onpointermove:e=>{if(e.pointerType==='mouse'&&Math.abs(e.movementX)+Math.abs(e.movementY)>2)v.classList.remove('typing')}},wrHead(w),w.page?wrPage(c,ep,i):w.v==='board'?dotBoard():w.v==='who'?dotPeople():wrHome(c));
  m.append(v);dotTabMove(v,w._v||'home',w.v||'home');w._v=w.v;
  if(!w.page&&(w.v==='board'||w.v==='who')){w.go=false;w.keep=null;fitAll(v);(w.v==='board'?dotBoardOn:dotPeopleOn)(v);return}
  wrList();wrFoot();wrDial();fitAll(v);
  const go=w.go,k=go?null:w.keep,q=s=>v.querySelector(s),scr=q('.wrscr')||v,eps=q('.wreps');w.go=false;w.keep=null;      // k: 다시 그리기 전에 쓰던 자리
  const at=id=>wrTas().find(t=>t.dataset.id===(id||''))||wrTas().pop();
  if(eps){const on=q('.wrep.cur');eps.scrollLeft=k&&k.eps!=null?k.eps:on?on.offsetLeft-eps.offsetLeft-eps.clientWidth/3:0}
  if(!k){const t=at(w.id);if(!matchMedia('(pointer: coarse)').matches)t.focus({preventScroll:!w.page});t.setSelectionRange(t.value.length,t.value.length);if(w.page)t.scrollIntoView({block:t.offsetHeight>scr.clientHeight?'end':'nearest'});const on=q('.wrrow.on');if(on)on.scrollIntoView({block:'center'})}
  else if(k.foc){const t=at(k.id);t.focus({preventScroll:true});t.setSelectionRange(k.a,k.b)}
  if(k){const r=q('.wrrows');if(r)r.scrollTop=k.rows;if(k.at===(!!w.page&&(w.ep||w.id)))scr.scrollTop=k.top}
  onMidClear(()=>{
    const a=document.activeElement,foc=!!(a&&a.matches('.wrta')),rows=q('.wrrows');
    w.keep=UI.mode==='write'?{foc,id:foc?a.dataset.id:null,a:foc?a.selectionStart:0,b:foc?a.selectionEnd:0,top:scr.scrollTop,rows:rows?rows.scrollTop:0,eps:eps?eps.scrollLeft:null,at:!!w._page&&(w._ep||w._id)}:null;
    if(UI.mode!=='write'){WRMX=null;wrTas().forEach(t=>{if(t.dataset.id&&!t.value.trim())dropIfEmpty(t.dataset.id)})}
  });
  Object.assign(w,{_page:w.page,_ep:w.ep,_id:w.id});      // 지금 그린 화면 (다시 그릴 때 같은 글이면 스크롤을 지킴)
}
registerMidView({id:'write',order:1,match:()=>UI.mode==='write',appClass:()=>'m-write',render:renderWrite});      // 도트 모드
