/* ============ 폰 화면 (웹 버전 · 좁은 화면): 쓰기 · 목록 두 화면 ============
   구상 · 타임라인 · 위키 같은 넓은 화면은 없음. 카드를 한 장씩 크게 두고 마구 쓰기 (규칙은 집중 모드와 같음: --- 이어 쓰기 · 빈 카드 정리)
   쓰기: 위에 '작품 › 인물' 한 줄 + 글. 쓰는 줄은 늘 화면 가운데 (타이프라이터)
         카드 배경 없이 테마 그대로 · 위 줄 오른쪽 분류 칩(누르면 분류 고르기)
         기호 줄(키보드 바로 위): ⋯ ― 「」 『』 “ ” ‘ ’ · ※ 구분선 | ＋ 새 카드 · ⌄ 키보드 내리기
         " ' 는 스마트 따옴표로 · 닫는 기호(” ’ 」 』) 바로 앞에서 Enter 를 누르면 그 밖으로 나가며 줄바꿈
         쓰는 칸은 하나를 계속 씀 (카드를 넘기거나 새로 만들 때 내용만 바꿈) → iPhone 이 키보드를 닫지 않음
   목록: 카드를 큼직하게 (2~3줄 미리보기 · 분류 · ★ · 이어진 인물) · 왼쪽으로 밀면 휴지통 · 오른쪽 아래 ＋ · 메뉴(랜덤 카드 · 테마 · 동기화 · PC 화면)
   PC 화면으로 바꿔도 좁은 화면이면 오른쪽 아래에 '폰 화면으로' 버튼 (PC 화면 메뉴는 폰에서 누르기 어려워서)
   카드 다루기는 features/zen.js · divider.js 의 집중 모드 함수를 그대로 씀 (ZEN.phone 이면 zenDraw 가 phoneDraw 로 그림)
   켜기: src/boot.js 가 phoneMaybeStart() — 웹 버전이고 화면이 좁을 때만 (앱(Electron)에서는 안 켜짐) */
