/* ============ 타자기 보기의 기계: 레일 위 캡슐이 글자를 따라 움직이고, 칠 때마다 활자가 올라와 찍힘 ============
   zenView.js 의 zvTypewriter 가 부름. 종이 결 · 고르지 않은 잉크 · 조명 · 소리도 여기서.
   캡슐의 불 셋: 치는 중 · 조명 켬 · 소리 켬. 캡슐을 누를 때마다 조명이 은은하게 → 보통 → 밝게 → 끔 */
const ZR_LAMP=[[0,'끄기'],[.26,'은은하게'],[.45,'보통'],[.68,'밝게']],ZR_BEAM={.26:[.8,.12],.45:[1,.2],.68:[1.25,.32]},      // 둘레 어둡기 : [빛이 닿는 거리, 빛깔 세기]
  ZR_SND=[[0,'끄기'],[.25,'작게'],[.6,'보통']];
const zrPick=(k,L,d)=>{const v=UIP.zenRig&&UIP.zenRig[k];return L.some(x=>x[0]===v)?v:d};
const zrOn=()=>!(UIP.zenRig&&UIP.zenRig.off),zrLamp=()=>zrOn()?zrPick('lamp',ZR_LAMP,0):0,zrSnd=()=>zrOn()?zrPick('snd',ZR_SND,0):0;
const zrWarm=()=>Math.max(2700,Math.min(6500,+(UIP.zenRig&&UIP.zenRig.k)||3000));      // 색온도(K): 전구 2700 ~ 한낮 6500
const zrTint=()=>{const P=[[2700,255,196,118],[3000,255,212,148],[4500,255,238,216],[6500,208,226,255]],k=zrWarm(),i=P.findIndex((p,j)=>j&&k<=p[0]),a=P[i-1],b=P[i],t=(k-a[0])/(b[0]-a[0]);return [1,2,3].map(j=>Math.round(a[j]+(b[j]-a[j])*t))};
const zrMark=v=>ZEN.el.classList.toggle('zlamp',v==='type'&&zrLamp()>0);      // 조명을 켜면 둘레가 어두워서 위쪽 단추를 밝은 글자로 (zen.css)
function zrSet(o){UIP.zenRig={...(UIP.zenRig||{}),...o};saveUIP();if(ZEN)zrMark(zvCurView())}
const zrRand=i=>{const r=Math.sin(i*78.233+4.1)*43758.5453;return r-Math.floor(r)};
const zrMix=(a,b,k)=>`rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*k))})`;

/* 종이: 잔결과 티를 한 번만 그려 이어 붙임. 줄이 올라가면 종이도 함께 올라감 */
let ZR_PAPER=null;
function zrPaper(W,H,up){
  const c=ZV.ctx,D=ZV.dpr,key=ZV.rgb+'|'+D;
  if(!ZR_PAPER||ZR_PAPER.key!==key){
    const n=680,t=document.createElement('canvas');t.width=t.height=n*D;const x=t.getContext('2d');x.scale(D,D);x.fillStyle=x.strokeStyle=`rgb(${ZV.rgb})`;x.lineCap='round';
    for(let i=0;i<12000;i++){x.globalAlpha=.012+zrRand(i)*.035;x.fillRect(zrRand(i+.1)*n,zrRand(i+.2)*n,1,1)}
    for(let i=0;i<105;i++){const px=6+zrRand(i+.3)*(n-12),py=6+zrRand(i+.4)*(n-12),a=zrRand(i+.5)*6.3,l=.4+zrRand(i+.6)*2.4;x.globalAlpha=.1+zrRand(i+.7)*.22;x.lineWidth=.6+zrRand(i+.8)*.7;x.beginPath();x.moveTo(px,py);x.lineTo(px+Math.cos(a)*l,py+Math.sin(a)*l);x.stroke()}
    ZR_PAPER={key,n:n*D,t};
  }
  const P=ZR_PAPER,off=-(((up*D)%P.n)+P.n)%P.n;c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;
  for(let y=off;y<H*D;y+=P.n)for(let x=0;x<W*D;x+=P.n)c.drawImage(P.t,x,Math.round(y));
}

