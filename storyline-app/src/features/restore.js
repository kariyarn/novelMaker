/* ---------- 1) 자동 백업에서 복구 ---------- */
function showRestore(){
  if(!Repo.backups)return toast('앱에서만 쓸 수 있어요');
  const list=Repo.backups.list()||[];
  openModal(mtitle(`자동 백업에서 복구 · ${workName()}`),
    h('p',{class:'muted'},'작업 중에 자동으로 쌓인 백업이에요. 복구하기 직전의 현재 상태도 백업으로 한 번 더 남겨 두고, ↶(되돌리기)로도 되돌릴 수 있어요.'),
    !list.length?h('p',{class:'muted'},'아직 자동 백업이 없어요. 글을 고치면 10분마다 하나씩 쌓여요.'):null,
    ...list.map((b,i)=>h('div',{class:'mrow'},
      h('span',{class:'l'},h('b',{},fmtFull(b.mtime)),i===0?h('span',{class:'placed',style:'margin-left:8px'},'가장 최근'):null,
        h('div',{class:'muted'},b.ok?`인물·설정 ${b.chars} · 카드 ${b.cards} · ${b.eps}화 · ${Math.max(1,Math.round(b.size/1024))}KB`:'읽을 수 없는 백업')),
      h('button',{disabled:!b.ok,onclick:()=>restoreBackup(b)},'이 시점으로 복구'))),
    closeRow(h('button',{onclick:async()=>{await keepNow();if($('modal').classList.contains('on'))showRestore()}},'지금 시점 백업'),h('button',{onclick:()=>Repo.openFolder('backups')},'백업 폴더 열기')));
}
async function restoreBackup(b){
  if(!await askConfirm(`${fmtFull(b.mtime)} 백업으로 복구할까요?\n(지금 상태는 백업으로 따로 남겨 둬요)`))return;
  const text=Repo.backups.read(b.name);let d;
  try{d=JSON.parse(text);if(!d.characters||!d.cards)throw 0}catch(e){return notice('백업 파일을 읽을 수 없어요')}
  if(tooNewData(d))return notice('더 새 버전의 앱에서 만든 백업이라 지금 버전으로는 복구할 수 없어요. '+appUpdateHint());
  try{Repo.backups.force(JSON.stringify(S))}catch(e){logErr('복구 전 백업',e)}
  snap();replaceWork(d,{demo:false});autoLinkAll();fixSel();
  UI.noSave=false;UI.tooNew=false;saveNow();closeModal();renderAll();toast('백업으로 복구했어요');
}

/* ---------- 1-1) 서버 백업에서 복구 (클라우드 동기화): 작품 글의 지난 버전 ----------
   서버가 올릴 때마다 덮어쓰기 전 글을 남겨 둠 (1시간에 하나 · 하루 지난 건 하루에 하나 · 30일) — supabase/schema.sql
   웹 · 폰에는 자동 백업이 없어서 잘못 고친 게 퍼졌을 때 되돌릴 곳 */
