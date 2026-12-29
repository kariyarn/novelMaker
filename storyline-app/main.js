const {app,BrowserWindow,shell,Menu,Tray,nativeImage,ipcMain,globalShortcut,safeStorage,screen,net,nativeTheme,dialog}=require('electron');
const path=require('path'),fs=require('fs'),os=require('os');
const {create}=require('./store');
const {createSyncEngine,SyncError}=require('./storage/syncCore');
const {createCloud}=require('./storage/cloud');
const crypto=require('crypto');
const sha1=t=>crypto.createHash('sha1').update(String(t),'utf8').digest('hex');      // storage/sha1.js 와 같은 값 · Node 기본 기능이라 20배쯤 빠름 (큰 작품을 올릴 때 화면이 멈추지 않게)
const {tooNewData}=require('./storage/dataVersion');
const {atomicWrite}=require('./storage/files');
const {createUpdater}=require('./updater');
const {createClaudeLink}=require('./claudeLink');
const {createFreewriteLink}=require('./freewriteLink');
const {createTerminalLink,UPLOAD_ARG}=require('./terminalLink');
const {setLogDir,logDir,logError}=require('./storage/log');
const isMac=process.platform==='darwin',isWin=process.platform==='win32';
const glassNote=process.platform!=='win32';      // Windows: 투명 창에 창 투명도(setOpacity)를 겹치면 창이 통째로 안 보여서, 불투명 창으로
const NOTE_KEY='CommandOrControl+Alt+N';      // 포스트잇 꺼내기 · 숨기기 (앱이 뒤에 있어도)
const NOTE_ARG='--note';      // 작업 표시줄 우클릭 → 포스트잇 모드로 바로 열기
const UPLOAD=process.argv.includes(UPLOAD_ARG);      // 창 없이 터미널 메모만 클라우드로 올리고 끝남 (terminalLink.js)
let store,cloud,cloudSync,updater,claude,terminal,win=null,noteWin=null,tray=null,quitting=false;
const userFile=n=>path.join(app.getPath('userData'),n);
const readJson=(p,d)=>{try{return JSON.parse(fs.readFileSync(p,'utf8'))}catch(e){return d}};
const logErr=where=>e=>logError(where,e);      // .catch(logErr('어디서')) 로 실패를 오류 기록에 남김
const writeJson=(p,o)=>{try{atomicWrite(p,JSON.stringify(o,null,1))}catch(e){logError('설정 저장 '+path.basename(p),e)}};
const run=js=>{const w=BrowserWindow.getFocusedWindow();if(w&&w===win)w.webContents.executeJavaScript(js).catch(logErr('메뉴 명령 '+js))};
const openSafe=url=>{try{const u=new URL(url);if(u.protocol==='https:'||u.protocol==='mailto:')return shell.openExternal(u.href)}catch(e){}logError('바깥 주소 열기 막음',String(url).slice(0,200))};      // 웹 · 메일 주소만 바깥 브라우저로 (file: · 프로그램 실행 주소는 안 엶)
// 모든 창 공통: 앱 화면이 다른 페이지로 넘어가지 않게 (파일을 창에 떨어뜨리거나 링크를 눌러도) · 새 창은 안 띄우고 웹 주소만 브라우저로
app.on('web-contents-created',(e,wc)=>{
  wc.on('will-navigate',ev=>ev.preventDefault());
  wc.setWindowOpenHandler(({url})=>{openSafe(url);return {action:'deny'}});
});
const callMain=js=>win&&!win.isDestroyed()?win.webContents.executeJavaScript(js):Promise.resolve(null);      // 큰 창의 화면 코드에 일을 맡김

/* 큰 창의 크기 · 자리 · 최대화를 기억 (이 컴퓨터에만). 모니터를 빼거나 바꿔서 화면 밖이면 기본 크기로 */
const WIN_STATE=()=>userFile('window.json');
function savedWindow(){
  const s=readJson(WIN_STATE(),null),b=s&&s.bounds;
  if(!b||!(b.width>=1100&&b.height>=600))return null;
  const onScreen=screen.getAllDisplays().some(({workArea:a})=>b.x<a.x+a.width-80&&b.x+b.width>a.x+80&&b.y<a.y+a.height-40&&b.y>=a.y-10);      // 제목 줄이 어느 화면 안에 있어야 (잡고 옮길 수 있게)
  return onScreen?s:null;
}
function keepWindowState(w){
  let t=0;
  const save=()=>{if(w.isDestroyed()||w.isMinimized()||w.isFullScreen())return;writeJson(WIN_STATE(),{bounds:w.getNormalBounds(),max:w.isMaximized()})};
  const soon=()=>{clearTimeout(t);t=setTimeout(save,500)};
  for(const ev of ['resize','move','maximize','unmaximize'])w.on(ev,soon);
  w.on('close',()=>{clearTimeout(t);save()});
}

