/* 작은 팝오버 메뉴 */
let POP=null;
function closePop(){if(POP){POP.remove();POP=null}}
document.addEventListener('pointerdown',e=>{if(POP&&!POP.contains(e.target)&&!e.target.closest('[data-pop]'))closePop()},true);
addEventListener('blur',closePop);
document.addEventListener('keydown',e=>{      // 키보드로 메뉴 고르기: ↑ · ↓ 로 옮기고 Enter 로 고름 · Esc 닫기
  if(!POP||!document.contains(POP)||e.isComposing)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();const b=POP._btn;closePop();if(b&&b.focus&&document.contains(b))try{b.focus()}catch(_){}return}
  if(!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.repeat&&!(e.target.closest&&e.target.closest('.pop input,.pop textarea,.pop select'))){      // 항목 옆 글자를 누르면 바로 (한글 자판이어도 자리로 봄)
    const b=[...POP.querySelectorAll('button[data-key]')].find(x=>'Key'+x.dataset.key===e.code);if(b){e.preventDefault();e.stopPropagation();b.click();return}
  }
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
  const L=[...POP.querySelectorAll('button.pi')];if(!L.length)return;
  e.preventDefault();e.stopPropagation();const i=L.indexOf(document.activeElement);
  L[i<0?(e.key==='ArrowDown'?0:L.length-1):(i+(e.key==='ArrowDown'?1:L.length-1))%L.length].focus();
},true);
function popMenu(btn,items,opt={}){      // opt.focus: 키보드로 연 메뉴면 첫 항목에 바로 포커스
  if(POP&&POP._btn===btn){closePop();return}
  closePop();
  const m=h('div',{class:'pop'});m._btn=btn;
  const build=()=>{
    m.textContent='';
    (typeof items==='function'?items():items).filter(Boolean).forEach(it=>{      // null 은 건너뜀 (조건부 항목)
      if(it==='sep')m.append(h('div',{class:'psep'}));
      else if(it.title)m.append(h('div',{class:'ptitle'},it.title));
      else if(it.node)m.append(it.node);
      else m.append(h('button',{class:'pi'+(it.on?' on':''),'data-key':it.key,onclick:()=>{if(it.keep){it.fn();build()}else{closePop();it.fn()}}},h('span',{class:'ck'},it.on?'✓':''),it.sw?h('i',{class:'psw',style:`background:${it.sw}`}):null,h('span',{class:'pl'},it.label,it.desc?h('small',{class:'pds'},it.desc):null),it.hint||it.key?h('kbd',{},it.hint||it.key):null));
    });
  };
  build();
  document.body.append(m);
  const r=btn.getBoundingClientRect(),mw=m.offsetWidth;
  const mh=m.offsetHeight,up=r.bottom+6+mh>innerHeight-8&&r.top-6-mh>8;      // 아래 자리가 없으면 위로
  m.style.left=Math.max(8,Math.min(innerWidth-mw-8,btn.closest&&btn.closest('.bdock')?r.left+r.width/2-mw/2:r.right-mw))+'px';m.style.top=(up?r.top-6-mh:r.bottom+6)+'px';
  POP=m;
  if(opt.focus){const f=m.querySelector('button.pi');if(f)f.focus()}
}
