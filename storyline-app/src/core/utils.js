/* ============ 기본 도구 ============ */
const $=id=>document.getElementById(id);
/* 오류 기록: 앱이면 logs/app.log 에 남김 (main.js · storage/log.js), 브라우저로 열었으면 콘솔에만 */
const logErr=(where,e)=>{try{const m=String(e&&e.stack||e&&e.message||e);if(window.appShell&&appShell.log)appShell.log(where,m);else console.error(where,e)}catch(x){}};
addEventListener('error',e=>logErr('처리 못 한 오류',e.error||e.message));
addEventListener('unhandledrejection',e=>logErr('처리 못 한 오류 (비동기)',e.reason));
/* 맥이 아니면(Windows) 화면에 보이는 단축키 표기를 바꿈: ⌘N → Ctrl+N, ⌥ → Alt, ⇧ → Shift */
const IS_MAC=/Mac|iPhone|iPad/.test(navigator.platform||navigator.userAgent);
document.documentElement.classList.toggle('sbar',!IS_MAC);      // 스크롤 막대를 앱에서 그림 (styles/tokens.css)
const KEYNAME={'⌘':'Ctrl','⌥':'Alt','⇧':'Shift','⌫':'Backspace'};
const IS_WEB=()=>!!(window.appShell&&appShell.web);
// 웹: ⌘N(Ctrl+N)은 브라우저가 '새 창'으로 먼저 가져가서 막을 수 없음 → 새 카드 · 새 행은 ⌥N(Alt+N) 으로도 (표기도 ⌥N)
const altNewKey=e=>IS_WEB()&&e.altKey&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&e.code==='KeyN';
// 웹: ⌘1 · ⌘2 …(Ctrl+숫자)도 브라우저가 탭 바꾸기로 가져감 → 분류 단축키는 ⌘⌥+숫자 로도 (표기도)
const webKindKey=e=>IS_WEB()&&(e.metaKey||e.ctrlKey)&&e.altKey&&!e.shiftKey;
const keyText=(s,raw)=>{if(typeof s!=='string')return s;if(!raw&&typeof keySwap==='function')s=keySwap(s);if(IS_WEB())s=s.replace(/⌘N/g,'⌥N').replace(/⌘(\d)/g,'⌘⌥$1');return IS_MAC?s:s.replace(/[⌘⌥⇧⌫]/g,(g,i)=>KEYNAME[g]+(/[^\s+]/.test(s[i+1]||' ')&&g!=='⌫'?'+':''))};
const modKey=e=>IS_MAC?e.metaKey:e.ctrlKey;      // 맥 ⌘ · Windows Ctrl
/* 조사: 앞 낱말 끝에 받침이 있으면 앞쪽, 없으면 뒤쪽 (jo('하린','을를') → '을'). 'ㄹ' 받침의 '으로'는 따로 안 다룸.
   한글이 아니면 숫자는 읽는 소리로, 그 밖(영어 등)은 '을(를)'처럼 둘 다 */
