/* ============ 집필실 원고를 키보드로 이어 다니기 (쓰는 칸은 features/write.js) ============
   ↑ ↓ 칸의 첫 줄 · 끝 줄에서 더 가면 앞 · 뒤 장면 (제목까지), ← → 는 글 끝에서
   ⌥↑ ⌥↓ 줄과 상관없이 바로 앞 · 뒤 글. 화의 끝에서는 앞 · 뒤 화, 화에 안 놓은 글은 기다리는 글 차례로
   ⌘Enter 새 글: 쓰던 화면 그대로 (화에서는 지금 장면 바로 다음) */
let WRMIR=null;
function wrEdge(ta,dir){      // 커서가 눈에 보이는 첫 줄(-1) · 끝 줄(1)에 있는지. 접힌 줄은 같은 너비로 다시 놓아 보고 앎
  const v=ta.value,p=ta.selectionStart;if(p!==ta.selectionEnd)return false;
  const a=p?v.lastIndexOf('\n',p-1)+1:0,z=v.indexOf('\n',p);if(dir<0?a>0:z>=0)return false;
  const cs=getComputedStyle(ta),m=WRMIR||(WRMIR=h('div',{'aria-hidden':'true'})),end=z<0?v.length:z,top=h('i'),at=h('i',{class:'at'}),to=h('i');
  m.style.cssText='position:fixed;left:-9999px;top:0;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word';
  for(const k of ['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing','wordBreak'])m.style[k]=cs[k];
  m.style.width=ta.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)+'px';
  m.replaceChildren(top,v.slice(a,p),at,v.slice(p,end),to);document.body.append(m);const ok=dir<0?at.offsetTop-top.offsetTop<4:to.offsetTop-at.offsetTop<4;m.remove();return ok;
}
function wrLand(t,where,x){      // where: -1 첫머리 · 1 글 끝. x 를 주면 그 줄에서 같은 가로 자리로
  t.focus({preventScroll:true});let p=where<0?0:t.value.length;t.setSelectionRange(p,p);
  const scr=t.closest('.wrscr')||t.closest('.wrwell');if(!scr)return;
  const r=t.getBoundingClientRect(),s=scr.getBoundingClientRect(),y=where<0?r.top:r.bottom,pad=Math.min(90,s.height/4);
  if(y<s.top+pad)scr.scrollTop-=s.top+pad-y;else if(y>s.bottom-pad)scr.scrollTop+=y-s.bottom+pad;
  if(x==null||t.tagName!=='TEXTAREA'||!document.caretPositionFromPoint)return;
  const q=t.getBoundingClientRect(),lh=parseFloat(getComputedStyle(t).lineHeight)||24,c=document.caretPositionFromPoint(Math.max(q.left+16,Math.min(q.right-2,x)),where<0?q.top+lh/2:q.bottom-lh/2);
  if(c&&c.offsetNode===t)t.setSelectionRange(c.offset,c.offset);
}
function wrSee(t){      // 칸의 크기가 바뀐 뒤: 커서가 있는 줄이 보이게 스크롤
  const scr=t.closest('.wrscr,.wrwin');if(!scr)return;const cs=getComputedStyle(t),m=h('div',{'aria-hidden':'true'}),at=h('i',{},'\u200b');
  m.style.cssText='position:fixed;left:-9999px;top:0;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word';for(const k of ['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing','wordBreak'])m.style[k]=cs[k];
  m.style.width=t.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)+'px';m.append(t.value.slice(0,t.selectionEnd),at);document.body.append(m);const y0=at.offsetTop,lh=parseFloat(cs.lineHeight)||28;m.remove();
  const s=scr.getBoundingClientRect(),y=t.getBoundingClientRect().top+parseFloat(cs.paddingTop)+y0,pad=Math.min(40,s.height/5);
  if(y<s.top+pad)scr.scrollTop-=s.top+pad-y;else if(y+lh>s.bottom-pad)scr.scrollTop+=y+lh-s.bottom+pad;
}
function wrCaretX(ta){      // 커서의 가로 자리 (wrEdge 가 막 놓아 본 줄에서)
  const m=WRMIR,i=m&&m.querySelector('.at'),cs=getComputedStyle(ta);if(!i)return null;document.body.append(m);const x=i.offsetLeft;m.remove();return ta.getBoundingClientRect().left+parseFloat(cs.paddingLeft)+parseFloat(cs.borderLeftWidth)+x;
}
const wrStops=()=>[...document.querySelectorAll('.wrpage .wrtitle'),...wrTas()];
function wrStep(dir){      // ⌥↑ ⌥↓
  const w=wrNow(),L=wrTas(),i=L.indexOf(document.activeElement);
  if(w.page&&w.ep){
    const t=L[(i<0?L.findIndex(x=>x.dataset.id===w.id):i)+dir];if(t)return wrLand(t,1);
    const k=S.episodes.findIndex(e=>e.id===w.ep)+dir,ep=S.episodes[k];if(!ep)return;
    return dir<0?wrOpenEp(k,true):wrGo({id:ep.cardIds.find(cardById)||null,ep:ep.id,page:true,tab:null,foc:true});
  }
  const all=w.all||w.page?wtSort(wrWait()):wrWait(),k=w.id?all.findIndex(c=>c.id===w.id):-1,c=all[k+dir];
  if(c)wrGo({id:c.id,page:!!w.page,foc:true});else if(k===0&&dir<0)wrBlank();
}
function wrScene(){      // 지금 장면 바로 다음에 빈 칸. 이미 비어 있으면 거기로
  const L=wrTas(),i=Math.max(0,L.includes(document.activeElement)?L.indexOf(document.activeElement):L.findIndex(t=>t.dataset.id===(wrNow().id||''))),cur=L[i],nx=L[i+1];
  if(!cur.dataset.id)return wrLand(cur,1);if(nx&&!nx.dataset.id)return wrLand(nx,1);
  const t=wrTa(null,'새 장면');cur.after(t);wrLand(t,1);
}
function wrKey(e,t){      // 쓰는 칸 · 제목의 keydown
  if((e.key==='Enter'||e.code==='Enter'||e.code==='NumpadEnter')&&modKey(e)){e.preventDefault();e.stopPropagation();if(e.isComposing||e.keyCode===229){t.blur();setTimeout(wrBlank,0)}else wrBlank();return}      // 한글 조합 중이면 글자가 확정된 뒤에
  if(e.isComposing||e.keyCode===229||e.shiftKey||e.metaKey||e.ctrlKey)return;
  const dir={ArrowUp:-1,ArrowLeft:-1,Backspace:-1,ArrowDown:1,ArrowRight:1}[e.key],ud=e.key==='ArrowUp'||e.key==='ArrowDown',title=t.tagName==='INPUT';
  if(title&&e.key==='Enter'){e.preventDefault();return wrLand(wrTas()[0],-1)}
  if(!dir)return;if(e.altKey){if(ud){e.preventDefault();e.stopPropagation();wrStep(dir)}return}
  if(!wrNow().page)return;
  const L=wrStops(),to=L[L.indexOf(t)+dir],n=t.value.length,p=t.selectionStart,flat=p===t.selectionEnd;if(!to||!flat)return;
  if(e.key==='Backspace'){if(title||n||t.dataset.id)return}      // 빈 칸에서 지우면 앞 장면 끝으로
  else if(!ud){if(p!==(dir<0?0:n))return}
  else if(!title&&!wrEdge(t,dir))return;
  e.preventDefault();wrLand(to,dir<0?1:-1,ud&&!title?wrCaretX(t):null);
}
