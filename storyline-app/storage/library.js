// 작품 목록 (library.json): 읽기 · 합치기 · 되살리기 · 작품 관리
const fs=require('fs'),path=require('path');
const {atomicWrite,readJson,scan}=require('./files');
const {LIBF,wdir}=require('./layout');
const {hasLegacy,migrateLegacy}=require('./legacy');
const {logError}=require('./log');

const {newId,mergeLibs,syncText,createLibraryOps}=require('./libraryCore');

function createLibrary(dirs,now=Date.now){
  let lib=null;
  function save(){
    const t=JSON.stringify(lib,null,1);
    try{atomicWrite(path.join(dirs.mirror,LIBF),t)}catch(e){logError('작품 목록 저장 (로컬 사본)',e)}
    try{atomicWrite(path.join(dirs.main,LIBF),t)}catch(e){logError('작품 목록 저장 (저장 폴더)',e)}
  }
  // iCloud 충돌 사본("library 2.json")과 미러까지 읽어서 합침: 작품이 사라지지 않게
  function readLibs(){
    const cs=[...scan(dirs.main,/^library( \d+)?\.json$/),...scan(dirs.mirror,/^library\.json$/)].sort((a,b)=>b.m-a.m);
    return cs.map(c=>readJson(c.p,o=>Array.isArray(o.novels))).filter(Boolean);
  }
  const dataMtime=id=>Math.max(0,...scan(wdir(dirs.main,id),/^storyline( \d+)?\.json$/).map(x=>x.m),...scan(wdir(dirs.mirror,id),/^storyline\.json$/).map(x=>x.m));
  function reconcile(){      // 목록에 없지만 디스크에 있는 작품 폴더는 되살림
    const ids=new Set();
    for(const base of [dirs.main,dirs.mirror]){try{fs.readdirSync(path.join(base,'works')).forEach(n=>ids.add(n))}catch(e){}}
    ids.forEach(id=>{const m=dataMtime(id);if(m&&!lib.novels.some(n=>n.id===id))lib.novels.push({id,name:'복구된 작품 '+id.slice(-4),created:m,updated:m})});
  }
  const ops=createLibraryOps({getLib:()=>lib,setLib:l=>{lib=l},save:()=>save(),now});
  (function init(){
    const libs=readLibs();
    if(libs.length)lib=mergeLibs(libs);
    else{
      lib={version:1,current:null,novels:[]};
      if(hasLegacy(dirs)){const id=newId();migrateLegacy(dirs,id);lib.novels.push({id,name:'내 첫 작품',created:now(),updated:now(),needsName:true});lib.current=id}
    }
    reconcile();      // 목록 파일이 없어도 디스크에 남은 작품은 되살림
    ops.settle();
    save();
  })();
  const {nov,current,touch,setStats,setMeta,add,create,open,rename,archive,restore,remove,snapshot,exportSync,adopt}=ops;
  return {nov,current,touch,setStats,setMeta,add,create,open,rename,archive,restore,remove,snapshot,exportSync,adopt};
}
module.exports={createLibrary,newId,mergeLibs,syncText};
