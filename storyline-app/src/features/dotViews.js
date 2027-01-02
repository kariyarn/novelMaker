/* ============ 집필실의 화별 · 인물 화면 (틀과 쓰는 칸은 features/write.js) ============
   화별: 왼쪽은 기다리는 글, 오른쪽은 화마다 한 칸. 끌어서 놓고 · 화 사이에 끼우고 · 지움
   인물: 왼쪽은 고른 인물(바로 고침), 오른쪽은 누가 몇 화에 나오는지 한눈에 */
/* ---------- 도트 표식: 9×9 점. 고르지 않으면 저절로 하나씩 (인물에 glyph 로 저장하는 건 직접 골랐을 때만) ---------- */
const DOT_GLYPH={sword:['검','03070e0s8o4w2o4g7k'],book:['책','00cndrdrdrdrdr6m0g'],crown:['왕관','007l7lcbe7e700e700'],tower:['탑','2c3g1k1k141k1k3g30'],star:['별','0g0g1ke7723g3g5i3m'],eye:['눈','003g3m7l8p7l3m3g00'],flower:['꽃','2c3g3g1k0gb75y3g0g'],hammer:['망치','7272720g0g0g0g0g0g'],drop:['물방울','0g0g1k1k3g72723g1k'],helm:['투구','3g72e77le7cb567230'],mask:['가면','0072e78p8pe7722c00'],cat:['고양이','75are7e7ale7dr723g'],heart:['하트','005ie7e7e7723g1k0g'],snow:['눈송이','0g422c1ke71k2c420g'],lock:['자물쇠','1k1w1w72726m727200'],bell:['종','0g1k3g3g3g72e7000g'],shield:['방패','e77l7l7le77l422c1k']};      // 이름 · 한 줄을 두 글자(36진수)로 줄인 것
/* 단추 그림도 같은 9×9 점. 이름은 글자 대신 말풍선(data-tip)과 화면 읽기(aria-label)로 */
const DOT_UI={gaL:'00dw0k0k13101w3o04',gaS:'0000006s0k121w3o04',minus:'000000007200000000',books:'00aoc0c6c6c6c6c6e7',box:'e775e73m563m3m7200',pin:'3g1k1k1k720g0g0g00',eye:'003g5ib78pb75i3g00',pen:'02070a0k14284g5c74',cols:'cbcbcbcbcbc8c8aoao',man:'1k3g3g1k003g72e7e7',tag:'0g141w428p421w140g',find:'343s7878783s380201',set:'1se71s0004e7040000',exit:'ds7478768v767874ds',text:'e700e400e700ds0000',mic:'1k1k1k56563m3g0g1k',hour:'e73m2c1k0g142c56e7',cells:'cncncn000000cncncn',wiki:'00dr7l7l7l7ldr0g00',big:'0v0305097l808waods',put:'0g0g2c1k0g757575e7',copy:'3j1te579797b7878e4',trash:'1ke700724q4q4q4q72',plus:'0g0g0g0ge70g0g0g0g',left:'080g0w1s3k1s0w0g08',right:'0w0g08040204080g0w',up:'000g141w3m0g141w3m',flag:'5c7072705c3k3k3k3k',all:'cbcb00cbcbcb00cbcb',back:'000h0y1w3s1w0y0h00',down:'0000753m1w140g0000',more:'000000004200000000',pick:'e47879928c7s78e400',x:'003m1w140g141w3m00',asc:'1s6e9c1z1s271s2n00',desc:'2n1s271s1z9c6e1s00',fold:'e775e700e700e775e7'};
const dotBits=k=>(DOT_UI[k]||DOT_GLYPH[k][1]).match(/../g).map(r=>parseInt(r,36).toString(2).padStart(9,'0')).join('');
function dotGlyphOf(c){
  const X=idx();if(!X.gl){      // 직접 고른 것 먼저, 나머지는 이름표(id)로 정하되 아직 안 쓴 것부터
    const ks=Object.keys(DOT_GLYPH),used=new Map();X.gl=new Map();const put=(x,k)=>{X.gl.set(x.id,k);used.set(k,(used.get(k)||0)+1)};
    S.characters.forEach(x=>{if(DOT_GLYPH[x.glyph])put(x,x.glyph)});
    S.characters.forEach(x=>{if(X.gl.has(x.id))return;let n=0;for(const ch of String(x.id))n=(n*31+ch.charCodeAt(0))>>>0;
      const min=Math.min(...ks.map(k=>used.get(k)||0));let i=n%ks.length;while((used.get(ks[i])||0)>min)i=(i+1)%ks.length;put(x,ks[i])});
  }
  return X.gl.get(c.id)||'star';
}
/* 숫자도 5×7 점으로 (화 번호 · 남은 장수) */
const dotNum=n=>{const t=String(n),e=h('span',{class:'dnum'});e.innerHTML=dotSvg(t.length*6-1,7,(x,y)=>x%6<5&&DOT_NUM[t[x/6|0]][y*5+x%6]==='1');e.append(h('span',{class:'dnt'},t));return e};
const dotPath=k=>dotPath[k]||(dotPath[k]=[...dotBits(k)].map((b,i)=>b==='1'?`M${i%9+.5} ${(i/9|0)+.5}h.01`:'').join(''));
const dotBtn=(k,name,fn,o={})=>wrBtn(dotIcon(null,k),fn,{'aria-label':name,'data-tip':keyText(name),...o,class:'wrdot '+(o.class||'')});
const dotIcon=(c,k)=>{const e=h('span',{class:'dgl','aria-hidden':'true',style:c?`--c:${c.color}`:null});e.innerHTML=`<svg viewBox="0 0 9 9"><path d="${dotPath(k||dotGlyphOf(c))}"/></svg>`;return e};

