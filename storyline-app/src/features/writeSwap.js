/* ============ 쓰던 글이 도트로 흩어졌다가 다른 글(글 바꿀 때)이나 빈 칸(새 글)이 됨 · « 로 뺀 장면은 점이 되어 기다리는 글로 빨려 듦 ============
   앞 글과 새 글을 작은 점으로 옮겨 그 사이만 그림. 글 칸은 이미 새 글이라 그리는 중에도 바로 쓸 수 있고, 치기 시작하면 그림은 사라짐
   집필실 설정 → 움직임: 모이기(점이 새 글 자리로 옮겨 감) · 밀물(아래에서 차올라 앞 글을 덮고 빠지면 새 글) · 훑기(왼쪽부터 지나간 자리가 새 글) · 끄기 */
const SWAP=[['dot','모이기'],['tide','밀물'],['sweep','훑기'],['none','끄기']];
const SWAP_P=3;      // 점 하나의 간격
/* 아이패드에서 끊기지 않게: 점 수천 개는 그래픽 칩이 한 번에 찍음(WebGL · 그래픽 칩을 못 쓰는 곳에서는 캔버스에 한 길로) · 글 그림은 그리기 좋은 캔버스로 옮겨 둠
   · 시계는 첫 장이 나온 뒤부터 가고, 한 장이 늦어도 그만큼 건너뛰지 않음 */
