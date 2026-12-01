// Git 백업 스크립트 (tools/cloud-backup.js): 가짜 Supabase 에서 받아 폴더로 · 바뀐 것만 쓰고 · 서버에서 없어진 건 지움
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),os=require('os'),http=require('http');
const {fakeSupabase}=require('./fakeSupabase');

function serveFake(sb){
  const srv=http.createServer((req,res)=>{let body='';req.on('data',c=>{body+=c});req.on('end',async()=>{
    const r=await sb.fetch('http://x'+req.url,{method:req.method,headers:req.headers,body:body||undefined});
    res.writeHead(r.status,{'Content-Type':'application/json'});res.end(await r.text());
  })});
  return new Promise(ok=>srv.listen(0,'127.0.0.1',()=>ok({srv,url:`http://127.0.0.1:${srv.address().port}`})));
}
const lib=novels=>JSON.stringify({version:1,novels});
const work=name=>JSON.stringify({characters:[{id:'c1',name}],cards:[]});

test('클라우드 백업: 작품을 서버 경로 · 작품 이름 둘 다로 받고, 서버에서 없어진 건 지움', async()=>{
  const sb=fakeSupabase({key:'key'});const {srv,url}=await serveFake(sb);
  process.env.SL_URL=url;process.env.SL_KEY='key';
  delete require.cache[require.resolve('../tools/cloud-backup')];
  const {backup}=require('../tools/cloud-backup');
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'sl-backup-'));
  try{
    sb.setFile('u1','library.json',lib([{id:'w1',name:'장편/1부'},{id:'w2',name:'단편',archived:true}]));
    sb.setFile('u1','works/w1/storyline.json',work('도윤'));
    sb.setFile('u1','works/w2/storyline.json',work('하린'));
    sb.setFile('u1','works/../../evil.json','{}');      // 이상한 경로는 받지 않음
    sb.setFile('u2','works/w9/storyline.json',work('남의 글'));      // 다른 계정
    await assert.rejects(backup(out,{email:'me@x.com',password:'틀림'}),/400/);
    const r=await backup(out,{email:'me@x.com',password:'pw'});
    assert.deepEqual([r.works,r.changed,r.removed],[2,5,0]);
    assert.match(fs.readFileSync(path.join(out,'서버/works/w1/storyline.json'),'utf8'),/도윤/);
    assert.match(fs.readFileSync(path.join(out,'작품/장편_1부.json'),'utf8'),/도윤/);
    assert.ok(fs.existsSync(path.join(out,'작품/단편 (보관함).json')));
    assert.ok(!fs.existsSync(path.join(out,'evil.json'))&&!fs.existsSync(path.join(path.dirname(out),'evil.json')));
    assert.ok(!JSON.stringify(fs.readdirSync(path.join(out,'서버/works'))).includes('w9'));
    // 그대로면 아무것도 안 씀 · 작품을 지우면 백업 폴더에서도 빠짐
    assert.equal((await backup(out,{email:'me@x.com',password:'pw'})).changed,0);
    sb.del('u1','works/w2/storyline.json');sb.setFile('u1','library.json',lib([{id:'w1',name:'장편/1부'}]));
    const r3=await backup(out,{email:'me@x.com',password:'pw'});
    assert.equal(r3.removed,2);assert.ok(!fs.existsSync(path.join(out,'서버/works/w2')));
  }finally{srv.close();delete process.env.SL_URL;delete process.env.SL_KEY}
});