function jo(word,pair){
  const t=String(word||'').replace(/[\s'"’”)\]」』]+$/,''),ch=t.slice(-1),k=ch.charCodeAt(0),[a,b]=[pair.slice(0,pair.length/2),pair.slice(pair.length/2)];
  if(k>=0xAC00&&k<=0xD7A3)return (k-0xAC00)%28?a:b;
  if(/\d/.test(ch))return '013678'.includes(ch)?a:b;
  return `${a}(${b})`;
}
/* 더 새 버전에서 고친 작품 · 파일을 만났을 때 안내: 앱은 업데이트 · 웹은 새로고침 (웹엔 '앱 업데이트' 메뉴가 없음) */
const appUpdateHint=()=>window.appShell&&appShell.web?'새로고침해 주세요 (그래도 같으면 웹 버전에 새 버전이 올라간 뒤에 다시)':'앱을 업데이트해 주세요 (설정 → 데이터 → 앱 업데이트)';
/* 터치: 꾹 누르면 오른쪽 클릭 메뉴 (아이패드 · 터치 화면엔 오른쪽 클릭이 없어서) — 움직이면 취소 (끌기는 그대로) */
/* 터치 두 번 톡톡 = 더블클릭 (아이패드 사파리는 더블클릭을 늘 보내 주지는 않아서) — 브라우저가 진짜 더블클릭도 보내면 한 번만 */
{let last=null,synth=0;
 document.addEventListener('pointerup',e=>{
   if(e.pointerType!=='touch'){last=null;return}
   const t=Date.now(),tg=e.target;
   if(last&&t-last.t<350&&Math.hypot(e.clientX-last.x,e.clientY-last.y)<24&&(last.tg===tg||last.tg.contains(tg)||tg.contains(last.tg))&&!tg.closest('input,textarea:not([readonly]),select,[contenteditable="true"]')){
     last=null;synth=t;const cx=e.clientX,cy=e.clientY;setTimeout(()=>{if(tg.isConnected)tg.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true,clientX:cx,clientY:cy}))},0);return}      // 두 번째 톡의 click 다음에 (마우스 더블클릭과 같은 순서)
   last={t,x:e.clientX,y:e.clientY,tg}},true);
 document.addEventListener('dblclick',e=>{if(e.isTrusted&&Date.now()-synth<600){e.stopImmediatePropagation();e.preventDefault()}},true);}
