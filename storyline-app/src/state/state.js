const WORK_FIELDS=['한 줄 소개','주제','소재','장르 · 분위기','독자에게 주고 싶은 느낌','세계관 한 줄','결말 방향'];
// 데이터 모양 바꾸기 단계: MIGRATIONS[n] 은 버전 n-1 → n 으로 한 번만 (storage/dataVersion.js 의 DATA_VERSION 과 같이 올림)
// 아래 migrate 의 나머지는 버전과 상관없이 매번 모양을 바로잡는 코드 (빠진 칸 채우기 · 예전 이름 고치기)
const MIGRATIONS={
  2:()=>{},      // 버전 표시만 생김 (모양은 1과 같음)
};
function migrate(st){
  {const from=dataVersionOf(st);
   for(let v=from+1;v<=DATA_VERSION;v++)if(MIGRATIONS[v])MIGRATIONS[v](st);
   st.version=Math.max(from,DATA_BASE)}      // 더 새 앱의 데이터는 버전을 낮추지 않음 (읽기만 함)
  // 망가진 데이터(빠지거나 null 인 칸)도 열리게: 목록 · 글 · 칸의 모양부터 바로잡음
  const objs=a=>Array.isArray(a)?a.filter(x=>x&&typeof x==='object'):[];
  if(!st.settings||typeof st.settings!=='object')st.settings={};
  st.characters=objs(st.characters);st.cards=objs(st.cards);st.episodes=objs(st.episodes);
  if(st.shelves!==undefined)st.shelves=objs(st.shelves);
  if(st.kinds!==undefined)st.kinds=objs(st.kinds);
  st.characters.forEach(c=>{if(c.relations!==undefined)c.relations=objs(c.relations)});
  st.cards.forEach(c=>{if(typeof c.text!=='string')c.text=c.text==null?'':String(c.text);['chars','autoChars','offChars'].forEach(k=>{if(c[k]!==undefined&&!Array.isArray(c[k]))c[k]=[]})});
  [...st.episodes,...st.shelves||[]].forEach(e=>{if(!Array.isArray(e.cardIds))e.cardIds=[]});
  st.settings=Object.assign({theme:'auto',font:null,family:'',showUsed:false,boardBg:'',boardPat:'plain',noteWk:'m',noteHk:'s',showStrings:true,stringStyle:'thread',stringW:'m',stringColor:'#c8412b'},st.settings||{});
  if(!st.settings.hlTouched)st.settings.hlStyle=DEF_HL;      // 기본은 표시 안 함 (취향 진단 2026-12 · 직접 바꾼 적이 있으면 그 값을 존중)
  else if(!st.settings.hlStyle)st.settings.hlStyle=DEF_HL;
  if(!st.settings.bubbleLv)st.settings.bubbleLv='1';
  if(!st.settings.bubbleShape)st.settings.bubbleShape='plain';      // 모든 말을 같은 모양으로 (끝맺음별 모양은 선택)
  st.links=Array.isArray(st.links)?st.links:[];st.allBoard=st.allBoard||{};
  (st.cards||[]).forEach(c=>{if(c.pin&&c.pinAngle===undefined)c.pinAngle=Math.round(Math.random()*90-45)});
  st.folders=Array.isArray(st.folders)?st.folders:[];
  if(!st.folders.some(f=>f.id==='f_setting'))st.folders.push({id:'f_setting',name:'설정',builtin:true});
  // 작품 노트: 컨셉 · 목표 · 연재 진행 · 아이디어 메모 — 카드 · 전체 보기 · 오른쪽 목록과는 섞이지 않는 따로 된 공간
  const W0=st.work&&typeof st.work==='object'?st.work:{};
  st.work=Object.assign({fields:[],goals:[],longGoal:'',total:0,ideas:[]},W0,{id:'work',name:'작품 노트'});
  if(!Array.isArray(st.work.ideas))st.work.ideas=[];
  if(!st.work.board||typeof st.work.board!=='object')st.work.board={};      // 아이디어를 둔 자리 (구상 보드와 같은 모양)
  st.work.fields=(Array.isArray(st.work.fields)?st.work.fields:[]).filter(f=>f&&typeof f==='object');
  st.folders=st.folders.filter(f=>f&&typeof f==='object');
  WORK_FIELDS.forEach(l=>{if(!st.work.fields.some(f=>f.label===l))st.work.fields.push({label:l,value:''})});
  {const old=st.work.fields.find(f=>f.label==='말하고 싶은 것');      // '주제'와 겹쳐서 없앰 — 적어 둔 내용은 '주제'로 옮김
   if(old){const t=st.work.fields.find(f=>f.label==='주제'),v=(old.value||'').trim();if(v&&t)t.value=(t.value||'').trim()?t.value.replace(/\s+$/,'')+'\n'+v:v;st.work.fields=st.work.fields.filter(f=>f!==old)}}
  (st.characters||[]).forEach(c=>{if(c.folder&&!st.folders.some(f=>f.id===c.folder))delete c.folder});
  st.folders.forEach(f=>{if(f.builtin||(f.parent&&!st.folders.some(x=>x.id===f.parent&&x!==f)))delete f.parent});
  st.folders.forEach(f=>{const seen=new Set();let x=f;while(x&&x.parent){if(seen.has(x.id)){delete f.parent;break}seen.add(x.id);x=st.folders.find(y=>y.id===x.parent)}});      // 순환 방지
  if(!st.settings.useFilter)st.settings.useFilter=st.settings.showUsed?'all':'unused';
  // 장면 · 대사 통합: 예전 '대사' 분류는 '장면 · 대사'로 합침
  if((st.kinds||[]).some(k=>k.id==='line')){
    const fix=c=>{if(c&&c.kind==='line')c.kind='scene'};
    (st.cards||[]).forEach(fix);(st.trash||[]).forEach(t=>{if(t.type==='card')fix(t.data)});
    st.kinds=st.kinds.filter(k=>k.id!=='line');
    if(!st.kinds.some(k=>k.id==='scene'))st.kinds.unshift(defKinds()[0]);
  }
  const scK=(st.kinds||[]).find(k=>k.id==='scene');if(scK&&scK.name==='장면')scK.name='장면 · 대사';
  // 분류별 단축키(⌘⌥+키): 없는 분류에는 비어 있는 숫자를 차례로 배정
  (st.kinds||[]).forEach(k=>{if(k.key&&!HOTKEYS.includes(k.key))k.key=''});
  {const used=new Set((st.kinds||[]).map(k=>k.key).filter(Boolean));
   (st.kinds||[]).forEach(k=>{if(k.key===undefined){const f=HOTKEYS.find(x=>x&&!used.has(x));k.key=f||'';if(f)used.add(f)}})}
  st.kinds=st.kinds&&st.kinds.length?st.kinds:defKinds();
  const nk=defKinds();st.kinds.forEach(k=>{if(OLD_KIND_COL[k.id]&&k.color===OLD_KIND_COL[k.id])k.color=nk.find(x=>x.id===k.id).color});
  {const ks=new Set((st.kinds||[]).map(k=>k.id)),to=ks.has('scene')?'scene':((st.kinds||[])[0]||{}).id;      // 없는 분류의 카드(예: 예전 예시 작품의 '대사')는 장면 · 대사로 — 안 그러면 오른쪽 목록 · 필터에서 영영 안 보임
    if(to){const fix=c=>{if(c&&!ks.has(c.kind))c.kind=to};(st.cards||[]).forEach(fix);(st.trash||[]).forEach(t=>{if(t.type==='card')fix(t.data)})}}
  st.characters=st.characters||[];st.cards=st.cards||[];st.episodes=st.episodes&&st.episodes.length?st.episodes:Array.from({length:10},newEp);
  {const kd=(st.kinds.find(k=>k.id==='memo')||st.kinds[0]).id;      // 아이디어도 카드와 같은 모양으로 (글 · 순서는 그대로)
    st.work.ideas=st.work.ideas.filter(i=>i&&typeof i==='object'&&i.id).map(i=>Object.assign(i,{idea:true,text:i.text||'',created:i.created||i.at||0,chars:i.chars||[],autoChars:i.autoChars||[],offChars:i.offChars||[],kind:st.kinds.some(k=>k.id===i.kind)?i.kind:kd}))}
  st.noneBoard=st.noneBoard||{};st.trash=st.trash||[];st.z=st.z||1;
  st.labels=Array.isArray(st.labels)?st.labels.filter(l=>l&&l.id&&String(l.t||'').trim()&&(l.key==='none'||st.characters.some(c=>c.id===l.key))):[];      // 보드 이름표 글자 (features/labels.js) · 지운 인물의 것은 정리
  st.shelves=Array.isArray(st.shelves)?st.shelves:[];      // 보관 칸: 아직 몇 화인지 모르는 장면을 화 번호 없이 모아 두는 곳
  st.shelves.forEach(x=>{x.id=x.id||uid();x.name=x.name||'보관';x.cardIds=Array.isArray(x.cardIds)?x.cardIds:[]});
  st.characters.forEach(c=>{c.aliases=c.aliases||[];c.kind=c.kind||'char';if(c.kind==='char'){c.longGoal=c.longGoal||'';c.goals=Array.isArray(c.goals)?c.goals:[]}c.fields=c.fields||(c.kind==='setting'?[]:defFields());if(c.kind==='setting'&&c.memo===undefined)c.memo='';c.relations=c.relations||[];c.board=c.board||{};c.color=c.color||PAL[0]});
  st.characters.forEach(c=>c.relations.forEach(r=>{if(r.type&&!Array.isArray(r.types))r.types=[r.type];delete r.type}));      // 관계: 하나(type) → 여러 개(types)
  st.relTags=Array.isArray(st.relTags)?st.relTags.filter(t=>t&&t.k&&t.l):[];      // 직접 만든 관계 종류
  // 별점(0~3) → 별 하나(꼭 쓸 것): 별 3개였던 카드만 별 · 쓸 시기(지금 · 곧 · 나중)는 없앰 (카드 무덤이 대신함, features/grave.js)
  const oldMarks=c=>{if(!c)return;if(c.stars!==undefined){if(c.stars>=3)c.star=true;delete c.stars}if(c.star!==true)delete c.star;delete c.when;delete c.whenAt};
  st.cards.forEach(c=>{c.chars=c.chars||[];c.autoChars=c.autoChars||[];c.offChars=c.offChars||[];oldMarks(c);
    if(c.branches!==undefined){c.branches=(Array.isArray(c.branches)?c.branches:[]).filter(b=>b&&b.id).map(b=>{oldMarks(b);return Object.assign({text:'',chars:[],offChars:[]},b)});if(!c.branches.length)delete c.branches}});      // 갈래 (branches.js)
  st.trash.forEach(t=>{if(t&&t.type==='card')oldMarks(t.data)});
  st.todos=(Array.isArray(st.todos)?st.todos:[]).filter(t=>t&&t.id&&String(t.text||'').trim());      // 퇴고할 일 (features/todos.js)
  st.graveBoard=st.graveBoard||{};      // 무덤 보드의 포스트잇 자리
  if(st.settings.useFilter==='disc')st.settings.useFilter='unused';      // 예전 보기 '폐기만'은 무덤 보드로 바뀜
  migrateWiki(st);
  return st;
}
/* 위키 (features/wiki.js): 작품 하나를 뿌리로 하는 나무. 행 목록을 바로잡고, 메모 카드의 '정리됨'(filed) 표시를 행과 맞춤
   인물 · 설정 문서(ent)를 처음 만들 때는 구상 화면의 폴더를 따라 '인물' · '설정' · 폴더 이름 묶음 아래에 둠 (그다음은 사용자가 옮긴 자리 그대로)
   묶음 · 문서 id 는 규칙으로 정해서(wg_ · we_) 두 기기에서 따로 만들어도 같은 행이 됨 */
