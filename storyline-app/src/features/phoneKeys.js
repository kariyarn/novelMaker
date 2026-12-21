/* ============ 폰 화면 앱 키보드 (웹 버전 · 폰 화면에서만): 아이폰 키보드 대신 두 엄지로 치는 한글 자판 ============
   켜기: 쓰기 화면 Aa(글자 · 문단) → 키보드: 아이폰 · 모음 겹치기 · 모음 밀기 (이 폰에만 기억 · 기본은 아이폰)
   켜면 쓰는 칸에 inputmode="none" → 아이폰 키보드가 안 올라오고, 쓰는 칸에 커서가 있는 동안 이 자판이 아래에 뜸
   두 자판 모두 왼손 엄지 자음 · 오른손 엄지 모음, 위로 밀면 쌍자음 (ㄲ ㄸ ㅃ ㅆ ㅉ)
     겹치기(A): 자음 15칸 · 모음 6칸(ㅓ ㅏ / ㅗ ㅜ / ㅡ ㅣ)을 겹쳐 누름. 같은 모음 두 번 = ㅑㅕㅛㅠ · 모음+ㅣ = ㅐㅔㅒㅖㅚㅟㅢ · ㅗ+ㅏ = ㅘ
     밀기(B): 두벌식 자리의 자음 + 모음판. → ㅏ ← ㅓ ↑ ㅗ ↓ ㅜ · 톡 ㅣ · 왕복 = ㅑㅕㅛㅠ · 가로로 민 끝에 위아래로 꺾기 = +ㅣ · ↑→ ㅘ ↑← ㅚ ↓← ㅝ ↓→ ㅟ
   스페이스를 누른 채 좌우로 = 커서 · ⌫를 왼쪽으로 밀기 = 낱말째 지우기
   한글 조합은 여기서 직접 (쓰는 칸 글을 바꾸고 input 을 보내서 저장 · 들여쓰기 등은 phone.js 가 그대로)
   추천: 지금 치는 낱말로 시작하는 인물 · 설정 이름(조사 붙은 꼴도)과 이 카드에 쓴 낱말을 기호 줄 앞에 */
const PK_LS=phLS('sl-phkb');      // null(아이폰 키보드) · 'A' · 'B'
const pkMode=()=>{const m=PK_LS.get();return m==='A'||m==='B'?m:null};
const PK_CHO='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ',PK_JUNG='ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const PK_JONG=['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const PK_VC={'ㅏㅏ':'ㅑ','ㅓㅓ':'ㅕ','ㅗㅗ':'ㅛ','ㅜㅜ':'ㅠ','ㅏㅣ':'ㅐ','ㅓㅣ':'ㅔ','ㅑㅣ':'ㅒ','ㅕㅣ':'ㅖ','ㅗㅏ':'ㅘ','ㅘㅣ':'ㅙ','ㅗㅐ':'ㅙ','ㅗㅣ':'ㅚ','ㅜㅓ':'ㅝ','ㅝㅣ':'ㅞ','ㅜㅔ':'ㅞ','ㅜㅣ':'ㅟ','ㅡㅣ':'ㅢ'};
const PK_JC={'ㄱㅅ':'ㄳ','ㄴㅈ':'ㄵ','ㄴㅎ':'ㄶ','ㄹㄱ':'ㄺ','ㄹㅁ':'ㄻ','ㄹㅂ':'ㄼ','ㄹㅅ':'ㄽ','ㄹㅌ':'ㄾ','ㄹㅍ':'ㄿ','ㄹㅎ':'ㅀ','ㅂㅅ':'ㅄ'};
const PK_JS={},PK_VS={};
for(const[k,v]of Object.entries(PK_JC))PK_JS[v]=k;
for(const[k,v]of Object.entries(PK_VC))if(!PK_VS[v])PK_VS[v]=k;
const pkDv=x=>PK_VS[x]?[...PK_VS[x]].map(pkDv).join(''):x;
// 모음판: 밀린 길(방향 글자 r l u d 를 이은 것) → 모음
const PK_PAD={r:'ㅏ',rl:'ㅑ',ru:'ㅐ',rd:'ㅐ',rlu:'ㅒ',rld:'ㅒ',l:'ㅓ',lr:'ㅕ',lu:'ㅔ',ld:'ㅔ',lru:'ㅖ',lrd:'ㅖ',
  u:'ㅗ',ud:'ㅛ',ur:'ㅘ',uru:'ㅙ',urd:'ㅙ',ul:'ㅚ',d:'ㅜ',du:'ㅠ',dl:'ㅝ',dlu:'ㅞ',dld:'ㅞ',dr:'ㅟ'};