/* 누르고 있던 것이 끝날 때 한 번: 손을 뗐을 때(pointerup) · 시스템이 중간에 끊었을 때(pointercancel — 알림 · 손바닥 · 창 전환). 끊긴 것도 꼭 끝내야 끌던 것이 손에 붙지 않음 */
const onUp=(fn,el=window)=>{const f=ev=>{el.removeEventListener('pointerup',f);el.removeEventListener('pointercancel',f);fn(ev)};el.addEventListener('pointerup',f);el.addEventListener('pointercancel',f);return f};
const tapped=(ev,x,y)=>ev.type==='pointerup'&&Math.hypot(ev.clientX-x,ev.clientY-y)<4;      // 끌지 않고 제대로 뗌
/* 화면을 옮길 때 부드럽게 · '움직임 줄이기'면 바로 */
const calmMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const smoothly=()=>calmMotion()?'auto':'smooth';
function longPress(el,ms=550){
  el.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch')return;
    const x=e.clientX,y=e.clientY,tg=e.target;let t=setTimeout(()=>{t=0;off();tg.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:x,clientY:y}))},ms);
    const mv=ev=>{if(Math.hypot(ev.clientX-x,ev.clientY-y)>8)stop()},stop=()=>{if(t)clearTimeout(t);t=0;off()};
    const off=()=>{removeEventListener('pointermove',mv,true);removeEventListener('pointerup',stop,true);removeEventListener('pointercancel',stop,true)};
    addEventListener('pointermove',mv,true);addEventListener('pointerup',stop,true);addEventListener('pointercancel',stop,true);
  });
}
/* ⌘(Ctrl) + 휠 확대: 마우스 휠 한 칸(약 100)은 12%씩 (예전에는 한 칸에 49%라 뚝뚝 끊겨 보였음) · 트랙패드로 벌리기(작은 값)는 손가락을 그대로 따라감 */
const wheelZoom=e=>{const d=e.deltaMode===1?e.deltaY*33:e.deltaY,a=Math.abs(d);return Math.exp(-Math.sign(d)*(a>=40?.12*Math.max(1,Math.min(3,a/100)):Math.min(.12,a*.01)))};
const uid=()=>Math.random().toString(36).slice(2,10);
/* 선 아이콘 (이모지 대신 통일된 모양) */
const ICONS={sparkle:'<path d="M12 3.5l1.9 5.2 5.1 1.8-5.1 1.8L12 17.5l-1.9-5.2L5 10.5l5.1-1.8z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',sticky:'<path d="M5 4.5h14v9.5l-5.5 5.5H5z"/><path d="M13.5 19.5V14H19"/><path d="M8.5 9h7M8.5 12.5h4"/>',download:'<path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19.5h14"/>',copy:'<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9"/>',zen:'<rect x="5" y="4.5" width="14" height="15" rx="2.5"/><path d="M8.5 9.5h7M8.5 13h5"/><path d="M2.5 8v8M21.5 8v8" opacity=".55"/>',noteplus:'<path d="M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8z"/><path d="M14 3.5V8h4.5M12 11.5v5M9.5 14h5"/>',folderplus:'<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M12 10.8v5M9.5 13.3h5"/>',shelfbox:'<rect x="3.5" y="4.5" width="17" height="4.5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/>',xcol:'<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M9.5 5v14"/>',list:'<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/>',people:'<circle cx="9" cy="8" r="3.2"/><path d="M3 19c.8-3.4 3.2-5 6-5s5.2 1.6 6 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14c2.2.2 3.8 1.6 4.5 4"/>',sheet:'<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M9 8h6M9 12h6M9 16h4"/>',panelR:'<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M14.5 4.5v15"/><path d="M16.9 8.5h1.3M16.9 11.5h1.3M16.9 14.5h1.3"/>',sort:'<path d="M8 5v14M5 16l3 3 3-3M16 19V5M13 8l3-3 3 3"/>',filter:'<path d="M4 6h16M7 12h10M10 18h4"/>',search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',plusc:'<path d="M12 6v12M6 12h12"/>',eye:'<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',brush:'<path d="M14.5 4.5l5 5-8 8H6.5v-5z"/><path d="M12.5 6.5l5 5"/>',chevL:'<path d="M15 6l-6 6 6 6"/>',chevR:'<path d="M9 6l6 6-6 6"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
  type:'<path d="M5 7.5V5h14v2.5M12 5v14M9 19h6"/>',ul:'<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.8" cy="6.5" r="1.1" fill="currentColor"/><circle cx="4.8" cy="12" r="1.1" fill="currentColor"/><circle cx="4.8" cy="17.5" r="1.1" fill="currentColor"/>',
  ol:'<path d="M10 6.5h10M10 12h10M10 17.5h10M3.8 5.2l1.5-.7v4.2M3.6 15.6c.3-1.3 2.4-1.2 2.3.2 0 .9-1.4 1.5-2.3 2.7h2.5"/>',quote:'<path d="M5 5v14M9.5 8h10M9.5 12h10M9.5 16h6"/>',
  listplus:'<path d="M4 6h16M4 12h9M4 18h9M18 11.5v7M14.5 15h7"/>',fold2:'<path d="M7 4l5 5 5-5M7 20l5-5 5 5"/>',spread2:'<path d="M7 9l5-5 5 5M7 15l5 5 5-5"/>',
  mAll:'<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  mTl:'<rect x="4" y="4" width="4.5" height="16" rx="1.3"/><rect x="10" y="4" width="4.5" height="10" rx="1.3"/><rect x="16" y="4" width="4.5" height="13" rx="1.3"/>',
  lines:'<path d="M4 6h16M4 12h16M4 18h16"/>',play:'<path d="M8 5.5v13l10-6.5z"/>',pause:'<path d="M8.5 6v12M15.5 6v12"/>',clock:'<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',wave:'<path d="M3 9c2-2.2 4-2.2 6 0s4 2.200 6 0 4-2.200 6 0M3 15.500c2-2.200 4-2.200 6 0s4 2.200 6 0 4-2.200 6 0"/>',
  frame:'<path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/><rect x="8.5" y="9" width="7" height="6" rx="1"/>',
  shuffle:'<path d="M4 7h3.5l8 10H20M4 17h3.5l2-2.5M13.5 9.5l2-2.5H20M17.5 4.5L20 7l-2.5 2.5M17.5 14.5L20 17l-2.5 2.5"/>',
  spread:'<rect x="3.5" y="4" width="6" height="5.5" rx="1"/><rect x="14.5" y="4" width="6" height="5.5" rx="1"/><rect x="3.5" y="14.5" width="6" height="5.5" rx="1"/><rect x="14.5" y="14.5" width="6" height="5.5" rx="1"/>',
  person:'<circle cx="12" cy="8.5" r="3.7"/><path d="M5 19.5c.8-3.7 3.5-5.5 7-5.5s6.2 1.8 7 5.5"/>',
  pencil:'<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="M14.5 6.5l3 3"/>',
  child:'<path d="M5 4v9a3 3 0 0 0 3 3h4"/><path d="M17 12v8M13 16h8"/>',
  move:'<path d="M4 12h11M11 8l4 4-4 4"/><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/>',
  todo:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.2l2.4 2.4 4.6-5"/>',
  trash:'<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10.2 11v5M13.8 11v5"/>',
  undo:'<path d="M8 5L4 9l4 4"/><path d="M4 9h10a5.5 5.5 0 0 1 0 11h-4"/>',
  redo:'<path d="M16 5l4 4-4 4"/><path d="M20 9H10a5.5 5.5 0 0 0 0 11h4"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2"/>',
  help:'<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.6 2.4c-.8.4-1.2.9-1.2 1.8M12 16.6v.1"/>',
  flag:'<path d="M6 21V4M6 5h11l-2.5 4L17 13H6"/>',
  star:'<path d="M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9z"/>',
  smile:'<circle cx="12" cy="12" r="8.5"/><path d="M8.8 14a4 4 0 0 0 6.4 0M9.2 9.6v.1M14.8 9.6v.1"/>',
  cardup:'<rect x="4" y="13" width="16" height="7" rx="2"/><path d="M12 9.5V3.5M9 6.5h6"/>',
  carddn:'<rect x="4" y="4" width="16" height="7" rx="2"/><path d="M12 20.5v-6M9 17.5h6"/>',
  sepup:'<path d="M4 6h3M10.5 6h3M17 6h3"/><rect x="4" y="11" width="16" height="8" rx="2"/>',
  sepdn:'<rect x="4" y="5" width="16" height="8" rx="2"/><path d="M4 18h3M10.5 18h3M17 18h3"/>',
  goL:'<path d="M20 12H6M10 7l-5 5 5 5"/>',goR:'<path d="M4 12h14M14 7l5 5-5 5"/>',
  joinL:'<path d="M5 5v14M20 12H9M13 8l-4 4 4 4"/>',joinR:'<path d="M19 5v14M4 12h11M11 8l4 4-4 4"/>',
  hash:'<path d="M9.5 4L7.5 20M16.5 4l-2 16M4.5 9h16M3.5 15h16"/>',
  newlast:'<path d="M5 5v14"/><rect x="9" y="5" width="11" height="14" rx="2"/><path d="M14.5 9.5v5M12 12h5"/>',
  grave:'<path d="M6 20V11a6 6 0 0 1 12 0v9M4 20h16M12 9.5v5M10 11.5h4"/>',
  phone:'<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
  label:'<path d="M6 7.5V5.5h12v2M12 5.5v13M9.5 18.5h5"/>',
  more:'<circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/>',
  table:'<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M9.5 4.5v15"/>',
  graph:'<circle cx="6" cy="7" r="2.6"/><circle cx="18" cy="6" r="2.6"/><circle cx="12" cy="18" r="2.6"/><path d="M8.5 6.8l7-.6M7.3 9.3l3.5 6.4M16.8 8.4l-3.6 7.3"/>',
  close:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',expand:'<path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5"/>',shrink:'<path d="M4 14h6v6M20 10h-6V4M10 14l-6.5 6.5M14 10l6.5-6.5"/>',
  note:'<path d="M6 3.8h9l4 4v11a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.8V5.3a1.5 1.5 0 0 1 1-1.5z"/><path d="M14.5 4v4.3H19M8.5 12h7M8.5 15.8h4.5"/>',
  pin:'<path d="M9.5 3.5h5l-.8 5.2 3.3 3.3H7l3.3-3.3z"/><path d="M12 12v8.5"/>',
  notewin:'<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M12 11h5v5h-5z"/>',
  readall:'<path d="M5 5.5h14M5 10h14M5 14.5h7M5 19h7"/><path d="M17 13.5v6M14.5 17l2.5 2.5 2.5-2.5"/>',
  book:'<path d="M4.5 5.5A1.5 1.5 0 0 1 6 4h5.5v15.5H6a1.5 1.5 0 0 0-1.5 1.5z"/><path d="M19.5 5.5A1.5 1.5 0 0 0 18 4h-5.5v15.5H18a1.5 1.5 0 0 1 1.5 1.5z"/>',
  folder:'<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  alert:'<path d="M12 4.5l8.5 15h-17z"/><path d="M12 10v4.5"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',chevD:'<path d="M6 9l6 6 6-6"/>',chevU:'<path d="M6 15l6-6 6 6"/>',
  sliders:'<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',origin:'<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>'};