function wikiGroupFor(st,c){
  const L=st.wiki,mk=(id,title,parent)=>{let g=L.find(r=>r.id===id);if(!g){const t=Date.now();g={id,parent:parent||null,title,body:'',created:t,updated:t};L.push(g)}return g};
  const fs=st.folders||[],fid=c&&c.folder&&fs.some(f=>f.id===c.folder)?c.folder:null;
  if(!fid||fid==='f_setting')return c&&c.kind==='setting'?mk('wg_set','설정'):mk('wg_char','인물');
  const chain=[];let f=fs.find(x=>x.id===fid),n=0;while(f&&n++<20){chain.unshift(f);f=f.parent&&fs.find(x=>x.id===f.parent)}
  let g=null;chain.forEach(x=>{g=mk(x.id==='f_setting'?'wg_set':'wg_'+x.id,x.name||'폴더',g&&g.id)});return g;
}
function wikiEnsureEnt(st,entId){
  let r=st.wiki.find(x=>x.ent===entId);if(r)return r;
  const c=(st.characters||[]).find(x=>x.id===entId),t=Date.now(),g=c?wikiGroupFor(st,c):null;
  r={id:'we_'+entId,parent:g?g.id:null,ent:entId,title:c?c.name:'',body:'',created:t,updated:t};st.wiki.push(r);return r;
}
function migrateWiki(st){
  st.wiki=Array.isArray(st.wiki)?st.wiki.filter(r=>r&&typeof r==='object'&&r.id):[];
  {const seen=new Set();st.wiki=st.wiki.filter(r=>!seen.has(r.id)&&seen.add(r.id))}
  st.wiki.forEach(r=>{r.title=String(r.title||'');r.body=String(r.body||'');if(!r.parent)r.parent=null;if(r.ent!=null)r.ent=String(r.ent);if(!r.ent)delete r.ent;if(r.hist){r.hist=Array.isArray(r.hist)?r.hist.filter(x=>x&&x.id&&typeof x.b==='string'):[];if(!r.hist.length)delete r.hist}});
  let byId=new Map(st.wiki.map(r=>[r.id,r]));
  st.wiki.forEach(r=>{if(r.parent&&(!byId.has(r.parent)||r.parent===r.id))r.parent=null});
  st.wiki.forEach(r=>{const seen=new Set([r.id]);let p=r.parent&&byId.get(r.parent);while(p){if(seen.has(p.id)){r.parent=null;break}seen.add(p.id);p=p.parent&&byId.get(p.parent)}});      // 순환 방지
  // 예전 모양(행마다 owner = 어느 인물 · 설정 아래): 인물 · 설정마다 이어진 문서를 만들고, 그 아래 맨 위 행들을 옮김. '작품 전체'(work) 행은 작품 바로 아래로
  if(st.wiki.some(r=>'owner' in r)){
    const roots=st.wiki.filter(r=>!r.parent&&r.owner&&r.owner!=='work');
    const order=(st.characters||[]).map(c=>c.id),owners=[...new Set(roots.map(r=>String(r.owner)))].sort((a,b)=>(order.indexOf(a)+1||1e9)-(order.indexOf(b)+1||1e9));
    owners.forEach(o=>{const d=wikiEnsureEnt(st,o);if(!d.title)d.title='(지운 항목)';roots.filter(r=>String(r.owner)===o&&r!==d).forEach(r=>{r.parent=d.id})});
    st.wiki.forEach(r=>{delete r.owner});
    const top=st.wiki.filter(r=>!r.parent),grp=top.filter(r=>/^wg_/.test(r.id));      // 맨 위 층: 묶음이 먼저
    st.wiki=[...grp,...st.wiki.filter(r=>!grp.includes(r))];
    byId=new Map(st.wiki.map(r=>[r.id,r]));
  }
  (st.cards||[]).forEach(c=>{if(c.filed&&!byId.has(c.filed))delete c.filed});
  // 예전 설정 노트의 '설정 메모' 칸 → 그 설정 문서 아래 '설정 메모' 행 하나 (id 를 정해 둬서 두 기기에서 같은 행)
  (st.characters||[]).forEach(c=>{
    const t=String(c.memo||'').trim();if(c.kind!=='setting'||!t)return;
    const id='wm_'+c.id,old=st.wiki.find(r=>r.id===id),body=textToHtml(t);
    if(!old){const r=newWikiRow(wikiEnsureEnt(st,c.id).id,'설정 메모',body);r.id=id;r.oldMemo=true;st.wiki.push(r)}
    else if(!old.body.includes(body))old.body+=body;
    c.memo='';
  });
}
let S,UIP={};
/* 간단하게 (설정 → 겉모습 맨 위): 쓰고 → 잇는 데 안 쓰는 기능을 끄고 숨김. 데이터는 숨기지 않음 — 무덤 · 보관 칸에 카드가 있으면 그 칸은 그대로 보임 */
const simpleOn=()=>!!(S&&S.settings&&S.settings.simple);
const shelfInUse=()=>!!(S&&(S.shelves||[]).some(x=>x.cardIds.length));      // 보관 칸에 카드가 있는지
// 앱 전체 취향(작품을 바꿔도 그대로): 화면 · 글꼴 · 핀 · 줄 · 말 강조 · 패널 너비. 나머지는 작품마다 따로 저장
const GLOBAL_SET=['simple','graveDays','theme','tex','font','family','hlStyle','hlTouched','pinColor','stringStyle','stringW','stringColor','showStrings','boardPat','patv','boardBg','noteWk','noteHk','noteShape','bubbleLv','bubbleShape','pinAlways','noteFull'];

