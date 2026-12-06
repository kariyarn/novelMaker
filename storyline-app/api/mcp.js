// Claude 연결 · 원격 MCP 서버 (claude.ai/customize/connectors → ＋ 추가 → 사용자 지정 커넥터 추가 → https://<웹 주소>/api/mcp)
//   Streamable HTTP: POST 로 JSON-RPC 를 받아 JSON 으로 답함 (세션 · 스트림 없음). 로그인은 api/oauth.js
const {mcpFor,sb}=require('../mcp/remote');

const origin=req=>`https://${req.headers['x-forwarded-host']||req.headers.host}`;
async function bodyOf(req){
  if(req.body!==undefined&&req.body!==null&&typeof req.body!=='string'&&!Buffer.isBuffer(req.body))return req.body;
  let t=typeof req.body==='string'?req.body:Buffer.isBuffer(req.body)?req.body.toString('utf8'):'';
  if(!t){const ch=[];for await(const c of req)ch.push(c);t=Buffer.concat(ch).toString('utf8')}
  return JSON.parse(t);
}
function unauthorized(req,res,why){
  res.statusCode=401;
  res.setHeader('WWW-Authenticate',`Bearer resource_metadata="${origin(req)}/.well-known/oauth-protected-resource"${why?`, error="invalid_token", error_description="${why}"`:''}`);
  res.setHeader('Content-Type','application/json');
  res.end(JSON.stringify({error:'unauthorized',error_description:why||'로그인이 필요해요'}));
}
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.method==='OPTIONS'){res.statusCode=204;res.end();return}
  if(req.method!=='POST'){res.statusCode=405;res.setHeader('Allow','POST');res.end();return}
  const m=/^Bearer\s+(.+)$/i.exec(req.headers.authorization||'');
  if(!m)return unauthorized(req,res);
  const token=m[1].trim();
  let msg;try{msg=await bodyOf(req)}catch(e){res.statusCode=400;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}}));return}
  const list=Array.isArray(msg)?msg:[msg];
  if(list.some(x=>x&&x.method==='tools/call')){      // 작품을 읽기 전에 로그인 표가 살아 있는지 (만료면 401 → Claude 가 새로 받음)
    try{await sb('GET','/auth/v1/user',{token})}catch(e){if(e.status===401||e.status===403)return unauthorized(req,res,'expired');throw e}
  }
  const mcp=mcpFor(token);
  const out=(await Promise.all(list.map(x=>mcp.handle(x)))).filter(Boolean);
  if(!out.length){res.statusCode=202;res.end();return}      // 알림만 왔으면 답 없음
  res.statusCode=200;res.setHeader('Content-Type','application/json');
  res.end(JSON.stringify(Array.isArray(msg)?out:out[0]));
};
