/* ============ 집중 모드의 편의 도구 ============
   - 옆 메모 (⌥M): 쓰다가 떠오른 다른 생각을 한 줄 적어 두기. Enter 면 이 보드에 메모 카드로 두고 쓰던 자리로 (넘기는 순서에는 안 끼움)
   - 인물 슬쩍 보기 (⌥I): 커서 가까이 나온 인물 · 설정의 소개 · 항목 · 위키를 오른쪽에 잠깐. 글에 나온 이름이 여럿이면 위쪽 이름으로 바꿔 봄
   - 보드 바꾸기: 왼쪽 위 인물 이름을 누르거나 ⌥↑ ⌥↓ — 집중 모드를 나가지 않고 다른 인물(설정) 보드로
   - 카드 찾기 (⌥J · ⌘F): 이 보드 카드를 글자로 걸러서 바로 그 카드 · 그 글자 자리로
   - 기호 바꾸기: -- → —, ... → … (⋯ 설정에서 끄기). 줄 처음 — 다음에 - 를 치면 구분선 (--- 와 같음, features/divider.js)
   - 마친 뒤 정리: 집중 모드를 닫으면 이번에 쓴 카드를 모아 분류 · 별을 한 번에 (⋯ 설정에서 끄기) */
const zenSymOn=()=>UIP.zenSym!==false;
const zenSumOn=()=>UIP.zenSum!==false;
const zToolTa=()=>ZEN&&ZEN.el.querySelector('.zta');
function zToolBack(){const t=zToolTa();if(t){if(ZV&&!ZFREE.has(ZV.v)){t.focus();t.setSelectionRange(t.value.length,t.value.length)}else t.focus()}}
function zToolClose(){      // 열려 있는 도구 하나 닫기 (Esc). 닫은 게 있으면 true
  if(!ZEN)return false;const o=ZEN.el.querySelector('.zjump,.zmemo');
  if(o){o.remove();zToolBack();return true}
  if(ZEN.peek){ZEN.peek=null;zenPeekMount();zToolBack();return true}
  return false;
}

/* --- 기호 바꾸기: 편집창에 막 친 글자 하나를 보고 (divider.js 의 oninput 에서) --- */
function zenSymFix(ta,e){
  if(!zenSymOn()||e.isComposing||e.inputType!=='insertText'||ta.selectionStart!==ta.selectionEnd)return;
  const v=ta.value,p=ta.selectionStart;
  if(e.data==='-'&&v.slice(p-2,p)==='--'&&v[p-3]!=='-')ta.setRangeText('—',p-2,p,'end');      // -- → — (한 번 더 - 를 치면 —— 처럼 이어 붙음)
  else if(e.data==='.'&&v.slice(p-3,p)==='...'&&v[p-4]!=='.')ta.setRangeText('…',p-3,p,'end');
}

/* --- 옆 메모 --- */
const zMemoKind=()=>{const k=S.kinds.find(x=>kindDest(x)==='wiki');return k?k.id:defKindFor(ZEN.key)};
function zenMemo(){
  if(!ZEN||ZEN.phone)return;const old=ZEN.el.querySelector('.zmemo');if(old){old.remove();zToolBack();return}
  zToolClose();
  const inp=h('input',{type:'text',placeholder:'떠오른 생각을 한 줄 적어 두세요',maxlength:400,
    onkeydown:e=>{
      if(e.isComposing)return;
      if(e.key==='Enter'){e.preventDefault();const t=inp.value.trim();box.remove();if(t){snap();const c=zenCreate(t,zMemoKind());save();zenMadeUpdate();toast(`옆 메모를 ‘${kindOf(c.kind).name}’ 카드로 두었어요`)}zToolBack()}
    }});
  const box=h('div',{class:'zmemo',onmousedown:e=>{if(e.target!==inp)e.preventDefault()}},h('b',{},'옆 메모'),inp,h('span',{class:'zth'},keyText('Enter 두기 · Esc 닫기')));
  ZEN.el.append(box);inp.focus();
}