/* ---------- 카드 · 끌어놓기 (첫 화면과 같이 씀). DRAG 를 쓰므로 가장자리에서 저절로 스크롤됨 (features/dragDrop.js) ---------- */
const dotClearHot=()=>document.querySelectorAll('.wrv :is(.hot,.before,.drop)').forEach(x=>x.classList.remove('hot','before','drop'));
const DOT_COARSE=matchMedia('(pointer: coarse)').matches;      // 아이패드 · 폰: 브라우저의 끌기가 손가락으로는 시작되지 않아서 직접 처리 (dotGrab)
const dotCard=(c,dim,fn)=>{
  const ro=wrRO(),first=wrFirst(c);
  const el=h('div',{class:'wrcard'+(dim?' dim':''),'data-id':c.id,onclick:e=>{if(wrSel())wrPick([c.id]);else if(fn)fn(e);else if(ro)dotRead(el,c.id);else wrMorph(e,()=>wrOpen(c.id))}},
    h('button',{class:'wrhit',type:'button'},h('span',{class:'wrl'},first)),h('span',{class:'wrmeta'},wrWho([c]),h('small',{},wrLen(c.text)),
      ro?null:h('span',{class:'wrxs'},episodeOf(c.id)?h('button',{class:'wrx',type:'button','aria-label':`‘${first.slice(0,20)}’ 기다리는 글로`,'data-tip':'기다리는 글로',onclick:e=>{e.stopPropagation();wrOut([c.id])}},dotIcon(null,'back')):null,h('button',{class:'wrx',type:'button','aria-label':`‘${first.slice(0,20)}’ 지우기`,'data-tip':'지우기',onclick:e=>{e.stopPropagation();delCard(c.id)}},dotIcon(null,'trash')))));
  if(ro&&wrNow().rd===c.id)dotReadIn(el,c);
  return dotDrag(el,c.id);
};
/* 둘러보기에서 카드를 누르면: 화면을 옮기지 않고 그 카드가 제자리에서 펼쳐짐. 다시 누르면 접히고, 넓게 볼 때만 '크게 읽기' */
function dotReadIn(el,c){
  el.classList.add('open');el.querySelector('.wrhit').setAttribute('aria-expanded','true');el.querySelector('.wrmeta').before(h('div',{class:'wrread'},c.text||'빈 글'));
  el.querySelector('.wrmeta').append(dotBtn('big','크게 읽기',e=>{e.stopPropagation();const k=document.querySelector(`.wrcard[data-id="${c.id}"]`);morph(()=>wrOpen(c.id),()=>k,()=>document.querySelector('.wrpaper'))},{class:'wrflat'}));
}
function dotRead(el,id){
  if(String(getSelection()))return;const was=document.querySelector('.wrcard.open'),c=cardById(id);      // 글을 긁어 고른 것이면 접지 않음
  if(was)wrUnfold(was,()=>{was.classList.remove('open');was.querySelector('.wrhit').setAttribute('aria-expanded','false');was.querySelector('.wrread').remove();was.querySelector('.wrmeta').lastChild.remove()});
  wrNow().rd=null;if(was===el||!c)return;
  wrNow().rd=id;wrUnfold(el,()=>dotReadIn(el,c));el.scrollIntoView({block:'nearest',behavior:smoothly()});
}
function dotDrag(el,id){      // 끌 수 있게: 마우스는 브라우저의 끌기, 손가락은 dotGrab
  if(wrRO()||wrSel())return el;
  el.draggable=!DOT_COARSE;
  el.addEventListener('dragstart',e=>{DRAG={id};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','');el.classList.add('drag')});
  el.addEventListener('dragend',()=>{DRAG=null;el.classList.remove('drag');dotClearHot();wrDial()});
  dotGrab(el,id);return el;
}
/* 손가락으로 끌기: 꾹 누르면 카드가 들리고(먼저 움직이면 그냥 스크롤), 놓을 곳에는 마우스로 끌 때와 같은 신호를 보냄 */
function dotGrab(el,id){
  let fly=null;el.addEventListener('touchmove',e=>{if(fly)e.preventDefault()},{passive:false});el.addEventListener('contextmenu',e=>{if(DOT_COARSE)e.preventDefault()});
  el.addEventListener('pointerdown',e=>{
    const mouse=e.pointerType==='mouse';if(fly||!e.isPrimary||e.button||mouse&&!DOT_COARSE||e.target.closest('.wrx'))return;
    const x0=e.clientX,y0=e.clientY,pid=e.pointerId;let x=x0,y=y0,over=null,beat=0;
    const fire=(t,type,to)=>{if(t)t.dispatchEvent(new MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,relatedTarget:to||null}))};
    const step=()=>{const t=document.elementFromPoint(x,y);if(over&&over!==t)fire(over,'dragleave',t);over=t;fire(t,'dragover')};
    const lift=()=>{if(!el.isConnected)return end();const r=el.getBoundingClientRect();fly=el.cloneNode(true);fly.classList.add('wrfly');fly.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;document.querySelector('.wrv').append(fly);
      DRAG={id};el.classList.add('drag');beat=setInterval(step,90)};      // beat: 가장자리에서 저절로 스크롤되는 동안에도 놓을 곳을 따라감
    const wait=mouse?0:setTimeout(lift,320);
    const move=e=>{if(e.pointerId!==pid)return;x=e.clientX;y=e.clientY;if(!fly){if(Math.hypot(x-x0,y-y0)>8){if(mouse)lift();else return end()}else return}fly.style.translate=`${x-x0}px ${y-y0}px`;step()};
    const end=e=>{if(e&&e.pointerId!==pid)return;clearTimeout(wait);clearInterval(beat);removeEventListener('pointermove',move);removeEventListener('pointerup',end);removeEventListener('pointercancel',end);if(!fly)return;
      fly.remove();fly=null;el.classList.remove('drag');const sup=v=>{v.stopPropagation();v.preventDefault()};addEventListener('click',sup,{capture:true,once:true});setTimeout(()=>removeEventListener('click',sup,true),80);      // 놓을 때 따라오는 클릭은 카드를 열지 않게
      if(e&&e.type==='pointerup'){step();fire(over,'drop')}DRAG=null;dotClearHot();wrDial()};
    addEventListener('pointermove',move);addEventListener('pointerup',end);addEventListener('pointercancel',end);
  });
}
/* 화 번호를 넣고 Enter. 아이폰 숫자 키보드에는 Enter 가 없어서, 숫자를 넣으면 옆에 → 단추가 나옴 */
function dotGoEp(name,fn){
  const n=S.episodes.length,run=()=>{const v=parseInt(go.value,10);if(!(v>=1&&v<=n))return toast(`1화부터 ${n}화까지 있어요`);go.value='';go.blur();fn(v-1)};
  const go=h('input',{class:'dbgo',inputmode:'numeric',placeholder:' ','aria-label':name,autocomplete:'off',onkeydown:e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();run()}}});
  return h('label',{class:'dfield in','data-tip':'화 번호를 넣고 Enter'},dotIcon(null,'find'),go,dotBtn('right',name+' 실행',run,{class:'wrflat dgorun',onmousedown:e=>e.preventDefault()}));
}
/* i: 몇째 화 (-1 기다리는 글 · 화 수와 같으면 새 화) · list 가 있으면 카드 사이에도 놓음 */
function dotDrop(el,i,list){
  let before=null;
  el.addEventListener('dragover',e=>{if(!DRAG)return;e.preventDefault();
    const nb=list?[...list.querySelectorAll('.wrcard')].find(x=>{const r=x.getBoundingClientRect();return x.dataset.id!==DRAG.id&&e.clientY<r.top+r.height/2})||null:null;
    if(el.classList.contains('hot')&&nb===before)return;
    dotClearHot();el.classList.add('hot');before=nb;if(nb)nb.classList.add('before');if(WRMX&&WRMX.day&&i>=0){WRMX.m.set(i+1,0);WRMX.cap.textContent=`${i+1}화에 놓기`}});
  el.addEventListener('dragleave',e=>{if(el.contains(e.relatedTarget))return;dotClearHot();before=null;wrDial()});
  el.addEventListener('drop',e=>{if(!DRAG)return;e.preventDefault();const id=DRAG.id,nb=before&&before.dataset.id;DRAG=null;wrNow().put=false;dotClearHot();
    if(i<0){if(!episodeOf(id))return;unplaceCard(id);return toast('기다리는 글로 빼 두었어요',{undo:true})}
    if(i>=S.episodes.length)return msMove([id],{newEnd:true});
    placeCard(id,S.episodes[i].id,nb);toast(`${i+1}화에 놓았어요`,{undo:true})});
  return el;
}
const dotCur=()=>Math.max(0,S.episodes.findLastIndex(e=>e.cardIds.some(cardById)));      // 지금 쓰는 화: 글이 있는 맨 뒤 화
const dotNewEp=()=>{act(()=>S.episodes.push(newEp()));wrOpenEp(S.episodes.length-1)};

