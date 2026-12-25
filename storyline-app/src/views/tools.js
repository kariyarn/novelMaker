/* ============ 도구 아이콘 줄 ============
   아이콘은 그것이 바꾸는 것 바로 위에 둠: 맨 위 줄은 앱 전체 · 가운데 판 위쪽(#tools)은 그 화면 · 옆 칸 머리는 그 칸
   - 화면은 그릴 때 setTools([…],[…]) 로 단추 묶음을 넘김. 옆 칸을 여닫는 아이콘은 펴져 있으면 그 칸 머리에, 접혀 있으면 가운데 판에
   - 단추는 아이콘만 (ib). 이름 · 단축키 · 설명은 마우스를 올리면 작은 이름표로 (글자가 늘 보이지 않아 덜 복잡하게)
   - 전체 화면에서는 맨 위 줄이 없으니 아래 가운데에 떠 있는 막대(.bdock)로 */
let TOOLS=[];
/* 아이콘 단추 하나. o: key 단축키 · desc 한 줄 설명 · on 켜짐(true/false 면 켜고 끄는 단추) · text 아이콘 옆 글자(지금 상태를 알려야 할 때만) · pop 메뉴를 여는 단추 · cls · fn(단추) */
function ib(ic,name,o={}){
  const b=h('button',{class:'tb'+(o.cls?' '+o.cls:'')+(o.on?' on':''),'aria-label':name,'data-tip':keyText(name),'data-tk':o.key?keyText(o.key):null,'data-td':o.desc?keyText(o.desc):null,'data-pop':o.pop?'1':null,'aria-haspopup':o.pop?'menu':null,
    'aria-pressed':typeof o.on==='boolean'&&!o.pop?String(o.on):null,...(o.at||{}),onclick:e=>{if(o.stop)e.stopPropagation();o.fn&&o.fn(b,e)}},ic?icon(ic):null,o.text?h('span',{class:'tbt'},o.text):null);
  return b;
}
/* 아이콘 탭: 지금 고른 것만 이름이 보임 (나머지 이름은 투명하게 겹쳐 둬서 화면 읽기 · 글자 찾기에는 그대로 있음) */
const iconTabs=(items,val,fn,cls)=>h('span',{class:'itabs'+(cls?' '+cls:''),role:'group'},...items.map(([k,l,ic,key])=>h('button',{class:val===k?'on':'','aria-pressed':val===k?'true':'false','data-tip':val===k?null:l,'data-tk':key||null,onclick:()=>fn(k)},icon(ic),h('span',{},l))));
/* 거르기 단추: 처음 상태가 아니면 무엇을 거르는지 글자로 보임 */
const filterIb=(state,items,o={})=>ib('filter','거르기',{pop:true,on:!!state,text:state||null,cls:'tb-filter',desc:o.desc,fn:b=>popMenu(b,items)});
/* 옆 칸 여닫기: 누르면 열고 닫음 · 닫혀 있을 때 마우스를 올려 두면 잠깐 보임 */
const paneOpen=k=>k==='pool'?!poolClosed():!UIP.cl[k];
function paneIb(k,ic,name){
  if(document.body.classList.contains('full')&&!(k==='pool'&&UI.mode==='tl'))return null;      // 전체 화면에는 옆 칸이 없음 (타임라인의 오른쪽 목록만)
  const on=paneOpen(k),b=ib(ic,name,{on,cls:'tb-pane tb-'+k,at:{'data-pane':k,'aria-expanded':String(on)},fn:(b,e)=>{clearTimeout(PEEKT);TIP.shut=on&&e?{k,x:e.clientX,y:e.clientY}:null;if(UI.peek===k)return slidePanel(k,false);toggleCl(k)}});
  // 방금 눌러 접은 아이콘 위에 마우스가 남아 있으면 살짝 보기를 열지 않음 (접자마자 다시 열려 안 접히는 것처럼 보임). 접으면 아이콘이 가운데 판으로 옮겨 와 마우스 밑에 놓이므로, 누른 자리에서 40px 안이면 그대로 둠
  if(!on){b.addEventListener('mouseenter',e=>{const s=TIP.shut;if(s&&s.k===k&&Math.hypot(e.clientX-s.x,e.clientY-s.y)<40)return;if(!TIP.touch&&TIP.mute!==name)peekSoon(k)});b.addEventListener('mouseleave',()=>{clearTimeout(PEEKT);if(UI.peek===k)PEEKC=setTimeout(endPeekCheck,350)})}
  return b;
}
/* 접힌 오른쪽 목록을 여는 아이콘 (펴져 있으면 목록 머리에 있으므로 가운데 판에는 안 냄) */
const poolTb=()=>poolClosed()||document.body.classList.contains('full')?poolIb():null;
const poolIb=()=>paneIb('pool','panelR',UI.mode==='wiki'?'정리할 메모':'장면 · 대사 목록');

