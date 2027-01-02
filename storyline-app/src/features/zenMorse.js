/* ============ 집중 모드의 '모스' 보기: 쓰는 글이 종이 테이프 위에 점(·)과 선(−)으로 찍힘 ============
   - 글은 다른 보기처럼 편집창에 그대로 쓰이고 저장돼요. 화면에서만 모스부호로 보이고, 집중 모드를 닫으면 글 그대로
   - 한글은 자모로 풀어서 한글 모스부호로 (ㄲ = ㄱㄱ · ㅘ = ㅗㅏ · ㄳ = ㄱㅅ), 영어 · 숫자 · 문장부호는 국제 모스부호로. 모르는 글자는 작은 빈 네모
   - 테이프는 화면 가운데를 가로지르고, 쓰는 자리(펜)는 오른쪽에 고정. 쓴 만큼 테이프가 왼쪽으로 흘러가며 옅어짐
   - 한글을 조합하는 중인 한 글자만 펜 자리에 평범한 글자로 보이고, 다 쓰면 점과 선으로 바뀜 (치는 동안 기호가 깜빡이지 않게)
   - 간격: 점 = 1칸 · 선 = 3칸 · 기호 사이 1칸 · 자모(알파벳) 사이 3칸 · 글자 사이 5칸 · 띄어쓰기 9칸 · 줄바꿈 16칸(짧은 세로 눈금)
   - 흐르듯 쓰기 (커서는 글 끝). 지우면 테이프가 그만큼 되감김 */
const ZM_KO={ㄱ:'.-..',ㄴ:'..-.',ㄷ:'-...',ㄹ:'...-',ㅁ:'--',ㅂ:'.--',ㅅ:'--.',ㅇ:'-.-',ㅈ:'.--.',ㅊ:'-.-.',ㅋ:'-..-',ㅌ:'--..',ㅍ:'---',ㅎ:'.---',
  ㅏ:'.',ㅑ:'..',ㅓ:'-',ㅕ:'...',ㅗ:'.-',ㅛ:'-.',ㅜ:'....',ㅠ:'.-.',ㅡ:'-..',ㅣ:'..-',ㅐ:'--.-',ㅔ:'-.--'};
const ZM_SPLIT={ㄲ:'ㄱㄱ',ㄸ:'ㄷㄷ',ㅃ:'ㅂㅂ',ㅆ:'ㅅㅅ',ㅉ:'ㅈㅈ',ㄳ:'ㄱㅅ',ㄵ:'ㄴㅈ',ㄶ:'ㄴㅎ',ㄺ:'ㄹㄱ',ㄻ:'ㄹㅁ',ㄼ:'ㄹㅂ',ㄽ:'ㄹㅅ',ㄾ:'ㄹㅌ',ㄿ:'ㄹㅍ',ㅀ:'ㄹㅎ',ㅄ:'ㅂㅅ',
  ㅒ:'ㅑㅣ',ㅖ:'ㅕㅣ',ㅘ:'ㅗㅏ',ㅙ:'ㅗㅐ',ㅚ:'ㅗㅣ',ㅝ:'ㅜㅓ',ㅞ:'ㅜㅔ',ㅟ:'ㅜㅣ',ㅢ:'ㅡㅣ'};
const ZM_L='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ',ZM_V='ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ',ZM_T=' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
const ZM_INTL={a:'.-',b:'-...',c:'-.-.',d:'-..',e:'.',f:'..-.',g:'--.',h:'....',i:'..',j:'.---',k:'-.-',l:'.-..',m:'--',n:'-.',o:'---',p:'.--.',q:'--.-',r:'.-.',s:'...',t:'-',u:'..-',v:'...-',w:'.--',x:'-..-',y:'-.--',z:'--..',
  0:'-----',1:'.----',2:'..---',3:'...--',4:'....-',5:'.....',6:'-....',7:'--...',8:'---..',9:'----.',
  '.':'.-.-.-',',':'--..--','?':'..--..',"'":'.----.','!':'-.-.--','/':'-..-.','(':'-.--.',')':'-.--.-','&':'.-...',':':'---...',';':'-.-.-.','=':'-...-','+':'.-.-.','-':'-....-','_':'..--.-','"':'.-..-.','$':'...-..-','@':'.--.-.'};