let PHONE=null;
const PH_KEY='sl-phone';      // 'off': 이 브라우저에서는 PC 화면으로
const PH_SYMS=[['⋯'],['―'],['「','」'],['『','』'],['“','”','“ ”'],['‘','’','‘ ’'],['·'],['※'],['---','','구분선']];      // [넣을 것, 닫는 것, 버튼 글자]
const PH_CLOSE='”’」』)';      // 이 기호 바로 앞에서 Enter → 기호 밖으로 나가며 줄바꿈
const PH_OPENER=/[\s(\[{「『“‘―·⋯…]/;      // 이 뒤에 오는 " ' 는 여는 따옴표
const phPref={get:()=>{try{return localStorage.getItem(PH_KEY)}catch(e){return null}},set:v=>{try{v==null?localStorage.removeItem(PH_KEY):localStorage.setItem(PH_KEY,v)}catch(e){}}};
/* 이 폰에만 두는 것 (작품마다 · 기기마다 맞추는 보기 파일이 아니라 브라우저에): 글자 · 문단 보기 · 오늘 쓴 글자 수 */
const phLS=k=>({get:()=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set:v=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}}});
const PH_VIEW_LS=phLS('sl-phview'),PH_DAY_LS=phLS('sl-phday');
const isTablet=()=>matchMedia('(pointer: coarse)').matches&&Math.min(screen.width||0,screen.height||0)>=600;      // 아이패드 미니(744px)처럼 짧은 변이 600px 넘는 터치 기기: 폰 화면 대신 전체 화면 (양옆 목록은 서랍)
const phoneFits=()=>!!(window.appShell&&appShell.web)&&!isTablet()&&window.matchMedia('(max-width: 760px), (pointer: coarse) and (max-height: 500px)').matches;      // 폰을 가로로 든 채 열어도 (넓이는 760 을 넘지만 높이가 낮은 터치 화면)
function phoneMaybeStart(){
  if(window.appShell&&appShell.web&&phPref.get()==='on')return phoneStart();      // 태블릿 · PC 에서 직접 폰 화면을 골랐으면 다음에도
  if(!phoneFits())return;if(phPref.get()!=='off')phoneStart();else phBackBtn()}
// PC 화면인데 좁은 화면: 폰 화면으로 돌아가는 큼직한 버튼 (PC 화면은 줄여서 보여서 버튼 크기를 화면 배율만큼 키움)
function phBackBtn(){
  if(PHONE||document.getElementById('tophone'))return;
  const b=h('button',{id:'tophone',onclick:phoneStart},'폰 화면으로');document.body.append(b);
  const fit=()=>{const k=Math.max(1,window.visualViewport?1/visualViewport.scale:1,screen.width?innerWidth/screen.width:1);b.style.transform=`scale(${k})`};      // 줄여 보이는 만큼 키움 (브라우저마다 알려 주는 값이 달라서 둘 중 큰 쪽)
  fit();requestAnimationFrame(fit);setTimeout(fit,400);window.addEventListener('resize',fit);if(window.visualViewport)visualViewport.addEventListener('resize',fit);      // 넓은 화면이 다 그려진 뒤에도 다시
}

/* ---------- 켜고 끄기 ---------- */
function phoneStart(){
  if(PHONE)return;
  if(window.appShell&&appShell.web)phPref.set(phoneFits()?null:'on');      // 좁은 화면은 원래 폰 화면 · 넓은 화면에서 고른 건 기억
  closePop();closeModal();if(ZEN&&!ZEN.phone)zenClose();
  document.getElementById('tophone')?.remove();
  document.documentElement.classList.add('phone');
  const el=h('div',{id:'phone'});document.body.append(el);
  if(UIP.ph){if(!PH_VIEW_LS.get())PH_VIEW_LS.set(UIP.ph);delete UIP.ph;saveUIP()}      // 예전(작품의 보기 파일에 두던 것)에서 옮김
  PHONE={el,view:'write',sheet:null,ta:null,w:null,rid:null};phApplyView();
  phoneFitViewport();phNoFocusZoom(true);
  if(window.visualViewport){visualViewport.addEventListener('resize',phoneFitViewport);visualViewport.addEventListener('scroll',phoneFitViewport)}
  phoneZen(phoneDefaultKey(),{at:UIP.phoneAt});      // 다시 열면 마지막으로 쓰던 카드 (없어졌으면 맨 끝 카드)
}
/* iPhone 은 16px 보다 작은 글자의 쓰는 칸을 누르면 화면을 저절로 확대함 (글자 크기를 14 · 15로 고른 사람) — 폰 화면에서는 막음
   (iPhone 은 이래도 두 손가락 확대는 됨 · 글자 크기는 Aa 와 쓰는 칸에서 두 손가락으로) */
function phNoFocusZoom(on){
  const m=document.querySelector('meta[name=viewport]');if(!m)return;
  const base=m.content.replace(/,\s*maximum-scale=[\d.]+/,'');m.content=on?base+',maximum-scale=1':base;
}
function phoneStop(){      // PC 화면으로
  if(!PHONE)return;
  phCommit();if(ZEN)zenTidy(ZEN.ids[ZEN.i]);ZEN=null;
  phSheetClose();clearInterval(PHONE.tmi);clearTimeout(PHONE.hq);if(PHONE.hist)history.back();PHONE.el.remove();PHONE=null;      // 뒤로가기용으로 넣어 둔 기록은 거둠
  if(window.visualViewport){visualViewport.removeEventListener('resize',phoneFitViewport);visualViewport.removeEventListener('scroll',phoneFitViewport)}
  document.documentElement.classList.remove('phone');document.documentElement.style.removeProperty('--vvh');phNoFocusZoom(false);
  if(window.appShell&&appShell.web)phPref.set(phoneFits()?'off':null);
  idxClear();renderAll();
  if(phoneFits())phBackBtn();
}
// 키보드가 올라오면 보이는 영역(visualViewport)에 맞춰 줄임: 기호 줄이 키보드 바로 위에 붙고 쓰는 칸이 가려지지 않게
function phoneFitViewport(){
  if(!PHONE)return;if(PH_HOLD){PH_HOLD.fit=true;return}      // 기호 줄을 누르고 있는 동안은 화면을 움직이지 않음 (손가락 밑에서 단추가 밀리지 않게) → 떼면 한 번에
  const vv=window.visualViewport,r=document.documentElement;
  const hgt=vv?vv.height:window.innerHeight,top=vv?vv.offsetTop:0;
  r.style.setProperty('--vvh',hgt+'px');PHONE.el.style.transform=top?`translateY(${top}px)`:'';
  PHONE.el.classList.toggle('kb',!!vv&&window.innerHeight-hgt>120);      // 키보드가 올라와 있음
  phTypewriter();
}

/* ---------- 지금 쓰는 곳: 인물 · 설정 · 미분류 ---------- */
const phEnts=()=>S.characters.filter(c=>c.kind!=='setting');
const phSets=()=>S.characters.filter(c=>c.kind==='setting');
const phCount=key=>cardsOf(key).filter(c=>!c.discarded&&!c.filed).length;
const phName=key=>{const e=charById(key);return e?e.name:'미분류'};
const phDot=key=>{const e=charById(key);return e?e.color:'var(--sub)'};
function phoneDefaultKey(){
  const k=UIP.phoneKey;
  if(k==='none'||(k&&charById(k)))return k;
  const first=phEnts()[0]||phSets()[0];return first?first.id:'none';
}
function phoneZen(key,{at}={}){      // 이 인물(설정 · 미분류)의 카드로 집중 모드 상태를 새로 만듦
  phCommit();if(ZEN)zenTidy(ZEN.ids[ZEN.i]);
  if(!ZEN||ZEN.key!==key)PHONE.q='';      // 다른 인물로 가면 찾기는 비움
  const list=zenHeads(cardsOf(key).filter(c=>!c.discarded&&!c.filed).sort((a,b)=>(a.created||0)-(b.created||0)));      // 이어 쓴 카드들은 한 덩어리로
  ZEN={key,ids:list.map(c=>c.id),i:Math.max(0,list.length-1),seen:[],made:new Set(),timer:null,el:PHONE.el,phone:true,dir:0};
  if(at&&ZEN.ids.includes(at))ZEN.i=ZEN.ids.indexOf(at);
  UI.sel=key;if(UIP.phoneKey!==key){UIP.phoneKey=key;saveUIP()}
  PHONE.w=null;PHONE.rid=null;      // 위 줄(작품 · 인물)이 바뀜 → 다시 그림
  if(!ZEN.ids.length&&PHONE.view==='write')zenNew();      // 카드가 없으면 바로 빈 카드 (집중 모드와 같음 · 안 쓰고 떠나면 저절로 지워짐)
  else phoneDraw();
}
// 다른 기기에서 받아서 작품을 다시 읽었을 때 (features/syncUI.js) · 작품을 바꿨을 때
function phoneReload(){
  if(!PHONE)return;const cur=ZEN&&ZEN.ids[ZEN.i],key=ZEN&&(ZEN.key==='none'||charById(ZEN.key))?ZEN.key:phoneDefaultKey();
  const keep=PHONE.ta&&document.activeElement===PHONE.ta?[PHONE.ta.selectionStart,PHONE.ta.selectionEnd]:null;
  ZEN=null;PHONE.rid=null;phoneZen(key,{at:cur});
  if(keep&&PHONE.ta){PHONE.ta.focus();PHONE.ta.setSelectionRange(...keep)}
}
// 지금 카드를 떠나기 전: 인물 이름 자동 연결 · 저장 (쓰는 칸을 계속 쓰니 change 가 안 올 수 있어서)
function phCommit(){
  const rid=PHONE&&PHONE.rid;if(!rid||!cardById(rid))return;
  zUnit(rid).forEach(x=>autoLinkCard(x));save();
}

/* ---------- 그리기 ---------- */
// 위 줄: 작품 › 인물 — 작품을 누르면 작품만, 인물을 누르면 인물 · 설정만 고름 (쓰기 · 목록 공통)
function phWhere(){
  const work=(Repo.novels&&LIB&&curNovel())?curNovel().name:'',ent=charById(ZEN.key);
  return h('div',{class:'phwhere'},
    work?h('button',{class:'phwork','aria-label':'작품 바꾸기',onclick:phWorkSheet},h('span',{},work)):null,
    work?h('span',{class:'phsep'},'›'):null,
    h('button',{class:'phent','aria-label':'인물 · 설정 바꾸기',onclick:phEntSheet},h('i',{style:`background:${phDot(ZEN.key)}`}),h('b',{},phName(ZEN.key)),ent&&ent.kind==='setting'?h('small',{},'설정'):null,icon('chevD')));
}
/* 동기화 표시: 서버에 못 올리고 있을 때만 위 줄에 작은 표시 (글은 이 폰에 저장돼 있음). 누르면 이유 · 지금 맞추기 */
function phSyncState(){
  if(navigator.onLine===false)return {short:'오프라인',long:'인터넷이 끊겨 있어요. 쓴 글은 이 폰에 저장되고, 다시 연결되면 저절로 올라가요.'};
  const r=UI.syncLast;
  if(r&&!r.ok&&!r.skipped)return {short:'안 올라감',long:`아직 서버에 못 올렸어요 (${r.error||'알 수 없는 오류'}). 쓴 글은 이 폰에 저장돼 있고, 조금 뒤 다시 올려 봐요.`};
  return null;
}
function phSyncBadge(){return h('button',{class:'phsync',hidden:'',onclick:()=>{const st=phSyncState();if(!st)return;
  phSheet('동기화',[h('p',{class:'phsnote'},st.long),phRow({label:'지금 맞추기',fn:async()=>{phCommit();flushWork();const r=await appShell.sync.now();onSyncResult({...r,manual:true})}})])}})}
function phSyncMark(){
  const st=PHONE?phSyncState():null;
  document.querySelectorAll('#phone .phsync').forEach(b=>{b.hidden=!st;b.textContent=st?st.short:'';b.setAttribute('aria-label',st?st.long:'')});
}
window.addEventListener('online',()=>phSyncMark());window.addEventListener('offline',()=>phSyncMark());
function phoneDraw(){
  if(!PHONE||!ZEN)return;
  if(PHONE.view==='list')phDrawList();
  else{if(!PHONE.w)phBuildWrite();phLoadCard()}
  phSyncMark();phHistSoon();
}
/* 쓰기 화면: 한 번만 만들고, 카드를 바꿀 때는 내용만 바꿈 */
function phBuildWrite(){
  const el=PHONE.el;phSheetClose();
  const ta=h('textarea',{class:'phta',placeholder:'생각나는 대로 적어요…',spellcheck:false,autocapitalize:'off','aria-label':'카드 글'});
  ta.addEventListener('input',e=>{
    const rid=PHONE.rid;if(!rid||!cardById(rid))return;
    if(e.inputType==='insertText'&&e.data==='-'){const v=ta.value,p=ta.selectionStart,ls=v.lastIndexOf('\n',p-1)+1;      // 줄에 --- 를 치면 구분선으로 (집중 모드와 같음)
      if(/^\u3000?---$/.test(v.slice(ls,p))&&ta.selectionEnd===p&&(p===v.length||v[p]==='\n'))ta.setRangeText(ZDIV+(phView().para==='indent'&&p===v.length?'\n'+PH_IND:''),ls,p,'end')}      // 들여쓰기 줄에서 쳐도 · 들여쓰기면 구분선 다음 줄도 한 칸
    if(e.inputType==='insertText'&&(e.data==='"'||e.data==="'")&&ta.selectionStart===ta.selectionEnd){      // 곧은 따옴표 → 스마트 따옴표 (앞이 비었거나 띄어쓰기 · 여는 괄호면 여는 것)
      const p=ta.selectionStart,prev=ta.value[p-2],open=p<2||PH_OPENER.test(prev);
      ta.setRangeText(e.data==='"'?(open?'“':'”'):(open?'‘':'’'),p-1,p,'end')}
    if(!e.isComposing)phIndNorm(ta);phTally();edit(()=>zenSync(rid,phStore(ta.value)));phMeta();phTypewriter();      // 들여쓰기 칸은 화면에만 (저장되는 글에는 빈칸 없음)
  });
  ta.addEventListener('beforeinput',e=>{if(e.inputType==='insertLineBreak'||e.inputType==='insertParagraph')phEnter(e,ta);else if(e.inputType==='deleteContentBackward'||e.inputType==='deleteContentForward')phIndDel(e,ta)});
  ta.addEventListener('change',phCommit);
  ta.addEventListener('compositionend',()=>{const v=ta.value;phIndNorm(ta);if(ta.value!==v)ta.dispatchEvent(new Event('input'))});      // 한글을 조합하는 동안엔 칸을 건드리지 않고 (입력기가 꼬임) 다 친 뒤에
  ta.addEventListener('focus',()=>{phIndentEmpty();phTwOn(true);phTypewriter()});
  ta.addEventListener('blur',()=>phTwOn(false));
  ['click','keyup'].forEach(t=>ta.addEventListener(t,()=>{phIndCaret(ta);phTypewriter()}));
  PHONE.ta=ta;
  const card=h('div',{class:'phcard'},ta);phSwipe(card);
  const kind=h('button',{class:'phkind','aria-label':'분류',onclick:()=>{const c=cardById(PHONE.rid);if(c)phKindSheet(c)}},h('i'));      // 분류는 색 점 하나 (이름은 누르면) — 위 줄은 인물 이름에 자리를 · 카드 배경이 없으니 분류는 여기서
  const top=h('header',{class:'phtop'},phWhere(),phSyncBadge(),phTimerBtn(),kind,h('button',{class:'phicon phaa','aria-label':'글자 · 문단 보기',onclick:phViewSheet},'Aa'),h('button',{class:'phicon','aria-label':'카드 목록',onclick:()=>phShowList()},'☰'));
  const foot=h('div',{class:'phfoot'},
    h('button',{class:'phicon phprev','aria-label':'이전 카드',onclick:()=>{phCommit();zenGo(ZEN.i-1)}},'‹'),
    h('button',{class:'phpos',onclick:()=>phShowList()}),
    h('button',{class:'phicon phnext','aria-label':'다음 카드',onclick:()=>{phCommit();zenGo(ZEN.i+1)}},'›'),
    h('span',{class:'sp'}),
    h('button',{class:'phfab','aria-label':'새 카드',onclick:()=>phNewCard()},'＋'));
  el.textContent='';el.append(top,card,foot,phSymBar());
  PHONE.w={top,card,foot,kind};
}
function phLoadCard(){      // 지금 카드를 쓰는 칸에 (쓰는 칸 · 키보드는 그대로)
  const ta=PHONE.ta,c=zenCards()[ZEN.i];
  if(!c){PHONE.rid=null;ta.value='';PHONE.w.kind.hidden=true;phMeta();return}
  const text=phShow(zUnit(c.id).map(x=>x.text||'').join('\n'+ZDIV+'\n'));
  if(PHONE.rid!==c.id){phTwStop();ta.value=text;ta.scrollTop=0;if(document.activeElement===ta)ta.setSelectionRange(text.length,text.length)}
  else if(ta.value!==text&&document.activeElement!==ta)ta.value=text;
  PHONE.rid=c.id;if(UIP.phoneAt!==c.id){UIP.phoneAt=c.id;saveUIP()}phIndentEmpty();PHONE.plen=phNs(ta.value);      // 오늘 쓴 글자 수의 기준 (불러온 글은 셈하지 않음)
  const card=PHONE.w.card,k=kindOf(c.kind),kb=PHONE.w.kind;
  kb.hidden=false;kb.querySelector('i').style.background=k.colorMode==='random'?cardColor(c):k.color;kb.setAttribute('aria-label','분류: '+k.name+' (바꾸기)');kb.title=k.name;
  card.classList.remove('fromr','froml');if(ZEN.dir){void card.offsetWidth;card.classList.add(ZEN.dir>0?'fromr':'froml')}
  ZEN.dir=0;phMeta();phTypewriter();
}
/* 타이머 (PC 집중 모드의 ⏱ 과 같음): 정해 둔 시간 동안 쓰기. 도는 동안 위 줄에 남은 시간 · 끝나면 소리와 알림 (인물을 바꿔도 이어 감) */
const phTimerLabel=()=>{const t=PHONE&&PHONE.timer;if(!t)return '';const r=Math.max(0,Math.ceil((t.end-Date.now())/1000));return `${String(Math.floor(r/60)).padStart(2,'0')}:${String(r%60).padStart(2,'0')}`};
function phTimerBtn(){const b=h('button',{class:'phtm','aria-label':'타이머',onclick:phTimerSheet},'⏱ ',h('span',{class:'tv'},phTimerLabel()));b.hidden=!(PHONE&&PHONE.timer);return b}
function phTimerTick(){
  if(!PHONE)return;const t=PHONE.timer,b=PHONE.el&&PHONE.el.querySelector('.phtm');
  if(b){b.hidden=!t;b.querySelector('.tv').textContent=phTimerLabel()}
  if(!t)return;if(Date.now()<t.end)return;
  PHONE.timer=null;clearInterval(PHONE.tmi);if(b)b.hidden=true;zenBeep();try{navigator.vibrate&&navigator.vibrate(200)}catch(e){}
  const td=phToday();toast(td>0?`⏱ 시간이 끝났어요 · 오늘 +${td.toLocaleString()}자`:'⏱ 시간이 끝났어요');
}
function phTimerStart(m){PHONE.timer={end:Date.now()+m*60000};UIP.zenMin=m;saveUIP();clearInterval(PHONE.tmi);PHONE.tmi=setInterval(phTimerTick,1000);phTimerTick();phSheetClose();toast(`${m}분 타이머를 시작했어요`)}
function phTimerSheet(){
  if(PHONE.timer)return phSheet(`타이머 · 남은 시간 ${phTimerLabel()}`,[
    phRow({label:'5분 더',fn:()=>{PHONE.timer.end+=300000;phTimerTick();phSheetClose()}}),
    phRow({label:'타이머 끄기',cls:'warn',fn:()=>{PHONE.timer=null;clearInterval(PHONE.tmi);phTimerTick();phSheetClose()}})]);
  phSheet('타이머',[5,10,15,25].map(m=>phRow({label:`${m}분`,on:UIP.zenMin===m,fn:()=>phTimerStart(m)})));
}
/* 오늘 쓴 글자 수 (이 폰에서 · 공백 빼고 · 지우면 줄어듦 · 날이 바뀌면 0부터) — 원고 앱의 '오늘 쓴 양'처럼 */
const phNs=t=>String(t||'').replace(/\s/g,'').length;
const phDayKey=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
const phToday=()=>{const t=PH_DAY_LS.get();return t&&t.d===phDayKey()?t.n:0};
function phTally(){
  const cur=phNs(PHONE.ta.value),prev=PHONE.plen??cur;PHONE.plen=cur;if(cur===prev)return;
  const was=phToday(),g=phView().goal;
  const n=Math.max(0,was+cur-prev);PH_DAY_LS.set({d:phDayKey(),n});
  if(g&&was<g&&n>=g)toast(`오늘 목표 ${g.toLocaleString()}자를 채웠어요`);
}
function phTodayEl(td){      // 오늘 쓴 양 (목표가 있으면 '+1,234 / 5,000' · 채우면 ✓)
  const g=phView().goal;if(!(td>0)&&!g)return '';
  return h('small',{class:g&&td>=g?'done':''},`오늘 +${Math.max(0,td).toLocaleString()}`+(g?` / ${g.toLocaleString()}${td>=g?' ✓':''}`:''));
}
function phMeta(){      // 아래 줄: 몇 번째 카드인지 · 넘기기
  if(!PHONE||!PHONE.w)return;const n=ZEN.ids.length,i=ZEN.i,f=PHONE.w.foot;
  const lines=PHONE.ta?PHONE.ta.value.split('\n').filter(l=>!DIVRE.test(l)):[];
  const len=phView().cnt==='all'?lines.map(l=>l.trim()).join('').length:lines.join('').replace(/\s/g,'').length;      // 글자 수 (구분선 빼고): 기본은 공백 빼고(원고 내보내기와 같은 셈) · 공백 포함은 줄 앞뒤(들여쓰기)만 빼고
  const td=phToday();
  f.querySelector('.phpos').replaceChildren((n?`${i+1} / ${n}`:'0')+(len?` · ${len.toLocaleString()}자`:''),phTodayEl(td));      // 오늘 쓴 양은 아랫줄에 작게 (좁은 폰에서 줄이 엉뚱하게 꺾이지 않게)
  f.querySelector('.phprev').disabled=i<=0;f.querySelector('.phnext').disabled=i>=n-1;
}
function phNewCard(){      // 누른 순간 쓰는 칸에 커서 → 키보드가 바로 올라옴 (사용자가 누른 그 안에서 focus 해야 iPhone 이 키보드를 띄움)
  phCommit();
  if(PHONE.view!=='write'){PHONE.view='write';PHONE.w=null}
  const cur=zUnit(ZEN.ids[ZEN.i]);
  if(PHONE.w&&cur.length&&cur.every(c=>!(c.text||'').trim())){PHONE.ta.focus();return}      // 지금 카드가 비어 있으면 그대로 거기에
  if(cur.length&&cur.every(c=>!(c.text||'').trim()))phoneDraw();      // 목록에서 왔는데 빈 카드가 있으면 그 카드로
  else{zenNew();if(!PHONE.w)phoneDraw()}
  const ta=PHONE.ta;ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length);
}
function phSwipe(card){      // 좌우로 밀면 이전 · 다음 카드 · 두 손가락으로 벌리면 글자 크게 / 오므리면 작게 (화면 전체가 확대되지 않게)
  let x0=0,y0=0,t0=0,multi=false,pz=null;
  const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
  card.addEventListener('touchstart',e=>{
    if(e.touches.length===1){const t=e.touches[0];x0=t.clientX;y0=t.clientY;t0=Date.now();multi=false}
    else{multi=true;if(e.touches.length===2)pz={d:dist(e.touches),fs:phView().fs,cur:phView().fs}}},{passive:true});
  card.addEventListener('touchmove',e=>{
    if(!pz||e.touches.length!==2)return;e.preventDefault();
    const fs=Math.max(14,Math.min(28,Math.round(pz.fs*Math.pow(dist(e.touches)/pz.d,.6))));if(fs===pz.cur)return;
    pz.cur=fs;PHONE.el.style.setProperty('--phfs',fs+'px');phZoomTip(fs)},{passive:false});
  card.addEventListener('touchend',e=>{
    if(pz&&e.touches.length<2){if(pz.cur!==pz.fs)phSetView('fs',pz.cur);pz=null;phTypewriter();return}
    if(multi||e.touches.length)return;      // 두 손가락이 닿았던 손짓은 넘기기가 아님
    const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;
    if(Date.now()-t0<600&&Math.abs(dx)>70&&Math.abs(dy)<50){phCommit();zenGo(ZEN.i+(dx<0?1:-1))}},{passive:true});
  card.addEventListener('touchcancel',()=>{if(pz){PHONE.el.style.setProperty('--phfs',pz.fs+'px');pz=null}multi=false});
}
function phZoomTip(fs){      // 벌리는 동안 가운데에 지금 글자 크기
  let t=document.getElementById('phzoom');
  if(!t){t=h('div',{id:'phzoom','aria-live':'polite'});document.body.append(t)}
  t.textContent=`글자 ${fs}`;t.classList.add('on');clearTimeout(phZoomTip.t);phZoomTip.t=setTimeout(()=>t.classList.remove('on'),700);
}
/* 타이프라이터: 쓰는 줄이 늘 쓰는 칸의 가운데 (iA Writer 처럼)
   쓰는 동안에는 위 · 아래에 칸 높이 절반만큼 여백을 둬서 첫 줄 · 마지막 줄도 가운데로 올 수 있게 */