const PK_UV={r:[1,0],l:[-1,0],u:[0,-1],d:[0,1]};
const PK_A={L:[{t:'ㄱ',u:'ㄲ'},{t:'ㄴ'},{t:'ㄷ',u:'ㄸ'},{t:'ㄹ'},{t:'ㅁ'},{t:'ㅂ',u:'ㅃ'},{t:'ㅅ',u:'ㅆ'},{t:'ㅇ'},{t:'ㅈ',u:'ㅉ'},{t:'ㅊ'},{t:'ㅋ'},{t:'ㅌ'},{t:'ㅍ'},{t:'ㅎ'},{t:'.',u:'?',l:',',r:'!'}],
  R:[{t:'ㅓ',u:'ㅕ',d:'ㅔ'},{t:'ㅏ',u:'ㅑ',d:'ㅐ'},{t:'ㅗ',u:'ㅛ'},{t:'ㅜ',u:'ㅠ'},{t:'ㅡ'},{t:'ㅣ'}]};
const PK_B=[{t:'ㅂ',u:'ㅃ'},{t:'ㅈ',u:'ㅉ'},{t:'ㄷ',u:'ㄸ'},{t:'ㄱ',u:'ㄲ'},{t:'ㅅ',u:'ㅆ'},{t:'ㅁ'},{t:'ㄴ'},{t:'ㅇ'},{t:'ㄹ'},{t:'ㅎ'},{t:'ㅋ'},{t:'ㅌ'},{t:'ㅊ'},{t:'ㅍ'},{t:'.',u:'?',l:',',r:'!'}];
const PK_SYM={L:'1 2 3 4 5 6 7 8 9 , 0 . ? ! ~'.split(' ').map(t=>({t})),R:['(',')','-','…','“','”'].map(t=>({t}))};
let PK=null;      // {el,grid,bot,comp,sym,keys,P}

/* ---------- 켜고 끄기 ---------- */
function pkSet(m){PK_LS.set(m||null);pkApply()}
function pkApply(){      // 쓰는 칸 · 자판을 지금 고른 것에 맞춤 (쓰기 화면을 새로 만들 때도)
  const ta=PHONE&&PHONE.ta,m=pkMode();
  if(ta){if(m)ta.setAttribute('inputmode','none');else ta.removeAttribute('inputmode')}
  if(PK){PK.comp=null;PK.sym=false;pkDraw()}
  pkShow();
}
function pkShown(){return !!(pkMode()&&PK&&PK.el.isConnected&&PHONE&&PHONE.ta&&document.activeElement===PHONE.ta)}
function pkShow(){if(PHONE&&PHONE.el){PHONE.el.classList.toggle('ck',pkShown());phoneFitViewport()}}
function pkBuild(ta){      // phBuildWrite 가 부름: 쓰기 화면 아래에 둘 자판
  const el=h('div',{class:'phkeys','aria-hidden':'true'}),grid=h('div',{class:'pkgrid'}),bot=h('div',{class:'pkbot'});
  const hl=h('label',{class:'pkhap'},h('input',{type:'checkbox',switch:''}));      // iOS 18 사파리: switch 체크박스를 누르면 가볍게 떨림 (웹에서 진동을 내는 꼼수)
  el.append(grid,bot,hl);
  PK={el,grid,bot,hl,comp:null,sym:false,keys:[],P:new Map(),frag:null};
  ['focus','blur'].forEach(t=>ta.addEventListener(t,()=>setTimeout(pkShow,0)));
  ta.addEventListener('focus',()=>pkSuggest());      // (조합은 지우지 않음: 글 · 커서가 바뀌었으면 pkValid 가 알아서 끊음)
  ta.addEventListener('pointerdown',()=>{PK.comp=null});
  ta.addEventListener('click',()=>pkSuggest());
  el.addEventListener('pointerdown',pkDown);el.addEventListener('pointermove',pkMove);
  el.addEventListener('pointerup',e=>pkUp(e,true));el.addEventListener('pointercancel',e=>pkUp(e,false));
  ['touchstart','touchend'].forEach(t=>el.addEventListener(t,e=>{if(e.cancelable)e.preventDefault()},{passive:false}));      // 쓰는 칸에서 포커스가 빠지지 않게 · 두 번 눌러 확대 · 스크롤 안 되게
  pkDraw();setTimeout(pkApply,0);
  return el;
}

