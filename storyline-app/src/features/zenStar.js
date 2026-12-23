/* ============ 집중 모드의 '별자리' 보기: 다 쓴 문장이 하늘로 올라가 별이 됨 ============
   - 글은 다른 보기처럼 편집창에 그대로 쓰이고 저장돼요. 화면에서만 별로 보이고, 집중 모드를 닫으면 글 그대로
   - 화면 아래 지평선 위에는 지금 쓰는 문장 하나만. 마침표(. ? ! … 。)를 찍고 넘어가면(띄어쓰기 · 줄바꿈 · 다음 글자) 그 문장이 하늘로 떠올라 별 하나가 됨
     · 따옴표 안의 마침표는 닫는 따옴표까지 쳐야 끝 (“…했어.” ) · 마침표 없이 줄을 바꿔도 그 줄이 별 하나 · 구분선(---)은 별이 아님
     · 숫자 속 점(3.5)은 끝이 아님: 마침표 뒤에 띄어쓰기 · 줄바꿈 · 따옴표가 오거나 글 끝일 때만
   - 문장이 길수록 크고 밝은 별. 같은 카드의 별은 쓴 순서대로 가는 선으로 이어져 별자리 하나
   - 분광형: 별 색이 문장의 성질 — 서술은 노란 G형 · 대사(따옴표로 시작)는 푸른 B형 · 물음(?)은 붉은 M형
   - 바이어 이름: 별자리에서 가장 긴 문장이 α, 다음이 β · γ … (24개 넘으면 숫자). 별자리 이름은 첫 문장의 첫 낱말(조사를 뗀 것) + '자리'
   - 유성: 별이 된 문장을 통째로 지우면 그 별이 유성이 되어 긋고 사라짐 (끝을 지워 지평선으로 내린 뒤 다 지워도)
   - 별 자리는 카드와 문장 순서로 정해져서 다시 열어도 늘 같은 하늘. 지난 카드들은 하늘 가장자리에 옅고 작게
   - 별에 마우스를 올리면 그 문장이 뜨고, 누르면 그 문장이 지평선으로 내려와 고칠 수 있음. 빈 하늘을 누르면 다시 글 끝으로
     지난 카드의 별자리를 누르면 그 카드로 (⌥←→ 와 같음)
   - 하늘은 테마와 상관없이 밤색, 새벽 4~6시에는 지평선이 밝아오는 새벽 하늘 (고를 거리 없음). 움직임 줄이기면 반짝임 · 떠오름 · 유성 없이 */