function setTools(...groups){
  setTools.done=true;const old=TOOLS;TOOLS=groups.map(g=>g.flat().filter(Boolean)).filter(g=>g.length).map(g=>h('span',{class:'tgrp'},...g));
  const find=(L,el)=>{const t=el.dataset&&el.dataset.tip;if(!t)return null;for(const g of L){const x=[...g.querySelectorAll('[data-tip]')].find(y=>y.dataset.tip===t);if(x)return x}return null};
  const a=document.activeElement,foc=a&&old.some(g=>g.contains(a))?find(TOOLS,a):null;
  if(POP&&POP._btn&&old.some(g=>g.contains(POP._btn))){const x=find(TOOLS,POP._btn);if(x)POP._btn=x}      // 메뉴를 연 채 다시 그려도 같은 단추로 닫히게
  tipHide();toolsMount();if(foc)foc.focus({preventScroll:true});
}
function toolsMount(){
  const full=document.body.classList.contains('full'),mid=$('mid');let d=mid.querySelector(':scope>#tools');
  if(!TOOLS.length){if(d)d.remove();return}
  if(!d)d=h('div',{id:'tools'});
  d.className=full?'bdock':'mtb';
  const G=full?[...TOOLS,h('span',{class:'tgrp'},ib('shrink','전체 화면 끝내기',{key:'⌘.',fn:()=>setFull(false)}))]:TOOLS;
  if(full||!(d.childNodes.length===G.length&&G.every((g,i)=>d.childNodes[i]===g)))d.replaceChildren(...G);
  if(!d.isConnected)mid.prepend(d);
  toolsFit();
}
/* 가운데가 좁으면 덜 쓰는 단추를 숨기고, 머리말이 도구 밑으로 들어가지 않게 폭을 알려 줌 */
function toolsFit(){const mid=$('mid'),d=mid.querySelector(':scope>.mtb');mid.classList.toggle('nar',mid.clientWidth<720);mid.style.setProperty('--mtw',(d?d.offsetWidth+16:0)+'px')}
if(window.ResizeObserver)new ResizeObserver(toolsFit).observe($('mid'));

/* 이름표: 아이콘 위에 잠깐 멈추면 이름 · 단축키 · 한 줄 설명 */
const TIP={el:null,t:0,last:0,on:null,touch:false,mute:null,shut:null};      // mute: 방금 누른 단추 — 마우스를 뗐다 다시 올릴 때까지 이름표를 띄우지 않음
function tipHide(){clearTimeout(TIP.t);if(TIP.el&&TIP.on){TIP.el.classList.remove('on');TIP.last=Date.now()}TIP.on=null}
function tipShow(b){
  if(!b.isConnected||POP&&POP._btn===b)return;
  if(!TIP.el){TIP.el=h('div',{id:'tip','aria-hidden':'true'});document.body.append(TIP.el)}
  const d=b.dataset,e=TIP.el;e.replaceChildren(...[h('div',{class:'tipn'},h('span',{},d.tip),d.tk?h('kbd',{},d.tk):null),d.td?h('div',{class:'tipd'},d.td):null].filter(Boolean));
  const r=b.getBoundingClientRect(),w=e.offsetWidth,hh=e.offsetHeight,up=r.bottom+8+hh>innerHeight-6;
  e.style.left=Math.max(6,Math.min(innerWidth-w-6,r.left+r.width/2-w/2))+'px';e.style.top=(up?r.top-8-hh:r.bottom+8)+'px';
  e.classList.add('on');TIP.on=b;
}
document.addEventListener('pointerover',e=>{
  TIP.touch=e.pointerType==='touch';const b=e.target.closest&&e.target.closest('[data-tip]');if(b===TIP.on&&b)return;
  tipHide();if(!b||b.dataset.tip!==TIP.mute)TIP.mute=null;if(!b||b.dataset.tip===TIP.mute||TIP.touch||e.buttons)return;TIP.t=setTimeout(()=>tipShow(b),Date.now()-TIP.last<400?60:380);
});
document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('[data-tip]');TIP.mute=b?b.dataset.tip:null;tipHide()},true);document.addEventListener('keydown',tipHide,true);document.addEventListener('scroll',tipHide,true);
document.documentElement.addEventListener('pointerleave',tipHide);
document.addEventListener('focusin',e=>{const b=e.target.closest&&e.target.closest('[data-tip]');if(b&&b.matches(':focus-visible')){tipHide();TIP.t=setTimeout(()=>tipShow(b),120)}else tipHide()});
