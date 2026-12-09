/* ============ 집중 모드의 '보기': 포스트잇 · 빗줄기 · 타자기 · 증발 · 소용돌이 · 조리개 ============
   글은 늘 집중 모드의 편집창(.zta)에 그대로 쓰이고 저장돼요 (구분선 · 이어 쓰기 · 따옴표 자동 닫기도 같음). 여기서는 보여 주는 모양만 바꿔요.
   집중 모드는 짧은 아이디어를 여러 장 쳐내는 곳 → 한 카드가 한 덩어리, ⌘N(새 카드)이 장면이 바뀌는 순간.
   집중 모드 목록에서 지금 카드 앞에 있는 카드들이 화면에 옅게 보여요 (⌥←→ 로 넘기는 순서와 같음).
   - 빗줄기: 세로쓰기. 쓰는 줄은 화면 가운데, 다 쓴 줄 · 앞 카드는 오른쪽. 바탕은 줄 · 원고지
   - 타자기: 빗줄기의 가로판. 쓰는 줄은 화면 가운데 높이, 다 쓴 줄 · 앞 카드는 위로. 바탕은 줄 · 모눈 · 점 · 원고지
   빗줄기 · 타자기는 위쪽 막대에서 한 줄 길이(높이 · 너비)를 조절
   - 소용돌이: 빨려 들기(쓰는 자리는 바깥, 쓴 글은 가운데로) · 퍼지기(가운데에서 크게 시작해 바깥으로). ⌘N 이면 앞 카드가 가운데로 빨려 사라짐
   빗줄기 · 타자기의 '먹 번짐'(⋯ 에서): 화선지에 먹으로 쓰듯, 막 친 글자는 젖어 진하게 번졌다가 몇 초에 걸쳐 마른 먹색으로 가라앉음
   - 증발: 포스트잇 자리 그대로, 종이 없이. 쓴 글자는 잠시 뒤 제자리에서 말라 사라짐 (⌥ 누르고 있으면 다시 보임)
   커서: 빗줄기 · 타자기 · 증발은 화살표로 움직여 고칠 수 있음 (세로쓰기는 ↑↓ 한 글자, ←→ 줄). 소용돌이는 흐르듯 쓰기(커서는 글 끝)
   - 조리개: 커서는 화면 한가운데에 고정, 쓰는 글은 왼쪽(뒤)으로 밀려남. 빨리 · 많이 칠수록 조리개가 좁아져 쓰는 자리만 남고, 손을 쉬면 천천히 열림.
     Enter · ⌘N(새 카드)은 셔터: 조리개가 끝까지 닫혔다가 활짝 열리며 새로 시작 (소리 없음)
   - 창밖: 비 오는 유리창. 다 친 글자(한글은 조합이 끝난 글자)는 잠깐 줄에 머물다 하나씩 빙글 돌며 떨어져 화면 아래에 수북이 쌓임.
     ⌘N(새 카드) · 카드 넘기기는 와이퍼: 굵은 막대가 한 번 훑으며 쌓인 글자를 쓸어 냄. 이미 글이 있는 카드는 그 글이 위에서 쏟아져 쌓임. 유리에 맺힌 빗방울(⋯ 에서 끄기 · 옅게 · 보통)
   (예전의 '윤슬'은 빼고, 잠깐 있던 '먹 번짐' 보기는 빗줄기 · 타자기의 옵션으로 옮김: 골라 두었던 사람은 그 보기 + 먹 번짐 켬) */
const ZVIEWS=[['note','포스트잇','▢'],['rain','빗줄기','⋮'],['type','타자기','≡'],['evap','증발','∴'],['spiral','소용돌이','◎'],['iris','조리개','◉'],['glass','창밖','◠']];      // [이름, 보기 이름, 위쪽 막대의 작은 표시]
const ZLIFE=[[4,'빨리'],[9,'보통'],[18,'천천히']];
const ZGRID=[['line','줄'],['grid','원고지'],['none','없음']];
const ZTBG=[['line','줄'],['grid','모눈'],['dot','점'],['ms','원고지'],['none','없음']];
const ZSPAN={rain:[6,40,18],type:[10,60,30],evap:[10,60,24],glass:[10,60,26]};      // 한 줄에 들어가는 글자 수: [가장 짧게, 가장 길게, 처음]
const ZIRIS_SHAPE=[['blade','조리개날'],['round','동그라미']],ZIRIS_DEPTH=[[.45,'살짝'],[.75,'보통'],[1,'깊게']];      // 조리개 모양 · 빨리 쓸 때 얼마나 좁아질지
const ZGLASS_RAIN=[[0,'끄기'],[1,'옅게'],[2,'보통']];      // 창밖: 유리에 맺히는 빗방울 · 창밖 빗줄기
const ZDROP=420,ZWIPE_GO=560,ZWIPE_BACK=460;      // 창밖: 글자가 떨어지는 시간 · 와이퍼가 가고 돌아오는 시간 (ms)
const ZSWIRL=[['in','빨려 들기 (바깥 → 안)'],['out','퍼지기 (안 → 바깥)']];
const ZINK_BLEED=[[0,'끄기'],[2,'옅게'],[5,'보통'],[8,'진하게']],ZINK_DRY=[[3,'빨리'],[6,'보통'],[12,'천천히']];      // 빗줄기 · 타자기의 먹 번짐: 번지는 정도(0 끄기) · 마르는 시간(초)
const ZFS_DEF={note:26,rain:34,type:26,spiral:28,evap:28,iris:30,glass:28};      // 보기마다 어울리는 글자 크기가 달라서 따로 기억
const ZFREE=new Set(['rain','type','evap']);      // 커서를 움직여 고칠 수 있는 보기
const ZPAN=new Set(['rain','type']);      // 끌어서(손가락 · 마우스 · 휠) 앞뒤 글을 둘러볼 수 있는 보기 — 커서는 그대로
let ZV=null;
function zvView(){
  if(UIP.zenView==='ink'||UIP.zenView==='ripple'){      // 예전 보기 → 빗줄기(세로쓰기) · 타자기 + 먹 번짐
    const was=UIP.zenView;UIP.zenView=was==='ink'&&UIP.zenInkDir==='v'?'rain':'type';if(was==='ink'&&!UIP.zenInkB)UIP.zenInkB=5;delete UIP.zenInkDir;saveUIP()}
  return ZVIEWS.some(v=>v[0]===UIP.zenView)?UIP.zenView:'note';
}
const zvName=v=>(ZVIEWS.find(x=>x[0]===v)||ZVIEWS[0])[1];
const zvLife=()=>ZLIFE.some(x=>x[0]===UIP.zenLife)?UIP.zenLife:9;
const zvGrid=()=>ZGRID.some(x=>x[0]===UIP.zenGrid)?UIP.zenGrid:'line';
const zvTypeBg=()=>ZTBG.some(x=>x[0]===UIP.zenTypeBg)?UIP.zenTypeBg:'line';
const zvSpanGet=v=>{const [lo,hi,d]=ZSPAN[v],n=UIP.zenSpan&&UIP.zenSpan[v];return n>=lo&&n<=hi?n:d};
const zvSwirl=()=>UIP.zenSwirl==='out'?'out':'in';
const zvInkBleed=()=>ZINK_BLEED.some(x=>x[0]===UIP.zenInkB)?UIP.zenInkB:0;
const zvInkDry=()=>ZINK_DRY.some(x=>x[0]===UIP.zenInkT)?UIP.zenInkT:6;
const zvIrisShape=()=>UIP.zenIris&&UIP.zenIris.shape==='round'?'round':'blade';
const zvIrisDepth=()=>{const d=UIP.zenIris&&UIP.zenIris.depth;return ZIRIS_DEPTH.some(x=>x[0]===d)?d:.75};
const zvGlassRain=()=>{const r=UIP.zenGlass&&UIP.zenGlass.rain;return ZGLASS_RAIN.some(x=>x[0]===r)?r:1};
const zvCurView=()=>ZEN&&!ZEN.phone?zvView():'note';
const zvVertical=()=>!!ZV&&ZV.v==='rain';      // 세로쓰기: 앞 카드가 오른쪽 → ⌥→ 가 앞 카드
const zvFsDef=()=>{const v=zvCurView();return v==='note'?26:ZFS_DEF[v]};      // 보기마다 처음 글자 크기
function zvFsGet(){const v=zvCurView();if(v==='note')return UIP.zenFs||26;return (UIP.zenFsV&&UIP.zenFsV[v])||ZFS_DEF[v]}
function zvFsSet(n){
  const v=zvCurView();if(v==='note')UIP.zenFs=n;else UIP.zenFsV={...(UIP.zenFsV||{}),[v]:n};saveUIP();
  if(ZV){if(ZV.mw)ZV.mw.clear();ZV.total=null;ZV.lays=new Map();zvRender()}      // 크기를 바꾸면 바로 다시 그림
}