const zsSky=()=>{const h=new Date().getHours();return h>=4&&h<6?'dawn':'night'};
const ZS_GREEK='αβγδεζηθικλμνξοπρστυφχψω';
const ZS_COL={G:'#f3d98e',B:'#9ec9ff',M:'#ff9c8c'},ZS_KIND={G:'서술',B:'대사',M:'물음'};
/* 분광형: 물음(?로 끝) → M · 따옴표로 시작하는 대사 → B · 나머지 서술 → G */
function zsType(t){let k=t.length;while(k>0&&ZS_CLOSE.test(t[k-1]))k--;if(/[?？]/.test(t[k-1]||'')||/[?？]$/.test(t.replace(/[.…!！]+$/,'')))return 'M';return /^["“‘「『']/.test(t)?'B':'G'}
/* 별자리 이름: 첫 문장에서 조사가 붙은 첫 낱말의 앞부분 (없으면 첫 낱말) + 자리 */
const ZS_JOSA=/(에서|에게|한테|으로|부터|까지|처럼|보다|은|는|이|가|을|를|의|에|로|와|과|도|만)$/;
function zsName(text){
  const w=(text||'').replace(/["“”‘’「」『』'()\[\]]/g,' ').split(/[\s.,!?…·]+/).filter(Boolean);if(!w.length)return '';
  for(const x of w.slice(0,6)){const m=x.match(ZS_JOSA);if(m&&x.length>m[0].length){const st=x.slice(0,-m[0].length);if(st.length<=5)return st+'자리'}}
  return w[0].slice(0,4)+'자리';
}
const ZS_END=/[.?!…。？！]/,ZS_CLOSE=/[”’"'」』)\]〉》]/,ZS_OPEN=/[“‘「『(\[〈《]/;

/* 글 → 문장들 [{s, e, t}] (e: 끝 · 뒤 띄어쓰기 빼고). done: 별이 된 문장인지 (마침표를 찍고 넘어갔거나 줄이 바뀜) */
function zsSplit(text){
  const out=[];let s=0,depth=0;
  const push=(e,done)=>{const raw=text.slice(s,e),t=raw.trim();if(t&&!/^-{3,}$/.test(t)){const lead=raw.length-raw.trimStart().length;out.push({s:s+lead,e:s+lead+t.length,t,done})}};
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='\n'){push(i,true);s=i+1;depth=0;continue}
    if(c==='"'){depth=depth>0?depth-1:depth+1}      // 곧은 따옴표: 열려 있으면 닫힘
    else if(ZS_OPEN.test(c))depth++;
    else if(ZS_CLOSE.test(c)&&c!=="'")depth=Math.max(0,depth-1);
    if(!ZS_END.test(c))continue;
    let j=i+1;while(j<text.length&&ZS_END.test(text[j]))j++;      // ?! · ... 묶음
    let k=j,d=depth;while(k<text.length&&ZS_CLOSE.test(text[k])){if(text[k]!=="'")d=Math.max(0,d-1);k++}      // 닫는 따옴표 · 괄호까지
    if(d>0){i=k-1;depth=d;continue}      // 아직 따옴표 안
    const nx=text[k];
    if(k<text.length&&!/\s/.test(nx)&&k===j)continue;      // 3.5 · 1.2.3 처럼 바로 글자가 붙으면 끝이 아님
    push(k,true);s=k;depth=0;i=k-1;
  }
  push(text.length,false);
  if(out.length&&!out[out.length-1].done){const L=out[out.length-1];if(ZS_END.test(text[L.e-1]||'')||ZS_CLOSE.test(text[L.e-1]||''))L.done=zsEnded(L.t)}      // 글 끝에서 마침표로 끝난 문장
  return out;
}
const zsEnded=t=>{let k=t.length;while(k>0&&ZS_CLOSE.test(t[k-1]))k--;return k>0&&ZS_END.test(t[k-1])};

/* 늘 같은 값을 내는 난수 (카드 id · 순서로) */
function zsRand(seed){let h=2166136261;for(let i=0;i<seed.length;i++){h^=seed.charCodeAt(i);h=Math.imul(h,16777619)}return ()=>{h+=0x6D2B79F5;let t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}
/* 별자리 하나의 별 자리: 0~1 상자 안에서 한 걸음씩 (벽에 닿으면 튕김). n 개 */
function zsShape(id,n){
  const r=zsRand('zs'+id),P=[];let x=.2+r()*.2,y=.3+r()*.4,a=r()*Math.PI*2;
  for(let k=0;k<n;k++){
    if(k){a+=(r()-.5)*2.2;const st=.16+r()*.14;x+=Math.cos(a)*st;y+=Math.sin(a)*st*.8;
      if(x<.04||x>.96){a=Math.PI-a;x=Math.max(.04,Math.min(.96,x))}
      if(y<.06||y>.94){a=-a;y=Math.max(.06,Math.min(.94,y))}}
    P.push([x,y]);
  }
  return P;
}
const zsSize=len=>1.6+Math.min(1,len/90)*3.4;      // 문장 길이 → 별 반지름

/* 바탕 하늘: 크기가 바뀔 때만 다시 그림 (먼지 같은 작은 별들) */
function zsSkyCanvas(W,H,D){
  const key=W+'x'+H+'x'+D+zsSky();if(ZV.zsBg&&ZV.zsBg.key===key)return ZV.zsBg.cv;
  const cv=document.createElement('canvas');cv.width=Math.round(W*D);cv.height=Math.round(H*D);const c=cv.getContext('2d');c.setTransform(D,0,0,D,0,0);
  const g=c.createLinearGradient(0,0,0,H),dawn=zsSky()==='dawn';
  g.addColorStop(0,dawn?'#151a33':'#070a17');g.addColorStop(.62,dawn?'#2a2a4d':'#0d1328');g.addColorStop(1,dawn?'#5a4560':'#141b33');
  c.fillStyle=g;c.fillRect(0,0,W,H);
  const r=zsRand('sky'),n=Math.round(W*H/5200);
  for(let i=0;i<n;i++){c.globalAlpha=.12+r()*.45;c.fillStyle='#fff';c.beginPath();c.arc(r()*W,r()*H*.8,r()*1.05+.25,0,Math.PI*2);c.fill()}
  c.globalAlpha=1;ZV.zsBg={key,cv};return cv;
}

/* 지평선 위 글: 지금 문장을 줄로 나눔 (한 줄 너비 wmax) → [{a, b}] (글 인덱스) */
function zsWrap(t,s,e,fs,wmax){
  const L=[];let a=s,w=0,sp=-1;
  for(let i=s;i<e;i++){
    const cw=zvMeasure(t[i],fs);
    if(t[i]===' ')sp=i;
    if(w+cw>wmax&&i>a){const cut=sp>a?sp+1:i;L.push({a,b:cut});a=cut;w=0;for(let k=a;k<=i;k++)w+=zvMeasure(t[k],fs);sp=-1;continue}
    w+=cw;
  }
  L.push({a,b:e});return L;
}

function zvStar(now,W,H){
  const c2=ZV.ctx,D=ZV.dpr,t=ZV.text,sel=zvSel(),fs=zvFsGet(),calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const acc=ZV.zsAcc||(ZV.zsAcc=getComputedStyle(ZV.lay).getPropertyValue('--zs-star').trim()||'#f4c96b');
  c2.setTransform(1,0,0,1,0,0);c2.drawImage(zsSkyCanvas(W,H,D),0,0);c2.setTransform(D,0,0,D,0,0);
  /* 문장들: 커서가 든 문장이 지평선 위 (글 끝이면 새 빈 문장) · 나머지 다 쓴 문장은 별 */
  const S=zsSplit(t);
  let cur=S.findIndex(x=>sel>=x.s&&sel<=x.e&&!(x.done&&sel===x.e&&sel===t.trimEnd().length&&x===S[S.length-1]));
  if(cur<0)cur=S.findIndex(x=>!x.done&&sel>=x.s);      // 커서가 문장 앞 띄어쓰기에
  const stars=S.filter((x,k)=>k!==cur&&x.done);
  /* 땅 · 지평선 */
  const lh=Math.round(fs*1.55),tb=H-64,hz=Math.round(Math.min(H*.8,tb-3*lh-24));
  c2.fillStyle='rgba(4,6,14,.55)';c2.fillRect(0,hz,W,H-hz);
  c2.fillStyle='rgba(150,170,215,.28)';c2.fillRect(0,hz,W,1);
  /* 지금 카드의 별자리: 지평선 위 하늘 가운데 */
  const box={x:W*.2,y:Math.max(60,H*.1),w:W*.6,h:Math.max(120,hz-Math.max(60,H*.1)-70)};
  const P=zsShape(ZV.rid,Math.max(1,S.length)).map(([x,y])=>[box.x+x*box.w,box.y+y*box.h]);
  const pos=S.map((x,k)=>P[k]);
  /* 새로 별이 된 문장: 지평선에서 떠오름 */
  const born=ZV.zsBorn||(ZV.zsBorn=new Map()),dup=new Map(),keys=new Map(S.map(x=>{const n=(dup.get(x.t)||0)+1;dup.set(x.t,n);return [x,x.t+'#'+n]})),keyOf=x=>keys.get(x);      // 같은 글이면 같은 별 (앞 문장을 고쳐 자리가 밀려도 다시 떠오르지 않게)
  const was=ZV.zsKeys;ZV.zsKeys=new Set(stars.map(keyOf));
  if(was&&!calm)stars.forEach(x=>{const k=keyOf(x);if(!was.has(k)&&!born.has(k))born.set(k,{t0:now,x:ZV.cp?ZV.cp.x:W/2,y:ZV.cp?ZV.cp.y:hz+lh})});
  for(const [k,b] of born)if(now-b.t0>1100)born.delete(k);
  const at=x=>{const k=S.indexOf(x),p=pos[k],b=born.get(keyOf(x));if(!b)return [p[0],p[1],1];
    const u=Math.min(1,(now-b.t0)/1000),e=1-Math.pow(1-u,3);return [b.x+(p[0]-b.x)*e,b.y+(p[1]-b.y)*e-Math.sin(u*Math.PI)*30,u]};
  /* 지난 카드들: 가장자리에 작게 */
  const spots=[[.02,.04],[.78,.04],[.02,.42],[.8,.4],[.3,.0],[.52,.0]];
  ZV.zsOld=[];
  ZV.sess.slice(-spots.length).reverse().forEach((o,j)=>{
    const SS=zsSplit(o.text).filter(x=>x.done||x.t);if(!SS.length)return;
    const [sx,sy]=spots[j],bw=W*.18,bh=Math.min(H*.26,hz*.34),bx=sx*W,by=Math.max(14,sy*H+14);
    const Q=zsShape(o.id,SS.length).map(([x,y])=>[bx+x*bw,by+y*bh]),a=.42-j*.04;
    if(Q.length>1){c2.globalAlpha=a*.55;c2.strokeStyle='#8fa3c7';c2.lineWidth=1;c2.beginPath();Q.forEach(([x,y],k)=>k?c2.lineTo(x,y):c2.moveTo(x,y));c2.stroke()}
    c2.fillStyle='#fff';Q.forEach(([x,y],k)=>{c2.globalAlpha=a;c2.beginPath();c2.arc(x,y,zsSize(SS[k].t.length)*.55,0,Math.PI*2);c2.fill()});
    const lb=zsName(o.text);
    c2.globalAlpha=a*.9;c2.font=`13px ${ZV.font}`;c2.textAlign='left';c2.textBaseline='top';c2.fillStyle='#9aabcf';
    const ly=Math.max(...Q.map(q=>q[1]))+10,lx=Math.min(...Q.map(q=>q[0]));c2.fillText(lb,lx,ly);
    ZV.zsOld.push({id:o.id,Q});
  });
  /* 선: 쓴 순서대로 (지평선 위 문장은 건너뜀) */
  const drawn=stars.map(x=>({x,p:at(x)}));
  if(drawn.length>1){
    c2.strokeStyle=acc;c2.lineWidth=1.2;
    for(let k=1;k<drawn.length;k++){const A=drawn[k-1].p,B=drawn[k].p;c2.globalAlpha=.5*Math.min(A[2],B[2]);c2.beginPath();c2.moveTo(A[0],A[1]);c2.lineTo(B[0],B[1]);c2.stroke()}
  }
  /* 별 */
  ZV.zsHit=[];
  const rank=drawn.map((d,k)=>k).sort((a,b)=>drawn[b].x.t.length-drawn[a].x.t.length||a-b),bay=[];
  rank.forEach((k,i)=>{bay[k]=i<ZS_GREEK.length?ZS_GREEK[i]:String(i+1)});      // 가장 긴 문장이 α
  const cname=zsName((S[0]&&S[0].t)||'');ZV.zsName=cname;
  drawn.forEach(({x,p},k)=>{
    const r=zsSize(x.t.length),tw=calm?1:.78+.22*Math.sin(now/650+x.s*1.7),hov=ZV.zsHov===x.s,ty=zsType(x.t),col=ZS_COL[ty],al=Math.min(1,p[2]*1.5);
    c2.globalAlpha=al*tw;
    c2.shadowColor=col;c2.shadowBlur=(r*3+(hov?10:0))*D;c2.fillStyle=col;c2.beginPath();c2.arc(p[0],p[1],r+(hov?1.5:0),0,Math.PI*2);c2.fill();
    c2.shadowBlur=0;c2.fillStyle='#fff';c2.globalAlpha=al*tw*.75;c2.beginPath();c2.arc(p[0],p[1],r*.45,0,Math.PI*2);c2.fill();      // 하얀 속
    c2.globalAlpha=al*.85;c2.font=`italic 14px Georgia,'Times New Roman',serif`;c2.textAlign='left';c2.textBaseline='bottom';c2.fillStyle='#8f9bb8';c2.fillText(bay[k],p[0]+r+4,p[1]-r-2);
    ZV.zsHit.push({x:p[0],y:p[1],s:x.s,e:x.e,t:x.t,n:k+1,b:bay[k],ty,col});
  });
  /* 고치는 중인 문장의 자리: 빈 동그라미 */
  if(cur>=0&&cur<S.length-1){const p=pos[cur];c2.globalAlpha=.8;c2.strokeStyle=acc;c2.lineWidth=1.2;c2.beginPath();c2.arc(p[0],p[1],zsSize(S[cur].t.length)+3,0,Math.PI*2);c2.stroke()}
  c2.globalAlpha=1;
  /* 별자리 이름: 별들 아래 가운데 */
  if(drawn.length&&cname){const xs=drawn.map(d=>d.p[0]),ys=drawn.map(d=>d.p[1]);
    c2.font=`15px ${ZV.font}`;c2.textAlign='center';c2.textBaseline='top';c2.fillStyle=acc;c2.globalAlpha=.8;
    c2.fillText(cname,(Math.min(...xs)+Math.max(...xs))/2,Math.min(hz-40,Math.max(...ys)+26));c2.globalAlpha=1}
  zsMeteors(now,S,stars,drawn,t,calm);
  /* 지평선 위: 지금 문장 */
  const C=cur>=0?S[cur]:null,s0=C?C.s:sel,e0=C?Math.max(C.e,sel):sel,wmax=Math.min(W-120,fs*30);
  c2.font=`${fs}px ${ZV.font}`;c2.textBaseline='middle';c2.textAlign='left';c2.fillStyle='#f3f6fc';
  let L=zsWrap(t,s0,e0,fs,wmax),ci=L.findIndex(l=>sel>=l.a&&sel<=l.b);if(ci<0)ci=L.length-1;
  const first=Math.max(0,Math.min(ci-2,L.length-3));L=L.slice(first,first+3);ci-=first;
  const y0=tb-(L.length-1)*lh;
  L.forEach((l,k)=>{
    let w=0;for(let i=l.a;i<l.b;i++)w+=zvMeasure(t[i],fs);
    let x=(W-w)/2;const y=y0+k*lh;
    for(let i=l.a;i<l.b;i++){c2.globalAlpha=zvFade(i,now)*(k<ci?.7:1);if(t[i]!=='\n')c2.fillText(t[i],x,y);
      if(i===sel-1&&k===ci)ZV.zsCx=x+zvMeasure(t[i],fs);x+=zvMeasure(t[i],fs)}
    if(k===ci){let cx=(W-w)/2;for(let i=l.a;i<Math.min(sel,l.b);i++)cx+=zvMeasure(t[i],fs);ZV.cp={x:cx,y,a:0,fs}}
  });
  c2.globalAlpha=1;
  if(!L.length||(L.length===1&&L[0].a===L[0].b))ZV.cp={x:W/2,y:tb,a:0,fs};
  if(!zvBlinkOff(now)){c2.setTransform(D,0,0,D,0,0);c2.fillStyle=acc;c2.fillRect(ZV.cp.x-1,ZV.cp.y-fs*.55,2,fs*1.1)}
  /* 별 말풍선 */
  const hv=ZV.zsHov!=null&&ZV.zsHit.find(x=>x.s===ZV.zsHov);
  if(hv)zsTip(hv,W,acc);
}
function zsTip(hv,W,acc){
  const c2=ZV.ctx,pad=14,tw=300,fs=15;
  c2.font=`${fs}px ${ZV.font}`;
  const lines=[];let line='';
  for(const ch of hv.t.replace(/\s+/g,' ')){if(c2.measureText(line+ch).width>tw){lines.push(line);line=ch;if(lines.length===4)break}else line+=ch}
  if(lines.length<4&&line)lines.push(line);else if(lines.length===4)lines[3]=lines[3].slice(0,-1)+'…';
  const bh=pad*2+20+lines.length*fs*1.6,bw=tw+pad*2;
  let x=hv.x+18,y=hv.y-bh/2;if(x+bw>W-10)x=hv.x-18-bw;y=Math.max(10,y);
  c2.globalAlpha=.94;c2.fillStyle='#0e1426';c2.strokeStyle='#33456b';c2.lineWidth=1;
  c2.beginPath();c2.roundRect?c2.roundRect(x,y,bw,bh,12):c2.rect(x,y,bw,bh);c2.fill();c2.stroke();c2.globalAlpha=1;
  c2.textAlign='left';c2.textBaseline='top';c2.font=`11px ${ZV.font}`;c2.fillStyle='#8fa3c7';
  c2.fillText(`${hv.b} ${ZV.zsName||''} · ${ZS_KIND[hv.ty]} · ${hv.t.length}자 · 누르면 이 문장으로`,x+pad,y+pad);
  c2.font=`${fs}px ${ZV.font}`;c2.fillStyle='#e6ecf7';
  lines.forEach((l,k)=>c2.fillText(l,x+pad,y+pad+20+k*fs*1.6));
}

/* 유성: 별이던 문장이 통째로 사라지면 그 자리에서 긋고 사라짐.
   한 번에 지운 경우(선택해서 지우기 · 잘라내기)는 바로, 끝부터 지워 지평선으로 내린 경우는 다 지웠을 때 */
function zsMeteors(now,S,stars,drawn,t,calm){
  const pos=new Map(drawn.map(d=>[d.x.t,{x:d.p[0],y:d.p[1],t:d.x.t}])),L=t.length,pL=ZV.zsLen===undefined?L:ZV.zsLen,prev=ZV.zsPos;
  ZV.zsLen=L;ZV.zsPos=pos;
  const M=ZV.zsMet||(ZV.zsMet=[]),fire=v=>{if(!calm)M.push({x:v.x,y:v.y,t0:now,a:Math.PI*(.62+Math.random()*.16)})};
  if(prev)for(const [k,v] of prev){
    if(pos.has(k))continue;
    if(t.includes(k)){pos.set(k,v);continue}      // 고르거나 고치느라 지평선에 내려와 있음: 글이 남아 있는 동안 자리를 기억 (그 상태로 지워도 유성)
    if(pL-L>=k.length*.8)fire(v);
    else if(L<pL)ZV.zsFall={...v,L0:pL};      // 끝을 지워 지평선으로 내려옴: 다 지우는지 지켜봄
  }
  const f=ZV.zsFall;
  if(f){if(L>pL)ZV.zsFall=null;else if(L<=f.L0-f.t.length*.8){fire(f);ZV.zsFall=null}}
  if(!M.length)return;
  const c2=ZV.ctx;ZV.zsMet=M.filter(m=>now-m.t0<900);
  for(const m of ZV.zsMet){const u=(now-m.t0)/900,e=1-Math.pow(1-u,2),d=e*320,hx=m.x+Math.cos(m.a)*d,hy=m.y+Math.sin(m.a)*d,tl=Math.min(d,110);
    const tx=hx-Math.cos(m.a)*tl,ty=hy-Math.sin(m.a)*tl,g=c2.createLinearGradient(tx,ty,hx,hy);
    g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(1,`rgba(255,255,255,${(1-u).toFixed(3)})`);
    c2.globalAlpha=1;c2.strokeStyle=g;c2.lineWidth=1.6;c2.beginPath();c2.moveTo(tx,ty);c2.lineTo(hx,hy);c2.stroke()}
}

/* 마우스: 별 위에 올리면 말풍선 · 누르면 그 문장으로 · 지난 별자리를 누르면 그 카드로 */
function zsNear(e){
  if(!ZV||ZV.v!=='star')return null;const r=ZV.cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  let best=null,bd=16;(ZV.zsHit||[]).forEach(s=>{const d=Math.hypot(s.x-x,s.y-y);if(d<bd){bd=d;best={star:s}}});
  if(best)return best;
  for(const o of ZV.zsOld||[])if(o.Q.some(([qx,qy])=>Math.hypot(qx-x,qy-y)<14))return {old:o.id};
  return null;
}
function zsBind(lay){
  lay.addEventListener('pointermove',e=>{if(!ZV||ZV.v!=='star')return;const n=zsNear(e);ZV.zsHov=n&&n.star?n.star.s:null;lay.style.cursor=n?'pointer':''});
  lay.addEventListener('pointerleave',()=>{if(ZV)ZV.zsHov=null});
  lay.addEventListener('click',e=>{
    const n=zsNear(e);if(!n)return;
    if(n.star){const s=n.star;let e=s.e;while(e>s.s&&(ZS_CLOSE.test(ZV.text[e-1])||ZS_END.test(ZV.text[e-1])))e--;      // 마침표 · 닫는 따옴표 앞: 그 문장을 이어서 고침
      ZV.zsHov=null;zvSetSel(e);setTimeout(()=>{if(ZV)ZV.ta.setSelectionRange(e,e)},0);return}
    const i=ZEN.ids.indexOf(n.old);if(i>=0)zenGo(i);
  });
}
