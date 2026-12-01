// 가짜 Supabase (메모리): 클라우드 동기화 테스트 · 웹 E2E 가 같이 씀
const {sha1}=require('../storage/sha1');

/* 가짜 Supabase: 로그인(비밀번호 · refresh) · sl_list · sl_push · sl_files 읽기 (supabase/schema.sql 과 같은 동작) */
function fakeSupabase({key='key'}={}){
  const users={'me@x.com':{id:'u1',pw:'pw'},'you@x.com':{id:'u2',pw:'pw'}};
  const tokens=new Map(),refreshes=new Map(),data=new Map(),count={};let n=0,expired=false;
  const db=uid=>{if(!data.has(uid))data.set(uid,{rev:0,files:new Map()});return data.get(uid)};
  const json=(status,o)=>({ok:status<300,status,text:async()=>JSON.stringify(o)});
  const issue=uid=>{const a='a'+(++n),r='r'+n;tokens.set(a,uid);refreshes.set(r,uid);return {access_token:a,refresh_token:r,expires_in:3600,user:{id:uid,email:Object.keys(users).find(k=>users[k].id===uid)}}};
  async function fetch(url,{method,headers:raw,body}){
    const headers={};for(const [k,v] of Object.entries(raw||{}))headers[k.toLowerCase()]=v;      // 브라우저는 머리글 이름을 소문자로
    const u=new URL(url),p=u.pathname,b=body?JSON.parse(body):null;
    count[method+' '+p]=(count[method+' '+p]||0)+1;
    if(headers.apikey!==key)return json(401,{message:'no apikey'});
    if(p==='/auth/v1/token'){
      if(u.searchParams.get('grant_type')==='password'){const x=users[b.email];return x&&x.pw===b.password?json(200,issue(x.id)):json(400,{error_description:'Invalid login credentials'})}
      const uid=refreshes.get(b.refresh_token);if(!uid)return json(400,{error_description:'Invalid Refresh Token'});
      refreshes.delete(b.refresh_token);return json(200,issue(uid));
    }
    const uid=tokens.get((headers.authorization||'').replace('Bearer ',''));
    if(!uid||expired){expired=false;return json(401,{message:'JWT expired'})}
    if(p==='/auth/v1/logout')return json(204,null);
    const D=db(uid);
    if(p==='/rest/v1/rpc/sl_list'){
      if(b.known!=null&&b.known===D.rev)return json(200,{rev:D.rev});
      return json(200,{rev:D.rev,files:[...D.files].map(([path,f])=>({path,sha:f.sha,device:f.device,at:f.at}))});
    }
    if(p==='/rest/v1/rpc/sl_push'){
      if(b.base_rev!==D.rev)return json(200,-1);
      for(const f of b.files)D.files.set(f.path,{sha:f.sha,content:f.content,device:b.device,at:new Date().toISOString()});
      return json(200,++D.rev);
    }
    if(p==='/rest/v1/sl_files'){
      const path=(u.searchParams.get('path')||'').replace(/^eq\./,''),sha=(u.searchParams.get('sha')||'').replace(/^eq\./,''),f=D.files.get(path);
      return json(200,f&&(!sha||f.sha===sha)?[{content:f.content,device:f.device,updated_at:f.at}]:[]);
    }
    return json(404,{message:'not found'});
  }
  return {fetch,count,db,expire(){expired=true},
    setFile(uid,path,text,device='다른 기기'){const D=db(uid);D.files.set(path,{sha:sha1(text),content:text,device,at:new Date().toISOString()});D.rev++}};
}
module.exports={fakeSupabase};