let PH_MIR=null;
function phTwOn(on){      // on: 여백을 지금 칸 높이에 맞춤 · off: 거둠
  const ta=PHONE&&PHONE.ta;if(!ta)return;
  if(on&&!phView().tw)on=false;      // '쓰는 줄 가운데'를 끈 사람: 여백 없이 보통 글처럼
  if(on){const pad=Math.max(8,Math.round(ta.clientHeight/2-phLineH(ta)/2))+'px';if(ta.style.paddingTop!==pad)ta.style.paddingTop=ta.style.paddingBottom=pad;return}
  phTwStop();const before=ta.scrollTop,old=parseFloat(ta.style.paddingTop)||8;
  ta.style.paddingTop=ta.style.paddingBottom='';
  ta.scrollTop=Math.max(0,before-(old-8));      // 여백을 거둘 때 글이 튀지 않게
}
const phLineH=ta=>parseFloat(getComputedStyle(ta).lineHeight)||28;
function phCaretTop(ta){      // 커서가 있는 줄의 위쪽 (쓰는 칸 안 · 여백 포함 · 스크롤 전)
  // 숨은 쓰는 칸(같은 모양)에 커서 앞까지의 글을 넣고 높이를 잼 — 글자 · 자간 · 줄 끝 · 정렬이 어떻든 진짜 칸과 같은 자리에서 줄이 갈림
  const cs=getComputedStyle(ta);
  if(!PH_MIR){PH_MIR=document.createElement('textarea');PH_MIR.setAttribute('aria-hidden','true');PH_MIR.tabIndex=-1;
    PH_MIR.style.cssText='position:absolute;left:-9999px;top:0;visibility:hidden;height:0;min-height:0;overflow:hidden;border:0;resize:none;box-sizing:border-box;padding-bottom:0';document.body.append(PH_MIR)}
  for(const k of ['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing','paddingTop','paddingLeft','paddingRight','tabSize','wordBreak','overflowWrap','textAlign','whiteSpace'])PH_MIR.style[k]=cs[k];
  PH_MIR.style.width=ta.clientWidth+'px';
  const v=ta.value,p=ta.selectionStart,m=/^\S*/.exec(v.slice(p));      // 커서 뒤의 낱말 끝까지 (낱말째 다음 줄로 넘어가는 경우까지 같게)
  PH_MIR.value=v.slice(0,p+m[0].length);
  return PH_MIR.scrollHeight-phLineH(ta);
}
let PH_TWQ=0;
/* 기호 줄을 누르는 동안: 타이프라이터 스크롤 · 키보드 영역 맞추기를 멈춰 둠 (아이폰은 누르는 사이 화면이 움직이면 누름을 스크롤로 보고 버림) */
let PH_HOLD=null;
function phHold(on){
  if(on){clearTimeout(PH_HOLD&&PH_HOLD.t);const q=!!PH_TWQ;if(PH_TWQ){cancelAnimationFrame(PH_TWQ);PH_TWQ=0}      // 이미 걸어 둔 타이프라이터 맞추기도 뗀 뒤로
    PH_HOLD={fit:PH_HOLD?PH_HOLD.fit:false,tw:q||(PH_HOLD?PH_HOLD.tw:false)};phTwStop();return}
  if(!PH_HOLD)return;clearTimeout(PH_HOLD.t);
  PH_HOLD.t=setTimeout(()=>{const H=PH_HOLD;PH_HOLD=null;if(!H)return;if(H.fit)phoneFitViewport();else if(H.tw)phTypewriter()},120);      // 뗀 뒤 잠깐(두 번 연달아 누를 때도 그대로) 있다가 한 번에 맞춤
}
function phTypewriter(){      // 다음 그림 때 한 번만
  if(PH_HOLD){PH_HOLD.tw=true;return}
  if(PH_TWQ)return;
  PH_TWQ=requestAnimationFrame(()=>{PH_TWQ=0;
    const ta=PHONE&&PHONE.ta;if(!ta||document.activeElement!==ta||!phView().tw)return;
    phTwOn(true);      // 키보드가 올라오면 칸이 줄어서 여백도 다시
    phScrollTo(ta,phCaretTop(ta)-ta.clientHeight/2+phLineH(ta)/2);
  });
}
/* 줄이 바뀌어 한두 줄 올라갈 때는 0.18초 동안 부드럽게 (한 번에 툭 올라가지 않게) · 멀리 가면(다른 데를 누름 · 카드를 바꿈) 바로
   올라가는 중에 또 줄이 바뀌면 지금 자리에서 새 목표로 이어서 */
