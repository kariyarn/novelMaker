/* 작은 팝오버 메뉴 */
let POP=null;
function closePop(){if(POP){POP.remove();POP=null}}
document.addEventListener('pointerdown',e=>{if(POP&&!POP.contains(e.target)&&!e.target.closest('[data-pop]'))closePop()},true);
addEventListener('blur',closePop);
addEventListener('resize',closePop);      // 창 크기가 바뀌면 단추 자리도 바뀌므로 닫음
document.addEventListener('keydown',e=>{      // 키보드로 메뉴 고르기: ↑ · ↓ 로 옮기고 Enter 로 고름 · Esc 닫기
  if(!POP||!document.contains(POP)||e.isComposing)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();const b=POP._btn;closePop();if(b&&b.focus&&document.contains(b))try{b.focus()}catch(_){}return}
  if(!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.repeat&&!(e.target.closest&&e.target.closest('.pop input,.pop textarea,.pop select'))){      // 항목 옆 글자를 누르면 바로 (한글 자판이어도 자리로 봄)
    const b=[...POP.querySelectorAll('button[data-key]')].find(x=>'Key'+x.dataset.key===e.code);if(b){e.preventDefault();e.stopPropagation();b.click();return}
  }
  const side=e.key==='ArrowRight'||e.key==='ArrowLeft',fwd=e.key==='ArrowDown'||e.key==='ArrowRight';
  if(!fwd&&e.key!=='ArrowUp'&&e.key!=='ArrowLeft'||side&&!(document.activeElement&&document.activeElement.matches('.pic')))return;
  const L=[...POP.querySelectorAll('button.pi,button.pic')].filter(b=>!b.hidden);if(!L.length)return;
  e.preventDefault();e.stopPropagation();const i=L.indexOf(document.activeElement);
  L[i<0?(fwd?0:L.length-1):(i+(fwd?1:L.length-1))%L.length].focus();
},true);
/* 항목에 ic(아이콘)가 있으면 이웃한 것끼리 아이콘 한 줄로 모으고, 이름 · 단축키는 올렸을 때 맨 아래 한 줄에. 'sep' 은 다음 줄.
   아이콘 한 줄은 우클릭 메뉴만. 단추(⋯)로 여는 메뉴는 섞이면 헷갈려서 모두 '아이콘 + 이름' 목록으로.
   마우스가 없는 기기에서는 이름을 볼 수 없으니 그대로 글자 목록 · it.end: 줄 오른쪽 끝에 떨어뜨려 놓음(휴지통) */
function popMenu(btn,items,opt={}){      // opt.focus: 키보드로 연 메뉴면 첫 항목에 바로 포커스 · opt.find: 찾기 칸 · opt.at 'left': 단추 왼쪽에 맞춤
  if(POP&&POP._btn===btn){closePop();return}
  closePop();
  const m=h('div',{class:'pop',role:'menu'}),icons=!nativePick()&&btn.tagName!=='BUTTON';m._btn=btn;
  const run=it=>{if(it.keep){it.fn();build()}else{closePop();it.fn()}};
  const build=()=>{
    m.textContent='';let row=null;
    const L=(typeof items==='function'?items():items).filter(Boolean),pan=icons&&L.some(it=>it.ic),name=pan&&L[0].title;      // null 은 건너뜀 (조건부 항목)
    const cap=pan?h('div',{class:'pcap'},h('span',{},name||''),h('kbd',{})):null,say=it=>{cap.firstChild.textContent=it?it.label:name||'';cap.lastChild.textContent=it?keyText(it.hint||it.key||''):''};
    L.forEach((it,i)=>{
      if(pan&&it.ic){if(!row){row=h('div',{class:'prow'});m.append(row)}
        row.append(h('button',{class:'pic'+(it.on?' on':'')+(it.end?' end':''),role:'menuitem','aria-label':it.label,'data-key':it.key,onclick:()=>run(it),onmouseenter:()=>say(it),onmouseleave:()=>say(null),onfocus:()=>say(it),onblur:()=>say(null)},icon(it.ic),h('span',{},it.label)));return}
      const was=row;row=null;
      if(it==='sep'){if(!(was&&L[i+1]&&L[i+1].ic))m.append(h('div',{class:'psep'}))}
      else if(it.title){if(!(pan&&i===0))m.append(h('div',{class:'ptitle'},it.title))}
      else if(it.node)m.append(it.node);
      else{if(it.end&&i&&L[i-1]!=='sep')m.append(h('div',{class:'psep'}));m.append(h('button',{class:'pi'+(it.on?' on':''),role:'menuitem','data-key':it.key,onclick:()=>run(it)},h('span',{class:'ck'},it.ic?icon(it.ic):it.on?'✓':''),it.sw?h('i',{class:'psw',style:`background:${it.sw}`}):null,h('span',{class:'pl'},it.label,it.desc?h('small',{class:'pds'},it.desc):null),it.hint||it.key?h('kbd',{},keyText(it.hint||it.key)):null))}
    });
    if(pan){m.classList.add('pan');m.append(cap)}
    if(opt.find){const inp=h('input',{class:'cfind-i','aria-label':'찾기',placeholder:'찾기',oninput:()=>{const q=nameKey(inp.value);m.querySelectorAll('button.pi').forEach(b=>{b.hidden=!!q&&!nameKey(b.querySelector('.pl').textContent).includes(q)});m.querySelectorAll('.ptitle').forEach(t=>{t.hidden=!!q})},
      onkeydown:e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();const b=[...m.querySelectorAll('button.pi')].find(x=>!x.hidden);if(b&&inp.value.trim())b.click()}}});m.prepend(inp)}
  };
  build();
  document.body.append(m);
  const r=btn.getBoundingClientRect(),mw=m.offsetWidth;
  const mh=m.offsetHeight,up=r.bottom+6+mh>innerHeight-8&&r.top-6-mh>8;      // 아래 자리가 없으면 위로
  const x=btn.closest&&btn.closest('.bdock')?r.left+r.width/2-mw/2:opt.at==='left'?r.left:r.right-mw;
  m.style.left=Math.max(8,Math.min(innerWidth-mw-8,x))+'px';m.style.top=Math.max(8,Math.min(innerHeight-mh-8,up?r.top-6-mh:r.bottom+6))+'px';
  POP=m;
  if(opt.find)m.querySelector('.cfind-i').focus();
  else if(opt.focus){const f=m.querySelector('button.pi,button.pic');if(f)f.focus()}
}
/* 그 자리(x, y)에 메뉴 — 우클릭 · 메뉴에서 이어지는 다음 메뉴 */
function popAt(x,y,items,opt){
  const a=h('div',{style:`position:fixed;left:${x}px;top:${y}px;width:1px;height:1px`});document.body.append(a);
  popMenu(a,Array.isArray(items)?items.filter(Boolean).filter((it,k,L)=>!(it==='sep'&&(k===0||L[k-1]==='sep'||k===L.length-1))):items,{at:'left',...opt});a.remove();
}
const popNext=(x,y,items)=>()=>setTimeout(()=>popAt(x,y,items),0);