const SWAP_MAX=9000;
function swapDots(W,H,q,sq,cls,colors){      // {el 점만 그리는 캔버스(없으면 null), put(색 번호,x,y,반지름,진하기), flush(g), end()}
  const el=h('canvas',{class:cls,'aria-hidden':'true',width:W*q,height:H*q}),gl=el.getContext('webgl',{premultipliedAlpha:true,antialias:false,depth:false,failIfMajorPerformanceCaveat:true});
  const c1=h('canvas',{width:1,height:1}).getContext('2d',{willReadFrequently:true}),rgb=colors.map(c=>{c1.fillStyle=c;c1.fillRect(0,0,1,1);return [...c1.getImageData(0,0,1,1).data].map(x=>x/255)}),buf=new Float32Array(SWAP_MAX*5);let n=0;
  if(gl){
    const pr=gl.createProgram();
    for(const [t,src] of [[gl.VERTEX_SHADER,'attribute vec3 p;attribute vec2 k;uniform vec3 s;varying vec2 v;varying float r;void main(){gl_Position=vec4(p.x/s.x*2.-1.,1.-p.y/s.y*2.,0.,1.);r=p.z*s.z;gl_PointSize=r*2.+2.;v=k;}'],
      [gl.FRAGMENT_SHADER,`precision mediump float;varying vec2 v;varying float r;uniform vec3 c[${colors.length}];void main(){vec2 d=(gl_PointCoord-.5)*(r*2.+2.);float e=${sq?'max(abs(d.x),abs(d.y))':'length(d)'},a=clamp(r+.5-e,0.,1.)*v.y;vec3 o=c[0];${colors.slice(1).map((_,i)=>`if(v.x>${i}.5)o=c[${i+1}];`).join('')}gl_FragColor=vec4(o*a,a);}`]]){const x=gl.createShader(t);gl.shaderSource(x,src);gl.compileShader(x);gl.attachShader(pr,x)}
    gl.linkProgram(pr);
    if(gl.getProgramParameter(pr,gl.LINK_STATUS)){
      gl.useProgram(pr);gl.viewport(0,0,el.width,el.height);gl.uniform3f(gl.getUniformLocation(pr,'s'),W,H,q);gl.uniform3fv(gl.getUniformLocation(pr,'c'),rgb.flatMap(c=>c.slice(0,3)));
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,buf.byteLength,gl.DYNAMIC_DRAW);const P=gl.getAttribLocation(pr,'p'),K=gl.getAttribLocation(pr,'k');
      gl.enableVertexAttribArray(P);gl.vertexAttribPointer(P,3,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(K);gl.vertexAttribPointer(K,2,gl.FLOAT,false,20,12);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      return {el,put(c,x,y,z,a=1){if(n>=SWAP_MAX)return;const i=n++*5;buf[i]=x;buf[i+1]=y;buf[i+2]=z;buf[i+3]=c;buf[i+4]=a},
        flush(){gl.clear(gl.COLOR_BUFFER_BIT);if(n){gl.bufferSubData(gl.ARRAY_BUFFER,0,buf.subarray(0,n*5));gl.drawArrays(gl.POINTS,0,n)}n=0},
        end(){el.remove();const x=gl.getExtension('WEBGL_lose_context');if(x)x.loseContext()}};
    }
  }
  let L=new Map();
  return {el:null,put(c,x,y,z,a=1){const k=c+'|'+a;if(!L.has(k))L.set(k,[]);L.get(k).push(x,y,z)},
    flush(g){L.forEach((v,k)=>{const [c,a]=k.split('|');g.globalAlpha=+a;g.fillStyle=colors[c];g.beginPath();for(let i=0;i<v.length;i+=3)swapDot(g,v[i],v[i+1],v[i+2],sq);g.fill()});g.globalAlpha=1;L=new Map()},end(){}};
}
function swapDot(g,x,y,z,sq){if(sq)g.rect(x-z,y-z,z*2,z*2);else{g.moveTo(x+z,y);g.arc(x,y,z,0,7)}}
const swapStill=s=>{const c=h('canvas',{width:s.cv.width,height:s.cv.height});c.getContext('2d').drawImage(s.cv,0,0);return c};
function swapClock(T){let t=0,last=null;return now=>{if(last!==null)t+=Math.min(50,Math.max(0,now-last));last=now;return Math.min(1,t/T)}}
const swapBox=()=>document.querySelector('.wrwell,.wrpaper');
function swapShot(box=swapBox(),ta=box&&box.querySelector('.wrta'),dots=true){      // box 안에 보이는 글을 그대로 옮겨 그림 → {글 그림, 점 자리}
  if(!ta)return null;
  const b=box.getBoundingClientRect(),r=ta.getBoundingClientRect(),cs=getComputedStyle(ta),q=Math.min(2,devicePixelRatio||1),W=Math.ceil(b.width),H=Math.ceil(b.height);
  const cv=h('canvas',{width:W*q,height:H*q}),g=cv.getContext('2d',{willReadFrequently:dots}),pts=[];g.scale(q,q);
  const m=h('div',{'aria-hidden':'true',style:`position:fixed;visibility:hidden;left:${r.left}px;top:${r.top}px;width:${r.width}px;box-sizing:border-box;border:0 solid transparent;white-space:pre-wrap;overflow-wrap:break-word`});
  for(const k of ['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing','wordBreak','paddingLeft','paddingRight','paddingTop','borderLeftWidth'])m.style[k]=cs[k];
  m.textContent=(ta.value??ta.textContent).slice(0,3000);document.body.append(m);const t=m.firstChild,R=document.createRange();
  g.font=`${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;g.fillStyle=cs.color;g.textBaseline='middle';
  if(t)for(let i=0;i<t.length;i++){if(/\s/.test(t.data[i]))continue;const n=t.data.codePointAt(i)>65535?2:1;R.setStart(t,i);R.setEnd(t,i+n);const c=R.getBoundingClientRect();if(c.top>Math.min(b.bottom,r.bottom-4))break;if(c.bottom>b.top)g.fillText(t.data.substr(i,n),c.left-b.left,c.top-b.top+c.height/2);i+=n-1}
  m.remove();if(dots){const w=cv.width,d=g.getImageData(0,0,w,cv.height).data,s=SWAP_P*q|0;
  for(let y=s>>1;y<cv.height;y+=s)for(let x=s>>1;x<w;x+=s)if(d[(y*w+x)*4+3]>110)pts.push([x/q,y/q])}
  return {cv,pts,W,H,q,ink:cs.color,acc:getComputedStyle(box).getPropertyValue('--d-or')};
}
function wrSwap(fn,k){
  if(k==='none'||calmMotion()||document.hidden)return fn();
  const shot=()=>swapShot(undefined,undefined,k!=='tide'),a=shot();fn();const b=shot();if(a&&b&&a.W===b.W&&(k==='tide'||a.pts.length||b.pts.length))swapPlay(k,a,b);
}
function swapPlay(k,a,b){
  const box=swapBox(),win=box.querySelector('.wrwin,.wrscr'),{W,H,q,ink,acc}=b,cv=h('canvas',{class:'wrswap','aria-hidden':'true',width:W*q,height:H*q}),g=cv.getContext('2d'),T=k==='dot'?680:k==='tide'?900:620,clock=swapClock(T);
  const sq=!!dotLS().sq,ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2,cut=x=>Math.max(0,Math.min(1,x)),r=SWAP_P*.42;let stop=false;
  const D=swapDots(W,H,q,sq,'wrswap',[ink,acc]),A0=swapStill(a),B0=swapStill(b);
  const pic=(s,x,y,w,hh)=>{if(w>0&&hh>0)g.drawImage(s===a?A0:B0,x*q,y*q,w*q,hh*q,x,y,w,hh)};
  /* 모이기: 앞 글의 점 하나하나가 새 글의 어느 점으로 갈지. 글이 더 길면 나눠지고, 짧으면 합쳐짐 */
  const byX=s=>[...s.pts].sort((p,o)=>p[0]-o[0]||p[1]-o[1]),A=byX(a),B=byX(b),n=Math.min(5000,Math.max(A.length,B.length)),mid=[W/2,H/2];
  const pair=Array.from({length:k==='dot'?n:0},(_,i)=>{const f=A.length?A[i*A.length/n|0]:null,to=B.length?B[i*B.length/n|0]:null,s=f||[mid[0]+(Math.random()-.5)*W,H+8],e=to||[s[0]+(Math.random()-.5)*60,H+8];return [s,e,Math.random()*.22,(Math.random()-.5)*46]});
  const end=()=>{if(stop)return;stop=true;cv.remove();D.end();win.style.opacity='';box.removeEventListener('beforeinput',end,true);box.removeEventListener('wheel',end,true)};
  const P=W*H>4e5?10:6,sea=k==='tide'?h('canvas',{width:cv.width,height:cv.height}):null;
  if(sea){const c=sea.getContext('2d'),z=P*.2;c.scale(q,q);c.fillStyle=acc;c.beginPath();for(let x=P/2;x<W;x+=P)for(let y=P/2;y<H;y+=P)swapDot(c,x,y,z,sq);c.fill()}
  const draw=now=>{
    if(stop)return;if(!cv.isConnected)return end();const t=clock(now);g.setTransform(q,0,0,q,0,0);g.clearRect(0,0,W,H);
    if(k==='dot'){
      const was=cut(1-t/.14),is=cut((t-.84)/.16);if(was){g.globalAlpha=was;pic(a,0,0,W,H)}if(is){g.globalAlpha=is;pic(b,0,0,W,H)}
      const a0=Math.min(cut(t/.1),1-is);if(a0)pair.forEach(([s,e,d,w])=>{const u=ease(cut((t-.14-d)/.5)),arc=Math.sin(u*Math.PI)*w;D.put(0,s[0]+(e[0]-s[0])*u,s[1]+(e[1]-s[1])*u+arc,r,a0)});
    }else if(k==='tide'){
      const up=t<.5,lv=up?ease(t/.5):1-ease((t-.5)/.5),base=H+14-(H+28)*lv,line=x=>base+Math.sin(x/46+t*9)*6+Math.sin(x/19-t*13)*2.5,top=Math.max(0,Math.min(H,Math.floor(base-9))),s=up?a:b;
      pic(s,0,0,W,top);      // 물결이 닿지 않는 위쪽은 한 번에, 물결 높이만 가는 세로 조각으로
      for(let x=0;x<W;x+=P)pic(s,x,top,Math.min(P,W-x),Math.min(H,line(x))-top);
      g.globalAlpha=.9;const deep=Math.max(0,Math.ceil((base+9+90)/P)*P);      // 깊은 쪽은 점 크기가 같아서 미리 그려 둔 한 장으로
      if(deep<H)g.drawImage(sea,0,deep*q,W*q,(H-deep)*q,0,deep,W,H-deep);
      for(let x=P/2;x<W;x+=P){const y0=line(x);for(let y=Math.max(0,Math.floor(y0/P))*P+P/2;y<Math.min(H,deep);y+=P)if(y>y0)D.put(1,x,y,P*(.46-.26*cut((y-y0)/90)),.9)}      // 물머리일수록 점이 굵음
    }else{
      const B2=120,x0=-B2+(W+B2*2)*ease(t),near=(s,keep,put)=>{s.pts.forEach(([x,y])=>{const u=(x-x0)/B2;if(u>-1&&u<1&&keep(u))D.put(put,x+u*3,y+Math.sin(x*.9+y*.7)*(1-Math.abs(u))*9,r)})};
      pic(b,0,0,cut((x0-B2)/W)*W,H);const l=Math.max(0,x0+B2);pic(a,l,0,W-l,H);near(a,u=>u>0,0);near(b,u=>u<=0&&u>-.35,1);near(b,u=>u<=-.35,0);
    }
    g.globalAlpha=1;D.flush(g);if(t<1)requestAnimationFrame(draw);else end();
  };
  win.style.opacity='0';box.append(cv);if(D.el)box.append(D.el);box.addEventListener('beforeinput',end,true);box.addEventListener('wheel',end,{capture:true,passive:true});requestAnimationFrame(draw);
}
/* « : 빠지는 장면의 글자가 점이 되어 왼쪽부터 기다리는 글의 제 줄(안 보이면 모래시계 단추 · 폰에서는 화면 왼쪽)로 빨려 들고, 아래 장면들은 미끄러져 올라옴 */
function wrSuck(ids,fn){
  if(dotLS().suck==='off'||calmMotion()||document.hidden)return fn();
  const seen=el=>{const r=el&&el.getBoundingClientRect();return r&&r.width>0&&r.right>0&&r.left<innerWidth?r:null},find=(sel,id)=>[...document.querySelectorAll(sel)].find(x=>x.dataset.id===id);
  const from=ids.slice(0,8).map(id=>{const card=find('.dblane .wrcard',id),el=find('.wrpage .wrta',id)||card&&card.querySelector('.wrl'),box=el&&el.closest('.wrscr,.dblist'),s=box&&swapShot(box,el),b=box&&box.getBoundingClientRect();return s&&s.pts.length?{id,ink:s.ink,acc:s.acc,pts:s.pts.map(p=>[p[0]+b.left,p[1]+b.top])}:null}).filter(Boolean);
  const top=new Map(wrTas().map(t=>[t.dataset.id,t.getBoundingClientRect().top]));fn();
  wrTas().forEach(t=>{const d=top.get(t.dataset.id)-t.getBoundingClientRect().top;if(Math.abs(d)>1)t.animate([{transform:`translateY(${d}px)`},{transform:'none'}],{duration:320,easing:'cubic-bezier(.23,1,.32,1)'})});
  if(!from.length)return;
  const W=innerWidth,H=innerHeight,q=Math.min(2,devicePixelRatio||1),cv=h('canvas',{class:'wrsuck','aria-hidden':'true',width:W*q,height:H*q}),g=cv.getContext('2d'),clock=swapClock(780),sq=!!dotLS().sq,r=SWAP_P*.42,D=swapDots(W,H,q,sq,'wrsuck',[from[0].ink,from[0].acc]),each=Math.ceil(4500/from.length),hits=[],dots=[];
  from.forEach(({id,pts})=>{
    const row=find('.wrlist .wrrow,.dbwait .wrcard',id),list=row&&seen(row)&&row.closest('.wrrows,.dblist').getBoundingClientRect(),R=row&&seen(row),inn=R&&R.top<list.bottom-20&&R.bottom>list.top+20,tab=inn?null:document.querySelector('.wrlist .wrtabs [aria-label="기다리는 글"],.dbwait .dwait'),to=inn?R:seen(tab);if(to)hits.push(inn?row:tab);
    const step=Math.max(1,pts.length/each),xs=pts.map(p=>p[0]),lo=Math.min(...xs),wide=Math.max(1,Math.max(...xs)-lo);
    for(let k=0;k<pts.length;k+=step){const [x,y]=pts[k|0],u=(x-lo)/wide;dots.push([x,y,to?to.left+(inn?14+u*Math.min(150,to.width-28):to.width*(.35+Math.random()*.3)):-20,to?to.top+(inn?16+Math.random()*12:to.height*(.35+Math.random()*.3)):y+(Math.random()-.5)*60,u*.34+Math.random()*.08,(Math.random()-.5)*70])}});
  let hit=false;const draw=now=>{
    const t=clock(now);g.setTransform(q,0,0,q,0,0);g.clearRect(0,0,W,H);const near=[];
    const put=([x,y,X,Y,d,w],u,one)=>{const e=u*u*(3-2*u),x1=x+(X-x)*e,y1=y+(Y-y)*e+Math.sin(u*Math.PI)*w,z=r*(1+.3*Math.sin(u*Math.PI));D.put(one,x1,y1,z)};
    dots.forEach(p=>{const u=Math.max(0,Math.min(1,(t-p[4])/.56));if(u>=1)return;if(u>.55)near.push([p,u]);else put(p,u,0)});near.forEach(([p,u])=>put(p,u,1));D.flush(g);
    if(t>.6&&!hit){hit=true;hits.forEach(x=>x.animate([{scale:1},{scale:1.04},{scale:1}],{duration:280,easing:'ease-out'}))}
    if(t<1&&cv.isConnected)requestAnimationFrame(draw);else{cv.remove();D.end()}
  };
  document.querySelectorAll('.wrsuck').forEach(x=>x.remove());document.body.append(cv);if(D.el)document.body.append(D.el);requestAnimationFrame(draw);
}
