/* ============ 단축키 바꾸기 ============
   단축키를 처리하는 코드는 그대로 두고, 바꾼 키가 눌리면 원래 키가 눌린 것처럼 바꿔서 다시 보냄 (바꾸기 전 키는 막음).
   그래서 언제 되고 안 되는지(글 쓰는 중 · 팝업 열림 …)는 원래 단축키와 똑같음. 바꾼 것만 UIP.keys 에 (모든 작품이 같이 씀)
   키 적는 법: M+ ⌘(Ctrl) · A+ ⌥(Alt) · S+ ⇧ + e.code */
const KEYS=[['new','새 카드 · 새 행','M+KeyN'],['find','전체 검색','M+KeyF'],['work','작품 바꾸기','M+KeyO'],['claude','Claude에게 물어보기','M+KeyJ'],['zen','집중 모드','A+KeyZ'],['dial','바로가기판','A+KeyQ'],
  ['back','뒤로 가기','M+BracketLeft'],['fwd','앞으로 가기','M+BracketRight'],['send','고른 카드를 화 · 보관으로','A+KeyE'],['fit','보드 맞춤','A+KeyF'],['tidy','보드 정리','A+KeyT'],['rand','보드 랜덤','A+KeyR'],['spread','보드 스프레드','A+KeyS'],['grave','무덤 보드','A+Digit4'],
  ['report','버그 · 고칠 점 적기','M+S+KeyB'],['full','전체 화면','M+Period'],['set','설정','M+Comma'],['help','도움말','M+Slash']];