const GLYPH={'‹':'chevL','›':'chevR','＋':'plus','−':'minus','⋯':'more','▦':'table','⛓':'graph','✕':'close','⤢':'expand','⤡':'shrink','📌':'pin','⌖':'origin'};
function icon(n){const s=document.createElement('span'),p=PH[n];s.className='ic';s.innerHTML=p
  ?'<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">'+(p[1]?'<g class="icl">'+p[0]+'</g><g class="icf">'+p[1]+'</g>':p[0])+'</svg>'
  :'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICONS[n]+'</svg>';return s}
function h(t,a={},...c){
  const e=document.createElement(t);
  for(const k in a){const v=a[k];
    if(k==='class')e.className=v;
    else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);
    else if(k==='draggable')e.draggable=!!v;      // draggable="" 는 '끌 수 없음'으로 처리되므로 프로퍼티로 설정
    else if(v===true)e.setAttribute(k,'');
    else if(v!==false&&v!=null)e.setAttribute(k,(k==='title'||k==='placeholder'||k==='aria-label')?keyText(v):v)}
  if(t==='button'){      // 접근성: 아이콘 버튼도 화면 읽기에 이름이 나오게 + 기호 하나짜리 버튼은 선 아이콘으로
    if(a.title&&!a['aria-label'])e.setAttribute('aria-label',keyText(String(a.title).split('\n')[0]));
    const cc=c.flat().filter(x=>x!=null&&x!==false);
    if(cc.length===1&&typeof cc[0]==='string'&&GLYPH[cc[0]]&&/(^|\s)(cbtn|ico|pinx|x|ic-ok)(\s|$)/.test(a.class||'')){e.append(icon(GLYPH[cc[0]]));e.classList.add('hasic');return e}
  }else if(a.onclick&&(t==='span'||t==='div')&&/(^|\s)(chip|ep|epg|fold|tlgbar|tlgstrip|ent)(\s|$)/.test(a.class||'')){e.setAttribute('role','button');e.tabIndex=0}      // 키보드로도 누를 수 있게
  for(const x of c.flat())if(x!=null&&x!==false)e.append(x.nodeType?x:document.createTextNode(keyText(x)));
  return e;
}
/* 고르기 상자: 앱 모양의 단추 + 목록 (많으면 찾기 칸). 폰에서는 기기의 고르기 화면을 그대로 씀
   opts: [값, 이름, 색?] · {title:'묶음 이름'} · 배열이나 배열을 주는 함수 (함수면 누를 때 만듦 — 카드가 수백 장이어도 가볍게) */