function zvSet(v){UIP.zenView=v;saveUIP();if(ZEN){zenDraw();toast(`보기: ${zvName(v)}`)}}
function zvCycle(){const i=ZVIEWS.findIndex(x=>x[0]===zvView());zvSet(ZVIEWS[(i+1)%ZVIEWS.length][0])}
/* 보기마다 고를 거리 (위쪽 막대 ⋯ 안에서 단추로): [{title, items:[[값, 이름, 골랐는지, 고르면]]}] */
function zvOpts(){
  const cur=zvView(),redraw=()=>{saveUIP();if(ZEN)zenDraw()},seg=(title,list,on,fn)=>({title,items:list.map(([k,n])=>[k,n,k===on,()=>fn(k)])});
  if(cur==='evap')return [seg('마르는 속도',ZLIFE,zvLife(),k=>{UIP.zenLife=k;saveUIP();if(ZV)ZV.spans.forEach(x=>{x._p=-1})})];
  const ink=[seg('먹 번짐',ZINK_BLEED,zvInkBleed(),k=>{const was=!!zvInkBleed();UIP.zenInkB=k;saveUIP();if(was!==!!k)zenSetToggle(true)}),      // 켜고 끌 때는 '마르는 시간' 줄이 생기거나 없어짐
    ...(zvInkBleed()?[seg('마르는 시간',ZINK_DRY,zvInkDry(),k=>{UIP.zenInkT=k;saveUIP()})]:[])];
  if(cur==='rain')return [seg('바탕',ZGRID,zvGrid(),k=>{UIP.zenGrid=k;redraw()}),...ink];
  if(cur==='type')return [seg('바탕',ZTBG,zvTypeBg(),k=>{UIP.zenTypeBg=k;saveUIP()}),...ink];
  if(cur==='iris'){const set=o=>{UIP.zenIris={...(UIP.zenIris||{}),...o};saveUIP()};
    return [seg('모양',ZIRIS_SHAPE,zvIrisShape(),k=>set({shape:k})),seg('좁아지는 정도',ZIRIS_DEPTH,zvIrisDepth(),k=>set({depth:k}))]}
  if(cur==='glass')return [seg('빗방울',ZGLASS_RAIN,zvGlassRain(),k=>{UIP.zenGlass={...(UIP.zenGlass||{}),rain:k};saveUIP();if(ZV)ZV.amb=null})];
  if(cur==='spiral')return [seg('방향',ZSWIRL.map(([k,n])=>[k,n.replace(/ \(.*\)/,'')]),zvSwirl(),k=>{UIP.zenSwirl=k;redraw()})];
  return [];
}
function zvSpanCtl(){      // 한 줄 길이 (글자 수): 빗줄기는 세로 길이 · 나머지는 가로 길이 (먹 번짐 세로쓰기는 세로). 위쪽 막대 ⋯ 안에 (features/divider.js)
  const v=zvCurView();if(!ZSPAN[v])return null;const [lo,hi]=ZSPAN[v];
  return h('input',{type:'range',class:'zspan',min:lo,max:hi,step:1,value:zvSpanGet(v),title:'한 줄에 들어가는 글자 수',
    oninput:e=>{UIP.zenSpan={...(UIP.zenSpan||{}),[v]:+e.target.value};if(ZV){ZV.lays=new Map();zvRender()}},onchange:()=>saveUIP()});
}
function zvChips(){      // 위쪽 막대의 보기 고르기: 지금 보기는 이름까지, 나머지는 작은 표시 하나 (누르면 바로 그 보기)
  const cur=zvView();
  return h('span',{class:'zvchips',role:'radiogroup','aria-label':'보기 (⌥V)'},...ZVIEWS.map(([v,n,g])=>h('button',{class:'zvch'+(v===cur?' on':''),role:'radio','aria-checked':String(v===cur),'aria-label':n,title:`${n} (⌥V 로 차례로)`,onclick:()=>{if(v!==cur)zvSet(v)}},h('i',{'aria-hidden':'true'},g),v===cur?h('span',{},n):null)));
}
function zvFocus(){if(!ZV)return;const t=ZV.ta;if(ZFREE.has(ZV.v)){t.focus();return}const n=t.value.length;t.focus();t.setSelectionRange(n,n)}      // 커서를 움직이는 보기는 자리 그대로
const zvSel=()=>Math.min(ZV.ta.selectionStart,ZV.text.length);
function zvSetSel(i){if(!ZV)return;i=Math.max(0,Math.min(ZV.text.length,i));ZV.ta.setSelectionRange(i,i);ZV.last=performance.now();ZV.pan=0;zvRender()}

/* 집중 모드 목록에서 지금 카드 앞에 있는 카드들 (가까운 것이 끝, 이어 쓴 카드는 한 덩어리로) */
function zvSession(next){      // next 면 지금 카드 뒤의 카드들 (⌥ 로 앞 카드에 돌아갔을 때)
  const out=[];
  for(const id of next?ZEN.ids.slice(ZEN.i+1,ZEN.i+13):ZEN.ids.slice(Math.max(0,ZEN.i-12),ZEN.i)){
    const parts=zUnit(id).map(c=>c.text||''),raw=parts.join('\n'),t=raw.trim();
    if(t)out.push({id,text:t,lead:raw.length-raw.trimStart().length,lens:parts.map(x=>x.length)});      // lead · lens: 이 글의 k 번째 글자가 그 카드 편집창의 몇 번째인지 (zvTaIndex)
  }
  return out;
}

/* zenDraw 가 끝날 때마다 부름: 지금 보기에 맞는 화면을 붙임 */
function zvMount(ta,rid){
  const el=ZEN.el,v=ZEN.phone?'note':zvView(),grid=v==='rain'?zvGrid():null,old=ZV;el.dataset.zv=v;
  const prev=old&&old.rid===rid&&old.v===v&&old.text===ta.value?old:null;      // 같은 카드 · 같은 보기로 다시 그릴 때(분류 바꾸기 등)는 이어 감
  if(old&&old.raf)cancelAnimationFrame(old.raf);ZV=null;
  if(v==='note')return;
  const now=performance.now(),same=old&&old.v===v&&old.grid===grid;
  ZV={v,ta,rid,grid,text:ta.value,times:prev?prev.times:Array(ta.value.length).fill(v==='evap'?now:-1e6),last:0,peek:false,spans:[],lays:new Map(),
    shift:0,pan:0,drag:null,total:null,zoom:prev?prev.zoom:(same?old.zoom:1),col:same?old.col:null,py:same?old.py:null,sess:zvSession(),next:zvSession(true)};
  if(v==='spiral'&&old&&old.v==='spiral'&&old.rid!==rid&&old.text.trim())      // ⌘N · 카드 넘기기: 앞 카드의 소용돌이가 가운데로 빨려 사라짐
    ZV.ghost={kind:zvSwirl(),text:old.text,g:old.lastG,zoom:old.zoom,shift:old.shift,t0:now};
  if(v==='iris'){      // 처음 열 때 · ⌘N · 카드 넘기기: 셔터 (앞 카드의 쓰던 줄은 닫히는 동안 그대로 보임)
    const was=old&&old.v==='iris';
    ZV.ir=was?old.ir:0;ZV.irT=was?old.irT:now;ZV.ix=null;
    if(!was||old.rid!==rid)zvShutter(now,was?zvIrisLine(old.text,old.text.length):null,!was);
    else if(old.shut)ZV.shut=old.shut;
  }
  if(v==='glass'){      // drop[i]: 다 친 때 (null: 조합 중 · -1: 이미 떨어짐). pile: 떨어지는 · 쌓인 · 쓸려 나가는 글자들
    const was=old&&old.v==='glass',stay=was&&old.rid===rid;
    ZV.drop=prev&&prev.drop?prev.drop:Array(ta.value.length).fill(-1);ZV.amb=was?old.amb:null;ZV.gy=stay?old.gy:null;
    ZV.pile=was?old.pile:[];ZV.hm=was?old.hm:null;ZV.pl=was?old.pl:null;ZV.plx=was?old.plx:null;
    if(stay){ZV.wipe=old.wipe;ZV.seed=old.seed;ZV.seedAt=old.seedAt}
    else{
      ZV.seed=ta.value.replace(/\s/g,'').slice(-400);ZV.seedAt=now;      // 이 카드에 이미 있던 글은 위에서 쏟아져 쌓임
      if(was){
        for(const [ch,x,y,f] of old.live||[])ZV.pile.push({ch,x,y,a:0,vx:0,vy:0,va:(Math.random()-.5)*.006,s:0,fs:f,t:now});      // 앞 카드의 쓰던 글자도 떨어뜨리고
        if(ZV.pile.length){ZV.wipe={t0:now};ZV.seedAt=now+ZWIPE_GO}      // 와이퍼가 쓸고 지나간 뒤에
      }
    }
    ta.addEventListener('compositionstart',()=>{if(ZV)ZV.comp=true});
    ta.addEventListener('compositionend',()=>{if(ZV)ZV.comp=false});
  }
  ta.addEventListener('input',zvInput);
  ta.addEventListener('keydown',zvKey);
  ['select','keyup','mouseup'].forEach(t=>ta.addEventListener(t,()=>{if(ZV&&ZFREE.has(ZV.v))zvRender()}));      // 따옴표 자동 닫기처럼 커서만 옮겨도 다시 그림
  const grab=e=>{if(e.button!==0)return;e.preventDefault();zvFocus();
    const t=ZV&&ZV.tapAt;if(t&&performance.now()-t.t<800){const re=()=>{if(ZV&&ZV.tapAt===t)ZV.ta.setSelectionRange(t.i,t.i)};re();setTimeout(re,0);setTimeout(re,80)}};      // 아이패드: 포커스를 주면 커서가 글 끝으로 가는 일이 있어서 누른 자리로 다시
  if(v==='evap'){      // 누른 글자 앞 · 뒤에 커서 · 포스트잇 없이 화면 가운데에 글씨만. 쓰는 줄은 화면 가운데 높이에 고정
    const lay=h('div',{class:'zviz',onmousedown:grab,onclick:e=>{const s=e.target;if(s._i===undefined)return;const r=s.getBoundingClientRect();zvSetSel(s._i+(e.clientX>r.left+r.width/2?1:0))}},h('div',{class:'zevap'},h('div',{class:'zevt'})),h('div',{class:'zvhint'},'⌘N 새 카드 · ⌥ 누르고 있으면 사라진 글이 다시 보여요 · ⌥←→ 카드 넘기기 · ⌘+ ⌘− 글자 크기 · ⌥V 보기 · Esc 닫기'));
    el.querySelector('.zrow').after(lay);ZV.lay=lay;ZV.box=lay.querySelector('.zevt');
  }else{
    const nav=v==='glass'?'⌘N 와이퍼(새 카드) · 다 친 글자는 떨어져 쌓여요 · ⌥←→ 카드 넘기기':v==='iris'?'Enter · ⌘N 셔터(새로 시작) · 빨리 쓸수록 조리개가 좁아져요 · ⌥←→ 카드 넘기기':v==='rain'?'⌥→ 앞 카드 · ⌥← 다음 카드':'⌥←→ 카드 넘기기',move=ZFREE.has(v)?' · 화살표로 고치기':'',pan=ZPAN.has(v)?' · 끌어서 둘러보기 · 누른 자리에 커서':'';
    const lay=h('div',{class:'zviz',onmousedown:grab},h('div',{class:'zvhint'},`${v==='glass'?'':'⌘N 새 카드 · '}${nav}${move}${pan} · ⌘+ ⌘− 글자 크기 · ⌥V 보기 · Esc 닫기`));
    if(ZPAN.has(v))zvPanBind(lay);
    ZV.cv=h('canvas',{});ZV.ctx=ZV.cv.getContext('2d');ZV.mw=new Map();lay.prepend(ZV.cv);
    el.querySelector('.zrow').after(lay);ZV.lay=lay;
  }
  zvColors();zvRender();
  if(ZV.cv||v==='evap')ZV.raf=requestAnimationFrame(zvLoop);
  setTimeout(()=>{if(!ZV)return;ZV.ta.focus()},30);
}
function zvColors(){
  if(!ZV)return;const cs=getComputedStyle(ZEN.el),c=document.createElement('canvas').getContext('2d');
  ZV.ink=cs.getPropertyValue('--ink').trim()||'#1d1d1f';ZV.acc=cs.getPropertyValue('--acc').trim()||'#2f5b86';
  c.fillStyle=ZV.ink;const f=c.fillStyle;      // #rrggbb 또는 rgba(…) 로 바뀜
  const rgbOf=f=>(f[0]==='#'?[1,3,5].map(i=>parseInt(f.slice(i,i+2),16)):(f.match(/[\d.]+/g)||[0,0,0]).slice(0,3).map(Number));
  c.fillStyle=cs.getPropertyValue('--bg').trim()||'#ffffff';const bg=rgbOf(c.fillStyle),ink=rgbOf(f);
  ZV.inkA=ink;ZV.dry=ink.map((v,k)=>Math.round(v*.74+bg[k]*.26));      // 마른 먹: 먹색에 바탕색을 조금 섞음
  ZV.rgb=f[0]==='#'?[1,3,5].map(i=>parseInt(f.slice(i,i+2),16)).join(','):(f.match(/[\d.]+/g)||[0,0,0]).slice(0,3).join(',');
  ZV.font=getComputedStyle(ZV.lay||ZV.box||ZEN.el).fontFamily;
}
function zvInput(){
  if(!ZV)return;const nv=ZV.ta.value,ov=ZV.text,now=performance.now();
  let p=0;while(p<ov.length&&p<nv.length&&ov[p]===nv[p])p++;
  let s=0;while(s<ov.length-p&&s<nv.length-p&&ov[ov.length-1-s]===nv[nv.length-1-s])s++;
  ZV.times=ZV.times.slice(0,p).concat(Array(nv.length-p-s).fill(now),ZV.times.slice(ov.length-s));
  if(ZV.drop)ZV.drop=ZV.drop.slice(0,p).concat(Array(nv.length-p-s).fill(null),ZV.drop.slice(ov.length-s));
  if(ZV.v==='iris'&&nv.length>ov.length&&nv.slice(p,nv.length-s).includes('\n'))zvShutter(now,zvIrisLine(ov,p),false);      // Enter: 셔터
  ZV.text=nv;ZV.last=now;ZV.pan=0;zenQuiet();zvRender();
}

