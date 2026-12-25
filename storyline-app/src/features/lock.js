/* ---------- 작품 암호: 작품마다 암호를 걸면, 그 작품을 열 때 · 앱을 다시 켤 때 · 최소화했다 돌아올 때 암호를 물어요 ----------
   암호 자체는 남기지 않고 PBKDF2(SHA-256) 값만 작품 설정(S.settings.lock)에 넣어요 → 다른 기기(웹 · 폰)에서도 같은 암호.
   글을 암호문으로 바꾸는 건 아니라서, 저장 파일 자체를 여는 걸 막지는 못해요 (화면 잠금) */
const LOCK_IT=200000;
let LOCKED=false;
const lockOn=()=>!!(S.settings.lock&&S.settings.lock.hash);
const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u)));
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function pwHash(pw,salt,it){
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveBits']);
  return b64(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:it},key,256));
}
async function pwCheck(pw){
  const L=S.settings.lock;if(!L||!L.hash)return true;
  const h=await pwHash(pw,unb64(L.salt),L.it||LOCK_IT);
  let d=h.length^L.hash.length;for(let i=0;i<h.length;i++)d|=h.charCodeAt(i)^(L.hash.charCodeAt(i)||0);return d===0;
}
async function pwSet(pw){      // 빈 값이면 암호 풀기 (되돌리기 기록에는 안 남김: ⌘Z 로 암호가 풀리거나 생기면 안 되니까)
  if(!pw){delete S.settings.lock;saveNow();return}
  const salt=crypto.getRandomValues(new Uint8Array(16));
  S.settings.lock={v:1,salt:b64(salt),it:LOCK_IT,hash:await pwHash(pw,salt,LOCK_IT)};saveNow();
}

/* 암호 칸: 브라우저 · 암호 관리 앱이 저장된 암호를 권하거나 저장하겠냐고 묻지 않게, 비밀번호 칸이 아니라 글자만 가린 보통 칸으로 */
const pwIn=(label,cls,ph)=>h('input',{type:'text',class:'pwin '+cls,placeholder:ph||label,'aria-label':label,name:'k'+uid(),autocomplete:'off',autocorrect:'off',autocapitalize:'off',spellcheck:'false','data-1p-ignore':'','data-lpignore':'true','data-bwignore':'','data-form-type':'other'});
/* 보통 칸은 한글 상태로도 써지므로, 같은 자판을 영문으로 눌렀을 때의 글자로 바꿈 (한글 상태로 쳐도 열리게) */
function pwKeys(s){
  const C='r R s e E f a q Q t T d w W c z x v g'.split(' '),V='k o i O j p u P h hk ho hl y n nj np nl b m ml l'.split(' '),F=' r R rt s sw sg e f fr fa fq ft fx fv fg a q qt t T d w c z x v g'.split(' '),
    J='r R rt s sw sg e E f fr fa fq ft fx fv fg a q Q qt t T d w W c z x v g'.split(' ').concat(V);
  return [...String(s||'').normalize('NFC')].map(ch=>{const n=ch.charCodeAt(0),i=n-0xac00;if(i>=0&&i<11172)return C[Math.floor(i/588)]+V[Math.floor(i%588/28)]+F[i%28];return J[n-0x3131]||ch}).join('');
}
const pwTry=async v=>await pwCheck(v)||(pwKeys(v)!==v&&await pwCheck(pwKeys(v)));      // 적은 그대로 → 영문 자판으로