function createWindow({hidden=false}={}){
  const st=savedWindow();
  win=new BrowserWindow({...(st?st.bounds:{width:1400,height:900}),minWidth:1100,minHeight:600,title:'캐릭터 스토리라인',show:!hidden,backgroundColor:nativeTheme.shouldUseDarkColors?'#1c1c1e':'#f3f3f2',      // 화면이 그려지기 전 하얗게 번쩍이지 않게
    
    autoHideMenuBar:!isMac,webPreferences:{contextIsolation:true,sandbox:true,spellcheck:false,backgroundThrottling:false,preload:path.join(__dirname,'preload.js')}});
  if(st&&st.max){if(hidden)win.once('show',()=>win.maximize());else win.maximize()}
  keepWindowState(win);
  win.loadFile(path.join(__dirname,'index.html'));
  win.webContents.once('did-finish-load',()=>{setTimeout(()=>runPush().then(()=>runCheck()),1500);global.appUpdate&&global.appUpdate.ok()});      // 화면이 떴으니 새 앱 코드는 정상 (launcher.js) · 지난번에 못 올린 것 올리고 새 내용 확인
  win.on('focus',()=>{if(Date.now()-lastCheck>10*1000)runCheck()});      // 다른 컴퓨터에서 쓰다 왔을 때: 확인하고 바로 받음
  win.webContents.on('render-process-gone',(e,d)=>logError('큰 창 화면이 멈춤',d&&d.reason));
  for(const ev of ['minimize','hide'])win.on(ev,()=>{if(win&&!win.isDestroyed())win.webContents.send('win:hidden')});      // 잠긴 작품: 최소화했다 돌아오면 암호 (src/features/lock.js)
  win.on('closed',()=>{win=null;app.quit()});      // 큰 창을 닫으면 끔 (숨은 포스트잇 창이 남아 있어도)
}

/* ---------- 클라우드 동기화 (Supabase) ---------- */
// 로그인 정보는 OS 열쇠고리로 암호화해서 cloud-session.json 에 · 기기 이름은 cloud.json 에
const CLOUD_SESS=()=>userFile('cloud-session.json'),CLOUD_CFG=()=>userFile('cloud.json');
const cloudSession={
  read(){const c=readJson(CLOUD_SESS(),null);if(!c||!c.data)return null;
    try{return JSON.parse(c.enc?safeStorage.decryptString(Buffer.from(c.data,'base64')):c.data)}catch(e){logError('클라우드 로그인 정보 풀기',e);return null}},
  write(s){
    if(!s){try{fs.rmSync(CLOUD_SESS(),{force:true})}catch(e){logError('클라우드 로그아웃',e)}return}
    const t=JSON.stringify(s),enc=safeStorage.isEncryptionAvailable();
    writeJson(CLOUD_SESS(),{enc,data:enc?safeStorage.encryptString(t).toString('base64'):t});
  },
};
const cloudDevice=()=>(readJson(CLOUD_CFG(),{}).device||'').trim()||os.hostname();
// 맞춘 작품 글의 사본 (양쪽에서 고쳤을 때 합치기 기준): 서버는 마지막 글만 가지고 있어서 기기에 남김
const BASE_DIR=()=>userFile('cloud-base'),baseFile=rel=>path.join(BASE_DIR(),encodeURIComponent(rel)+'.json');
const cloudBases={
  get:(rel,s)=>{const b=readJson(baseFile(rel),null);return b&&b.sha===s?b.text:null},
  set:(rel,s,text)=>{const b=readJson(baseFile(rel),null);if(!b||b.sha!==s)writeJson(baseFile(rel),{sha:s,text})},
};
const cloudOn=()=>!!(cloud&&cloud.user());
const eng=()=>cloudSync;
const syncOn=cloudOn;
let syncTimer=0;
async function runSync({notify=true}={}){
  clearTimeout(syncTimer);syncTimer=0;
  if(!syncOn())return {ok:false,skipped:true,error:'동기화 설정이 없어요'};
  await callMain('typeof flushForSync==="function"&&flushForSync()').catch(logErr('동기화 전 저장'));      // 쓰던 걸 먼저 파일로
  const r=await eng().sync();
  if(!r.ok&&!r.skipped)logError('동기화: 받기',r.error);
  if(notify)callMain(`typeof onSyncResult==="function"&&onSyncResult(${JSON.stringify(r)})`).catch(logErr('동기화 결과 알리기'));
  if(noteWin&&noteWin.isVisible())noteWin.webContents.send('note:shown');
  return r;
}
// 평소: 고친 걸 올리고, 다른 기기에서 고친 건 runCheck 가 확인해서 받음
async function runPush(){
  clearTimeout(syncTimer);syncTimer=0;syncFirst=0;
  if(!syncOn())return {ok:false,skipped:true};
  await callMain('typeof flushForSync==="function"&&flushForSync()').catch(logErr('동기화 전 저장'));
  const r=await eng().push();
  if(!r.ok&&!r.skipped)logError('동기화: 올리기',r.error);
  callMain(`typeof onSyncPush==="function"&&onSyncPush(${JSON.stringify(r)})`).catch(logErr('동기화 결과 알리기'));
  if(r.ok&&r.blocked&&r.blocked.length)runCheck();      // 다른 기기가 먼저 고친 작품이 있어서 못 올림: 받아서 합침
  return r;
}
let lastCheck=0;
async function runCheck(){
  if(!syncOn())return {ok:false,skipped:true};
  lastCheck=Date.now();
  const r=await eng().check();
  const memos=()=>{if(r.ok&&terminal)terminal.take()};      // 터미널 메모: 다른 기기 글을 먼저 받은 뒤에 (이미 카드로 들어와 있으면 또 넣지 않게)
  if(r.ok)takeClaudeInbox();      // 확인이 된 뒤에 (로그인이 풀렸으면 확인 쪽이 먼저 알림)
  if(!r.ok&&!r.skipped)logError('동기화: 확인',r.error);
  // 다른 기기에서 고친 게 있으면 바로 받음 (글을 쓰는 중이면 알림만 · 잠시 뒤 다시)
  if(r.ok&&(r.pending&&r.pending.length||r.fonts&&r.fonts.length)&&await callMain('typeof syncIdle!=="function"||syncIdle()').catch(()=>true))return runSync().finally(memos);
  memos();
  callMain(`typeof onSyncCheck==="function"&&onSyncCheck(${JSON.stringify(r)})`).catch(logErr('동기화 결과 알리기'));
  return r;
}
// claude.ai 커넥터로 들어온 제안(서버 제안함)을 받아(서버에서는 지워짐) 이 기기 제안함 파일로 → claudeLink.js 가 화면에 넣음 (넣을 때까지 파일에 남음)
let claudeTaking=false;
async function takeClaudeInbox(){
  if(claudeTaking||!claude||!cloud||!cloud.user())return;claudeTaking=true;
  try{const cur=store.library().current;if(cur)claude.addRemote(await cloud.inbox.take(cur))}      // 지금 연 작품 것만 (다른 작품 것은 서버에 두면 그 작품을 여는 기기가 받음)
  catch(e){logError('Claude 제안 받기 (서버)',e)}
  finally{claudeTaking=false}
}
let syncFirst=0;
const syncSoon=()=>{if(!syncOn())return;clearTimeout(syncTimer);if(!syncFirst)syncFirst=Date.now();      // 마지막으로 고친 뒤 5초쯤 지나면 올림 (쉬지 않고 써도 1분에 한 번은)
  syncTimer=setTimeout(()=>{syncFirst=0;runPush()},Date.now()-syncFirst>60*1000?0:5*1000)};

