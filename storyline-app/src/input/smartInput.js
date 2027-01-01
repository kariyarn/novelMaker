/* ---------- 스마트 입력: 둥근 따옴표 · 열고 닫는 괄호류 자동 닫기 · 말줄임표 (앱에서 글을 쓰는 칸 모두) ---------- */
(function(){
  /* 글을 쓰는 칸은 모두. 빼는 것: 폰 쓰기 칸(phone.js 가 따로 함) · 암호 · 주소 · 번호 · 찾기 · 아이콘 칸 */
  const SEL='textarea:not(.phta),input:is([type="text"],:not([type])):not(.pwin,[spellcheck="false"],[inputmode],[placeholder^="https"],.icin,.cfind-i,.lfind,.gsearch,.spotin,.psearch)';
  const PAIR={'“':'”','‘':'’','「':'」','『':'』','[':']','(':')','《':'》','〈':'〉'};
  const CYC=[['[',']'],['「','」'],['『','』'],['《','》']];
  const EXTRA={'"':'"',"'":"'",'＂':'＂','＇':'＇','（':'）','［':'］','｛':'｝','〈':'〉','【':'】','〔':'〕','〖':'〗','〘':'〙','‹':'›','«':'»','‚':'‘','„':'“'};      // 곧은 따옴표 · 전각 괄호 · 기타 짝
  const REV={};Object.keys(PAIR).forEach(o=>REV[PAIR[o]]=o);
  const put=(el,t,back)=>{if(!document.execCommand('insertText',false,t)){const a=el.selectionStart;el.setRangeText(t,a,el.selectionEnd,'end');el.dispatchEvent(new Event('input',{bubbles:true}))}
    if(back)el.setSelectionRange(el.selectionStart-back,el.selectionStart-back)};
  const roomAfter=n=>!n||/[\s)\]}.,!?…”’」』》〉]/.test(n);      // 뒤에 글자가 바로 붙어 있지 않을 때만 자동으로 닫음
  document.addEventListener('beforeinput',e=>{
    const el=e.target;if(!el.matches||!el.matches(SEL)||el.readOnly)return;
    if(e.inputType==='deleteContentBackward'&&!e.isComposing&&el.selectionStart===el.selectionEnd){      // 빈 따옴표 · 괄호 쌍에서 여는 글자를 지우면 닫는 글자도 함께 지움
      const v=el.value,a=el.selectionStart,pv=v[a-1],nx=v[a];
      if(pv&&nx&&(PAIR[pv]===nx||EXTRA[pv]===nx)){e.preventDefault();el.setSelectionRange(a-1,a+1);if(!document.execCommand('delete')){el.setRangeText('',a-1,a+1,'end');el.dispatchEvent(new Event('input',{bubbles:true}))}}
      return;
    }
    if(e.isComposing||e.inputType!=='insertText'||!e.data||e.data.length!==1)return;
    const v=el.value,a=el.selectionStart,b=el.selectionEnd,prev=v[a-1]||'',next=v[b]||'',ch=e.data;
    if(ch==='"'||ch==="'"){
      const dbl=ch==='"',open=dbl?'“':'‘',close=dbl?'”':'’';
      const par=v.slice(v.lastIndexOf('\n',a-1)+1,a),unclosed=par.lastIndexOf(open)>par.lastIndexOf(close);
      const opening=!prev||/[\s(\[{“‘「『—\-\/]/.test(prev)||(!/[\p{L}\p{N}]/u.test(prev)&&!unclosed);
      e.preventDefault();
      if(a===b&&next===close&&!opening){el.setSelectionRange(a+1,a+1);return}      // 이미 닫혀 있으면 넘어감
      if(opening&&roomAfter(next)){put(el,open+close,1);return}
      put(el,opening?open:close);return;
    }
    if(ch==='['&&a===b){      // 여는 괄호 바로 뒤에서 [ 를 또 누르면 [ ] → 「 」 → 『 』 → 《 》 → [ ] 순서로 바꿈
      const k=CYC.findIndex(x=>x[0]===prev);
      if(k>=0){
        e.preventDefault();const cur=CYC[k],nw=CYC[(k+1)%CYC.length];
        const nl=v.indexOf('\n',a),lim=nl<0?v.length:nl,j=v[a]===cur[1]?a:(()=>{const x=v.indexOf(cur[1],a);return x>=0&&x<lim?x:-1})();
        if(j>=0){el.setSelectionRange(a-1,j+1);put(el,nw[0]+v.slice(a,j)+nw[1])}else{el.setSelectionRange(a-1,a);put(el,nw[0])}
        el.setSelectionRange(a,a);return;
      }
    }
    if(PAIR[ch]){      // 「 『 [ ( ‘ “ 같은 여는 글자: 닫는 글자도 함께
      if(roomAfter(next)){e.preventDefault();put(el,ch+PAIR[ch],1)}
      return;
    }
    if(REV[ch]&&a===b&&next===ch){e.preventDefault();el.setSelectionRange(a+1,a+1);return}      // 닫는 글자 위에서 치면 넘어감
    if(ch==='.'&&a===b&&v.slice(a-2,a)==='..'){e.preventDefault();el.setSelectionRange(a-2,a);put(el,'…')}
  },true);
  /* 한글 입력 보완: 글자를 조합하던 중에 . 이나 " 를 치면 그 입력이 ‘조합 중’으로 들어와 위에서 건너뛰어짐
     → 입력이 끝난 뒤(조합이 끝난 뒤) 커서 바로 앞을 다시 보고, 곧은 따옴표 · 점 세 개가 남아 있으면 바꿈 */
  const fix=el=>{
    if(!el||!el.matches||!el.matches(SEL)||el.readOnly)return;
    const a=el.selectionStart;if(a!==el.selectionEnd||!a)return;
    const v=el.value,ch=v[a-1];
    if(ch==='.'&&v.slice(a-3,a)==='...'){el.setSelectionRange(a-3,a);put(el,'…');return}
    if(ch!=='"'&&ch!=="'")return;
    const dbl=ch==='"',open=dbl?'“':'‘',close=dbl?'”':'’',prev=v[a-2]||'',next=v[a]||'';
    const par=v.slice(v.lastIndexOf('\n',a-2)+1,a-1),unclosed=par.lastIndexOf(open)>par.lastIndexOf(close);
    const opening=!prev||/[\s(\[{“‘「『—\-\/]/.test(prev)||(!/[\p{L}\p{N}]/u.test(prev)&&!unclosed);
    el.setSelectionRange(a-1,a);
    if(opening&&roomAfter(next))put(el,open+close,1);else put(el,opening?open:close);
  };
  const undoing=e=>/^(delete|history)/.test(e.inputType||'');      // 지우기 · 되돌리기 뒤에는 다시 바꾸지 않음
  document.addEventListener('input',e=>{if(!e.isComposing&&!undoing(e))fix(e.target)},true);
  document.addEventListener('compositionend',e=>{const el=e.target;setTimeout(()=>fix(el),0)},true);
  document.addEventListener('keydown',e=>{
    const el=e.target;if(e.key!=='Enter'||e.isComposing||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!el.matches||!el.matches('textarea:not(.phta,.wktitle)')||el.readOnly)return;
    const v=el.value,a=el.selectionStart,nx=v[a];if(a!==el.selectionEnd||!REV[nx])return;
    const o=v.lastIndexOf(REV[nx],a-1),c=v.lastIndexOf(nx,a-1);if(o<0||c>o)return;      // 열고 닫는 글자 안에서만
    e.preventDefault();e.stopPropagation();el.setSelectionRange(a+1,a+1);put(el,'\n');      // 닫는 글자는 그대로 두고 아래 줄로
  },true);

  /* 위키 본문 · 보드 이름표처럼 글 상자가 아닌 편집 칸: 따옴표 · 말줄임표 · 「」류 ([ 는 위키 연결에 쓰므로 그대로) */
  const CE='.wkbody[contenteditable="true"],.editing[contenteditable]';
  const around=root=>{      // 이 문단에서 커서 앞 · 뒤의 글
    const s=getSelection();if(!s.rangeCount||!s.isCollapsed||!root.contains(s.anchorNode))return null;
    const n=s.anchorNode,el=n.nodeType===1?n:n.parentElement,blk=el.closest('p,li,h3,h4,blockquote,td,th'),b=blk&&root.contains(blk)?blk:root;
    const txt=f=>{const r=document.createRange();r.selectNodeContents(b);f(r);const c=r.cloneContents();c.querySelectorAll('br').forEach(x=>x.replaceWith('\n'));return c.textContent};
    return {pre:txt(r=>r.setEnd(n,s.anchorOffset)),next:txt(r=>r.setStart(n,s.anchorOffset))[0]||''};
  };
  const move=(how,dir,k=1)=>{for(;k>0;k--)getSelection().modify(how,dir,'character')};
  const type=(t,del=0,back=0)=>{if(del)move('extend','backward',del);document.execCommand('insertText',false,t);move('move','backward',back)};
  const ceQuote=(ch,pre,next,del)=>{
    const dbl=ch==='"',open=dbl?'“':'‘',close=dbl?'”':'’',prev=pre.slice(-1),par=pre.slice(pre.lastIndexOf('\n')+1),unclosed=par.lastIndexOf(open)>par.lastIndexOf(close);
    const opening=!prev||/[\s(\[{“‘「『—\-\/]/.test(prev)||(!/[\p{L}\p{N}]/u.test(prev)&&!unclosed);
    if(next===close&&!opening){if(del){move('extend','backward',del);document.execCommand('delete')}move('move','forward');return}
    if(opening&&roomAfter(next))type(open+close,del,1);else type(opening?open:close,del);
  };
  document.addEventListener('beforeinput',e=>{
    const el=e.target;if(!el.matches||!el.matches(CE)||e.isComposing)return;
    const a=around(el);if(!a)return;const prev=a.pre.slice(-1),ch=e.data;
    if(e.inputType==='deleteContentBackward'){if(prev&&prev!=='['&&a.next&&(PAIR[prev]===a.next||EXTRA[prev]===a.next)){e.preventDefault();move('extend','backward');document.execCommand('delete');move('extend','forward');document.execCommand('delete')}return}
    if(e.inputType!=='insertText'||!ch||ch.length!==1)return;
    if(ch==='"'||ch==="'"){e.preventDefault();ceQuote(ch,a.pre,a.next,0)}
    else if(ch!=='['&&PAIR[ch]&&roomAfter(a.next)){e.preventDefault();type(ch+PAIR[ch],0,1)}
    else if(ch!==']'&&REV[ch]&&a.next===ch){e.preventDefault();move('move','forward')}
    else if(ch==='.'&&a.pre.endsWith('..')){e.preventDefault();type('…',2)}
  },true);
  const ceFix=el=>{      // 한글 조합 중에 들어온 것 (위 fix 와 같은 까닭)
    if(!el.matches||!el.matches(CE))return;const a=around(el);if(!a)return;const ch=a.pre.slice(-1);
    if(a.pre.endsWith('...'))type('…',3);else if(ch==='"'||ch==="'")ceQuote(ch,a.pre.slice(0,-1),a.next,1);
  };
  document.addEventListener('input',e=>{if(e.inputType==='insertText'&&!e.isComposing)ceFix(e.target)},true);
  document.addEventListener('compositionend',e=>setTimeout(()=>ceFix(e.target),0),true);
})();
