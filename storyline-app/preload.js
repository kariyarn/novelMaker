const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('nativeStore',{
  load:k=>ipcRenderer.sendSync('store:load',k),
  save:(k,t)=>ipcRenderer.sendSync('store:save',k,t),
  saveAsync:(k,t)=>ipcRenderer.invoke('store:saveAsync',k,t),      // 평소 저장: 화면을 멈추지 않음 (순서는 그대로 지켜짐)
  info:()=>ipcRenderer.sendSync('store:info'),
  backups:()=>ipcRenderer.sendSync('store:backups'),
  readBackup:n=>ipcRenderer.sendSync('store:readBackup',n),
  forceBackup:t=>ipcRenderer.sendSync('store:forceBackup',t),
  openDir:w=>ipcRenderer.sendSync('store:openDir',w),
  library:()=>ipcRenderer.sendSync('store:library'),
  createNovel:n=>ipcRenderer.sendSync('store:createNovel',n),
  openNovel:id=>ipcRenderer.sendSync('store:openNovel',id),
  renameNovel:(id,n)=>ipcRenderer.sendSync('store:renameNovel',id,n),
  duplicateNovel:(id,n)=>ipcRenderer.sendSync('store:duplicateNovel',id,n),
  archiveNovel:id=>ipcRenderer.sendSync('store:archiveNovel',id),
  setNovelMeta:(id,patch)=>ipcRenderer.sendSync('store:setNovelMeta',id,patch),
  restoreNovel:id=>ipcRenderer.sendSync('store:restoreNovel',id),
  deleteNovel:id=>ipcRenderer.sendSync('store:deleteNovel',id),
  loadPrefs:()=>ipcRenderer.sendSync('store:loadPrefs'),
  savePrefs:t=>ipcRenderer.sendSync('store:savePrefs',t),
  savePrefsAsync:t=>ipcRenderer.invoke('store:savePrefsAsync',t),
  fonts:()=>ipcRenderer.sendSync('store:fonts'),      // 올린 글꼴 목록 [{id, name, size}]
  fontRead:id=>ipcRenderer.invoke('store:fontRead',id),      // → '{"name","data"(base64)}' 또는 null
  fontAdd:(id,text)=>ipcRenderer.invoke('store:fontAdd',id,text),
  fontRemove:id=>ipcRenderer.sendSync('store:fontRemove',id),
});
// 저장 말고 앱 쪽 기능: GitHub 동기화 · 포스트잇 창
contextBridge.exposeInMainWorld('appShell',{
  sync:{
    getConfig:()=>ipcRenderer.sendSync('sync:getConfig'),      // {repo, branch, hasToken, last, secure} 또는 null
    setConfig:c=>ipcRenderer.sendSync('sync:setConfig',c),     // null 이면 연결 끊기
    now:()=>ipcRenderer.invoke('sync:now'),      // 받기 (+ 올리기)
    check:()=>ipcRenderer.invoke('sync:check'),      // 다른 기기에서 고친 게 있는지 확인만
    dismiss:sig=>ipcRenderer.sendSync('sync:dismiss',sig),      // '나중에'
    cloud:{      // 클라우드 동기화 (로그인하면 GitHub 대신)
      info:()=>ipcRenderer.sendSync('sync:cloudInfo'),      // {user:{id,email}|null, last, device, host, secure, github}
      signIn:(email,pw,device)=>ipcRenderer.invoke('sync:cloudSignIn',email,pw,device),      // 로그인하고 바로 한 번 맞춤
      signOut:()=>ipcRenderer.invoke('sync:cloudSignOut'),
      setDevice:d=>ipcRenderer.sendSync('sync:setDevice',d),
      backups:{      // 서버 백업: 작품 글의 지난 버전 → {ok, value | error}
        list:rel=>ipcRenderer.invoke('sync:backupList',rel),
        read:id=>ipcRenderer.invoke('sync:backupRead',id),
        keep:rel=>ipcRenderer.invoke('sync:backupKeep',rel),
      },
    },
  },
  note:{show:()=>ipcRenderer.sendSync('shell:showNote')},
  log:(where,msg)=>ipcRenderer.send('app:log',where,msg),      // 오류 기록 (logs/app.log)
  update:{
    info:()=>ipcRenderer.sendSync('update:info'),      // {bundled, running, latest, ready, needInstaller, error, ...}
    check:()=>ipcRenderer.invoke('update:check'),
    relaunch:()=>ipcRenderer.invoke('update:relaunch'),
    openReleases:()=>ipcRenderer.invoke('update:openReleases'),
  },
});
