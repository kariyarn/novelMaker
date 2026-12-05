// 작품 파일 읽기 (storage/works.js): 빠르게 읽는 길이 맞는 글을 고르는지
const test=require('node:test'),assert=require('node:assert');
const fs=require('fs'),path=require('path'),os=require('os'),zlib=require('zlib');
const {createWorks}=require('../storage/works');
const mk=()=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'works-'));return {main:path.join(d,'main'),mirror:path.join(d,'mirror')}};
const W=n=>JSON.stringify({characters:[],cards:[{id:'c',text:n}]});
const setTime=(p,ms)=>fs.utimesSync(p,ms/1000,ms/1000);

test('같이 쓴 주 폴더 · 미러: 미러를 읽고, 다른 기기(iCloud)가 주 폴더를 바꾸면 그걸 읽음', ()=>{
  const dirs=mk(),w=createWorks(dirs);
  w.writeOf('a','storyline_v1',W('하나'));
  assert.match(w.loadOf('a','storyline_v1').from,/mirror/);
  const mainF=path.join(dirs.main,'works','a','storyline.json');
  fs.writeFileSync(mainF,W('iCloud 에서 온 더 긴 글'));setTime(mainF,Date.now()+60000);
  const r=w.loadOf('a','storyline_v1');
  assert.match(r.from,/main/);assert.match(r.text,/iCloud/);
});

test('파일이 그대로면 다시 읽지 않고 · 바뀌면 다시 읽음', ()=>{
  const dirs=mk(),w=createWorks(dirs);
  w.writeOf('a','storyline_v1',W('하나'));
  const r1=w.loadOf('a','storyline_v1'),r2=w.loadOf('a','storyline_v1');
  assert.strictEqual(r1.text,r2.text);
  w.writeOf('a','storyline_v1',W('둘'));
  assert.match(w.loadOf('a','storyline_v1').text,/둘/);
});

test('작품 파일이 다 망가지면 백업에서 (가장 새 백업이 망가졌으면 그다음)', ()=>{
  const dirs=mk(),w=createWorks(dirs);
  w.writeOf('a','storyline_v1','{망가짐');
  const bd=path.join(dirs.main,'works','a','backups');fs.mkdirSync(bd,{recursive:true});
  fs.writeFileSync(path.join(bd,'storyline-20260101-000000.json.gz'),zlib.gzipSync(W('옛 백업')));
  fs.writeFileSync(path.join(bd,'storyline-20260102-000000.json.gz'),'망가진 백업');
  assert.match(w.loadOf('a','storyline_v1').text,/옛 백업/);
});
