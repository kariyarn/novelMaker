// 작품 목록 (library.json) 다루기: 파일과 상관없는 부분 (앱 · 웹이 같이 씀)
//   앱: storage/library.js 가 폴더에서 읽고 씀 · 웹: web/webStore.js 가 브라우저 저장소에서
const newId=()=>'w'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const clean=n=>String(n||'').replace(/\s+/g,' ').trim().slice(0,80)||'새 작품';

// 작품마다 사용자가 정하는 모양: 고정(pin) · 표지 색(cover) · 표지 그림(emoji) · 바꾼 시각(metaAt)
const META=['pin','cover','emoji','metaAt'];
const pick=n=>{const o={};for(const k of META)if(n[k]!=null)o[k]=n[k];return o};
// 작품 글에서 서재에 보여 줄 숫자: 인물 수 · 카드 수(무덤 빼고) · 글자 수(빈칸 빼고)
function statsOf(o){
  if(!o||!Array.isArray(o.characters)||!Array.isArray(o.cards))return null;
  const cards=o.cards.filter(c=>c&&!c.discarded);
  return {p:o.characters.filter(c=>c&&c.kind!=='setting').length,c:cards.length,n:cards.reduce((a,c)=>a+String(c.text||'').replace(/\s+/g,'').length,0)};
}
const sameStats=(a,b)=>!!a&&!!b&&a.p===b.p&&a.c===b.c&&a.n===b.n;
// 여러 목록을 하나로: 같은 작품은 더 최근에 고친 쪽, 영구 삭제한 작품(deleted)은 어느 쪽에서든 빠짐
function mergeLibs(list){
  const out={version:1,current:(list[0]&&list[0].current)||null,novels:[]},seen=new Map(),gone=new Set();
  list.forEach(l=>(l.deleted||[]).forEach(id=>gone.add(id)));
  list.forEach(l=>l.novels.forEach(n=>{
    if(!n||!n.id||gone.has(n.id))return;const o=seen.get(n.id);
    if(!o){const c={...n};seen.set(n.id,c);out.novels.push(c)}
    else{
      const used=!o.fresh||!n.fresh;      // '저절로 생긴 빈 작품' 표시는 풀리기만 함: 한쪽이라도 풀렸으면 풀린 것
      const look=(n.metaAt||0)>(o.metaAt||0)?pick(n):pick(o);      // 고정 · 표지는 글 수정 시각과 따로: 마지막으로 바꾼 쪽
      if((n.updated||0)>(o.updated||0))Object.assign(o,n);      // (풀 때 수정 시각은 그대로일 수 있어서 시각만 보면 옛 표시가 이김)
      if(used)delete o.fresh;
      for(const k of META)delete o[k];Object.assign(o,look);
    }
  }));
  if(gone.size)out.deleted=[...gone];
  return out;
}
// 동기화로 주고받는 목록: 기기마다 다른 '지금 연 작품(current)'은 빼고, 순서를 고정해서 같은 내용이면 같은 글이 되게
const syncText=lib=>JSON.stringify({version:1,novels:[...lib.novels].sort((a,b)=>a.id<b.id?-1:1),...(lib.deleted&&lib.deleted.length?{deleted:[...lib.deleted].sort()}:{})},null,1);

