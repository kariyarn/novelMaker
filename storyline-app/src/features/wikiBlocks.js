/* ---------- 위키 표 · 사진 · 가지 그림 ----------
   사진은 본문에 <img data-img="id"> 자리만 두고, 그림은 앱 전체 저장소의 i-<id> (리포트 이미지와 같은 길로 동기화 · storage/feedback.js) */
const WK_IMG=/^wk[a-z0-9]{4,40}$/i;
function wkPics(root){root.querySelectorAll('img[data-img]').forEach(m=>{const o=FB()&&fbGet('i-'+m.dataset.img),ok=!!(o&&/^data:image\//.test(o.data||''));m.classList.toggle('gone',!ok);m.alt=ok?'사진':'사진을 받는 중이거나 이 기기에 없어요';if(ok&&m.getAttribute('src')!==o.data)m.src=o.data})}
function wkCleanTable(t,walk){      // 줄 · 칸만 남긴 표 (칸을 합친 표는 풀어서)
  const out=document.createElement('table'),tb=document.createElement('tbody');
  for(const tr of [...t.querySelectorAll('tr')].filter(x=>x.closest('table')===t).slice(0,200)){
    const r=document.createElement('tr');
    for(const c of [...tr.children].filter(x=>/^T[DH]$/.test(x.tagName)).slice(0,20)){const d=document.createElement(c.tagName);walk(c,d);r.append(d)}
    if(r.children.length)tb.append(r)}
  const n=Math.max(0,...[...tb.children].map(r=>r.children.length));[...tb.children].forEach(r=>{while(r.children.length<n)r.append(document.createElement('td'))});
  if(!n)return null;out.append(tb);return out;
}
const wkCellAt=body=>{const s=getSelection();let n=s.anchorNode;while(n&&n.nodeType!==1)n=n.parentNode;const c=n&&n.closest('td,th');return c&&body.contains(c)?c:null};
function wkCaret(el){const s=getSelection(),r=document.createRange();r.selectNodeContents(el);r.collapse(false);s.removeAllRanges();s.addRange(r)}
const wkTouched=body=>body.dispatchEvent(new Event('input'));
function wkTail(body){const l=body.lastElementChild;if(l&&l.tagName==='TABLE'){const p=document.createElement('p');p.append(document.createElement('br'));body.append(p)}}      // 표가 맨 끝이면 그 아래에 이어 쓸 줄
function wkTop(body){      // 커서가 있는 맨 위 층 문단 (없으면 맨 끝)
  const s=getSelection();let n=s.anchorNode;if(!n||!body.contains(n)||n===body)return body.lastElementChild;while(n.parentNode!==body)n=n.parentNode;return n;
}
function wkPutBlock(body,el,at){const t=at&&at.parentNode===body?at:wkTop(body);if(t&&t.nodeType===1&&t.tagName==='P'&&!t.textContent.trim()&&!t.querySelector('img'))t.replaceWith(el);else if(t)t.after(el);else body.append(el);wkTail(body)}
function wkTableNew(body){
  const row=t=>h('tr',{},...[0,1,2].map(()=>h(t,{},h('br')))),t=h('table',{},h('tbody',{},row('th'),row('td'),row('td')));
  body.focus();wkPutBlock(body,t);wkCaret(t.querySelector('th'));wkTouched(body);
}
function wkCellKey(e,body){      // 표 안: Tab 다음 칸 (마지막 칸이면 새 줄) · ⇧Tab 앞 칸 · Enter 는 칸 안에서 줄바꿈
  const c=wkCellAt(body);if(!c||e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return false;
  if(e.key==='Enter'){e.preventDefault();e.stopPropagation();document.execCommand('insertLineBreak');return true}
  if(e.key!=='Tab')return false;
  e.preventDefault();e.stopPropagation();const L=[...c.closest('table').querySelectorAll('td,th')],i=L.indexOf(c)+(e.shiftKey?-1:1);
  if(i<0)return true;if(i>=L.length)wkTableDo(body,c,'row');else wkCaret(L[i]);return true;
}
function wkTableDo(body,c,what){
  const t=c.closest('table'),tr=c.parentNode,i=[...tr.children].indexOf(c),rows=[...t.querySelectorAll('tr')],cell=x=>h(x,{},h('br'));let go=c;
  if(what==='row'){const r=h('tr',{},...[...tr.children].map(()=>cell('td')));tr.after(r);go=r.children[0]}
  else if(what==='col'){rows.forEach(r=>{const x=r.children[i];if(x)x.after(cell(x.tagName))});go=tr.children[i+1]}
  else if(what==='delrow'){go=(tr.nextElementSibling||tr.previousElementSibling);tr.remove();if(!go){t.remove();go=null}else go=go.children[Math.min(i,go.children.length-1)]}
  else if(what==='delcol'){if(tr.children.length<2){t.remove();go=null}else{go=tr.children[i+1]||tr.children[i-1];rows.forEach(r=>r.children[i]&&r.children[i].remove())}}
  else{t.remove();go=null}
  body.focus();if(go)wkCaret(go);else if(body.lastElementChild)wkCaret(body.lastElementChild);wkTouched(body);
}
const wkTableItems=(body,c)=>[{title:'표'},{label:'아래에 줄 넣기',fn:()=>wkTableDo(body,c,'row')},{label:'오른쪽에 칸 넣기',fn:()=>wkTableDo(body,c,'col')},'sep',{label:'이 줄 지우기',fn:()=>wkTableDo(body,c,'delrow')},{label:'이 칸(세로) 지우기',fn:()=>wkTableDo(body,c,'delcol')},{label:'표 지우기',fn:()=>wkTableDo(body,c,'del')}];
async function wkPicFiles(files,body){
  const L=[...files].filter(f=>/^image\//.test(f.type));if(!L.length||!FB())return;
  const at=wkTop(body);
  for(const f of L){const u=URL.createObjectURL(f);
    try{const data=await fbShrink(u),id='wk'+uid()+uid();if(!fbPut('i-'+id,{id,data}))throw new Error('저장하지 못함');
      if(!body.isConnected)return;
      const p=h('p',{},h('img',{'data-img':id}));wkPics(p);wkPutBlock(body,p,at);if(!p.nextElementSibling)body.append(h('p',{},h('br')));wkCaret(p.nextElementSibling);wkTouched(body)}
    catch(e){logErr('위키 사진',e);notice('이 사진은 넣지 못했어요. png 나 jpg 로 다시 해 주세요')}
    finally{URL.revokeObjectURL(u)}}
}
function wkInsertMenu(btn,body){
  const c=wkCellAt(body),file=h('input',{type:'file',accept:'image/*',multiple:true,style:'display:none',onchange:e=>{wkPicFiles(e.target.files,body);file.remove()}});
  popMenu(btn,c?wkTableItems(body,c):[{label:'표',key:'T',fn:()=>wkTableNew(body)},...(FB()?[{label:'사진…',key:'P',hint:'붙여넣기도 돼요',fn:()=>{document.body.append(file);file.click()}}]:[])]);
}
function wkBlockCtx(e,body){      // 우클릭: 표는 줄 · 칸 · 사진은 크게 보기 · 빼기
  const c=e.target.closest('td,th'),m=e.target.closest('img[data-img]');if(!c&&!m)return;
  e.preventDefault();const a=wkAnchor({x:e.clientX,y:e.clientY});
  popMenu(a,m?[{label:'크게 보기',fn:()=>fbView(m.src)},{label:'사진 빼기',fn:()=>{m.remove();wkTouched(body)}}]:wkTableItems(body,c));
}

/* 가지 그림 (몰아 보기에서 글 대신): 문서 제목만 왼쪽에서 오른쪽으로 · 누르면 그 문서 · 숫자를 누르면 접기 */
const WM={w:190,h:30,gx:44,gy:8};
function wkMapView(p){
  const fold=UI.wkMapFold=UI.wkMapFold||new Set(),N=[];let y=0;
  const put=(id,r,d)=>{const kids=rowKids(id),open=r?!fold.has(id):true,n={r,d,kids:kids.length,open,ch:[]};N.push(n);
    if(open)n.ch=kids.map(k=>put(k.id,k,d+1));
    if(n.ch.length)n.y=(n.ch[0].y+n.ch[n.ch.length-1].y)/2;else{n.y=y;y+=WM.h+WM.gy}
    return n};
  const base=p.length?rowById(p[p.length-1]):null;put(base?base.id:null,base,0);
  const X=n=>n.d*(WM.w+WM.gx),W=Math.max(...N.map(X))+WM.w+40,H=Math.max(y,WM.h),NSS='http://www.w3.org/2000/svg',svg=document.createElementNS(NSS,'svg');
  svg.setAttribute('width',W);svg.setAttribute('height',H);svg.setAttribute('aria-hidden','true');
  N.forEach(n=>n.ch.forEach(c=>{const a=X(n)+WM.w,b=X(c),y1=n.y+WM.h/2,y2=c.y+WM.h/2,q=document.createElementNS(NSS,'path');q.setAttribute('d',`M${a} ${y1}C${a+WM.gx/2} ${y1} ${b-WM.gx/2} ${y2} ${b} ${y2}`);svg.append(q)}));
  return h('div',{class:'wkmap'},h('div',{class:'wkmapin',style:`width:${W}px;height:${H}px`},svg,...N.map(n=>h('div',{class:'wkmn'+(n.d?'':' root'),style:`left:${X(n)}px;top:${n.y}px;width:${WM.w}px;height:${WM.h}px`},
    h('button',{class:'wkmt'+(n.r&&wkBlank(n.r)?' blank':''),title:n.r?rowTitle(n.r):'작품 첫 화면',onclick:()=>{UI.wkRead=null;wkSetPath(n.r?wkPathOf(n.r):[])}},n.r?rowTitle(n.r):wkWorkName()),
    n.r&&n.kids?h('button',{class:'wkmf',title:n.open?'접기':'펴기','aria-expanded':n.open?'true':'false',onclick:()=>{const s=document.querySelector('.wkmap'),at=[s.scrollLeft,s.scrollTop];n.open?fold.add(n.r.id):fold.delete(n.r.id);renderMid();const t=document.querySelector('.wkmap');if(t)[t.scrollLeft,t.scrollTop]=at}},n.open?'−':String(n.kids)):null))));
}
