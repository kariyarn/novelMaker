// Claude 연결 · 원격 로그인 (OAuth 2.1 + PKCE, 상태 없음): claude.ai 커넥터가 이 순서로 부름
//   /.well-known/oauth-protected-resource   → 이 MCP 서버는 어디서 로그인하는지
//   /.well-known/oauth-authorization-server → 로그인 주소들
//   /oauth/register  (POST)  클라이언트 등록: 따로 저장하지 않음 (돌아갈 곳은 authorize 에서 허용 목록으로 검사)
//   /oauth/authorize (GET 화면 · POST 로그인)  클라우드 동기화 계정 이메일 · 비밀번호 → 인가 코드와 함께 Claude 로 돌려보냄
//   /oauth/token     (POST)  인가 코드 · refresh token → 로그인 표
//   vercel.json 의 rewrites 가 위 주소를 /api/oauth?r=… 로 보냄
const {REDIRECT_OK,seal,unseal,pkce,signIn,refresh,tokenOut,CODE_TTL}=require('../mcp/remote');

const origin=req=>`https://${req.headers['x-forwarded-host']||req.headers.host}`;
const esc=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function json(res,code,o){res.statusCode=code;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(o))}
function cors(res){res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization, MCP-Protocol-Version');res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS')}
async function form(req){
  if(req.body&&typeof req.body==='object'&&!Buffer.isBuffer(req.body))return req.body;
  let t=typeof req.body==='string'?req.body:Buffer.isBuffer(req.body)?req.body.toString('utf8'):'';
  if(!t){const ch=[];for await(const c of req)ch.push(c);t=Buffer.concat(ch).toString('utf8')}
  if(/json/.test(req.headers['content-type']||'')){try{return JSON.parse(t)}catch(e){return {}}}
  return Object.fromEntries(new URLSearchParams(t));
}
function queryOf(req){      // rewrites 뒤에 req.url 이 원래 주소일 수도, /api/oauth?r=… 일 수도 있어서 둘 다 봄
  const u=new URL(req.url,'http://x'),q={...(req.query&&typeof req.query==='object'?req.query:{}),...Object.fromEntries(u.searchParams)};
  if(!q.r){const m=u.pathname.match(/oauth-protected-resource|oauth-authorization-server|\/oauth\/(\w+)/);if(m)q.r=m[1]||(m[0].includes('protected')?'prm':'asm')}
  return q;
}