/* ---------- 그리기 ---------- */
function pkFace(k,cls,inner){
  const i=PK.keys.push(k)-1;
  return `<div class="pk ${cls}" data-k="${i}" style="grid-area:${k.g}"><i></i>${inner||''}${['u','d','l','r'].filter(x=>k[x]).map(x=>`<em class="${x}">${k[x]}</em>`).join('')}<span>${k.t}</span></div>`;
}
function pkDraw(){
  if(!PK)return;const m=pkMode()||'A',B=m==='B'&&!PK.sym;PK.keys=[];
  PK.grid.className='pkgrid'+(B?' pkqw':'');
  if(B)PK.grid.innerHTML=PK_B.map((k,n)=>pkFace({...k,g:`${(n/5|0)*4+1}/${n%5+1}/span 4/span 1`},'c')).join('')
    +pkFace({t:'',act:'pad',g:'1/7/span 8/span 2'},'pad','<b class="pr">ㅏ</b><b class="pl">ㅓ</b><b class="pu">ㅗ</b><b class="pd">ㅜ</b><b class="pc">ㅣ</b><svg><polyline/></svg>')
    +pkFace({t:'ㅡ',g:'9/7/span 4/span 1'},'v')+pkFace({t:'⌫',act:'bs',g:'9/8/span 4/span 1'},'f');
  else{const set=PK.sym?PK_SYM:PK_A;
    PK.grid.innerHTML=set.L.map((k,n)=>pkFace({...k,g:`${(n/3|0)*4+1}/${n%3+1}/span 4/span 1`},'c')).join('')
    +set.R.map((k,n)=>pkFace({...k,g:`${(n/2|0)*5+1}/${n%2+5}/span 5/span 1`},'v')).join('')
    +pkFace({t:'⌫',act:'bs',g:'16/5/span 5/span 2'},'f')}
  PK.bot.innerHTML=pkFace({t:PK.sym?'가':'123',act:'sym',g:'auto'},'f')+pkFace({t:'띄어쓰기',act:'sp',g:'auto'},'f')+pkFace({t:'↵',act:'nl',g:'auto'},'f');
}