/* --- 인물 슬쩍 보기 --- */
function zPeekIds(){      // 커서에 가까운 이름부터 · 그다음 카드에 이어진 인물 · 지금 보드 인물
  const ta=zToolTa(),out=new Map();if(!ta)return [];
  const low=ta.value.toLowerCase(),pos=ta.selectionStart;
  S.characters.forEach(c=>terms(c).forEach(t=>{for(let i=low.indexOf(t);i>=0;i=low.indexOf(t,i+1)){
    const d=pos<i?i-pos+.5:pos>i+t.length?pos-i-t.length:0;if(!out.has(c.id)||out.get(c.id)>d)out.set(c.id,d)}}));
  const ids=[...out.keys()].sort((a,b)=>out.get(a)-out.get(b));
  const c=cardById(ZEN.ids[ZEN.i]);if(c)eff(c).forEach(id=>{if(!ids.includes(id))ids.push(id)});
  if(charById(ZEN.key)&&!ids.includes(ZEN.key))ids.push(ZEN.key);
  return ids.filter(id=>charById(id));
}
const zHtmlText=s=>new DOMParser().parseFromString(String(s||'').replace(/<\/(p|li|h\d|div|blockquote)>|<br\s*\/?>/gi,'$&\n'),'text/html').body.textContent.replace(/\n{3,}/g,'\n\n').trim();
function zenPeek(){
  if(!ZEN||ZEN.phone)return;
  if(ZEN.peek){ZEN.peek=null;zenPeekMount();return}
  const ids=zPeekIds();if(!ids.length)return toast('이 카드에는 인물 · 설정 이름이 없어요');
  ZEN.peek={ids,id:ids[0]};zenPeekMount();
}
function zenPeekMount(){      // zenDraw 가 화면을 다시 그린 뒤에도 다시 붙임
  if(!ZEN)return;const old=ZEN.el.querySelector('.zpeek');if(old)old.remove();
  const P=ZEN.peek;if(!P)return;const c=charById(P.id);if(!c){ZEN.peek=null;return}
  const sec=(t,...kids)=>kids.some(Boolean)?h('div',{class:'zpsec'},t?h('div',{class:'zpt'},t):null,...kids):null;
  const fields=(c.fields||[]).filter(f=>String(f.value||'').trim()),row=entRow(c.id),wiki=row?zHtmlText(row.body):'';
  const chips=P.ids.length>1?h('div',{class:'zpchips'},...P.ids.map(id=>{const x=charById(id);return h('button',{class:id===P.id?'on':'',onclick:()=>{P.id=id;zenPeekMount()}},h('i',{style:`background:${x.color}`}),x.name)})):null;
  const box=h('aside',{class:'zpeek','aria-label':`${c.name} 슬쩍 보기`,onmousedown:e=>e.preventDefault()},
    h('div',{class:'zphead'},h('i',{style:`background:${c.color}`}),h('b',{},c.name),c.role?h('span',{class:'zprole'},c.role):null,h('span',{class:'sp'}),h('button',{class:'zpx',title:keyText('닫기 (⌥I · Esc)'),onclick:()=>{ZEN.peek=null;zenPeekMount()}},'✕')),
    chips,
    h('div',{class:'zpbody'},
      (c.aliases||[]).length?h('div',{class:'zpal'},'다른 이름 · ',c.aliases.join(', ')):null,
      sec(null,c.summary?h('p',{},c.summary):null),
      sec('목표',c.longGoal?h('p',{},c.longGoal):null),
      sec(null,c.memo?h('p',{},c.memo):null),
      fields.length?h('dl',{class:'zpf'},...fields.flatMap(f=>[h('dt',{},f.label),h('dd',{},f.value)])):null,
      sec('위키',wiki?h('p',{class:'zpw'},wiki.length>1200?wiki.slice(0,1200)+'…':wiki):null),
      !(c.summary||c.longGoal||c.memo||fields.length||wiki)?h('p',{class:'zpempty'},'아직 적어 둔 내용이 없어요'):null));
  ZEN.el.append(box);
}

/* --- 보드 바꾸기 --- */
const zBoardKeys=()=>['none',...S.characters.map(c=>c.id)];
const zBoardName=k=>{const c=charById(k);return c?c.name:'미분류'};
function zenBoard(key){
  if(!ZEN||ZEN.phone||key===ZEN.key||!(key==='none'||charById(key)))return;
  zenTidy(ZEN.ids[ZEN.i]);
  const list=zenHeads(boardCards(key).filter(c=>!c.discarded).sort((a,b)=>(a.created||0)-(b.created||0)));
  Object.assign(ZEN,{key,ids:list.map(c=>c.id),i:Math.max(0,list.length-1),seen:[],dir:0,peek:null});UI.sel=key;      // 닫으면 이 보드가 보임
  if(!ZEN.ids.length)zenNew();else zenDraw();
  toast(`${zBoardName(key)} 보드 · ${ZEN.ids.length}장`);
}
function zenBoardStep(d){const K=zBoardKeys(),i=K.indexOf(ZEN.key);zenBoard(K[(i+d+K.length)%K.length])}
function zenBoardMenu(btn){
  const n=k=>boardCards(k).filter(c=>!c.discarded).length,item=(k,c)=>({label:c?c.name:'미분류',sw:c?c.color:'var(--sub)',hint:String(n(k)),on:k===ZEN.key,fn:()=>zenBoard(k)});
  const ch=S.characters.filter(c=>c.kind!=='setting'),st=S.characters.filter(c=>c.kind==='setting');
  popMenu(btn,[{title:keyText('보드 바꾸기 (⌥↑ ⌥↓)')},...ch.map(c=>item(c.id,c)),...(st.length?[{title:'설정'},...st.map(c=>item(c.id,c))]:[]),'sep',item('none',null)]);
}

