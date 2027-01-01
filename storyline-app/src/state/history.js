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
/* 되돌린 작품에서 안 바뀐 부분은 쓰던 객체를 그대로 이어 씀 → 화면도 바뀐 카드만 다시 그림. 같으면 o, 다르면 (안쪽만 이어 쓴) n */
function share(o,n){
  if(o===n)return o;if(!o||!n||typeof o!=='object'||typeof n!=='object'||Array.isArray(o)!==Array.isArray(n))return n;
  let same;
  if(Array.isArray(n)){same=o.length===n.length;let by=null;
    for(let i=0;i<n.length;i++){let p=by?null:o[i];const q=n[i];
      if(q&&q.id!==undefined&&(!p||p.id!==q.id)){if(!by)by=new Map(o.slice(i).filter(x=>x&&x.id!==undefined).map(x=>[x.id,x]));p=by.get(q.id);by.delete(q.id)}
      else if(by)p=o[i];
      const r=share(p,q);n[i]=r;if(r!==o[i])same=false}
  }else{const ks=Object.keys(n);same=ks.length===Object.keys(o).length;for(const k of ks){const r=share(o[k],n[k]);if(r!==o[k])same=false;n[k]=r}}
  return same?o:n;
}
function loadSer(str){const keep=S.settings;S=share(S,JSON.parse(str));S.settings=keep;idxClear()}
const UNDO_MAX=60,UNDO_BYTES=80e6;      // 되돌리기 기록: 60번까지, 단 작품이 커서 기록이 너무 무거워지면(약 80MB) 개수를 줄임 (최소 15번)
function snap(){toastUndoStale();const t=ser();undoS.push(t);const lim=Math.max(15,Math.min(UNDO_MAX,Math.floor(UNDO_BYTES/(t.length*2||1))));while(undoS.length>lim)undoS.shift();redoS=[]}
function resetHistory(){undoS=[];redoS=[];lastEdit=0}
function act(fn){snap();fn();idxClear();commit()}
function edit(fn){toastUndoStale();if(Date.now()-lastEdit>1000)snap();lastEdit=Date.now();fn();idxClear();save()}
function undo(){if(wrNo())return;toastUndoStale();if(!undoS.length)return toast('되돌릴 게 없어요');redoS.push(ser());loadSer(undoS.pop());fixSel();commit()}
function redo(){if(wrNo())return;toastUndoStale();if(!redoS.length)return;undoS.push(ser());loadSer(redoS.pop());fixSel();commit()}
function fixSel(){if(UI.sel==='all'&&UI.mode==='all')return;if(UI.sel==='work'&&UI.mode==='story')return;if(UI.sel!=='none'&&UI.sel!=='grave'&&!charById(UI.sel))UI.sel=firstEntity()}
