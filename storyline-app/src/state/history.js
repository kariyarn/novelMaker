/* 저장 / 되돌리기: 글자 입력 때마다 전체를 쓰지 않도록 잠깐 모아서 저장 */
/* 상태 쪽은 화면을 모름: 바뀌었다는 것만 알리고, 다시 그리기 · 저장 표시는 화면 쪽(render.js)이 구독해서 처리 */
const stateListeners=[],saveListeners=[];
const onStateChange=fn=>{stateListeners.push(fn)};      // 데이터가 바뀜 (act · undo · redo · commit)
const onSaveStatus=fn=>{saveListeners.push(fn)};       // 'saving' · 'saved' · 'fail'
const notifyChange=()=>stateListeners.forEach(f=>f());
const notifySave=st=>saveListeners.forEach(f=>f(st));
let saveT=null,undoS=[],redoS=[],lastEdit=0;
function saveNow(){clearTimeout(saveT);saveT=null;if(UI.noSave)return;const ok=wr(KEY,JSON.stringify(S));notifySave(ok?'saved':'fail');savePrefs(true)}
function saveAsyncNow(){clearTimeout(saveT);saveT=null;if(UI.noSave)return;
  if(!Repo.writeAsync)return saveNow();
  Repo.writeAsync(KEY,JSON.stringify(S)).then(ok=>notifySave(ok?'saved':'fail')).catch(()=>notifySave('fail'));savePrefs()}
function save(){clearTimeout(saveT);saveT=setTimeout(saveAsyncNow,400);notifySave('saving')}
const cancelPendingSave=()=>{clearTimeout(saveT);saveT=null};
function commit(){graveTick();save();notifyChange()}      // 되돌리기 기록 없이 바꾼 뒤: 저장하고 다시 그림 (그 전에 무덤 타이머를 맞춤, features/grave.js)
const flushPending=()=>{if(saveT)saveNow();if(uipT)saveUIPNow(true)};
addEventListener('beforeunload',flushPending);
addEventListener('pagehide',flushPending);      // 폰(iPhone 사파리)은 창을 닫을 때 beforeunload 가 안 오는 일이 있음
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushPending()});      // 다른 앱으로 넘어간 뒤 폰이 탭을 정리해도 마지막 글자까지
const ser=()=>JSON.stringify(S,(k,v)=>k==='settings'?undefined:v);
function loadSer(str){const keep=S.settings;S=JSON.parse(str);S.settings=keep}
const UNDO_MAX=60,UNDO_BYTES=80e6;      // 되돌리기 기록: 60번까지, 단 작품이 커서 기록이 너무 무거워지면(약 80MB) 개수를 줄임 (최소 15번)
function snap(){toastUndoStale();const t=ser();undoS.push(t);const lim=Math.max(15,Math.min(UNDO_MAX,Math.floor(UNDO_BYTES/(t.length*2||1))));while(undoS.length>lim)undoS.shift();redoS=[]}
function resetHistory(){undoS=[];redoS=[];lastEdit=0}
function act(fn){snap();fn();idxClear();commit()}
function edit(fn){toastUndoStale();if(Date.now()-lastEdit>1000)snap();lastEdit=Date.now();fn();idxClear();save()}
function undo(){toastUndoStale();if(!undoS.length)return toast('되돌릴 게 없어요');redoS.push(ser());loadSer(undoS.pop());fixSel();commit()}
function redo(){toastUndoStale();if(!redoS.length)return;undoS.push(ser());loadSer(redoS.pop());fixSel();commit()}
function fixSel(){if(UI.sel==='all'&&UI.mode==='all')return;if(UI.sel==='work'&&UI.mode==='story')return;if(UI.sel!=='none'&&UI.sel!=='grave'&&!charById(UI.sel))UI.sel=firstEntity()}