const ZM_SAME={'“':'"','”':'"','‘':"'",'’':"'",'「':'"','」':'"','『':'"','』':'"','·':'.','…':'...','—':'-','–':'-','~':'-','？':'?','！':'!','，':',','．':'.','。':'.','、':','};
/* 글자 하나 → 모스 묶음들 (자모 · 알파벳 하나가 한 묶음, 묶음은 '.' 과 '-' 로). 바꿀 수 없으면 null */
function zmJamo(j){return [...(ZM_SPLIT[j]||j)].map(x=>ZM_KO[x])}
function zmCodes(ch){
  const k=ch.charCodeAt(0);
  if(k>=0xAC00&&k<=0xD7A3){const s=k-0xAC00,t=ZM_T[s%28];return [...zmJamo(ZM_L[Math.floor(s/588)]),...zmJamo(ZM_V[Math.floor(s%588/28)]),...(t===' '?[]:zmJamo(t))]}
  if(ZM_KO[ch]||ZM_SPLIT[ch])return zmJamo(ch);      // 자모만 따로 쓴 것 (ㅋㅋ · ㅠㅠ)
  if(ZM_SAME[ch])return [...ZM_SAME[ch]].map(x=>ZM_INTL[x]);
  const c=ch.toLowerCase();
  return ZM_INTL[c]?[ZM_INTL[c]]:null;
}
/* 글자 하나가 테이프에서 차지하는 자리 (칸 수) · 그 안의 기호들 [시작 칸, '.'|'-'] */
const ZM_GAP={el:1,let:3,ch:5,sp:9,nl:16,card:28};
function zmLay(ch){
  const m=ZV.zm||(ZV.zm=new Map());let v=m.get(ch);if(v)return v;
  if(ch===' '||ch==='\t')v={w:ZM_GAP.sp,els:[]};
  else if(ch==='\n')v={w:ZM_GAP.nl,els:[],nl:true};
  else if(/[\uDC00-\uDFFF]/.test(ch))v={w:0,els:[]};      // 이모지 같은 두 칸짜리 글자의 뒤쪽 반: 앞쪽 반이 빈 네모 하나로
  else{const cs=zmCodes(ch);
    if(!cs)v={w:2+ZM_GAP.ch,els:[],box:true};
    else{const els=[];let x=0;cs.forEach((c,gi)=>{if(gi)x+=ZM_GAP.let;[...c].forEach((e,ei)=>{if(ei)x+=ZM_GAP.el;els.push([x,e]);x+=e==='.'?1:3})});v={w:x+ZM_GAP.ch,els}}}
  m.set(ch,v);return v;
}
/* 한글 조합 중인지: 조합하는 동안은 펜 자리 한 글자를 그대로 보여 줌 */
if(typeof document!=='undefined'){
  document.addEventListener('compositionstart',e=>{if(ZV&&e.target===ZV.ta)ZV.comp=true},true);
  document.addEventListener('compositionend',e=>{if(ZV&&e.target===ZV.ta)ZV.comp=false},true);
  document.addEventListener('input',e=>{if(ZV&&e.target===ZV.ta)ZV.comp=!!e.isComposing},true);
}
function zvMorse(now,W,H){
  const c2=ZV.ctx,D=ZV.dpr,fs=zvFsGet(),u=Math.max(3,fs*.3),t=ZV.text,sel=zvSel(),yc=Math.round(H/2),th=Math.round(fs*2.1);
  const pen=Math.round(W*.66),comp=ZV.comp&&sel>0&&!/\s/.test(t[sel-1])?sel-1:-1;
  const cw=i=>i===comp?(zvMeasure(t[i],fs)/u+2):zmLay(t[i]).w;      // 칸 수
  /* 펜 자리(커서)까지 흘러간 거리: 쓰는 만큼 부드럽게 따라감 */
  let tot=0;for(let i=0;i<sel;i++)tot+=cw(i);
  const off=zvEase('mx',tot,.22),x0=pen-off*u;      // 글 맨 앞의 x
  const fade=x=>x<=pen?Math.max(0,1-Math.pow(Math.max(0,pen-x)/pen,1.6)*.95):Math.max(0,1-(x-pen)/(W-pen)*.9);      // 왼쪽(쓴 글)으로 갈수록 옅게: 펜 가까이는 거의 그대로
  /* 테이프: 실제 종이결 · 살짝 말린 그늘. 쓰는 만큼 결도 같이 흘러감 */
  c2.setTransform(D,0,0,D,0,0);c2.globalAlpha=1;
  c2.shadowColor='rgba(0,0,0,.22)';c2.shadowBlur=14*D;c2.shadowOffsetY=5*D;
  c2.fillStyle=ZV.darkBg?zrMix(ZV.bgA,ZV.inkA,.13):zrMix(ZV.bgA,[255,255,255],.45);c2.fillRect(-40,Math.round(yc-th/2),W+80,th);c2.shadowColor='transparent';c2.shadowBlur=c2.shadowOffsetY=0;
  {const tp=zMat('tape'),tw=Math.round(th*7);if(tp)for(let x=-Math.round(((off*u)%tw+tw)%tw);x<W;x+=tw)c2.drawImage(tp,x,Math.round(yc-th/2),tw,th)}
  c2.fillStyle=ZV.ink;
  const mark=(x,a,h)=>{c2.globalAlpha=a;c2.fillRect(Math.round(x),yc-h/2,1.5,h)};
  const draw=(ch,x,k)=>{      // x: 이 글자 자리의 왼쪽 (화면 px) · k: 곱할 투명도 (막 친 글자 · 앞 카드). 옅어지는 정도는 점 · 선마다
    const L=zmLay(ch);
    if(L.nl)return mark(x+L.w*u/2,fade(x)*k*.35,th*.5);
    if(L.box){c2.globalAlpha=fade(x)*k;c2.strokeStyle=ZV.ink;c2.lineWidth=1;c2.strokeRect(x+.5,yc-u+.5,u*2-1,u*2-1);return}
    for(const [ex,e] of L.els){const px=x+ex*u;c2.globalAlpha=fade(px)*k;if(c2.globalAlpha<=.01)continue;
      if(e==='.'){c2.beginPath();c2.arc(px+u/2,yc,u*.42,0,Math.PI*2);c2.fill()}
      else{const r=u*.42;c2.beginPath();c2.moveTo(px+r*.6,yc-r);c2.lineTo(px+u*3-r*.6,yc-r);c2.arc(px+u*3-r*.6,yc,r,-Math.PI/2,Math.PI/2);c2.lineTo(px+r*.6,yc+r);c2.arc(px+r*.6,yc,r,Math.PI/2,Math.PI*1.5);c2.fill()}}
  };
  /* 지금 카드: 펜 왼쪽(쓴 글) · 오른쪽(커서 뒤 글) */
  let x=x0;
  for(let i=0;i<t.length;i++){const w=cw(i)*u;
    if(x+w>=0&&x<=W){const a=zvFade(i,now);
      if(i===comp){zvText(fs,ZV.acc);c2.textAlign='left';zvPut(t[i],x+u,yc,0,1,1);c2.setTransform(D,0,0,D,0,0);c2.fillStyle=ZV.ink}
      else if(a>.01)draw(t[i],x,a)}
    x+=w;if(x>W)break}
  /* 앞 카드들: 왼쪽으로 이어서, 카드 사이에는 두 줄 눈금 */
  let xl=x0;
  for(let s=ZV.sess.length-1;s>=0&&xl>0;s--){
    xl-=ZM_GAP.card*u;mark(xl+ZM_GAP.card*u/2-3,fade(xl)*.4,th*.7);mark(xl+ZM_GAP.card*u/2+3,fade(xl)*.4,th*.7);      // 카드 사이 두 줄 눈금
    const st=ZV.sess[s].text;
    for(let i=st.length-1;i>=0&&xl>0;i--){const w=zmLay(st[i]).w*u;xl-=w;if(xl+w>=0&&xl<=W)draw(st[i],xl,.6)}
  }
  c2.globalAlpha=1;
  /* 펜: 테이프를 가로지르는 강조색 막대 */
  let cx=x0;for(let i=0;i<sel;i++)cx+=cw(i)*u;
  ZV.cp={x:cx,y:yc,a:0,fs,cell:u*3};
  if(!zvBlinkOff(now)){c2.setTransform(D,0,0,D,0,0);c2.fillStyle=ZV.acc;c2.fillRect(cx-1,yc-th*.42,2,th*.84)}
}