/* ---------- 화별 ---------- */
const dotStep=n=>Math.ceil(n/(innerWidth<700?24:innerWidth<1000?42:60));      // 줄인 막대 하나가 몇 화인지
function dotInsert(at){act(()=>S.episodes.splice(at,0,newEp()));dotLane(at);toast(`${at+1}화 자리에 새 화를 끼웠어요 · 뒤 화는 번호가 하나씩 밀려요`,{undo:true})}
function dotEpMenu(b,i){
  const E=S.episodes,n=E[i].cardIds.filter(cardById).length;
  popMenu(b,[{title:`${i+1}화${E[i].title?' · '+E[i].title:''}`},{label:'앞에 새 화 끼워 넣기',fn:()=>dotInsert(i)},{label:'뒤에 새 화 끼워 넣기',fn:()=>dotInsert(i+1)},
    E.length>1?{label:'몇 화 자리로 옮기기…',fn:async()=>{const v=parseInt(await askText(`몇 화 자리로 옮길까요? (1~${E.length})`,String(i+1)),10);if(!(v>=1))return;moveEpisode(i,v-1);dotLane(Math.min(v,S.episodes.length)-1)}}:null,
    n?{label:'원고 복사',fn:()=>copyEpisodeText(i)}:null,{end:true,label:'이 화 지우기',fn:()=>delEpisode(i)}]);
}
function dotLane(i,calm){      // 그 화가 보이게
  const box=document.querySelector('.dblanes'),el=box&&box.children[i];if(!el)return;
  for(let k=Math.max(0,i-1);k<Math.min(box.children.length,i+5);k++)dotFill(box.children[k]);
  box.scrollTo({left:el.offsetLeft-box.offsetLeft,behavior:calm?'auto':smoothly()});
}
const dotFill=el=>{if(el&&el._fill){const f=el._fill;el._fill=null;f()}};
function dotBoard(){
  const w=wrNow(),E=S.episodes,who=charById(w.who),has=c=>!who||eff(c).includes(who.id),wait=wrWait(),cur=dotCur(),max=w.max||100;
  const people=S.characters.filter(c=>!c.filed).map(c=>[c,cardsOf(c.id).length]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]),top=people.slice(0,6);if(who&&!top.includes(who))top.splice(5,1,who);
  const pick=c=>{w.who=w.who===c.id?null:c.id;renderAll()};
  const all=people.length>top.length?wrBtn([dotIcon(null,'all'),String(people.length)],()=>popMenu(all,people.map(c=>({label:c.name,sw:c.color,on:c===who,fn:()=>pick(c)})),{find:true,at:'left'}),{'data-pop':'1','aria-label':`인물 모두 ${people.length}명`,'data-tip':'모든 인물에서 고르기'}):null;
  const K=dotStep(E.length),sum=[];E.forEach((e,i)=>{const j=i/K|0;sum[j]=sum[j]||{n:0,hit:false};e.cardIds.forEach(id=>{const c=cardById(id);if(!c)return;sum[j].n++;if(who&&has(c))sum[j].hit=true})});
  const big=Math.max(4,...sum.map(s=>s.n)),lab=Math.ceil(sum.length/(innerWidth<700?6:12));
  const mini=h('div',{class:'dbmini up'},...sum.map((s,j)=>h('button',{class:'dbbar'+(s.hit?' me':''),type:'button','aria-label':`${j*K+1}화${K>1?`부터 ${Math.min(E.length,(j+1)*K)}화`:''}, 장면 ${s.n}개`,onclick:()=>dotLane(j*K)},
    h('i',{style:`height:${s.n?Math.max(1,Math.round(s.n/big*10))*4:4}px`,class:s.n?'':'no'}),h('small',{},j%lab?'':String(j*K+1)))));
  const wl=h('div',{class:'dblist'}),rest=wtFill(wait,max,c=>wl.append(dotCard(c,!has(c))),b=>wl.append(b));if(rest)wl.append(wrBtn(`더 보기 (${rest})`,()=>{w.max=max+200;renderAll()}));
  const lanes=h('div',{class:'dblanes'},...E.map((e,i)=>{
    const cs=e.cardIds.map(cardById).filter(Boolean),n=cs.reduce((a,c)=>a+wrN(c.text),0),list=h('div',{class:'dblist'});
    const more=h('button',{class:'wrb wrflat dbmore',type:'button','data-pop':'1','aria-label':`${i+1}화 메뉴`,title:'끼워 넣기 · 옮기기 · 지우기',onclick:()=>dotEpMenu(more,i)},dotIcon(null,'more'));
    const el=h('section',{class:'dblane up','data-i':i,'aria-label':`${i+1}화`},h('div',{class:'dbhd'},h('b',{},dotNum(i+1)),h('span',{class:'wrl'},e.title||''),h('small',{},n?n.toLocaleString()+'자':''),more),list,
      dotBtn(wrRO()?'eye':'pen',`${i+1}화 ${wrRO()?'읽기':cs.length?'이어 쓰기':'바로 쓰기'}`,()=>wrOpenEp(i),{class:i===cur?'ac':''}));
    el._fill=()=>{list.append(...cs.map(c=>dotCard(c,!has(c))));const y=w.ys&&w.ys[e.id];if(y)list.scrollTop=y};
    el._ep=e.id;return dotDrop(el,i,list)}),dotDrop(h('button',{class:'dbnew',type:'button','aria-label':'새 화','data-tip':'맨 뒤에 새 화',onclick:dotNewEp},dotIcon(null,'plus')),E.length));
  return h('div',{class:'dbv'},h('div',{class:'dbtop'},h('div',{class:'dbchips',role:'group','aria-label':'인물로 골라 보기'},...top.map(c=>h('button',{class:'wrb dbchip',type:'button','aria-pressed':String(c===who),onclick:()=>pick(c)},dotIcon(c),c.name)),all),dotGoEp('화 번호로 가기',dotLane)),
    mini,dotDrop(h('section',{class:'dbwait in','aria-label':'기다리는 글'},h('div',{class:'dbhd'},dotWait(wait.length),h('div',{class:'wrord'},wrSelBtn(S.cards.length),...(wait.length>1?wtBtns():[]))),wl),-1),lanes);
}
function dotBoardOn(v){      // 화면에 붙인 뒤: 보던 자리 · 보이는 칸만 채우기 · 위 막대에 지금 보이는 곳 표시
  const w=wrNow(),box=v.querySelector('.dblanes'),bars=[...v.querySelectorAll('.dbbar')],L=[...box.querySelectorAll('.dblane')],wl=v.querySelector('.dbwait .dblist');if(!L.length)return;
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){dotFill(e.target);io.unobserve(e.target)}}),{root:box,rootMargin:'0px 700px'});L.forEach(el=>io.observe(el));
  const step=()=>L.length>1?L[1].offsetLeft-L[0].offsetLeft:L[0].offsetWidth,K=dotStep(L.length);
  if(w.to!=null||w.bx==null)dotLane(w.to!=null?w.to:Math.max(0,dotCur()-(innerWidth<700?0:1)),true);else box.scrollLeft=w.bx;
  w.to=null;if(w.wy)wl.scrollTop=w.wy;
  const a=Math.floor(box.scrollLeft/step());for(let k=Math.max(0,a);k<Math.min(L.length,a+6);k++)dotFill(L[k]);
  let raf=0;const see=()=>{raf=0;const s=step(),x=Math.round(box.scrollLeft/s),y=Math.max(x,Math.floor((box.scrollLeft+box.clientWidth+20)/s)-1);bars.forEach((b,j)=>b.classList.toggle('see',(j+1)*K>x&&j*K<=y))};
  box.addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(see)},{passive:true});see();
  onMidClear(()=>{io.disconnect();cancelAnimationFrame(raf);w.bx=box.scrollLeft;w.wy=wl.scrollTop;w.ys=w.ys||{};L.forEach(el=>{if(!el._fill)w.ys[el._ep]=el.querySelector('.dblist').scrollTop})});
}