/* ---------- 앱 자동 업데이트: 새 앱 코드를 받아 두고, 다시 켜면 적용 (updater.js · launcher.js) ---------- */
let updNotified=0;
async function checkUpdate({notify=true}={}){
  const r=await updater.check();
  if(r.error&&!r.dev)logError('앱 업데이트',r.error);
  if(notify&&(r.ready||r.needInstaller)){const k=r.ready||-r.latest;if(k!==updNotified){updNotified=k;callMain(`typeof onAppUpdate==="function"&&onAppUpdate(${JSON.stringify(r)})`).catch(logErr('업데이트 알리기'))}}
  return r;
}

/* ---------- 포스트잇 창 (몰래 쓰기): 테두리 · 작업 표시줄 아이콘 없이 작은 창 하나 ---------- */
const NOTE=()=>userFile('note.json');
let note=null;
const loadNote=()=>note||(note=readJson(NOTE(),{opacity:1,onTop:true,bounds:null}));
function setMode(m){loadNote();if(note.mode!==m){note.mode=m;writeJson(NOTE(),note)}}      // 마지막에 쓴 모드 (다음에 켤 때 그 모드로)
function createNote(){
  loadNote();
  const wa=screen.getPrimaryDisplay().workArea,w=400,h=300;
  const onScreen=r=>r&&screen.getAllDisplays().some(({workArea:a})=>r.x<a.x+a.width-60&&r.x+r.width>a.x+60&&r.y<a.y+a.height-30&&r.y+r.height>a.y+30);      // 모니터를 빼거나 바꿨으면 기본 자리로
  const b=onScreen(note.bounds)?note.bounds:{x:wa.x+wa.width-w-24,y:wa.y+wa.height-h-24,width:w,height:h};
  noteWin=new BrowserWindow({...b,minWidth:220,minHeight:150,frame:false,transparent:glassNote,hasShadow:false,resizable:true,
    backgroundColor:glassNote?'#00000000':nativeTheme.shouldUseDarkColors?'#161618':'#ffffff',
    skipTaskbar:!isWin,alwaysOnTop:note.onTop!==false,show:false,title:'메모',fullscreenable:false,maximizable:false,minimizable:isWin,      // Windows: Alt+Tab 에 보이게 (숨기기는 최소화)
    webPreferences:{contextIsolation:true,sandbox:true,spellcheck:false,preload:path.join(__dirname,'note','preload.js')}});
  noteWin.setOpacity(note.opacity||1);
  if(isMac)noteWin.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true});
  noteWin.loadFile(path.join(__dirname,'note','note.html'));
  let bt=0;const keep=()=>{clearTimeout(bt);bt=setTimeout(()=>{if(noteWin){note.bounds=noteWin.getBounds();writeJson(NOTE(),note)}},400)};
  noteWin.on('moved',keep);noteWin.on('resized',keep);
  if(isWin)noteWin.on('restore',()=>{if(noteWin)noteWin.setOpacity(note.opacity||1)});      // Alt+Tab · 작업 표시줄 · 단축키로 다시 꺼내면 원래 투명도로
  noteWin.on('close',e=>{if(!quitting){e.preventDefault();hideNote()}});
  noteWin.on('closed',()=>{noteWin=null});
  noteWin.webContents.on('render-process-gone',()=>{const w=noteWin;noteWin=null;w&&w.destroy();openMain()});      // 포스트잇 창이 죽으면 큰 창으로 돌아옴
}
function showNote(){
  if(win&&win.webContents.isLoading()){win.webContents.once('did-finish-load',showNote);return}      // 포스트잇은 큰 창의 작품 데이터를 빌려 씀
  if(!noteWin)createNote();
  setMode('note');
  const show=()=>{
    if(noteWin.isMinimized())noteWin.restore();
    if(isWin)noteWin.setOpacity(note.opacity||1);
    noteWin.show();noteWin.focus();noteWin.webContents.send('note:shown');
    if(win&&win.isVisible())win.hide();      // 포스트잇이 뜬 뒤에 큰 창을 치움 (안 뜨면 큰 창이 그대로 남게)
  };
  if(noteWin.webContents.isLoading())noteWin.webContents.once('did-finish-load',show);else show();
}
function hideNote(){
  if(!noteWin)return;noteWin.webContents.send('note:flush');
  if(isWin){noteWin.setOpacity(0);noteWin.minimize();return}      // Windows: 숨겨도 Alt+Tab · 작업 표시줄에서 다시 꺼낼 수 있게 최소화 (먼저 투명하게 해서 줄어드는 애니메이션 없이 바로 사라짐)
  noteWin.hide();
  if(isMac&&!(win&&win.isVisible()))app.hide();      // 맥: 앞에 있던 다른 앱으로 바로 돌아감
}
function toggleNote(){
  if(noteWin&&noteWin.isVisible()&&!noteWin.isMinimized()){if(noteWin.isFocused())hideNote();else noteWin.focus()}
  else showNote();
}
function openMain(){
  if(noteWin&&noteWin.isVisible()){noteWin.webContents.send('note:flush');noteWin.hide()}
  setMode('main');
  if(!win)createWindow();win.show();win.focus();
}

