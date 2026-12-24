// 웹 버전의 저장소: 브라우저 IndexedDB ('storyline-web')
//   화면 코드는 앱(Electron)처럼 window.nativeStore 를 바로바로(동기) 부름 → 시작할 때 전부 메모리로 읽어 두고,
//   쓸 때는 메모리에 바로 + IndexedDB 에는 뒤에서 차례로
//   작품 목록 · 저장 · 합치기는 앱과 같은 코드 (storage/libraryCore.js · storage/storeCore.js)
//   자동 백업은 없음: 작품은 서버(클라우드)와 데스크톱 앱 쪽 백업에 남음
const {createStoreCore,valid,okState,FILES}=require('../storage/storeCore');
const {createFeedback}=require('../storage/feedback');
const {createLibraryOps,mergeLibs}=require('../storage/libraryCore');

const DB='storyline-web',OS='kv',JK='storyline-web-pending';
function openKV(){      // → {mem: Map(전부), put, del, clear, stop, flush}
  return new Promise((res,rej)=>{
    const r=indexedDB.open(DB,1);
    r.onupgradeneeded=()=>r.result.createObjectStore(OS);
    r.onerror=()=>rej(r.error);
    r.onsuccess=()=>{
      const db=r.result,mem=new Map();
      const t=db.transaction(OS),os=t.objectStore(OS),q=os.openCursor();
      q.onsuccess=()=>{const c=q.result;if(c){mem.set(c.key,c.value);c.continue()}};
      t.onerror=()=>rej(t.error);
      t.oncomplete=()=>{
        let chain=Promise.resolve();
        const kv={mem};
        const fail=err=>{console.error('저장 실패',err);try{if(kv.onError)kv.onError(err)}catch(e){}};      // 저장 공간이 모자라는 등: 알려 줌 (web/boot.js)
        // 트랜잭션은 부른 그 자리에서 바로 엶: 같은 저장소의 readwrite 는 연 순서대로 실행되니 순서는 그대로 지켜짐
        const tx=fn=>{const p=new Promise(ok=>{let w;try{w=db.transaction(OS,'readwrite');fn(w.objectStore(OS))}catch(e){fail(e);return ok()}w.oncomplete=()=>ok();w.onerror=w.onabort=()=>{fail(w.error);ok()}});chain=chain.then(()=>p);return p};
        /* 끝나지 않은 쓰기 (창을 닫거나 다른 앱으로 넘어가는 순간): 브라우저가 페이지를 닫으며 IndexedDB 쓰기를 끊을 수 있어서
           그때 아직 안 끝난 것만 localStorage 에 바로(동기) 적어 두고, 다음에 열 때 다시 넣음 — 다 끝나면 지움 */
        const pending=new Map();let closing=false,stopped=false;
        const jWrite=()=>{
          const all=[...pending].filter(([k])=>!/^(base|font|fb)\//.test(String(k)));      // 동기화 기준 사본 · 글꼴 파일은 크고 다시 받을 수 있으니 빼고
          const tries=[all,all.filter(([,v])=>v==null||JSON.stringify(v).length<5e5)];
          for(const j of tries){try{if(!j.length){localStorage.removeItem(JK);return}localStorage.setItem(JK,JSON.stringify(j));return}catch(e){}}
          try{localStorage.removeItem(JK)}catch(e){}      // 너무 커서 못 적으면 옛 기록도 남기지 않음 (옛 글로 덮지 않게)
        };
        const track=(k,v,p)=>{if(stopped)return chain;pending.set(k,v);if(closing)jWrite();
          p.then(()=>{if(pending.get(k)!==v)return;pending.delete(k);if(!pending.size)try{localStorage.removeItem(JK)}catch(e){}});return chain};
        addEventListener('beforeunload',()=>{closing=true;jWrite()});
        addEventListener('pagehide',()=>{closing=true;jWrite()});
        addEventListener('pageshow',()=>{closing=false});
        document.addEventListener('visibilitychange',()=>{closing=document.visibilityState==='hidden';if(closing)jWrite()});      // 이 뒤에 오는 저장(화면 코드가 남은 걸 바로 저장)도 바로 적힘
        Object.assign(kv,{
          put:(k,v)=>{if(stopped)return chain;mem.set(k,v);return track(k,v,tx(s=>s.put(v,k)))},
          del:k=>{if(stopped)return chain;mem.delete(k);return track(k,null,tx(s=>s.delete(k)))},
          clear:()=>{if(stopped)return chain;mem.clear();pending.clear();try{localStorage.removeItem(JK)}catch(e){}tx(s=>s.clear());return chain},
          stop:()=>{stopped=true},      // 더는 저장하지 않음 (로그아웃해서 지운 뒤 · 다른 탭이 열림): 창을 닫을 때 남은 저장이 되살아나지 않게
          flush:()=>chain});
        // 지난번에 끝나지 않았던 쓰기: 읽은 것 위에 올리고 다시 저장
        let j=null;try{j=JSON.parse(localStorage.getItem(JK))}catch(e){}
        if(Array.isArray(j))for(const [k,v] of j){if(v==null)kv.del(k);else kv.put(k,v)}
        res(kv);
      };
    };
  });
}

function createWebStore(kv,{now=Date.now,onChange=()=>{}}={}){
  /* 작품 목록 */
  let lib=valid(kv.mem.get('library'));
  lib=lib&&Array.isArray(lib.novels)?mergeLibs([lib]):{version:1,current:(lib&&lib.current)||null,novels:[]};
  const saveLib=()=>{kv.put('library',JSON.stringify(lib));onChange('library')};
  const library=createLibraryOps({getLib:()=>lib,setLib:l=>{lib=l},save:saveLib,now});
  library.settle();saveLib();
  /* 작품 파일: 'work/<id>/storyline.json' */
  const wkey=(id,key)=>`work/${id}/${FILES[key]}`;
  const works={
    loadOf:(id,key)=>{const t=kv.mem.get(wkey(id,key));return {text:t==null?null:t,from:t==null?null:'web'}},
    writeOf:(id,key,text)=>{kv.put(wkey(id,key),text);onChange(wkey(id,key));return {ok:true,err:''}},
    copy:(from,to)=>{for(const key of Object.keys(FILES)){const t=kv.mem.get(wkey(from,key));if(t!=null)works.writeOf(to,key,t)}},
  };
  const removeWork=id=>{for(const key of Object.keys(FILES))kv.del(wkey(id,key))};
  const backups={backup(){},force(){}};
  const prefs={
    load:()=>{const t=kv.mem.get('prefs');return t==null?null:t},
    save:text=>{if(!valid(text))return false;kv.put('prefs',text);onChange('prefs');return true},
  };
  /* 올린 글꼴: 'font/<id>' (글) · 'fonts-index' · 'fonts-gone' (storage/fonts.js 와 같은 일) */
  const arr=k=>{const a=kv.mem.get(k);return Array.isArray(a)?a:[]};
  const okId=id=>/^[\w-]{1,64}$/.test(String(id||''));
  const fonts={
    list:()=>arr('fonts-index').map(x=>({...x})),
    read:id=>{const t=kv.mem.get('font/'+id);return typeof t==='string'?t:null},
    write:(id,text)=>{const o=valid(text);if(!okId(id)||!o||typeof o.data!=='string')return false;
      kv.put('font/'+id,text);kv.put('fonts-index',[...arr('fonts-index').filter(x=>x.id!==id),{id,name:String(o.name||'글꼴'),size:text.length}]);
      if(arr('fonts-gone').includes(id))kv.put('fonts-gone',arr('fonts-gone').filter(x=>x!==id));
      onChange('font');return true},
    remove:id=>{if(!okId(id))return false;kv.del('font/'+id);kv.put('fonts-index',arr('fonts-index').filter(x=>x.id!==id));
      if(!arr('fonts-gone').includes(id))kv.put('fonts-gone',[...arr('fonts-gone'),id]);return true},
    gone:id=>arr('fonts-gone').includes(id),
  };
  const feedback=createFeedback({      // 리포트 · 사용 기록: 'fb/<id>'
    ids:()=>[...kv.mem.keys()].filter(k=>String(k).startsWith('fb/')).map(k=>k.slice(3)),
    get:id=>{const t=kv.mem.get('fb/'+id);return typeof t==='string'?t:null},
    put:(id,text)=>{kv.put('fb/'+id,text);if(!id.startsWith('u-'))onChange('feedback');return true},      // 사용 기록만 바뀐 걸로는 올리지 않음 (다음에 같이)
  });
  const core=createStoreCore({library,works,backups,prefs,fonts,feedback,removeWork});
  // 화면 코드가 쓰는 창구 (preload.js 의 nativeStore 와 같은 모양)
  const nativeStore={
    load:k=>core.load(k),
    save:(k,t)=>core.save(k,t),
    saveAsync:async(k,t)=>core.save(k,t),
    info:()=>({main:'(브라우저)',mirror:'(브라우저)',icloud:false}),
    library:()=>core.library(),
    createNovel:n=>{const id=core.createNovel(n);onChange('library');return id},
    openNovel:id=>core.openNovel(id),
    renameNovel:(id,n)=>core.renameNovel(id,n),
    duplicateNovel:(id,n)=>core.duplicateNovel(id,n),
    archiveNovel:id=>core.archiveNovel(id),
    setNovelMeta:(id,patch)=>core.setNovelMeta(id,patch),
    restoreNovel:id=>core.restoreNovel(id),
    deleteNovel:id=>core.deleteNovel(id),
    loadPrefs:()=>core.loadPrefs(),
    savePrefs:t=>core.savePrefs(t),
    savePrefsAsync:async t=>core.savePrefs(t),
    fonts:()=>core.fontList(),
    fontRead:async id=>core.fontRead(id),
    fontAdd:async(id,text)=>core.fontWrite(id,text),
    fontRemove:id=>core.fontRemove(id),
    fbIds:()=>core.feedbackIds(),
    fbRead:id=>core.feedbackRead(id),
    fbWrite:(id,text)=>core.feedbackWrite(id,text),
  };
  return {core,nativeStore,okState};
}
module.exports={openKV,createWebStore};