/* ---------- 인물 ---------- */
const dotWho=id=>{const c=charById(id);if(c)wrGo({page:false,id:null,ep:null,v:'who',p:id,set:c.kind==='setting'})};
async function dotNewWho(){const n=S.characters.length;await addEntity(wrNow().set?'setting':'char');if(S.characters.length>n)dotWho(S.characters[S.characters.length-1].id)}
function dotGlyphMenu(b,id){
  const c=charById(id);if(!c)return;const now=dotGlyphOf(c),set=fn=>{closePop();act(()=>{const x=charById(id);if(x)fn(x)})};
  popMenu(b,[{title:'도트 표식'},{node:h('div',{class:'dgpick'},...Object.entries(DOT_GLYPH).map(([k,[n]])=>h('button',{type:'button','aria-label':n,title:n,'aria-pressed':String(k===now),onclick:()=>set(x=>{x.glyph=k})},dotIcon(c,k))))},
    {title:'색'},{node:h('div',{class:'dgpick'},...PAL.map(p=>h('button',{type:'button','aria-label':'색 '+p,'aria-pressed':String(p===c.color),onclick:()=>set(x=>{x.color=p})},h('i',{style:`background:${p}`}))))}],{at:'left'});
}
const DOT_NUM3=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001010010010','111101111101111','111101111001111'];DOT_NUM3['-']='000000111000000';      // 3×5 숫자
const dotSvg=(w,hh,on)=>{let d='';for(let y=0;y<hh;y++)for(let x=0;x<w;x++)if(on(x,y))d+=`M${x+.5} ${y+.5}h.01`;return `<svg viewBox="0 0 ${w} ${hh}" style="--n:${w}"><path d="${d}"/></svg>`};
const dotDigits=n=>{const t=String(n),e=h('small',{class:'dpno'});e.innerHTML=dotSvg(t.length*4-1,5,(x,y)=>x%4<3&&DOT_NUM3[t[x>>2]][y*3+x%4]==='1');return e};
/* 나온 만큼 커지는 점 뭉치: 점 아홉 · 열셋 · 스물하나 */
const DOT_BLOB=[.5,1.5,2.1,2.3].map(r=>dotSvg(5,5,(x,y)=>Math.hypot(x-2,y-2)<r));
function dotPeople(){
  const w=wrNow(),E=S.episodes,list=S.characters.filter(c=>(c.kind==='setting')===!!w.set).map(c=>[c,cardsOf(c.id).length]).sort((a,b)=>b[1]-a[1]);
  const c=list.some(x=>x[0].id===w.p)?charById(w.p):list[0]&&list[0][0],noun=w.set?'설정':'인물';w.p=c?c.id:null;
  const tabs=h('div',{class:'wrtabs in',role:'group','aria-label':'인물과 설정'},...[[false,'인물','man'],[true,'설정','tag']].map(([k,l,ic])=>dotBtn(ic,l,()=>{w.set=k;w.p=null;renderAll()},{class:'wrtab','aria-pressed':String(!!w.set===k)})));
  const head=h('div',{class:'dphd'},tabs,dotBtn('plus','새 '+noun,dotNewWho,{class:'dpnew'}));
  if(!c)return h('div',{class:'dpv none'},h('section',{class:'dpmap up'},head,h('div',{class:'dpnone'},h('b',{},`아직 ${noun}${jo(noun,'이가')} 없어요`))));
  const per=new Map(list.map(x=>[x[0].id,new Array(E.length).fill(0)]));E.forEach((e,i)=>e.cardIds.forEach(id=>{const x=cardById(id);if(x)eff(x).forEach(k=>{const a=per.get(k);if(a)a[i]++})}));
  const mine=per.get(c.id),inE=mine.map((n,i)=>n?i:-1).filter(i=>i>=0),wait=wrWait().filter(x=>eff(x).includes(c.id)).length,m=new DotMatrix(29,200,true);m.glyph(dotBits(dotGlyphOf(c)));WRMX=null;
  const at=i=>wrGo({v:'board',who:c.id,to:i});
  /* 고치는 칸: 쓸 때마다 id 로 다시 찾음 (동기화 뒤에는 인물 객체가 바뀜) */
  const fld=(k,l,ph,big)=>{const ta=h('textarea',{class:'dpf autofit'+(big?' big':''),rows:1,'data-f':k,placeholder:ph,'aria-label':l,oninput:()=>{const x=charById(c.id);if(x)edit(()=>{x[k]=ta.value});fitOne(ta)}},c[k]||'');return h('label',{class:'dpl'},l?h('small',{},l):null,ta)};
  const al=h('textarea',{class:'dpf autofit',rows:1,'data-f':'aliases',placeholder:'쉼표로 나눠 적어요','aria-label':'다른 이름',oninput:()=>fitOne(al),onchange:()=>{const x=charById(c.id);if(x)act(()=>{x.aliases=al.value.split(/[,，\n]/).map(s=>s.trim()).filter(Boolean);autoLinkAll()})}},c.aliases.join(', '));
  const face=h('button',{class:'dpface in',type:'button','data-pop':'1','aria-label':'도트 표식과 색 바꾸기',title:'도트 표식과 색 바꾸기',onclick:()=>dotGlyphMenu(face,c.id)},m.el);
  const me=h('section',{class:'dpme up'},face,h('button',{class:'dpname',type:'button',title:'이름 바꾸기',onclick:()=>renameEntity(charById(c.id))},c.name),
    h('div',{class:'dpst'},...[[inE.length,'나온 화','cells'],[cardsOf(c.id).length,'장면','text'],[wait,'기다리는 글','hour']].map(([n,l,ic])=>h('div',{'data-tip':l,role:'img','aria-label':`${l} ${n}`},dotIcon(null,ic),h('b',{},n.toLocaleString())))),
    fld('summary','소개','한 줄 소개'),c.kind==='setting'?fld('memo','메모','떠오른 대로 적어요'):fld('longGoal','바라는 것','이 인물이 끝내 바라는 것'),h('label',{class:'dpl'},h('small',{},'다른 이름'),al),
    inE.length?h('div',{class:'dpeps'},...inE.slice(0,60).map(i=>h('button',{class:'wrb',type:'button',onclick:()=>at(i)},`${i+1}화`)),inE.length>60?h('small',{},`외 ${inE.length-60}화`):null):null,
    dotBtn('trash','휴지통으로',()=>sheetDel(charById(c.id)),{class:'wrflat'}));
  const K=Math.ceil(E.length/(innerWidth<700?10:20)),G=Math.ceil(E.length/K),cells=f=>h('span',{class:'dpcells'},...Array.from({length:G},(_,g)=>f(g)));
  const rows=h('div',{class:'dprows'},...list.map(([x,n])=>{const a=per.get(x.id),g=Array.from({length:G},(_,j)=>a.slice(j*K,j*K+K).reduce((p,q)=>p+q,0)),f=g.findIndex(Boolean),l=g.findLastIndex(Boolean),big=Math.max(3,...g),last=a.findLastIndex(Boolean);
    return h('button',{class:'dprow'+(x===c?' on':''),type:'button','data-p':x.id,'aria-current':x===c?'true':null,'aria-label':`${x.name}, 장면 ${n}개${last<0?'':`, 마지막 ${last+1}화`}`,onclick:e=>{const d=e.target.closest('[data-e]');if(d&&innerWidth>=700)wrGo({v:'board',who:x.id,to:+d.dataset.e});else{w.p=x.id;renderAll();if(innerWidth<700)document.querySelector('.wrv').scrollTo({top:0,behavior:smoothly()})}}},
      h('span',{class:'dpnm'},dotIcon(x),h('span',{},x.name)),cells(j=>h('span',{class:'dpc'+(f>=0&&j>=f&&j<=l&&l>f?' ln':'')+(j===f?' st':'')+(j===l?' en':''),'data-e':g[j]?j*K+a.slice(j*K,j*K+K).findIndex(Boolean):null},(()=>{const i=h('i',{class:g[j]?'l':''});i.innerHTML=DOT_BLOB[g[j]?Math.ceil(3*Math.min(1,g[j]/big)):0];return i})())),h('small',{},last<0?'':`${last+1}화`))}));
  return h('div',{class:'dpv'},me,h('section',{class:'dpmap up'},head,h('div',{class:'dprow hd','aria-hidden':'true'},h('small',{},K>1?`점 하나가 ${K}화`:''),cells(j=>j%(innerWidth<700||E.length>99?2:1)?h('small'):dotDigits(j*K+1)),h('small')),rows));
}
function dotPeopleOn(v){      // 다시 그려도 쓰던 칸 · 커서 · 스크롤 그대로
  const w=wrNow(),k=w.pk,rows=v.querySelector('.dprows'),me=v.querySelector('.dpme');w.pk=null;
  if(k&&rows){rows.scrollTop=k.rows;if(k.p===w.p){me.scrollTop=k.me;v.scrollTop=k.top;const t=k.f&&v.querySelector(`[data-f="${k.f}"]`);if(t){t.focus({preventScroll:true});t.setSelectionRange(k.a,k.b)}}}
  else if(rows&&innerWidth>1000){const on=rows.querySelector('.on');if(on)on.scrollIntoView({block:'nearest'})}
  const p=w.p;onMidClear(()=>{const a=document.activeElement,f=a&&a.dataset&&a.dataset.f;w.pk=rows?{p,rows:rows.scrollTop,me:me.scrollTop,top:v.scrollTop,f,a:f?a.selectionStart:0,b:f?a.selectionEnd:0}:null});
}