/* --- 카드 찾기 --- */
const zUnitText=id=>zUnit(id).map(x=>x.text||'').join('\n'+ZDIV+'\n');
function zenJump(){
  if(!ZEN||ZEN.phone)return;const old=ZEN.el.querySelector('.zjump');if(old){old.remove();zToolBack();return}
  zToolClose();
  let sel=0,hits=[];
  const list=h('div',{class:'zjl',role:'listbox'});
  const go=k=>{const x=hits[k];if(!x)return;box.remove();const at=ZEN.ids.indexOf(x.id);if(at<0)return;
    if(at===ZEN.i){const t=zToolTa();if(t){t.focus();t.setSelectionRange(x.at,x.at)}return}
    ZEN.selAt=x.at;zenSwitch(x.id,at>ZEN.i?1:-1)};
  const draw=()=>{
    const q=inp.value.trim().toLowerCase();
    hits=ZEN.ids.map((id,k)=>{const t=zUnitText(id),i=q?t.toLowerCase().indexOf(q):t.length;return i<0?null:{id,k,t,at:q?i:t.length,i}}).filter(Boolean).reverse();      // 최근 카드부터
    sel=Math.min(sel,Math.max(0,hits.length-1));
    list.replaceChildren(...hits.slice(0,80).map((x,j)=>{
      const flat=x.t.replace(/\s+/g,' ').trim(),s=q?Math.max(0,flat.toLowerCase().indexOf(q)-18):0,piece=(s?'…':'')+flat.slice(s,s+90);
      const m=q?piece.toLowerCase().indexOf(q):-1;
      return h('button',{class:'zji'+(j===sel?' zsel':''),role:'option','aria-selected':String(j===sel),onmousedown:e=>e.preventDefault(),onclick:()=>go(j)},h('span',{class:'zjn'},`${x.k+1}`),
        h('span',{class:'zjt'},...(m<0?[piece||'(빈 카드)']:[piece.slice(0,m),h('mark',{},piece.slice(m,m+q.length)),piece.slice(m+q.length)])),x.k===ZEN.i?h('span',{class:'zjc'},'지금'):null)}));
    if(!hits.length)list.append(h('div',{class:'zje'},'맞는 카드가 없어요'));
    const on=list.querySelector('.zji.zsel');if(on)on.scrollIntoView({block:'nearest'});
  };
  const inp=h('input',{type:'search',placeholder:`이 보드 ${ZEN.ids.length}장에서 찾기`,oninput:()=>{sel=0;draw()},
    onkeydown:e=>{if(e.isComposing)return;
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();sel=Math.max(0,Math.min(hits.length-1,sel+(e.key==='ArrowDown'?1:-1)));draw()}
      else if(e.key==='Enter'){e.preventDefault();go(sel)}}});
  const box=h('div',{class:'zjump',role:'dialog','aria-label':'카드 찾기'},h('div',{class:'zjh'},inp,h('span',{class:'zth'},keyText('↑↓ · Enter · Esc'))),list);
  ZEN.el.append(box);draw();inp.focus();
}

/* --- 키보드: 집중 모드 키 처리(divider.js) 맨 앞에서. 받았으면 true --- */
function zenToolKey(e){
  if(ZEN.phone)return false;const k=e.code,alt=e.altKey&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey;
  if(e.key==='Escape'&&!POP&&zToolClose()){e.preventDefault();e.stopPropagation();return true}
  if(alt&&k==='KeyM'){e.preventDefault();e.stopPropagation();zenMemo();return true}
  if(alt&&k==='KeyI'){e.preventDefault();e.stopPropagation();zenPeek();return true}
  if((alt&&k==='KeyJ')||((e.metaKey||e.ctrlKey)&&!e.altKey&&!e.shiftKey&&k==='KeyF')){e.preventDefault();e.stopPropagation();zenJump();return true}
  if(alt&&(k==='ArrowUp'||k==='ArrowDown')){e.preventDefault();e.stopPropagation();zenBoardStep(k==='ArrowUp'?-1:1);return true}
  return false;
}