const nativePick=()=>(typeof PHONE!=='undefined'&&PHONE)||matchMedia('(hover:none) and (pointer:coarse)').matches;
function sel(opts,val,onch,cls){
  const get=()=>(typeof opts==='function'?opts():opts),first=opts.first||(o=>o.find(x=>x[0]===val)||o.find(x=>!x.title)||['',''])(get());
  if(nativePick()){
    const s=h('select',{class:cls||'',onchange:e=>onch(e.target.value)}),add=L=>{for(const x of L)if(!x.title)s.append(h('option',{value:x[0],selected:x[0]===val},x[1]))};
    if(typeof opts!=='function'){add(opts);return s}
    s.append(h('option',{value:first[0],selected:true},first[1]));let full=false;
    const fill=()=>{if(full)return;full=true;const keep=s.value;s.textContent='';add(get());s.value=keep};
    for(const ev of ['pointerdown','mousedown','touchstart','focus','keydown'])s.addEventListener(ev,fill,{passive:true});
    return s}
  const t=h('span',{class:'selt'},first[1]);let cur=first[0];
  const b=h('button',{type:'button',class:'selb'+(cls?' '+cls:''),'data-pop':'1','aria-haspopup':'listbox',onclick:e=>{e.preventDefault();e.stopPropagation();const L=get();
    popMenu(b,L.map(x=>x.title?x:{label:x[1],sw:x[2],on:x[0]===cur,fn:()=>{if(x[0]===cur)return;b.value=x[0];onch(x[0])}}),{find:L.length>9,at:'left'})}},t,icon('chevD'));
  Object.defineProperty(b,'value',{get:()=>cur,set:v=>{cur=v;const x=get().find(y=>y[0]===v);if(x)t.textContent=x[1]}});
  return b;
}
const lazySel=sel;
const segOld=(items,val,fn)=>h('span',{class:'seg'},...items.map(([k,l])=>h('button',{class:val===k?'on':'','aria-pressed':String(val===k),onclick:()=>fn(k)},l)));
/* 나란한 버튼: 가짓수가 적고 이름이 짧으면 한눈에 다 보이게, 많으면 고르기 상자로 */
const seg=(items,val,fn)=>{
  if(items.length<3||(items.length<6&&items.reduce((n,[,l])=>n+String(l).length,0)<=20))return segOld(items,val,fn);
  const i=Math.max(0,items.findIndex(([k])=>k===val));
  return sel(items.map(([,l],j)=>[j,l]),i,v=>fn(items[+v][0]),'seg2');
};
const tabs=(items,val,fn)=>{const t=segOld(items,val,fn);t.classList.add('tabs');return t};
const EM=(e,ic)=>{const i=icon(ic);i.classList.add('em');return i};      // 이모지 대신 선 아이콘
const nameKey=t=>String(t||'').replace(/\s+/g,'').toLowerCase();
const p2=n=>String(n).padStart(2,'0');
const fmtTime=t=>{const d=new Date(t);return `${d.getMonth()+1}/${d.getDate()} ${p2(d.getHours())}:${p2(d.getMinutes())}`};
function toastClose(){const e=$('toast');clearTimeout(toast.t);e.classList.remove('on','act')}      // 알림 바로 닫기 (알림을 누르거나 Esc)
function toastUndoStale(){const e=document.getElementById('toast');if(e&&e.classList.contains('act'))toastClose()}      // 그 뒤에 다른 걸 바꾸거나 ⌘Z 를 누르면, 알림의 '되돌리기'는 더 이상 그 일을 되돌리지 않으니 닫음
function toast(t,o){const e=$('toast');e.textContent=keyText(t);e.classList.toggle('act',!!(o&&o.undo));if(o&&o.undo)e.append(h('button',{class:'tundo',onclick:()=>{e.classList.remove('on','act');undo()}},'되돌리기'));e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on','act'),o&&o.undo?5000:1800);
  if(!e._ck){e._ck=1;e.title='눌러서 닫기';e.addEventListener('click',ev=>{if(!ev.target.closest('.tundo'))toastClose()});document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&e.classList.contains('on'))toastClose()},true)}}
