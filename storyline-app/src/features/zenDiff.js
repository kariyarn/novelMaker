/* ============ 집중 모드의 '고침' 보기: 검은 바탕에 줄 번호, 고친 자리가 그대로 남는 원고 ============
   새로 쓴 줄은 초록, 고치거나 지운 문장은 사라지지 않고 바로 위에 빨갛게 남음. 낱말은 쓰임마다 다른 색 (ZD_WORDS).
   빨간 글은 화면에만 있음: 저장되는 글은 편집창(.zta)의 마지막 글뿐이고, 집중 모드를 닫으면 흔적도 사라짐 (ZEN.dif 에 카드마다)
   줄 하나 = {t 지금 글, o 견줄 처음 글, nw 새로 쓴 줄, red 이 줄 바로 위에서 지운 줄들} */
const zdState=(rid,text)=>{
  const D=ZEN.dif||(ZEN.dif={});
  return D[rid]||(D[rid]={L:text.split('\n').map(t=>({t,o:t,nw:!t,red:[]})),tail:[],cur:null});
};
function zdSync(st,text){      // 바뀐 줄만 찾아 견줌
  const N=text.split('\n'),L=st.L;let p=0,s=0;
  while(p<N.length&&p<L.length&&N[p]===L[p].t)p++;
  while(s<N.length-p&&s<L.length-p&&N[N.length-1-s]===L[L.length-1-s].t)s++;
  const was=L.slice(p,L.length-s),now=N.slice(p,N.length-s);if(!was.length&&!now.length)return;
  const moved=was.length!==now.length&&was.length&&now.length&&was.map(x=>x.t).join('')===now.join('');      // Enter 로 나누거나 줄을 붙였을 뿐
  const out=now.map((t,i)=>{
    const w=was[i];
    if(moved)return {t,o:t,nw:was[0].nw,red:w?w.red:[]};
    if(w){w.t=t;return w}
    for(const box of [...L.map(x=>x.red),st.tail]){const k=t?box.indexOf(t):-1;if(k>=0){box.splice(k,1);return {t,o:t,nw:false,red:[]}}}      // 되돌리기로 살아난 줄
    return {t,o:'',nw:true,red:[]};
  });
  const gone=moved?was.slice(now.length).flatMap(x=>x.red):was.slice(now.length).flatMap(x=>[...x.red,x.o.trim()?x.o:x.t]).filter(x=>x.trim());
  const next=L[L.length-s];
  st.L=[...L.slice(0,p),...out,...L.slice(L.length-s)];
  if(gone.length){if(s)next.red=[...gone,...next.red];else st.tail.push(...gone)}
}
function zdCut(o,t){      // 처음 글에서 사라진 문장만 (더하기만 했으면 '')
  let p=0,s=0;while(p<o.length&&p<t.length&&o[p]===t[p])p++;
  while(s<o.length-p&&s<t.length-p&&o[o.length-1-s]===t[t.length-1-s])s++;
  if(p+s>=o.length)return '';
  const end=k=>/[.!?…"'”’]/.test(o[k-1]||'')&&/\s/.test(o[k]||'');
  let a=p,b=o.length-s;while(a>0&&!(/\s/.test(o[a-1])&&end(a-1)))a--;while(b<o.length&&!end(b))b++;
  return o.slice(a,b).trim();
}
/* 말의 쓰임마다 다른 색 (코드 편집기가 명령 · 글자 · 숫자를 나눠 칠하듯). 뒤에 있는 것이 앞의 것을 덮음 */
const zdRx=r=>{try{return new RegExp(r,'gm')}catch(e){return /(?!)/g}};      // 앞을 살피는 정규식을 모르는 예전 Safari 에서는 그 규칙만 쉼
const ZD_J='(?=[은는이가을를에의도만과와로,.!?…”"\\s]|에서|부터|까지|$)';
const ZD_WORDS=[
  ['zdm',zdRx(String.raw`(?<![가-힣])([가-힣]{1,3})\1(?!히)|(?<![가-힣])(?:쾅|쿵|탁|툭|휙|쓱|훅|픽|딱|뚝|철컥|덜컥|덜컹|벌컥|와락|왈칵|슬쩍|슬며시|문득|번쩍|훌쩍|힐끗|흠칫|움찔|멈칫|스르르|우르르|와르르|주르륵|후드득|부스럭|털썩|바스락|으드득|피식|빙긋|버럭|울컥|화들짝)(?![가-힣]{2})`)],
  ['zdd',zdRx(String.raw`\d+|(?<![가-힣])(?:한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|스무|몇|수십|수백|수천) ?(?:사람|번|명|개|해|달|날|살|마리|자루|걸음|시간|잔|장|필|척|척의|합|줄기|마디)`)],
  ['zdd',zdRx('(?<![가-힣])(?:새벽|아침|한낮|저녁|밤|한밤|오늘|어제|내일|지금|그날|이튿날|사흘|나흘|보름|하루|봄|여름|가을|겨울|그때|이제|오래)'+ZD_J)],
  ['zdk',zdRx(String.raw`(?<![가-힣])(?:그러나|그리고|하지만|그런데|그래서|그러자|그러니까|그러므로|그렇지만|그래도|그럼에도|따라서|또한|혹은|또는|만약|비록|오히려|결국|마침내|왜냐하면|다만|게다가)(?![가-힣])`)],
  ['zdq',/“[^”]*(?:”|$)|"[^"]*(?:"|$)/g],
  ['zdg',/\([^)]*\)|\[[^\]]*\]|‘[^’]*’/g],
];
function zdNames(){      // [인물, 설정] 을 찾는 정규식
  const mk=k=>{const w=[...new Set(S.characters.filter(c=>(c.kind==='setting')===k).flatMap(c=>[c.name,...(c.aliases||[])]).map(x=>String(x||'').trim()).filter(x=>x.length>1))].sort((a,b)=>b.length-a.length);
    return w.length?new RegExp(w.map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g'):null};
  return [mk(false),mk(true)];
}
/* 낱말 단위로 견줘 달라진 자리 → [[처음 글의 자리…],[지금 글의 자리…]] */
function zdHot(o,t){
  const cut=s=>[...s.matchAll(/\S+/g)].map(m=>[m.index,m.index+m[0].length,m[0]]),A=cut(o),B=cut(t),n=A.length,m=B.length;if(n*m>40000)return [[],[]];
  const D=Array.from({length:n+1},()=>new Uint16Array(m+1));for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)D[i][j]=A[i][2]===B[j][2]?D[i+1][j+1]+1:Math.max(D[i+1][j],D[i][j+1]);
  const x=[],y=[];let i=0,j=0;while(i<n||j<m){if(i<n&&j<m&&A[i][2]===B[j][2]){i++;j++}else if(j>=m||i<n&&D[i+1][j]>=D[i][j+1])x.push(A[i++]);else y.push(B[j++])}
  return [x,y];
}
function zdPaint(row,t,at,re,sel,sel2,hot=[]){      // 글자마다 색을 정하고 같은 색끼리 묶어 넣음. at: 글 전체에서 이 줄이 시작하는 자리 (지운 줄은 -1) · hot: 바뀐 낱말
  const k=Array(t.length).fill(''),hh=Array(t.length).fill(false);
  const mark=(r,c)=>{if(r)for(const m of t.matchAll(r))k.fill(c,m.index,m.index+m[0].length)};
  ZD_WORDS.forEach(([c,r])=>mark(r,c));mark(re[1],'zds');mark(re[0],'zdw');hot.forEach(([a,b])=>hh.fill(true,Math.max(0,a),Math.max(0,b)));
  const caret=()=>row.append(h('span',{class:'zvc'})),on=i=>at>=0&&at+i>=sel&&at+i<sel2;
  let i=0;
  while(i<t.length){
    if(at>=0&&at+i===sel)caret();
    let j=i+1;while(j<t.length&&k[j]===k[i]&&hh[j]===hh[i]&&on(j)===on(i)&&!(at>=0&&at+j===sel))j++;
    const s=h('span',{class:[k[i],hh[i]?'zdhot':'',on(i)?'zdsel':''].filter(Boolean).join(' ')},t.slice(i,j));if(at>=0)s._i=at+i;row.append(s);i=j;
  }
  if(at>=0&&at+t.length===sel)caret();
}
function zvBuildDiff(){
  const st=zdState(ZV.rid,ZV.text),sel=zvSel(),sel2=Math.max(sel,Math.min(ZV.ta.selectionEnd,ZV.text.length)),re=zdNames();zdSync(st,ZV.text);
  let at=0,cur=null;for(const l of st.L){if(sel>=at&&sel<=at+l.t.length)cur=l;at+=l.t.length+1}
  if(st.cur!==cur){const w=st.cur;if(w&&w.t!==w.o&&!zdCut(w.o,w.t)){w.o=w.t;w.nw=true}st.cur=cur}      // 줄을 떠나면 그 글이 견줄 글이 됨 → 그 뒤에 고치면 빨갛게 남음
  const f=document.createDocumentFragment(),row=(cls,no,sg,x)=>{const r=h('div',{class:'zdr'+cls},h('i',{},no),h('b',{},sg),x);f.append(r);return r};let add=0,cutN=0;
  const del=(t,hot)=>{const x=h('div',{class:'zdt'});zdPaint(x,t,-1,re,0,0,hot);row(' zddel','','−',x);cutN++};
  at=0;let n=0;
  for(const l of st.L){
    l.red.forEach(x=>del(x));const cut=l.t===l.o?'':zdCut(l.o,l.t),[ho,ht]=cut?zdHot(l.o,l.t):[[],[]];if(cut){const p=l.o.indexOf(cut);del(cut,ho.map(([a,b])=>[a-p,b-p]))}
    const x=h('div',{class:'zdt'}),up=l.t.trim()&&(l.nw||l.t!==l.o),r=row(up?' zdadd':'',String(++n),up?'+':'',x);if(up)add++;
    zdPaint(x,l.t,at,re,sel,sel2,ht);r._e=at+l.t.length;if(l===cur)r.classList.add('zdcur');at=r._e+1;
  }
  st.tail.forEach(x=>del(x));
  const fs=zvFsGet(),bx=ZV.box,w=`min(${Math.round(zvSpanGet('diff')*fs)}px, calc(100vw - 48px))`,hd=ZV.lay.querySelector('.zdhd'),c0=cardById(ZEN.ids[ZEN.i]),who=charById(ZEN.key)||(c0&&charById(eff(c0)[0]));bx.style.fontSize=fs+'px';bx.style.width=hd.style.width=w;
  const ep=c0&&episodeOf(c0.id);hd.replaceChildren(h('b',{},who?who.name:'미분류'),h('span',{},ep?`${ep.i+1}화${ep.ep.title?' '+ep.ep.title:''}`:c0?kindOf(c0.kind).name:''),h('i',{class:'zdhp'},'+'+add),h('i',{class:'zdhm'},'−'+cutN));
  bx.replaceChildren(f);
  bx.querySelectorAll('.zdadd,.zddel').forEach(r=>{const k=Math.round(r.lastChild.offsetHeight/(fs*1.7));if(k>1)r.children[1].textContent=Array(k).fill(r.children[1].textContent).join('\n')});      // 여러 줄로 접힌 글은 줄마다 + −
  const c=bx.querySelector('.zvc');if(c)bx.style.transform=`translate(-50%,${-Math.round(c.offsetTop+c.offsetHeight/2)}px)`;
}
function zdAt(x,y){      // 화면의 그 자리에 있는 글자 → 글 전체에서 몇 번째 (지운 줄 · 빈 곳은 -1)
  const p=document.caretPositionFromPoint?document.caretPositionFromPoint(x,y):null,n=p&&p.offsetNode,s=n&&n.nodeType===3?n.parentNode:null;
  if(s&&s._i!==undefined)return s._i+p.offset;
  const e=document.elementFromPoint(x,y),r=e&&e.closest('.zdr');return r&&r._e!==undefined?r._e:-1;
}
function zdMove(d){      // ↑↓: 보이는 줄대로, 지운 줄은 건너뜀
  const c=ZV.box.querySelector('.zvc');if(!c)return;const r=c.getBoundingClientRect(),s=zvSel(),st=r.height*.5;
  for(let k=1;k<60;k++){const y=r.top+r.height/2+d*st*k;if(y<0||y>innerHeight)break;const i=zdAt(r.left,y);if(i>=0&&(d<0?i<s:i>s)&&Math.abs(y-r.top-r.height/2)>r.height*.9)return zvSetSel(i)}
}