const GLOBAL_UI=['sw','rw','rwl','rwr','tlw','tll','cl','mm','ps','pc','toured','mfs','zenOp','zenFs','zenView','zenLife','zenGrid','zenFsV','zenSwirl','zenTide','zenTypeBg','zenRig','zenSpan','zenIris','zenSym','zenSum','feel','newsSeen','keys','dial','fwLog','dayGoal'];
const pick=(o,ks)=>{const r={};ks.forEach(k=>{if(o&&o[k]!==undefined)r[k]=o[k]});return r};
let LIB=null,PREFS_LAST='';
const UI={tooNew:false,goalOpen:false,mode:'story',sel:null,qkind:'scene',pkind:'',pchar:'',pused:'unused',pq:'',tlChar:'all',range:null,focusCard:null,noSave:false};
const refreshLib=()=>{LIB=Repo.novels?Repo.novels.list():null};
const emptyState=()=>({characters:[],cards:[],episodes:[],kinds:defKinds(),noneBoard:{},trash:[],settings:{},demo:false,z:1});
function readPrefs(){try{if(Repo.prefs){const t=Repo.prefs.load();if(t)return JSON.parse(t)}}catch(e){}return null}
function initWork(opts){      // 현재 작품(저장소 기준)의 데이터를 읽어 상태를 만든다
  opts=opts||{};let st=null,noSave=false,tooNew=false;
  try{
    const r=Repo.read(KEY);
    if(r.text)st=JSON.parse(r.text);
    else if(Repo.native&&!opts.blank&&!r.fresh)noSave=true;      // 이미 있던 작품인데 파일을 못 읽음 → 원본을 덮어쓰지 않도록 저장을 멈춤
    if(st&&tooNewData(st))noSave=tooNew=true;      // 더 새 앱에서 고친 작품: 읽기만 (옛 모양으로 덮어쓰면 새 앱이 쓴 내용이 망가질 수 있음)
  }catch(e){if(Repo.native&&!opts.blank)noSave=true}
  if(!st||!st.characters)st=(opts.blank||noSave)?emptyState():seed();
  S=migrate(st);
  let ui={};
  try{const t=Repo.read(UKEY).text;if(t)ui=JSON.parse(t)||{}}catch(e){}
  UIP=ui;
  if(!UIP.tidyV){UIP.tidyV=1;for(const o of [UIP.pc,UIP.drw&&UIP.drw.pc])if(o)delete o.story}      // 구상 오른쪽 목록은 접고 시작 (예전에 펴 둔 기기도 한 번만 · 다시 펴면 그대로 기억)
  const P=readPrefs();
  if(P){Object.assign(S.settings,pick(P.settings,GLOBAL_SET));Object.assign(UIP,pick(P.ui,GLOBAL_UI))}
  if(!S.settings.patv){if(S.settings.boardPat==='dot')S.settings.boardPat='plain';S.settings.patv=1}      // 점무늬가 기본이던 때의 값은 한 번만 민무늬로 (그 뒤에 직접 고른 점무늬는 그대로)
  PREFS_LAST=P?JSON.stringify({settings:pick(S.settings,GLOBAL_SET),ui:pick(UIP,GLOBAL_UI)}):'';
  UIP.cl=UIP.cl||{};UIP.gc=UIP.gc||{};UIP.views=UIP.views||{};UIP.fo=UIP.fo||{};UIP.tg=UIP.tg||{};
  UI.noSave=noSave;UI.tooNew=tooNew;
}
function resetUI(){      // 작품을 바꿀 때 보기 상태를 처음으로
  Object.assign(UI,{goalOpen:false,mode:dotOn()?'write':'story',wr:null,sel:null,qkind:'scene',pkind:'',pchar:'',pused:'unused',pq:'',tlChar:'all',range:null,focusCard:null,folderView:null,tlScope:null,pinFocus:null,tmpLine:null,tq:'',lq:'',tsort:null,poolLimit:60,prevSel:null});
  UI.sel=firstEntity();
}
const wr=(k,t)=>{
  if(UI.noSave)return true;      // 파일을 못 읽은 작품은 사용자가 정할 때까지 저장하지 않음
  return Repo.write(k,t);
};
function savePrefs(sync){      // 평소엔 비동기, 창을 닫거나 작품을 바꿀 때만 동기
  if(!Repo.prefs||UI.noSave)return;
  const t=JSON.stringify({settings:pick(S.settings,GLOBAL_SET),ui:pick(UIP,GLOBAL_UI)});
  if(t===PREFS_LAST)return;
  if(!sync&&Repo.prefs.saveAsync){PREFS_LAST=t;Repo.prefs.saveAsync(t).then(ok=>{if(!ok&&PREFS_LAST===t)PREFS_LAST=null}).catch(e=>{logErr('취향 저장',e);if(PREFS_LAST===t)PREFS_LAST=null});return}
  try{if(Repo.prefs.save(t))PREFS_LAST=t}catch(e){logErr('취향 저장',e)}
}
let uipT=0;
const saveUIPNow=sync=>{clearTimeout(uipT);uipT=0;if(UI.noSave)return;const t=JSON.stringify(UIP);if(Repo.writeAsync&&sync!==true)Repo.writeAsync(UKEY,t).catch(e=>logErr('보기 상태 저장',e));else wr(UKEY,t);savePrefs(sync===true)};      // sync: 창을 닫거나 작품을 바꾸거나 다시 읽기 직전 (바로 써 둬야 다음에 읽을 때 보임)
const saveUIP=()=>{if(UI.noSave)return;clearTimeout(uipT);uipT=setTimeout(saveUIPNow,300)};      // 보기 상태는 잠깐 모아서 저장
function replaceWork(data,extra){const keep=S.settings;S=migrate(data);S.settings=Object.assign({},S.settings,keep);Object.assign(S,extra)}      // 불러오기 · 복구 · 예시: 화면 취향은 그대로 두고 작품 내용만 바꿈
function firstEntity(){const c=S.characters.find(x=>x.kind!=='setting')||S.characters[0];return c?c.id:'none'}
initWork();refreshLib();
UI.sel=firstEntity();
