/* ---------- 바로가기판: ⌥Q 를 누르면 마우스 자리에 둥근 단추 2~8개 ----------
   화면에 늘 보이는 단추를 늘리지 않고 자주 쓰는 것만 모음. 무엇을 넣을지는 가운데 '바꾸기'에서 (UIP.dial · 모든 작품이 같이 씀) */
const DIAL_ALL=[['new','새 카드',()=>keyRun('new')],['find','찾기',()=>openSearch()],['back','뒤로',()=>navGo(-1)],['zen','집중',()=>keyRun('zen')],['work','작품',()=>openWorkSwitch()],['todo','할 일',()=>showTodos()],
  ['story','구상',()=>goMode('story'),'story'],['tl','타임라인',()=>goMode('tl'),'tl'],['wiki','위키',()=>goMode('wiki'),'wiki'],['graph','관계망',()=>goMode('graph'),'graph'],['all','전체',()=>goMode('all'),'all'],
  ['claude','Claude',()=>showClaudeAsk()],['log','기록',()=>showWriteLog()],['undo','되돌리기',()=>undo()],['full','전체 화면',()=>setFull(!document.body.classList.contains('full'))],['report','고칠 점',()=>showReports()]];
const DIAL_DEF=['new','find','back','zen','tl','wiki'],DIAL_MIN=2,DIAL_MAX=8;
const dialIds=()=>{const L=(Array.isArray(UIP.dial)?UIP.dial:[]).filter(id=>DIAL_ALL.some(d=>d[0]===id));return L.length>=DIAL_MIN?L.slice(0,DIAL_MAX):DIAL_DEF};
let DIAL=null;
function dialClose(){if(!DIAL)return;const d=DIAL;DIAL=null;d.el.remove();if(d.from&&document.contains(d.from))try{d.from.focus({preventScroll:true})}catch(e){}}
function dialOpen(){
  if(DIAL)return dialClose();closePop();
  const L=dialIds().map(id=>DIAL_ALL.find(d=>d[0]===id)).filter(d=>!d[3]||modeOn(d[3])),n=L.length,R=n>6?104:88,P=R+40;
  const at=(v,max)=>Math.max(P+8,Math.min(max-P-8,v)),x=at(PTR.x<0?innerWidth/2:PTR.x,innerWidth),y=at(PTR.y<0?innerHeight/2:PTR.y,innerHeight);
  const el=h('div',{class:'dial',role:'menu','aria-label':'바로가기판',style:`left:${x}px;top:${y}px`},
    ...L.map(([,name,fn],i)=>{const a=(i/n)*2*Math.PI-Math.PI/2;return h('button',{class:'dialb',role:'menuitem',style:`left:${Math.round(Math.cos(a)*R)}px;top:${Math.round(Math.sin(a)*R)}px`,onclick:()=>{dialClose();fn()}},name,h('small',{},i+1))}),
    h('button',{class:'dialc',onclick:()=>{dialClose();dialEdit()}},'바꾸기'));
  DIAL={el,from:document.activeElement};document.body.append(el);el.querySelector('.dialb').focus({preventScroll:true});
}
function dialEdit(){
  let L=[...dialIds()];const box=h('div',{class:'dialed'});
  const draw=()=>box.replaceChildren(...DIAL_ALL.map(([id,n])=>{const i=L.indexOf(id);return h('button',{class:'modebtn'+(i>=0?' on':''),'aria-pressed':i>=0?'true':'false',onclick:()=>{
    if(i>=0){if(L.length<=DIAL_MIN)return toast(`${DIAL_MIN}개는 남겨 두어요`);L=L.filter(y=>y!==id)}else{if(L.length>=DIAL_MAX)return toast(`${DIAL_MAX}개까지 넣을 수 있어요`);L=[...L,id]}
    UIP.dial=L;saveUIP();draw()}},i>=0?`${i+1} `:'',n)}));
  draw();openModal(mtitle('바로가기판'),h('p',{class:'muted'},'⌥Q 를 누르면 마우스 자리에 나와요. 넣을 것을 2~8개 고르세요. 고른 차례대로 위쪽부터 시계 방향으로 놓여요.'),box,closeRow());
}
document.addEventListener('pointerdown',e=>{if(DIAL&&!DIAL.el.contains(e.target))dialClose()},true);
addEventListener('blur',dialClose);
document.addEventListener('keydown',e=>{
  if(DIAL&&(e.metaKey||e.ctrlKey))dialClose();      // 다른 단축키를 누르면 비켜 줌
  if(DIAL){
    const bs=[...DIAL.el.querySelectorAll('.dialb')],i=bs.indexOf(document.activeElement),d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key],m=/^(?:Digit|Numpad)([1-8])$/.exec(e.code||'');
    if(e.key==='Escape'||e.altKey&&e.code==='KeyQ'){e.preventDefault();e.stopPropagation();dialClose()}
    else if(d){e.preventDefault();e.stopPropagation();bs[(i+d+bs.length)%bs.length].focus()}
    else if(m&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();e.stopPropagation();const b=bs[+m[1]-1];if(b)b.click()}
    return;
  }
  if(!e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||e.code!=='KeyQ'||e.isComposing||keyTyping(document.activeElement))return;
  if(ZEN||PHONE||LOCKED||$('modal').classList.contains('on')||document.querySelector('.dlg,.spot')||document.getElementById('wgate'))return;
  e.preventDefault();e.stopPropagation();dialOpen();
},true);
