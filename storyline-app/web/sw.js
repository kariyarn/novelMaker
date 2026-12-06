// 웹 버전 서비스 워커: 인터넷이 없어도 앱이 열리게 (작품은 원래 브라우저 저장소에 남아 있음)
//   tools/build-web.js 가 FILES · VERSION 을 채워서 web-dist/sw.js 로 만듦 (사이트 맨 위에 있어야 모든 주소를 맡음)
//   규칙: 인터넷이 되면 언제나 서버의 새 파일 (받은 건 담아 둠) · 안 되면 담아 둔 파일
//         페이지를 담아 둔 것으로 열었으면 그 페이지의 나머지 파일도 담아 둔 것으로 (새 파일과 섞이지 않게)
//   같은 사이트 파일만 맡음 (서버(Supabase)와 주고받는 건 건드리지 않음)
const VERSION='__VERSION__';
const FILES=__FILES__;
const CACHE='storyline-'+VERSION;
const NET_WAIT=6000;      // 이보다 오래 걸리면 담아 둔 걸로 (끊길 듯 말 듯한 망)
const offlineClients=new Set();

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('storyline-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});

const keyOf=req=>{const u=new URL(req.url);return u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname};
async function cached(req){
  const c=await caches.open(CACHE);
  return (await c.match(keyOf(req)))||(await caches.match(keyOf(req)));      // 앞 버전의 담아 둔 것도 (새 버전을 아직 다 못 받았을 때)
}
async function fromNet(req){
  const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),NET_WAIT);
  try{
    const r=await fetch(req,{signal:ctl.signal,cache:'no-cache'});
    if(r.ok&&r.type==='basic'){const c=await caches.open(CACHE);await c.put(keyOf(req),r.clone())}
    return r;
  }finally{clearTimeout(t)}
}
self.addEventListener('fetch',e=>{
  const req=e.request,u=new URL(req.url);
  if(req.method!=='GET'||u.origin!==self.location.origin)return;
  if(/^\/(api|oauth|\.well-known)\//.test(u.pathname))return;      // Claude 연결(원격 커넥터 · 로그인): 담아 두지 않고 늘 서버로
  if(req.mode==='navigate'){
    e.respondWith((async()=>{
      try{const r=await fromNet(req);offlineClients.delete(e.resultingClientId);return r}
      catch(err){
        const r=await cached(new Request('/'));
        if(!r)throw err;
        if(e.resultingClientId)offlineClients.add(e.resultingClientId);
        return r;
      }
    })());
    return;
  }
  e.respondWith((async()=>{
    if(offlineClients.has(e.clientId)){const r=await cached(req);if(r)return r}
    try{return await fromNet(req)}
    catch(err){const r=await cached(req);if(r)return r;throw err}
  })());
});