// 목록 다루기: getLib/setLib 로 지금 목록을 주고받고, 바꾼 뒤엔 save()
function createLibraryOps({getLib,setLib,save,now=Date.now}){
  const latestOpen=()=>getLib().novels.filter(n=>!n.archived).sort((a,b)=>(b.updated||0)-(a.updated||0))[0];
  function addFresh(){const lib=getLib(),id=newId();lib.novels.push({id,name:'내 첫 작품',created:now(),updated:now(),fresh:true});lib.current=id}
  function settle(){      // 지금 연 작품이 없거나 보관됐으면: 가장 최근 작품, 없으면 빈 작품 하나
    const lib=getLib();
    if(!lib.novels.length)addFresh();
    if(!lib.novels.some(n=>n.id===lib.current&&!n.archived)){const o=latestOpen();if(o)lib.current=o.id;else addFresh()}
  }
  const nov=id=>getLib().novels.find(n=>n.id===id);
  const current=()=>getLib().current;
  function touch(id,stats){      // 작품 내용을 저장했을 때: 처음 표시를 풀고, 1분에 한 번만 수정 시각 갱신
    const n=nov(id);if(!n)return;let dirty=false;
    if(n.fresh){delete n.fresh;dirty=true}
    if(now()-(n.updated||0)>60000){n.updated=now();dirty=true}
    if(stats&&!sameStats(n.stats,stats)){if(!n.stats)dirty=true;n.stats=stats}      // 숫자만 바뀐 건 다음 목록 저장 때 같이 (글자 하나마다 목록을 쓰지 않게)
    if(dirty)save();
  }
  function setStats(id,stats){      // 동기화로 받은 작품 · 처음 채우기: 바로 저장
    const n=nov(id);if(!n||!stats||sameStats(n.stats,stats))return false;n.stats=stats;save();return true;
  }
  function setMeta(id,patch){      // 고정 · 표지 색 · 표지 그림 (빈 값이면 지움 → 자동)
    const n=nov(id);if(!n||!patch||typeof patch!=='object')return false;
    if('pin' in patch){if(patch.pin)n.pin=true;else delete n.pin}
    if('cover' in patch){const c=String(patch.cover||'');if(/^#[0-9a-f]{6}$/i.test(c))n.cover=c;else delete n.cover}
    if('emoji' in patch){const e=String(patch.emoji||'').trim().slice(0,8);if(e)n.emoji=e;else delete n.emoji}
    n.metaAt=Math.max(now(),(n.metaAt||0)+1);save();return true;
  }
  function add(id,name){getLib().novels.push({id,name:clean(name),created:now(),updated:now()});save();return id}
  const create=name=>add(newId(),name);
  function open(id){const n=nov(id);if(!n||n.archived)return false;getLib().current=id;n.updated=now();save();return true}
  function rename(id,name){const n=nov(id);if(!n)return false;n.name=clean(name);delete n.needsName;save();return true}
  function archive(id){      // 지우지 않고 보관함으로: 복구할 수 있음
    const n=nov(id);if(!n||n.archived)return false;
    if(!getLib().novels.some(x=>!x.archived&&x.id!==id))return false;      // 마지막 작품은 보관 불가
    n.archived=true;n.archivedAt=now();n.updated=now();
    if(getLib().current===id)getLib().current=latestOpen().id;
    save();return true;
  }
  function restore(id){const n=nov(id);if(!n)return false;delete n.archived;delete n.archivedAt;n.updated=now();save();return true}
  function remove(id){      // 보관함에 있는 작품만 목록에서 뺌 (파일 지우기는 부르는 쪽)
    const n=nov(id),lib=getLib();if(!n||!n.archived)return false;
    lib.novels=lib.novels.filter(x=>x.id!==id);lib.deleted=[...new Set([...(lib.deleted||[]),id])];save();return true;      // 다른 기기에서 되살아나지 않게 기록
  }
  const snapshot=()=>JSON.parse(JSON.stringify(getLib()));
  /* 동기화 */
  const exportSync=()=>syncText(getLib());
  function adopt(remote,{merge}={}){      // 받은 목록으로 바꾸거나(merge 없음) 합침. 지금 연 작품은 이 기기 것 그대로
    const lib=getLib(),cur=lib.current,next=merge?mergeLibs([lib,remote]):mergeLibs([remote]);
    if(next.novels.some(n=>!n.fresh))next.novels=next.novels.filter(n=>!n.fresh);      // 새 기기에서 저절로 생긴 빈 작품은 받은 작품이 있으면 뺌
    next.current=cur;setLib(next);settle();
    save();
  }
  return {nov,current,touch,setStats,setMeta,add,create,open,rename,archive,restore,remove,snapshot,exportSync,adopt,settle,latestOpen,addFresh};
}
/* global module */
if(typeof module!=='undefined')module.exports={newId,clean,mergeLibs,statsOf,syncText,createLibraryOps};