/* ---------- 폰 · 아이패드의 화면 키보드: 보이는 만큼만 씀 (쓰는 줄과 아래 줄이 가려지지 않게) ---------- */
function dotFit(){
  const vv=window.visualViewport,r=document.documentElement,a=document.activeElement,else_=a&&a!==document.body&&(a.closest('.wrgoal')||!a.closest('.wrv')),kb=UI.mode==='write'&&!else_&&vv.scale<1.05&&innerHeight-vv.height>120;      // 글이 아닌 칸(하루 목표 · 찾기)을 누른 것이면 쓰는 칸만 남기지 않음: 누른 칸까지 사라지며 화면이 통째로 바뀌었음
  r.classList.toggle('dotkb',kb);if(kb){r.style.setProperty('--dvh',vv.height+'px');r.style.setProperty('--dtop',vv.offsetTop+'px')}
  dotSplit(vv,a);
}
/* 아이패드의 나눈 키보드 (왼쪽 · 오른쪽으로 갈라져 떠 있음): 브라우저는 가려진 곳을 알려 주지 않음(visualViewport 가 그대로) → 톱니 → 글자에서 '나눔'을 고른 기기에서만, 글 칸에 커서가 있는 동안 자리를 바꿈.
   가로는 둘 중 고름 — 글이 위에 넓게 · 글자 수와 단추는 두 키보드 사이 / 글이 두 키보드 사이에 길게 · 글자 수와 단추는 키보드 위 양옆. 세로는 키보드 위만 씀. 키보드는 위아래로 옮길 수 있어서 높이는 점선을 끌어 맞춤 (가로 · 세로 따로 기억) */