/* ---------- 한글 조합 (쓰는 칸 글을 직접 바꿈) ---------- */
const pkRender=s=>s.c&&s.v?String.fromCharCode(0xAC00+(PK_CHO.indexOf(s.c)*21+PK_JUNG.indexOf(s.v))*28+PK_JONG.indexOf(s.j)):(s.c||s.v||'');
const pkTa=()=>PHONE&&PHONE.ta;
function pkFire(){      // 저장 · 들여쓰기 맞추기는 phone.js 의 input 에서 → 그 뒤 조합 중인 글자 자리를 다시 잡음 (줄 앞에 들여쓰기 칸이 들어가면 밀리니까)
  const ta=pkTa();ta.dispatchEvent(new Event('input'));
  const c=PK.comp;if(!c)return pkSuggest();
  const r=pkRender(c.s),p=ta.selectionStart;
  if(ta.selectionEnd===p&&ta.value.slice(p-r.length,p)===r){c.start=p-r.length;c.v=ta.value}else PK.comp=null;
  pkSuggest();
}
function pkValid(){const c=PK.comp,ta=pkTa();if(c&&(ta.value!==c.v||ta.selectionStart!==c.start+c.len||ta.selectionEnd!==ta.selectionStart))PK.comp=null}
function pkPut(s){const c=PK.comp,ta=pkTa(),r=pkRender(s);ta.setRangeText(r,c.start,c.start+c.len,'end');c.len=r.length;c.s=s;c.v=ta.value}
function pkBegin(s){const ta=pkTa(),a=ta.selectionStart;ta.setRangeText('',a,ta.selectionEnd,'end');PK.comp={start:a,len:0,s:null,hist:[]};pkPut(s)}
function pkStep(s){PK.comp.hist.push(PK.comp.s);pkPut(s)}
function pkNext(s,hist){const c=PK.comp;PK.comp={start:c.start+c.len,len:0,s:null,hist:hist||[]};pkPut(s)}
function pkCons(k){
  pkValid();if(!PK.comp)return pkBegin({c:k,v:'',j:''});
  const s=PK.comp.s;
  if(s.c&&s.v){
    if(!s.j){if(PK_JONG.includes(k))return pkStep({...s,j:k})}
    else if(PK_JC[s.j+k])return pkStep({...s,j:PK_JC[s.j+k]});
  }
  pkNext({c:k,v:'',j:''});
}
function pkVow(k){
  pkValid();if(!PK.comp)return pkBegin({c:'',v:k,j:''});
  const s=PK.comp.s;
  if(!s.v)return pkStep({...s,v:k});
  if(!s.j){const m=PK_VC[s.v+k];return m?pkStep({...s,v:m}):pkNext({c:'',v:k,j:''})}
  let keep='',mv=s.j;if(PK_JS[s.j]){keep=PK_JS[s.j][0];mv=PK_JS[s.j][1]}      // 받침이 다음 글자의 첫소리로 (간+ㅏ → 가나 · 갃+ㅏ → 각사)
  pkPut({...s,j:keep});pkNext({c:mv,v:k,j:''},[{c:mv,v:'',j:''}]);
}
function pkBack(){
  pkValid();const ta=pkTa(),c=PK.comp;
  if(c){const p=c.hist.pop();if(p)pkPut(p);else{ta.setRangeText('',c.start,c.start+c.len,'end');PK.comp=null}return pkFire()}
  let stop=false;const fake={inputType:'deleteContentBackward',isComposing:false,preventDefault:()=>{stop=true}};
  phIndDel(fake,ta);if(stop)return pkSuggest();      // 문단 맨 앞이면 들여쓰기 칸째 앞 줄과 합침 (phone.js 가 input 까지)
  const a=ta.selectionStart,b=ta.selectionEnd;
  if(a!==b)ta.setRangeText('',a,b,'end');else if(a>0){const n=/[\uDC00-\uDFFF]/.test(ta.value[a-1]||'')&&a>1?2:1;ta.setRangeText('',a-n,a,'end')}
  pkFire();
}
function pkDelWord(){
  PK.comp=null;const ta=pkTa(),v=ta.value,b=ta.selectionStart;let a=b;
  while(a>0&&/\s/.test(v[a-1]))a--;
  while(a>0&&!/\s/.test(v[a-1]))a--;
  if(a<b){ta.setRangeText('',a,b,'end');pkFire()}
}
function pkInsert(str){
  pkValid();PK.comp=null;const ta=pkTa();
  if(str==='\n'){let stop=false;phEnter({isComposing:false,preventDefault:()=>{stop=true}},ta);if(stop)return pkSuggest()}      // 닫는 따옴표 밖으로 · 들여쓰기 · 한 줄 띄우기는 phone.js 대로
  ta.setRangeText(str,ta.selectionStart,ta.selectionEnd,'end');pkFire();
}
function pkCaret(d){PK.comp=null;const ta=pkTa(),p=Math.max(0,Math.min(ta.value.length,ta.selectionStart+d));ta.setSelectionRange(p,p);phIndCaret(ta)}
function pkType(o){if(PK_CHO.includes(o))pkCons(o);else if(PK_JUNG.includes(o))pkVow(o);else return pkInsert(o);pkFire()}