let PH_TWA=null;
const phTwStop=()=>{if(PH_TWA){cancelAnimationFrame(PH_TWA.raf);PH_TWA=null}};
function phScrollTo(ta,y){
  y=Math.max(0,Math.min(Math.round(y),ta.scrollHeight-ta.clientHeight));
  const from=ta.scrollTop,d=y-from;
  if(PH_TWA&&PH_TWA.y===y)return;
  phTwStop();
  if(Math.abs(d)<1)return;
  if(Math.abs(d)>phLineH(ta)*2.5||matchMedia('(prefers-reduced-motion: reduce)').matches){ta.scrollTop=y;return}
  const t0=performance.now(),dur=180,a={ta,y,raf:0};PH_TWA=a;
  const step=t=>{const k=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-k,3);ta.scrollTop=from+d*e;
    if(k<1&&PH_TWA===a)a.raf=requestAnimationFrame(step);else if(PH_TWA===a)PH_TWA=null};
  a.raf=requestAnimationFrame(step);
}
document.addEventListener('selectionchange',()=>{if(PHONE&&PHONE.ta&&document.activeElement===PHONE.ta)phTypewriter()});
/* 목록에서 왼쪽으로 밀면 휴지통으로 (되돌리기 · 휴지통에서 되살리기) */
function phSwipeDel(wrap,row,c){
  let x0=0,y0=0,dx=0,on=null;
  row.addEventListener('touchstart',e=>{const t=e.touches[0];x0=t.clientX;y0=t.clientY;dx=0;on=null;row.style.transition='none'},{passive:true});
  row.addEventListener('touchmove',e=>{const t=e.touches[0],mx=t.clientX-x0,my=t.clientY-y0;
    if(on===null&&(Math.abs(mx)>8||Math.abs(my)>8))on=Math.abs(mx)>Math.abs(my)*1.4&&mx<0;      // 옆으로 미는 것만 (위아래 스크롤은 그대로)
    if(!on)return;e.preventDefault();wrap.classList.add('phswipe');dx=Math.min(0,mx);row.style.transform=`translateX(${dx}px)`;wrap.classList.toggle('arm',dx<-wrap.clientWidth*.35)},{passive:false});
  row.addEventListener('touchend',()=>{
    row.style.transition='';
    if(on&&dx<-wrap.clientWidth*.35){row.style.transform='translateX(-110%)';row._swiped=true;setTimeout(()=>phDeleteCard(c),180)}
    else{row.style.transform='';wrap.classList.remove('arm');if(on)row._swiped=true;setTimeout(()=>wrap.classList.remove('phswipe'),200)}      // 제자리로 돌아온 뒤 빨간 바탕을 숨김
    setTimeout(()=>{row._swiped=false},50);
  });
  row.addEventListener('touchcancel',()=>{row.style.transition='';row.style.transform='';wrap.classList.remove('arm','phswipe');on=null;dx=0});      // 전화 · 알림 등으로 터치가 끊기면 제자리로 (반쯤 밀린 채 멈추지 않게)
}
function phDeleteCard(c){
  const U=zUnit(c.id);if(!U.length)return;
  const any=U.some(x=>(x.text||'').trim());
  snap();U.forEach(x=>{if((x.text||'').trim())S.trash.push({id:uid(),type:'card',data:x,at:Date.now()});zRemove(x)});idxClear();save();
  const at=ZEN.ids.indexOf(c.id);if(at>=0){ZEN.ids.splice(at,1);if(ZEN.i>at||ZEN.i>=ZEN.ids.length)ZEN.i=Math.max(0,ZEN.i-1)}
  phoneDraw();toast(any?(U.length>1?`이어 쓴 카드 ${U.length}장을 휴지통으로 보냈어요`:'휴지통으로 보냈어요'):'빈 카드를 지웠어요',{undo:true});
}
// 되돌리기(⌘Z · 알림의 되돌리기) 뒤: 목록을 다시 그림 (views/render.js 의 renderAll 이 폰 화면에서는 여기로)
function phoneAfterChange(){
  if(!PHONE)return;
  if(PHONE.view==='list'){if(!PHONE.sheet)phoneReload();return}
  if(PHONE.w&&PHONE.ta&&document.activeElement!==PHONE.ta)phLoadCard();      // 쓰기 화면: 되돌린 글을 쓰는 칸에도 (쓰는 중이면 건드리지 않음)
}
/* 기호 줄: 누르면 커서 자리에 (괄호는 한 쌍을 넣고 가운데로) · 쓰는 칸에서 손을 떼지 않게 누르는 순간 넣음
   오른쪽 끝(밀리지 않음): ＋ 새 카드 · ⌄ 키보드 내리기 */