const DOT_TOUCH=!!window.visualViewport&&matchMedia('(pointer: coarse)').matches;
const dotSpOn=()=>DOT_TOUCH&&dotLS().kbd==='split'&&isTablet()&&innerWidth>=700;
const dotSpWide=()=>innerWidth>=1000&&innerWidth>innerHeight;
const dotSpKey=()=>dotSpWide()?'spw':'spt';
const dotSpH=()=>Math.round(Math.max(160,Math.min(innerHeight-220,dotLS()[dotSpKey()]||(dotSpWide()?452:364))));      // 아래에서부터 비워 둘 높이 (처음 값은 아이패드 미니의 나눈 키보드 + 점선 자리)
function dotSplit(vv,a){
  const r=document.documentElement,c=r.classList,was=c.contains('dotsp'),key=c.contains('dotspw')||c.contains('dotspm'),inV=!!a&&a!==document.body&&!!a.closest('.wrv');
  const on=UI.mode==='write'&&dotSpOn()&&vv.scale<1.05&&innerHeight-vv.height<=120&&inV&&!wrRO()&&(was||a.matches('.wrta,.wrtitle')),wide=on&&dotSpWide();      // 한번 바뀐 뒤에는 단추 · 하루 목표를 눌러도 그대로
  if(on)r.style.setProperty('--sph',dotSpH()+'px');
  const mid=wide&&dotLS().spv==='mid';if(on===was&&wide===key&&mid===c.contains('dotspm'))return;
  c.toggle('dotsp',on);c.toggle('dotspw',wide&&!mid);c.toggle('dotspm',mid);if(mid)wsSide(a.closest('.wrv'));wrRefit();if(on&&a.matches('.wrta'))wrSee(a);
}
function dotSpBar(){      // 글 칸과 키보드 사이의 점선: 끌거나 ↑ ↓ 로 높이를 맞춤. 누르는 동안에도 커서는 글에 그대로
  let d=null;const set=v=>{dotSet({[dotSpKey()]:v});const n=dotSpH();dotSet({[dotSpKey()]:n});document.documentElement.style.setProperty('--sph',n+'px');e.setAttribute('aria-valuenow',String(n))};
  const end=()=>{if(!d)return;d=null;e.classList.remove('on');const t=document.activeElement;if(t&&t.matches('.wrta'))wrSee(t)};
  const e=h('div',{class:'wrspl',role:'slider',tabIndex:0,'aria-orientation':'vertical','aria-label':'키보드 높이 맞추기','aria-valuemin':'160','aria-valuemax':String(Math.max(160,innerHeight-220)),'aria-valuenow':String(dotSpH()),
    onmousedown:x=>x.preventDefault(),
    onpointerdown:x=>{x.preventDefault();d={y:x.clientY,h:dotSpH()};e.setPointerCapture(x.pointerId);e.classList.add('on')},
    onpointermove:x=>{if(d)set(d.h+d.y-x.clientY)},onpointerup:end,onpointercancel:end,
    onkeydown:x=>{const k={ArrowUp:8,ArrowDown:-8}[x.key];if(k){x.preventDefault();x.stopPropagation();set(dotSpH()+k)}}});
  return e;
}
if(DOT_TOUCH){visualViewport.addEventListener('resize',dotFit);visualViewport.addEventListener('scroll',dotFit);document.addEventListener('focusin',dotFit);document.addEventListener('focusout',()=>setTimeout(dotFit,120))}      // 120ms: 다시 그리며 커서가 잠깐 빠졌다 돌아올 때 화면이 깜빡이지 않게