function page(res,p,err){
  res.statusCode=err?400:200;res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://claude.ai https://claude.com http://localhost:* http://127.0.0.1:*; frame-ancestors 'none'");
  const hid=['client_id','redirect_uri','state','code_challenge','code_challenge_method','scope','resource'].map(k=>p[k]!=null?`<input type="hidden" name="${k}" value="${esc(p[k])}">`:'').join('');
  res.end(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>노벨메이커 · Claude 연결</title>
<style>body{font:15px -apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo',sans-serif;background:#f5f5f7;color:#1d1d1f;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0}
form{background:#fff;padding:28px;border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.08);width:320px}h1{font-size:18px;margin:0 0 6px}p{color:#6e6e73;font-size:13px;line-height:1.5;margin:0 0 16px}
input[type=email],input[type=password]{width:100%;box-sizing:border-box;padding:10px 12px;margin:0 0 10px;border:1px solid #d2d2d7;border-radius:8px;font:inherit}
button{width:100%;padding:10px;border:0;border-radius:8px;background:#1d1d1f;color:#fff;font:inherit;cursor:pointer}.err{color:#d70015;font-size:13px;margin:0 0 10px}
@media (prefers-color-scheme:dark){body{background:#1c1c1e;color:#f5f5f7}form{background:#2c2c2e}input[type=email],input[type=password]{background:#1c1c1e;color:#f5f5f7;border-color:#48484a}button{background:#f5f5f7;color:#1d1d1f}}</style></head>
<body><form method="post" action="/oauth/authorize"><h1>✦ Claude 에 노벨메이커 연결</h1><p>클라우드 동기화에 쓰는 계정으로 로그인하면, Claude 가 이 계정의 작품(잠긴 작품 포함)을 읽고 ‘Claude 제안’을 넣을 수 있어요. 비밀번호는 Claude 에 넘기지 않아요.</p>
${err?`<div class="err">${esc(err)}</div>`:''}${hid}<input type="email" name="email" placeholder="이메일" autocomplete="username" required value="${esc(p.email||'')}"><input type="password" name="password" placeholder="비밀번호" autocomplete="current-password" required><button>로그인하고 연결</button></form></body></html>`);
}
function checkAuthz(p){
  if(p.response_type&&p.response_type!=='code')return '지원하지 않는 방식이에요 (response_type)';
  if(!REDIRECT_OK(p.redirect_uri))return '허용하지 않는 돌아갈 주소예요 (redirect_uri)';
  if(!p.code_challenge||(p.code_challenge_method&&p.code_challenge_method!=='S256'))return 'PKCE(S256)가 필요해요';
  return '';
}
const back=(p,q)=>{const u=new URL(p.redirect_uri);Object.entries(q).forEach(([k,v])=>{if(v!=null)u.searchParams.set(k,v)});if(p.state!=null)u.searchParams.set('state',p.state);return u.href};

module.exports=async(req,res)=>{
  cors(res);
  if(req.method==='OPTIONS'){res.statusCode=204;res.end();return}
  const q=queryOf(req),r=q.r||'',base=origin(req);
  try{
    if(r==='prm')return json(res,200,{resource:base+'/api/mcp',authorization_servers:[base],bearer_methods_supported:['header'],resource_name:'노벨메이커'});
    if(r==='asm')return json(res,200,{issuer:base,authorization_endpoint:base+'/oauth/authorize',token_endpoint:base+'/oauth/token',registration_endpoint:base+'/oauth/register',
      response_types_supported:['code'],grant_types_supported:['authorization_code','refresh_token'],code_challenge_methods_supported:['S256'],token_endpoint_auth_methods_supported:['none'],scopes_supported:['novels']});
    if(r==='register'){
      if(req.method!=='POST')return json(res,405,{error:'invalid_request'});
      const b=await form(req),uris=Array.isArray(b.redirect_uris)?b.redirect_uris:[];
      if(!uris.length||!uris.every(REDIRECT_OK))return json(res,400,{error:'invalid_redirect_uri',error_description:'허용하지 않는 돌아갈 주소예요'});
      return json(res,201,{client_id:'novelmaker-claude',client_id_issued_at:Math.floor(Date.now()/1000),redirect_uris:uris,token_endpoint_auth_method:'none',grant_types:['authorization_code','refresh_token'],response_types:['code'],client_name:b.client_name||'Claude'});
    }
    if(r==='authorize'){
      const p=req.method==='POST'?await form(req):q;
      const bad=checkAuthz(p);
      if(bad){res.statusCode=400;res.setHeader('Content-Type','text/plain; charset=utf-8');res.end(bad);return}
      if(req.method!=='POST')return page(res,p);
      let d;
      try{d=await signIn(p.email,p.password)}
      catch(e){return page(res,p,e.status===400?'이메일이나 비밀번호가 맞지 않아요':e.status===429?'잠시 뒤에 다시 해 주세요 (시도가 너무 많아요)':'로그인하지 못했어요: '+e.message)}
      const code=seal({a:d.access_token,f:d.refresh_token,e:d.expires_in||3600,c:p.code_challenge,u:p.redirect_uri,x:Date.now()+CODE_TTL});
      res.statusCode=302;res.setHeader('Location',back(p,{code}));res.setHeader('Cache-Control','no-store');res.end();return;
    }
    if(r==='token'){
      if(req.method!=='POST')return json(res,405,{error:'invalid_request'});
      const b=await form(req);
      if(b.grant_type==='authorization_code'){
        const c=unseal(b.code);
        if(!c||c.x<Date.now())return json(res,400,{error:'invalid_grant',error_description:'인가 코드가 없거나 지났어요'});
        if(b.redirect_uri&&b.redirect_uri!==c.u)return json(res,400,{error:'invalid_grant',error_description:'redirect_uri 가 달라요'});
        if(!b.code_verifier||pkce(b.code_verifier)!==c.c)return json(res,400,{error:'invalid_grant',error_description:'PKCE 확인 실패'});
        return json(res,200,{access_token:c.a,token_type:'Bearer',expires_in:c.e,refresh_token:c.f});
      }
      if(b.grant_type==='refresh_token'){
        if(!b.refresh_token)return json(res,400,{error:'invalid_request'});
        try{return json(res,200,tokenOut(await refresh(b.refresh_token)))}
        catch(e){
          if(e.status===400||e.status===401||e.status===403)return json(res,400,{error:'invalid_grant',error_description:'다시 로그인해 주세요'});
          return json(res,503,{error:'temporarily_unavailable',error_description:'잠시 뒤에 다시 해 주세요'});      // 서버가 잠깐 안 될 때 로그인을 끊지 않게
        }
      }
      return json(res,400,{error:'unsupported_grant_type'});
    }
    return json(res,404,{error:'not_found'});
  }catch(e){return json(res,500,{error:'server_error',error_description:e.message||String(e)})}
};
