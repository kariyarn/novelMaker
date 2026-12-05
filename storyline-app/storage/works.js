// 작품 데이터 파일 읽기/쓰기: 주 폴더(iCloud)와 로컬 미러 둘 다 쓰고, 읽을 땐 가장 최근의 정상 파일
//   빠르게 (맥: 주 폴더가 iCloud 라 파일을 훑고 읽는 게 느리고, 내려받지 않은 파일은 읽을 때 기다림)
//     · 백업 폴더는 이름(시각)으로 가장 새 것만 봄 — 모든 백업 파일의 시각을 묻지 않음 (나머지는 다 망가졌을 때만)
//     · 주 폴더 파일과 미러가 같은 때 같은 크기로 쓰였으면 이 컴퓨터에 있는 미러를 읽음
//     · 파일 상태(시각 · 크기)가 그대로면 지난번에 읽은 글을 그대로 (다시 읽고 확인하지 않음)
const fs=require('fs'),path=require('path');
const {valid,okState,atomicWrite,readText,scan}=require('./files');
const {FILES,BK,wdir,bdirOf}=require('./layout');
const {logError}=require('./log');

const statOf=p=>{try{const s=fs.statSync(p);return {p,m:s.mtimeMs,size:s.size}}catch(e){return null}};
const SAME_TIME=2000;      // 미러 → 주 폴더 순서로 바로 이어 씀: 이만큼 안이면 같이 쓴 것

function createWorks(dirs){
  const cache=new Map();      // 'id|key' → {sig, text, from}
  // 주 폴더 (+ iCloud 충돌 사본 "storyline 2.json") · 로컬 미러 · 가장 새 백업
  function candidates(id,key){
    const f=FILES[key],stem=f.replace('.json','');
    const main=scan(wdir(dirs.main,id),new RegExp('^'+stem+'( \\d+)?\\.json$')).map(c=>statOf(c.p)).filter(Boolean);
    const mirror=statOf(path.join(wdir(dirs.mirror,id),f));
    const out=[...main];
    if(mirror){
      const twin=main.find(c=>path.basename(c.p)===f);
      if(twin&&twin.size===mirror.size&&Math.abs(twin.m-mirror.m)<SAME_TIME)mirror.m=Math.max(mirror.m,twin.m)+.5;      // 같이 쓴 쌍: 미러를 먼저 읽게
      out.push(mirror);
    }
    let rest=[];
    if(key==='storyline_v1'){
      let names=[];try{names=fs.readdirSync(bdirOf(dirs,id)).filter(n=>BK.test(n)).sort().reverse()}catch(e){}
      const top=names.length?statOf(path.join(bdirOf(dirs,id),names[0])):null;
      if(top)out.push(top);
      rest=names.slice(1).map(n=>({p:path.join(bdirOf(dirs,id),n),m:0,size:0}));      // 맨 앞 것들이 모두 망가졌을 때만 (새 것부터)
    }
    return {list:out.sort((a,b)=>b.m-a.m),rest};
  }
  function loadOf(id,key){
    const isMain=key==='storyline_v1',ck=id+'|'+key;
    const {list,rest}=candidates(id,key),sig=list.map(c=>c.p+':'+c.m+':'+c.size).join('|');
    const hit=cache.get(ck);
    if(hit&&hit.sig===sig)return {text:hit.text,from:hit.from};
    for(const c of [...list,...rest]){
      let t;try{t=readText(c.p)}catch(e){continue}
      const o=valid(t);
      if(o&&(!isMain||okState(o))){cache.set(ck,{sig,text:t,from:c.p});return {text:t,from:c.p}}
    }
    cache.delete(ck);
    return {text:null,from:null};
  }
  // 미러 → 주 폴더 순서로 씀. 하나라도 되면 ok
  function writeOf(id,key,text){
    const f=FILES[key];let ok=false,err='';
    cache.delete(id+'|'+key);
    try{atomicWrite(path.join(wdir(dirs.mirror,id),f),text);ok=true}catch(e){err=String(e);logError('작품 저장 (로컬 사본)',e)}      // 로컬 미러
    try{atomicWrite(path.join(wdir(dirs.main,id),f),text);ok=true}catch(e){err=String(e);logError('작품 저장 (저장 폴더)',e)}        // iCloud 폴더
    return {ok,err};
  }
  function copy(from,to){      // 작품 복제: 있는 파일만
    for(const key of Object.keys(FILES)){const r=loadOf(from,key);if(r.text)writeOf(to,key,r.text)}
  }
  return {loadOf,writeOf,copy};
}
module.exports={createWorks};