function phSymBar(){
  // 손가락: 뗄 때 넣음 (옆으로 밀면 줄만 넘어가고 안 넣음) · touchend 를 막아 쓰는 칸에서 포커스가 빠지지 않게(키보드가 안 내려감) · 마우스 · 펜은 클릭으로
  const tap=fn=>{let x0=0,y0=0,moved=false,byTouch=false;return {
    ontouchstart:e=>{byTouch=true;moved=false;const t=e.touches[0];x0=t.clientX;y0=t.clientY;phHold(true)},
    ontouchmove:e=>{const t=e.touches[0];if(Math.abs(t.clientX-x0)>10||Math.abs(t.clientY-y0)>10)moved=true},
    ontouchend:e=>{if(e.cancelable)e.preventDefault();if(!moved)fn();phHold(false)},
    ontouchcancel:()=>phHold(false),
    onpointerdown:e=>{if(e.pointerType!=='touch')e.preventDefault()},onmousedown:e=>e.preventDefault(),
    onclick:e=>{e.preventDefault();if(!byTouch)fn();byTouch=false}}};
  return h('div',{class:'phsym',role:'toolbar','aria-label':'자주 쓰는 기호'},
    h('div',{class:'phsyms'},...PH_SYMS.map(([a,b,label])=>h('button',{'aria-label':label||a+(b||''),...tap(()=>phInsert(a,b||''))},label||a+(b||'')))),
    h('button',{class:'phsnew','aria-label':'새 카드',...tap(()=>phNewCard())},'＋'),
    h('button',{class:'phsdone','aria-label':'키보드 내리기',...tap(()=>PHONE.ta&&PHONE.ta.blur())},'⌄'));
}
function phInsert(a,b){
  const ta=PHONE&&PHONE.ta;if(!ta)return;
  let s=ta.selectionStart;const e=ta.selectionEnd,v=ta.value;
  if(a==='---'){
    const ls=v.lastIndexOf('\n',s-1)+1;if(s===e&&v.slice(ls,s)===PH_IND)s=ls;      // 구분선은 줄 하나를 차지 (앞뒤로 줄을 바꿔 넣고 그 아래에서 계속) · 들여쓰기 한 칸만 있는 줄이면 그 자리에
    const pre=s>0&&v[s-1]!=='\n'?'\n':'',post=v[e]==='\n'?'':'\n'+(phView().para==='indent'?PH_IND:'');
    ta.setRangeText(pre+ZDIV+post,s,e,'end');
  }else{
    const mid=v.slice(s,e);ta.setRangeText(a+mid+b,s,e,'end');
    if(b&&!mid)ta.setSelectionRange(s+a.length,s+a.length);
  }
  ta.dispatchEvent(new Event('input'));ta.focus();
}
/* 목록 화면: 카드를 큼직하게 · 누르면 그 카드로 · ⋯ 로 분류 · ★ */
function phShowList(){phCommit();if(PHONE.ta)PHONE.ta.blur();PHONE.view='list';PHONE.w=null;phoneDraw()}
function phDrawList(){
  const el=PHONE.el,list=zenCards();phSheetClose();PHONE.ta=null;PHONE.rid=null;
  const rows=list.map((c,i)=>{
    const U=zUnit(c.id),k=kindOf(c.kind),text=U.map(x=>(x.text||'').trim()).filter(Boolean).join('\n')||'(빈 카드)';
    const chars=eff(c).map(id=>charById(id)).filter(Boolean);
    const row=h('div',{class:'phli'+(i===ZEN.i?' sel':''),style:`--kc0:${cardColor(c)}`},
      h('button',{class:'phlb',onclick:()=>{if(!row._swiped)phOpen(i)}},
        h('span',{class:'phlt'},text),
        h('span',{class:'phlm'},h('i',{style:`background:${k.colorMode==='random'?cardColor(c):k.color}`}),k.name,
          U.length>1?h('span',{},` · ${U.length}장 이어짐`):null,
          chars.length?h('span',{class:'phlc'},' · '+chars.map(x=>x.name).join(', ')):null,
          c.star?h('b',{},' ★'):null)),
      h('button',{class:'phicon phlmore','aria-label':'분류 · 꼭 쓸 것 · 지우기',onclick:()=>phCardSheet(c)},'⋯'));
    const wrap=h('div',{class:'phlw'},h('span',{class:'phldel','aria-hidden':'true'},'휴지통'),row);
    wrap.dataset.t=(text+' '+chars.map(x=>x.name).join(' ')+' '+k.name).toLowerCase();      // 찾기용
    phSwipeDel(wrap,row,c);return wrap;
  });
  // 찾기: 카드가 많을 때만 (글 · 이어진 인물 · 분류 이름으로 거름)
  const head=h('div',{class:'phlh'},`카드 ${list.length}장`),none=h('p',{class:'phnone',hidden:''},'찾는 글이 있는 카드가 없어요');
  const applyQ=()=>{
    const k=(PHONE.q||'').trim().toLowerCase();let n=0;
    rows.forEach(w=>{const on=!k||w.dataset.t.includes(k);w.hidden=!on;if(on)n++});
    head.textContent=k?`카드 ${n}장 찾음 · 모두 ${list.length}장`:`카드 ${list.length}장`;none.hidden=!(k&&!n);
  };
  const find=list.length>=6||PHONE.q?h('div',{class:'phqw'},
    h('input',{type:'search',class:'phq',placeholder:'카드 찾기',value:PHONE.q||'','aria-label':'카드 찾기',enterkeyhint:'search',autocapitalize:'off',spellcheck:'false',
      oninput:e=>{PHONE.q=e.target.value;applyQ()},onkeydown:e=>{if(e.key==='Enter')e.target.blur()}})):null;
  el.textContent='';
  el.append(h('header',{class:'phtop'},phWhere(),phSyncBadge(),h('button',{class:'phicon','aria-label':'메뉴',onclick:phMenu},'⋯')),
    h('div',{class:'phls'},
      find,head,
      ...(rows.length?rows:[h('p',{class:'phnone'},`‘${phName(ZEN.key)}’에 아직 카드가 없어요`)]),none),
    h('button',{class:'phfab phfabl','aria-label':'새 카드',onclick:()=>phNewCard()},'＋'));
  applyQ();
  const s=el.querySelector('.phlw:not([hidden]) .phli.sel');if(s&&s.scrollIntoView)s.scrollIntoView({block:'center'});
}
function phOpen(i){      // 목록에서 카드를 누르면: 쓰기 화면 (읽을 수도 있으니 키보드는 쓰는 칸을 누를 때)
  PHONE.view='write';PHONE.w=null;ZEN.i=i;ZEN.dir=0;phoneDraw();
}

/* ---------- 뒤로가기 · Esc: 한 단계씩 (시트 닫기 → 목록에서 쓰기 화면으로) ----------
   시트가 열려 있거나 목록일 때만 브라우저 기록에 한 칸을 넣어 둠 → 뒤로가기는 그 칸을 지우며 한 단계 닫음 (앱 밖으로 나가지 않음).
   쓰기 화면이 맨 바닥: 여기서 뒤로가기는 브라우저 그대로. 화면 단추로 닫으면 넣어 둔 칸도 거둬서 뒤로가기를 한 번 헛누르지 않게 */
const phLayered=()=>!!(PHONE&&(PHONE.sheet||PHONE.view==='list'));
function phHistSoon(){if(PHONE&&!PHONE.hq)PHONE.hq=setTimeout(phHistSync,0)}      // 시트를 바꿔 열 때처럼 닫았다 바로 여는 건 한 번에
function phHistSync(){
  if(!PHONE)return;PHONE.hq=0;const need=phLayered();
  if(need&&!PHONE.hist){history.pushState({ph:1},'');PHONE.hist=true}
  else if(!need&&PHONE.hist){PHONE.hist=false;PHONE.skip=(PHONE.skip||0)+1;history.back()}
}
function phStepBack(){      // 한 단계 닫기 · 닫을 게 있었으면 true
  if(!PHONE)return false;
  if(PHONE.sheet){phSheetClose();return true}
  if(PHONE.view==='list'){PHONE.view='write';PHONE.w=null;phoneDraw();return true}
  return false;
}
addEventListener('popstate',()=>{
  if(!PHONE)return;
  if(PHONE.skip){PHONE.skip--;return}      // 화면 단추로 닫아서 거둔 칸
  if(!PHONE.hist)return;PHONE.hist=false;
  phStepBack();phHistSync();      // 아직 열린 게 있으면(목록 위의 시트를 닫은 뒤의 목록) 다시 한 칸
});
addEventListener('keydown',e=>{      // 앞에서(capture) 받음: 앱 전체 Esc 처리보다 먼저
  if(!PHONE||e.key!=='Escape'||e.isComposing||document.querySelector('.dlg'))return;      // 앱 대화상자는 그쪽이 닫음
  if(phStepBack()){e.preventDefault();e.stopPropagation()}
},true);

/* ---------- 아래에서 올라오는 목록 ---------- */
function phSheetClose(){if(PHONE&&PHONE.sheet){PHONE.sheet.remove();PHONE.sheet=null;phHistSoon()}}
function phSheet(title,body,cls){
  phSheetClose();if(PHONE.ta)PHONE.ta.blur();
  const wrap=h('div',{class:'phsheetw'+(cls?' '+cls:'')},h('div',{class:'phsbg',onclick:phSheetClose}),h('div',{class:'phsheet',role:'dialog','aria-label':title},h('div',{class:'phgrip'}),h('div',{class:'phst'},title),h('div',{class:'phrows'},...body)));
  PHONE.sheet=wrap;document.body.append(wrap);phHistSoon();
  phSheetDrag(wrap.querySelector('.phsheet'));
}
/* 시트를 아래로 끌어 닫기 (손잡이 · 제목, 또는 목록이 맨 위일 때 어디든) */
function phSheetDrag(sh){
  let y0=0,dy=0,on=null;const rows=sh.querySelector('.phrows');
  sh.addEventListener('touchstart',e=>{const t=e.touches[0];y0=t.clientY;dy=0;on=null;
    const top=!e.target.closest('.phrows')||rows.scrollTop<=0;on=top&&!e.target.closest('input,textarea')?null:false},{passive:true});
  sh.addEventListener('touchmove',e=>{if(on===false)return;const t=e.touches[0];dy=t.clientY-y0;
    if(on===null){if(Math.abs(dy)<6)return;on=dy>0}      // 위로 밀면 목록 스크롤 그대로
    if(!on)return;e.preventDefault();sh.style.transition='none';sh.style.transform=`translateY(${Math.max(0,dy)}px)`},{passive:false});
  const end=()=>{if(!on){on=null;return}sh.style.transition='transform .18s ease-out';
    if(dy>Math.min(120,sh.offsetHeight*.3)){sh.style.transform='translateY(100%)';setTimeout(phSheetClose,170)}else sh.style.transform='';on=null};
  sh.addEventListener('touchend',end);sh.addEventListener('touchcancel',()=>{dy=0;end()});
}
const phRow=({label,sub,dot,on,fn,cls})=>h('button',{class:'phrow'+(on?' sel':'')+(cls?' '+cls:''),onclick:()=>{phSheetClose();fn()}},
  dot?h('i',{style:`background:${dot}`}):null,h('span',{class:'phl'},label),sub!=null?h('small',{},sub):null,on?h('b',{},'✓'):null);
