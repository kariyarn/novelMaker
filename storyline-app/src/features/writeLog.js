/* ---------- 집필 기록: 날마다 카드에 쓴 글자 수 (공백 빼고 · 지우면 줄어듦) ----------
   글 자체는 남기지 않고 날짜 · 작품 · 글자 수만. 기기마다 자기 기록 파일(feedback/u-<기기>)의 wr 에 두고 동기화해서, 볼 때 모든 기기를 더함 */
const WL_SEL='textarea.ktext,textarea.zta,textarea.wrta,textarea.phta,.pquick input,.pquick textarea';
const wlNs=t=>String(t||'').replace(/\s/g,'').length,WL_LEN=new WeakMap();
let WLN={};
function wlAdd(n){if(!n||!FB())return;const w=LIB&&LIB.current||'-',d=WLN[fbDay()]=WLN[fbDay()]||{};d[w]=(d[w]||0)+n}
function wlFlush(){
  if(!FB()||!Object.keys(WLN).length)return;
  const id='u-'+fbDev(),o=fbGet(id)||{days:{}},wr=o.wr||{},add=WLN;WLN={};
  for(const d of Object.keys(add)){const t=wr[d]=wr[d]||{};for(const [w,n] of Object.entries(add[d])){t[w]=(t[w]||0)+n;if(!t[w])delete t[w]}}
  for(const d of Object.keys(wr).sort().slice(0,-400))delete wr[d];
  fbPut(id,{...o,dev:fbDev(),name:fbDevName(),wr});
}
if(FB()){
  // 고치기 바로 전 길이와 견줌 (앱이 다른 카드 글로 바꿔 넣은 건 세지 않게)
  document.addEventListener('beforeinput',e=>{if(e.target.matches&&e.target.matches(WL_SEL))WL_LEN.set(e.target,wlNs(e.target.value))},true);
  document.addEventListener('input',e=>{const t=e.target;if(!t.matches||!t.matches(WL_SEL))return;const n=wlNs(t.value),was=WL_LEN.get(t);WL_LEN.set(t,n);if(was!=null)wlAdd(n-was)},true);
  setInterval(wlFlush,60000);window.addEventListener('pagehide',wlFlush);window.addEventListener('beforeunload',wlFlush);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')wlFlush()});
}
function wlDays(n,all){      // 오늘까지 n일 → [{d, n}] · 지운 날은 0
  wlFlush();const sum={},cur=LIB&&LIB.current||'-';
  for(const id of FB().ids())if(id[0]==='u')for(const [d,m] of Object.entries((fbGet(id)||{}).wr||{}))for(const [w,v] of Object.entries(m||{}))if(all||w===cur)sum[d]=(sum[d]||0)+(+v||0);
  return Array.from({length:n},(_,i)=>{const t=new Date();t.setHours(12,0,0,0);t.setDate(t.getDate()-(n-1-i));const d=`${t.getFullYear()}-${p2(t.getMonth()+1)}-${p2(t.getDate())}`;return {d,t,n:Math.max(0,sum[d]||0)}});
}
const wlTop=m=>{const p=10**Math.floor(Math.log10(Math.max(m,10)));return [1,2,5,10].map(k=>k*p).find(v=>v>=m)};      // 눈금 맨 위: 1 · 2 · 5 로 떨어지는 수
function showWriteLog(){
  if(!FB())return;
  let days='30',all='1',table=false;const box=h('div',{class:'wl'}),lab=x=>`${x.t.getMonth()+1}월 ${x.t.getDate()}일`,num=n=>n.toLocaleString();
  const draw=()=>{
    const L=wlDays(+days,all==='1'),sum=L.reduce((a,x)=>a+x.n,0),on=L.filter(x=>x.n>0),best=on.reduce((a,x)=>!a||x.n>a.n?x:a,null),top=wlTop(best?best.n:0);
    const stat=(k,v)=>h('div',{class:'wls'},h('span',{},k),h('b',{},v)),tip=h('div',{class:'wltip','aria-live':'polite'});
    const say=x=>{tip.textContent=x?`${lab(x)} · ${num(x.n)}자`:PHONE?'막대를 누르면 그날 쓴 글자 수가 보여요':'막대에 마우스를 올리면 그날 쓴 글자 수가 보여요'};say(null);
    const bars=h('div',{class:'wlb',onmouseleave:()=>say(null)},...L.map(x=>h('div',{class:'wlc',role:'img','aria-label':`${lab(x)} ${num(x.n)}자`,onmouseenter:()=>say(x),onclick:()=>say(x)},x.n?h('i',{style:`height:${Math.max(1,x.n/top*100)}%`}):null)));
    box.replaceChildren(...[h('div',{class:'wlf'},segOld([['14','2주'],['30','한 달'],['90','석 달']],days,v=>{days=v;draw()}),segOld([['1','모든 작품'],['0','이 작품']],all,v=>{all=v;draw()})),
      h('div',{class:'wlst'},stat('오늘',num(L[L.length-1].n)+'자'),stat('합계',num(sum)+'자'),stat('쓴 날',`${on.length}일`),stat('쓴 날 평균',on.length?num(Math.round(sum/on.length))+'자':'—')),
      on.length?h('div',{class:'wlp'},h('span',{class:'wly'},num(top)),h('span',{class:'wly mid'},num(top/2)),bars):h('p',{class:'muted'},'아직 이 기간의 기록이 없어요. 이번 업데이트부터 카드에 쓴 글자 수를 세요.'),
      on.length?h('div',{class:'wlx'},h('span',{},lab(L[0])),h('span',{},'오늘')):null,on.length?tip:null,
      on.length?h('button',{class:'quiet',onclick:()=>{table=!table;draw()}},table?'표 접기':'표로 보기'):null,
      table&&on.length?h('table',{class:'wlt'},h('tr',{},h('th',{},'날짜'),h('th',{},'쓴 글자')),...[...on].reverse().map(x=>h('tr',{},h('td',{},lab(x)),h('td',{},num(x.n))))):null].filter(Boolean))};
  draw();openModal(mtitle('집필 기록'),box,h('p',{class:'muted'},'카드에 쓴 글을 공백 빼고 세요. 지우면 줄어들어요. 글 내용은 남기지 않고, 다른 기기 것은 동기화한 뒤에 더해져요.'),closeRow());
}
