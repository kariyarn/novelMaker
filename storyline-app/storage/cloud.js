// 클라우드 동기화 (Supabase): 로그인 · 서버와 주고받기. 앱(Node)과 웹(브라우저)이 같이 씀
//   언제 무엇을 받고 올릴지는 storage/syncCore.js, 여기는 서버와 주고받는 방법만
//   서버 쪽 표 · 함수는 supabase/schema.sql
//   로그인은 이메일 + 비밀번호 (계정은 Supabase 대시보드에서 만듦). 로그인 정보(refresh token)는 session 이 보관
//     앱: OS 열쇠고리로 암호화해서 파일에 (main.js) · 웹: 브라우저 저장소에 (web/boot.js)
const CLOUD={url:'https://wqchssazvohazcrxsnxq.supabase.co',key:'sb_publishable_gi_TENCKZmX5om2mb3-7xw_lV4OCnjS'};      // 공개용 주소 · 키 (비밀 아님: 계정마다 자기 것만 읽고 쓰게 서버가 막음)

const CLOUD_TIMEOUT=30*1000;      // 한 번 주고받는 데 이보다 오래 걸리면 포기 (지하철처럼 끊길 듯 말 듯한 망에서 '받는 중…'에 계속 멈추지 않게)

function createCloud({url=CLOUD.url,key=CLOUD.key,fetch,session,device=()=>'',sha,SyncError,now=Date.now,timeout=CLOUD_TIMEOUT}){
  const fail=(msg,status)=>new SyncError(msg,status);
  async function call(method,p,{body,token}={}){
    const ac=typeof AbortController==='function'?new AbortController():null;
    let timer=0;
    const late=new Promise((_,no)=>{timer=setTimeout(()=>{no(fail('서버가 너무 오래 답하지 않아요 (인터넷 연결 확인)',0));if(ac)ac.abort()},timeout)});
    late.catch(()=>{});
    let r,text;
    try{
      try{r=await Promise.race([fetch(url+p,{method,cache:'no-store',...(ac?{signal:ac.signal}:{}),headers:{apikey:key,...(token?{Authorization:'Bearer '+token}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},body:body!==undefined?JSON.stringify(body):undefined}),late])}
      catch(e){throw e instanceof SyncError?e:fail('서버에 연결하지 못했어요 (인터넷 연결 확인)',0)}
      try{text=await Promise.race([r.text(),late])}
      catch(e){throw e instanceof SyncError?e:fail('서버에서 받다가 끊겼어요 (인터넷 연결 확인)',0)}
    }finally{clearTimeout(timer)}
    let data=null;try{data=text?JSON.parse(text):null}catch(e){}
    if(!r.ok){
      const m=data&&(data.msg||data.message||data.error_description||data.error);
      throw fail(r.status===401||r.status===403?'로그인이 풀렸어요. 다시 로그인해 주세요':`서버 오류 ${r.status}${m?': '+m:''}`,r.status);
    }
    return data;
  }

  /* ---------- 로그인 ---------- */
  const keep=d=>{const s={access:d.access_token,refresh:d.refresh_token,exp:d.expires_at?d.expires_at*1000:now()+(d.expires_in||3600)*1000,user:{id:d.user&&d.user.id,email:d.user&&d.user.email}};session.write(s);return s};
  async function signIn(email,password){
    try{const d=await call('POST','/auth/v1/token?grant_type=password',{body:{email:String(email).trim(),password}});return {ok:true,user:keep(d).user}}
    catch(e){
      const msg=e.status===400?'이메일이나 비밀번호가 맞지 않아요':e.status===429?'잠시 뒤에 다시 해 주세요 (시도가 너무 많아요)':e.message;
      return {ok:false,error:msg};
    }
  }
  async function signOut(){
    const s=session.read();session.write(null);
    if(s&&s.access)try{await call('POST','/auth/v1/logout',{token:s.access,body:{}})}catch(e){}      // 서버 쪽 로그인도 끊음 (실패해도 이 기기는 이미 끊김)
  }
  const user=()=>{const s=session.read();return s&&s.refresh?s.user:null};
  let refreshing=null;
  async function refresh(){      // 동시에 여러 번 부르면 한 번만 (refresh token 은 한 번 쓰면 바뀜)
    if(refreshing)return refreshing;
    refreshing=(async()=>{
      const s=session.read();if(!s||!s.refresh)throw fail('로그인해 주세요',401);
      try{return keep(await call('POST','/auth/v1/token?grant_type=refresh_token',{body:{refresh_token:s.refresh}}))}
      catch(e){if(e.status===400||e.status===401){session.write(null);throw fail('로그인이 풀렸어요. 다시 로그인해 주세요',401)}throw e}
    })().finally(()=>{refreshing=null});
    return refreshing;
  }
  async function token(){
    let s=session.read();if(!s||!s.refresh)throw fail('로그인해 주세요',401);
    if(!s.access||s.exp-now()<60*1000)s=await refresh();
    return s.access;
  }
  async function api(method,p,body){      // 로그인 표가 만료됐으면 한 번 새로 받고 다시
    try{return await call(method,p,{body,token:await token()})}
    catch(e){if(e.status!==401)throw e;await refresh();return call(method,p,{body,token:await token()})}
  }

  /* ---------- 동기화 상대 (syncCore 의 backend) ---------- */
  const backend={
    config(){const u=user();return u?{user:u.id,email:u.email,device:device()}:null},
    key:cfg=>'cloud:'+cfg.user,
    sha,
    async remote(cfg,st){
      const known=st.head!=null&&st.remote?st.head:null;
      const d=await api('POST','/rest/v1/rpc/sl_list',{known});
      if(!d||typeof d.rev!=='number')throw fail('서버 준비가 안 됐어요 (supabase/schema.sql 실행 확인)',500);
      if(!d.files)return {head:d.rev,files:{...st.remote}};
      const files={},meta={};for(const f of d.files){files[f.path]=f.sha;meta[f.path]={at:Date.parse(f.at)||null,from:f.device||null}}
      return {head:d.rev,files,meta};
    },
    remember(st,R){st.head=R.head;st.remote=R.files},
    async blob(cfg,s,rel){
      const rows=await api('GET',`/rest/v1/sl_files?select=content&path=eq.${encodeURIComponent(rel)}&sha=eq.${encodeURIComponent(s)}`);
      if(!Array.isArray(rows)||!rows.length)throw fail('서버에 그 버전이 없어요',404);
      return rows[0].content;
    },
    async commit(cfg,R,out){
      const rels=Object.keys(out),files=rels.map(path=>({path,sha:sha(out[path]),content:out[path]}));
      const rev=await api('POST','/rest/v1/rpc/sl_push',{base_rev:R.head||0,files,device:cfg.device||null});
      if(typeof rev!=='number'||rev<0)throw fail('다른 기기가 먼저 올렸어요',409);
      const next={...R.files};for(const f of files)next[f.path]=f.sha;
      return {head:rev,files:next,rels};
    },
    async lastEdit(cfg,rel,R){
      if(R.meta&&R.meta[rel])return R.meta[rel];
      const rows=await api('GET',`/rest/v1/sl_files?select=device,updated_at&path=eq.${encodeURIComponent(rel)}`);
      return rows&&rows[0]?{at:Date.parse(rows[0].updated_at)||null,from:rows[0].device||null}:null;
    },
  };
  /* ---------- 서버 백업: 작품 글의 지난 버전 (supabase/schema.sql 의 sl_versions) ---------- */
  const backups={
    async list(rel){      // → [{id, at, kept, device, size}] 최근 것부터
      const d=await api('POST','/rest/v1/rpc/sl_versions_list',{p:rel});
      return (Array.isArray(d)?d:[]).map(v=>({id:v.id,at:Date.parse(v.at)||null,kept:Date.parse(v.kept)||null,device:v.device||'',size:v.size||0}));
    },
    async read(id){
      const rows=await api('GET',`/rest/v1/sl_versions?select=content&id=eq.${encodeURIComponent(id)}`);
      if(!Array.isArray(rows)||!rows.length)throw fail('그 백업을 찾을 수 없어요',404);
      return rows[0].content;
    },
    keep:rel=>api('POST','/rest/v1/rpc/sl_keep',{p:rel,force:true}),      // 지금 서버에 있는 글을 바로 백업으로 (복구 직전에)
  };
  /* ---------- Claude 제안함 (supabase/schema.sql 의 sl_inbox · mcp/remote.js 가 넣음) ---------- */
  let noInbox=false;      // 표가 아직 없는 서버(schema.sql 을 다시 안 돌림): 이번 실행 동안은 다시 묻지 않음
  const inbox={
    async take(work){      // 받으면서 서버에서 지움 → [{id, work, reason, items, created_at}] 오래된 것부터 · 표가 없으면 []
      if(noInbox)return [];
      try{const rows=await api('POST','/rest/v1/rpc/sl_inbox_take',{w:work||null});return Array.isArray(rows)?rows:[]}
      catch(e){if(e.status===404){noInbox=true;return []}throw e}
    },
    async put(rows){      // 받았지만 넣지 못한 것을 돌려놓음 (웹: 그사이 작품이 바뀌거나 잠김)
      const body=(rows||[]).filter(r=>r&&r.work).map(r=>({work:r.work,reason:r.reason||'',items:r.items||[]}));
      if(body.length)await api('POST','/rest/v1/sl_inbox',body);
    },
  };
  /* ---------- 터미널 메모함: 같은 sl_inbox 표를 작품 이름만 'memo_<작품 id>' 로 나눠 씀 ----------
     메모를 모르는 옛 앱은 '<작품 id>' 줄만 가져가서 지우므로, 이름이 다르면 메모를 잃지 않음 (서버 쪽은 바꿀 것 없음)
     받기는 읽기 → 카드로 넣기 → 지우기 차례: 중간에 끊겨도 메모가 남고, 두 기기가 같이 받아도 카드 id 가 같아서 한 장 */
  const memos={
    async put(work,recs){      // recs: [{id, at, text}]
      if(recs.length)await api('POST','/rest/v1/sl_inbox',recs.map(({id,at,text})=>({work:'memo_'+work,reason:'',items:[{type:'memo',id,at,text}]})));
    },
    async list(work){      // → {ids:[서버 줄 번호], recs:[{id, at, text}]} 오래된 것부터
      let rows;try{rows=await api('GET',`/rest/v1/sl_inbox?select=id,items&work=eq.${encodeURIComponent('memo_'+work)}&order=id`)}
      catch(e){if(e.status===404)rows=[];else throw e}      // 표가 아직 없는 서버
      rows=Array.isArray(rows)?rows:[];
      return {ids:rows.map(r=>r.id),recs:rows.flatMap(r=>(Array.isArray(r.items)?r.items:[]).filter(x=>x&&x.type==='memo'))};
    },
    async drop(ids){if(ids.length)await api('DELETE',`/rest/v1/sl_inbox?id=in.(${ids.map(Number).join(',')})`)},
  };
  return {backend,backups,inbox,memos,signIn,signOut,user};
}
/* global module */
if(typeof module!=='undefined')module.exports={createCloud,CLOUD};