const cloudBk=()=>{const C=Shell&&Shell.sync&&Shell.sync.cloud;if(!C||!C.backups)return null;try{return C.info().user?C.backups:null}catch(e){return null}};
const workRel=()=>`works/${LIB&&LIB.current}/storyline.json`;
async function showCloudRestore(){
  const B=cloudBk();if(!B||!LIB)return toast('클라우드 동기화에 로그인해야 쓸 수 있어요');
  const rel=workRel(),name=workName();
  openModal(mtitle(`서버 백업에서 복구 · ${name}`),h('p',{class:'muted'},'서버에서 백업 목록을 받는 중…'));
  const r=await B.list(rel);
  if(!r.ok)return openModal(mtitle(`서버 백업에서 복구 · ${name}`),h('p',{class:'muted'},'백업 목록을 받지 못했어요: '+r.error),closeRow());
  const list=r.value;
  openModal(mtitle(`서버 백업에서 복구 · ${name}`),
    h('p',{class:'muted'},'서버가 이 작품을 올릴 때마다 지난 글을 남겨 둬요 (1시간에 하나 · 하루 지난 건 하루에 하나 · 30일까지). 복구하기 직전의 지금 상태도 서버 백업으로 한 번 더 남기고, ↶(되돌리기)로도 되돌릴 수 있어요.'),
    !list.length?h('p',{class:'muted'},'아직 서버 백업이 없어요. 이 작품을 고쳐서 올리면 한 시간에 하나씩 쌓여요.'):null,
    ...list.map((v,i)=>h('div',{class:'mrow'},
      h('span',{class:'l'},h('b',{},fmtFull(v.at||v.kept)),i===0?h('span',{class:'placed',style:'margin-left:8px'},'가장 최근'):null,
        h('div',{class:'muted'},`${v.device?v.device+'에서 올린 글 · ':''}${Math.max(1,Math.round(v.size/1024))}KB`)),
      h('button',{onclick:()=>restoreCloud(v,rel)},'이 시점으로 복구'))),
    closeRow(h('button',{onclick:async()=>{await keepNow();showCloudRestore()}},'지금 시점 백업')));
}
async function restoreCloud(v,rel){
  const B=cloudBk();if(!B)return;
  if(!await askConfirm(`${fmtFull(v.at||v.kept)} 서버 백업으로 복구할까요?\n(지금 상태는 서버 백업으로 따로 남겨 둬요)`))return;
  const r=await B.read(v.id);if(!r.ok)return notice('백업을 받지 못했어요: '+r.error);
  let d;try{d=JSON.parse(r.value);if(!d.characters||!d.cards)throw 0}catch(e){return notice('백업을 읽을 수 없어요')}
  if(tooNewData(d))return notice('더 새 버전의 앱에서 만든 백업이라 지금 버전으로는 복구할 수 없어요. '+appUpdateHint());
  // 지금 상태를 먼저 서버에 올리고 백업으로 남김 (못 올리면 멈춤: 지금 글을 잃지 않게)
  flushWork();
  const s=await Shell.sync.now();
  if(!s.ok)return notice('서버와 맞추지 못해서 복구를 멈췄어요: '+s.error+'\n\n지금 글을 잃지 않게 하려고요. 인터넷 연결을 확인한 뒤 다시 해 주세요.');
  const k=await B.keep(rel);if(!k.ok)return notice('지금 상태를 백업하지 못해서 복구를 멈췄어요: '+k.error);
  try{if(Repo.backups)Repo.backups.force(JSON.stringify(S))}catch(e){logErr('복구 전 백업',e)}
  snap();replaceWork(d,{demo:false});autoLinkAll();fixSel();
  UI.noSave=false;UI.tooNew=false;saveNow();closeModal();renderAll();toast('서버 백업으로 복구했어요');
}

/* ---------- 1-2) 지금 시점 백업: 큰 수정 전에 손으로 (자동 백업은 10분 · 서버는 1시간에 하나라 그 사이를 놓치지 않게) ----------
   이 기기 자동 백업(앱) · 서버 백업(로그인했으면) 둘 다에 남김 · 둘 다 없으면(웹 · 로그인 안 함) 백업 파일로 */
const canKeepNow=()=>!!(Repo.backups||cloudBk());
async function keepNow(){
  if(!canKeepNow())return exportJson();
  const done=[];let err='';
  if(Repo.backups){try{if(Repo.backups.force(JSON.stringify(S)))done.push('이 기기')}catch(e){logErr('지금 시점 백업',e);err='이 기기 백업을 만들지 못했어요'}}
  const B=cloudBk();
  if(B&&LIB){
    toast('서버에 올리는 중…');flushWork();
    const s=await Shell.sync.now();
    if(!s.ok)err='서버와 맞추지 못했어요: '+s.error;
    else{const k=await B.keep(workRel());if(k.ok)done.push('서버');else err='서버 백업을 만들지 못했어요: '+k.error}
  }
  if(err)return notice((done.length?`${done.join(' · ')}에는 남겼지만, `:'')+err);
  toast(`지금 시점을 백업했어요 (${done.join(' · ')}) · 백업에서 복구 창에서 되돌릴 수 있어요`);
}