const KEY_CH={BracketLeft:'[',BracketRight:']',Period:'.',Comma:',',Slash:'/',Semicolon:';',Quote:"'",Backslash:'\\',Backquote:'`',Minus:'−',Equal:'＋',Space:'Space',ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',Enter:'Enter'};
const KEY_HELD=/^(M\+(Key[CVXAZYSBIUKQWRTPLHM]|Digit\d|Equal|Minus|Enter|S\+Key[ZHFTNRIJC])|A\+(Digit[123]|Arrow\w+)|M\+A\+.+|(M\+|A\+)*(S\+)?(Enter|Tab|Escape|Backspace|Delete))$/;      // 글쓰기 · 브라우저 · 카드 분류가 쓰는 키
let KEY_PASS=false,KEY_GRAB=null;
const keyMine=()=>typeof UIP==='object'&&UIP&&UIP.keys||{};
const keyDef=id=>KEYS.find(k=>k[0]===id)[2],keyOf=id=>keyMine()[id]||keyDef(id);
const keyShow=c=>c.replace('M+','⌘').replace('A+','⌥').replace('S+','⇧').replace(/(Key|Digit)(\w)$/,'$2').replace(/[A-Z][a-z]\w+$/,x=>KEY_CH[x]||x);
const keyShowNow=c=>keyText(keyShow(c),true);
function keyCombo(e){
  if(!e.code||/^(Meta|Control|Alt|Shift|OS)/.test(e.code)||(IS_MAC?e.ctrlKey:e.metaKey))return null;
  return (modKey(e)?'M+':'')+(e.altKey?'A+':'')+(e.shiftKey?'S+':'')+e.code;
}
function keySwap(s){      // 화면에 적힌 단축키도 바꾼 것으로 (utils.js keyText 가 부름)
  const L=KEYS.filter(k=>keyOf(k[0])!==k[2]);if(!L.length)return s;
  const m=new Map(L.map(k=>[keyShow(k[2]),keyShow(keyOf(k[0]))])),esc=x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  return s.replace(new RegExp(`(?<![⌘⌥⇧])(${[...m.keys()].sort((a,b)=>b.length-a.length).map(esc).join('|')})(?![A-Za-z0-9])`,'g'),x=>m.get(x));
}
function keyRun(id,target){      // 원래 키가 눌린 것처럼
  const c=keyDef(id),code=c.split('+').pop(),M=c.includes('M+');
  const ev=new KeyboardEvent('keydown',{code,key:KEY_CH[code]||code.slice(-1).toLowerCase(),metaKey:M&&IS_MAC,ctrlKey:M&&!IS_MAC,altKey:c.includes('A+'),shiftKey:c.includes('S+'),bubbles:true,cancelable:true});
  KEY_PASS=true;try{(target&&target.isConnected?target:document.body).dispatchEvent(ev)}finally{KEY_PASS=false}
}
const keyTyping=t=>!!t&&((t.tagName==='TEXTAREA'&&!t.readOnly)||(t.tagName==='INPUT'&&/^(text|search|number|email|password|)$/.test(t.type||''))||t.isContentEditable);
window.addEventListener('keydown',e=>{
  if(KEY_PASS)return;
  if(KEY_GRAB){if(e.key==='Tab')return;e.preventDefault();e.stopImmediatePropagation();const g=KEY_GRAB,c=keyCombo(e);if(e.key==='Escape')g(null);else if(c)g(c);return}
  if(!Object.keys(keyMine()).length||e.isComposing)return;
  const c=keyCombo(e);if(!c||(!c.startsWith('M+')&&keyTyping(e.target)))return;      // ⌥ 만 쓰는 키는 글 쓰는 중에는 글자로
  const hit=KEYS.find(k=>c!==k[2]&&keyOf(k[0])===c),old=!hit&&KEYS.some(k=>k[2]===c&&keyOf(k[0])!==c)||!hit&&IS_WEB()&&c==='A+KeyN'&&keyOf('new')!==keyDef('new');
  if(!hit&&!old)return;
  e.preventDefault();e.stopImmediatePropagation();if(hit)keyRun(hit[0],e.target);
},true);
function keyWhy(id,c){      // 쓸 수 없는 키면 까닭
  if(!/^(M|A)\+/.test(c))return '⌘ 나 ⌥ 를 함께 눌러 주세요';
  const o=KEYS.find(k=>k[0]!==id&&keyOf(k[0])===c);if(o)return `‘${o[1]}’에 쓰는 키예요`;
  const m=/^M\+(?:Key|Digit)(.)$/.exec(c),kd=m&&S.kinds.find(k=>k.key===m[1]);if(kd)return `‘${kd.name}’ 새 카드에 쓰는 키예요`;
  return c!==keyDef(id)&&KEY_HELD.test(c)?'글쓰기나 브라우저가 쓰는 키라 바꿀 수 없어요':'';
}
function showKeys(){
  let grab=null,why='',q='';
  const list=h('div',{class:'keylist'}),set=(id,c)=>{const m={...keyMine()};if(!c||c===keyDef(id))delete m[id];else m[id]=c;UIP.keys=Object.keys(m).length?m:undefined;saveUIP();renderTop()};
  const stop=()=>{grab=null;KEY_GRAB=null};
  const start=id=>{grab=id;why='';KEY_GRAB=c=>{if(!list.isConnected)return stop();if(!c){stop();why='';return draw()}why=keyWhy(id,c);if(!why){set(id,c);stop()}draw()};draw()};
  const draw=()=>{list.replaceChildren(...KEYS.filter(k=>!q||normQ(k[1]+keyShowNow(keyOf(k[0]))).includes(normQ(q))).map(([id,n,d])=>h('div',{class:'krow2 keyrow'},h('span',{},n,grab===id&&why?h('small',{class:'keywhy'},why):null),
    keyOf(id)!==d?h('button',{class:'quiet',onclick:()=>{stop();const o=KEYS.find(k=>k[0]!==id&&keyOf(k[0])===d);if(o)toast(`‘${o[1]}’에 쓰고 있어서 되돌리지 못했어요`);else set(id,null);draw()}},'처음대로'):null,
    h('button',{class:'keyb'+(grab===id?' on':''),'aria-label':`${n} 단축키 바꾸기`,onclick:()=>grab===id?(stop(),draw()):start(id)},grab===id?'누를 키…':keyShowNow(keyOf(id))))))};
  draw();
  openModal(mtitle('단축키 바꾸기'),h('p',{class:'muted'},'키를 누르고 새 단축키를 치세요. Esc 는 취소예요. 카드 분류의 키는 설정 → 글쓰기 → 카드 분류에서 바꿔요.'),
    h('input',{class:'hfind',type:'search',placeholder:'단축키 찾기',oninput:e=>{q=e.target.value;draw()}}),list,
    closeRow(h('button',{onclick:()=>{stop();UIP.keys=undefined;saveUIP();renderTop();draw()}},'모두 처음대로')));
}
document.addEventListener('pointerdown',e=>{if(KEY_GRAB&&!(e.target.closest&&e.target.closest('.keyb')))KEY_GRAB(null)},true);
