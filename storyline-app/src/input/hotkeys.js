/* ============ 단축키 ============ */
document.addEventListener('keydown',e=>{
  if(altNewKey(e)){e.preventDefault();newNoteShortcut();return}      // 웹: ⌥N = ⌘N (브라우저가 ⌘N 을 가져가서)
  if(e.altKey&&!e.metaKey&&!e.ctrlKey&&/^Digit[1234]$/.test(e.code||'')&&onBoard()&&!$('modal').classList.contains('on')){      // ⌥1 · ⌥2 · ⌥3: 보드에 보일 포스트잇 (전체 · 미사용 · 사용) · ⌥4: 무덤 보드 열기 · 닫기
    const a=document.activeElement;if(!(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'&&!a.readOnly))){e.preventDefault();if(e.code==='Digit4'){if(UI.mode!=='story')UI.mode='story';setSel(UI.sel==='grave'?firstEntity():'grave');return}
      const k=['all','unused','used'][+e.code.slice(5)-1];setSetting('useFilter',k);toast('보기: '+{all:'전체',unused:'안 쓴 카드',used:'쓴 카드'}[k]);return}
  }
  if(e.altKey&&!e.metaKey&&!e.ctrlKey&&/^Key[FTRS]$/.test(e.code||'')&&onBoard()&&document.querySelector('.bview')&&!$('modal').classList.contains('on')){      // ⌥F 맞춤 · ⌥T 정리 · ⌥R 랜덤 · ⌥S 스프레드
    const a=document.activeElement;if(!(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'&&!a.readOnly))){e.preventDefault();const k=e.code.slice(3);
      if(k==='F')fitView(UI.sel,true);else if(k==='T')tidyBoard();else if(k==='R')scatterBoard('random');else scatterBoard('spread');return}
  }
  if(e.altKey&&!e.metaKey&&!e.ctrlKey&&e.code==='KeyE'&&!$('modal').classList.contains('on')&&!document.querySelector('.dlg')){      // ⌥E: 고른 카드를 화 · 보관 칸으로 (메뉴를 ↑ · ↓ · Enter 로)
    const a=document.activeElement;if(!(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'&&!a.readOnly||a.isContentEditable))){e.preventDefault();msMenuKey();return}
  }
  if(e.altKey&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&(e.code==='ArrowLeft'||e.code==='ArrowRight')&&!IS_MAC&&!e.defaultPrevented){      // Windows 에서 익숙한 Alt+← · → (글 쓰는 중에는 그대로 둠)
    const a=document.activeElement;if(!(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'&&!a.readOnly||a.tagName==='SELECT'||a.isContentEditable))){e.preventDefault();navGo(e.code==='ArrowLeft'?-1:1);return}
  }
  if(e.ctrlKey||e.metaKey){
    if(webKindKey(e)){const m=/^(?:Digit|Key)(.)$/.exec(e.code||''),kind=m&&S.kinds.find(x=>x.key===m[1]);if(kind){e.preventDefault();newNoteShortcut(kind.id)}return}
    if(e.altKey)return;
    if(!e.shiftKey&&modKey(e)&&(e.code==='BracketLeft'||e.code==='BracketRight')){e.preventDefault();navGo(e.code==='BracketLeft'?-1:1);return}      // 뒤로 · 앞으로 (features/navBack.js)
    {      // ⌘+키: 분류별 새 카드 (⌘1, ⌘2 …)
      const m=/^(?:Digit|Key)(.)$/.exec(e.code||''),kk=!e.shiftKey&&m&&m[1],kind=kk&&S.kinds.find(x=>x.key===kk);
      if(kind){e.preventDefault();newNoteShortcut(kind.id);return}
    }
    if((e.key==='Backspace'||e.key==='Delete')&&!e.shiftKey&&!$('modal').classList.contains('on')&&!document.querySelector('.dlg')){      // ⌘⌫: 선택 · 편집 중인 포스트잇 삭제
      const a=document.activeElement,ed=a&&a.classList&&a.classList.contains('ktext')?a.closest('.kcard'):null;
      const typing=a&&(a.tagName==='INPUT'||(a.tagName==='TEXTAREA'&&!ed)||a.isContentEditable);
      if(!ed&&!typing&&MSEL.size>1){e.preventDefault();deleteCardsKey([...MSEL]);return}      // 여러 장 고른 채: 고른 카드 모두
      const id=ed?ed.dataset.id:(SELCARD&&document.querySelector(`.kcard[data-id="${SELCARD}"]`)?SELCARD:null);
      if(id&&!typing){e.preventDefault();deleteCardKey(id);return}
    }
    const typingNow=(()=>{const a=document.activeElement;return !!a&&((a.tagName==='TEXTAREA'&&!a.readOnly)||(a.tagName==='INPUT'&&/^(text|search|)$/.test(a.type||''))||a.isContentEditable)})();      // 위키 본문(contenteditable)도 글 쓰는 중
    if((e.key==='a'||e.key==='A')&&!e.shiftKey&&!typingNow&&!$('modal').classList.contains('on')&&!document.querySelector('.dlg,.spot')){      // ⌘A: 보드에서는 보이는 포스트잇 모두 고르기 · 그 밖에서는 화면 글자(메뉴 · 버튼)가 통째로 칠해지지 않게
      e.preventDefault();const v=onBoard()&&UI.mode!=='all'?document.querySelector('.bview,.wboard'):null;if(!v)return;
      const ids=[...v.querySelectorAll('.kcard.board[data-id]')].map(x=>x.dataset.id);if(!ids.length)return;
      ids.forEach(id=>MSEL.add(id));document.querySelectorAll('.kcard[data-id]').forEach(x=>x.classList.toggle('msel',MSEL.has(x.dataset.id)));msRender();return}
    if(/^(Equal|Minus|Digit0|NumpadAdd|NumpadSubtract|Numpad0)$/.test(e.code||'')&&!typingNow&&onBoard()&&document.querySelector('.bview')&&!$('modal').classList.contains('on')&&!document.querySelector('.dlg,.spot')){      // ⌘+ · ⌘− · ⌘0: 보드 확대 · 축소 · 100% (도구 막대의 − 100% + 와 같음)
      e.preventDefault();const {W,H}=viewSize(),c=e.code;zoomAt(W/2,H/2,/Equal|Add/.test(c)?1/.78:/Minus|Subtract/.test(c)?.78:1/getView(UI.sel).k);return}
    if((e.key==='z'||e.key==='Z'||e.key==='y')&&typingNow){e.preventDefault();document.execCommand((e.key==='y'||e.shiftKey)?'redo':'undo');return}      // 글을 쓰는 중의 ⌘Z / ⌘⇧Z는 그 글(입력칸) 안에서만 되돌리기 · 다시 하기 — 노트 전체 되돌리기는 입력을 마친 뒤에
    if(e.key==='z'||e.key==='Z'){e.preventDefault();e.shiftKey?redo():undo()}
    else if(e.key==='y'){e.preventDefault();redo()}
    else if(e.key===','){e.preventDefault();showSettings()}
    else if(e.key==='.'){e.preventDefault();setFull(!document.body.classList.contains('full'))}
    else if(e.key==='s'||e.key==='S'){e.preventDefault();saveNow();toast('저장했어요')}
    else if(e.code==='KeyN'&&!e.shiftKey){e.preventDefault();newNoteShortcut()}
    else if((e.code==='KeyF'||e.code==='KeyK')&&!e.shiftKey){e.preventDefault();openSearch()}      // ⌘K: 다른 앱에서 익숙한 검색 단축키도
    else if(e.code==='KeyO'&&!e.shiftKey){e.preventDefault();openWorkSwitch()}
    else if(e.code==='KeyJ'&&!e.shiftKey){e.preventDefault();if($('modal').classList.contains('on')||document.querySelector('.dlg'))return;const a=document.activeElement,ed=a&&a.closest&&a.closest('.kcard[data-id]');
      const ids=MSEL.size>1?[...MSEL]:ed?[ed.dataset.id]:SELCARD&&cardById(SELCARD)?[SELCARD]:null;showClaudeAsk(null,ids)}      // Claude 에게 물어보기 (지금 고른 포스트잇이 있으면 그 카드로)      // 작품 빠른 전환
    else if(e.code==='Slash'){e.preventDefault();showShortcuts()}
    else if(e.code==='KeyF'&&e.shiftKey){e.preventDefault();setFull(!document.body.classList.contains('full'))}
    return;
  }
  if(e.key==='?'){const a=document.activeElement;if(!(a&&(a.tagName==='TEXTAREA'||a.tagName==='INPUT'||a.tagName==='SELECT'||a.isContentEditable))&&!SPOT){e.preventDefault();showShortcuts()}}
  if(e.key==='Home'){const a=document.activeElement;if(!(a&&(a.tagName==='TEXTAREA'||a.tagName==='INPUT'))&&onBoard()&&document.querySelector('.bview')){e.preventDefault();goOrigin(UI.sel)}}
  if(e.key==='Escape'){
    if(SPOT){closeSearch();return}      // 찾기 창을 열자마자 눌러 아직 입력칸에 가기 전이어도
    const a=document.activeElement,typing=a&&(a.tagName==='TEXTAREA'||a.tagName==='INPUT'||a.isContentEditable);
    if(!typing&&!POP&&!$('modal').classList.contains('on')&&!document.querySelector('.dlg'))drawerCloseAll();      // 태블릿 · 좁은 창: 열린 서랍 닫기
    if(POP||$('modal').classList.contains('on')){closePop();closeModal();return}      // 한 번에 한 겹씩: 메뉴 · 창만 닫고 고른 카드는 그대로
    closePop();closeModal();clearPinFocus();if(!typing)selectCard(null);if(a&&a.blur)a.blur();
    if(!typing&&document.body.classList.contains('full'))setFull(false);
    else if(!typing&&UI.mode==='graph'&&!$('modal').classList.contains('on'))goMode(UI.prevMode&&UI.prevMode!=='graph'?UI.prevMode:'story');      // 관계망에서 Esc: 하던 화면으로
  }
});
addEventListener('resize',()=>{if(drawerSync()|autoFitSheet()|frAutoLeft()){saveUIP();renderAll()}if(onBoard()){scheduleMM()}if(lineMode()||UI.mode==='story')applyLayout()});      // 구상: 창 폭에 맞춰 인물 시트 폭을 다시 제한
// ⌘N: 새 카드 (구상 화면은 마우스가 보드 위에 있으면 그 자리, 아니면 화면 중앙 / 타임라인 화면은 목록에 새 카드)
let PTR={x:-1,y:-1};document.addEventListener('mousemove',e=>{PTR={x:e.clientX,y:e.clientY}},{passive:true});
function newNoteShortcut(kindId){
  if($('modal').classList.contains('on'))return;
  if(UI.mode==='graph')return;
  if(UI.mode==='write')return wrBlank(kindId);      // 쓰기: 빈 종이
  if(UI.mode==='wiki'){      // 위키: ⌘N 은 새 행, 분류 단축키는 오른쪽 '정리할 메모' 입력칸으로
    if(!kindId)return wkNewRow();
    UI.wqkind=kindId;if(poolClosed())setPoolClosed(false);renderPool();applyLayout();setTimeout(()=>{const i=document.querySelector('#pool .wkpq textarea');if(i)i.focus()},30);return}
  if(UI.mode==='story'&&UI.folderView){const i=document.querySelector('.tadd input');if(i)i.focus();return}      // 표 보기에서는 새 항목 입력칸으로
  let kid;
  if(kindId)kid=kindOf(kindId).id;
  else kid=defKindFor(onBoard()?UI.sel:'none');      // 보드마다 정한 기본 분류 (설정 → 글쓰기 · 처음엔 인물 = 장면 · 대사, 설정 · 미분류 = 메모) · 전체 · 타임라인은 미분류 기준
  if(onBoard()){if(document.querySelector('.bview,.wboard'))addBoardCard(kid)}      // 화면 중앙 근처 임의 위치에 생성
  else act(()=>{const c=newCard(kid,'');S.cards.unshift(c);UI.focusCard=c.id;(UI.pnew=UI.pnew||new Set()).add(c.id);ensureKindVisible(kid);});
}