const phSec=t=>h('div',{class:'phsec'},t);
// 작품 (서재): 찾기 · 정렬 칩 · 고정 / 모든 작품 · 줄마다 ⋯ (고정 · 표지 색 · 이름 · 보관)
let PH_SHELF={q:'',sort:'recent'};
function phWorkSheet(keep){
  if(!Repo.novels||!LIB)return;if(keep!==true)PH_SHELF.q='';      // 새로 열면 찾기는 비움 (지난 검색어가 남아 목록이 빈 것처럼 보이지 않게) · 작품 메뉴에서 돌아올 때는 그대로
  const reopen=()=>{ZEN=null;PHONE.rid=null;PHONE.view='write';phoneZen(phoneDefaultKey())};
  const open=n=>{phSheetClose();if(n.id===LIB.current)return;phCommit();switchNovel(n.id);reopen()};
  const rows=h('div',{class:'phshb'});
  const draw=()=>{
    let all=sortWorks(openWorks(),PH_SHELF.sort);const q=PH_SHELF.q.trim(),hits=new Map();
    if(q)all=all.filter(n=>{const m=nameMatch(n.name,q);if(m)hits.set(n.id,m);return !!m});
    const row=n=>h('div',{class:'phwr'+(n.id===LIB.current?' cur':''),style:`--c:${coverOf(n)}`},
      h('button',{class:'phwo',onclick:()=>open(n)},h('span',{class:'phwc'}),
        h('span',{class:'phwt'},h('b',{},markName(n.name,hits.get(n.id))),h('small',{},statLine(n))),h('span',{class:'phwa'},agoStr(n.updated))),
      h('button',{class:'phwm','aria-label':`‘${n.name}’ 더 보기`,onclick:()=>phWorkMenu(n)},'⋯'));
    const pins=q?[]:all.filter(n=>n.pin),rest=q?all:all.filter(n=>!n.pin);
    rows.replaceChildren(...(pins.length?[phSec('고정'),h('div',{class:'phwg'},...pins.map(row))]:[]),
      ...(rest.length?[phSec(q?'찾은 작품':pins.length?'모든 작품':'작품'),h('div',{class:'phwg'},...rest.map(row))]:[h('p',{class:'phwe'},q?`‘${q}’에 맞는 작품이 없어요.`:'작품이 없어요.')]));
  };
  const q=h('input',{class:'phwq',type:'search',placeholder:'찾기 (초성도 돼요)',value:PH_SHELF.q,'aria-label':'작품 찾기',oninput:()=>{PH_SHELF.q=q.value;draw()}});
  const chips=h('div',{class:'phwch'},...SHELF_SORTS.map(([k,l])=>h('button',{class:PH_SHELF.sort===k?'on':'',onclick:e=>{PH_SHELF.sort=k;[...chips.children].forEach(b=>b.classList.toggle('on',b===e.currentTarget));draw()}},l.replace(' 고친 순','').replace('순',' 순'))),
    h('button',{onclick:()=>phArchiveSheet()},'보관함'));
  draw();
  phSheet('작품',[q,chips,rows,
    h('button',{class:'phrow phadd',onclick:async()=>{phSheetClose();phCommit();const before=LIB.current;await newNovel();refreshLib();if(LIB.current!==before)reopen()}},'＋ 새 작품')],'phshelf');
}
function phWorkMenu(n){
  const back=()=>phWorkSheet(true);
  phSheet(n.name,[
    phRow({label:n.pin?'고정 풀기':'고정',fn:()=>{togglePin(n);back()}}),
    phRow({label:'표지 색 바꾸기',fn:()=>phCoverSheet(n)}),
    phRow({label:'이름 바꾸기',fn:async()=>{await renameWork(n);PHONE.w=null;phoneDraw();back()}}),
    phRow({label:'보관함으로',fn:async()=>{const cur=n.id===LIB.current;await archiveWork(n);if(cur){PHONE.w=null;ZEN=null;PHONE.rid=null;phoneZen(phoneDefaultKey())}back()}})]);
}
function phCoverSheet(n){
  const pick=c=>{Repo.novels.meta(n.id,{cover:c});refreshLib();phCoverSheet(LIB.novels.find(x=>x.id===n.id)||n)};
  phSheet('표지 색',[h('div',{class:'cvrow phcv'},h('button',{class:'cvsw'+(n.cover?'':' on'),onclick:()=>pick('')},'자동'),...COVERS.map(c=>h('button',{class:'cvsw'+(n.cover===c?' on':''),style:`--c:${c}`,'aria-label':'표지 색',onclick:()=>pick(c)}))),
    h('button',{class:'phrow phadd',onclick:()=>phWorkSheet()},'다 됐어요')]);
}
function phArchiveSheet(){
  refreshLib();const arch=LIB.novels.filter(n=>n.archived).sort((a,b)=>(b.archivedAt||0)-(a.archivedAt||0));
  phSheet('보관함',[arch.length?null:h('p',{class:'phwe'},'보관한 작품이 없어요.'),
    ...arch.map(n=>phRow({label:n.name,sub:'복구',fn:()=>{restoreWork(n);phArchiveSheet()}})),
    h('button',{class:'phrow phadd',onclick:()=>phWorkSheet()},'← 작품으로')].filter(Boolean));
}
// 인물 · 설정만 (새로 만들기도)
function phEntSheet(){
  const go=key=>()=>phoneZen(key);
  const row=e=>phRow({label:e.name,dot:e.color,sub:phCount(e.id)+'장',on:ZEN.key===e.id,fn:go(e.id)});
  const add=kind=>h('button',{class:'phrow phadd',onclick:async()=>{phSheetClose();await phNewEnt(kind)}},'＋ ',kind==='setting'?'새 설정':'새 인물');
  phSheet('어디에 쓸까요',[
    phSec('인물'),...phEnts().map(row),add('char'),
    phSec('설정'),...phSets().map(row),add('setting'),
    phSec('그 밖에'),phRow({label:'미분류',dot:'var(--sub)',sub:phCount('none')+'장',on:ZEN.key==='none',fn:go('none')}),
    charById(ZEN.key)?h('button',{class:'phrow phadd',onclick:async()=>{phSheetClose();const c=charById(ZEN.key);if(!c)return;phCommit();await renameEntity(c);PHONE.w=null;phoneDraw()}},h('span',{class:'phl'},`‘${phName(ZEN.key)}`),h('span',{class:'phl0'},'’ 이름 바꾸기')):null]);      // 긴 이름은 이름만 줄임표로 줄어들고 '이름 바꾸기'는 늘 보임      // 지금 쓰는 인물 · 설정 (PC 화면과 같음: 이름이 바뀌어도 글의 자동 연결은 다시 맞춤)
}
async function phNewEnt(kind){
  const name=((await askName(kind==='setting'?'새 설정 이름':'새 인물 이름','',dupNameMsg()))||'').trim();if(!name||dupName(name))return;
  let id=null;
  act(()=>{const c=kind==='setting'?newSetting(name):newChar(name,PAL[S.characters.length%PAL.length]);S.characters.push(c);id=c.id;autoLinkAll()});
  PHONE.view='write';phoneZen(id);toast(`‘${name}’${jo(name,'을를')} 만들었어요`);
}
function phCardSheet(c){      // 목록의 ⋯: 분류 · 꼭 쓸 것
  phSheet('카드',[
    phSec('분류'),...S.kinds.map(k=>phRow({label:k.name,dot:k.colorMode==='random'?RANDOM_BG:k.color,on:k.id===c.kind,fn:()=>{edit(()=>{c.kind=k.id});phoneDraw()}})),
    phSec('표시'),phRow({label:c.star?'★ 꼭 쓸 것 해제':'☆ 꼭 쓸 것으로',sub:'붙이면 무덤에 안 가요',fn:()=>{edit(()=>{if(c.star)delete c.star;else c.star=true});phoneDraw()}}),
    phRow({label:'휴지통으로',sub:'목록에서 왼쪽으로 밀어도 돼요',cls:'warn',fn:()=>phDeleteCard(c)})]);
}
function phKindSheet(c){      // 쓰기 화면 위 줄의 분류 칩
  phSheet('분류',S.kinds.map(k=>phRow({label:k.name,dot:k.colorMode==='random'?RANDOM_BG:k.color,on:k.id===c.kind,fn:()=>{edit(()=>{c.kind=k.id});phoneDraw()}})));
}
function phThemeSheet(){
  const cur=S.settings.theme||'auto';
  phSheet('테마',THEMES.map(([k,n,bg])=>phRow({label:n,dot:bg,on:cur===k,fn:()=>{S.settings.theme=k;saveNow();applySettings();savePrefs()}})));
}
/* 모든 카드에서 찾기: 어느 인물 카드였는지 몰라도 (누르면 그 인물의 그 카드로) */
function phFindAll(){
  const q=h('input',{type:'search',class:'phq',placeholder:'찾을 글',enterkeyhint:'search','aria-label':'찾을 글',autocapitalize:'off',spellcheck:'false'});
  const out=h('div',{class:'phfr'});
  const draw=()=>{
    const k=q.value.trim().toLowerCase();out.textContent='';if(!k)return;
    const seen=new Set(),hits=[];
    for(const c of S.cards){
      if(c.discarded||c.filed)continue;
      const head=zUnit(c.id)[0]||c;if(seen.has(head.id))continue;
      const text=zUnit(head.id).map(x=>x.text||'').join('\n');if(!text.toLowerCase().includes(k))continue;
      seen.add(head.id);hits.push({head,text});if(hits.length>=60)break;
    }
    if(!hits.length){out.append(h('p',{class:'phsnote'},'찾는 글이 있는 카드가 없어요'));return}
    for(const {head,text} of hits){
      const key=eff(head)[0]||'none',at=text.toLowerCase().indexOf(k),from=Math.max(0,at-14);
      out.append(h('button',{class:'phrow phfh',onclick:()=>{phSheetClose();PHONE.view='write';ZEN=null;PHONE.rid=null;phoneZen(key,{at:head.id})}},
        h('i',{style:`background:${phDot(key)}`}),
        h('span',{class:'phl'},h('small',{},phName(key)),(from?'… ':'')+text.slice(from,from+60).replace(/\s+/g,' ').replace(from?/^[\s.,·!?~…]+/:/^$/,''))));
    }
  };
  q.addEventListener('input',draw);
  phSheet('모든 카드에서 찾기',[q,out]);
  setTimeout(()=>q.focus(),50);
}
function phMenu(){
  const C=window.appShell&&appShell.sync&&appShell.sync.cloud,info=C?C.info():null;
  phSheet('메뉴',[
    S.demo?phRow({label:'예시 지우고 시작',sub:'지금 보이는 건 예시 작품이에요',cls:'warn',fn:async()=>{      // 폰으로만 쓰는 사람도 예시를 지울 수 있게 (PC 화면은 위 줄의 '예시')
      if(!await askConfirm('예시 데이터를 모두 지우고 빈 작품으로 시작할까요?'))return;
      phCommit();ZEN=null;PHONE.rid=null;clearDemo();PHONE.view='write';phoneZen(phoneDefaultKey());toast('빈 작품으로 시작해요')}}):null,
    phRow({label:'모든 카드에서 찾기',sub:'인물 · 설정 상관없이',fn:phFindAll}),
    phRow({label:'타이머',sub:PHONE.timer?`남은 시간 ${phTimerLabel()}`:'정해 둔 시간 동안 쓰기 (집중 모드와 같음)',fn:phTimerSheet}),
    phRow({label:'랜덤 카드',sub:'아무 카드나 하나 꺼내 보기',fn:()=>{PHONE.view='write';PHONE.w=null;zenRandom();if(!PHONE.w)phoneDraw()}}),
    phRow({label:'테마',sub:(THEMES.find(t=>t[0]===(S.settings.theme||'auto'))||THEMES[0])[1],fn:phThemeSheet}),
    phRow({label:'글자 · 문단',sub:`${phFontName()} · ${phView().fs}`,fn:phViewSheet}),
    info&&info.user?phRow({label:'지금 맞추기',sub:'마지막 동기화 '+agoText(info.last),fn:async()=>{phCommit();flushWork();const r=await appShell.sync.now();onSyncResult({...r,manual:true})}}):null,
    S.trash.length?phRow({label:`휴지통 (${S.trash.length})`,sub:'지운 카드 되살리기',fn:showTrash}):null,      // 되돌리기 알림을 놓쳐도 (PC 화면과 같은 창)
    phRow({label:'PC 화면으로 보기',sub:'구상 · 타임라인 · 위키',fn:phoneStop}),
    info&&info.user?phRow({label:'로그아웃',sub:info.user.email,cls:'warn',fn:cloudSignOut}):null]);
}