/* ---------- 작품 고르기: 작품마다 도트 표지. 하는 일은 서재와 같은 것 (features/shelf.js) ---------- */
const DOT_FIELD=[...Array(21*11).keys()].map(i=>`M${i%21+.5} ${(i/21|0)+.5}h.01`).join('');
function workGlyphs(){      // 작품마다 다른 그림 (만든 차례로 정하고, 이미 쓴 것은 건너뜀)
  const ks=Object.keys(DOT_GLYPH),used=new Set(),m=new Map();
  sortWorks(LIB.novels,'created').reverse().forEach(n=>{let i=workHash(n.id)%ks.length;for(let k=0;k<ks.length&&used.has(i);k++)i=(i+1)%ks.length;used.add(i);m.set(n.id,ks[i])});return m;
}
function workCover(n,g){
  const e=h('span',{class:'dwcv in','aria-hidden':'true',style:`--c:${coverOf(n)}`});
  e.innerHTML=`<svg viewBox="0 0 21 11"><path class="off" d="${DOT_FIELD}"/><path transform="translate(6 1)" d="${dotPath(g)}"/></svg>`;return e;
}
function dotBrand(){
  if(!Repo.novels||!LIB)return brandEl();const on=wrNow().v==='works'&&!wrNow().page;
  return h('button',{class:'brand workbtn',type:'button','data-tip':'작품 고르기','aria-label':`작품 고르기 · 지금 ‘${workName()}’`,'aria-pressed':String(on),onclick:()=>wrGo({page:false,id:null,ep:null,v:on?null:'works',arch:false})},dotIcon(null,'books'),h('span',{},workName()));
}
function dotWorks(){
  refreshLib();const w=wrNow(),G=workGlyphs(),ar=!!w.arch,L=LIB.novels.filter(n=>!!n.archived===ar),all=ar?L.sort((a,b)=>(b.archivedAt||0)-(a.archivedAt||0)):sortWorks(L,UIP.shSort).sort((a,b)=>!!b.pin-!!a.pin);
  const tile=n=>{
    const cur=n.id===LIB.current,more=wrRO()||ar?null:h('button',{class:'wrb wrflat dbmore',type:'button','data-pop':'1','aria-label':`‘${n.name}’ 메뉴`,onclick:()=>workMenu(more,n)},dotIcon(null,'more'));
    const go=h('button',{class:'dwgo',type:'button','aria-current':cur?'true':null,'data-pop':ar?'1':null,onclick:()=>ar?popMenu(go,[{title:n.name},{label:'복구',fn:()=>restoreWork(n)},{label:'영구 삭제…',fn:()=>purgeWork(n)}]):cur?wrGo({v:null}):switchNovel(n.id)},
      workCover(n,G.get(n.id)),h('b',{},n.name),h('small',{},n.pin&&!ar?dotIcon(null,'pin'):null,(n.stats?fmtLen(n.stats.n)+'자 · ':'')+agoStr(ar?n.archivedAt||n.updated:n.updated)));
    return h('div',{class:'dwork up'+(cur?' cur':''),'data-name':n.name},go,more);
  };
  const grid=h('div',{class:'dwgrid'},...all.map(tile),all.length?null:h('p',{class:'wrhint'},'보관한 작품이 없어요'));
  const q=all.length>8?h('label',{class:'dfield in'},dotIcon(null,'find'),h('input',{type:'search','aria-label':'작품 이름으로 찾기',oninput:e=>grid.querySelectorAll('.dwork').forEach(x=>{x.hidden=!nameMatch(x.dataset.name,e.target.value)})})):null;
  return h('div',{class:'dwv'},h('div',{class:'dbtop'},h('div',{class:'wrtabs in',role:'group','aria-label':'작품과 보관함'},...[[false,'작품','books'],[true,'보관함','box']].map(([k,l,ic])=>dotBtn(ic,l,()=>wrGo({arch:k}),{class:'wrtab','aria-pressed':String(ar===k)}))),q,h('span',{class:'sp'}),wrRO()?null:dotBtn('plus','새 작품',newNovel)),grid);
}
