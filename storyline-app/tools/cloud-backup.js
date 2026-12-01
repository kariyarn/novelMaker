// 클라우드(Supabase) 작품을 폴더로 받아 두기: Git 백업용 (GitHub Actions 가 매일 돌리고 커밋)
//   파일 하나로 혼자 돌아감 (설치할 것 없음 · Node 18+) — 백업 저장소에 그대로 복사해서 씀
//   사용: SL_EMAIL=… SL_PASSWORD=… node cloud-backup.js <받을 폴더>
//     SL_URL · SL_KEY 를 주지 않으면 앱과 같은 Supabase (storage/cloud.js 의 CLOUD)
//   받는 것: library.json (작품 목록) · prefs.json · works/<작품 id>/storyline.json (작품 글) · storyline_ui.json
//     + 읽기 쉬운 이름: 작품 이름 폴더 아래 같은 파일 (작품 id 를 몰라도 찾게)
//   서버에 없어진 파일은 폴더에서도 지움 (지운 건 Git 기록에 남음)
//   계정 정보는 화면 · 기록에 남기지 않음
const fs=require('fs'),path=require('path');
const URL_=process.env.SL_URL||'https://wqchssazvohazcrxsnxq.supabase.co';
const KEY=process.env.SL_KEY||'sb_publishable_gi_TENCKZmX5om2mb3-7xw_lV4OCnjS';

async function call(method,p,{token,body}={}){
  const r=await fetch(URL_+p,{method,headers:{apikey:KEY,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
  const text=await r.text();let data=null;try{data=text?JSON.parse(text):null}catch(e){}
  if(!r.ok)throw new Error(`${method} ${p.split('?')[0]} → ${r.status}${data&&(data.msg||data.message||data.error_description)?': '+(data.msg||data.message||data.error_description):''}`);
  return data;
}
const safe=s=>String(s||'').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/\s+/g,' ').trim().slice(0,80)||'이름 없음';
function writeIfChanged(file,text){
  fs.mkdirSync(path.dirname(file),{recursive:true});
  try{if(fs.readFileSync(file,'utf8')===text)return false}catch(e){}
  fs.writeFileSync(file,text);return true;
}
const pretty=t=>{try{return JSON.stringify(JSON.parse(t),null,1)+'\n'}catch(e){return t}};      // 줄 단위로 비교되게 (Git 기록이 읽기 쉬움)

async function backup(out,{email,password}){
  if(!email||!password)throw new Error('SL_EMAIL · SL_PASSWORD 가 필요해요 (저장소 Settings → Secrets → Actions)');
  const s=await call('POST','/auth/v1/token?grant_type=password',{body:{email,password}});
  const token=s.access_token;
  const rows=await call('GET','/rest/v1/sl_files?select=path,content,updated_at&order=path',{token});
  if(!Array.isArray(rows))throw new Error('서버 응답이 이상해요');
  const keep=new Set();let changed=0;
  const put=(rel,text)=>{keep.add(rel);if(writeIfChanged(path.join(out,rel),text))changed++};
  let lib=null;
  for(const r of rows){
    if(!/^(library\.json|prefs\.json|works\/[\w-]+\/storyline(_ui)?\.json)$/.test(r.path))continue;      // 모르는 경로는 받지 않음 (폴더 밖으로 못 나가게)
    put(path.join('서버',r.path),pretty(r.content));
    if(r.path==='library.json')try{lib=JSON.parse(r.content)}catch(e){}
  }
  // 작품 이름으로도: 작품 이름/storyline.json
  const names=new Map(),used=new Set();
  for(const n of (lib&&lib.novels)||[]){let nm=safe(n.name)+(n.archived?' (보관함)':'');while(used.has(nm))nm+=' '+n.id.slice(-4);used.add(nm);names.set(n.id,nm)}
  for(const r of rows){const m=/^works\/([\w-]+)\/storyline\.json$/.exec(r.path);if(m&&names.has(m[1]))put(path.join('작품',names.get(m[1])+'.json'),pretty(r.content))}
  // 서버에서 없어진 파일은 지움
  let removed=0;
  for(const top of ['서버','작품']){
    const walk=d=>{let es=[];try{es=fs.readdirSync(d,{withFileTypes:true})}catch(e){return}
      for(const e of es){const f=path.join(d,e.name);if(e.isDirectory()){walk(f);try{fs.rmdirSync(f)}catch(x){}}else if(!keep.has(path.relative(out,f))){fs.rmSync(f);removed++}}};
    walk(path.join(out,top));
  }
  return {files:keep.size,changed,removed,works:names.size};
}
if(require.main===module){
  const out=path.resolve(process.argv[2]||'backup');
  backup(out,{email:process.env.SL_EMAIL,password:process.env.SL_PASSWORD})
    .then(r=>console.log(`백업: 작품 ${r.works}개 · 파일 ${r.files}개 (바뀐 것 ${r.changed} · 지운 것 ${r.removed})`))
    .catch(e=>{console.error('백업 실패: '+e.message);process.exit(1)});
}
module.exports={backup};
