// GitHub 비공개 저장소 동기화 (Git 프로그램 없이 GitHub API 로)
//   저장소 안의 storyline/ 폴더에 작품 목록 · 앱 취향 · 작품 데이터를 올리고 받음 (자동 백업은 기기마다 따로)
//   언제 무엇을 받고 올릴지는 storage/syncCore.js (클라우드 동기화와 같이 씀), 여기는 GitHub 와 주고받는 방법만
//   평소에는 올리기만 자동(push) · 받기는 사용자가 누를 때만(sync). 다른 기기에서 고친 게 있는지는 check 로 확인만 함
//
// 주고받는 방식 (요청을 적게 · 한 번에)
//   1) 브랜치가 가리키는 커밋 번호만 물어봄 → 기억해 둔 것과 같으면 다른 기기가 고친 게 없음 (파일 목록도 안 받음)
//   2) 바뀌었으면 그 '커밋 번호'로 파일 목록을 받음: 커밋 번호로 받은 목록은 바뀌지 않으니 예전 목록이 올 일이 없음
//   3) 받을 파일은 한꺼번에 받고, 합치기는 이 기기 안에서 다 끝냄
//   4) 올릴 파일은 모아서 커밋 하나로: 브랜치를 옮길 때 그사이 다른 기기가 먼저 올렸으면 GitHub 가 거절 → 그때만 처음부터 다시
const fs=require('fs'),crypto=require('crypto');
const {atomicWrite}=require('./files');
const {logError}=require('./log');
const {tooNewData}=require('./dataVersion');
const {createSyncEngine,SyncError}=require('./syncCore');

const ROOT='storyline/',LIB='library.json';
const gitSha=t=>crypto.createHash('sha1').update(`blob ${Buffer.byteLength(t,'utf8')}\0`).update(t,'utf8').digest('hex');      // git 이 파일에 붙이는 지문과 같은 계산
const b64=t=>Buffer.from(t,'utf8').toString('base64');
const unb64=s=>Buffer.from(String(s).replace(/\s/g,''),'base64').toString('utf8');

// 이 기기의 동기화 기억을 파일 하나에
const fileState=statePath=>({
  read:()=>{try{return JSON.parse(fs.readFileSync(statePath,'utf8'))}catch(e){return {}}},
  write:st=>{try{atomicWrite(statePath,JSON.stringify(st,null,1))}catch(e){logError('동기화 상태 저장',e)}},
});

