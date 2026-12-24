// 가짜 Supabase (메모리): 클라우드 동기화 테스트 · 웹 E2E 가 같이 씀
const {sha1}=require('../storage/sha1');

/* 가짜 Supabase: 로그인(비밀번호 · refresh) · sl_list · sl_push · sl_files 읽기 (supabase/schema.sql 과 같은 동작) */
function fakeSupabase({key='key'}={}){
  const users={'me@x.com':{id:'u1',pw:'pw'},'you@x.com':{id:'u2',pw:'pw'}};
  const tokens=new Map(),refreshes=new Map(),data=new Map(),count={};let n=0,expired=false;
  const db=uid=>{if(!data.has(uid))data.set(uid,{rev:0,files:new Map(),versions:[],inbox:[]});return data.get(uid)};
  let iid=0;
  let vid=0,clock=0;      // clock: 시간을 앞으로 돌려 보기 (1시간 간격 흉내)
  const now=()=>Date.now()+clock;
  function keep(D,p,force){      // supabase/schema.sql 의 sl_keep 과 같은 규칙 (1시간에 하나 · 같은 글은 한 번)
    const f=D.files.get(p);if(!f)return;
    if(D.versions.some(v=>v.path===p&&v.sha===f.sha))return;
    if(!force&&D.versions.some(v=>v.path===p&&v.kept>now()-3600e3))return;
    D.versions.push({id:++vid,path:p,sha:f.sha,content:f.content,device:f.device,at:f.at,kept:now()});
  }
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
      for(const f of b.files)if(/^works\/[^/]+\/storyline\.json$/.test(f.path))keep(D,f.path,false);
      for(const f of b.files)D.files.set(f.path,{sha:f.sha,content:f.content,device:b.device,at:new Date().toISOString()});
      return json(200,++D.rev);
    }
    if(p==='/rest/v1/rpc/sl_keep'){keep(D,b.p,!!b.force);return json(204,null)}
    if(p==='/rest/v1/rpc/sl_versions_list')return json(200,D.versions.filter(v=>v.path===b.p).sort((a,c)=>c.kept-a.kept).map(v=>({id:v.id,at:v.at,kept:new Date(v.kept).toISOString(),device:v.device,size:v.content.length})));
    if(p==='/rest/v1/sl_versions'){const id=+(u.searchParams.get('id')||'').replace(/^eq\./,'');const v=D.versions.find(x=>x.id===id);return json(200,v?[{content:v.content}]:[])}
    if(p==='/rest/v1/sl_files'){
      if(!u.searchParams.get('path'))return json(200,[...D.files].sort(([a],[b])=>a<b?-1:1).map(([path,f])=>({path,content:f.content,updated_at:f.at})));      // 전체 (tools/cloud-backup.js)
      const lk=/^like\.(.*)\*$/.exec(u.searchParams.get('path')||'');if(lk)return json(200,[...D.files].filter(([p])=>p.startsWith(lk[1])).map(([,f])=>({content:f.content})));
      const path=(u.searchParams.get('path')||'').replace(/^eq\./,''),sha=(u.searchParams.get('sha')||'').replace(/^eq\./,''),f=D.files.get(path);
      return json(200,f&&(!sha||f.sha===sha)?[{content:f.content,device:f.device,updated_at:f.at}]:[]);
    }
    if(p==='/rest/v1/rpc/sl_inbox_take'){const out=D.inbox.filter(r=>!b.w||r.work===b.w);D.inbox=D.inbox.filter(r=>!out.includes(r));return json(200,out)}
    if(p==='/rest/v1/sl_inbox'){      // Claude 제안함 (mcp/remote.js 가 넣고 · 앱 · 웹이 받고 지움)
      if(method==='POST'){(Array.isArray(b)?b:[b]).forEach(x=>D.inbox.push({id:++iid,work:x.work,reason:x.reason||'',items:x.items,created_at:new Date().toISOString()}));return json(201,null)}
      if(method==='DELETE'){const m=(u.searchParams.get('id')||'').match(/^in\.\((.*)\)$/),ids=(m?m[1]:'').split(',').map(Number);D.inbox=D.inbox.filter(r=>!ids.includes(r.id));return json(204,null)}
      const w=(u.searchParams.get('work')||'').replace(/^eq\./,'');return json(200,D.inbox.filter(r=>!w||r.work===w));
    }
    return json(404,{message:'not found'});
  }
  return {fetch,count,db,inbox(uid,work,items,reason=''){db(uid).inbox.push({id:++iid,work,reason,items,created_at:new Date().toISOString()})},del(uid,path){const D=db(uid);D.files.delete(path);D.rev++},expire(){expired=true},later(ms){clock+=ms},
    setFile(uid,path,text,device='다른 기기'){const D=db(uid);D.files.set(path,{sha:sha1(text),content:text,device,at:new Date().toISOString()});D.rev++}};
}
module.exports={fakeSupabase};