/* ---------- 누르기 · 밀기 ---------- */
const pkDir=(x,y)=>Math.abs(x)>Math.abs(y)?(x>0?'r':'l'):(y>0?'d':'u');
const pkOut=p=>(p.dir&&p.k[p.dir])||p.k.t;
function pkPadOut(p){let k=p.seg.map(s=>s.d).join('');while(k&&!PK_PAD[k])k=k.slice(0,-1);return PK_PAD[k]||'ㅣ'}
const PK_HAP=typeof HTMLInputElement!=='undefined'&&'switch' in HTMLInputElement.prototype;      // switch 체크박스가 있는 브라우저(iOS 18 사파리)에서만 · 다른 브라우저는 누르면 포커스를 가져가서
function pkBuzz(){if(PK_HAP)try{PK.hl.click()}catch(e){}const ta=pkTa();if(ta&&document.activeElement!==ta)ta.focus({preventScroll:true})}
function pkBubble(p){
  let b=document.getElementById('pkbub');
  if(p.k.act&&p.k.act!=='pad'){if(b)b.hidden=true;return}
  if(!b){b=h('div',{id:'pkbub','aria-hidden':'true'});document.body.append(b)}
  const r=p.el.getBoundingClientRect();
  b.textContent=p.k.act?pkPadOut(p):pkOut(p);b.style.left=r.left+r.width/2+'px';b.style.top=r.top-4+'px';b.hidden=false;
}
function pkDown(e){
  const el=e.target.closest('[data-k]');if(!el)return;
  e.preventDefault();const ta=pkTa();if(ta&&document.activeElement!==ta)ta.focus({preventScroll:true});
  const k=PK.keys[el.dataset.k],p={k,el,x:e.clientX,y:e.clientY,dir:'',mode:''};
  PK.P.set(e.pointerId,p);el.classList.add('on');
  try{PK.el.setPointerCapture(e.pointerId)}catch(err){}
  if(k.act==='pad'){p.seg=[{ax:e.clientX,ay:e.clientY,d:'',len:0}];p.pts=[e.clientX,e.clientY]}
  if(k.act==='bs'){pkBuzz();pkBack();p.t=setTimeout(function rep(){pkBack();p.t=setTimeout(rep,60)},420)}      // 누르고 있으면 계속 지움
  pkBubble(p);
}
function pkPadMove(p,x,y){      // 지금 밀고 있는 방향 · 꺾임(약 22px 옆으로)을 모음
  const s=p.seg[p.seg.length-1],vx=x-s.ax,vy=y-s.ay;
  if(!s.d){const n=Math.hypot(vx,vy);if(n>18){s.d=pkDir(vx,vy);s.len=n;s.tx=x;s.ty=y}}
  else{const U=PK_UV[s.d],al=vx*U[0]+vy*U[1];
    if(al>s.len+1){s.len=al;s.tx=x;s.ty=y}
    else{const wx=x-s.tx,wy=y-s.ty,n=Math.hypot(wx,wy);if(n>22){const d=pkDir(wx,wy);if(d!==s.d)p.seg.push({ax:s.tx,ay:s.ty,d,len:n,tx:x,ty:y})}}}
  p.pts.push(x,y);
  const r=p.el.getBoundingClientRect();
  p.el.querySelector('polyline').setAttribute('points',p.pts.map((n,i)=>i%2?n-r.top:n-r.left).join(' '));
}
function pkMove(e){
  const p=PK.P.get(e.pointerId);if(!p)return;
  const dx=e.clientX-p.x,dy=e.clientY-p.y,a=p.k.act;
  if(a==='pad'){pkPadMove(p,e.clientX,e.clientY);pkBubble(p)}
  else if(a==='sp'){
    if(!p.mode&&Math.abs(dx)>10){p.mode='cur';p.ox=e.clientX}
    if(p.mode){const n=Math.trunc((e.clientX-p.ox)/12);if(n){pkCaret(n);p.ox+=n*12;pkSuggest()}}
  }else if(a==='bs'){if(!p.mode&&dx<-30){p.mode='word';clearTimeout(p.t);pkDelWord()}}
  else if(!a){const d=Math.hypot(dx,dy)<20?'':pkDir(dx,dy);if(d!==p.dir){p.dir=d;pkBubble(p)}}
}
function pkUp(e,ok){
  const p=PK.P.get(e.pointerId);if(!p)return;
  PK.P.delete(e.pointerId);p.el.classList.remove('on');clearTimeout(p.t);
  const b=document.getElementById('pkbub');if(b&&!PK.P.size)b.hidden=true;
  if(p.k.act==='pad')p.el.querySelector('polyline').setAttribute('points','');
  if(!ok||!pkTa())return;
  const a=p.k.act;
  if(a==='bs')return;
  if(a==='sym'){PK.sym=!PK.sym;PK.comp=null;pkDraw();return}
  pkBuzz();
  if(a==='sp'){if(!p.mode)pkInsert(' ')}
  else if(a==='nl')pkInsert('\n');
  else if(a==='pad')pkType(pkPadOut(p));
  else pkType(pkOut(p));
}

