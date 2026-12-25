/* ---------- 바로가기판: ⌥Q 를 누르면 마우스 자리에 둥근 단추 2~8개 ----------
   화면에 늘 보이는 단추를 늘리지 않고 자주 쓰는 것만 모음. 무엇을 넣을지는 판을 우클릭하거나 설정 → 글쓰기에서 (UIP.dial · 모든 작품이 같이 씀) */
const DIAL_ALL=[['new','새 카드',()=>keyRun('new')],['find','찾기',()=>openSearch()],['back','뒤로',()=>navGo(-1)],['zen','집중',()=>keyRun('zen')],['work','작품',()=>openWorkSwitch()],['todo','할 일',()=>showTodos()],
  ['story','구상',()=>goMode('story'),'story'],['tl','타임라인',()=>goMode('tl'),'tl'],['wiki','위키',()=>goMode('wiki'),'wiki'],['graph','관계망',()=>goMode('graph'),'graph'],['all','전체',()=>goMode('all'),'all'],
  ['claude','Claude',()=>showClaudeAsk()],['log','기록',()=>showWriteLog()],['undo','되돌리기',()=>undo()],['full','전체 화면',()=>setFull(!document.body.classList.contains('full'))],['report','고칠 점',()=>showReports()]];
const DIAL_IC={new:'plus',find:'search',back:'chevL',zen:'zen',work:'folder',todo:'todo',story:'sticky',tl:'mTl',wiki:'book',graph:'graph',all:'mAll',claude:'sparkle',log:'pencil',undo:'undo',full:'expand',report:'flag'};
const DIAL_DEF=['new','find','back','zen','tl','wiki'],DIAL_MIN=2,DIAL_MAX=8;
const dialIds=()=>{const L=(Array.isArray(UIP.dial)?UIP.dial:[]).filter(id=>DIAL_ALL.some(d=>d[0]===id));return L.length>=DIAL_MIN?L.slice(0,DIAL_MAX):DIAL_DEF};
let DIAL=null;
function dialClose(){if(!DIAL)return;const d=DIAL;DIAL=null;d.el.remove();if(d.from&&document.contains(d.from))try{d.from.focus({preventScroll:true})}catch(e){}}
const dialAt=(i,n,R)=>{const a=(i/n)*2*Math.PI-Math.PI/2;return [Math.round(Math.cos(a)*R),Math.round(Math.sin(a)*R)]};
function dialBtn(id,name,i,n,R,at){const [x,y]=dialAt(i,n,R);return h('button',{class:'dialb',style:`left:${x}px;top:${y}px`,...at},icon(DIAL_IC[id]),h('span',{},name))}
/* 고른 단추: 가운데에 이름, 가운데 원의 테두리에서 그 단추 쪽만 짧게 색칠 */
function dialSel(b){
  const el=DIAL&&DIAL.el;if(!el||!b)return;const bs=[...el.querySelectorAll('.dialb')],i=bs.indexOf(b);if(i<0)return;
  bs.forEach(x=>x.classList.toggle('on',x===b));el.querySelector('.dialn').textContent=b.textContent;el.style.setProperty('--da',Math.round(i/bs.length*360)+'deg');
}
/* 화살표: 누른 쪽으로 가장 가까운 단추 (차례대로 앞뒤가 아니라 눈에 보이는 방향) · 그쪽에 없으면 그대로 */
function dialNear(bs,cur,key){
  const xy=b=>[parseFloat(b.style.left),parseFloat(b.style.top)],[cx,cy]=cur?xy(cur):[0,0],dx={ArrowLeft:-1,ArrowRight:1}[key]||0,dy={ArrowUp:-1,ArrowDown:1}[key]||0;let best=null,bd=1e9;
  bs.forEach(b=>{if(b===cur)return;const [x,y]=xy(b),main=dx?(x-cx)*dx:(y-cy)*dy,side=Math.abs(dx?y-cy:x-cx);if(main<=4)return;const d=main+side*2;if(d<bd-.5){bd=d;best=b}});
  return best;
}
function dialOpen(){
  if(DIAL)return dialClose();closePop();
  const L=dialIds().map(id=>DIAL_ALL.find(d=>d[0]===id)).filter(d=>!d[3]||modeOn(d[3])),n=L.length,R=n>6?112:100,P=R+48;
  const at=(v,max)=>Math.max(P+8,Math.min(max-P-8,v)),x=at(PTR.x<0?innerWidth/2:PTR.x,innerWidth),y=at(PTR.y<0?innerHeight/2:PTR.y,innerHeight);
  const el=h('div',{class:'dial',role:'menu','aria-label':'바로가기판',style:`left:${x}px;top:${y}px;--dr:${R}px`,oncontextmenu:e=>{e.preventDefault();e.stopPropagation();dialClose();dialEdit()}},h('i',{class:'dialbk'}),h('i',{class:'dialln'}),
    ...L.map(([id,name,fn],i)=>dialBtn(id,name,i,n,R,{role:'menuitem',onmouseenter:e=>e.currentTarget.focus({preventScroll:true}),onfocus:e=>dialSel(e.currentTarget),onclick:()=>{dialClose();fn()}})),
    h('div',{class:'dialc'},h('i',{}),h('b',{class:'dialn'})));
  DIAL={el,from:document.activeElement};document.body.append(el);const b=el.querySelector('.dialb');b.focus({preventScroll:true});dialSel(b);
}
function dialEdit(){      // 왼쪽은 진짜 바로가기판 모양(끌어서 차례 바꾸기 · 누르면 빼기), 오른쪽에서 넣을 것 고르기. 고르는 대로 저장
  let L=[...dialIds()],drag=null;const ring=h('div',{class:'dialring'}),pick=h('div',{class:'dialpick'});
  const set=x=>{if(x.length<DIAL_MIN)return toast(`${DIAL_MIN}개는 남겨 두어요`);if(x.length>DIAL_MAX)return toast(`${DIAL_MAX}개까지 넣을 수 있어요`);L=x;UIP.dial=L;saveUIP();draw()};
  const draw=()=>{const n=L.length,R=n>6?112:100;
    ring.replaceChildren(...L.map((id,i)=>dialBtn(id,DIAL_ALL.find(d=>d[0]===id)[1],i,n,R,{draggable:true,title:'끌어서 차례 바꾸기 · 눌러서 빼기',onclick:()=>set(L.filter(y=>y!==id)),
      ondragstart:e=>{drag=id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',id)},ondragend:()=>{drag=null},ondragover:e=>{if(drag&&drag!==id)e.preventDefault()},
      ondrop:e=>{e.preventDefault();if(!drag||drag===id)return;const x=L.filter(y=>y!==drag);x.splice(L.indexOf(id),0,drag);drag=null;set(x)}})),h('span',{class:'dialmid'},keyText('⌥Q')));
    pick.replaceChildren(...DIAL_ALL.map(([id,n])=>{const on=L.includes(id);return h('button',{class:'dialo'+(on?' on':''),'aria-pressed':String(on),onclick:()=>set(on?L.filter(y=>y!==id):[...L,id])},icon(DIAL_IC[id]),n)}))};
  draw();openModal(mtitle('바로가기판'),h('p',{class:'muted'},keyText('⌥Q로 열어요')),h('div',{class:'dialed'},ring,pick));
}
document.addEventListener('pointerdown',e=>{if(DIAL&&!DIAL.el.contains(e.target))dialClose()},true);
addEventListener('blur',dialClose);
document.addEventListener('keydown',e=>{
  if(DIAL&&(e.metaKey||e.ctrlKey))dialClose();      // 다른 단축키를 누르면 비켜 줌
  if(DIAL){
    const bs=[...DIAL.el.querySelectorAll('.dialb')],cur=bs.includes(document.activeElement)?document.activeElement:null,m=/^(?:Digit|Numpad)([1-8])$/.exec(e.code||'');
    if(e.key==='Escape'||e.altKey&&e.code==='KeyQ'){e.preventDefault();e.stopPropagation();dialClose()}
    else if(/^Arrow/.test(e.key)){e.preventDefault();e.stopPropagation();const b=dialNear(bs,cur,e.key);if(b)b.focus({preventScroll:true})}
    else if(m&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();e.stopPropagation();const b=bs[+m[1]-1];if(b)b.click()}
    return;
  }
  if(!e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||e.code!=='KeyQ'||e.isComposing||keyTyping(document.activeElement))return;
  if(ZEN||PHONE||LOCKED||$('modal').classList.contains('on')||document.querySelector('.dlg,.spot')||document.getElementById('wgate'))return;
  e.preventDefault();e.stopPropagation();dialOpen();
},true);