/* --- 이번 집중의 셈: 늘어난 글자 수(공백 · 구분선 빼고, 붙여 넣은 글은 빼고) · 쓴 시간(20초 넘게 쉰 동안은 빼고) --- */
const zCountOf=v=>v.split('\n').filter(l=>!DIVRE.test(l)).join('').replace(/\s/g,'').length;
function zenStatIn(ta,e){
  if(!ZEN||!ZEN.st)return;const st=ZEN.st,n=zCountOf(ta.value),d=n-(ta._zn??n);ta._zn=n;
  if(/^insertFrom(Paste|Drop)/.test(e.inputType||''))return;
  st.add+=d;const now=Date.now();if(st.last&&now-st.last<20000)st.act+=now-st.last;st.last=now;
}
function zenStatLine(st){      // '1,240자 · 23분 · 분당 54자' (쓴 게 없으면 null)
  if(!st||st.add<=0)return null;const m=st.act/60000,out=[`${st.add.toLocaleString()}자`,m<1?'1분 안':`${Math.round(m)}분`];
  if(m>=.5)out.push(`분당 ${Math.round(st.add/m).toLocaleString()}자`);
  return out.join(' · ');
}

/* --- 마친 뒤 정리: zenClose 가 부름 (made: 이번에 만든 카드 id · st: 이번 집중의 셈) --- */
let ZSUM=null;
function zenSumClose(){if(ZSUM){ZSUM.remove();ZSUM=null}}
function zenSummary(made,st){
  zenSumClose();if(!zenSumOn())return;
  const cards=[...made].map(cardById).filter(c=>c&&!c.discarded&&(c.text||'').trim());if(!cards.length)return;
  const row=c=>{
    const k=kindOf(c.kind);
    const kb=h('button',{class:'zskind','data-pop':'1',title:'분류 바꾸기',onclick:()=>popMenu(kb,S.kinds.map(kk=>({label:kk.name,sw:kk.colorMode==='random'?RANDOM_BG:kk.color,on:kk.id===c.kind,fn:()=>{edit(()=>{c.kind=kk.id;delete c.color;if(kk.colorMode==='random')c.color=randomCardColor();stamp(c)});renderAll();r.replaceWith(row(c))}})))},
      h('i',{style:`background:${k.colorMode==='random'?cardColor(c):k.color}`}),k.name);
    const st=h('button',{class:'zsstar'+(c.star?' on':''),title:c.star?'꼭 쓸 것 — 다시 누르면 해제':'꼭 쓸 것 표시',onclick:()=>{edit(()=>{if(c.star)delete c.star;else c.star=true;stamp(c)});renderAll();r.replaceWith(row(c))}},c.star?'★':'☆');
    const r=h('div',{class:'zsrow2'},kb,h('button',{class:'zstx',title:'보드에서 보기',onclick:()=>{if(cardById(c.id))selectCard(c.id)}},(c.text||'').replace(/\s+/g,' ').trim().slice(0,70)),st);
    return r;
  };
  ZSUM=h('div',{class:'zsum',role:'dialog','aria-label':'이번에 쓴 카드'},
    h('div',{class:'zshd'},h('b',{},`이번에 쓴 카드 ${cards.length}장`),h('span',{class:'sp'}),h('button',{class:'zpx',title:'닫기 (Esc)',onclick:zenSumClose},'✕')),
    zenStatLine(st)?h('div',{class:'zsstat',title:'공백 빼고 늘어난 글자 수 · 20초 넘게 쉰 시간은 빼고 잰 쓴 시간 · 붙여 넣은 글은 안 셈'},zenStatLine(st)):null,
    h('div',{class:'zslist'},...cards.map(row)),
    h('div',{class:'zsft'},h('span',{},'분류 · 별을 여기서 바로 붙여요'),h('span',{class:'sp'}),h('button',{class:'on',onclick:zenSumClose},'다 했어요')));
  document.body.append(ZSUM);
}
document.addEventListener('keydown',e=>{if(ZSUM&&e.key==='Escape'&&!POP&&!ZEN){e.preventDefault();e.stopPropagation();zenSumClose()}},true);