/* 메모만 올리기: 로그인 정보는 앱만 풀 수 있어서(OS 열쇠고리) 터미널이 앱을 창 없이 켬 · 앱이 이미 켜져 있으면 그 앱이 올리니 바로 끝남 */
let uploadMore=false,uploadThen=null;
async function uploadOnly(){
  setLogDir(userFile('logs'));
  try{
    cloud=createCloud(cloudOpts());
    const T=createTerminalLink({userData:app.getPath('userData'),store:{dirs:{}},callMain,logError,openPath:null,cloud});
    do{uploadMore=false;await T.upload()}while(uploadMore&&!uploadThen)      // 올리는 사이에 또 저장했으면 한 번 더
  }catch(e){logError('터미널 메모 올리기',e)}
  if(uploadThen)app.relaunch({args:uploadThen});      // 그사이 사용자가 앱을 켰음: 이번에는 창으로
  app.exit(0);
}
if(UPLOAD){
  const c=userFile('app-update/current.json'),o=global.appUpdate&&global.appUpdate.dir&&readJson(c,null);      // launcher.js 가 '켜 봤지만 화면이 안 뜸'으로 세지 않게 되돌림 (세 번이면 설치본으로 돌아감)
  if(o&&o.tries){o.tries--;writeJson(c,o)}
  if(isMac)app.dock.hide();
}
const cloudOpts=()=>({...(process.env.STORYLINE_CLOUD_URL?{url:process.env.STORYLINE_CLOUD_URL}:{}),fetch:(u,o)=>net.fetch(u,o),session:cloudSession,device:cloudDevice,sha:sha1,SyncError});      // STORYLINE_CLOUD_URL: 테스트용 가짜 서버

