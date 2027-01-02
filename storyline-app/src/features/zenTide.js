/* ============ 집중 모드의 '밀물': 오늘 목표 장수만큼 바닥에서 물이 차오름 ============
   - 위쪽 막대의 밀물 버튼으로 켜고 끔. 한 번 켜면 계속 켜져 있고 목표 장수도 기억 (UIP.zenTide = {on, goal, hit})
   - 셈: 이 작품에서 오늘(자정부터) 만든, 글이 있는 카드 장수 (버린 카드 빼고). 카드를 만든 날짜로 세서 집중 모드를 껐다 켜도 이어지고, 자정에 0부터
   - 물은 어느 보기에서나 바닥에서 차오르고(목표면 화면 거의 가득), 목표에 닿으면 물결이 한 번 크게 일고 알림 (하루 한 번)
   - 넘침: 목표를 넘기면 버튼에 +몇 장, 물결이 높고 빨라지고, 한 장 더 쓸 때마다 위로 찰랑 넘쳐흐름
   소용돌이 보기에서는 같은 버튼에서 '잠수'로 바꿀 수 있음 (UIP.zenTide.kind = 'tide' | 'dive'): 이번 세션에 쓴 만큼 블루홀 속으로 (아래 '잠수') */
const ZTIDE_GOALS=[5,10,20,30],ZDIVE_GOALS=[500,1000,2000],ZDIVE_CARD=50,ZDIVE_BOTTOM=200;      // 잠수: 이번 세션 목표(글자) · 새 카드 한 장 = 50자 · 목표 = 바닥 200m
const zTideOn=()=>!!(UIP.zenTide&&UIP.zenTide.on);
const zDiveKind=()=>!!(UIP.zenTide&&UIP.zenTide.kind==='dive')&&typeof zvCurView==='function'&&zvCurView()==='spiral';      // 잠수는 소용돌이 보기에서만 (다른 보기는 늘 밀물)
const zDiveGoal=()=>{const g=UIP.zenTide&&UIP.zenTide.sgoal;return g>0?g:1000};
const zTideGoal=()=>(UIP.zenTide&&UIP.zenTide.goal)||10;
const zTideDay=()=>{const d=new Date();return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`};
function zTideCount(){const t0=new Date().setHours(0,0,0,0);return S.cards.filter(c=>!c.discarded&&(c.created||0)>=t0&&(c.text||'').trim()).length}
function zTideSet(o){UIP.zenTide={...(UIP.zenTide||{}),...o};saveUIP();zenTideUpdate();const t=ZEN&&ZEN.el.querySelector('.zta');if(t)t.focus()}
const zTideTitle=()=>zDiveKind()?'잠수 — 오늘 쓴 글자가 목표에 가까워질수록 블루홀 깊이 들어가요':'밀물 — 오늘 쓴 카드가 목표 장수에 가까워질수록 바닥에서 물이 차올라요';
function zenTideBtn(){
  const b=ib('wave',zDiveKind()?'잠수':'밀물',{pop:true,cls:'ztm ztb',desc:zTideTitle().replace(/^.*? — /,''),fn:()=>zenTideMenu(b)});b.append(h('span',{class:'zti'},zDiveKind()?'잠수':'밀물'),h('span',{class:'tv'}));
  return b;
}
function zenTideMenu(btn){
  const on=zTideOn(),dive=zDiveKind(),g=dive?zDiveGoal():zTideGoal();
  const spiral=typeof zvCurView==='function'&&zvCurView()==='spiral';
  const kinds=!spiral?[]:[{title:'모양 (소용돌이 보기에서만 고를 수 있어요)'},
    {label:'밀물 — 쓴 카드 장수만큼 물이 차오름',on:on&&!dive,fn:()=>zTideSet({on:true,kind:'tide'})},
    {label:'잠수 — 쓴 글자만큼 블루홀 속으로',on:on&&dive,fn:()=>zTideSet({on:true,kind:'dive'})},
    ...(dive?[{title:'보는 방식'},
      {label:'내려다보기 — 해저를 보며 구멍 속으로',on:on&&zDiveView()==='down',fn:()=>zTideSet({on:true,dview:'down'})},
      {label:'올려다보기 — 멀어지는 수면을 보며',on:on&&zDiveView()==='up',fn:()=>zTideSet({on:true,dview:'up'})}]:[]),'sep'];
  const goals=dive?[{title:on?`잠수 · 이번에 ${zDiveProg().toLocaleString()} / ${g.toLocaleString()} · 바닥 ${ZDIVE_BOTTOM}m`:'잠수 · 이번 세션 목표'},{title:`글자 수 + 새 카드 한 장에 ${ZDIVE_CARD}자 · 집중 모드를 열 때마다 수면부터`},
      ...ZDIVE_GOALS.map(n=>({label:`${n.toLocaleString()}자`,on:on&&g===n,fn:()=>zTideSet({on:true,sgoal:n})})),
      {label:'직접 입력…',fn:async()=>{const n=parseInt(await askText('이번에 몇 자를 쓸까요? (공백 빼고 · 새 카드 한 장은 50자로 셈)',String(g)),10);if(n>0)zTideSet({on:true,sgoal:Math.min(n,100000)})}}]
    :[{title:on?`밀물 · 오늘 ${zTideCount()} / ${g}장`:'밀물 · 오늘 목표 장수'},
      ...ZTIDE_GOALS.map(n=>({label:`${n}장`,on:on&&g===n,fn:()=>zTideSet({on:true,goal:n})})),
      {label:'직접 입력…',fn:async()=>{const n=parseInt(await askText('오늘 몇 장을 쓸까요? (숫자)',String(g)),10);if(n>0)zTideSet({on:true,goal:Math.min(n,500)})}}];
  popMenu(btn,[...kinds,...goals,...(on?['sep',{label:dive?'잠수 끄기':'밀물 끄기',fn:()=>zTideSet({on:false})}]:[])]);
}
/* 물 높이 · 버튼 숫자를 지금 셈에 맞춤. 카드를 쓰거나 지울 때마다 부름 (features/divider.js) */
function zenTideUpdate(){
  if(!ZEN||ZEN.phone||!ZEN.el)return;const el=ZEN.el,on=zTideOn();
  const bt0=el.querySelector('.ztb');if(bt0){const n=zDiveKind()?'잠수':'밀물';bt0.dataset.tip=n;bt0.setAttribute('aria-label',n);bt0.dataset.td=zTideTitle().replace(/^.*? — /,'');bt0.querySelector('.zti').textContent=n}
  if(on&&zDiveKind()){const w0=el.querySelector('.ztide');if(w0)w0.remove();bt0&&bt0.classList.remove('over');return zenDiveUpdate()}
  zenDiveOff();
  const tv=el.querySelector('.ztb .tv'),n=on?zTideCount():0,g=zTideGoal();
  if(tv)tv.textContent=on?(n>g?`${g}/${g} +${n-g}`:`${n}/${g}`):'';
  const bt=el.querySelector('.ztb');if(bt)bt.classList.toggle('over',on&&n>g);
  let w=el.querySelector('.ztide');
  if(!on){if(w)w.remove();return}
  if(!w){const bk=el.querySelector('.zbk');if(!bk)return;w=h('div',{class:'ztide','aria-hidden':'true'},h('i',{class:'zwave'}),h('i',{class:'zwave z2'}),h('i',{class:'zspill'}));bk.append(w)}
  const f=Math.min(1,n/g);w.style.setProperty('--tide',f.toFixed(3));w.classList.toggle('full',f>=1);w.classList.toggle('over',n>g);
  const was=ZEN.tideN;ZEN.tideN=n;      // 새 카드마다 화면을 다시 그려서 물 요소도 새로 생김 → 지난 셈은 집중 모드 쪽에
  if(n>g&&was>=g&&n>was){w.classList.remove('spill');void w.offsetWidth;w.classList.add('spill')}      // 목표를 넘긴 뒤 한 장 더: 찰랑 넘침
  if(f>=1&&UIP.zenTide.hit!==zTideDay()){      // 목표에 처음 닿은 순간: 하루 한 번만 알림
    UIP.zenTide={...UIP.zenTide,hit:zTideDay()};saveUIP();
    w.classList.remove('swell');void w.offsetWidth;w.classList.add('swell');
    toast(`오늘 목표 ${g}장을 채웠어요`);
  }
}

/* ============ 잠수: 오늘 쓴 글자만큼 블루홀 속으로 ============
   - 소용돌이 보기에서만 고를 수 있음 (다른 보기에서는 늘 밀물)
   - 셈: 이번 세션(집중 모드를 열고 닫을 때까지)에 늘어난 글자 수 + 새 카드 한 장에 50자. 목표 = 바닥 200m (넘기면 더 깊이). 오른쪽 아래에 수심 숫자 하나
   - 화면 한가운데에 둥근 구멍(블루홀). 구멍 벽은 울퉁불퉁한 고리가 겹겹이 (원근: 먼 고리일수록 작게). 물빛은 테마 강조색: 얕은 곳은 밝게, 깊을수록 어둡게
   - 보는 방식 (UIP.zenTide.dview)
     · 내려다보기('down', 처음 값): 해저를 보며 들어감. 처음엔 위에서 구멍을 내려다보다가, 쓸수록 구멍 속으로. 벽 고리가 바깥으로 밀려나 사라지고 가운데는 늘 어두운 깊이
     · 올려다보기('up'): 수면을 보며 가라앉음. 처음엔 밝은 수면이 화면 가득, 쓸수록 구멍 끝의 빛이 작아지고 흐려져 먼 점 하나로
   - 움직임: 물속 부유물이 3차원으로 떠 있어서, 내려가는 동안 내려다보기면 가운데에서 바깥으로, 올려다보기면 바깥에서 가운데로 스쳐 감.
     쓸 때마다 기포가 수면 쪽으로 올라감. 목표를 넘기면 부유물 몇 개가 강조색으로 빛남 (하루 한 번 알림)
   - 가운데(글이 놓이는 곳) 바탕이 어두우면 글자를 밝게(#zen.zdeep), 밝으면 어둡게(#zen.zlight) · 움직임 줄이기면 움직임 없이 그림만 */
let ZD=null;      // {f, v, n, parts, bubbles, raf, el, ...} 화면을 다시 그려도 이어 감
const ZDH={R:30,S:6,near:2.2,far:170,lens:.2,top:13,surf:3};      // 구멍 반지름(m) · 고리 간격 · 보이는 거리 · 렌즈(화면 반대각선에 곱함) · 내려다보기 처음 높이 · 올려다보기 처음 깊이
const zDiveView=()=>UIP.zenTide&&UIP.zenTide.dview==='up'?'up':'down';
/* 이번 세션(집중 모드를 연 뒤)의 셈: 늘어난 글자 수(features/zenTools.js zenStatIn · 붙여 넣은 글 빼고) + 글이 있는 새 카드 한 장에 50자 */
function zDiveProg(){
  if(!ZEN||!ZEN.st)return 0;let cards=0;
  for(const id of ZEN.made){const c=cardById(id);if(c&&!c.discarded&&(c.text||'').trim())cards++}
  return Math.max(0,ZEN.st.add)+cards*ZDIVE_CARD;
}
/* 물빛 (테마 강조색): 수심(m) → 색. 얕으면 흰색을 섞어 밝게, 깊으면 어둡게. [수심, 흰색 섞기(+) · 어둡게(−)] */
const ZDIVE_STOPS=[[0,.62],[12,.38],[40,.08],[90,-.45],[200,-.8],[320,-.93]];
const ZDIVE_DARK=[[0,-.62],[12,-.68],[40,-.75],[90,-.83],[200,-.92],[320,-.96]];      // 어두운 테마: 물낯부터 짙은 물빛 (눈부시지 않게)
function zDiveColor(m){
  const S0=ZD.stops;if(m<=0)return S0[0][1];
  for(let k=1;k<S0.length;k++){const [m1,c1]=S0[k];if(m<=m1){const [m0,c0]=S0[k-1],u=(m-m0)/(m1-m0);return c0.map((v,j)=>v+(c1[j]-v)*u)}}
  return S0[S0.length-1][1];
}
const zMix=(a,b,k)=>a.map((v,j)=>v+(b[j]-v)*k);
const zRgb=c=>`rgb(${c.map(Math.round)})`;
function zenDiveOff(){if(!ZEN)return;const w=ZEN.el.querySelector('.zdive');if(w)w.remove();ZEN.el.classList.remove('zdeep','zlight');if(ZD&&ZD.raf){cancelAnimationFrame(ZD.raf);ZD.raf=0}}
function zenDiveUpdate(){
  const el=ZEN.el,n=zDiveProg(),g=zDiveGoal(),tv=el.querySelector('.ztb .tv');
  if(ZD&&ZD.zen!==ZEN){if(ZD.raf)cancelAnimationFrame(ZD.raf);ZD=null}      // 집중 모드를 새로 열 때마다 수면에서 시작해 지금 수심까지 가라앉음
  if(!ZD){const cs=getComputedStyle(el),bgc=document.createElement('canvas').getContext('2d');
    const rgb=(v,d)=>{bgc.fillStyle=d;bgc.fillStyle=v||d;const f=bgc.fillStyle,m=f.match(/[\d.]+/g);return f[0]==='#'?[1,3,5].map(i=>parseInt(f.slice(i,i+2),16)):(m||[0,0,0]).slice(0,3).map(Number)};
    const acc=rgb(cs.getPropertyValue('--acc').trim(),'#2f5b86');
    const dark=(([r,g,b])=>.2126*r+.7152*g+.0722*b)(rgb(cs.getPropertyValue('--bg').trim(),'#fff'))<110;
    ZD={zen:ZEN,f:0,v:0,n,acc,stops:(dark?ZDIVE_DARK:ZDIVE_STOPS).map(([m,k])=>[m,acc.map(v=>k>=0?v+(255-v)*k:v*(1+k))]),glow:acc.map(v=>Math.round(v+(255-v)*.6)).join(','),
      parts:[],bubbles:[],raf:0,ink:'',still:matchMedia('(prefers-reduced-motion: reduce)').matches}}
  const add=n-ZD.n;ZD.n=n;ZD.g=g;
  if(add>0&&!ZD.still)for(let k=0;k<Math.min(3,Math.ceil(add/3));k++)if(Math.random()<.6)ZD.bubbles.push({a:Math.random()*Math.PI*2,rf:.1+Math.random()*.6,z:null,r:.05+Math.random()*.1,ph:Math.random()*6,sp:1.6+Math.random()*1.2});
  if(tv)tv.textContent=`${Math.round(n/g*ZDIVE_BOTTOM).toLocaleString()}m`;
  let w=el.querySelector('.zdive');
  if(!w){const bk=el.querySelector('.zbk');if(!bk)return;
    w=h('div',{class:'zdive','aria-hidden':'true'},h('canvas',{}),h('div',{class:'zdepth'}));bk.append(w);
    if(ZD.raf)cancelAnimationFrame(ZD.raf);ZD.el=w;ZD.t=0;ZD.raf=requestAnimationFrame(zDiveLoop)}
  if(n>=g&&!ZEN.diveHit){ZEN.diveHit=true;toast(`🤿 바닥 ${ZDIVE_BOTTOM}m — 이번 목표를 채웠어요`)}      // 세션마다 한 번
}
/* 고리 하나의 울퉁불퉁한 둘레 (고리마다 늘 같은 모양) */
function zDiveRing(c,cx,cy,r,k){
  c.beginPath();
  for(let i=0;i<=48;i++){const a=i/48*Math.PI*2,q=1+.05*Math.sin(a*3+k*1.3)+.03*Math.sin(a*7+k*2.1)+.018*Math.sin(a*13+k*.7);
    const x=cx+Math.cos(a)*r*q,y=cy+Math.sin(a)*r*q;i?c.lineTo(x,y):c.moveTo(x,y)}
  c.closePath();
}
function zDiveLoop(now){
  const w=ZD&&ZD.el;if(!ZEN||!w||!w.isConnected||!zTideOn()||!zDiveKind()){if(ZD)ZD.raf=0;return}
  ZD.raf=requestAnimationFrame(zDiveLoop);
  const dt=ZD.t?Math.min(80,now-ZD.t)/1000:0;ZD.t=now;
  const cv=w.firstChild,W=cv.clientWidth,H=cv.clientHeight,D=Math.min(2,devicePixelRatio||1);if(!W||!H)return;
  if(cv.width!==Math.round(W*D)||cv.height!==Math.round(H*D)){cv.width=Math.round(W*D);cv.height=Math.round(H*D)}
  const c=cv.getContext('2d');c.setTransform(D,0,0,D,0,0);
  /* 수심: 쓴 만큼 부드럽게 내려감 · 내려가는 빠르기(v, m/초) */
  const want=ZD.n/ZD.g,f0=ZD.f;ZD.f+=(want-ZD.f)*(1-Math.exp(-dt/.7));if(ZD.still)ZD.f=want;
  const sink=dt?(ZD.f-f0)*ZDIVE_BOTTOM/dt:0;ZD.v+=(sink-ZD.v)*(1-Math.exp(-dt/.35));
  const up=zDiveView()==='up',M=Math.max(0,ZD.f)*ZDIVE_BOTTOM,Z=up?ZDH.surf+M:M-ZDH.top;      // Z: 눈의 수심(m) · 내려다보기는 처음에 수면 위에서
  const cx=W/2,cy=H/2,RS=Math.hypot(W,H)/2,F=RS*ZDH.lens,proj=d=>ZDH.R*F/d,cr=Math.min(W,H)*.16;
  const ok=k=>Math.sin(k*.9)*.06,sx=(k,r)=>cx+ok(k)*r,sy=(k,r)=>cy+ok(k+7)*r*.8;      // 고리마다 조금씩 어긋나 굽은 동굴처럼
  const rock=zMat('cave'),wall=(k,r,al)=>{      // 방금 그린 고리 안에 바위의 굴곡 (고리마다 돌려서 같은 무늬가 안 보이게)
    if(!rock||r<5)return;c.save();c.clip();c.translate(sx(k,r),sy(k,r));c.rotate(k*2.4);c.globalAlpha=al;c.drawImage(rock,-r*1.12,-r*1.12,r*2.24,r*2.24);c.restore()};
  let mid=null;      // 글이 놓이는 가운데의 바탕색
  const fill=(col,cover)=>{c.fillStyle=zRgb(col);c.fill();if(cover)mid=col};
  if(!up){
    /* 내려다보기: 구멍 밖(수면의 얕은 바다) → 가까운 고리부터 먼 고리까지 (먼 고리일수록 작고 어두움) */
    const fog=d=>1-Math.exp(-d/70),dark=zMix(zDiveColor(M+ZDH.far),[0,0,0],.55);
    const base=Z<0?zDiveColor(0):zMix(zDiveColor(Z),dark,fog(ZDH.near));      // 바탕: 수면 위면 얕은 바다, 구멍 속이면 바로 옆 벽 (고리 사이로 밝은 바다가 비치지 않게)
    c.fillStyle=zRgb(base);c.fillRect(0,0,W,H);mid=base;
    const k0=Math.max(0,Math.ceil((Z+ZDH.near)/ZDH.S)),k1=Math.floor((Z+ZDH.far)/ZDH.S);
    for(let k=k0;k<=k1;k++){const z=k*ZDH.S,d=z-Z,r=proj(d);if(r<1.5)break;
      const col=zMix(zDiveColor(z),dark,fog(d));zDiveRing(c,sx(k,r),sy(k,r),r,k);fill(col,r>cr);wall(k,r,.3*(1-fog(d)*.5))}
    c.fillStyle=zRgb(dark);c.beginPath();c.arc(cx,cy,Math.max(1.5,proj(ZDH.far)),0,Math.PI*2);c.fill();
  }else{
    /* 올려다보기: 가까운(깊은) 벽부터 위쪽 고리 → 마지막에 구멍 끝의 밝은 수면 */
    const k0=Math.floor((Z-ZDH.near)/ZDH.S),base=zDiveColor((k0+1)*ZDH.S-ZDH.S/2);      // 바탕: 바로 옆(한 칸 더 가까운) 벽 색. 어두운 바탕이면 가까운 고리가 작아질 때 구석이 어두워졌다가 다음 고리에 다시 밝아짐
    c.fillStyle=zRgb(base);c.fillRect(0,0,W,H);mid=base;c.beginPath();c.rect(0,0,W,H);wall(k0+1,proj(ZDH.near),.18);
    for(let k=k0;k>=1;k--){const z=k*ZDH.S,d=Z-z,r=proj(d);if(r<2)break;
      const col=zDiveColor(z-ZDH.S/2);zDiveRing(c,sx(k,r),sy(k,r),r,k);fill(col,r>cr);wall(k,r,.18)}
    const ro=proj(Math.max(.5,Z)),sky=zMix(zDiveColor(0),[255,255,255],.55),fade=Math.exp(-M/120);
    const halo=Math.max(ro*2.6,RS*.05);      // 수면 빛: 멀어질수록 작고 흐려짐
    const hg=c.createRadialGradient(cx,cy,ro*.6,cx,cy,halo);hg.addColorStop(0,`rgba(${sky.map(Math.round)},${(.55*fade+.12).toFixed(3)})`);hg.addColorStop(1,`rgba(${sky.map(Math.round)},0)`);
    c.fillStyle=hg;c.beginPath();c.arc(cx,cy,halo,0,Math.PI*2);c.fill();
    const lit=zMix(zDiveColor(Z),sky,.35+.65*fade);zDiveRing(c,sx(0,ro),sy(0,ro),ro,0);fill(lit,ro>cr);
  }
  /* 부유물 (3차원): 눈에서 거리 d 에 떠 있다가 지나가면 반대쪽에서 다시 */
  const P=ZD.parts,NP=70,deepGlow=Math.max(0,Math.min(1,(ZD.f-1)/.5)),spawn=(p,init)=>{p.a=Math.random()*Math.PI*2;p.rf=.12+Math.random()*.85;p.s=.6+Math.random()*1.5;p.ph=Math.random()*6;p.glow=Math.random()<.18;
    const dmin=ZDH.near+.5,dmax=up?Math.max(dmin+1,Math.min(ZDH.far,Z)):ZDH.far;
    const d=init?dmin+Math.random()*(dmax-dmin):(up?dmin+Math.random()*3:dmax-Math.random()*20);p.z=up?Z-d:Z+d};
  while(P.length<NP){const p={};spawn(p,true);P.push(p)}
  const vz=ZD.v;      // m/초 (내려가는 빠르기)
  for(const p of P){
    if(!ZD.still)p.z+=.25*dt;      // 평소엔 천천히 가라앉는 바다눈
    let d=up?Z-p.z:p.z-Z;if(d<ZDH.near||d>(up?Math.min(ZDH.far,Math.max(ZDH.near+1,Z)):ZDH.far)+.5){spawn(p,false);d=up?Z-p.z:p.z-Z}
    const r=p.rf*proj(d),x=cx+Math.cos(p.a)*r,y=cy+Math.sin(p.a)*r;if(r>RS*1.2)continue;
    const near=Math.min(1,ZDH.R*.35/d),sz=p.s*(.5+near*1.6);
    if(p.glow&&deepGlow>0){c.fillStyle=`rgba(${ZD.glow},${((.35+.5*Math.abs(Math.sin(now/900+p.ph)))*deepGlow).toFixed(3)})`;c.shadowColor=`rgba(${ZD.glow},.9)`;c.shadowBlur=8;c.beginPath();c.arc(x,y,sz,0,Math.PI*2);c.fill();c.shadowBlur=0;continue}
    const al=(.15+.5*near)*(up?1:Math.exp(-d/90));c.fillStyle=c.strokeStyle=`rgba(235,245,250,${al.toFixed(3)})`;
    const st=Math.min(10,r/d*vz*.06);      // 움직이는 동안 지나가는 쪽으로 길게
    if(st>1){c.lineWidth=sz;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(p.a)*st*(up?-1:1),y+Math.sin(p.a)*st*(up?-1:1));c.stroke()}
    else{c.beginPath();c.arc(x,y,sz/2+.3,0,Math.PI*2);c.fill()}
  }
  /* 기포: 쓸 때마다 몇 개, 흔들리며 수면 쪽으로 (내려다보기면 다가와 커지며 지나가고, 올려다보기면 빛 쪽으로 작아지며 멀어짐) */
  c.lineWidth=1;
  ZD.bubbles=ZD.bubbles.filter(b=>{
    if(b.z===null)b.z=up?Z-(ZDH.near+1+Math.random()*2):Z+10+Math.random()*12;
    b.z-=b.sp*dt;const d=up?Z-b.z:b.z-Z;if(d<ZDH.near||d>ZDH.far||b.z<0)return false;
    const k=proj(d),x=cx+Math.cos(b.a)*b.rf*k+Math.sin(now/300+b.ph)*3,y=cy+Math.sin(b.a)*b.rf*k,rr=Math.max(.8,b.r*k*.12);
    c.strokeStyle='rgba(255,255,255,.35)';c.beginPath();c.arc(x,y,rr,0,Math.PI*2);c.stroke();
    c.fillStyle='rgba(255,255,255,.4)';c.beginPath();c.arc(x-rr*.35,y-rr*.35,rr*.28,0,Math.PI*2);c.fill();return true});
  /* 수심 숫자 · 가운데 바탕에 맞춰 글자색 (조금 겹치게 바꿔 깜빡이지 않게) */
  const txt=`− ${Math.round(M).toLocaleString()}m`,dp=w.lastChild;if(dp.textContent!==txt)dp.textContent=txt;
  const lum=(.2126*mid[0]+.7152*mid[1]+.0722*mid[2])/255,ink=ZD.ink==='zdeep'?(lum>.56?'zlight':'zdeep'):ZD.ink==='zlight'?(lum<.44?'zdeep':'zlight'):(lum<.5?'zdeep':'zlight');
  if(ink!==ZD.ink||!ZEN.el.classList.contains(ink)){ZD.ink=ink;ZEN.el.classList.toggle('zdeep',ink==='zdeep');ZEN.el.classList.toggle('zlight',ink==='zlight');
    if(typeof zvColors==='function'&&ZV){zvColors();if(ZV.spans)ZV.spans.forEach(s=>{s._p=-1})}}
}
