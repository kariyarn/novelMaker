/* ---------- 뒤로 · 앞으로 가기: 검색 · 링크 · 탭으로 건너뛴 뒤 보던 자리로 (⌘[ · ⌘] · 위쪽 ‹ · 마우스 옆 단추) ----------
   화면을 옮기는 곳이 여러 군데라 하나하나 적지 않고, 가운데를 다시 그릴 때(render.js renderMid) 자리가 달라졌는지 봄.
   이 창을 켜 둔 동안만 기억하고 저장하지 않음 · 작품을 바꾸면 비움 */
const NAV={work:null,cur:null,back:[],fwd:[],want:null,going:false};
const NAV_MAX=50;
const NAV_SC=['tlcols','tlline','tlmx'];      // 타임라인은 보던 스크롤 자리까지 (구상 보드는 보드마다 자리를 이미 기억함)
function navNow(){      // 지금 보는 자리. key 는 '다른 자리인가'를 가리는 값 (그 화면에서 보이는 것만)
  const m=UI.mode,o={mode:m,sel:UI.sel,at:Date.now(),scroll:null};
  if(m==='story')o.fv=UI.folderView||null;
  else if(m==='tl'){o.tl=UIP.tlMode||'kanban';o.sc=UI.tlScope?{...UI.tlScope}:null}
  else if(m==='wiki'){o.wp=wkPath();o.read=UI.wkRead||null}
  else if(m==='write')o.wr={id:wrNow().id,ep:wrNow().ep,page:!!wrNow().page,v:wrNow().v,p:wrNow().p};
  o.key=JSON.stringify([m,m==='write'?[o.wr.page,o.wr.page?(o.wr.ep||o.wr.id):o.wr.v,!o.wr.page&&o.wr.v==='who'&&o.wr.p]:m==='story'?[o.fv||o.sel]:m==='tl'?[o.tl,o.sc]:m==='wiki'?[o.wp,o.read]:0]);
  return o;
}
const navScroll=m=>{const r={};NAV_SC.forEach(c=>{const e=m.querySelector('.'+c);if(e)r[c]=[e.scrollLeft,e.scrollTop]});return r};
function navNote(m){      // 가운데를 비우기 전에 부름. 돌아가는 중이면 그때 보던 스크롤 자리를 돌려줌
  const work=LIB?LIB.current:'',now=navNow();
  if(NAV.work!==work||!NAV.cur){Object.assign(NAV,{work,cur:now,back:[],fwd:[],want:null,going:false})}
  else if(NAV.going)NAV.cur=now;
  else if(now.key!==NAV.cur.key){
    const old=NAV.cur;old.scroll=navScroll(m);
    // 위키에서 ↑↓ 로 문서를 훑고 지나갈 때 하나하나 쌓이지 않게: 잠깐 머문 문서는 건너뜀
    if(!(old.mode==='wiki'&&now.mode==='wiki'&&now.at-old.at<700&&NAV.back.length)){NAV.back.push(old);if(NAV.back.length>NAV_MAX)NAV.back.shift()}
    NAV.fwd=[];NAV.cur=now;
  }
  const want=NAV.want;NAV.want=null;NAV.going=false;
  document.body.classList.toggle('canback',NAV.back.length>0);
  return want;
}
function navAlive(o){      // 그사이 지웠거나 숨긴 자리면 건너뜀
  if(!modeOn(o.mode)||(o.mode==='write')!==(UI.mode==='write'))return false;      // 도트 모드 안팎은 뒤로 가기로 넘나들지 않음
  if(o.mode==='story')return o.fv?!!folderById(o.fv):['none','grave','work'].includes(o.sel)||!!charById(o.sel);
  if(o.mode==='wiki')return o.wp.every(rowById)&&(!o.read||!!rowById(o.read));
  return true;
}
function navGo(d){      // -1 뒤로 · 1 앞으로
  if($('modal').classList.contains('on')||document.querySelector('.dlg,.spot')||(typeof ZEN!=='undefined'&&ZEN)||document.documentElement.classList.contains('phone'))return;
  if(!NAV.cur)return;
  const from=d<0?NAV.back:NAV.fwd,to=d<0?NAV.fwd:NAV.back;let o=null;
  while(from.length){const x=from.pop();if(navAlive(x)&&x.key!==NAV.cur.key){o=x;break}}
  if(!o){document.body.classList.toggle('canback',NAV.back.length>0);return toast(d<0?'처음 보던 화면이에요':'앞으로 갈 화면이 없어요')}
  const a=document.activeElement;if(a&&a!==document.body&&a.blur)a.blur();      // 쓰던 글을 먼저 마침
  NAV.cur.scroll=navScroll($('mid'));to.push(NAV.cur);
  if(o.mode==='graph'&&UI.mode!=='graph'){UI.prevMode=UI.mode;GC.reset()}
  frLeftSwap(UI.mode,o.mode);
  UI.peek=null;UI.mode=o.mode;UI.folderView=o.fv||null;
  if(['all','none','grave','work'].includes(o.sel)||charById(o.sel))UI.sel=o.sel;
  if(o.mode==='story'&&!o.fv)sheetFor(o.sel);
  if(o.mode==='tl'){UIP.tlMode=o.tl;UI.tlScope=o.sc?{...o.sc}:null}
  if(o.mode==='wiki'){UIP.wpath=o.wp;UI.wkRead=o.read}
  if(o.mode==='write')Object.assign(wrNow(),o.wr,{go:true});
  NAV.going=true;NAV.want=o.scroll;saveUIP();renderAll();
}
/* 마우스 옆 단추 (뒤로 3 · 앞으로 4): 웹에서는 브라우저가 페이지를 떠나지 않게 막고 앱 안에서 */
document.addEventListener('mouseup',e=>{if(e.button!==3&&e.button!==4)return;if(document.documentElement.classList.contains('phone')||document.getElementById('wgate'))return;e.preventDefault();navGo(e.button===3?-1:1)});
