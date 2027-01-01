/* ============ 모달: 설정 / 휴지통 ============ */
const openModal=(...n)=>{const b=$('mbox');b.innerHTML='';b.style.width='';
  const fsb=h('button',{class:'cbtn',title:'크게 보기 / 원래 크기 (팝업 전체화면)',onclick:()=>{UIP.mfs=!UIP.mfs;saveUIP();$('modal').classList.toggle('fs',!!UIP.mfs);fsb.replaceChildren(icon(UIP.mfs?'shrink':'expand'));window.dispatchEvent(new Event('modalresize'))}},UIP.mfs?'⤡':'⤢');
  b.append(h('div',{class:'mtools'},fsb,h('button',{class:'cbtn',title:'닫기 (Esc)',onclick:closeModal},'✕')),...n.filter(x=>x!=null&&x!==false));
  if(!$('modal').classList.contains('on'))MODAL_RET=document.activeElement;$('modal').classList.toggle('fs',!!UIP.mfs);$('modal').classList.add('on');
  setTimeout(()=>{if(!$('mbox').contains(document.activeElement)){const f=$('mbox').querySelector('input:not([type=file]):not([type=range])');(f||$('mbox')).focus({preventScroll:true})}},0)};
let MODAL_RET=null;
const closeModal=()=>{if(!$('modal').classList.contains('on'))return;$('modal').classList.remove('on');if(MODAL_RET&&document.contains(MODAL_RET))try{MODAL_RET.focus()}catch(e){}MODAL_RET=null};
document.addEventListener('keydown',e=>{
  const t=e.target;
  if((e.key==='Enter'||e.key===' ')&&t&&t.getAttribute&&t.getAttribute('role')==='button'&&!e.isComposing){e.preventDefault();t.click()}
  if(e.key==='Tab'&&$('modal').classList.contains('on')&&!document.querySelector('.dlg')){      // 팝업 안에서만 포커스 이동
    const f=[...$('mbox').querySelectorAll('button:not([disabled]),input,select,textarea,[tabindex="0"]')].filter(x=>x.offsetParent);if(!f.length)return;
    const i=f.indexOf(document.activeElement);if(i<0||(e.shiftKey&&i===0)||(!e.shiftKey&&i===f.length-1)){e.preventDefault();f[e.shiftKey?(i<=0?f.length-1:i-1):0].focus()}}
});
$('modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal()});
const mtitle=t=>h('h3',{style:'margin:0 0 8px;font-size:1.25em;font-weight:700;letter-spacing:-.02em'},t);
const closeRow=(...x)=>h('div',{class:'row',style:'margin-top:14px'},...x,h('span',{class:'sp'}),h('button',{class:'on',onclick:closeModal},'완료'));

/* 올린 글꼴: 앱 · 웹 · 폰이 같이 씀 — 저장소(Repo.fonts)에 넣으면 동기화로 다른 기기에도 감 (storage/fonts.js · storeCore.js)
   예전처럼 이 브라우저(IndexedDB)에만 있던 글꼴은 처음 켤 때 저장소로 옮김 · 저장소가 없으면(파일로 직접 연 화면) 예전처럼 IndexedDB */
const FONTS=[];
const FONT_SYNC_LIMIT=9*1024*1024;      // storeCore.js 의 FONT_SYNC_MAX (base64) 와 짝: 이보다 큰 파일은 이 기기에만
const idb=()=>new Promise((res,rej)=>{const r=indexedDB.open('storyline',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const idbGet=async k=>{const db=await idb();return new Promise((res,rej)=>{const q=db.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})};
const idbSet=async(k,v)=>{const db=await idb();return new Promise((res,rej)=>{const t=db.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=()=>res();t.onerror=()=>rej(t.error)})};
const b64Of=buf=>{const u=new Uint8Array(buf);let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
const bufOf=b64=>{const s=atob(b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer};
async function registerFont(f){const ff=new FontFace('UF_'+f.id,f.data);await ff.load();document.fonts.add(ff);if(!FONTS.some(x=>x.id===f.id))FONTS.push({id:f.id,name:f.name,ff})}
async function loadFonts(){
  try{
    if(Repo.fonts){
      const old=(await idbGet('fonts').catch(()=>null))||[];      // 예전에 이 브라우저에만 넣어 둔 글꼴 → 저장소로 (한 번)
      if(old.length){const have=new Set(Repo.fonts.list().map(x=>x.id));let moved=true;
        for(const f of old)if(!have.has(f.id))try{if(!await Repo.fonts.add(f.id,JSON.stringify({name:f.name,data:b64Of(f.data)})))moved=false}catch(e){moved=false;logErr('글꼴 옮기기 '+f.name,e)}
        if(moved)await idbSet('fonts',[]).catch(e=>logErr('글꼴 옮기기 정리',e))}
      await syncFonts();
    }else for(const f of (await idbGet('fonts'))||[]){try{await registerFont(f)}catch(e){logErr('글꼴 불러오기 '+f.name,e)}}
  }catch(e){logErr('글꼴 목록 읽기',e)}
  applySettings();requestAnimationFrame(()=>{fitAll();hlLayoutAll()});
}
/* 저장소에 있는데 아직 안 불러온 글꼴을 불러옴 (처음 켤 때 · 다른 기기에서 올린 글꼴을 받았을 때) */
async function syncFonts(){
  if(!Repo.fonts)return false;let added=false;
  for(const x of Repo.fonts.list()){
    if(FONTS.some(f=>f.id===x.id))continue;
    try{const t=await Repo.fonts.read(x.id),o=t&&JSON.parse(t);if(o&&o.data){await registerFont({id:x.id,name:x.name,data:bufOf(o.data)});added=true}}
    catch(e){logErr('글꼴 불러오기 '+x.name,e)}
  }
  return added;
}
/* 글꼴 파일 이름 → 보기 좋은 이름: 확장자 · 굵기 꼬리표(-Regular 등)를 떼고, 잘 알려진 한글 글꼴은 한글 이름으로 */
const FONT_KO={maruburi:'마루부리',nanummyeongjo:'나눔명조',nanumgothic:'나눔고딕',nanumsquare:'나눔스퀘어',nanumbarungothic:'나눔바른고딕',kopubbatang:'KoPub 바탕',kopubdotum:'KoPub 돋움',ridibatang:'리디바탕',notoserifkr:'Noto Serif KR',notosanskr:'Noto Sans KR'};
function fontNameOf(file){
  const n=file.replace(/\.[^.]+$/,'').replace(/[-_ ]?(Regular|Normal|Book|Roman|Medium|Light|ExtraLight|Thin|SemiBold|Bold|ExtraBold|Heavy|Black|Variable|VF)$/i,'').trim()||file;
  return FONT_KO[n.toLowerCase().replace(/[^a-z0-9]/g,'')]||n;
}
/* 목록에 보일 이름: 예전에 같은 글꼴을 두 번 올렸거나 파일 이름 그대로 들어간 것도 다듬어 보임 (같은 이름은 뒤에 번호) */
const fontLabels=()=>{const seen={};return FONTS.map(f=>{const n=fontNameOf(f.name),k=(seen[n]=(seen[n]||0)+1);return [f.id,k>1?`${n} (${k})`:n]})};
const fontLabel=id=>(fontLabels().find(x=>x[0]===id)||[])[1]||'';
async function addFontFile(file){
  if(!file)return;if(file.size>20*1024*1024)return notice('20MB 이하의 글꼴 파일만 올릴 수 있어요');
  const name=fontNameOf(file.name),same=FONTS.find(x=>x.name===name);
  if(same){setSetting('family','u:'+same.id);return toast(`‘${name}’ 글꼴은 이미 있어요 · 그 글꼴로 바꿨어요`)}      // 같은 글꼴을 두 번 올려 목록에 두 번 나오지 않게
  const f={id:uid(),name,data:await file.arrayBuffer()};
  try{await registerFont(f)}catch(e){return notice('글꼴로 읽을 수 없는 파일이에요 (ttf / otf / woff / woff2)')}
  try{
    if(Repo.fonts){if(!await Repo.fonts.add(f.id,JSON.stringify({name:f.name,data:b64Of(f.data)})))throw new Error('저장 실패')}
    else{const l=(await idbGet('fonts'))||[];l.push(f);await idbSet('fonts',l)}
  }catch(e){return notice('글꼴을 보관하지 못했어요')}
  setSetting('family','u:'+f.id);
  toast(Repo.fonts&&file.size<=FONT_SYNC_LIMIT?'글꼴을 적용했어요 · 다른 기기에도 같이 보여요':Repo.fonts?'글꼴을 적용했어요 · 파일이 커서(9MB 넘음) 이 기기에만 있어요':'글꼴을 적용했어요');
}
async function delFont(id){      // 그만두면 false
  if(!await askConfirm('이 글꼴을 이 기기에서 지울까요? (다른 기기에 있는 건 그대로예요)'))return false;
  try{if(Repo.fonts)Repo.fonts.remove(id);else await idbSet('fonts',((await idbGet('fonts'))||[]).filter(f=>f.id!==id))}catch(e){logErr('글꼴 지우기',e)}
  const i=FONTS.findIndex(f=>f.id===id);if(i>=0){document.fonts.delete(FONTS[i].ff);FONTS.splice(i,1)}
  if(S.settings.family==='u:'+id)S.settings.family='';saveNow();applySettings();if($('modal').classList.contains('on'))showSettings();      // 폰 화면에서 지울 때는 설정 창을 열지 않음
}
const MAIN_THEMES=new Set(['auto','light','paper','sepia','contrast','dark','ink','midnight','nord','dracula']);
const DARK_THEMES=new Set(['dark','ink','midnight','nord','dracula','mocha','forest','graphite','ocean','emerald','moss','plum','terminal','cyber','hitel']);      // 어두운 테마
const AUTO_NIGHT='nord',AUTO_DARK=matchMedia('(prefers-color-scheme:dark)');
AUTO_DARK.addEventListener('change',()=>{if(typeof S==='object'&&S&&(!S.settings.theme||S.settings.theme==='auto'))applySettings()});      // 앱을 켜 둔 채 기기가 밤 모드로 바뀌어도 따라감
const FONT_BASE='"Pretendard Variable","Pretendard",-apple-system,BlinkMacSystemFont,"SF Pro Text","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif';
const FONT_FAM={'':FONT_BASE,serif:'"Noto Serif KR App","Noto Serif KR","Batang","AppleMyungjo",serif',sans:'"Noto Sans KR","Nanum Gothic","Apple SD Gothic Neo",sans-serif'};
const famCss=f=>f.startsWith('u:')?`"UF_${f.slice(2)}",${FONT_BASE}`:(FONT_FAM[f]||FONT_BASE);      // 글꼴 설정 값 → CSS (폰 화면 글꼴 고르기도 같은 것)
let ASIG='';
function applySettings(){
  const s=S.settings,r=document.documentElement,dot=UI.mode==='write'?dotColor():'',th=dot?DOT_THEME[dot]:s.theme;      // 도트 모드는 자기 색 (메뉴 · 창은 가장 가까운 테마로)
  {const sig=[dot,s.theme,AUTO_DARK.matches,s.font,s.family,s.noteFull,s.hlStyle,s.bubbleLv,s.boardBg,s.boardPat,s.look].join('|');if(sig===ASIG)return;ASIG=sig}      // 다시 그릴 때마다 불림: 값이 그대로면 문서 전체 모양을 다시 셈하지 않게
  delete s.look;delete s.skin;delete s.plain;      // 없앤 '예전 모양' 설정 (2026-12)
  if(dot)r.dataset.dot=dot;else{delete r.dataset.dot;dotGone()}
  if(!th||th==='auto'){if(AUTO_DARK.matches)r.setAttribute('data-theme',AUTO_NIGHT);else r.removeAttribute('data-theme')}      // 자동: 기기가 어두운 모드면 '노드' (취향 진단 2026-12), 밝으면 기본
  else r.setAttribute('data-theme',th);
  {const dk=DARK_THEMES.has(r.getAttribute('data-theme'));r.style.colorScheme=dk?'dark':'light';      // 어두운 테마: 브라우저에도 알림 → iPhone 키보드 · 스크롤 막대 · 기본 입력 칸도 어둡게
    let m=document.querySelector('meta[name=theme-color]');if(!m){m=document.createElement('meta');m.name='theme-color';document.head.append(m)}
    m.content=getComputedStyle(r).getPropertyValue('--bg').trim()||(dk?'#1c1c1e':'#f3f3f2')}      // 폰 브라우저 위 · 아래 막대도 앱 바탕색으로
  r.style.setProperty('--fs',(s.font||DEF_FONT)+'px');
  r.classList.toggle('notefull',s.noteFull==='full');      // 긴 포스트잇: 보드에서 잘리지 않고 글 길이만큼
  const hs=s.hlStyle||DEF_HL;r.classList.toggle('hl-on',hs!=='off');r.classList.toggle('hl-inset',hs==='inset');r.classList.toggle('hl-raised',hs==='raised');r.classList.toggle('hl-bubble',hs==='bubble');
  ['1','2','3'].forEach(n=>r.classList.toggle('bub-'+n,(s.bubbleLv||'1')===n));
  {const dm=(getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g)||[255,255,255]).map(Number);r.classList.toggle('dk',(.299*dm[0]+.587*dm[1]+.114*dm[2])<110)}
  const bb=BOARDS.find(b=>b[0]===(s.boardBg||''));
  if(bb&&bb[0]){r.style.setProperty('--board',bb[2]);r.style.setProperty('--dot',bb[3]?'rgba(255,255,255,.14)':(bb[0]==='cork'?'rgba(120,80,20,.28)':'rgba(0,0,0,.16)'))}
  else{r.style.removeProperty('--board');r.style.removeProperty('--dot')}
  applyView();
  r.style.setProperty('--ff',famCss(s.family||''));r.style.setProperty('--story',famCss(s.family||'serif'));      // 메뉴는 고딕 · 내가 쓴 글은 명조 (글꼴을 직접 고르면 둘 다 그 글꼴)
}
function setSetting(k,v){if(k==='useFilter')UI.usedAsBoard=false;S.settings[k]=v;if(k==='hlStyle')S.settings.hlTouched=true;saveNow();applySettings();if($('modal').classList.contains('on'))showSettings();if(k==='showUsed'||k==='pinAlways'||k==='useFilter'||k==='showStrings'||k==='hlStyle'||k==='bubbleLv'||k==='bubbleShape'||k==='stringStyle'||k==='stringW'||k==='stringColor'||k==='pinColor'||k==='noteFull')renderAll()}
const THEMES=[['auto','자동','linear-gradient(90deg,#f3f3f2 50%,#2e3440 50%)'],['light','밝게','#f3f3f2'],['paper','종이','linear-gradient(135deg,#fffcf0 55%,#205ea6 55%)'],['cotori','베이지','#efe3cf'],['lavender','라벤더','#ddd6f3'],['rose','로즈','#ecd3d9'],['contrast','고대비','linear-gradient(90deg,#fff 50%,#000 50%)'],
    ['snow','눈','#f7f9fb'],['sky','하늘','linear-gradient(135deg,#eef5fb 55%,#165a96 55%)'],['mint','민트','#d6efe3'],['peach','복숭아','#f8d9c8'],['sepia','세피아','#e7d8bb'],['solarized','솔라','linear-gradient(135deg,#fdf6e3 55%,#185a89 55%)'],['olive','올리브','linear-gradient(135deg,#f2f2e6 55%,#505b1b 55%)'],
    ['dark','어둡게','#1c1c1e'],['ink','먹','linear-gradient(135deg,#1c1b1a 55%,#4385be 55%)'],['midnight','밤하늘','#12162a'],['nord','노드','linear-gradient(135deg,#3b4252 55%,#88c0d0 55%)'],['dracula','드라큘라','linear-gradient(135deg,#1b111c 55%,#c9283a 55%)'],['mocha','모카','linear-gradient(135deg,#2b231f 55%,#e0a96d 55%)'],['forest','숲','linear-gradient(135deg,#343f44 55%,#a7c080 55%)'],
    ['graphite','흑연','#2e3034'],['ocean','바다','linear-gradient(135deg,#16293a 55%,#4fb3d9 55%)'],['emerald','에메랄드','linear-gradient(135deg,#162c25 55%,#3ecf98 55%)'],['moss','이끼','linear-gradient(135deg,#262c21 55%,#a9c46c 55%)'],['plum','자두','linear-gradient(135deg,#2b1f31 55%,#c98bdc 55%)'],['terminal','터미널','linear-gradient(135deg,#0b0f0b 55%,#39d353 55%)'],['cyber','사이버','linear-gradient(135deg,#1b1630 55%,#ff4fd8 55%)'],['hitel','하이텔','linear-gradient(135deg,#0a1a8c 55%,#ffd84a 55%)']];      // [키, 이름, 견본 색] (설정 · 폰 화면이 같이 씀)
function showSettings(){      // 설정: 겉모습 / 글쓰기 / 데이터 — 자주 쓰는 것만 보이고 나머지는 “더 보기”
  const s=S.settings,size=s.font||DEF_FONT,tab=UI.setTab||'look';
  const row=(label,note,...ctrl)=>{const r=h('div',{class:'srow'},h('div',{class:'sl'},label,note?h('span',{class:'muted'},note):null),h('div',{class:'sc'},...ctrl));
    r.querySelectorAll('select:not([aria-label])').forEach(x=>{const p=x.previousElementSibling,sub=p&&p.matches('span.muted')?' '+p.textContent:'';x.setAttribute('aria-label',label+sub)});      // 화면 읽기 프로그램이 무엇을 고르는 칸인지 읽게 (가로 · 세로처럼 앞에 작은 이름이 있으면 같이)
    return r};
  const SIMPLE=simpleOn(),TH=SIMPLE?THEMES.filter(t=>['auto','light','dark',s.theme||'auto'].includes(t[0])):THEMES;      // 간단하게: 자동 · 밝게 · 어둡게 (지금 쓰는 테마는 그대로 보임)
  const DARK=DARK_THEMES,TS=UI.allTh?TH:TH.filter(t=>MAIN_THEMES.has(t[0])||t[0]===s.theme);      // 자주 쓰는 것만 먼저 (지금 쓰는 테마는 늘 보임)
  const cur=TH.find(t=>t[0]===(s.theme||'auto'))||TH[0];
  const dot=([k,n,bg])=>h('button',{class:'tsw'+((s.theme||'auto')===k?' sel':''),title:n,onclick:()=>setSetting('theme',k)},h('i',{style:`background:${bg}`}),h('span',{},n.replace(/\s*\(.*\)/,'')));
  const SHAPES=[['','포스트잇'],['index','인덱스 카드'],['tape','테이프 메모'],['spiral','스프링 노트'],['round','둥근 카드'],['polaroid','폴라로이드'],['washi','마스킹 테이프'],['bubble','말풍선'],['dogear','접힌 모서리'],['receipt','영수증']];
  const MORE_T={look:'보드 · 핀 · 줄 · 글꼴',write:'카드 분류',data:'폴더'};
  const more=(key,...items)=>{const open=!!(UI.setMore&&UI.setMore[key]),tg=()=>{UI.setMore=UI.setMore||{};UI.setMore[key]=!open;showSettings()};
    return [h('button',{class:'sfold',onclick:tg},icon(open?'chevD':'chevR'),h('span',{},MORE_T[key]),h('small',{},key==='write'?S.kinds.length:key==='data'?2:items.filter(Boolean).length)),...(open?items:[])]};      // 접힌 한 줄 (제목 + 개수)
  const kinds=S.kinds.map(k=>h('div',{class:'krow'},
    h('input',{type:'color',value:k.color,title:k.colorMode==='random'?'랜덤 색 사용 중':'포스트잇 색',style:k.colorMode==='random'?'opacity:.3':'',disabled:k.colorMode==='random',onchange:e=>{act(()=>k.color=e.target.value);showSettings()},oninput:e=>edit(()=>k.color=e.target.value)}),
    h('input',{value:k.name,class:'kname',onchange:e=>{const v=e.target.value.trim();if(!v||S.kinds.some(x=>x!==k&&nameKey(x.name)===nameKey(v))){e.target.value=k.name;return toast('이름이 비었거나 이미 있어요')}act(()=>k.name=v);showSettings()}}),
    seg([['fixed','고정'],['random','랜덤']],k.colorMode||'fixed',v=>{act(()=>{k.colorMode=v});showSettings()}),
    h('span',{class:'kdest',title:'위키로 두면 위키 탭의 ‘정리할 메모’에 먼저 보여요 · 무엇을 고르든 화 · 보관 칸 · 위키 어디에나 넣을 수 있어요'},h('span',{class:'muted'},'주로 가는 곳'),
      segOld([['draft','원고'],['wiki','위키']],kindDest(k),v=>{act(()=>{k.dest=v});showSettings()})),
    h('span',{class:'khk',title:'이 키를 누르면 이 분류의 포스트잇이 바로 만들어져요'},h('span',{class:'muted'},IS_WEB()?'⌘⌥':'⌘'),
      sel(HOTKEYS.map(x=>[x,x||'없음']),k.key||'',v=>{
        const o=v&&S.kinds.find(x=>x!==k&&x.key===v);
        act(()=>{if(o)o.key='';k.key=v});if(o)toast(`'${o.name}'의 단축키를 비웠어요 (같은 키)`);showSettings()})),
    h('button',{class:'kdel',disabled:S.kinds.length<2,title:'삭제 (이 분류의 카드는 다른 분류로 옮겨져요)',onclick:async()=>{if(!await askConfirm(`'${k.name}' 분류를 지울까요? 이 분류의 카드는 '${S.kinds.find(x=>x!==k).name}'(으)로 옮겨져요.`))return;const to=S.kinds.find(x=>x!==k).id;act(()=>{S.cards.forEach(c=>{if(c.kind===k.id)c.kind=to});S.kinds=S.kinds.filter(x=>x!==k)});showSettings()}},'✕')));
  const T={
    look:[
      row('간단하게',SIMPLE?'쓰고 → 잇는 데 필요한 것만 보여요 · 끄면 모두 돌아와요':'무덤 · 보관 칸 · 갈래 · 관계망 · 전체 보기 · 등장표 · 꾸미기 설정을 숨겨요 · 카드와 글은 그대로',segOld([['0','끄기'],['1','켜기']],SIMPLE?'1':'0',k=>{setSetting('simple',k==='1');renderAll();toast(k==='1'?'간단하게 켰어요 · 설정 → 겉모습에서 언제든 끌 수 있어요':'모든 기능을 다시 보여요')})),
      row('이 작품에서 쓰는 화면','작품마다 따로 · 끈 화면은 위쪽 탭에서 숨겨요 (글 · 카드는 그대로)',h('div',{class:'modesw'},...MODES.filter(([k])=>!(SIMPLE&&(k==='all'||k==='graph'))).map(([k,n])=>{
        const hid=Array.isArray(s.hideModes)?s.hideModes:[],on=!hid.includes(k);
        return h('button',{class:'modebtn'+(on?' on':''),'aria-pressed':on?'true':'false',title:on?`${n} 숨기기`:`${n} 보이기`,onclick:()=>{
          const next=on?[...hid,k]:hid.filter(x=>x!==k),left=MODES.filter(([x])=>!(SIMPLE&&(x==='all'||x==='graph'))&&!next.includes(x));
          if(!left.length)return toast('화면을 하나는 남겨 두어요');
          setSetting('hideModes',next);renderAll()}},on?'✓ ':'',n)}))),
      SIMPLE?null:row('이름 목록 모양','왼쪽 인물 · 설정 목록',segOld([['text','글자 (｜로 구분)'],['chip','이름표']],s.leftStyle||'text',k=>{setSetting('leftStyle',k);renderLeft()})),
      SIMPLE?null:row('작게 보기','구상 보드를 줄여 글자가 이보다 작아지면 포스트잇을 모양만',segOld([['0','끄기'],['6','6px'],['8','8px'],['10','10px']],String(frDefPx()),k=>{setSetting('defPx',+k);applyView()})),
      row('화면 색',cur[1],...[['자동',[TH[0]]],['라이트',TS.filter(t=>t[0]!=='auto'&&!DARK.has(t[0]))],['다크',TS.filter(t=>DARK.has(t[0]))]].map(([n,L])=>h('div',{class:'tdots'},h('span',{class:'tlab'},n),h('div',{class:'tdl'},...L.map(dot)))),
        TH.length>TS.length||UI.allTh?h('button',{class:'quiet tmore',onclick:()=>{UI.allTh=!UI.allTh;showSettings()}},UI.allTh?'접기':`더 보기 (${TH.length-TS.length})`):null),
      SIMPLE?null:row('포스트잇 모양','기본',h('div',{class:'swgrid'},...SHAPES.map(([k,n])=>h('button',{class:'swb'+((s.noteShape||'')===k?' on':''),onclick:()=>setSetting('noteShape',k)},h('span',{class:'shp '+k},h('b'),k==='tape'||k==='bubble'?h('i'):null),n))),
        h('div',{class:'kshape'},h('span',{class:'muted'},'분류별로 다르게'),...S.kinds.map(k=>h('label',{class:'kshr'},h('i',{style:`background:${k.colorMode==='random'?RANDOM_BG:k.color}`}),k.name,
          sel([['global','기본 모양'],...SHAPES,['random','랜덤']],k.shape===undefined||k.shape===null?'global':k.shape,v=>{act(()=>{if(v==='global')delete k.shape;else k.shape=v});showSettings()}))))),
      row('글자',null,h('button',{onclick:()=>setSetting('font',Math.max(11,size-1))},'A−'),h('b',{class:'val'},size+'px'),h('button',{onclick:()=>setSetting('font',Math.min(22,size+1))},'A＋'),h('span',{class:'vsep'}),seg([['','기본'],['sans','고딕'],['serif','명조'],...fontLabels().map(([id,n])=>['u:'+id,n])],s.family||'',k=>setSetting('family',k))),
      row('집중 모드 글자',`다른 화면과 따로 · 지금 보기: ${zvName(zvView())}`,...[[-2,'A−'],[0],[2,'A＋']].map(([d,n])=>d?h('button',{onclick:()=>{zvFsSet(Math.max(16,Math.min(56,zvFsGet(zvView())+d)),zvView());showSettings()}},n):h('b',{class:'val'},zvFsGet(zvView())+'px'))),
      ...(SIMPLE?[]:more('look',
        row('보드 배경',null,h('div',{class:'swgrid'},...BOARDS.map(([k,n,col])=>h('button',{class:'swb'+((s.boardBg||'')===k?' on':''),onclick:()=>setSetting('boardBg',k)},h('span',{class:'tprev',style:`background:${col||'linear-gradient(90deg,#efede8 50%,#19191b 50%)'}`}),n))),seg(PATS,s.boardPat||'dot',k=>setSetting('boardPat',k))),
        row('핀',null,...PIN_COLORS.map(pc=>h('button',{class:'sw'+((s.pinColor||'black')===pc[0]?' on':''),style:`background:${pc[2]}`,title:pc[1],onclick:()=>setSetting('pinColor',pc[0])}))),
        row('핀 줄',null,seg([['1','보이기'],['0','숨기기']],s.showStrings===false?'0':'1',k=>setSetting('showStrings',k==='1')),seg([['thread','실'],['taut','팽팽'],['loose','느슨'],['dash','점선']],s.stringStyle||'thread',k=>setSetting('stringStyle',k)),seg([['s','가늘게'],['m','보통'],['l','굵게']],s.stringW||'m',k=>setSetting('stringW',k))),
        row('줄 색',null,...STRING_COLORS.map(([c,n])=>h('button',{class:'sw'+((s.stringColor||'#c8412b')===c?' on':''),style:`background:${c}`,title:n,onclick:()=>setSetting('stringColor',c)}))),
        row('내 글꼴',Repo.fonts?'ttf · otf · woff · 올리면 다른 기기(앱 · 웹 · 폰)에도 같이 보여요':'ttf · otf · woff',h('button',{onclick:()=>$('fontfile').click()},'＋ 글꼴 올리기'),...fontLabels().map(([id,n])=>h('button',{onclick:()=>delFont(id)},n+' ✕')),
          h('input',{id:'fontfile',type:'file',accept:'.ttf,.otf,.woff,.woff2,font/*',style:'display:none',onchange:e=>{const f=e.target.files[0];e.target.value='';addFontFile(f)}}))))].filter(Boolean),
    write:[
      row('쓰는 손맛','쓰고 끌고 별을 붙일 때 카드가 가볍게 반응해요',seg([['1','켜기'],['0','끄기']],UIP.feel===false?'0':'1',k=>{UIP.feel=k==='1';saveUIP();showSettings()})),
      row('말 표시','따옴표 · 괄호 속 대사',seg([['off','끄기'],['inset','음각'],['raised','양각'],['bubble','말풍선']],s.hlStyle||DEF_HL,k=>setSetting('hlStyle',k))),
      (s.hlStyle||DEF_HL)==='bubble'?row('말풍선 세기','기본은 은은하게',seg([['1','은은하게'],['2','보통'],['3','뚜렷하게']],s.bubbleLv||'1',k=>setSetting('bubbleLv',k))):null,
      SIMPLE?null:row('카드 무덤','화나 보관 칸에 안 넣은 카드는 이 기간이 지나면 무덤으로 가요 · 3일 전부터 D-3 표시 · 별 붙인 카드는 안 가요',seg([['3','3일'],['7','7일'],['14','14일'],['30','30일'],['0','끄기']],String(graveDays()),k=>{setSetting('graveDays',+k);if(graveTick())save();renderAll()})),
      row('단축키',null,h('button',{onclick:()=>showKeys()},'단축키 바꾸기…'),h('button',{onclick:()=>dialEdit()},'바로가기판 (⌥Q) 고르기…')),
      row('화마다 분량','타임라인 화 머리 아래에 목표까지 얼마나 썼는지 얇은 막대로 · 공백 빼고 글자 수 · 이 작품에만',seg([['0','끄기'],['3000','3천 자'],['5000','5천 자'],['7000','7천 자'],['10000','1만 자']],String(+s.epGoal||0),k=>{setSetting('epGoal',+k);renderAll()})),
      row('새 카드 분류','보드에서 더블클릭 · ⌘N 으로 만들 때 · 이 작품에만',...[['char','인물'],['setting','설정'],['none','미분류']].map(([p,n])=>h('label',{class:'nkind'},h('span',{class:'muted'},n),
        sel(S.kinds.map(k=>[k.id,k.name]),defKindPick(p),v=>{setNewKind(p,v);showSettings()})))),
      row('새 카드 크기',null,h('span',{class:'muted'},'가로'),seg([['s','소'],['m','중'],['l','대']],s.noteWk||'m',k=>setSetting('noteWk',k)),h('span',{class:'muted'},'세로'),seg([['s','소'],['m','중'],['l','대']],s.noteHk||'s',k=>setSetting('noteHk',k))),
      row('긴 포스트잇','글이 길어 잘린 포스트잇(⋯)을 보드에서 어떻게 보일지',seg([['','잘라 보이기'],['full','글 길이에 맞추기']],s.noteFull||'',k=>setSetting('noteFull',k))),
      ...terminalRows(row),
      ...more('write',
        h('div',{class:'srow'},h('div',{class:'sl'},'카드 분류 · 색 · 단축키',h('span',{class:'muted'},'⌘ + 키로 그 분류의 포스트잇을 바로 만들어요')),

        h('div',{class:'klist'},...kinds,h('button',{class:'kadd2',onclick:async()=>{
        const name=((await askName('새 분류 이름'))||'').trim();if(!name)return;
        if(S.kinds.some(k=>nameKey(k.name)===nameKey(name)))return toast('이미 있는 분류예요');
        const free=HOTKEYS.find(x=>x&&!S.kinds.some(k=>k.key===x))||'';
        act(()=>S.kinds.push({id:uid(),name,color:KIND_PAL[S.kinds.length%KIND_PAL.length],icon:'●',key:free}));showSettings();
      }},'＋ 분류 추가'))))].filter(Boolean),
    data:[
      row('백업',canKeepNow()?'큰 수정 전에 ‘지금 시점 백업’을 눌러 두면 그 시점으로 언제든 돌아갈 수 있어요':null,canKeepNow()?h('button',{onclick:keepNow},'지금 시점 백업'):null,h('button',{onclick:exportJson},'백업 파일 만들기'),Repo.backups?h('button',{onclick:showRestore},'자동 백업에서 복구'):null,cloudBk()?h('button',{onclick:showCloudRestore},'서버 백업에서 복구'):null,h('button',{title:'백업 파일(.json)을 골라 불러오기',onclick:()=>$('imp').click()},'불러오기 (.json)')),
      ...syncRows(row),
      ...freewriteRows(row),
      ...appUpdRows(row),
      row('내보내기',null,h('button',{onclick:()=>showManuscriptExport([0,S.episodes.length])},'원고 .txt'),h('button',{onclick:exportTimelineMd},'타임라인 .md'),h('button',{onclick:()=>exportWikiMd()},'위키 .md'),h('button',{onclick:exportSheetsMd},'인물 · 설정 .md'),h('button',{onclick:exportBoardPng},'코르크보드 .png')),
      row('작품 암호',lockOn()?'걸려 있어요 · 이 작품을 열 때 · 앱을 다시 켤 때 · 최소화했다 돌아올 때 물어요':'이 작품에만 · 다른 기기에서도 같은 암호',
        ...(lockOn()?[h('button',{onclick:()=>{closeModal();lockNow()}},'지금 잠그기'),h('button',{onclick:lockChange},'암호 바꾸기…'),h('button',{onclick:lockRemove},'암호 풀기…')]:[h('button',{onclick:lockSetup},'암호 걸기…')])),
      row('정리',null,h('button',{onclick:showTrash},'휴지통'+(S.trash.length?` (${S.trash.length})`:'')),S.demo?h('button',{onclick:async()=>{if(await askConfirm('예시 데이터를 모두 지울까요?')){closeModal();clearDemo()}}},'예시 지우고 시작'):null),
      ...(Repo.openFolder?more('data',row('폴더',null,h('button',{onclick:()=>Repo.openFolder('data')},'저장 폴더 열기'),h('button',{onclick:()=>Repo.openFolder('backups')},'백업 폴더 열기'),h('button',{title:'저장 · 백업 · 동기화가 실패하면 여기에 기록돼요',onclick:()=>Repo.openFolder('logs')},'오류 기록 폴더 열기'))):[])]};
  openModal(h('h3',{class:'mtitle'},'설정'),
    h('div',{class:'stabs'},tabs([['look','겉모습'],['write','글쓰기'],['data','데이터'],['claude','Claude']],tab,k=>{UI.setTab=k;showSettings()})),
    ...(tab==='claude'?claudeRows(row):T[tab]),
    closeRow());
}
function showTrash(){
  openModal(mtitle('휴지통'+(S.trash.length?` (${S.trash.length})`:'')),
    h('p',{class:'muted'},'삭제한 카드와 인물이 여기에 모여요. 복구하면 원래 목록으로 돌아가요.'),
    !S.trash.length?h('p',{class:'muted'},'비어 있어요.'):null,
    ...[...S.trash].reverse().map(t=>h('div',{class:'mrow'},
      h('span',{class:'l'},t.type==='char'?`인물 · ${t.data.name}`:t.type==='wiki'?`위키 · ${((t.data.rows||[])[0]||{}).title||'제목 없음'}${(t.data.rows||[]).length>1?` 외 ${t.data.rows.length-1}개`:''}`:`카드 · ${(t.data.text||'(빈 카드)').slice(0,30)}`),h('span',{class:'muted'},fmtTime(t.at)),
      h('button',{onclick:()=>{act(()=>{if(t.type==='wiki')wkRestore(t);else if(t.type==='char'){if(dupName(t.data.name))return toast('같은 이름의 인물이 이미 있어요');S.characters.push(t.data)}else{const c=t.data;delete c.discarded;delete c.graveAt;c.clock=Date.now();(c.idea?S.work.ideas:S.cards).unshift(c)}S.trash=S.trash.filter(x=>x!==t);autoLinkAll()});showTrash()}},'복구'),
      h('button',{onclick:async()=>{if(await askConfirm('완전히 삭제할까요? 되돌릴 수 없어요.')){S.trash=S.trash.filter(x=>x!==t);save();renderTop();showTrash()}}},'✕'))),
    closeRow(S.trash.length?h('button',{style:'color:var(--warn)',onclick:async()=>{if(await askConfirm('휴지통을 모두 비울까요?')){S.trash=[];save();renderTop();showTrash()}}},'휴지통 비우기'):null));
}
