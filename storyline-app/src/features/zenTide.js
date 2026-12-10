/* ============ 집중 모드의 '밀물': 오늘 목표 장수만큼 바닥에서 물이 차오름 ============
   - 위쪽 막대의 🌊 버튼으로 켜고 끔. 한 번 켜면 계속 켜져 있고 목표 장수도 기억 (UIP.zenTide = {on, goal, hit})
   - 셈: 이 작품에서 오늘(자정부터) 만든, 글이 있는 카드 장수 (버린 카드 빼고). 카드를 만든 날짜로 세서 집중 모드를 껐다 켜도 이어지고, 자정에 0부터
   - 물은 어느 보기에서나 바닥에서 차오르고(목표면 화면 거의 가득), 목표에 닿으면 물결이 한 번 크게 일고 알림 (하루 한 번)
   - 넘침: 목표를 넘기면 버튼에 +몇 장, 물결이 높고 빨라지고, 한 장 더 쓸 때마다 위로 찰랑 넘쳐흐름
   같은 버튼에서 '잠수'로 바꿀 수 있음 (UIP.zenTide.kind = 'tide' | 'dive'): 쓴 글자만큼 깊은 바다로 가라앉음 (아래 '잠수') */
const ZTIDE_GOALS=[5,10,20,30],ZDIVE_GOALS=[1000,2000,3000,5000];
const zTideOn=()=>!!(UIP.zenTide&&UIP.zenTide.on);
const zDiveKind=()=>!!(UIP.zenTide&&UIP.zenTide.kind==='dive');
const zDiveGoal=()=>(UIP.zenTide&&UIP.zenTide.dgoal)||2000;
const zTideGoal=()=>(UIP.zenTide&&UIP.zenTide.goal)||10;
const zTideDay=()=>{const d=new Date();return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`};
function zTideCount(){const t0=new Date().setHours(0,0,0,0);return S.cards.filter(c=>!c.discarded&&(c.created||0)>=t0&&(c.text||'').trim()).length}
function zTideSet(o){UIP.zenTide={...(UIP.zenTide||{}),...o};saveUIP();zenTideUpdate();const t=ZEN&&ZEN.el.querySelector('.zta');if(t)t.focus()}
const zTideTitle=()=>zDiveKind()?'잠수 — 오늘 쓴 글자가 목표에 가까워질수록 더 깊은 바다로 가라앉아요':'밀물 — 오늘 쓴 카드가 목표 장수에 가까워질수록 바닥에서 물이 차올라요';
function zenTideBtn(){
  const b=h('button',{class:'ztm ztb','data-pop':'1',title:zTideTitle(),onclick:()=>zenTideMenu(b)},h('span',{class:'zti'},zDiveKind()?'🤿':'🌊'),h('span',{class:'tv'}));
  return b;
}
function zenTideMenu(btn){
  const on=zTideOn(),dive=zDiveKind(),g=dive?zDiveGoal():zTideGoal();
  const kinds=[{title:'모양'},
    {label:'🌊 밀물 — 쓴 카드 장수만큼 물이 차오름',on:on&&!dive,fn:()=>zTideSet({on:true,kind:'tide'})},
    {label:'🤿 잠수 — 쓴 글자만큼 깊은 바다로',on:on&&dive,fn:()=>zTideSet({on:true,kind:'dive'})},'sep'];
  const goals=dive?[{title:on?`잠수 · 오늘 ${zDiveChars().toLocaleString()} / ${g.toLocaleString()}자 · 목표면 심해 1,000m`:'잠수 · 오늘 목표 글자 수'},
      ...ZDIVE_GOALS.map(n=>({label:`${n.toLocaleString()}자`,on:on&&g===n,fn:()=>zTideSet({on:true,dgoal:n})})),
      {label:'직접 입력…',fn:async()=>{const n=parseInt(await askText('오늘 몇 자를 쓸까요? (공백 빼고 · 숫자)',String(g)),10);if(n>0)zTideSet({on:true,dgoal:Math.min(n,200000)})}}]
    :[{title:on?`밀물 · 오늘 ${zTideCount()} / ${g}장`:'밀물 · 오늘 목표 장수'},
      ...ZTIDE_GOALS.map(n=>({label:`${n}장`,on:on&&g===n,fn:()=>zTideSet({on:true,goal:n})})),
      {label:'직접 입력…',fn:async()=>{const n=parseInt(await askText('오늘 몇 장을 쓸까요? (숫자)',String(g)),10);if(n>0)zTideSet({on:true,goal:Math.min(n,500)})}}];
  popMenu(btn,[...kinds,...goals,...(on?['sep',{label:dive?'잠수 끄기':'밀물 끄기',fn:()=>zTideSet({on:false})}]:[])]);
}
/* 물 높이 · 버튼 숫자를 지금 셈에 맞춤. 카드를 쓰거나 지울 때마다 부름 (features/divider.js) */
function zenTideUpdate(){
  if(!ZEN||ZEN.phone||!ZEN.el)return;const el=ZEN.el,on=zTideOn();
  const bt0=el.querySelector('.ztb');if(bt0){bt0.title=zTideTitle();bt0.querySelector('.zti').textContent=zDiveKind()?'🤿':'🌊'}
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
    toast(`🌊 오늘 목표 ${g}장을 채웠어요`);
  }
}

/* ============ 잠수: 오늘 쓴 글자만큼 깊은 바다로 ============
   - 셈: 오늘 만든 카드(밀물과 같음)의 글자 수 (공백 빼고). 쓰는 동안 한 글자마다 조금씩 내려감
   - 목표 글자 수 = 수심 1,000m (심해). 오른쪽 아래에 수심 숫자 하나
   - 깊어질수록: 물빛이 테마 강조색의 밝은 빛 → 강조색 → 어두운 강조색 → 거의 검정, 위에서 내리던 빛줄기가 사라지고 가장자리가 어두워짐
   - 가라앉는 느낌: 물속 부유물이 평소엔 천천히 내려오다가, 글을 쓰면(내려가면) 위로 스쳐 올라감. 쓸 때마다 기포가 올라감
   - 목표를 넘기면 심해: 부유물 몇 개가 강조색으로 빛남 (하루 한 번 알림)
   - 바탕이 어두워지면 글자를 밝은색으로 (#zen.zdeep) · 움직임 줄이기면 색만 바뀜 */
let ZD=null;      // {f, v, n, parts, bubbles, raf, el, ...} 화면을 다시 그려도 이어 감
function zDiveChars(){const t0=new Date().setHours(0,0,0,0);let n=0;for(const c of S.cards)if(!c.discarded&&(c.created||0)>=t0&&c.text)n+=c.text.replace(/\s/g,'').length;return n}
/* 물빛은 테마 강조색(--acc)으로: 얕을 땐 밝고 옅게, 깊을수록 같은 색이 어둡게 가라앉음. [진행률, 흰색을 섞는 양(+) · 어둡게 하는 양(−), 덮는 정도] */
const ZDIVE_STOPS=[[0,.55,.2],[.2,.25,.6],[.45,0,.94],[.7,-.55,1],[1,-.82,1],[1.6,-.93,1]];
function zDiveStops(acc){return ZDIVE_STOPS.map(([f,k,a])=>[f,acc.map(v=>k>=0?v+(255-v)*k:v*(1+k)),a])}
function zDiveColor(f){
  const S0=ZD.stops;if(f<=0)return [S0[0][1],S0[0][2]];
  for(let k=1;k<S0.length;k++){const [f1,c1,a1]=S0[k];if(f<=f1){const [f0,c0,a0]=S0[k-1],u=(f-f0)/(f1-f0);return [c0.map((v,j)=>v+(c1[j]-v)*u),a0+(a1-a0)*u]}}
  return [S0[S0.length-1][1],1];
}
function zenDiveOff(){if(!ZEN)return;const w=ZEN.el.querySelector('.zdive');if(w)w.remove();ZEN.el.classList.remove('zdeep');if(ZD&&ZD.raf){cancelAnimationFrame(ZD.raf);ZD.raf=0}}
function zenDiveUpdate(){
  const el=ZEN.el,n=zDiveChars(),g=zDiveGoal(),tv=el.querySelector('.ztb .tv');
  if(ZD&&ZD.zen!==ZEN){if(ZD.raf)cancelAnimationFrame(ZD.raf);ZD=null}      // 집중 모드를 새로 열 때마다 수면에서 시작해 지금 수심까지 가라앉음
  if(!ZD){const cs=getComputedStyle(el),bgc=document.createElement('canvas').getContext('2d');
    const rgb=(v,d)=>{bgc.fillStyle=d;bgc.fillStyle=v||d;const f=bgc.fillStyle,m=f.match(/[\d.]+/g);return f[0]==='#'?[1,3,5].map(i=>parseInt(f.slice(i,i+2),16)):(m||[0,0,0]).slice(0,3).map(Number)};
    const bg=rgb(cs.getPropertyValue('--bg').trim(),'#ffffff'),acc=rgb(cs.getPropertyValue('--acc').trim(),'#2f5b86');
    ZD={zen:ZEN,f:0,v:0,n,bg,acc,stops:zDiveStops(acc),glow:acc.map(v=>Math.round(v+(255-v)*.6)).join(','),parts:[],bubbles:[],raf:0,deep:false,still:matchMedia('(prefers-reduced-motion: reduce)').matches}}
  const add=n-ZD.n;ZD.n=n;ZD.g=g;
  if(add>0&&!ZD.still)for(let k=0;k<Math.min(3,Math.ceil(add/3));k++)if(Math.random()<.6)ZD.bubbles.push({x:Math.random(),y:1.02+Math.random()*.05,r:1.5+Math.random()*3.5,ph:Math.random()*6,sp:45+Math.random()*35});
  if(tv)tv.textContent=`${Math.round(n/g*1000).toLocaleString()}m`;
  let w=el.querySelector('.zdive');
  if(!w){const bk=el.querySelector('.zbk');if(!bk)return;
    w=h('div',{class:'zdive','aria-hidden':'true'},h('canvas',{}),h('div',{class:'zdepth'}));bk.append(w);
    if(ZD.raf)cancelAnimationFrame(ZD.raf);ZD.el=w;ZD.t=0;ZD.raf=requestAnimationFrame(zDiveLoop)}
  if(n>=g&&UIP.zenTide.dhit!==zTideDay()){UIP.zenTide={...UIP.zenTide,dhit:zTideDay()};saveUIP();toast(`🤿 수심 1,000m — 오늘 목표 ${g.toLocaleString()}자를 채웠어요`)}
}
function zDiveLoop(now){
  const w=ZD&&ZD.el;if(!ZEN||!w||!w.isConnected||!zTideOn()||!zDiveKind()){if(ZD)ZD.raf=0;return}
  ZD.raf=requestAnimationFrame(zDiveLoop);
  const dt=ZD.t?Math.min(80,now-ZD.t)/1000:0;ZD.t=now;
  const cv=w.firstChild,W=cv.clientWidth,H=cv.clientHeight,D=Math.min(2,devicePixelRatio||1);if(!W||!H)return;
  if(cv.width!==Math.round(W*D)||cv.height!==Math.round(H*D)){cv.width=Math.round(W*D);cv.height=Math.round(H*D)}
  const c=cv.getContext('2d');c.setTransform(D,0,0,D,0,0);c.clearRect(0,0,W,H);
  /* 수심: 쓴 만큼 부드럽게 내려감 · 내려가는 빠르기(v)가 가라앉는 느낌을 만듦 */
  const want=ZD.n/ZD.g,f0=ZD.f;ZD.f+=(want-ZD.f)*(1-Math.exp(-dt/.7));if(ZD.still)ZD.f=want;
  const sink=dt?Math.max(0,(ZD.f-f0)/dt):0;ZD.v+=(sink-ZD.v)*(1-Math.exp(-dt/.35));
  const f=Math.max(0,ZD.f),fd=Math.min(f,1);
  /* 물빛: 위는 조금 밝게(빛이 내려옴), 아래는 어둡게 */
  const [col,al]=zDiveColor(f);
  const top=col.map(v=>Math.round(v+(255-v)*.18*(1-fd))),bot=col.map(v=>Math.round(v*.82));
  const gr=c.createLinearGradient(0,0,0,H);gr.addColorStop(0,`rgba(${top},${al})`);gr.addColorStop(1,`rgba(${bot},${al})`);c.fillStyle=gr;c.fillRect(0,0,W,H);
  /* 빛줄기: 얕을 때만, 천천히 흔들림 */
  const ra=Math.max(0,(.55-f)/.55)*.09;
  if(ra>.003){const tt=ZD.still?0:now/1000;c.save();c.globalCompositeOperation='lighter';
    for(let k=0;k<5;k++){const x=W*(.12+k*.2)+Math.sin(tt*.25+k*1.7)*W*.04,sp=W*(.05+.03*Math.sin(k*2.3+tt*.18));
      const lg=c.createLinearGradient(0,0,0,H*.85);lg.addColorStop(0,`rgba(255,255,255,${ra})`);lg.addColorStop(1,'rgba(255,255,255,0)');
      c.fillStyle=lg;c.beginPath();c.moveTo(x-sp*.3,0);c.lineTo(x+sp*.3,0);c.lineTo(x+sp+W*.08,H*.85);c.lineTo(x-sp+W*.08,H*.85);c.closePath();c.fill()}
    c.restore()}
  /* 부유물: 평소엔 천천히 내려오고, 가라앉는 동안은 위로 스쳐 지나감 */
  const P=ZD.parts,NP=Math.round(40+50*fd);while(P.length<NP)P.push({x:Math.random(),y:Math.random(),s:.6+Math.random()*1.6,z:.4+Math.random()*.6,ph:Math.random()*6,glow:Math.random()<.18});
  const vy=(9-ZD.v*H*.9*2.2)/H;      // 화면 높이 비율 / 초 (내려가면 음수 = 위로)
  const deepGlow=Math.max(0,Math.min(1,(f-1)/.5));
  for(const p of P){
    if(!ZD.still){p.y+=vy*p.z*dt;p.x+=Math.sin(now/1000*.6+p.ph)*.004*dt;if(p.y<-.02){p.y=1.02;p.x=Math.random()}else if(p.y>1.02){p.y=-.02;p.x=Math.random()}}
    const x=p.x*W,y=p.y*H,streak=Math.min(12,ZD.v*H*.9*.035*p.z);
    const a=(.12+.32*fd)*p.z;
    if(p.glow&&deepGlow>0){c.fillStyle=`rgba(${ZD.glow},${(.35+.5*Math.abs(Math.sin(now/900+p.ph)))*deepGlow})`;c.shadowColor=`rgba(${ZD.glow},.9)`;c.shadowBlur=8;c.beginPath();c.arc(x,y,p.s*1.3,0,Math.PI*2);c.fill();c.shadowBlur=0;continue}
    c.fillStyle=`rgba(235,245,250,${a})`;
    if(streak>1.5)c.fillRect(x-p.s/2,y,p.s,streak);else{c.beginPath();c.arc(x,y,p.s/2+.3,0,Math.PI*2);c.fill()}
  }
  /* 기포: 쓸 때마다 몇 개, 흔들리며 위로 */
  c.lineWidth=1;
  ZD.bubbles=ZD.bubbles.filter(b=>b.y>-.05);
  for(const b of ZD.bubbles){b.y-=(b.sp/H)*dt;const x=b.x*W+Math.sin(now/300+b.ph)*3,y=b.y*H;
    c.strokeStyle=`rgba(255,255,255,${.22+.2*fd})`;c.beginPath();c.arc(x,y,b.r,0,Math.PI*2);c.stroke();
    c.fillStyle=`rgba(255,255,255,${.25+.2*fd})`;c.beginPath();c.arc(x-b.r*.35,y-b.r*.35,b.r*.28,0,Math.PI*2);c.fill()}
  /* 가장자리 어둠: 깊을수록 */
  const vg=c.createRadialGradient(W/2,H/2,Math.min(W,H)*.35,W/2,H/2,Math.hypot(W,H)/2);vg.addColorStop(0,'rgba(0,0,10,0)');vg.addColorStop(1,`rgba(0,0,10,${.12+.38*fd})`);c.fillStyle=vg;c.fillRect(0,0,W,H);
  /* 수심 숫자 · 어두워지면 글자를 밝게 */
  const m=Math.round(f*1000),dp=w.lastChild,txt=`− ${m.toLocaleString()}m`;if(dp.textContent!==txt)dp.textContent=txt;
  const eff=col.map((v,j)=>v*al+ZD.bg[j]*(1-al)),lum=(.2126*eff[0]+.7152*eff[1]+.0722*eff[2])/255,deep=lum<.42;
  if(deep!==ZD.deep||ZEN.el.classList.contains('zdeep')!==deep){ZD.deep=deep;ZEN.el.classList.toggle('zdeep',deep);if(typeof zvColors==='function'&&ZV){zvColors();if(ZV.spans)ZV.spans.forEach(s=>{s._p=-1})}}
}
