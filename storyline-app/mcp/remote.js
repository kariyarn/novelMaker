// Claude 연결 · 원격 (claude.ai 사용자 지정 커넥터 · 폰): Vercel 함수(api/mcp.js · api/oauth.js)가 씀
//   로그인: 클라우드 동기화와 같은 Supabase 계정. OAuth 2.1(PKCE) 로 claude.ai 가 로그인하면
//     우리 서버는 아무것도 저장하지 않고(상태 없음) Supabase 로그인 표(access · refresh token)를 그대로 Claude 에 넘김
//     → Claude 가 가진 표로는 그 계정의 작품만 읽고 쓸 수 있음 (Supabase RLS)
//   인가 코드: 로그인 표 + PKCE 값을 서버 비밀(MCP_SECRET 환경 변수)로 암호화한 것 (5분)
//   작품 읽기: sl_files 의 library.json · works/<id>/storyline.json
//   제안: sl_inbox 표 (supabase/schema.sql) → 앱 · 웹이 받아서 'Claude 제안' 포스트잇으로
const crypto=require('crypto');
const {CLOUD}=require('../storage/cloud');
const {createMcp}=require('./server');

const SB_URL=process.env.SUPABASE_URL||CLOUD.url,SB_KEY=process.env.SUPABASE_KEY||CLOUD.key;
const CODE_TTL=5*60*1000;
// Claude 가 로그인을 마치고 돌아갈 곳: 이 목록만 (다른 곳으로 코드를 보내지 않게)
const REDIRECT_OK=u=>{try{const x=new URL(u);
  if(x.protocol==='https:'&&['claude.ai','claude.com'].includes(x.hostname)&&x.pathname==='/api/mcp/auth_callback')return true;
  if(x.protocol==='http:'&&['localhost','127.0.0.1'].includes(x.hostname))return true;      // Claude Code · 데스크톱이 내 컴퓨터에서 받는 경우
  return false}catch(e){return false}};

const b64u=b=>Buffer.from(b).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64u=s=>Buffer.from(String(s).replace(/-/g,'+').replace(/_/g,'/'),'base64');
function key(){
  const s=process.env.MCP_SECRET;
  if(!s||s.length<16)throw new Error('서버 설정이 덜 됐어요: Vercel 환경 변수 MCP_SECRET(16자 이상)을 넣어 주세요');
  return crypto.createHash('sha256').update('novelmaker-mcp:'+s).digest();
}
function seal(obj){
  const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key(),iv);
  const body=Buffer.concat([c.update(JSON.stringify(obj),'utf8'),c.final()]);
  return b64u(Buffer.concat([iv,c.getAuthTag(),body]));
}
function unseal(s){
  try{const b=unb64u(s),iv=b.subarray(0,12),tag=b.subarray(12,28),body=b.subarray(28);
    const d=crypto.createDecipheriv('aes-256-gcm',key(),iv);d.setAuthTag(tag);
    return JSON.parse(Buffer.concat([d.update(body),d.final()]).toString('utf8'))}catch(e){return null}
}
const pkce=v=>b64u(crypto.createHash('sha256').update(String(v)).digest());

/* ---------- Supabase ---------- */
async function sb(method,p,{token,body,form}={}){
  const headers={apikey:SB_KEY,...(token?{Authorization:'Bearer '+token}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{}),...(form?{Prefer:form}:{})};
  const r=await fetch(SB_URL+p,{method,headers,body:body!==undefined?JSON.stringify(body):undefined});
  const t=await r.text();let d=null;try{d=t?JSON.parse(t):null}catch(e){}
  if(!r.ok){const e=new Error((d&&(d.msg||d.message||d.error_description||d.error))||('Supabase '+r.status));e.status=r.status;e.code=d&&d.code;throw e}
  return d;
}
const signIn=(email,password)=>sb('POST','/auth/v1/token?grant_type=password',{body:{email:String(email||'').trim(),password:String(password||'')}});
const refresh=rt=>sb('POST','/auth/v1/token?grant_type=refresh_token',{body:{refresh_token:rt}});
const tokenOut=d=>({access_token:d.access_token,token_type:'Bearer',expires_in:d.expires_in||3600,refresh_token:d.refresh_token});

/* 그 계정의 작품을 읽는 source (mcp/server.js) */
function remoteSource(token){
  const file=async p=>{const rows=await sb('GET',`/rest/v1/sl_files?select=content&path=eq.${encodeURIComponent(p)}`,{token});return Array.isArray(rows)&&rows[0]?rows[0].content:null};
  return {
    async works(){
      const t=await file('library.json');let lib=null;try{lib=t?JSON.parse(t):null}catch(e){}
      if(!lib||!Array.isArray(lib.novels))return [];
      const gone=new Set(lib.deleted||[]);
      return lib.novels.filter(n=>n&&n.id&&!gone.has(n.id)).map(n=>({id:n.id,name:n.name||'새 작품',archived:!!n.archived,updated:n.updated||0,stats:n.stats||null,current:false}));
    },
    async load(id){
      if(!/^[\w-]+$/.test(id))return null;
      const t=await file(`works/${id}/storyline.json`);
      try{const o=t?JSON.parse(t):null;return o&&Array.isArray(o.characters)&&Array.isArray(o.cards)?o:null}catch(e){return null}
    },
    async feedback(kind,id){      // 리포트 · 사용 기록: sl_files 의 feedback/<머리글자>-<id>.json
      const q=id?'eq.'+encodeURIComponent(`feedback/${kind}-${id}.json`):'like.'+encodeURIComponent(`feedback/${kind}-*`);
      const rows=await sb('GET',`/rest/v1/sl_files?select=content&path=${q}`,{token});
      return (Array.isArray(rows)?rows:[]).map(r=>{try{return JSON.parse(r.content)}catch(e){return null}}).filter(Boolean);
    },
    async propose(id,items,meta){
      try{await sb('POST','/rest/v1/sl_inbox',{token,body:{work:id,reason:(meta&&meta.reason)||'',items},form:'return=minimal'})}
      catch(e){
        if(e.status===404||e.code==='PGRST205'||e.code==='42P01')return {ok:false,message:'서버에 제안함 표가 없어요: supabase/schema.sql 을 Supabase SQL Editor 에서 한 번 더 실행해 주세요'};
        throw e;
      }
      return {ok:true,message:'앱이나 웹에서 이 작품을 열어 두면 1~5분 안에 ‘Claude 제안’ 포스트잇으로 들어가요.'};
    },
  };
}
const mcpFor=token=>createMcp({source:remoteSource(token),version:'1.0.0'});

module.exports={REDIRECT_OK,seal,unseal,pkce,signIn,refresh,tokenOut,remoteSource,mcpFor,sb,CODE_TTL,b64u};