/* ---------- 글자 · 문단 보기 (쓰기 화면 위 줄의 Aa): 이 폰에만 저장 (PC 화면의 글자 크기와 따로) ----------
   글꼴은 PC 화면과 같은 설정 (내 글꼴 파일은 기기마다 올림) · 고르는 즉시 뒤의 글에 보임 (Bear · 킨들의 Aa 처럼) */
const PH_VIEW_DEF={fs:19,lh:'m',pad:'m',para:'',tw:true,cnt:'',ls:'m',al:'',wb:'',goal:0,fade:true};
const PH_LH={s:1.55,m:1.75,l:2.05},PH_LS={s:'-0.03em',m:'0',l:'0.04em'},PH_PAD={s:0,m:6,l:22},PH_IND='\u3000';      // 들여쓰기: 전각 한 칸 (원고지 첫 칸 비우기)
const phView=()=>Object.assign({},PH_VIEW_DEF,PH_VIEW_LS.get()||{});
function phApplyView(){
  if(!PHONE)return;const v=phView(),st=PHONE.el.style;
  st.setProperty('--phfs',v.fs+'px');st.setProperty('--phlh',PH_LH[v.lh]||PH_LH.m);st.setProperty('--phpad',(PH_PAD[v.pad]??PH_PAD.m)+'px');st.setProperty('--phls',PH_LS[v.ls]||'0');
  PHONE.el.classList.toggle('phjust',v.al==='just');PHONE.el.classList.toggle('phkeep',v.wb==='keep');PHONE.el.classList.toggle('phfade',!!(v.fade&&v.tw));      // 위 글 흐리게: 쓰는 줄이 가운데일 때만 (아니면 쓰는 줄이 흐린 데 걸릴 수 있어서)
}
function phSetView(k,val){
  const v=Object.assign(phView(),{[k]:val});
  const o=Object.fromEntries(Object.entries(v).filter(([x,y])=>PH_VIEW_DEF[x]!==y));PH_VIEW_LS.set(Object.keys(o).length?o:null);      // 기본값은 저장하지 않음
  phApplyView();phTwOn(false);
  if(k==='para'&&PHONE&&PHONE.ta&&PHONE.rid){const ta=PHONE.ta,c=cardById(PHONE.rid);      // 들여쓰기를 켜고 끄면 쓰는 칸의 글도 바로 (저장된 글은 그대로)
    if(c){ta.value=phShow(zUnit(c.id).map(x=>x.text||'').join('\n'+ZDIV+'\n'));ta.setSelectionRange(ta.value.length,ta.value.length);phIndentEmpty()}}
  phMeta();
}
const phFontName=()=>{const f=S.settings.family||'';return ({'':'기본',sans:'고딕',serif:'명조'})[f]||(f.startsWith('u:')&&fontLabel(f.slice(2)))||'내 글꼴'};
/* 빈 카드에 들여쓰기 한 칸 (들여쓰기를 고른 사람: 첫 문단도 한 칸 비우고 시작) — 아무것도 안 쓰고 떠나면 빈 카드 그대로 */
function phIndentEmpty(){
  const ta=PHONE&&PHONE.ta;if(!ta||ta.value!==''||phView().para!=='indent'||document.activeElement!==ta)return;
  ta.value=PH_IND;ta.setSelectionRange(1,1);
}
/* 들여쓰기는 화면에만: 쓰는 칸에서는 문단 앞에 전각 한 칸을 보여 주고, 카드에 저장할 때는 그 칸을 뺌
   (입력 칸은 브라우저가 문단마다 들여쓰기 서식을 못 줘서 칸으로 보여 줌 — 저장되는 글 · PC 원고 보기 · 내보내기에는 빈칸이 없음) */
