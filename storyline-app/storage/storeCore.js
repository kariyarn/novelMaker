// 작품 저장 창구 (파일과 상관없는 부분): 앱(store.js) · 웹(web/webStore.js)이 같이 씀
//   library · works · backups · prefs 를 받아서 화면이 쓰는 저장 · 작품 관리 · 동기화 창구로 묶음
//   sigOf(id): 작품 파일을 다른 쪽(동기화 · iCloud)이 건드렸는지 알아보는 표시 (웹은 없음)
//   removeWork(id): 작품 파일 지우기
//   fonts: 올린 글꼴 {list, read, write, remove, gone} (앱: storage/fonts.js · 웹: web/webStore.js) — 'fonts/<id>.json' 으로 동기화
//   feedback: 리포트 · 사용 기록 {ids, read, write} (storage/feedback.js) — 'feedback/<id>.json' 으로 동기화
const {mergeWork}=require('./merge');
const {tooNewData,dataVersionOf}=require('./dataVersion');
const {newId,statsOf}=require('./libraryCore');
const {fbMerge,fbRel,fbIdOf,NOFEEDBACK}=require('./feedback');
const valid=t=>{try{const o=JSON.parse(t);return o&&typeof o==='object'?o:null}catch(e){return null}};
const okState=o=>o&&Array.isArray(o.characters)&&Array.isArray(o.cards);
const FILES={storyline_v1:'storyline.json',storyline_ui_v1:'storyline_ui.json'};