const gotLock=app.requestSingleInstanceLock();
if(!gotLock)UPLOAD?app.exit(0):app.quit();      // 두 번 실행하면 이미 켜진 창을 보여 줌
const noteMode=()=>loadNote().mode==='note';
app.on('second-instance',(e,argv)=>{
  const up=argv.includes(UPLOAD_ARG);
  if(UPLOAD){if(up)uploadMore=true;else uploadThen=[...process.argv.slice(1).filter(a=>a!==UPLOAD_ARG),...(argv.includes(NOTE_ARG)?[NOTE_ARG]:[])];return}
  if(up)return;      // 켜져 있는 앱은 대기함을 스스로 보고 있음: 창을 앞으로 꺼내지 않음
  argv.includes(NOTE_ARG)||(noteMode()&&!(win&&win.isVisible()))?showNote():openMain();
});
app.setName('캐릭터 스토리라인');
if(!isMac)app.setAppUserModelId('local.character.storyline');
app.whenReady().then(()=>{
  if(UPLOAD)return gotLock?uploadOnly():undefined;
  setLogDir(userFile('logs'));
  store=create(app.getPath('userData'));
  for(const f of ['sync-config.json','sync-state.json'])try{fs.rmSync(userFile(f),{force:true})}catch(e){}      // 없앤 GitHub 동기화가 남긴 설정 · 토큰 (2026-12)
  cloud=createCloud(cloudOpts());
  cloudSync=createSyncEngine({store,backend:cloud.backend,state:{read:()=>readJson(userFile('cloud-state.json'),{}),write:st=>writeJson(userFile('cloud-state.json'),st)},bases:cloudBases,log:logError,tooNewData});
  // 글이 정말 바뀐 저장만 올리기를 예약. 올리기 직전에 쓰던 걸 파일로 내리는 저장(flushForSync)은 같은 글이라 건너뜀
  //   (안 그러면 저장 → 5초 뒤 올리기 → 또 저장 → … 이 끝없이 돌아서 가만히 있어도 5초마다 작품 전체를 다시 저장함)
  const lastSaved=new Map();
  const saved=(k,t,r)=>{if(r&&r.ok&&(r.merged||lastSaved.get(k)!==t)){lastSaved.set(k,t);syncSoon()}return r};
  ipcMain.on('store:load',(e,k)=>{e.returnValue=store.load(k)});
  ipcMain.on('store:save',(e,k,t)=>{e.returnValue=saved(k,t,store.save(k,t))});
  ipcMain.handle('store:saveAsync',(e,k,t)=>saved(k,t,store.save(k,t)));
  ipcMain.on('store:info',e=>{e.returnValue=store.dirs});
  ipcMain.on('store:backups',e=>{e.returnValue=store.listBackups()});
  ipcMain.on('store:readBackup',(e,n)=>{e.returnValue=store.readBackup(n)});
  ipcMain.on('store:forceBackup',(e,t)=>{e.returnValue=store.forceBackup(t)});
  ipcMain.on('store:openDir',(e,w)=>{if(w==='logs')fs.mkdirSync(logDir(),{recursive:true});shell.openPath(w==='logs'?logDir():w==='backups'?store.backupsDir():store.dirs.main);e.returnValue=true});
  ipcMain.on('app:log',(e,where,msg)=>logError('화면: '+String(where),String(msg)));      // 화면 코드의 오류도 같은 기록에
  ipcMain.on('store:library',e=>{e.returnValue=store.library()});
  ipcMain.on('store:createNovel',(e,n)=>{e.returnValue=store.createNovel(n);syncSoon()});
  ipcMain.on('store:openNovel',(e,id)=>{e.returnValue=store.openNovel(id);setTimeout(()=>{if(terminal)terminal.take()},1500)});      // 연 작품의 터미널 메모를 바로 받음
  ipcMain.on('store:renameNovel',(e,id,n)=>{e.returnValue=store.renameNovel(id,n);syncSoon()});
  ipcMain.on('store:duplicateNovel',(e,id,n)=>{e.returnValue=store.duplicateNovel(id,n);syncSoon()});
  ipcMain.on('store:setNovelMeta',(e,id,patch)=>{e.returnValue=store.setNovelMeta(id,patch);syncSoon()});
  ipcMain.on('store:archiveNovel',(e,id)=>{e.returnValue=store.archiveNovel(id);syncSoon()});
  ipcMain.on('store:restoreNovel',(e,id)=>{e.returnValue=store.restoreNovel(id);syncSoon()});
  ipcMain.on('store:deleteNovel',(e,id)=>{e.returnValue=store.deleteNovel(id);syncSoon()});
  ipcMain.on('store:loadPrefs',e=>{e.returnValue=store.loadPrefs()});
  ipcMain.on('store:savePrefs',(e,t)=>{e.returnValue=store.savePrefs(t)});
  ipcMain.handle('store:savePrefsAsync',(e,t)=>store.savePrefs(t));
  // 올린 글꼴: 목록은 바로 · 파일은 크니까 기다리지 않게 (글꼴을 올리거나 지우면 다른 기기로 올림)
  ipcMain.on('store:fonts',e=>{e.returnValue=store.fontList()});
  ipcMain.handle('store:fontRead',(e,id)=>store.fontRead(String(id)));
  ipcMain.handle('store:fontAdd',(e,id,text)=>{const ok=store.fontWrite(String(id),String(text));if(ok)syncSoon();return ok});
  ipcMain.on('store:fontRemove',(e,id)=>{e.returnValue=store.fontRemove(String(id))});
  // 리포트 · 사용 기록 (앱 개선용): 리포트는 바로 올리고, 사용 기록은 다음 동기화에 같이
  ipcMain.on('store:fbIds',e=>{e.returnValue=store.feedbackIds()});
  ipcMain.on('store:fbRead',(e,id)=>{e.returnValue=store.feedbackRead(String(id))});
  ipcMain.on('store:fbWrite',(e,id,text)=>{const ok=store.feedbackWrite(String(id),String(text));if(ok&&!String(id).startsWith('u-'))syncSoon();e.returnValue=ok});
  ipcMain.handle('app:capture',async()=>{try{return win&&!win.isDestroyed()?(await win.webContents.capturePage()).toDataURL():null}catch(e){logError('화면 찍기',e);return null}});
  /* 동기화 */
  ipcMain.on('sync:cloudInfo',e=>{const u=cloud.user();e.returnValue={user:u,last:u?cloudSync.lastSync():0,device:readJson(CLOUD_CFG(),{}).device||'',host:os.hostname(),secure:safeStorage.isEncryptionAvailable()}});
  ipcMain.handle('sync:cloudSignIn',async(e,email,pw,device)=>{
    writeJson(CLOUD_CFG(),{device:String(device||'').trim()});
    const r=await cloud.signIn(email,pw);if(!r.ok)return r;
    const s=await runSync({notify:false});      // 로그인하자마자 맞춤: 서버가 비었으면 이 기기 작품을 올리고, 있으면 받아서 합침
    return {...s,ok:s.ok,signedIn:true};
  });
  ipcMain.handle('sync:cloudSignOut',async()=>{await cloud.signOut();cloudSync.reset();try{fs.rmSync(BASE_DIR(),{recursive:true,force:true})}catch(e){}return {ok:true}});
  // 서버 백업 (작품 글의 지난 버전): 실패해도 화면이 멈추지 않게 {ok, …} 로 돌려줌
  const wrap=fn=>async(...a)=>{try{return {ok:true,value:await fn(...a)}}catch(e){return {ok:false,error:e.message||String(e)}}};
  ipcMain.handle('sync:backupList',wrap((e,rel)=>cloud.backups.list(rel)));
  ipcMain.handle('sync:backupRead',wrap((e,id)=>cloud.backups.read(id)));
  ipcMain.handle('sync:backupKeep',wrap((e,rel)=>cloud.backups.keep(rel)));
  ipcMain.on('sync:setDevice',(e,d)=>{writeJson(CLOUD_CFG(),{device:String(d||'').trim()});e.returnValue=true});
  ipcMain.handle('sync:now',()=>runSync({notify:false}));      // 받기 (+ 올리기)
  ipcMain.handle('sync:check',()=>runCheck());
  ipcMain.on('sync:dismiss',(e,sig)=>{eng().dismiss(sig);e.returnValue=true});
  // 클라우드: 앱 창(큰 창 · 포스트잇)을 보고 있으면 1분마다, 안 보고 있으면 5분마다 (창으로 돌아오면 바로 확인)
  //   다른 기기에서 쓰는 동안 뒤에 켜 둔 앱이 1분마다 작품을 통째로 받으면 서버 전송량(무료 등급 한도)이 금방 쌓여서
  const appActive=()=>!!BrowserWindow.getFocusedWindow();
  setInterval(()=>{const gap=cloudOn()&&appActive()?0:5*60*1000-5000;if(Date.now()-lastCheck>gap)runCheck()},60*1000);
  /* Claude 연결: Claude 데스크톱 등록 · 제안함 (claudeLink.js · mcp/) */
  claude=createClaudeLink({app,store,callMain,logError,isReady:()=>!!(win&&!win.isDestroyed()&&!win.webContents.isLoading())});
  claude.start();
  ipcMain.on('claude:status',e=>{e.returnValue=claude.status()});
  ipcMain.handle('claude:connect',()=>claude.connect());
  ipcMain.handle('claude:disconnect',()=>claude.disconnect());
  ipcMain.handle('claude:codeCommand',()=>{try{return {ok:true,value:claude.codeCommand()}}catch(e){return {ok:false,error:e.message}}});
  ipcMain.handle('claude:openClaude',()=>shell.openExternal('claude://').then(()=>true,()=>false));      // Claude 데스크톱 앱 열기 (없으면 false)
  /* 프리라이트 연결: 구글 드라이브 Postbox 폴더의 글 → 카드 (freewriteLink.js) */
  const freewrite=createFreewriteLink({file:userFile('freewrite.json'),store,callMain,logError,isReady:()=>!!(win&&!win.isDestroyed()&&!win.webContents.isLoading())});
  freewrite.start(+process.env.STORYLINE_FREEWRITE_MS||20000);      // 환경 변수는 시험용 (확인 간격)
  ipcMain.on('freewrite:status',e=>{e.returnValue=freewrite.status()});
  ipcMain.handle('freewrite:connect',()=>freewrite.connect());
  ipcMain.handle('freewrite:disconnect',()=>freewrite.disconnect());
  ipcMain.handle('freewrite:setFolder',(e,f,to)=>freewrite.setFolder(String(f),to));
  ipcMain.handle('freewrite:inbox',()=>freewrite.inbox());
  ipcMain.handle('freewrite:decide',(e,what,L)=>freewrite.decide(what,L));
  ipcMain.on('freewrite:kinds',(e,id)=>{let k=[];try{const o=JSON.parse(store.syncRead('works/'+String(id)+'/storyline.json')||'{}');k=(o.kinds||[]).map(x=>({id:x.id,name:x.name}))}catch(err){logError('프리라이트: 분류 읽기',err)}e.returnValue=k});      // 열지 않은 작품의 카드 분류
  ipcMain.handle('freewrite:choose',async()=>{
    const r=await dialog.showOpenDialog(win,{title:'Postbox 폴더 고르기',message:'A · B · C 폴더가 들어 있는 Postbox 폴더를 골라 주세요',buttonLabel:'이 폴더로',properties:['openDirectory']});
    return r.canceled||!r.filePaths[0]?{ok:false}:freewrite.setDir(r.filePaths[0]);
  });
  /* 터미널 모드: 터미널에서 쓴 메모 → 카드 (terminalLink.js · terminal/memo.js) */
  terminal=createTerminalLink({cloud,appArgs:process.defaultApp?[path.resolve(process.argv[1])]:[],userData:app.getPath('userData'),store,callMain,logError,openPath:p=>shell.openPath(p),isReady:()=>!!(win&&!win.isDestroyed()&&!win.webContents.isLoading())});
  terminal.start();
  ipcMain.handle('terminal:open',()=>terminal.open());
  ipcMain.handle('terminal:command',()=>terminal.command());
  ipcMain.on('terminal:registered',e=>{e.returnValue=terminal.registered()});
  ipcMain.handle('terminal:register',(e,on)=>on?terminal.register():terminal.unregister());
  ipcMain.on('terminal:settings',e=>{e.returnValue=terminal.settings()});
  ipcMain.on('terminal:setSettings',(e,o)=>{try{e.returnValue=terminal.setSettings(o)}catch(err){logError('터미널 설정',err);e.returnValue=terminal.settings()}});
  /* 앱 업데이트 */
  const AU=global.appUpdate||{bundled:require('./package.json').version,running:require('./package.json').version,dir:null};      // launcher.js 없이 켰을 때(개발용)
  updater=createUpdater({fetch:(u,o)=>net.fetch(u,o),dir:userFile('app-update'),bundled:AU.bundled,running:AU.running,electron:process.versions.electron,keep:AU.dir});
  ipcMain.on('update:info',e=>{e.returnValue=updater.info()});
  ipcMain.on('update:beta',(e,on)=>{e.returnValue=updater.setBeta(on)});
  ipcMain.handle('update:check',()=>checkUpdate({notify:false}));
  ipcMain.handle('update:relaunch',()=>{app.relaunch();app.quit()});
  ipcMain.handle('update:openReleases',()=>openSafe(updater.info().releases));
  setTimeout(()=>checkUpdate(),20*1000);setInterval(()=>checkUpdate(),6*60*60*1000);      // 켜고 잠시 뒤 · 6시간마다
  /* 포스트잇 창 */
  ipcMain.handle('note:init',async()=>({...(await callMain('({kinds:noteBridge.kinds(),defaultKind:noteBridge.defaultKind(),list:noteBridge.list(100),works:noteBridge.works()})')),opacity:note.opacity||1,onTop:note.onTop!==false,fontSize:note.fontSize||15,isMac,glass:glassNote}));
  ipcMain.handle('note:list',()=>callMain('noteBridge.list(100)'));
  ipcMain.handle('note:add',(e,t,k)=>callMain(`noteBridge.add(${JSON.stringify(String(t))},${JSON.stringify(k||null)})`));
  ipcMain.handle('note:update',(e,id,t,k)=>callMain(`noteBridge.update(${JSON.stringify(String(id))},${JSON.stringify(String(t))},${JSON.stringify(k||null)})`));
  ipcMain.handle('note:openWork',(e,id)=>callMain(`noteBridge.openWork(${JSON.stringify(String(id))})`));
  ipcMain.handle('note:opacity',(e,v)=>{v=Math.max(.15,Math.min(1,+v||1));note.opacity=v;noteWin&&noteWin.setOpacity(v);writeJson(NOTE(),note)});
  ipcMain.handle('note:onTop',(e,v)=>{note.onTop=!!v;noteWin&&noteWin.setAlwaysOnTop(!!v);writeJson(NOTE(),note)});
  ipcMain.handle('note:fontSize',(e,v)=>{note.fontSize=Math.max(11,Math.min(32,Math.round(+v)||15));writeJson(NOTE(),note)});
  ipcMain.handle('note:hide',()=>hideNote());
  ipcMain.handle('note:openMain',()=>openMain());
  ipcMain.handle('note:quit',()=>app.quit());
  ipcMain.on('note:moveTo',(e,x,y)=>{if(noteWin&&Number.isFinite(x)&&Number.isFinite(y))noteWin.setPosition(Math.round(x),Math.round(y))});
  ipcMain.on('shell:showNote',e=>{showNote();e.returnValue=true});
  if(!globalShortcut.register(NOTE_KEY,toggleNote))console.warn('포스트잇 단축키를 등록하지 못했어요:',NOTE_KEY);

  const openData={label:'저장 폴더 열기',click:()=>shell.openPath(store.dirs.main)};
  const openBak={label:'백업 폴더 열기 (현재 작품)',click:()=>shell.openPath(store.backupsDir())};
  const openLogs={label:'오류 기록 폴더 열기',click:()=>{fs.mkdirSync(logDir(),{recursive:true});shell.openPath(logDir())}};
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(isMac?[{role:'appMenu'}]:[]),
    {label:'파일',submenu:[{label:'작품 바꾸기…',accelerator:'CmdOrCtrl+O',registerAccelerator:false,click:()=>run('openWorkSwitch()')},{label:'작품 서재',click:()=>run('showShelf()')},{type:'separator'},openData,openBak,openLogs,{type:'separator'},{label:'다른 기기 내용 받기',click:()=>runSync()},{type:'separator'},isMac?{role:'close'}:{role:'quit',label:'끝내기'}]},
    {label:'편집',submenu:[
      {label:'되돌리기',accelerator:'CmdOrCtrl+Z',registerAccelerator:false,click:()=>run('undo()')},     // 메뉴 기본 동작이 앱의 되돌리기를 가로채지 않게 직접 연결
      {label:'다시 하기',accelerator:'Shift+CmdOrCtrl+Z',registerAccelerator:false,click:()=>run('redo()')},
      {type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]},
    {label:'보기',submenu:[{label:'포스트잇 모드',accelerator:NOTE_KEY,registerAccelerator:false,click:showNote},{type:'separator'},{role:'reload'},{role:'toggleDevTools'},{type:'separator'},{role:'togglefullscreen'}]},
    {role:'windowMenu'},
    {label:'도움말',submenu:[{label:'단축키 도움말',accelerator:'CmdOrCtrl+/',registerAccelerator:false,click:()=>run('showShortcuts()')},{label:'전체 검색',accelerator:'CmdOrCtrl+F',registerAccelerator:false,click:()=>run('openSearch()')}]}]));
  const startNote=process.argv.includes(NOTE_ARG)||noteMode();      // 포스트잇 모드에서 끝냈으면 포스트잇으로, 큰 창에서 끝냈으면 큰 창으로
  createWindow({hidden:startNote});if(startNote)showNote();
  if(!isMac){
    if(process.platform==='win32')app.setUserTasks([{program:process.execPath,arguments:NOTE_ARG,iconPath:process.execPath,iconIndex:0,title:'포스트잇 모드로 열기',description:'큰 창 없이 포스트잇만 띄워요'}]);
    // 알림 영역 아이콘: 포스트잇을 숨기면 작업 표시줄에 아무것도 안 남아서, 여기서 다시 꺼냄
    tray=new Tray(nativeImage.createFromPath(path.join(__dirname,'build','icon.png')).resize({width:16,height:16}));
    tray.setToolTip('캐릭터 스토리라인');
    tray.setContextMenu(Menu.buildFromTemplate([{label:'포스트잇 열기',click:showNote},{label:'큰 창 열기',click:openMain},{type:'separator'},{label:'끝내기',click:()=>app.quit()}]));
    tray.on('click',toggleNote);
  }else app.dock.setMenu(Menu.buildFromTemplate([{label:'포스트잇 모드',click:showNote}]));
  app.on('activate',()=>{if(!win)createWindow();else if(!(noteWin&&noteWin.isVisible())){noteMode()?showNote():win.show()}});
});
// 끌 때: 포스트잇에 쓰던 글을 먼저 저장하고(최대 2초), 마지막으로 한 번 올리고 끔 (최대 6초)
let finalSynced=false,noteFlushed=false;
app.on('before-quit',e=>{
  quitting=true;
  if(!noteFlushed&&noteWin&&!noteWin.webContents.isLoading()){
    e.preventDefault();noteFlushed=true;
    Promise.race([noteWin.webContents.executeJavaScript('flush()'),new Promise(r=>setTimeout(r,2000))]).catch(()=>{}).finally(()=>app.quit());
    return;
  }
  if(finalSynced||!syncOn()||!eng())return;
  e.preventDefault();finalSynced=true;
  Promise.race([runPush(),new Promise(r=>setTimeout(r,6000))]).finally(()=>app.quit());      // 올리기만 (끄는 중에 받아서 바꾸지 않음)
});
app.on('will-quit',()=>globalShortcut.unregisterAll());
app.on('window-all-closed',()=>app.quit());
