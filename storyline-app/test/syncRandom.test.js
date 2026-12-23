// 동기화 무작위 검사: 기기 두 대가 쓰고 · 지우고 · 올리고 · 받는 도중에도 저장함 (화면이 받은 글을 늦게 다시 읽는 것까지)
//   기기마다 자기 카드만 고치므로: 쓴 글은 모두 남고 · 지운 카드는 안 되살아나고 · 충돌은 0 이어야 함
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),os=require('os');
const {create}=require('../store');
const {createCloud}=require('../storage/cloud');
const {createSyncEngine,SyncError}=require('../storage/syncCore');
const {sha1}=require('../storage/sha1');
const {tooNewData}=require('../storage/dataVersion');
const {fakeSupabase}=require('./fakeSupabase');

const KEY='storyline_v1';
const random=s=>()=>(s=(s*1664525+1013904223)>>>0)/4294967296;
async function device(sb,name,dir){
  process.env.STORYLINE_DATA_DIR=dir;
  const store=create(path.join(dir,'userData')),bases=new Map(),D={name,store,during:null};let sess=null,st={};
  const fetch=async(u,o)=>{if(D.during)D.during();const r=await sb.fetch(u,o);if(D.during)D.during();return r};
  const cloud=createCloud({url:'https://sb.test',key:'key',fetch,session:{read:()=>sess,write:s=>{sess=s}},device:()=>name,sha:sha1,SyncError});
  D.sync=createSyncEngine({store,backend:cloud.backend,state:{read:()=>st,write:s=>{st=s}},bases:{get:(r,s)=>bases.get(r+'@'+s),set:(r,s,t)=>bases.set(r+'@'+s,t)},tooNewData,wait:async()=>{}});
  await cloud.signIn('me@x.com','pw');
  D.load=()=>{D.S=JSON.parse(store.load(KEY).text)};
  D.save=()=>store.save(KEY,JSON.stringify(D.S));
  return D;
}
async function play(seed,root){
  const r=random(seed*7919+3),sb=fakeSupabase(),A=await device(sb,'A',path.join(root,seed+'A'));
  A.S={characters:[{id:'c1',name:'조균',board:{}}],cards:[{id:'k0',kind:'scene',text:'처음'}],episodes:[{id:'e1',title:'1화',cardIds:[]}]};
  A.save();await A.sync.sync();
  const B=await device(sb,'B',path.join(root,seed+'B'));await B.sync.sync();A.load();B.load();
  const want=new Map([['k0','처음']]);let n=0;
  const write=D=>{
    const mine=D.S.cards.filter(c=>c.id.startsWith(D.name)),x=r(),ep=D.S.episodes[0];
    if(x<.45||!mine.length){const id=D.name+(++n);D.S.cards.unshift({id,kind:'scene',text:id});want.set(id,id);if(r()<.3)ep.cardIds.push(id)}
    else{
      const c=mine[Math.floor(r()*mine.length)];
      if(x<.85){c.text+='가';want.set(c.id,c.text)}
      else{D.S.cards=D.S.cards.filter(y=>y!==c);ep.cardIds=ep.cardIds.filter(y=>y!==c.id);want.delete(c.id)}
    }
    D.save();
  };
  for(let i=0;i<25;i++){
    const D=r()<.5?A:B,x=r();
    if(x<.5)write(D);
    else if(x<.7)await D.sync.push();
    else{D.during=()=>{if(r()<.3)write(D)};const q=await D.sync.sync();D.during=null;assert.equal(q.ok,true,q.error);if(r()<.6)D.load()}
  }
  for(let i=0;i<3;i++)for(const D of [A,B]){await D.sync.sync();D.load()}
  const sorted=m=>[...m].sort(([a],[b])=>a<b?-1:1);
  for(const D of [A,B]){
    assert.deepEqual(sorted(D.S.cards.map(c=>[c.id,c.text])),sorted(want),`#${seed} ${D.name}: 카드`);
    assert.deepEqual(D.S.syncConflicts||[],[],`#${seed} ${D.name}: 충돌`);
  }
}
test('동기화 무작위 60가지: 받는 도중에 써도 글이 사라지지 않고 · 지운 건 안 되살아나고 · 헛충돌 없음', async()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'storyline-random-'));
  try{for(let s=0;s<60;s++)await play(s,root)}finally{fs.rmSync(root,{recursive:true,force:true})}
});