const FONT_SYNC_MAX=12*1024*1024;      // 이보다 큰 글꼴(base64 글자 수, 원래 파일 9MB쯤)은 이 기기에만: 서버 전송량 · 폰 저장 공간
const NOFONTS={list:()=>[],read:()=>null,write:()=>false,remove:()=>false,gone:()=>false};
const fontRel=id=>`fonts/${id}.json`,fontIdOf=rel=>{const m=/^fonts\/([\w-]{1,64})\.json$/.exec(rel);return m?m[1]:null};
function createStoreCore({library,works,backups,prefs,fonts=NOFONTS,feedback=NOFEEDBACK,sigOf=()=>'',removeWork=()=>{}}){
  const cur=library.current;
  /* ---------- 현재 작품 데이터 ---------- */
  // 화면이 마지막으로 읽은 작품 글: 그사이 동기화가 파일을 바꿨는데 화면이 예전 글로 저장하면, 덮어쓰지 않고 합침
  // (동기화 도중에 글을 쓰면 화면은 받은 글을 다시 읽지 못한 채 저장함 → 그대로 두면 다른 기기에서 고친 게 사라짐)
  const seen={};
  // 저장할 때마다 폴더를 훑고 파일을 통째로 다시 읽지 않도록: 마지막으로 쓴 글과 그때의 파일 상태(수정 시각 · 크기)를 기억해 두고,
  // 그 뒤로 아무도(동기화 · iCloud) 파일을 안 건드렸으면 다시 읽는 대신 기억한 글을 씀
  const wrote={};
  const current=id=>{const w=wrote[id];return w&&w.sig===sigOf(id)?w.text:works.loadOf(id,'storyline_v1').text};
  function load(key){const id=cur(),r=works.loadOf(id,key);if(key==='storyline_v1')seen[id]=r.text;const n=library.nov(id);return {...r,fresh:!!(n&&n.fresh)}}
  function save(key,text){
    if(!FILES[key])return {ok:false,err:'unknown key'};
    const o=valid(text);
    if(!o||(key==='storyline_v1'&&!okState(o)))return {ok:false,err:'invalid data'};
    const id=cur();let merged=false;
    if(key==='storyline_v1'){
      const was=seen[id],now=was==null?null:current(id);
      const mine=text;
      if(now!=null&&now!==was&&okState(valid(now))){text=JSON.stringify(mergeWork(valid(was),o,valid(now),newId).merged);merged=true}
      seen[id]=mine;      // 다음 기준은 화면이 방금 낸 글 (예전 기준을 그대로 두면 이어 쓴 내 글끼리 충돌로 잡히고, 지운 카드가 되살아남)
    }
    const r=works.writeOf(id,key,text);if(merged)r.merged=true;
    if(key==='storyline_v1'){if(r.ok)wrote[id]={text,sig:sigOf(id)};else delete wrote[id]}
    if(key==='storyline_v1'){backups.backup(id,text);library.touch(id,r.ok?statsOf(merged?valid(text):o):null)}
    return r;
  }

  /* ---------- 작품 관리 ---------- */
  function duplicateNovel(id,name){
    const src=library.nov(id);if(!src)return null;const nid=newId();
    works.copy(id,nid);
    return library.add(nid,name||src.name+' (복사)');
  }
  function deleteNovel(id){      // 보관함에 있는 작품만 영구 삭제
    const n=library.nov(id);if(!n||!n.archived)return false;
    removeWork(id);return library.remove(id);
  }

  /* ---------- 동기화 (storage/syncCore.js 가 씀): 'library.json' · 'prefs.json' · 'works/<id>/storyline.json' 같은 상대 경로로 ---------- */
  const SYNC_FILES={'storyline.json':'storyline_v1','storyline_ui.json':'storyline_ui_v1'};
  const workPath=rel=>{const m=/^works\/([\w-]+)\/(storyline(?:_ui)?\.json)$/.exec(rel);return m?{id:m[1],key:SYNC_FILES[m[2]]}:null};
  function syncPaths(){
    const out=['library.json','prefs.json'];
    for(const n of library.snapshot().novels)for(const f of Object.keys(SYNC_FILES))out.push(`works/${n.id}/${f}`);
    for(const x of fonts.list())if(x.size<=FONT_SYNC_MAX)out.push(fontRel(x.id));
    for(const id of feedback.ids())out.push(fbRel(id));
    return out;
  }
  const syncIgnore=rel=>{const id=fontIdOf(rel);return !!id&&fonts.gone(id)};      // 이 기기에서 지운 글꼴: 서버에 있어도 받지 않음
  function syncRead(rel){
    if(rel==='library.json')return library.exportSync();
    if(rel==='prefs.json')return prefs.load();
    const fid=fontIdOf(rel);if(fid)return fonts.read(fid);
    const bid=fbIdOf(rel);if(bid)return feedback.read(bid);
    const w=workPath(rel);return w?works.loadOf(w.id,w.key).text:null;
  }
  function syncWrite(rel,text){
    const o=valid(text);if(!o)return false;
    if(rel==='library.json'){if(!Array.isArray(o.novels))return false;library.adopt(o,{merge:true});return true}
    if(rel==='prefs.json')return prefs.save(text);
    const fid=fontIdOf(rel);if(fid)return fonts.gone(fid)?true:(typeof o.data==='string'&&fonts.write(fid,text));
    const bid=fbIdOf(rel);if(bid)return feedback.write(bid,text);
    const w=workPath(rel);if(!w||(w.key==='storyline_v1'&&!okState(o)))return false;
    if(w.key==='storyline_v1'){delete wrote[w.id];const cur=works.loadOf(w.id,w.key).text;if(cur)backups.force(w.id,cur)}      // 덮어쓰기 전 이 기기 것을 백업
    const ok=works.writeOf(w.id,w.key,text).ok;
    if(ok&&w.key==='storyline_v1')library.setStats(w.id,statsOf(o));
    return ok;
  }
  function syncMerge(rel,text){const id=fbIdOf(rel);if(id)feedback.write(id,fbMerge(id,feedback.read(id),text))}      // 양쪽에서 바뀐 리포트 · 사용 기록
  function syncConflict(rel,text,baseText){      // 양쪽에서 고친 작품: 카드 · 인물 단위로 합침 (같은 글을 둘 다 고친 곳은 작품 안에 남겨 두고 사용자가 고름)
    const w=workPath(rel),theirs=valid(text);if(!w||!okState(theirs)||tooNewData(theirs))return null;      // 더 새 앱의 글은 합치지 않음 (syncCore.js 가 먼저 거름)
    const curText=works.loadOf(w.id,w.key).text,mine=valid(curText);
    if(!okState(mine)){syncWrite(rel,text);return {asks:0}}
    const {merged,conflicts}=mergeWork(valid(baseText),mine,theirs,newId);
    merged.version=Math.max(dataVersionOf(mine),dataVersionOf(theirs));      // 데이터 버전은 높은 쪽 (낮추면 옛 앱이 덮어쓸 수 있음)
    delete wrote[w.id];backups.force(w.id,curText);      // 합치기 전 이 기기 것을 백업
    works.writeOf(w.id,w.key,JSON.stringify(merged));library.touch(w.id,statsOf(merged));
    const src=library.nov(w.id);
    return {name:src?src.name:'작품',asks:conflicts.length};
  }

  /* 서재: 숫자가 아직 없는 작품(이 기능 전에 만든 작품)은 한 번만 읽어서 채움 */
  const statTried=new Set();
  function libraryView(){
    for(const n of library.snapshot().novels){
      if(n.stats||statTried.has(n.id))continue;statTried.add(n.id);
      const t=works.loadOf(n.id,'storyline_v1').text,st=t?statsOf(valid(t)):null;if(st)library.setStats(n.id,st);
    }
    return library.snapshot();
  }
  const setNovelMeta=(id,patch)=>library.setMeta(id,patch);

  return {
    load,save,
    syncPaths,syncRead,syncWrite,syncConflict,syncMerge,syncIgnore,
    feedbackIds:()=>feedback.ids(),feedbackRead:id=>feedback.read(id),feedbackWrite:(id,text)=>feedback.write(id,text),
    fontList:()=>fonts.list(),fontRead:id=>fonts.read(id),fontWrite:(id,text)=>fonts.write(id,text),fontRemove:id=>fonts.remove(id),
    library:libraryView,setNovelMeta,
    createNovel:library.create,openNovel:library.open,renameNovel:library.rename,duplicateNovel,
    archiveNovel:library.archive,restoreNovel:library.restore,deleteNovel,
    loadPrefs:prefs.load,savePrefs:prefs.save,
    current:cur
  };
}
/* global module */
if(typeof module!=='undefined')module.exports={createStoreCore,valid,okState,FILES,FONT_SYNC_MAX};
