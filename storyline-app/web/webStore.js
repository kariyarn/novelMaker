// 웹 버전의 저장소: 브라우저 IndexedDB ('storyline-web')
//   화면 코드는 앱(Electron)처럼 window.nativeStore 를 바로바로(동기) 부름 → 시작할 때 전부 메모리로 읽어 두고,
//   쓸 때는 메모리에 바로 + IndexedDB 에는 뒤에서 차례로
//   작품 목록 · 저장 · 합치기는 앱과 같은 코드 (storage/libraryCore.js · storage/storeCore.js)
//   자동 백업은 없음: 작품은 서버(클라우드)와 데스크톱 앱 쪽 백업에 남음
const {createStoreCore,valid,okState,FILES}=require('../storage/storeCore');
const {createLibraryOps,mergeLibs}=require('../storage/libraryCore');

const DB='storyline-web',OS='kv';
function openKV(){      // → {mem: Map(전부), put, del, clear, flush}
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
        // 트랜잭션은 부른 그 자리에서 바로 엶: 같은 저장소의 readwrite 는 연 순서대로 실행되니 순서는 그대로 지켜지고,
        //   창을 닫는(새로 고치는) 순간에 부른 저장도 앞의 저장이 끝나길 기다리다 사라지지 않음
        const tx=fn=>{const p=new Promise(ok=>{let w;try{w=db.transaction(OS,'readwrite');fn(w.objectStore(OS))}catch(e){fail(e);return ok()}w.oncomplete=()=>ok();w.onerror=w.onabort=()=>{fail(w.error);ok()}});chain=chain.then(()=>p);return chain};
        res(Object.assign(kv,{
          put:(k,v)=>{mem.set(k,v);return tx(s=>s.put(v,k))},
          del:k=>{mem.delete(k);return tx(s=>s.delete(k))},
          clear:()=>{mem.clear();return tx(s=>s.clear())},
          flush:()=>chain}));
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
  const core=createStoreCore({library,works,backups,prefs,removeWork});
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
    restoreNovel:id=>core.restoreNovel(id),
    deleteNovel:id=>core.deleteNovel(id),
    loadPrefs:()=>core.loadPrefs(),
    savePrefs:t=>core.savePrefs(t),
    savePrefsAsync:async t=>core.savePrefs(t),
  };
  return {core,nativeStore,okState};
}
module.exports={openKV,createWebStore};