/* ---------- 추천: 기호 줄 앞에 (인물 · 설정 이름과 조사 붙은 꼴 · 이 카드에 쓴 낱말) ---------- */
const PK_SEP=/[\s.,?!…“”"'‘’()「」『』—―~·⋯※]/;
const pkJamo=s=>[...s].map(ch=>{const c=ch.charCodeAt(0)-0xAC00;if(c>=0&&c<11172){const j=PK_JONG[c%28];return PK_CHO[c/588|0]+pkDv(PK_JUNG[(c/28|0)%21])+(PK_JS[j]||j)}return pkDv(PK_JS[ch]||ch)}).join('');
const pkJosa=n=>{const c=n.charCodeAt(n.length-1)-0xAC00,b=c>=0&&c<11172&&c%28>0;return[n,n+(b?'이':'가'),n+(b?'은':'는'),n+(b?'을':'를'),n+'의',n+(b?'아':'야'),n+'에게']};
function pkSuggest(){
  const ta=pkTa(),bar=PHONE&&PHONE.el&&PHONE.el.querySelector('.phsyms');if(!ta||!bar||!PK)return;
  bar.querySelectorAll('.pkw').forEach(x=>x.remove());PK.frag=null;
  if(!pkMode()||ta.selectionStart!==ta.selectionEnd)return;
  const v=ta.value,b=ta.selectionStart;let a=b;
  while(a>0&&!PK_SEP.test(v[a-1]))a--;
  const t=v.slice(a,b);if(!t)return;
  const seen={};
  for(const w of (v.slice(0,a)+' '+v.slice(b)).split(/[\s.,?!…“”"'‘’()「」『』—―~·⋯※]+/))if([...w].length>=2)seen[w]=(seen[w]||0)+1;
  const names=(S.characters||[]).map(c=>(c.name||'').trim()).filter(n=>n&&!/\s/.test(n)).flatMap(pkJosa);
  const f=pkJamo(t),words=[...new Set([...names,...Object.keys(seen).sort((x,y)=>seen[y]-seen[x])])].filter(w=>w!==t&&pkJamo(w).startsWith(f)).slice(0,6);
  if(!words.length)return;
  PK.frag={a,b};
  bar.prepend(...words.map(w=>{const x=h('button',{class:'pkw','aria-label':w},w);
    x.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault()},{passive:false});      // 쓰는 칸에서 포커스가 빠지지 않게
    x.addEventListener('pointerdown',e=>e.preventDefault());
    x.addEventListener('pointerup',()=>pkPick(w));return x}));
  bar.scrollLeft=0;
}
function pkPick(w){
  const ta=pkTa(),f=PK.frag;if(!ta||!f)return;
  PK.comp=null;pkBuzz();ta.setRangeText(w,f.a,f.b,'end');pkFire();
}