/* 암호 입력 대화상자: [{label, name}] → {name: 값} 또는 null(취소) */
function askPw(title,fields,note){return new Promise(res=>{
  const ins=fields.map(f=>pwIn(f.label,'dlgin'));
  const err=h('div',{class:'pwerr'});
  const done=v=>{o.remove();document.removeEventListener('keydown',key,true);res(v)};
  const ok=()=>{const v={};fields.forEach((f,i)=>v[f.name]=ins[i].value);const m=fields.check&&fields.check(v);if(m){err.textContent=m;return}done(v)};
  const key=e=>{if(e.isComposing)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();done(null)}else if(e.key==='Enter'){e.preventDefault();e.stopPropagation();ok()}};
  const o=h('div',{class:'dlg',role:'dialog','aria-modal':'true'},h('div',{class:'dlgbox'},h('div',{class:'dlgmsg'},title),note?h('div',{class:'pwnote'},note):null,...ins,err,
    h('div',{class:'dlgrow'},h('button',{onclick:()=>done(null)},'취소'),h('button',{class:'on',onclick:ok},'확인'))));
  document.addEventListener('keydown',key,true);document.body.append(o);ins[0].focus();
})}
async function lockSetup(){
  const f=[{label:'새 암호',name:'a'},{label:'한 번 더',name:'b'}];
  f.check=v=>!v.a?'암호를 적어 주세요':v.a!==v.b?'두 암호가 달라요':'';
  const v=await askPw(`‘${workName()}’ 작품에 암호 걸기`,f,'이 작품을 열 때 · 앱을 다시 켤 때 · 최소화했다가 돌아올 때 물어요. 다른 기기에서도 같은 암호예요.\n잊으면 이 앱에서 풀 수 없으니 꼭 기억해 두세요.');
  if(!v)return;await pwSet(pwKeys(v.a));toast('암호를 걸었어요');if($('modal').classList.contains('on'))showSettings();
}
async function lockAskCurrent(what){
  for(;;){const v=await askPw(what,[{label:'지금 암호',name:'p'}]);if(!v)return false;if(await pwTry(v.p))return true;toast('암호가 맞지 않아요')}
}
async function lockChange(){
  if(!await lockAskCurrent('지금 암호를 넣어 주세요'))return;
  const f=[{label:'새 암호',name:'a'},{label:'한 번 더',name:'b'}];f.check=v=>!v.a?'암호를 적어 주세요':v.a!==v.b?'두 암호가 달라요':'';
  const v=await askPw('새 암호',f);if(!v)return;await pwSet(pwKeys(v.a));toast('암호를 바꿨어요');if($('modal').classList.contains('on'))showSettings();
}
async function lockRemove(){
  if(!await lockAskCurrent('암호를 풀려면 지금 암호를 넣어 주세요'))return;
  await pwSet('');toast('이 작품의 암호를 풀었어요');if($('modal').classList.contains('on'))showSettings();
}

/* 잠금 화면 */
function lockNow(){
  if(LOCKED||!lockOn())return;
  LOCKED=true;
  const a=document.activeElement;if(a&&a.blur)a.blur();
  try{closePop();closeSearch()}catch(e){}
  document.body.classList.add('locked');
  const inp=pwIn('작품 암호','lkin','암호');
  const msg=h('div',{class:'lkmsg'});
  const go=async()=>{
    if(!lockOn()||await pwTry(inp.value))return unlock();
    msg.textContent='암호가 맞지 않아요';inp.value='';inp.focus();ov.classList.remove('shake');void ov.offsetWidth;ov.classList.add('shake');
  };
  inp.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();go()}});
  const others=Repo.novels&&LIB?LIB.novels.filter(n=>!n.archived&&n.id!==LIB.current):[];
  const ov=h('div',{id:'lock',role:'dialog','aria-modal':'true','aria-label':'작품 잠김'},
    h('div',{class:'lkbox'},h('div',{class:'lkic'},'🔒'),h('b',{class:'lkname'},workName()),h('div',{class:'muted'},'잠긴 작품이에요. 암호를 넣어 주세요.'),
      h('div',{class:'lkrow'},inp,h('button',{class:'on',onclick:go},'열기')),msg,
      others.length?h('button',{class:'quiet lkother','data-pop':'1',onclick:e=>popMenu(e.currentTarget,[{title:'다른 작품 열기'},...others.sort((x,y)=>(y.updated||0)-(x.updated||0)).slice(0,12).map(n=>({label:n.name,sw:coverOf(n),fn:()=>{unlock(true);switchNovel(n.id)}}))])},'다른 작품 열기 ▾'):null));
  document.getElementById('lock')?.remove();document.body.append(ov);
  setTimeout(()=>inp.focus(),30);
}
function unlock(quiet){
  LOCKED=false;document.body.classList.remove('locked');document.getElementById('lock')?.remove();
  if(!quiet)renderAll();
}
function lockCheck(){if(lockOn())lockNow();else if(LOCKED)unlock(true)}      // 작품을 열 때 · 앱을 켤 때
// 잠긴 동안: 잠금 화면 밖으로 가는 키(⌘N · ⌘Z · 검색 …)는 막음
document.addEventListener('keydown',e=>{
  if(!LOCKED)return;const t=e.target,inLock=t&&t.closest&&t.closest('#lock,.pop');
  if(inLock&&!(e.metaKey||e.ctrlKey||e.altKey)&&e.key!=='Escape')return;      // 암호 칸에 글자 · Enter · Tab
  e.stopImmediatePropagation();      // 앱 단축키로는 안 넘김
  if(!(inLock&&(e.metaKey||e.ctrlKey)&&/^[acvx]$/i.test(e.key)))e.preventDefault();      // 암호 칸 안의 전체 선택 · 복사 · 붙여넣기 · 잘라내기는 그대로
},true);
// 최소화하면 잠금: 앱은 창이 최소화 · 숨김될 때 (main.js) · 웹 · 폰은 다른 탭 · 앱으로 넘어갈 때
if(window.appShell&&appShell.onHide)appShell.onHide(lockNow);
else document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')lockNow()});
