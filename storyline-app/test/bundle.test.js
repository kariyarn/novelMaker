// 설치본 · 업데이트에 들어가는 앱 폴더(tools/bundle.js)에 빠진 파일이 없는지
// (예전에 맥 설치본에서 claudeLink.js 가 빠져, 새로 깐 앱이 켜지지 않던 일이 있었음)
const test=require('node:test'),assert=require('node:assert');
const fs=require('fs'),os=require('os'),path=require('path');
const {stage}=require('../tools/bundle');

test('묶은 앱: 서로 부르는 파일이 모두 들어 있고, 화면은 묶은 파일 하나씩만 부름', ()=>{
  const d=stage(fs.mkdtempSync(path.join(os.tmpdir(),'sl-bundle-')));
  try{
    const seen=new Set(),miss=[];
    const visit=f=>{if(seen.has(f))return;seen.add(f);
      for(const [,r] of fs.readFileSync(f,'utf8').matchAll(/require\(\s*'(\.[^']+)'\s*\)/g)){const p=path.resolve(path.dirname(f),r),t=[p,p+'.js'].find(x=>fs.existsSync(x)&&fs.statSync(x).isFile());if(t){if(t.endsWith('.js'))visit(t)}else miss.push(path.relative(d,f)+' → '+r)}};
    ['main.js','preload.js','terminal/memo.js','note/preload.js',...fs.readdirSync(path.join(d,'mcp')).map(f=>'mcp/'+f)].forEach(f=>visit(path.join(d,f)));
    for(const page of ['index.html','note/note.html']){const f=path.join(d,page);
      for(const [,u] of fs.readFileSync(f,'utf8').matchAll(/(?:src|href)="([^"#:]+\.(?:js|css))"/g))if(!fs.existsSync(path.resolve(path.dirname(f),u)))miss.push(page+' → '+u)}
    assert.deepEqual(miss,[]);
    const html=fs.readFileSync(path.join(d,'index.html'),'utf8');
    assert.equal((html.match(/<script/g)||[]).length,1);assert.equal((html.match(/rel="stylesheet"/g)||[]).length,1);
  }finally{fs.rmSync(d,{recursive:true,force:true})}
});