/* 조명: 캡슐에서 위로 퍼지는 빛만 남기고 나머지를 어둡게 (작게 그려 늘려서 가장자리가 부드러움) */
function zrLight(W,H,x,y,fs){
  const lv=zrLamp(),q=4,w=Math.ceil(W/q),hh=Math.ceil(H/q);if(!lv)return;
  const L=ZV.lamp||(ZV.lamp=[0,1].map(()=>document.createElement('canvas').getContext('2d')));
  L.forEach(c=>{if(c.canvas.width!==w||c.canvas.height!==hh){c.canvas.width=w;c.canvas.height=hh}c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-over';c.clearRect(0,0,w,hh);c.setTransform(1/q,0,0,1/q,0,0)});
  const [far,pw]=ZR_BEAM[lv],[m,s]=L,R=Math.max(fs*15,Math.min(W*.45,H*.75))*far,g=m.createRadialGradient(x,y,0,x,y,R),on=a=>`rgba(255,255,255,${a})`;
  for(let i=0;i<=10;i++)g.addColorStop(i/10,on(.5+.5*Math.cos(Math.PI*i/10)));m.fillStyle=g;m.fillRect(0,0,W,H);
  const k=m.createConicGradient(-Math.PI/2,x,y);for(let i=0;i<=8;i++){const a=on(.5+.5*Math.cos(Math.PI*i/8)),p=.1+.165*i/8;k.addColorStop(p,a);k.addColorStop(1-p,a)}
  m.globalCompositeOperation='destination-in';m.fillStyle=k;m.fillRect(0,0,W,H);
  s.fillStyle=`rgba(20,18,15,${lv})`;s.fillRect(0,0,w*q,hh*q);s.setTransform(1,0,0,1,0,0);s.globalCompositeOperation='destination-out';s.drawImage(m.canvas,0,0);
  m.setTransform(1,0,0,1,0,0);m.globalCompositeOperation='source-in';m.fillStyle=`rgb(${zrTint()})`;m.fillRect(0,0,w,hh);
  const c=ZV.ctx,D=ZV.dpr;c.setTransform(D,0,0,D,0,0);c.globalAlpha=1;c.drawImage(s.canvas,0,0,w*q,hh*q);
  c.globalAlpha=pw;if(ZV.darkBg)c.globalCompositeOperation='screen';c.drawImage(m.canvas,0,0,w*q,hh*q);c.globalCompositeOperation='source-over';c.globalAlpha=1;
}

/* 레일 · 캡슐 · 활자. x 커서 자리 · yc 쓰는 줄 · xa~xb 레일 · away 둘러보는 중(쓰는 줄이 그 자리에 없음) */
function zrDraw(now,W,H,x,yc,xa,xb,fs,away,up0){
  const c=ZV.ctx,D=ZV.dpr,calm=matchMedia('(prefers-reduced-motion: reduce)').matches;if(calm)ZV.mx=x;
  const mx=zvEase('mx',x,.34),yr=yc+fs*1.72,cw=fs*3.3,ch=fs*1.1,rh=fs*.42,dark=ZV.darkBg||zrLamp()>0;
  zrLight(W,H,mx,yr-ch*.5,fs);if(zrLamp()&&zvTypeBg()==='paper'){zrPaper(W,H,up0);c.setTransform(D,0,0,D,0,0)}      // 종이 결을 빛 위에 그려 빛의 층이 띠처럼 보이지 않게
  const t=(now-(ZV.hitT||-1e6))/130,up=calm||away||t>=1?0:Math.sin(Math.PI*Math.min(1,t*.75+.25));
  const box=(l,tp,w,h,r)=>{c.beginPath();c.roundRect(l,tp,w,h,r)},bar=(tp,h,cs)=>{const g=c.createLinearGradient(0,tp,0,tp+h);cs.forEach(([p,v])=>g.addColorStop(p,v));return g};
  const metal=ZV.darkBg?[[0,'#565a61'],[.3,'#7a7f88'],[1,'#33363b']]:[[0,'#1d1f23'],[.3,'#565b63'],[1,'#17181b']];
  c.setTransform(D,0,0,D,0,0);c.globalAlpha=1;
  c.shadowColor='rgba(0,0,0,.28)';c.shadowBlur=fs*.35*D;c.shadowOffsetY=fs*.14*D;
  c.fillStyle=bar(yr-rh/2,rh,metal);box(xa,yr-rh/2,xb-xa,rh,rh*.2);c.fill();
  for(const e of [xa,xb-fs*.4]){c.fillStyle=metal[2][1];box(e,yr-rh*.72,fs*.4,rh*1.44,fs*.08);c.fill()}
  c.shadowBlur=0;c.shadowOffsetY=0;
  const top=yr-ch/2,hy=yc+fs*(.84-.3*up);      // 활자: 쉬는 자리에서 글자 밑동까지 올라옴
  if(!away){c.fillStyle=metal[2][1];c.fillRect(mx-fs*.06,hy,fs*.12,top-hy+fs*.1);c.fillStyle=bar(hy,fs*.14,metal);box(mx-fs*.36,hy,fs*.72,fs*.14,fs*.03);c.fill()}
  c.shadowColor='rgba(0,0,0,.34)';c.shadowBlur=fs*.5*D;c.shadowOffsetY=fs*.2*D;
  c.fillStyle=bar(top,ch,dark?[[0,'#66645f'],[.25,'#504e4a'],[1,'#3a3936']]:[[0,'#ffffff'],[.3,zrMix(ZV.bgA,[255,255,255],.45)],[1,zrMix(ZV.bgA,ZV.inkA,.12)]]);box(mx-cw/2,top,cw,ch,ch/2);c.fill();
  c.shadowBlur=0;c.shadowOffsetY=0;c.shadowColor='transparent';
  [now-(ZV.hitT||-1e6)<700,zrLamp()>0,zrSnd()>0].forEach((on,i)=>{c.beginPath();c.arc(mx-cw/2+fs*(.55+i*.38),yr,fs*.1,0,Math.PI*2);c.fillStyle=on?(dark?(i===1?`rgba(${zrTint()},${[.5,.75,1][ZR_LAMP.findIndex(v=>v[0]===zrLamp())-1]})`:'#ffb35c'):ZV.acc):dark?'#242321':zrMix(ZV.bgA,ZV.inkA,.42);c.fill()});
  ZV.cap=[mx-cw/2,top,cw,ch];
}
const zrHit=(x,y)=>{const b=ZV&&ZV.v==='type'&&zrOn()&&ZV.cap;return !!b&&x>=b[0]&&x<=b[0]+b[2]&&y>=b[1]-8&&y<=b[1]+b[3]+8};
function zrToggleLamp(){zrSet({lamp:ZR_LAMP[(ZR_LAMP.findIndex(x=>x[0]===zrLamp())+1)%ZR_LAMP.length][0]});if(ZEN.setOpen)zenSetToggle(true)}

/* 소리: 짧고 둥근 '톡' + 낮은 '툭'. Enter 는 캐리지가 돌아가는 두 번, 지울 때는 더 낮고 작은 '툭'. 소리 파일 없이 그 자리에서 만듦 */
let ZR_AC=null,ZR_NOISE=null,ZR_ER=0;
function zrTick(at,vol,hz,low=150){
  const A=ZR_AC,s=A.createBufferSource(),f=A.createBiquadFilter(),g=A.createGain(),o=A.createOscillator(),og=A.createGain(),env=(p,v,d)=>{p.setValueAtTime(.0001,at);p.exponentialRampToValueAtTime(v,at+.003);p.exponentialRampToValueAtTime(.0001,at+d)};      // 0.003초에 걸쳐 커져서 귀를 찌르지 않음
  s.buffer=ZR_NOISE;f.type='bandpass';f.frequency.value=hz;f.Q.value=.9;env(g.gain,vol*.5,.04);s.connect(f);f.connect(g);g.connect(A.destination);s.start(at);s.stop(at+.05);
  o.frequency.value=low;env(og.gain,vol*.26,.045);o.connect(og);og.connect(A.destination);o.start(at);o.stop(at+.05);
}
function zrPlay(fn){
  const v=zrSnd();if(!v)return;
  try{
    if(!ZR_AC){ZR_AC=new (window.AudioContext||window.webkitAudioContext)();const b=ZR_NOISE=ZR_AC.createBuffer(1,ZR_AC.sampleRate*.05|0,ZR_AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
    if(ZR_AC.state==='suspended')ZR_AC.resume();
    fn(ZR_AC.currentTime,v);
  }catch(e){}      // 소리를 못 내는 기기에서도 쓰기는 그대로
}
function zrStrike(ch){      // 글자를 친 순간 (zvInput)
  if(!zrOn())return;ZV.hitT=performance.now();
  zrPlay((t,v)=>{if(ch==='\n'){zrTick(t,v*.7,800);zrTick(t+.09,v,1100)}else zrTick(t,v*(ch===' '?.55:.85+Math.random()*.15),ch===' '?900:1350+Math.random()*450)});
}
function zrErase(){      // 지운 순간. 꾹 눌러 잇따라 지울 때는 띄엄띄엄
  const now=performance.now();if(!zrOn()||now-ZR_ER<70)return;ZR_ER=now;zrPlay((t,v)=>zrTick(t,v*.6,480,105));
}
/* 설정 줄 (zvOpts) */
function zrOpts(seg){
  const again=()=>{if(ZEN&&ZEN.setOpen)zenSetToggle(true)};
  return [seg('타자기',[[true,'보이기'],[false,'숨기기']],zrOn(),k=>{zrSet({off:!k});again()}),
    ...(zrOn()?[seg('조명',ZR_LAMP,zrLamp(),k=>{zrSet({lamp:k});again()}),
      ...(zrLamp()?[{title:'빛깔',node:h('input',{type:'range',min:2700,max:6500,step:100,value:zrWarm(),'aria-label':'조명 색온도','aria-valuetext':zrWarm()+'K',title:'왼쪽은 노란 전구빛, 오른쪽은 푸른 한낮빛',class:'zwarm',oninput:e=>{zrSet({k:+e.target.value});e.target.setAttribute('aria-valuetext',e.target.value+'K')}})}]:[]),
      seg('치는 소리',ZR_SND,zrSnd(),k=>{zrSet({snd:k});if(k&&ZV)zrStrike('가')})]:[])];
}
