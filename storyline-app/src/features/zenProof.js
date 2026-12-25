/* ============ 집중 모드의 '교정' 보기: 원고지에 붉은 교정 부호 ============
   한 칸에 한 글자. 흔히 틀리는 맞춤법 · 띄어쓰기를 앱 안에서만 살펴(글은 밖으로 나가지 않음) 종이에 빨간 펜으로 적듯 표시만 함.
   글은 저절로 바뀌지 않음: 부호를 누르면 '고치기' · '이 말은 맞아요'. 맞다고 한 말은 작품마다 기억 (S.proofOk)
   인물 · 별칭 · 설정 · 위키 제목은 아무리 낯선 말이어도 표시하지 않음 (조사가 붙어도)
   고칠 곳 하나 = {a,b 글자리, to 바꿀 글, kind: fix 고침 · gap 띄움 · join 붙임 · ins 넣음 · del 뺌, why} */
const PF_W='(?<![가-힣])';      // 낱말의 첫머리
/* [틀린 꼴(정규식), 바른 꼴, 대사에서는 봐줌] — 뜻에 따라 맞을 수도 있는 말은 넣지 않음 */
const PF_FIX=[
  ['되요','돼요'],['되서','돼서'],['됬','됐'],['되야(?=[ 지만겠한하해])','돼야'],['돼(?=(?:다|는|면|고|니까|던|게|려고)(?![가-힣]))','되'],['뵈요','봬요'],['뵜','뵀'],
  ['왠(?=만|일|걸| )','웬'],['웬지','왠지'],[PF_W+'않(?= )','안'],['(?<=(?:하|되|보|오|먹|있|싶|알|좋|쉽|같|크|많|놓|잊|믿|듣|울|웃)지 )안(?=았|는|은|을|고|다|습|아|으)','않'],
  ['어떻해','어떡해'],['어떻하','어떡하'],['어떡게','어떻게'],['어의없','어이없'],['몇 ?일(?=[ 은을이동간후만째])','며칠'],['오랫만','오랜만'],['오랜 ?동안','오랫동안'],['금새','금세'],['어느세','어느새'],
  ['설겆이','설거지'],['육계장','육개장'],['떡볶기','떡볶이'],['깨끗히','깨끗이'],['곰곰히','곰곰이'],['일일히','일일이'],['틈틈히','틈틈이'],['번번히','번번이'],['솔직이','솔직히'],['꼼꼼이','꼼꼼히'],['조용이(?= )','조용히'],['가만이(?= )','가만히'],['열심이(?= )','열심히'],
  ['나즈막','나지막'],['느즈막','느지막'],['희안','희한'],['널부러','널브러'],['넓직','널찍'],['뒤치닥거리','뒤치다꺼리'],['닥달','닦달'],['궁시렁','구시렁'],['눈쌀','눈살'],['눈꼽','눈곱'],['쑥쓰러','쑥스러'],['부시시','부스스'],['으시대','으스대'],['으시시','으스스'],
  ['추스리','추스르'],['추스려','추슬러'],['움추(?=리|려|러|렸|린)','움츠'],['웅큼','움큼'],['핼쓱|헬쑥','핼쑥'],['초최','초췌'],['통채로','통째로'],['송두리채','송두리째'],['댓가','대가'],['촛점','초점'],['갯수','개수'],['헛점','허점'],
  ['뒷(?=처리|풀이|쪽|통수|꿈치|편)','뒤'],['윗(?=층|쪽)','위'],['아랫층','아래층'],['구렛나루','구레나룻'],['장농','장롱'],['재털이','재떨이'],['무릎쓰','무릅쓰'],['잠궈','잠가'],['잠궜','잠갔'],['담궈','담가'],['담궜','담갔'],['치뤘','치렀'],['치뤄','치러'],
  ['할려고','하려고',1],['갈려고','가려고',1],['할런지','할는지'],['되물림','대물림'],['어줍잖','어쭙잖'],['얼만큼','얼마만큼',1],['(?<=얼마|무엇|뭐|누구|어디|언제)던지(?![가-힣])','든지'],['궂이|'+PF_W+'구지(?= )','굳이'],['일부로(?= )','일부러'],['함부러','함부로'],['서슴치','서슴지'],['삼가하(?=고|는|면|지|시)','삼가'],
  ['바램','바람',1],['설레임','설렘'],['설레이','설레'],['되뇌이','되뇌'],['되뇌였','되뇌었'],['헤매이','헤매'],['목메이','목메'],['메세지','메시지'],['악세사리','액세서리'],['쇼파','소파'],['빨강색','빨간색'],['파랑색','파란색'],['노랑색','노란색'],
  ['역활','역할'],['제작년','재작년'],['폐쇠','폐쇄'],['(?<=단언컨|예컨|요컨|하건)데','대'],['생각컨대','생각건대'],['절대절명','절체절명'],['풍지박산','풍비박산'],['홧병','화병'],['성대묘사','성대모사'],['일사분란','일사불란'],['야밤도주','야반도주'],['환골탈퇴','환골탈태'],['임기웅변','임기응변'],['포복졸도','포복절도'],['홀홀단신','혈혈단신'],['동거동락','동고동락'],['희노애락','희로애락'],
  ['모자르','모자라'],['모잘라','모자라'],['모자른','모자란'],['짜집기','짜깁기'],['발자욱','발자국'],['녹슬은','녹슨'],['낯설은','낯선'],['거칠은','거친'],['날라(?=가|갔|왔|오)','날아'],['날으는','나는'],['안절부절하','안절부절못하'],['휴계실','휴게실'],['계시판','게시판'],['어짜피','어차피'],['어쨋든','어쨌든'],['아뭏든','아무튼'],['하옇튼','하여튼'],
  ['바꼈','바뀌었'],['바껴','바뀌어'],['사겼','사귀었'],['사겨','사귀어'],['할켰','할퀴었'],['폭팔','폭발'],['곱배기','곱빼기'],['빈털털이','빈털터리'],['어리버리','어리바리'],['흐리멍텅','흐리멍덩'],['뇌졸증','뇌졸중'],['귓볼','귓불'],['건들이','건드리'],['걸맞는','걸맞은'],['알맞는','알맞은'],['하마트면','하마터면'],['조그만한','조그마한'],['가르켰','가리켰'],['가르키','가리키'],['통털어','통틀어'],['뒤쳐(?=지|졌|진|질)','뒤처'],['부딛','부딪'],['맞딱뜨|맞닥드','맞닥뜨'],['치고박','치고받'],
].map(([r,to,say])=>({re:zdRx(r),to,say}));
const pfL=ch=>{const c=(ch||'').charCodeAt(0)-0xac00;return c>=0&&c<11172&&c%28===8};      // 받침이 ㄹ
/* 빈칸 하나를 넣을 자리(gap) · 뺄 빈칸(join) · 넣을 부호(ins): 정규식이 잡은 곳의 끝이 그 자리 */
const PF_GAP=[['[할될볼갈올알줄쓸둘살을릴킬날낼질럴](?=수 ?(?:있|없|밖에))'],['(?<=[할될볼갈올알줄쓸둘살을릴킬날낼질럴] ?)수(?=있|없)'],['[거것](?=같)'],['[할한될된는은을던](?=것[이은을도만뿐 ])'],['[가-힣](?=때문)'],['뿐만(?=아니라)'],['밖에(?=없)'],[PF_W+'안(?=돼|되는|된다|될|됩)'],['지(?=않)'],['고(?=있|싶)'],['[가-힣][.?!,](?=[가-힣])']].map(([r])=>zdRx(r));
const PF_JOIN=['(?<=[가-힣]) (?=(?:은|는|를|을|에게|에서|까지|부터|조차|커녕|입니다|이에요|예요)(?![가-힣]))','(?<=[할될볼갈올을] ?수) (?=밖에)','(?<=[가-힣]) (?=[.,!?])'].map(zdRx);
/* 작품의 고유한 말이 있는 자리 → 글자마다 true */
function pfNames(text){
  const own=Array(text.length).fill(false),ws=[...S.characters.flatMap(c=>[c.name,...(c.aliases||[])]),...(S.wiki||[]).map(r=>r.ent?'':r.title)];
  for(const w0 of new Set(ws)){const w=String(w0||'').trim();if(w.length<2)continue;for(let i=text.indexOf(w);i>=0;i=text.indexOf(w,i+w.length))own.fill(true,i,i+w.length)}
  return own;
}
const pfWord=(t,a,b)=>{let s=a,e=b;while(s>0&&!/\s/.test(t[s-1]))s--;while(e<t.length&&!/\s/.test(t[e]))e++;return t.slice(s,e).replace(/^[“"‘'(]+|[.,!?…”"’')]+$/g,'')};      // 그 자리의 낱말 (맞다고 한 말을 기억하는 이름)
function pfCheck(text,caret=-1){
  const out=[],own=pfNames(text),ok=new Set(S.proofOk||[]),say=Array(text.length).fill(false);
  for(const m of text.matchAll(/“[^”\n]*(?:”|$)|"[^"\n]*(?:"|$)/gm))say.fill(true,m.index,m.index+m[0].length);
  const add=(a,b,to,kind,why,from=a)=>{      // from: 앞말까지 보고 판단한 규칙이면 그 시작 (이름에 걸리면 넘김)
    if(own.slice(from,Math.max(b,from+1)).some(Boolean)&&kind!=='join')return;
    if(out.some(x=>a<x.b&&b>x.a||a===x.a&&b===x.b))return;
    if(caret>=a&&caret<=b&&caret===text.length&&kind!=='ins')return;      // 지금 막 치는 말은 다 친 뒤에
    const key=pfWord(text,a,b);if(ok.has(key))return;out.push({a,b,to,kind,why,key})};
  for(const r of PF_FIX)for(const m of text.matchAll(r.re)){if(r.say&&say[m.index])continue;
    let a=m.index,b=a+m[0].length,to=r.to;if(own.slice(a,b).some(Boolean))continue;
    while(a<b&&to&&text[a]===to[0]){a++;to=to.slice(1)}while(b>a&&to&&text[b-1]===to[to.length-1]){b--;to=to.slice(0,-1)}      // 다른 글자만 표시 (되요 → '되' 위에 '돼')
    add(a,b,to,a===b?'ins':to?'fix':'del','맞춤법')}
  for(const m of text.matchAll(/([가-힣])께(?=요|[ .,!?…~”"]|$)/gm))if(pfL(m[1])&&!own[m.index])add(m.index+1,m.index+2,'게','fix','맞춤법');
  for(const re of PF_GAP)for(const m of text.matchAll(re)){const at=m.index+m[0].length;add(at,at,' ','gap','띄어쓰기',m.index)}
  for(const re of PF_JOIN)for(const m of text.matchAll(re))add(m.index,m.index+1,'','join','붙여쓰기');
  for(const m of text.matchAll(/\S {2,}(?=\S)/g))add(m.index+2,m.index+m[0].length,'','join','빈칸이 두 번');
  let at=0;for(const l of text.split('\n')){const end=at+l.length;      // 문장 끝: 지금 쓰는 줄은 빼고
    if(!(caret>=at&&caret<=end)){const q=/([가-힣])([”"]?)$/.exec(l);
      if(q&&l.length>7&&/[다요까죠]/.test(q[1])){const p=end-q[2].length;add(p,p,q[1]==='까'?'?':'.','ins','문장 부호')}
      if((l.match(/“/g)||[]).length>(l.match(/”/g)||[]).length)add(end,end,'”','ins','닫는 따옴표')}
    at=end+1}
  return out.sort((x,y)=>x.a-y.a||x.b-y.b);
}
/* 원고지에 앉히기: 문단 첫 칸은 비움 · 줄 첫머리의 빈칸은 버림 · 숫자와 영문 소문자는 한 칸에 두 글자 · 줄 끝을 넘는 마침표는 마지막 칸에 같이 → P[i]=[줄,칸] */
function pfLay(text,N){
  const P=[],cells=[];let r=0,c=1,i=0;
  if(/^[“"‘']/.test(text))c=1;
  while(i<text.length){const ch=text[i];
    if(ch==='\n'){P[i]=[r,Math.min(c,N-1)];r++;c=1;i++;continue}
    if(c>=N){if(/[.,!?…”"’'」』)]/.test(ch)){P[i]=[r,N-1];cells.push({i,t:ch,r,c:N-1,tail:true});i++;continue}r++;c=0}
    if(ch===' '&&c===0){P[i]=[r,0];i++;continue}
    const two=/^(?:[0-9]{2}|[a-z]{2})/.exec(text.slice(i,i+2)),t=two?two[0]:ch;
    P[i]=[r,c];if(two)P[i+1]=[r,c];if(ch!==' ')cells.push({i,t,r,c});c++;i+=t.length}
  P[text.length]=c>=N?[r+1,0]:[r,c];
  return {P,cells,rows:P[text.length][0]+1};
}
const PF_PU=/^[.,。、]$/;
function zvBuildProof(){
  const t=ZV.text,sel=zvSel(),sel2=Math.max(sel,Math.min(ZV.ta.selectionEnd,t.length)),N=zvSpanGet('proof'),fs=Math.min(zvFsGet(),(innerWidth-48)/N/1.55),C=Math.round(fs*1.55),G=Math.round(C*.5),R=C+G;      // C: 칸 · G: 줄 사이 (빨간 글을 적는 자리)
  const L=pfLay(t,N),rows=Math.max(L.rows+1,8),bx=ZV.box,mk=pfCheck(t,sel),X=c=>c*C,Y=r=>r*R+G;ZV.pf={L,C,G,R,N,mk};
  bx.style.cssText=`width:${N*C}px;height:${rows*R+G}px;font-size:${fs}px;--c:${C}px`;
  const f=document.createDocumentFragment();
  for(let r=0;r<rows;r++)f.append(h('div',{class:'pfrow',style:`top:${Y(r)}px`}));
  for(const x of L.cells)f.append(h('span',{class:'pfc'+(PF_PU.test(x.t)?' pu':'')+(x.tail?' tail':'')+(x.i>=sel&&x.i<sel2?' zdsel':''),style:`left:${X(x.c)}px;top:${Y(x.r)}px`},x.t));
  mk.forEach((m,i)=>f.append(pfMark(m,i,L.P,X,Y,C,G,t)));
  const [cr,cc]=L.P[sel];f.append(h('span',{class:'zvc pfcar',style:`left:${X(cc)}px;top:${Y(cr)}px`}));
  bx.replaceChildren(f);bx.style.transform=`translate(-50%,${-Math.round(Y(cr)+C/2)}px)`;
  const n=ZV.lay.querySelector('.pfn');n.hidden=!mk.length;n.textContent=`고칠 곳 ${mk.length}`;
}
/* 부호 하나: 고침은 두 줄 긋고 위에 바른 글 · 띄움 ∨ · 붙임 ⌒ · 넣음은 ∨ 위에 글 */
function pfMark(m,n,P,X,Y,C,G,t){
  const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg'),g=h('button',{class:'pfm','data-n':n,tabindex:-1,'aria-label':pfTell(m,t),onmousedown:e=>{e.preventDefault();e.stopPropagation()},onclick:e=>{e.stopPropagation();pfAsk(n)}});
  const path=d=>{const p=document.createElementNS(ns,'path');p.setAttribute('d',d);s.append(p)},text=(x,v)=>g.append(h('span',{class:'pft',style:`left:${x}px`},v));
  let [r,c]=P[m.a];
  if(m.kind==='fix'||m.kind==='del'){
    let e=m.b-1;while(e>m.a&&P[e][0]!==r)e--;const w=(P[e][1]-c+1)*C,y=G+C*.5;      // 다음 줄로 넘어간 글은 첫 줄 쪽에 표시
    path(`M${C*.12} ${y-2} L${w-C*.1} ${y-3.5}`);path(`M${C*.1} ${y+2.5} L${w-C*.12} ${y+1.5}`);if(m.to)text(w/2,m.to);
    g.style.width=w+'px';g.style.left=X(c)+'px';
  }else if(m.kind==='join'){
    const w=C*Math.max(1,m.b-m.a);path(`M${-C*.12} ${G+C*.16} Q${w/2} ${G-C*.36} ${w+C*.12} ${G+C*.16}`);g.style.width=w+'px';g.style.left=X(c)+'px';
  }else{
    const ins=m.kind==='ins',x=C*.5,b=G+C*.2;if(m.a>0&&P[m.a-1]&&(c===0||t[m.a]==='\n'||m.a===t.length)){[r,c]=P[m.a-1];c++}      // 앞 글자의 오른쪽 금 위에
    path(`M${x-C*.22} ${b-C*.3} L${x} ${b} L${x+C*.24} ${b-C*.34}`);if(ins)text(x,m.to);
    g.style.width=C+'px';g.style.left=X(c)-C*.5+'px';
  }
  g.style.top=Y(r)-G+'px';g.style.height=G+C+'px';g.prepend(s);return g;
}
function pfTell(m,t){const w=pfWord(t,m.a,m.b),s=t.lastIndexOf(w,m.a),k=s<0?-1:m.a-s;return k>=0?`${w} → ${w.slice(0,k)}${m.to}${w.slice(k+m.b-m.a)}`:`${m.why}: ${m.to||'빼기'}`}
function pfApply(m){const ta=ZV.ta;ta.focus();ta.setSelectionRange(m.a,m.b);document.execCommand(m.to?'insertText':'delete',false,m.to||undefined)}      // 편집창에 직접 치듯 넣음 → ⌘Z 로 되돌아감
function pfAsk(n){      // 부호를 누르면: 바꾸면 어떻게 되는지 보여 주고 고르게 함
  const m=ZV&&ZV.pf&&ZV.pf.mk[n],b=m&&ZV.box.querySelector(`.pfm[data-n="${n}"]`);if(!b)return;
  popMenu(b,[{title:`${m.why} · ${pfTell(m,ZV.text)}`},{label:'고치기',hint:'Enter',fn:()=>{pfApply(m);zvFocus()}},{label:'이 말은 맞아요',fn:()=>{edit(()=>{S.proofOk=[...new Set([...(S.proofOk||[]),m.key])]});zvRender();zvFocus();toast(`‘${m.key}’ — 이 작품에서는 다시 표시하지 않아요`)}}],{focus:true});
}
function pfNext(){const L=ZV&&ZV.pf&&ZV.pf.mk;if(!L||!L.length)return toast('고칠 곳이 없어요');const s=zvSel(),i=L.findIndex(m=>m.a>=s);const n=i<0?0:i;ZV.ta.setSelectionRange(L[n].b,L[n].b);zvRender();
  const k=ZV.pf.mk.findIndex(m=>m.a===L[n].a);if(k>=0)setTimeout(()=>pfAsk(k),210)}      // 커서 줄이 가운데로 온 뒤에
function pfAt(x,y){      // 누른 자리에서 가장 가까운 글자 사이
  const p=ZV.pf,b=ZV.box.getBoundingClientRect(),r=Math.floor((y-b.top-p.G*.5)/p.R),c=(x-b.left)/p.C;let best=ZV.text.length,bd=1e9;
  p.L.P.forEach((q,i)=>{const d=Math.abs(q[0]-r)*1000+Math.abs(q[1]-c);if(d<bd){bd=d;best=i}});return best;
}
function pfMove(d){const p=ZV.pf,s=zvSel(),[r,c]=p.L.P[s];let best=-1,bd=1e9;p.L.P.forEach((q,i)=>{if(q[0]!==r+d)return;const k=Math.abs(q[1]-c);if(k<bd){bd=k;best=i}});if(best>=0)zvSetSel(best)}
