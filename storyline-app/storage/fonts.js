// 올린 글꼴 (앱): 이 컴퓨터의 로컬 사본 폴더(data/fonts)에 하나씩 · 동기화로 다른 기기(앱 · 웹 · 폰)와 같이 씀 (storage/storeCore.js)
//   <id>.json   {name, data: base64}   한 번 올리면 바뀌지 않음
//   index.json  [{id, name, size}]     목록만 따로 (큰 글꼴 파일을 열지 않고 목록을 알게)
//   gone.json   [id]                   이 기기에서 지운 글꼴: 서버에 남아 있어도 다시 받지 않음
const fs=require('fs'),path=require('path');
const {atomicWrite,valid}=require('./files');
const {logError}=require('./log');

function createFonts(dirs){
  const dir=path.join(dirs.mirror,'fonts'),f=n=>path.join(dir,n);
  const readArr=n=>{try{const a=JSON.parse(fs.readFileSync(f(n),'utf8'));return Array.isArray(a)?a:[]}catch(e){return []}};
  let index=readArr('index.json'),gone=readArr('gone.json');
  const keep=(n,a)=>{try{atomicWrite(f(n),JSON.stringify(a))}catch(e){logError('글꼴 목록 저장',e)}};
  const okId=id=>/^[\w-]{1,64}$/.test(String(id||''));
  return {
    list:()=>index.map(x=>({...x})),
    read(id){if(!okId(id))return null;try{return fs.readFileSync(f(id+'.json'),'utf8')}catch(e){return null}},
    write(id,text){
      const o=valid(text);if(!okId(id)||!o||typeof o.data!=='string')return false;
      try{atomicWrite(f(id+'.json'),text)}catch(e){logError('글꼴 저장',e);return false}
      index=[...index.filter(x=>x.id!==id),{id,name:String(o.name||'글꼴'),size:text.length}];keep('index.json',index);
      if(gone.includes(id)){gone=gone.filter(x=>x!==id);keep('gone.json',gone)}
      return true;
    },
    remove(id){
      if(!okId(id))return false;
      try{fs.rmSync(f(id+'.json'),{force:true})}catch(e){logError('글꼴 지우기',e)}
      index=index.filter(x=>x.id!==id);keep('index.json',index);
      if(!gone.includes(id)){gone.push(id);keep('gone.json',gone)}
      return true;
    },
    gone:id=>gone.includes(id),
  };
}
module.exports={createFonts};
