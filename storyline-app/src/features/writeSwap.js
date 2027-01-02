/* ============ 쓰던 글이 도트로 흩어졌다가 다른 글(글 바꿀 때)이나 빈 칸(새 글)이 됨 · « 로 뺀 장면은 점이 되어 기다리는 글로 빨려 듦 ============
   앞 글과 새 글을 작은 점으로 옮겨 그 사이만 그림. 글 칸은 이미 새 글이라 그리는 중에도 바로 쓸 수 있고, 치기 시작하면 그림은 사라짐
   집필실 설정 → 움직임: 모이기(점이 새 글 자리로 옮겨 감) · 밀물(아래에서 차올라 앞 글을 덮고 빠지면 새 글) · 훑기(왼쪽부터 지나간 자리가 새 글) · 끄기 */
const SWAP=[['dot','모이기'],['tide','밀물'],['sweep','훑기'],['none','끄기']];
const SWAP_P=3;      // 점 하나의 간격
const swapBox=()=>document.querySelector('.wrwell,.wrpaper');
function swapShot(box=swapBox(),ta=box&&box.querySelector('.wrta')){      // box 안에 보이는 글을 그대로 옮겨 그림 → {글 그림, 점 자리}
  if(!ta)return null;
  const b=box.getBoundingClientRect(),r=ta.getBoundingClientRect(),cs=getComputedStyle(ta),q=Math.min(2,devicePixelRatio||1),W=Math.ceil(b.width),H=Math.ceil(b.height);
  const cv=h('canvas',{width:W*q,height:H*q}),g=cv.getContext('2d',{willReadFrequently:true}),pts=[];g.scale(q,q);
  const m=h('div',{'aria-hidden':'true',style:`position:fixed;visibility:hidden;left:${r.left}px;top:${r.top}px;width:${r.width}px;box-sizing:border-box;border:0 solid transparent;white-space:pre-wrap;overflow-wrap:break-word`});
  for(const k of ['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing','wordBreak','paddingLeft','paddingRight','paddingTop','borderLeftWidth'])m.style[k]=cs[k];
  m.textContent=(ta.value??ta.textContent).slice(0,3000);document.body.append(m);const t=m.firstChild,R=document.createRange();
  g.font=`${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;g.fillStyle=cs.color;g.textBaseline='middle';
  if(t)for(let i=0;i<t.length;i++){if(/\s/.test(t.data[i]))continue;const n=t.data.codePointAt(i)>65535?2:1;R.setStart(t,i);R.setEnd(t,i+n);const c=R.getBoundingClientRect();if(c.top>Math.min(b.bottom,r.bottom-4))break;if(c.bottom>b.top)g.fillText(t.data.substr(i,n),c.left-b.left,c.top-b.top+c.height/2);i+=n-1}
  m.remove();const d=g.getImageData(0,0,W*q,H*q).data,s=SWAP_P*q|0;
  for(let y=s>>1;y<H*q;y+=s)for(let x=s>>1;x<W*q;x+=s)if(d[(y*W*q+x)*4+3]>110)pts.push([x/q,y/q]);
  return {cv,pts,W,H,q,ink:cs.color,acc:getComputedStyle(box).getPropertyValue('--d-or')};
}
function wrSwap(fn,k){
  if(k==='none'||calmMotion()||document.hidden)return fn();
  const a=swapShot();fn();const b=swapShot();if(a&&b&&a.W===b.W&&(k==='tide'||a.pts.length||b.pts.length))swapPlay(k,a,b);
}
function swapPlay(k,a,b){
  const box=swapBox(),win=box.querySelector('.wrwin,.wrscr'),{W,H,q,ink,acc}=b,cv=h('canvas',{class:'wrswap','aria-hidden':'true',width:W*q,height:H*q}),g=cv.getContext('2d'),T=k==='dot'?680:k==='tide'?900:620,t0=performance.now();
  const sq=!!dotLS().sq,ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2,cut=x=>Math.max(0,Math.min(1,x)),r=SWAP_P*.42;let stop=false;
  const dot=(x,y,z=r)=>{if(sq)g.rect(x-z,y-z,z*2,z*2);else{g.moveTo(x+z,y);g.arc(x,y,z,0,7)}};
  const pic=(s,x,y,w,hh)=>{if(w>0&&hh>0)g.drawImage(s.cv,x*q,y*q,w*q,hh*q,x,y,w,hh)};
  /* 모이기: 앞 글의 점 하나하나가 새 글의 어느 점으로 갈지. 글이 더 길면 나눠지고, 짧으면 합쳐짐 */
  const byX=s=>[...s.pts].sort((p,o)=>p[0]-o[0]||p[1]-o[1]),A=byX(a),B=byX(b),n=Math.min(5000,Math.max(A.length,B.length)),mid=[W/2,H/2];
  const pair=Array.from({length:k==='dot'?n:0},(_,i)=>{const f=A.length?A[i*A.length/n|0]:null,to=B.length?B[i*B.length/n|0]:null,s=f||[mid[0]+(Math.random()-.5)*W,H+8],e=to||[s[0]+(Math.random()-.5)*60,H+8];return [s,e,Math.random()*.22,(Math.random()-.5)*46]});
  const end=()=>{if(stop)return;stop=true;cv.remove();win.style.opacity='';box.removeEventListener('beforeinput',end,true);box.removeEventListener('wheel',end,true)};
  const draw=now=>{
    if(stop)return;if(!cv.isConnected)return end();const t=cut((now-t0)/T);g.setTransform(q,0,0,q,0,0);g.clearRect(0,0,W,H);g.fillStyle=ink;
    if(k==='dot'){
      const was=cut(1-t/.14),is=cut((t-.84)/.16);if(was){g.globalAlpha=was;pic(a,0,0,W,H)}if(is){g.globalAlpha=is;pic(b,0,0,W,H)}
      g.globalAlpha=Math.min(cut(t/.1),1-is);g.beginPath();pair.forEach(([s,e,d,w])=>{const u=ease(cut((t-.14-d)/.5)),arc=Math.sin(u*Math.PI)*w;dot(s[0]+(e[0]-s[0])*u,s[1]+(e[1]-s[1])*u+arc)});g.fill();
    }else if(k==='tide'){
      const up=t<.5,lv=up?ease(t/.5):1-ease((t-.5)/.5),line=x=>H+14-(H+28)*lv+Math.sin(x/46+t*9)*6+Math.sin(x/19-t*13)*2.5,P=W*H>4e5?10:6;
      for(let x=0;x<W;x+=P)pic(up?a:b,x,0,Math.min(P,W-x),Math.max(0,Math.min(H,line(x))));
      g.fillStyle=acc;g.beginPath();for(let x=P/2;x<W;x+=P){const y0=line(x);for(let y=P/2;y<H;y+=P)if(y>y0)dot(x,y,P*(.46-.26*cut((y-y0)/90)))}g.globalAlpha=.9;g.fill();      // 물머리일수록 점이 굵음
    }else{
      const B2=120,x0=-B2+(W+B2*2)*ease(t),near=(s,keep)=>{g.beginPath();s.pts.forEach(([x,y])=>{const u=(x-x0)/B2;if(u>-1&&u<1&&keep(u))dot(x+u*3,y+Math.sin(x*.9+y*.7)*(1-Math.abs(u))*9)});g.fill()};
      pic(b,0,0,cut((x0-B2)/W)*W,H);const l=Math.max(0,x0+B2);pic(a,l,0,W-l,H);near(a,u=>u>0);g.fillStyle=acc;near(b,u=>u<=0&&u>-.35);g.fillStyle=ink;near(b,u=>u<=-.35);
    }
    g.globalAlpha=1;if(t<1)requestAnimationFrame(draw);else end();
  };
  win.style.opacity='0';box.append(cv);box.addEventListener('beforeinput',end,true);box.addEventListener('wheel',end,{capture:true,passive:true});requestAnimationFrame(draw);
}
/* 아래 장면들이 미끄러져 올라오게 */
function wrSlide(fn){
  const top=new Map(wrTas().map(t=>[t.dataset.id,t.getBoundingClientRect().top]));fn();
  wrTas().forEach(t=>{const d=top.get(t.dataset.id)-t.getBoundingClientRect().top;if(Math.abs(d)>1)t.animate([{transform:`translateY(${d}px)`},{transform:'none'}],{duration:320,easing:'cubic-bezier(.23,1,.32,1)'})});
}
/* 지우기: 화면 가득한 도트가 나선 세 줄기로 밀려 들어와 휘감고, 글자를 데리고 가운데로 빠짐. 카드를 지울 때는 그 둘레만
   글은 이미 지워졌고 그림만 남은 것이라, 치기 시작하거나 스크롤하면 바로 비킴 */
function wrSwirl(ids,fn){
  if(UI.mode!=='write'||dotLS().whirl==='off'||calmMotion()||document.hidden)return fn();
  let big=false;const P=ids.slice(0,8).map(id=>{
    const el=[...document.querySelectorAll('.wrta,.wrpk,.wrcard')].find(x=>x.dataset.id===id||x.matches('.wrpk')&&x.closest('.wrcase').dataset.c===id),t=el&&(el.querySelector('.wrl')||el),box=el&&(el.closest('.wrwell,.wrscr,.wrrows,.dblist')||el),s=box&&swapShot(box,t);if(!s||!s.pts.length)return null;
    const b=box.getBoundingClientRect();big=big||el.matches('.wrta');return {...s,pts:s.pts.map(p=>[p[0]+b.left,p[1]+b.top])}}).filter(Boolean);
  wrSlide(fn);if(!P.length)return;
  const W=innerWidth,H=innerHeight,q=Math.min(2,devicePixelRatio||1),cv=h('canvas',{class:'wrsuck','aria-hidden':'true',width:W*q,height:H*q}),g=cv.getContext('2d'),T=big?1700:1100,t0=performance.now(),sq=!!dotLS().sq,all=P.flatMap(p=>p.pts),mid=k=>{let a=Infinity,b=-Infinity;for(const p of all){a=Math.min(a,p[k]);b=Math.max(b,p[k])}return (a+b)/2};
  const cx=mid(0),cy=mid(1),far=big?Math.hypot(Math.max(cx,W-cx),Math.max(cy,H-cy)):Math.max(240,...all.map(p=>Math.hypot(p[0]-cx,p[1]-cy)+60)),G=big?Math.max(12,Math.sqrt(W*H/7500)):10;
  const cut=x=>Math.max(0,Math.min(1,x)),soft=x=>x*x*(3-2*x),arm=d=>5.2*Math.sqrt(d/far),spin=t=>8.5*Math.pow(t,1.35);      // 팔의 휜 정도 · 도는 각도: 바탕과 글자가 같이 씀
  const field=[];for(let y=cy%G;y<H;y+=G)for(let x=cx%G;x<W;x+=G){const d=Math.hypot(x-cx,y-cy);if(d<far)field.push([x,y,d,Math.atan2(y-cy,x-cx)+arm(d)])}
  const A3=Math.PI*2/3,step=Math.max(1,all.length/6000),dots=[];for(let k=0;k<all.length;k+=step){const x=all[k|0][0]-cx,y=all[k|0][1]-cy,R=Math.hypot(x,y),A=Math.atan2(y,x),to=dots.length%3*A3+(Math.random()+Math.random()-1)*.4-A;dots.push([R,A,(to%(Math.PI*2)+Math.PI*3)%(Math.PI*2)-Math.PI,Math.random()*.08])}
  const end=()=>{cv.remove();document.removeEventListener('beforeinput',end,true);document.removeEventListener('wheel',end,true)};
  const draw=now=>{
    if(!cv.isConnected)return end();const t=cut((now-t0)/T),rot=spin(t),dot=(x,y,z)=>{if(sq)g.rect(x-z,y-z,z*2,z*2);else{g.moveTo(x+z,y);g.arc(x,y,z,0,7)}};g.setTransform(q,0,0,q,0,0);g.clearRect(0,0,W,H);
    const from=far*(1.15-1.3*soft(cut(t/.42))),to=far*(1.2-1.2*soft(cut((t-.46)/.54))),edge=far*.16;      // 바깥에서 안으로 차오르고, 다시 바깥부터 가운데로 빠짐
    g.fillStyle=P[0].acc;g.beginPath();for(const [x,y,d,a] of field){const on=cut((d-from)/edge)*cut((to-d)/edge);if(on<=0)continue;const z=G*.47*on*(.16+.84*soft(.5+.5*Math.cos(3*(a-rot))));if(z>.5)dot(x,y,z)}g.fill();
    const mix=soft(cut((t-.08)/.4));g.fillStyle=P[0].ink;g.beginPath();for(const [R,A,w,late] of dots){const u=cut((t-.34-late)/.56);if(u>=1)continue;const d=R*(1-soft(u)),a=A+(w-arm(d)+rot)*mix;dot(cx+Math.cos(a)*d,cy+Math.sin(a)*d,SWAP_P*.42*(1+.4*mix))}g.fill();
    if(t<1)requestAnimationFrame(draw);else end();
  };
  document.querySelectorAll('.wrsuck').forEach(x=>x.remove());document.body.append(cv);document.addEventListener('beforeinput',end,true);document.addEventListener('wheel',end,{capture:true,passive:true});requestAnimationFrame(draw);
}
/* « : 빠지는 장면의 글자가 점이 되어 왼쪽부터 기다리는 글의 제 줄(안 보이면 모래시계 단추 · 폰에서는 화면 왼쪽)로 빨려 들고, 아래 장면들은 미끄러져 올라옴 */
function wrSuck(ids,fn){
  if(dotLS().suck==='off'||calmMotion()||document.hidden)return fn();
  const seen=el=>{const r=el&&el.getBoundingClientRect();return r&&r.width>0&&r.right>0&&r.left<innerWidth?r:null},find=(sel,id)=>[...document.querySelectorAll(sel)].find(x=>x.dataset.id===id);
  const from=ids.slice(0,8).map(id=>{const card=find('.dblane .wrcard',id),el=find('.wrpage .wrta',id)||card&&card.querySelector('.wrl'),box=el&&el.closest('.wrscr,.dblist'),s=box&&swapShot(box,el),b=box&&box.getBoundingClientRect();return s&&s.pts.length?{id,ink:s.ink,acc:s.acc,pts:s.pts.map(p=>[p[0]+b.left,p[1]+b.top])}:null}).filter(Boolean);
  wrSlide(fn);
  if(!from.length)return;
  const W=innerWidth,H=innerHeight,q=Math.min(2,devicePixelRatio||1),cv=h('canvas',{class:'wrsuck','aria-hidden':'true',width:W*q,height:H*q}),g=cv.getContext('2d'),T=780,t0=performance.now(),sq=!!dotLS().sq,r=SWAP_P*.42,each=Math.ceil(4500/from.length),hits=[],dots=[];
  from.forEach(({id,pts})=>{
    const row=find('.wrlist .wrrow,.dbwait .wrcard',id),list=row&&seen(row)&&row.closest('.wrrows,.dblist').getBoundingClientRect(),R=row&&seen(row),inn=R&&R.top<list.bottom-20&&R.bottom>list.top+20,tab=inn?null:document.querySelector('.wrlist .wrtabs [aria-label="기다리는 글"],.dbwait .dwait'),to=inn?R:seen(tab);if(to)hits.push(inn?row:tab);
    const step=Math.max(1,pts.length/each),xs=pts.map(p=>p[0]),lo=Math.min(...xs),wide=Math.max(1,Math.max(...xs)-lo);
    for(let k=0;k<pts.length;k+=step){const [x,y]=pts[k|0],u=(x-lo)/wide;dots.push([x,y,to?to.left+(inn?14+u*Math.min(150,to.width-28):to.width*(.35+Math.random()*.3)):-20,to?to.top+(inn?16+Math.random()*12:to.height*(.35+Math.random()*.3)):y+(Math.random()-.5)*60,u*.34+Math.random()*.08,(Math.random()-.5)*70])}});
  let hit=false;const draw=now=>{
    const t=Math.min(1,(now-t0)/T);g.setTransform(q,0,0,q,0,0);g.clearRect(0,0,W,H);const near=[];
    const put=([x,y,X,Y,d,w],u)=>{const e=u*u*(3-2*u),x1=x+(X-x)*e,y1=y+(Y-y)*e+Math.sin(u*Math.PI)*w,z=r*(1+.3*Math.sin(u*Math.PI));if(sq)g.rect(x1-z,y1-z,z*2,z*2);else{g.moveTo(x1+z,y1);g.arc(x1,y1,z,0,7)}};
    g.fillStyle=from[0].ink;g.beginPath();dots.forEach(p=>{const u=Math.max(0,Math.min(1,(t-p[4])/.56));if(u>=1)return;if(u>.55)near.push([p,u]);else put(p,u)});g.fill();
    g.fillStyle=from[0].acc;g.beginPath();near.forEach(([p,u])=>put(p,u));g.fill();
    if(t>.6&&!hit){hit=true;hits.forEach(x=>x.animate([{scale:1},{scale:1.04},{scale:1}],{duration:280,easing:'ease-out'}))}
    if(t<1&&cv.isConnected)requestAnimationFrame(draw);else cv.remove();
  };
  document.querySelectorAll('.wrsuck').forEach(x=>x.remove());document.body.append(cv);requestAnimationFrame(draw);
}
