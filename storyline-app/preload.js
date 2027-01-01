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
  fbIds:()=>ipcRenderer.sendSync('store:fbIds'),      // 리포트 · 사용 기록 (storage/feedback.js)
  fbRead:id=>ipcRenderer.sendSync('store:fbRead',id),
  fbWrite:(id,text)=>ipcRenderer.sendSync('store:fbWrite',id,text),
  capture:()=>ipcRenderer.invoke('app:capture'),      // 지금 큰 창의 모습 → 'data:image/png;base64,…' 또는 null
});
// 저장 말고 앱 쪽 기능: 동기화 · 포스트잇 창
contextBridge.exposeInMainWorld('appShell',{
  sync:{
    now:()=>ipcRenderer.invoke('sync:now'),      // 받기 (+ 올리기)
    check:()=>ipcRenderer.invoke('sync:check'),      // 다른 기기에서 고친 게 있는지 확인만
    dismiss:sig=>ipcRenderer.sendSync('sync:dismiss',sig),      // '나중에'
    cloud:{      // 클라우드 동기화 (Supabase)
      info:()=>ipcRenderer.sendSync('sync:cloudInfo'),      // {user:{id,email}|null, last, device, host, secure}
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
  onHide:cb=>ipcRenderer.on('win:hidden',()=>cb()),      // 큰 창을 최소화 · 숨김 → 잠긴 작품이면 잠금 화면 (src/features/lock.js)
  note:{show:()=>ipcRenderer.sendSync('shell:showNote')},
  claude:{      // Claude 연결 (claudeLink.js)
    status:()=>ipcRenderer.sendSync('claude:status'),      // {connected, claudeFound, config, stale}
    connect:()=>ipcRenderer.invoke('claude:connect'),
    disconnect:()=>ipcRenderer.invoke('claude:disconnect'),
    codeCommand:()=>ipcRenderer.invoke('claude:codeCommand'),      // Claude Code 용 명령 → {ok, value}
    openClaude:()=>ipcRenderer.invoke('claude:openClaude'),
  },
  freewrite:{      // 프리라이트 연결 (freewriteLink.js)
    status:()=>ipcRenderer.sendSync('freewrite:status'),      // {dir, folders:{A:{work,kind,auto}}, waiting, error}
    connect:()=>ipcRenderer.invoke('freewrite:connect'),
    disconnect:()=>ipcRenderer.invoke('freewrite:disconnect'),
    choose:()=>ipcRenderer.invoke('freewrite:choose'),
    kinds:id=>ipcRenderer.sendSync('freewrite:kinds',id),
    setFolder:(f,to)=>ipcRenderer.invoke('freewrite:setFolder',f,to),
    inbox:()=>ipcRenderer.invoke('freewrite:inbox'),
    decide:(what,L)=>ipcRenderer.invoke('freewrite:decide',what,L),
  },
  terminal:{      // 터미널 모드 (terminalLink.js)
    open:()=>ipcRenderer.invoke('terminal:open'),      // 터미널 창으로 켜기 → {ok, error}
    command:()=>ipcRenderer.invoke('terminal:command'),      // 터미널에 붙여넣을 명령 → {ok, value}
    registered:()=>ipcRenderer.sendSync('terminal:registered'),      // novel 명령을 등록해 뒀는지
    register:on=>ipcRenderer.invoke('terminal:register',!!on),      // 등록 · 해제 → {ok, error, fresh}
    settings:()=>ipcRenderer.sendSync('terminal:settings'),      // {clear, key}
    set:o=>ipcRenderer.sendSync('terminal:setSettings',o),
  },
  log:(where,msg)=>ipcRenderer.send('app:log',where,msg),      // 오류 기록 (logs/app.log)
  update:{
    info:()=>ipcRenderer.sendSync('update:info'),      // {bundled, running, latest, ready, needInstaller, error, ...}
    check:()=>ipcRenderer.invoke('update:check'),
    beta:on=>ipcRenderer.sendSync('update:beta',!!on),      // 시험판도 받기 → info
    relaunch:()=>ipcRenderer.invoke('update:relaunch'),
    openReleases:()=>ipcRenderer.invoke('update:openReleases'),
  },
});