/* 화살표: 세로쓰기는 ↑↓ 한 글자 · ← 다음 줄 · → 앞 줄. 타자기는 ↑↓ 줄. 흐르듯 쓰기 보기는 막음 */
function zvKey(e){
  if(!ZV||e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return;
  const k=e.key;if(!/^(Arrow|Home|End|Page)/.test(k))return;
  ZV.pan=0;      // 둘러보던 화면은 쓰는 자리로
  if(ZV.v==='evap')return;      // 가로 글이라 편집창 그대로
  if(!ZFREE.has(ZV.v)||e.shiftKey||/^Page/.test(k)){e.preventDefault();return}
  const s=zvSel();
  if(ZV.v==='type'){if(k==='ArrowUp'||k==='ArrowDown'){e.preventDefault();zvMoveLine(k==='ArrowUp'?-1:1)}return}      // ←→ · Home · End 는 편집창 그대로
  if(k==='Home'||k==='End')return;
  e.preventDefault();
  if(k==='ArrowUp')zvSetSel(s-1);else if(k==='ArrowDown')zvSetSel(s+1);
  else zvMoveLine(k==='ArrowLeft'?1:-1);      // 세로쓰기: ← 는 다음 줄(왼쪽), → 는 앞 줄(오른쪽)
}
function zvMoveLine(d){      // d=1 다음 줄 · -1 앞 줄. 같은 높이(세로) · 같은 너비(가로)에 가장 가까운 자리로
  const P=ZV.pos;if(!P)return;const s=zvSel(),[l,x]=P[s];
  for(let t=l+d,n=0;n<400;t+=d,n++){
    let best=-1,bd=Infinity;
    for(let i=0;i<P.length;i++)if(P[i][0]===t){const dd=Math.abs(P[i][1]-x);if(dd<bd){bd=dd;best=i}}
    if(best>=0)return zvSetSel(best);
    if(t<P[0][0]||t>P[P.length-1][0])return zvSetSel(d>0?ZV.text.length:0);
  }
}
/* --- 누른 자리에 커서 (빗줄기 · 타자기): 화면에 보이는 자리 (x,y) 에서 가장 가까운 커서 자리 (지금 카드 글 안). 너무 멀면 -1 ---
   빗줄기: 가까운 줄(세로 줄)을 먼저, 그 줄에서 가까운 칸 · 타자기: 가까운 줄을 먼저, 그 줄에서 가까운 글자 사이 */
function zvHitAt(x,y){      // → {i} 지금 카드의 커서 자리 · {s,k} 앞 · 뒤 카드 s 의 k 번째 글자 · null
  const P=ZV&&ZV.pos,H=ZV&&ZV.hit;if(!P||!H)return null;
  const vert=ZV.v==='rain',line=vert?H.col-(x-H.W/2)/H.P:(y-H.yc)/H.lh+H.py;      // 누른 자리의 줄 번호 (소수)
  const all=[];for(let i=0;i<=ZV.text.length;i++)if(P[i])all.push([P[i][0],P[i][1],null,i]);
  for(const q of ZV.opos||[])all.push(q);
  let bl=Infinity;for(const q of all)bl=Math.min(bl,Math.abs(q[0]-line));
  if(bl>1.2)return null;      // 빈 곳
  let best=null,bd=Infinity;
  for(const q of all){if(Math.abs(q[0]-line)>bl+.01)continue;
    const d=vert?Math.abs(H.top+q[1]*H.C-y):Math.abs(H.x0+q[1]-x);if(d<bd){bd=d;best=q}}
  return best&&(best[2]?{s:best[2],k:best[3]}:{i:best[3]});
}
function zvTaIndex(s,k){      // 앞 · 뒤 카드 글(다듬은 글)의 k 번째 → 그 카드 편집창의 자리 (이어 쓴 카드는 구분선 줄만큼 밀림)
  let at=k+s.lead,acc=0;
  for(let j=0;j<s.lens.length;j++){if(at<=acc+s.lens[j])return at+j*(ZDIV.length+1);acc+=s.lens[j]+1}
  return at+(s.lens.length-1)*(ZDIV.length+1);
}
function zvTapSel(e){      // 지금 카드: 화면은 그대로 두고 커서만 그 자리로 · 앞 · 뒤 카드: 그 카드로 넘어가 누른 자리에 커서
  if(!ZV||!ZPAN.has(ZV.v))return;
  const r=ZV.lay.getBoundingClientRect(),hit=zvHitAt(e.clientX-r.left,e.clientY-r.top);if(!hit)return;
  if(hit.s){const at=ZEN.ids.indexOf(hit.s.id);if(at<0)return;const p=zvTaIndex(hit.s,hit.k);ZEN.selAt=p;zenSwitch(hit.s.id,at>ZEN.i?1:-1);
    const t=ZV&&ZV.ta;if(t){t.focus();t.setSelectionRange(p,p);ZV.tapAt={i:p,t:performance.now()}}return}      // 누른 손짓 안에서 바로 포커스 (아이패드 키보드가 내려가지 않게)
  const i=hit.i,k=ZV.v==='rain'?'col':'py',cur=ZV[k];
  ZV.ta.setSelectionRange(i,i);ZV.last=performance.now();ZV.tapAt={i,t:performance.now()};
  if(cur!==null&&cur!==undefined)ZV.pan=cur-ZV.pos[i][0];
  zvRender();
}
/* --- 끌어서 둘러보기 (빗줄기 · 타자기): 화면만 움직이고 커서는 그대로. 다시 치거나 · 화살표를 누르면 쓰는 자리로 돌아옴
   빗줄기: 오른쪽으로 끌면 왼쪽(뒤) 글이, 왼쪽으로 끌면 오른쪽(앞) 글이 · 타자기: 아래로 끌면 위(앞) 글이 --- */
function zvPanAt(k,at,lo,hi,step){      // 커서 자리 at 에서 pan 만큼 옮긴 자리 (글이 있는 데까지만) · 끄는 중에는 손을 바로 따라감
  ZV.panLo=lo-at;ZV.panHi=Math.max(lo,hi)-at;ZV.panStep=step;ZV.pan=Math.max(ZV.panLo,Math.min(ZV.panHi,ZV.pan));
  const t=at+ZV.pan;if(ZV.drag){ZV[k]=t;return t}
  return zvEase(k,t,ZV.pan?.3:.2);
}
function zvPanBy(px){if(!ZV||!ZV.panStep)return;const lo=ZV.panLo??-1e9,hi=ZV.panHi??1e9;ZV.pan=Math.max(lo,Math.min(hi,ZV.pan+px/ZV.panStep))}
function zvPanBind(lay){
  const sgn=()=>ZV&&ZV.v==='rain'?1:-1;      // 빗줄기: 손가락을 오른쪽으로 → 화면이 따라 오른쪽 · 타자기: 아래로 → 아래
  lay.addEventListener('pointerdown',e=>{
    if(!ZV||(e.pointerType==='mouse'&&e.button!==0))return;
    ZV.drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
  });
  lay.addEventListener('pointermove',e=>{
    const d=ZV&&ZV.drag;if(!d||d.id!==e.pointerId)return;
    const dx=e.clientX-d.x,dy=e.clientY-d.y;
    if(!d.moved){if(Math.hypot(dx,dy)<8)return;d.moved=true;try{lay.setPointerCapture(e.pointerId)}catch(err){}lay.classList.add('zvpan')}
    zvPanBy(sgn()*(ZV.v==='rain'?dx:dy));d.x=e.clientX;d.y=e.clientY;
  });
  const end=e=>{
    const d=ZV&&ZV.drag;if(!d||d.id!==e.pointerId)return;ZV.drag=null;lay.classList.remove('zvpan');
    if(!d.moved&&e.type==='pointerup')zvTapSel(e);      // 끌지 않고 뗐으면: 누른 자리에 커서 (키보드 · 포커스는 mousedown 에서)
  };
  lay.addEventListener('pointerup',end);lay.addEventListener('pointercancel',end);
  lay.addEventListener('wheel',e=>{      // 휠 · 트랙패드: 아래(오른쪽)로 굴리면 뒤 글 쪽으로
    if(!ZV||e.ctrlKey)return;e.preventDefault();
    const k=e.deltaMode===1?(ZV.panStep||30):e.deltaMode===2?innerHeight:1;
    const d=ZV.v==='rain'?(Math.abs(e.deltaX)>Math.abs(e.deltaY)?-e.deltaX:e.deltaY):e.deltaY;
    zvPanBy(d*k);
  },{passive:false});
}
function zvRender(){
  if(!ZV)return;
  if(ZV.v==='spiral'&&ZV.mw&&zvSwirl()==='in'){      // 새로 쓴 만큼 나선을 따라 밀어 넣는 움직임 (한 번에 휙 넘어가지 않게)
    const tot=zvVortexLen(ZV.text);if(ZV.total!==null)ZV.shift=Math.max(-6,Math.min(6,ZV.shift+tot-ZV.total));ZV.total=tot;
  }
  if(ZV.v==='evap')zvBuildEvap();
}

/* --- 증발 --- */
function zvBuildEvap(){
  const t=ZV.text,sel=zvSel();let start=Math.max(0,t.length-1600);
  if(start>0){const nl=t.indexOf('\n',start);start=nl<0?start:nl+1}if(sel<start)start=0;
  const f=document.createDocumentFragment();ZV.spans=[];
  for(let i=start;i<=t.length;i++){
    if(i===sel)f.append(h('span',{class:'zvc'}));      // 커서는 실제 자리에
    if(i===t.length)break;
    if(t[i]==='\n'){f.append('\n');continue}
    const s=document.createElement('span');s.textContent=t[i];s._i=i;s._p=-1;ZV.spans.push(s);f.append(s);
  }
  const fs=zvFsGet(),bx=ZV.box;bx.style.fontSize=fs+'px';bx.style.width=`min(${Math.round(zvSpanGet('evap')*fs)}px, calc(100vw - 80px))`;
  bx.replaceChildren(f);
  const c=bx.querySelector('.zvc');if(c)bx.style.transform=`translate(-50%,${-Math.round(c.offsetTop+c.offsetHeight/2)}px)`;      // 커서 줄을 화면 가운데 높이에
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
const zvFade=(i,now)=>i<0?1:Math.min(1,(now-ZV.times[i])/160);      // 막 친 글자는 살짝 떠오름 (i<0: 앞 카드 글자)
/* 먹 번짐 (빗줄기 · 타자기의 옵션): 글자 하나를 그리기 전에 색 · 번짐을 맞춤. 막 친 글자는 진한 먹이 번졌다가(앞 22%) 마른 먹색으로.
   마른 글자는 자리마다 먹 농도가 조금씩 달라 붓으로 쓴 듯 (늘 같은 값). 돌려주는 값은 곱할 투명도 */
function zvInkPaint(i,now,b,dry){
  const c=ZV.ctx,r=i>=0?Math.sin(i*12.9898)*43758.5453:0,o=i>=0?1-(r-Math.floor(r))*.2:.9;
  const t=i>=0?(now-ZV.times[i])/dry:1;
  if(t>=1){c.fillStyle=`rgb(${ZV.dry})`;if(c.shadowBlur)c.shadowBlur=0;return o}
  const k=t<.22?0:Math.pow((t-.22)/.78,.8),mix=ZV.dry.map((v,j)=>Math.round(ZV.inkA[j]*(1-k)+v*k));
  c.fillStyle=`rgb(${mix})`;c.shadowColor=`rgba(${ZV.rgb},${(.6*(1-k)+.15*k).toFixed(3)})`;
  c.shadowBlur=b*ZV.dpr*(t<.22?.8+t/.22*.6:1.4*(1-k)+.4*k);
  return 1-(1-o)*k;
}
function zvPut(ch,x,y,a,sc,alpha){      // (x,y) 에 a 만큼 돌려 sc 배 크기로 한 글자
  const D=ZV.dpr,c=Math.cos(a)*sc*D,s=Math.sin(a)*sc*D;ZV.ctx.globalAlpha=alpha;ZV.ctx.setTransform(c,s,-s,c,D*x,D*y);ZV.ctx.fillText(ch,0,0);
}
function zvText(fs,color){const c=ZV.ctx;c.font=`${fs}px ${ZV.font}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle=color||ZV.ink}
function zvBlinkOff(now){return now-ZV.last>600&&now%1060>530}
function zvCaretBar(x,y,a,len){if(zvBlinkOff(performance.now()))return;const D=ZV.dpr,c=Math.cos(a)*D,s=Math.sin(a)*D;ZV.ctx.globalAlpha=1;ZV.ctx.setTransform(c,s,-s,c,D*x,D*y);ZV.ctx.fillStyle=ZV.acc;ZV.ctx.fillRect(-1,-len/2,2,len)}
const zvEase=(k,t,f)=>{if(ZV[k]===null||ZV[k]===undefined)ZV[k]=t;ZV[k]+=(t-ZV[k])*f;if(Math.abs(t-ZV[k])<.002)ZV[k]=t;return ZV[k]};

/* --- 세로쓰기 칸 배치: 한 칸에 한 글자. 앞 카드 사이는 한 줄 비움. pos[i] = 글자 i 앞 커서 자리 [줄, 칸]
   wrap 이면 낱말이 줄 끝에서 갈라지지 않게 다음 줄로 (원고지는 칸대로 그냥 채움) --- */
function zvVLay(rows,indent,wrap){
  const cells=[],pos=[],opos=[];let col=0,row=indent;
  const lay=(t,old,s)=>{
    for(let i=0;i<t.length;i++){
      const ch=t[i];
      if(ch==='\n'){if(!old)pos[i]=[col,row];else opos.push([col,row,s,i]);col++;row=indent;continue}
      if(wrap&&row>0&&ch!==' '&&(i===0||/\s/.test(t[i-1]))){let L=0;while(i+L<t.length&&!/\s/.test(t[i+L]))L++;if(L<=rows&&row+L>rows){col++;row=0}}
      if(row>=rows){col++;row=0}
      if(!old)pos[i]=[col,row];else opos.push([col,row,s,i]);cells.push([col,row,ch,old?-1:i]);row++;
    }
    if(old)opos.push([row>=rows?col+1:col,row>=rows?0:row,s,t.length]);
  };
  for(const s of ZV.sess){lay(s.text,true,s);col+=2;row=indent}
  lay(ZV.text,false);
  if(row>=rows){col++;row=0}
  pos[ZV.text.length]=[col,row];
  const mark=cells.length;      // 여기부터는 지금 카드 뒤의 카드들 (왼쪽에 옅게)
  for(const s of ZV.next){col+=2;row=indent;lay(s.text,true,s)}
  for(let k=mark;k<cells.length;k++)cells[k][3]=-2;
  ZV.opos=opos;      // 앞 · 뒤 카드 글자 자리 (누르면 그 카드로)
  return{cells,pos};
}
/* 글자의 실제 잉크 가운데를 (x,y) 에 (따옴표 · 마침표는 글꼴에서 위쪽 · 아래쪽에 치우쳐 있어서) */
function zvPutInk(ch,x,y,a,sc,alpha){
  const m=ZV.ctx.measureText(ch),cx=(m.actualBoundingBoxRight-m.actualBoundingBoxLeft)/2,cy=(m.actualBoundingBoxDescent-m.actualBoundingBoxAscent)/2;
  const D=ZV.dpr,c=Math.cos(a)*sc*D,s=Math.sin(a)*sc*D;ZV.ctx.globalAlpha=alpha;ZV.ctx.setTransform(c,s,-s,c,D*x,D*y);ZV.ctx.fillText(ch,-cx,-cy);
}
/* 세로쓰기의 글자 하나: 여는 따옴표는 칸의 왼쪽 위, 닫는 따옴표는 오른쪽 아래. 괄호 · 꺾쇠 · 줄표 · 줄임표는 눕혀서 가운데, 마침표 · 쉼표는 오른쪽 위 */
const ZV_ROT='「」『』()（）〈〉《》<>＜＞【】〔〕〖〗〘〙［］[]｛｝{}—―–-~～…‥:：';      // 세로쓰기에서 눕히는 글자: 괄호 · 꺾쇠 · 줄표 · 물결 · 줄임표
function zvVChar(ch,x,y,C,a){
  if('“‘'.includes(ch))return zvPutInk(ch,x-C*.22,y-C*.22,0,1,a);
  if('”’'.includes(ch))return zvPutInk(ch,x+C*.22,y+C*.22,0,1,a);
  if(ZV_ROT.includes(ch))return zvPutInk(ch,x,y,Math.PI/2,1,a);
  if('.,。、·'.includes(ch))return zvPutInk(ch,x+C*.24,y-C*.24,0,1,a);
  zvPut(ch,x,y,0,1,a);
}
/* 빗줄기: 쓰는 줄(커서 줄)은 화면 가운데, 다 쓴 줄 · 앞 카드는 오른쪽으로, 뒤 카드는 왼쪽에 옅게. 바탕은 줄 · 원고지 · 없음 */
function zvRainGrid(now,W,H){
  const c2=ZV.ctx,D=ZV.dpr,fs=zvFsGet(),bg=ZV.grid,ms=bg==='grid';
  const C=Math.round(fs*(ms?1.3:1.12)),P=ms?C+Math.round(C*.3):Math.round(fs*1.95);      // C: 글자 칸 높이 · P: 줄 간격
  const rows=Math.max(5,Math.min(zvSpanGet('rain'),Math.floor((H-170)/C))),top=Math.round((H-rows*C)/2);
  const {cells,pos}=zvVLay(rows,ms?1:0,!ms);ZV.pos=pos;
  const [cc,cr]=pos[zvSel()],col=zvPanAt('col',cc,0,Math.max(pos[ZV.text.length][0],cells.length?cells[cells.length-1][0]:0),P);
  ZV.hit={W,col,P,top,C};      // 누른 자리 → 커서 (zvHitAt)
  const X=c=>W/2+(col-c)*P,fadeR=x=>x<=W/2?1:Math.max(0,1-(x-W/2)/(W/2)*.92);      // 오른쪽(다 쓴 줄)으로 갈수록 옅게
  const fadeL=x=>x>=W/2?1:Math.max(0,1-(W/2-x)/(W/2)*.92);      // 왼쪽(뒤 카드)도 멀수록 옅게
  const last=pos[ZV.text.length][0],c0=Math.floor(col-(W/2)/P)-1,c1=Math.ceil(col+(W/2)/P)+1;
  c2.setTransform(D,0,0,D,0,0);c2.lineWidth=1;
  if(ms){      // 원고지: 붉은 칸
    c2.strokeStyle='rgb(206,84,64)';
    for(let c=c0;c<=c1;c++){
      const x=Math.round(X(c)-C/2)+.5,a=fadeR(X(c))*(c>last?.35:.5);if(a<=.02)continue;
      c2.globalAlpha=a;c2.strokeRect(x,top+.5,C,rows*C);c2.beginPath();
      for(let r=1;r<rows;r++){c2.moveTo(x,top+r*C+.5);c2.lineTo(x+C,top+r*C+.5)}
      c2.stroke();
    }
  }else if(bg==='line'){      // 줄: 줄과 줄 사이에 세로선
    c2.strokeStyle=ZV.ink;
    for(let c=c0;c<=c1;c++){const x=Math.round(X(c)+P/2)+.5,a=fadeR(X(c))*.13;if(a<=.01)continue;
      c2.globalAlpha=a;c2.beginPath();c2.moveTo(x,top-C*.4);c2.lineTo(x,top+rows*C+C*.4);c2.stroke()}
  }
  zvText(fs,ZV.ink);const ib=zvInkBleed(),idry=zvInkDry()*1000;
  for(const [c,r,ch,i] of cells){
    const x=X(c);if(x<-C||x>W+C)continue;let a=i===-2?fadeL(x)*.45:fadeR(x)*zvFade(i,now)*(i<0?.6:1);if(a<=.01)continue;
    if(ib)a*=zvInkPaint(i,now,ib,idry);
    zvVChar(ch,x,top+r*C+C/2,C,a);
  }
  c2.globalAlpha=1;c2.shadowBlur=0;
  if(!zvBlinkOff(now)){c2.setTransform(D,0,0,D,0,0);c2.fillStyle=ZV.acc;c2.fillRect(X(cc)-C*.38,top+cr*C+1,C*.76,2)}
}

/* --- 타자기: 빗줄기의 가로판. 쓰는 줄은 화면 가운데 높이에 고정, 다 쓴 줄 · 앞 카드는 위로, 뒤 카드는 아래에 옅게 --- */
function zvWrap(t,fs,maxW){      // 줄 나누기: [{s,e}] (e 는 줄 끝, 줄바꿈 문자 앞). 띄어쓰기에서 끊기
  const out=[];let s=0;
  for(const para of t.split('\n')){
    let ls=s,w=0,lastSp=-1;
    for(let i=s;i<s+para.length;i++){
      const cw=zvMeasure(t[i],fs);if(t[i]===' ')lastSp=i;
      if(w+cw>maxW&&i>ls){const cut=lastSp>ls?lastSp+1:i;out.push({s:ls,e:cut});ls=cut;lastSp=-1;w=0;for(let j=ls;j<i;j++)w+=zvMeasure(t[j],fs)}
      w+=cw;
    }
    out.push({s:ls,e:s+para.length});s+=para.length+1;
  }
  return out;
}
function zvTypewriter(now,W,H){
  const c2=ZV.ctx,D=ZV.dpr,fs=zvFsGet(),bg=zvTypeBg(),ms=bg==='ms',t=ZV.text,sel=zvSel(),n=zvSpanGet('type');
  const C=Math.round(fs*1.3),lh=ms?Math.round(C*1.3):Math.round(fs*1.9);      // C: 원고지 칸 · lh: 줄 간격
  const cols=ms?Math.max(5,Math.min(n,Math.floor((W-80)/C))):0,PW=ms?cols*C:Math.min(W-80,n*fs);
  const x0=Math.round(W/2-PW/2),yc=Math.round(H/2);
  const key=fs+'|'+PW,cache=x=>{const k=key+'|'+x;let v=ZV.lays.get(k);if(!v){v=zvWrap(x,fs,PW);ZV.lays.set(k,v)}return v};
  /* 줄마다 [x, 글자, i] (i<0: 앞 카드). pos[i] = 글자 i 앞 커서 자리 [줄, x] */
  const rows=[],pos=[];
  const opos=[];ZV.opos=opos;      // 앞 · 뒤 카드 글자 자리 (누르면 그 카드로)
  const put=(txt,old,s)=>{
    if(ms){      // 원고지: 한 칸에 한 글자
      let r=rows.length,c=0;rows.push([]);
      for(let i=0;i<txt.length;i++){const ch=txt[i];
        if(ch==='\n'){if(!old)pos[i]=[r,c*C];else opos.push([r,c*C,s,i]);rows.push([]);r++;c=0;continue}
        if(c>=cols){rows.push([]);r++;c=0}
        if(!old)pos[i]=[r,c*C];else opos.push([r,c*C,s,i]);rows[r].push([c*C+C/2,ch,old?-1:i]);c++;
      }
      if(!old){if(c>=cols){rows.push([]);r++;c=0}pos[txt.length]=[r,c*C]}else opos.push([r,c*C,s,txt.length]);
      return;
    }
    const base=rows.length,L=old?cache(txt):zvWrap(txt,fs,PW);
    L.forEach((l,k)=>{const row=[];let x=0;
      for(let i=l.s;i<=l.e;i++){if(!old&&(!pos[i]||i<l.e))pos[i]=[base+k,x];else if(old)opos.push([base+k,x,s,i]);if(i<l.e){row.push([x,txt[i],old?-1:i]);x+=zvMeasure(txt[i],fs)}}
      rows.push(row)});
  };
  for(const x of ZV.sess){put(x.text,true,x);rows.push([])}      // 카드 사이는 한 줄 비움
  put(t,false);ZV.pos=pos;
  const mark=rows.length;      // 여기부터는 지금 카드 뒤의 카드들 (아래쪽에 옅게)
  for(const x of ZV.next){rows.push([]);put(x.text,true,x)}
  for(let r=mark;r<rows.length;r++)rows[r].forEach(c=>{c[2]=-2});
  const [cl,cx]=pos[sel],py=zvPanAt('py',cl,0,rows.length-1,lh),Y=r=>yc+(r-py)*lh;
  ZV.hit={x0,yc,py,lh};      // 누른 자리 → 커서 (zvHitAt)
  const fade=y=>y<=yc?Math.max(0,1-(yc-y)/yc*.92):Math.max(0,1-(y-yc)/(H-yc)*.9);      // 위(다 쓴 줄) · 아래(뒤 카드)로 갈수록 옅게
  const last=pos[t.length][0],r0=Math.floor(py-yc/lh)-1,r1=Math.ceil(py+(H-yc)/lh)+1;
  c2.setTransform(D,0,0,D,0,0);c2.lineWidth=1;
  if(bg==='ms'){      // 원고지: 붉은 칸
    c2.strokeStyle='rgb(206,84,64)';
    for(let r=r0;r<=r1;r++){const y=Math.round(Y(r)-C/2)+.5,a=fade(Y(r))*(r>last?.35:.5);if(a<=.02)continue;
      c2.globalAlpha=a;c2.strokeRect(x0+.5,y,cols*C,C);c2.beginPath();for(let k=1;k<cols;k++){c2.moveTo(x0+k*C+.5,y);c2.lineTo(x0+k*C+.5,y+C)}c2.stroke()}
  }else if(bg!=='none'){
    const pad=Math.round(fs*.6),xa=x0-pad,xb=x0+PW+pad,g=lh/2;c2.strokeStyle=c2.fillStyle=ZV.ink;
    for(let r=r0;r<=r1;r++){const yb=Y(r)+lh/2,a=fade(Y(r));if(a<=.02)continue;      // 줄 하나의 아래쪽 경계
      if(bg==='line'){c2.globalAlpha=a*.16;c2.beginPath();c2.moveTo(xa,Math.round(Y(r)+fs*.72)+.5);c2.lineTo(xb,Math.round(Y(r)+fs*.72)+.5);c2.stroke()}
      else for(let q=0;q<2;q++){const y=Math.round(yb-q*g)+.5;
        if(bg==='grid'){c2.globalAlpha=a*.09;c2.beginPath();c2.moveTo(xa,y);c2.lineTo(xb,y);for(let x=xa;x<=xb+.5;x+=g){c2.moveTo(Math.round(x)+.5,y);c2.lineTo(Math.round(x)+.5,y-g)}c2.stroke()}
        else{c2.globalAlpha=a*.28;for(let x=xa;x<=xb+.5;x+=g){c2.beginPath();c2.arc(x,y,1.1,0,Math.PI*2);c2.fill()}}}
    }
  }
  zvText(fs,ZV.ink);c2.textAlign=ms?'center':'left';const ib=zvInkBleed(),idry=zvInkDry()*1000;
  for(let r=Math.max(0,r0);r<=Math.min(rows.length-1,r1);r++){const y=Y(r),fa=fade(y);if(fa<=.01)continue;
    for(const [x,ch,i] of rows[r]){let a=i===-2?fa*.45:fa*zvFade(i,now)*(i<0?.6:1);if(a<=.01)continue;
      if(ib)a*=zvInkPaint(i,now,ib,idry);
      const pu=ms&&'.,·。、!?'.includes(ch);      // 원고지의 마침표 · 쉼표는 칸의 왼쪽 아래
      zvPut(ch,x0+x-(pu?C*.26:0),y+(pu?C*.22:0),0,1,a)}}
  c2.globalAlpha=1;c2.shadowBlur=0;
  if(!zvBlinkOff(now)){c2.setTransform(D,0,0,D,0,0);c2.fillStyle=ZV.acc;const xc=x0+cx+(ms?2:0);c2.fillRect(xc-1,Y(cl)-fs*.55,2,fs*1.1)}
}

/* --- 아르키메데스 나선 r = r0 + b(θ-θ0), 시계 방향, 글자 머리는 바깥쪽. Enter 는 잠깐 빈자리. 커서는 sel 자리 --- */
function zvSpiral(str,base,fs,th0,ring,sel){
  const b=ring/(2*Math.PI),r0=fs*1.15,R=t=>r0+b*(t-th0),out=[];
  const at=t=>{const r=R(t),c=Math.cos(t),s=Math.sin(t);return{x:r*c,y:r*s,r,a:Math.atan2(b*s+r*c,b*c-r*s)}};
  let t=th0,maxR=r0,ct=null;if(sel===undefined)sel=str.length;
  for(let i=0;i<str.length;i++){
    if(i===sel)ct=t;
    const ch=str[i];if(ch==='\n'){t+=fs*1.6/Math.hypot(R(t),b);continue}
    const d=zvMeasure(ch,fs)*1.05/Math.hypot(R(t),b),p=at(t+d/2);p.ch=ch;p.i=base<0?-1:base+i;out.push(p);t+=d;if(p.r>maxR)maxR=p.r;
  }
  if(ct===null)ct=t+fs*.25/Math.hypot(R(t),b);
  const caret=at(ct);
  return{g:out,caret,maxR:Math.max(maxR,at(t).r),at};
}

/* --- 소용돌이 · 빨려 들기: 로그 나선. 쓰는 자리(위쪽 바깥)는 그대로, 쓴 글은 안쪽으로 빨려 들며 작아짐 --- */
function zvVortexR(){const cv=ZV.cv;return Math.min(cv.clientWidth,cv.clientHeight)*.39}
function zvVortexLen(t){const fs=zvFsGet(),R=zvVortexR()||300;let s=0;for(const ch of t)s+=ch==='\n'?fs*1.8/R:zvMeasure(ch,fs)*1.05/R;return s}
function zvVortex(now,W,H){
  const c2=ZV.ctx,D=ZV.dpr,fs=zvFsGet(),R=zvVortexR(),q=Math.max(.55,1-1.75*fs/R),k=-Math.log(q)/(2*Math.PI),cx=W/2,cy=H/2+12,top=-Math.PI/2,min=.07;
  ZV.shift*=.84;if(Math.abs(ZV.shift)<1e-4)ZV.shift=0;
  const at=p=>{const r=R*Math.exp(-k*p),th=top-p;return{x:cx+r*Math.cos(th),y:cy+r*Math.sin(th),s:r/R,a:Math.atan2(k*Math.sin(th)+Math.cos(th),k*Math.cos(th)-Math.sin(th))}};
  c2.setTransform(D,0,0,D,0,0);c2.strokeStyle=ZV.ink;c2.lineWidth=1;c2.globalAlpha=.07;c2.beginPath();      // 물길: 글이 아직 짧아도 소용돌이 모양이 보이게
  for(let p=0;;p+=.05){const P=at(p);if(P.s<min)break;const o=fs*.62*P.s,x=P.x-Math.cos(top-p)*o,y=P.y-Math.sin(top-p)*o;if(p)c2.lineTo(x,y);else c2.moveTo(x,y)}      // 글자 밑을 따라감
  c2.stroke();
  const wOf=ch=>ch==='\n'?fs*1.8/R:zvMeasure(ch,fs)*1.05/R;
  const draw=(t,p0,mul,live)=>{
    let p=p0;
    for(let i=t.length-1;i>=0;i--){
      const ch=t[i];if(ch==='\n'){p+=wOf(ch);continue}      // Enter: 물길에 잠깐 빈자리
      const w=wOf(ch),P=at(p+w/2);p+=w;
      if(P.s>1.25)continue;if(P.s<min)break;
      const a=mul*Math.min(1,(P.s-min)/.22)*Math.min(1,(1.25-P.s)/.2)*(live?zvFade(i,now):1);if(a>.01)zvPut(ch,P.x,P.y,P.a,P.s,a);
    }
  };
  zvText(fs);
  const g=ZV.ghost;if(g&&g.kind==='in'){const u=(now-g.t0)/900;if(u>=1)ZV.ghost=null;else draw(g.text,fs*.35/R-g.shift+u*u*5,1-u,false)}      // 앞 카드: 끝까지 빨려 들어감
  let after=0;for(let i=zvSel();i<ZV.text.length;i++)after+=wOf(ZV.text[i]);      // 커서 뒤 글자(자동으로 닫힌 따옴표 등)는 쓰는 자리 바깥쪽에
  draw(ZV.text,fs*.35/R-ZV.shift-after,1,true);
  const P=at(0);zvCaretBar(P.x,P.y,P.a,fs*1.1);
}

/* --- 소용돌이 · 퍼지기: 가운데에서 크게 시작해 바깥으로 감겨 나감. 화면에 맞춰 저절로 줄어듦 --- */
function zvSwirlOut(now,W,H){
  const c2=ZV.ctx,D=ZV.dpr,fs=zvFsGet(),cx=W/2,cy=H/2+12,lim=Math.min(W,H)*.42,L=zvSpiral(ZV.text,0,fs,-Math.PI/2,fs*1.8,zvSel());
  const want=Math.min(1.5,lim/(L.maxR+fs));ZV.zoom+=(want-ZV.zoom)*.08;const z=ZV.zoom;ZV.lastG=L.g;
  c2.setTransform(D,0,0,D,0,0);c2.strokeStyle=ZV.ink;c2.lineWidth=1;c2.globalAlpha=.07;c2.beginPath();      // 물길: 앞으로 감겨 나갈 길
  for(let t=-Math.PI/2,first=true;;t+=.05){const P=L.at(t),r=P.r*z;if(r>lim*1.08)break;const o=fs*.62*z,x=cx+Math.cos(t)*(r-o),y=cy+Math.sin(t)*(r-o);if(first){c2.moveTo(x,y);first=false}else c2.lineTo(x,y)}
  c2.stroke();zvText(fs);
  const g=ZV.ghost;
  if(g&&g.kind==='out'&&g.g){const u=(now-g.t0)/900;if(u>=1)ZV.ghost=null;else{      // 앞 카드: 돌면서 가운데로 빨려 사라짐
    const sc=g.zoom*Math.pow(1-u,1.6),rot=u*2.6,cr=Math.cos(rot),sr=Math.sin(rot);
    for(const p of g.g)zvPut(p.ch,cx+sc*(p.x*cr-p.y*sr),cy+sc*(p.x*sr+p.y*cr),p.a+rot,sc,1-u);
  }}
  for(const p of L.g){const a=zvFade(p.i,now);if(a>.01)zvPut(p.ch,cx+z*p.x,cy+z*p.y,p.a,z,a)}
  zvCaretBar(cx+z*L.caret.x,cy+z*L.caret.y,L.caret.a,fs*1.1*z);
}

/* --- 조리개: 쓰는 줄 하나만, 커서는 화면 한가운데. 빨리 칠수록 바깥이 어둠으로 닫혀 들어옴 ---
   빠르기는 최근 2.5초 동안 친 글자 수. 닫힐 때는 따라가듯(약 1초), 열릴 때는 천천히(약 2.5초)
   셔터(Enter · ⌘N · 카드 넘기기): 0.16초에 끝까지 닫힘 → 0.1초 멈춤 → 0.7초에 걸쳐 활짝 (처음 열 때는 여는 것만) */
const ZIRIS_CLOSE=160,ZIRIS_HOLD=100,ZIRIS_OPEN=700;
function zvIrisLine(t,at){const a=t.lastIndexOf('\n',at-1)+1;return t.slice(a,at)}      // at 자리까지 쓰던 줄
function zvShutter(now,line,openOnly){if(!ZV)return;ZV.ix=null;ZV.shut={t0:openOnly?now-ZIRIS_CLOSE-ZIRIS_HOLD:now,r0:ZV.ir||0,line:line&&line.trim()?line:null}}
function zvIrisRate(now){      // 1초에 몇 글자
  const T=ZV.times;let n=0;for(let i=T.length-1,k=0;i>=0&&k<400;i--,k++)if(now-T[i]<2500)n++;
  return n/2.5;
}
function zvIris(now,W,H){
  const c2=ZV.ctx,D=ZV.dpr,fs=zvFsGet(),cx=W/2,cy=H/2,full=Math.hypot(W,H)/2+8,min=Math.max(fs*2.2,56);
  const dt=Math.min(100,now-(ZV.irT||now));ZV.irT=now;
  const sh=ZV.shut;let r,line=null;
  if(sh){
    const u=now-sh.t0;
    if(u<ZIRIS_CLOSE){const k=u/ZIRIS_CLOSE;r=sh.r0*(1-k*k);line=sh.line}
    else if(u<ZIRIS_CLOSE+ZIRIS_HOLD)r=0;
    else if(u<ZIRIS_CLOSE+ZIRIS_HOLD+ZIRIS_OPEN){const k=(u-ZIRIS_CLOSE-ZIRIS_HOLD)/ZIRIS_OPEN;r=full*(1-Math.pow(1-k,3))}
    else{ZV.shut=null;r=full}
    ZV.ir=r;
  }else{
    const k=Math.min(1,zvIrisRate(now)/6),want=full-(full-min)*zvIrisDepth()*Math.pow(k,.7);
    if(!ZV.ir)ZV.ir=full;
    ZV.ir+=(want-ZV.ir)*(1-Math.exp(-dt/(want<ZV.ir?900:2500)));r=ZV.ir;
  }
  /* 쓰는 줄: 커서 앞 글은 왼쪽으로, 커서 뒤 글(자동으로 닫힌 따옴표 등)은 오른쪽으로 */
  zvText(fs);
  const t=ZV.text,sel=zvSel(),s0=t.lastIndexOf('\n',sel-1)+1;let e0=t.indexOf('\n',sel);if(e0<0)e0=t.length;
  let cxr=cx;      // 커서: 막 친 글자 바로 뒤에 붙어서 글과 함께 가운데로 미끄러짐
  const draw=(str,base,live)=>{      // str 의 끝이 커서 자리 (live 면 커서 뒤 글자도)
    let wb=0;const end=live?sel-base:str.length;for(let i=0;i<end;i++)wb+=zvMeasure(str[i],fs);
    const ox=live?zvEase('ix',wb,.35):wb;let x=cx-ox;if(live)cxr=cx+wb-ox;
    for(let i=0;i<str.length;i++){const ch=str[i],w=zvMeasure(ch,fs);
      if(x+w>-fs&&x<W+fs){const a=live?zvFade(base+i,now):1;if(a>.01)zvPut(ch,x+w/2,cy,0,1,a)}
      x+=w}
  };
  if(line!==null&&line!==undefined){if(line)draw(line,-1,false)}
  else{draw(t.slice(s0,e0),s0,true);if(!sh||now-sh.t0>ZIRIS_CLOSE+ZIRIS_HOLD)zvCaretBar(cxr,cy,0,fs*1.1)}
  /* 어둠: 화면 전체에서 조리개 구멍만 빼고 */
  c2.globalAlpha=1;c2.setTransform(D,0,0,D,0,0);
  if(r>=full-1)return;
  const dark='rgb(10,10,12)';
  if(zvIrisShape()==='round'){
    c2.fillStyle=dark;c2.beginPath();c2.rect(0,0,W,H);if(r>0.5)c2.arc(cx,cy,r,0,Math.PI*2,true);c2.fill('evenodd');
    if(r>2){const g=c2.createRadialGradient(cx,cy,r*.84,cx,cy,r);g.addColorStop(0,'rgba(10,10,12,0)');g.addColorStop(1,'rgba(10,10,12,.85)');
      c2.fillStyle=g;c2.beginPath();c2.arc(cx,cy,r,0,Math.PI*2);c2.fill()}
    return;
  }
  /* 조리개날 7장: 구멍은 칠각형, 좁아질수록 돌아감. 꼭짓점마다 날의 경계선을 화면 끝까지 */
  const N=7,R=r/Math.cos(Math.PI/N),rot=-Math.PI/2+(1-r/full)*1.6,P=[];
  for(let k=0;k<N;k++){const a=rot+k*2*Math.PI/N;P.push([cx+R*Math.cos(a),cy+R*Math.sin(a)])}
  c2.fillStyle=dark;c2.beginPath();c2.rect(0,0,W,H);
  if(r>0.5){c2.moveTo(P[0][0],P[0][1]);for(let k=N-1;k>=0;k--)c2.lineTo(P[k][0],P[k][1]);c2.closePath()}
  c2.fill('evenodd');
  if(r>0.5){
    c2.strokeStyle='rgba(255,255,255,.09)';c2.lineWidth=1;c2.beginPath();
    for(let k=0;k<N;k++){const [x1,y1]=P[k],[x0,y0]=P[(k+N-1)%N],dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy)||1;
      c2.moveTo(x1,y1);c2.lineTo(x1+dx/l*full*2,y1+dy/l*full*2)}
    c2.stroke();
  }
}

/* --- 창밖: 비 오는 유리창. 다 친 글자는 잠깐 줄에 머물다 하나씩 빙글 돌며 떨어져 화면 아래에 수북이 쌓임.
   ⌘N · 카드 넘기기: 굵은 와이퍼가 훑으며 쌓인 글자를 쓸어 냄 --- */
const ZHOLD=1400,ZG=.0026;      // 다 친 글자가 줄에 머무는 시간 (ms) · 떨어지는 무게
function zvPlDraw(l){      // 쌓인 글자는 한 번만 그려 두는 층에
  const c=ZV.plx,D=ZV.dpr,co=Math.cos(l.a)*D,si=Math.sin(l.a)*D;
  c.font=`${l.fs}px ${ZV.font}`;c.textAlign='center';c.textBaseline='middle';c.fillStyle=ZV.ink;c.globalAlpha=.88;c.setTransform(co,si,-si,co,D*l.x,D*l.y);c.fillText(l.ch,0,0);
}
function zvGlassPile(now,W,H,dt,fs){
  const D=ZV.dpr,cw=Math.max(8,fs*.62),n=Math.ceil(W/cw),w=Math.round(W*D),h=Math.round(H*D);
  if(!ZV.pl||ZV.pl.width!==w||ZV.pl.height!==h||!ZV.hm||ZV.hm.length!==n){      // 처음 · 창 크기가 바뀌면 쌓인 높이 · 층을 다시
    ZV.pl=document.createElement('canvas');ZV.pl.width=w;ZV.pl.height=h;ZV.plx=ZV.pl.getContext('2d');ZV.hm=new Float32Array(n);
    for(const l of ZV.pile)if(l.s===1){l.x=Math.min(W-4,l.x);const c=Math.min(n-1,Math.floor(l.x/cw));ZV.hm[c]=Math.max(ZV.hm[c],H-6-l.y+l.fs*.1);zvPlDraw(l)}
  }
  const hm=ZV.hm,P=ZV.pile;
  if(ZV.seed&&now>=ZV.seedAt){[...ZV.seed].forEach((ch,k)=>P.push({ch,x:fs+Math.random()*(W-2*fs),y:-fs-Math.random()*H*.4,a:(Math.random()-.5)*3,vx:0,vy:0,va:(Math.random()-.5)*.008,s:0,fs:fs*(.8+Math.random()*.45),t:now+k*9}));ZV.seed=null}
  for(let q=0;q<P.length;q++){const l=P[q];if(now<l.t||l.s===1)continue;
    if(l.s===2){l.x+=l.vx*dt;l.y+=l.vy*dt;l.vy+=ZG*.25*dt;l.a+=l.va*dt;l.al-=dt/650;if(l.al<=0){P.splice(q--,1)}continue}      // 쓸려 나감
    l.vy+=ZG*dt;l.y+=l.vy*dt;l.x+=l.vx*dt;l.a+=l.va*dt;
    let c=Math.max(0,Math.min(n-1,Math.floor(l.x/cw)));
    if(l.y>=H-6-hm[c]-l.fs*.42){      // 닿음: 더미가 가파르면 낮은 옆으로 굴러 내려감
      for(let k=0;k<5;k++){if(c>0&&hm[c-1]<hm[c]-fs*.45)c--;else if(c<n-1&&hm[c+1]<hm[c]-fs*.45)c++;else break}
      l.x=c*cw+cw/2+(Math.random()-.5)*cw*.6;l.y=H-6-hm[c]-l.fs*.42;l.s=1;
      hm[c]+=l.fs*.6;if(c>0)hm[c-1]+=l.fs*.15;if(c<n-1)hm[c+1]+=l.fs*.15;zvPlDraw(l)}
  }
  if(P.length>3000){const k=P.findIndex(l=>l.s===1);if(k>=0)P.splice(k,1)}      // 아주 오래 쓰면 맨 먼저 쌓인 것부터 (층에는 그대로 남음)
}
function zvGlassDrawLetter(l,al){
  const c2=ZV.ctx,D=ZV.dpr;
  if(l.s===0&&l.vy>.15){const len=Math.min(l.fs*3,l.vy*70),g=c2.createLinearGradient(0,l.y-l.fs*.5-len,0,l.y-l.fs*.5);      // 빗줄기 꼬리
    g.addColorStop(0,`rgba(${ZV.rgb},0)`);g.addColorStop(1,`rgba(${ZV.rgb},.22)`);c2.setTransform(D,0,0,D,0,0);c2.globalAlpha=1;c2.fillStyle=g;c2.fillRect(l.x-.75,l.y-l.fs*.5-len,1.5,len)}
  c2.font=`${l.fs}px ${ZV.font}`;c2.fillStyle=ZV.ink;zvPut(l.ch,l.x,l.y,l.a,1,al);
}
function zvGlassAmb(now,W,H,dt){      // 유리에 맺혀 가끔 흘러내리는 빗방울 + 창밖에 비스듬히 내리는 빗줄기
  const lv=zvGlassRain(),c2=ZV.ctx,D=ZV.dpr;if(!lv)return;
  let A=ZV.amb;const n=Math.round(lv*W*H/40000);
  if(!A||A.W!==W||A.H!==H||A.drops.length!==n){A=ZV.amb={W,H,drops:[],streaks:[]};
    for(let k=0;k<n;k++)A.drops.push({x:Math.random()*W,y:Math.random()*H,r:1.5+Math.random()*3,v:0,a:1,trail:[]});
    for(let k=0;k<lv*26;k++)A.streaks.push({x:Math.random()*W*1.2,y:Math.random()*H,l:14+Math.random()*26})}
  c2.setTransform(D,0,0,D,0,0);c2.strokeStyle=`rgb(${ZV.rgb})`;c2.lineWidth=1;c2.globalAlpha=.035*lv;c2.beginPath();
  for(const s of A.streaks){s.y+=dt*.9;s.x-=dt*.13;if(s.y>H+40||s.x<-40){s.y=-s.l-Math.random()*H*.3;s.x=Math.random()*W*1.2}
    c2.moveTo(s.x,s.y);c2.lineTo(s.x+s.l*.14,s.y-s.l)}
  c2.stroke();
  c2.fillStyle=`rgb(${ZV.rgb})`;
  for(const d of A.drops){
    if(d.a<1)d.a=Math.min(1,d.a+dt/900);
    if(!d.v&&Math.random()<dt/(9000/lv)&&d.r>2.6)d.v=.02+Math.random()*.05;      // 큰 방울이 가끔 흘러내림
    if(d.v){d.y+=d.v*dt;d.x+=(Math.random()-.5)*.3;d.trail.push([d.x,d.y,now]);d.v*=Math.pow(.9994,dt);if(d.v<.008)d.v=0}
    d.trail=d.trail.filter(p=>now-p[2]<2200);
    for(const p of d.trail){c2.globalAlpha=.05*(1-(now-p[2])/2200)*d.a;c2.beginPath();c2.arc(p[0],p[1],d.r*.35,0,Math.PI*2);c2.fill()}
    if(d.y>H+10){d.y=Math.random()*H*.5;d.x=Math.random()*W;d.v=0;d.a=0;d.trail=[]}
    c2.globalAlpha=.07*d.a;c2.beginPath();c2.arc(d.x,d.y,d.r,0,Math.PI*2);c2.fill();
    c2.globalAlpha=.12*d.a;c2.beginPath();c2.arc(d.x-d.r*.3,d.y-d.r*.3,d.r*.35,0,Math.PI*2);c2.fill()}
}
function zvGlass(now,W,H){
  const t=ZV.text,dt=Math.min(50,now-(ZV.gT||now)),c2=ZV.ctx,D=ZV.dpr,fs=zvFsGet();ZV.gT=now;
  if(!ZV.drop||ZV.drop.length!==t.length)ZV.drop=Array(t.length).fill(-1);
  const sel=zvSel(),dr=ZV.drop;for(let i=0;i<t.length;i++)if(dr[i]===null&&!(ZV.comp&&i===sel-1))dr[i]=now;      // 다 친 글자 (조합 중인 글자는 기다림)
  const wp=ZV.wipe;let ph=null;      // 와이퍼 각도: π(왼쪽으로 누움) → 2π(오른쪽) → 다시 π
  if(wp){const u=now-wp.t0,io=k=>k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
    if(u<ZWIPE_GO)ph=Math.PI*(1+io(u/ZWIPE_GO));else if(u<ZWIPE_GO+ZWIPE_BACK)ph=Math.PI*(2-io((u-ZWIPE_GO)/ZWIPE_BACK));else ZV.wipe=null;
    if(u>=ZWIPE_GO&&!wp.done){wp.done=true;if(ZV.hm)ZV.hm.fill(0);if(ZV.plx){ZV.plx.setTransform(1,0,0,1,0,0);ZV.plx.clearRect(0,0,ZV.pl.width,ZV.pl.height)}}}      // 다 쓸고 나면 깨끗한 유리
  const fwd=!!wp&&!wp.done,P=[W/2,H+40],R=Math.hypot(W/2,H+40)+60;
  /* 쓰는 줄: 화면 위쪽 1/3. 다 친 글자는 ZHOLD 뒤 제자리에서 떨어져 나감 (빈자리는 그대로) */
  const lh=Math.round(fs*1.75),PW=Math.min(W-120,zvSpanGet('glass')*fs),x0=Math.round(W/2-PW/2),yc=Math.round(H*.3);
  const rows=[],pos=[];zvWrap(t,fs,PW).forEach((l,k)=>{const row=[];let x=0;
    for(let i=l.s;i<=l.e;i++){if(!pos[i]||i<l.e)pos[i]=[k,x];if(i<l.e){const w=zvMeasure(t[i],fs);row.push([x,t[i],i,w]);x+=w}}rows.push(row)});
  const [cl,cx]=pos[Math.min(sel,t.length)]||[0,0],gy=zvEase('gy',cl*lh,.16),Y=k=>yc+k*lh-gy,live=[];
  zvText(fs,ZV.ink);
  for(let k=0;k<rows.length;k++){const y=Y(k);
    for(const [x,ch,i,w] of rows[k]){const d=dr[i];if(d===-1)continue;const cxx=x0+x+w/2;
      if(d!==null&&now-d>ZHOLD){dr[i]=-1;if(ch.trim())ZV.pile.push({ch,x:cxx,y,a:0,vx:(Math.random()-.5)*.22,vy:0,va:(Math.random()-.5)*.007,s:0,fs,t:now});continue}      // 떨어져 나감
      if(y<-lh||y>H)continue;live.push([ch,cxx,y,fs]);zvPut(ch,cxx,y,0,1,zvFade(i,now))}
  }
  ZV.live=live;      // 카드를 넘길 때 아직 줄에 있던 글자도 떨어뜨림
  zvGlassAmb(now,W,H,dt);
  zvGlassPile(now,W,H,dt,fs);
  const ang=l=>{let a=Math.atan2(l.y-P[1],l.x-P[0]);if(a<0)a+=Math.PI*2;return a};
  if(fwd){      // 와이퍼가 지나간 글자 · 방울은 날 방향으로 쓸려 나감
    const tx=-Math.sin(ph),ty=Math.cos(ph);
    for(const l of ZV.pile)if(l.s!==2&&now>=l.t&&ang(l)<ph){const sp=.5+Math.random()*.9;l.s=2;l.al=1;l.vx=tx*sp+(Math.random()-.5)*.2;l.vy=ty*sp+(Math.random()-.5)*.2;l.va=(Math.random()-.5)*.02}
    if(ZV.amb)for(const d of ZV.amb.drops)if(d.a>=1&&ang(d)<ph){d.a=0;d.trail=[];d.v=0;d.y=Math.random()*H;d.x=Math.random()*W}
  }
  if(!fwd&&ZV.pl){c2.setTransform(1,0,0,1,0,0);c2.globalAlpha=1;c2.drawImage(ZV.pl,0,0)}
  for(const l of ZV.pile){if(now<l.t)continue;if(l.s===1){if(fwd)zvGlassDrawLetter(l,.88);continue}zvGlassDrawLetter(l,l.s===2?Math.max(0,l.al):1)}
  c2.globalAlpha=1;
  if(ph!==null){      // 와이퍼: 굵고 진한 막대 하나
    c2.setTransform(D,0,0,D,0,0);const cx2=Math.cos(ph),sy=Math.sin(ph);c2.lineCap='round';
    c2.strokeStyle=`rgba(${ZV.rgb},.9)`;c2.lineWidth=Math.max(6,fs*.3);c2.beginPath();c2.moveTo(P[0]+cx2*R*.08,P[1]+sy*R*.08);c2.lineTo(P[0]+cx2*R*.98,P[1]+sy*R*.98);c2.stroke();c2.lineCap='butt'}
  if(!fwd)zvCaretBar(x0+cx,Y(cl),0,fs*1.1);
}

function zvLoop(now){
  if(!ZEN||!ZV||!ZV.ta.isConnected){if(ZV&&ZV.raf)cancelAnimationFrame(ZV.raf);ZV=null;return}
  ZV.raf=requestAnimationFrame(zvLoop);
  if(ZV.v==='evap')return zvEvapStep(now);
  const cv=ZV.cv,W=cv.clientWidth,H=cv.clientHeight,D=Math.min(2,devicePixelRatio||1);
  if(cv.width!==Math.round(W*D)||cv.height!==Math.round(H*D)){cv.width=Math.round(W*D);cv.height=Math.round(H*D)}
  ZV.dpr=D;ZV.ctx.setTransform(1,0,0,1,0,0);ZV.ctx.clearRect(0,0,cv.width,cv.height);
  if(ZV.v==='rain')zvRainGrid(now,W,H);
  else if(ZV.v==='type')zvTypewriter(now,W,H);
  else if(ZV.v==='spiral'){if(zvSwirl()==='out')zvSwirlOut(now,W,H);else zvVortex(now,W,H)}
  else if(ZV.v==='iris')zvIris(now,W,H);
  else if(ZV.v==='glass')zvGlass(now,W,H);
}