const phIndOn=()=>phView().para==='indent';
const phBody=l=>!!l.trim()&&!DIVRE.test(l);      // 들여쓸 줄: 글이 있고 구분선이 아닌 줄 (trim 은 전각 빈칸도 거둠)
function phShow(t){return phIndOn()?String(t||'').split('\n').map(l=>phBody(l)?PH_IND+l.replace(/^\u3000+/,''):l).join('\n'):String(t||'')}      // 예전 글에 들어 있던 칸은 하나로
function phStore(v){return phIndOn()?v.split('\n').map(l=>l.replace(/^\u3000/,'')).join('\n'):v}
function phIndNorm(ta){      // 친 뒤: 글이 있는 줄은 늘 앞에 한 칸 (붙여 넣은 글 · 지운 칸도) · 커서는 같은 글자 뒤에
  if(!phIndOn())return;const v=ta.value,c0=ta.selectionStart,c1=ta.selectionEnd;
  let pos=0,d=0,n0=c0,n1=c1;const out=[];
  for(const l of v.split('\n')){
    let m=/^\u3000*/.exec(l)[0].length,t,p;const on=c0>=pos&&c0<=pos+l.length;
    if(phBody(l)){t=PH_IND+l.slice(m);p=1}
    else if(m===l.length){t=m&&on?PH_IND:'';p=t.length}      // 칸만 있는 줄: 커서가 있으면 한 칸 (Enter 바로 뒤) · 아니면 빈 줄
    else{t=l;m=p=0}      // 구분선 · 띄어쓰기만 있는 줄은 그대로
    const map=x=>{const k=x-pos;return pos+d+(k<=m?p:k-m+p)};
    if(on)n0=map(c0);if(c1>=pos&&c1<=pos+l.length)n1=map(c1);
    out.push(t);d+=t.length-l.length;pos+=l.length+1;
  }
  const nv=out.join('\n');if(nv===v)return;
  ta.value=nv;ta.setSelectionRange(n0,Math.max(n0,n1));
}
function phIndDel(e,ta){      // 문단 맨 앞에서 ← 지우기: 들여쓰기 칸이 아니라 앞 줄과 합침 · 줄 끝에서 → 지우기: 다음 줄의 칸까지
  if(!phIndOn()||e.isComposing||ta.selectionStart!==ta.selectionEnd)return;
  const v=ta.value,p=ta.selectionStart;
  if(e.inputType==='deleteContentBackward'){
    const ls=v.lastIndexOf('\n',p-1)+1;if(ls===0||p===ls||!/^\u3000+$/.test(v.slice(ls,p)))return;
    e.preventDefault();ta.setRangeText('',ls-1,p,'end');
  }else{
    if(v[p]!=='\n')return;const m=/^\u3000*/.exec(v.slice(p+1))[0].length;if(!m)return;
    e.preventDefault();ta.setRangeText('',p,p+1+m,'start');
  }
  ta.dispatchEvent(new Event('input'));
}
function phIndCaret(ta){      // 커서가 들여쓰기 칸 앞에 놓이면 (누른 자리) 칸 뒤로
  if(!phIndOn()||ta.selectionStart!==ta.selectionEnd)return;const v=ta.value,p=ta.selectionStart,ls=v.lastIndexOf('\n',p-1)+1;
  if(p===ls&&v[p]===PH_IND)ta.setSelectionRange(p+1,p+1);
}
/* Enter: 닫는 기호 바로 앞이면 기호 밖으로 나가며 줄바꿈 · 문단 방식에 따라 다음 줄 앞에 한 칸 / 빈 줄 하나 더 */
function phEnter(e,ta){
  if(e.isComposing||ta.selectionStart!==ta.selectionEnd)return;      // 한글 조합 중 · 글을 고른 채면 그대로
  const v=ta.value,para=phView().para;let p=ta.selectionStart;
  const close=PH_CLOSE.includes(v[p]||'\0');if(!close&&!para)return;
  e.preventDefault();if(close)p++;
  const ls=v.lastIndexOf('\n',p-1)+1,line=v.slice(ls,p);let ins='\n';
  if(para==='indent'){
    if(line===PH_IND){ta.setRangeText('',ls,p,'end');p=ls}      // 들여쓰기만 있는 줄에서 Enter: 그 줄은 빈 줄로 · 다음 줄에 들여쓰기
    ins='\n'+PH_IND;
  }else if(para==='gap'&&line.trim()&&!DIVRE.test(line))ins='\n\n';      // 한 줄 띄우기: 이미 빈 줄이거나 구분선 다음이면 한 번만
  ta.setRangeText(ins,p,p,'end');ta.dispatchEvent(new Event('input'));
}
function phViewSheet(){
  phSheet('글자 · 문단',[],'live');const rows=PHONE.sheet.querySelector('.phrows');      // live: 뒤를 어둡게 덮지 않고 낮게 (바꾸는 대로 위의 글에 보이게)
  const seg=(k,opts)=>h('div',{class:'phseg',role:'group'},...opts.map(([val,label,style])=>h('button',{class:phView()[k]===val?'on':'','aria-pressed':String(phView()[k]===val),style:style||'',onclick:()=>{phSetView(k,val);draw()}},label)));
  const line=(label,ctrl,sub)=>{ctrl.setAttribute('aria-label',label);return h('div',{class:'phvrow'},h('div',{class:'phvl'},h('span',{},label),sub?h('small',{},sub):null),ctrl)};      // 읽어 주기(VoiceOver)에서도 무엇을 고르는 줄인지
  const file=h('input',{type:'file',hidden:'',onchange:async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;await addFontFile(f);draw()}});      // 폰에서는 파일 종류를 거르지 않음 (iPhone 이 글꼴 파일을 회색으로 막는 일이 있어서) — 읽을 수 없으면 알려 줌
  const draw=()=>{
    const v=phView(),fam=S.settings.family||'';
    const fonts=[['','기본'],['sans','고딕'],['serif','명조'],...fontLabels().map(([id,n])=>['u:'+id,n])];
    const missing=fam.startsWith('u:')&&!FONTS.some(f=>'u:'+f.id===fam);
    rows.replaceChildren(...[
      line('글꼴',h('div',{class:'phfonts'},...fonts.map(([k,n])=>h('button',{class:'phfont'+(fam===k?' on':''),style:`font-family:${famCss(k)}`,onclick:()=>{setSetting('family',k);draw()}},n)),
        h('button',{class:'phfont phfadd',onclick:()=>file.click()},'＋ 내 글꼴')),missing?'다른 기기에서 올린 글꼴이에요 · 동기화되면 보여요 (9MB가 넘는 파일은 그 기기에만 있어요)':null),
      fam.startsWith('u:')&&!missing?h('button',{class:'phrow phadd phfdel',onclick:async()=>{const f=FONTS.find(x=>'u:'+x.id===fam);if(f&&await delFont(f.id)!==false)draw()}},`‘${phFontName()}’ 글꼴 이 폰에서 지우기`):null,
      line('글자 크기',h('div',{class:'phseg phsize'},
        h('button',{'aria-label':'작게',disabled:v.fs<=14,onclick:()=>{phSetView('fs',Math.max(14,v.fs-1));draw()}},'A−'),
        h('b',{},v.fs),
        h('button',{'aria-label':'크게',disabled:v.fs>=28,onclick:()=>{phSetView('fs',Math.min(28,v.fs+1));draw()}},'A＋')),'쓰는 화면에서 두 손가락으로 벌려도 돼요'),
      line('줄 간격',seg('lh',[['s','좁게'],['m','보통'],['l','넓게']])),
      line('문단',seg('para',[['','그대로'],['indent','들여쓰기'],['gap','한 줄 띄우기']]),v.para==='indent'?'문단 앞에 한 칸 (보이기만 · 저장되는 글에는 빈칸을 넣지 않아요)':v.para==='gap'?'Enter를 치면 빈 줄 하나 더 (웹소설처럼)':'Enter는 줄만 바꿈'),
      v.para==='gap'&&PHONE.ta&&PHONE.rid&&PHONE.ta.value.trim()?h('button',{class:'phrow phadd',onclick:()=>{const n=phParaFix();toast(n?`문단 ${n}곳을 맞췄어요`:'이미 맞춰져 있어요',n?{undo:true}:{})}},'지금 카드 글에도 한 줄 띄우기'):null,
      line('줄 끝',seg('wb',[['','글자에서'],['keep','단어에서']]),v.wb==='keep'?'낱말이 줄 끝에서 갈리지 않게':'줄 끝까지 꽉 채움'),
      line('양옆 여백',seg('pad',[['s','좁게'],['m','보통'],['l','넓게']])),
      line('자간',seg('ls',[['s','좁게'],['m','보통'],['l','넓게']])),
      line('정렬',seg('al',[['','왼쪽'],['just','양쪽']])),
      line('쓰는 줄 가운데',seg('tw',[[true,'켜기'],[false,'끄기']]),'쓰는 줄이 늘 화면 가운데 (타자기처럼)'),
      v.tw?line('위 글 흐리게',seg('fade',[[true,'켜기'],[false,'끄기']]),'키보드가 올라와 있을 때 · 위로 올라간 글일수록 흐리게'):null,
      line('글자 수',seg('cnt',[['','공백 빼고'],['all','공백 포함']]),'아래 줄의 글자 수'),
      line('오늘 목표',seg('goal',[[0,'없음'],[3000,'3천'],[5000,'5천'],[10000,'1만']]),'오늘 이 폰에서 쓴 글자 수 (공백 빼고)'),
      PH_VIEW_LS.get()?h('button',{class:'phrow phadd',onclick:()=>{PH_VIEW_LS.set(null);phApplyView();phMeta();draw()}},'처음 모양으로'):null,
      file].filter(Boolean));      // 조건에 안 맞는 줄(null)은 빼고
  };
  draw();
}
/* 이미 쓴 글을 한 줄 띄우기로: 문단 사이에 빈 줄 (예전에 글에 넣었던 들여쓰기 칸은 거둠). 구분선 · 빈 줄은 그대로 · 되돌리기 됨 */
function phParaFix(){
  const ta=PHONE.ta;if(!ta)return 0;
  const L=ta.value.split('\n'),out=[];let n=0;
  const body=l=>l.trim()&&!DIVRE.test(l);
  L.forEach((l,i)=>{
    const t=body(l)&&l.startsWith(PH_IND)?l.replace(/^\u3000+/,''):l;if(t!==l)n++;
    out.push(t);
    if(body(l)&&i<L.length-1&&body(L[i+1])){out.push('');n++}      // 다음 줄도 글이면 사이에 빈 줄
  });
  const v=out.join('\n');if(v===ta.value)return 0;
  lastEdit=0;ta.value=v;ta.dispatchEvent(new Event('input'));lastEdit=0;phMeta();return n;      // 되돌리기 한 번에 이것만 (앞뒤에 쓴 글과 섞이지 않게)
}