function createGitHubBackend({fetch,getConfig}){
  async function api(cfg,method,p,body){
    const r=await fetch(`https://api.github.com/repos/${cfg.repo}${p}`,{method,cache:'no-store',headers:{      // no-store: GitHub 응답은 60초 재사용 표시가 붙어 와서, 그대로 두면 예전 목록을 다시 씀
      Authorization:`Bearer ${cfg.token}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',
      ...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
    const text=await r.text();let data=null;try{data=text?JSON.parse(text):null}catch(e){}
    if(!r.ok){
      const msg=r.status===401?'토큰이 맞지 않아요':r.status===403?'토큰에 이 저장소 쓰기 권한이 없어요':r.status===404?'저장소를 찾을 수 없어요 (이름 · 토큰 권한 확인)':`GitHub 오류 ${r.status}${data&&data.message?': '+data.message:''}`;
      throw new SyncError(msg,r.status);
    }
    return data;
  }
  const refPath=cfg=>`/git/refs/heads/${cfg.branch.split('/').map(encodeURIComponent).join('/')}`;
  return {
    config(){const c=getConfig();if(!c||!c.repo||!c.token)return null;return {...c,branch:c.branch||'main'}},
    key:cfg=>`github:${cfg.repo}#${cfg.branch}`,
    legacyKey:st=>st.repo?`github:${st.repo}#${st.branch||'main'}`:null,
    sha:gitSha,
    /* 저장소 쪽 상태: 커밋 번호 · 파일 목록(지문). 커밋이 안 바뀌었으면 기억해 둔 목록을 그대로 씀 */
    async remote(cfg,st){
      let ref;
      try{ref=await api(cfg,'GET',refPath(cfg).replace('/git/refs/','/git/ref/'))}
      catch(e){
        if(e.status===409||e.status===404){      // 빈 저장소(409) · 아직 없는 브랜치(404): 저장소 자체가 있는지만 확인
          await api(cfg,'GET','');return {head:null,treeSha:null,files:{},empty:e.status===409};
        }
        throw e;
      }
      let head=ref.object.sha;
      if(st.head&&head!==st.head&&(st.seen||[]).includes(head))head=st.head;      // 이미 지나온 커밋을 가리키면(늦게 반영된 응답) 안 바뀐 걸로
      if(head===st.head&&st.remote&&st.treeSha)return {head,treeSha:st.treeSha,files:{...st.remote}};
      const t=await api(cfg,'GET',`/git/trees/${head}?recursive=1`);
      const files={};for(const x of t.tree||[])if(x.type==='blob'&&x.path.startsWith(ROOT))files[x.path.slice(ROOT.length)]=x.sha;
      return {head,treeSha:t.sha,files};
    },
    remember(st,R){      // 맞춘 커밋을 기억 (seen: 지나온 커밋들 — 브랜치가 잠깐 이 중 하나를 가리켜도 예전 걸로 되돌리지 않게)
      st.head=R.head;st.treeSha=R.treeSha;st.remote=R.files;
      if(R.head)st.seen=[...(st.seen||[]).filter(x=>x!==R.head),R.head].slice(-50);
    },
    blob:async(cfg,sha)=>unb64((await api(cfg,'GET',`/git/blobs/${sha}`)).content),
    /* 모은 파일을 커밋 하나로 올림. 그사이 다른 기기가 먼저 올렸으면 422 (처음부터 다시) */
    async commit(cfg,R,out){
      const rels=Object.keys(out);
      const message=`동기화${cfg.device?` (${cfg.device})`:''}: ${rels.length===1?rels[0]:`${rels[0]} 외 ${rels.length-1}개`}`;
      const tree=await api(cfg,'POST','/git/trees',{...(R.treeSha?{base_tree:R.treeSha}:{}),tree:rels.map(rel=>({path:ROOT+rel,mode:'100644',type:'blob',content:out[rel]}))});
      const c=await api(cfg,'POST','/git/commits',{message,tree:tree.sha,parents:R.head?[R.head]:[]});
      if(R.head)await api(cfg,'PATCH',refPath(cfg),{sha:c.sha,force:false});
      else await api(cfg,'POST','/git/refs',{ref:`refs/heads/${cfg.branch}`,sha:c.sha});
      const files={...R.files};for(const rel of rels)files[rel]=gitSha(out[rel]);
      return {head:c.sha,treeSha:tree.sha,files,rels};
    },
    /* 빈 저장소엔 커밋 API 가 안 됨: 작품 목록 하나만 예전 방식으로 올려 첫 커밋을 만듦 */
    async seed(cfg,libText){
      await api(cfg,'PUT',`/contents/${ROOT}${LIB}`,{message:`동기화${cfg.device?` (${cfg.device})`:''}: ${LIB}`,content:b64(libText)});
    },
    async lastEdit(cfg,rel){
      const cs=await api(cfg,'GET',`/commits?sha=${encodeURIComponent(cfg.branch)}&path=${encodeURIComponent(ROOT+rel)}&per_page=1`);
      const c=Array.isArray(cs)&&cs[0]&&cs[0].commit;if(!c)return null;
      const m=/^동기화 \((.+?)\):/.exec(c.message||'');
      return {at:Date.parse(c.author&&c.author.date||c.committer&&c.committer.date)||null,from:m?m[1]:null};
    },
  };
}
function createSync({store,fetch,getConfig,statePath,wait}){
  return createSyncEngine({store,backend:createGitHubBackend({fetch,getConfig}),state:fileState(statePath),log:logError,tooNewData,...(wait?{wait}:{})});
}
module.exports={createSync,gitSha,fileState};
