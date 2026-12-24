// 동기화 엔진 (주고받는 상대와 상관없는 부분): 앱(Node)과 웹(브라우저)이 같이 씀
//   상대(backend): 클라우드 서버(storage/cloud.js, Supabase) — 테스트는 가짜 서버(test/fakeSupabase.js)
//   파일마다 '마지막으로 맞춘 버전(지문)'을 기억해 두고, 어느 쪽이 바뀌었는지 보고 정함
//     한쪽만 바뀜 → 그쪽으로 맞춤
//     둘 다 바뀜   → 작품 목록은 합침 · 취향과 보기 상태는 이 기기 것 · 작품 글은 카드 단위로 합침 (storage/merge.js, 같은 글을 둘 다 고친 곳만 사용자가 고름)
//   pushOnly: 올리기만 (다른 기기가 고친 파일은 받기 전까지 건드리지 않음)
//
// backend 가 할 일
//   config()            설정 (없으면 null → 꺼짐)
//   key(cfg)            상대가 바뀌면 기억을 처음부터 (저장소 이름 · 계정)
//   sha(text)           글의 지문
//   remote(cfg,st)      → {head, files:{경로:지문}}   head 가 기억한 것과 같으면 바뀐 게 없음
//   remember(st,R)      맞춘 상태를 기억 (st.head · st.remote …)
//   blob(cfg,sha,rel)   지문으로 글 받기
//   commit(cfg,R,out)   모은 파일을 한 번에 올림 → {head, files, rels} · 그사이 다른 기기가 먼저 올렸으면 status 409/422 오류
//   lastEdit(cfg,rel,R) → {at, from}  그 파일을 언제 · 어느 기기에서 고쳤는지 (알림용)
// state:{read,write}    이 기기의 동기화 기억 (맞춘 지문 · 상대 목록 …)
// bases:{get,set}       (있으면) 마지막으로 맞춘 작품 글 사본: 양쪽에서 고쳤을 때 합치기 기준 (상대가 예전 글을 안 가지고 있어도 되게)
const LIB='library.json',PREFS='prefs.json';
const order=p=>p===LIB?0:p===PREFS?1:2;
const isSide=rel=>/^(fonts|feedback)\//.test(rel);      // 작품과 상관없는 딸린 파일: 서버에만 있어도 받고 · 작품 뒤에 하나씩 올림 (하나가 거절돼도 작품은 막히지 않게)
const isUse=rel=>rel.startsWith('feedback/u-');      // 사용 기록: 기기마다 자기 파일 · 이것만 바뀐 건 서둘러 받지 않음
const isWork=rel=>/\/storyline\.json$/.test(rel);
async function pmap(list,fn,n=6){      // 동시에 n 개씩
  let i=0;await Promise.all(Array.from({length:Math.min(n,list.length)},async()=>{while(i<list.length)await fn(list[i++])}));
}
class SyncError extends Error{constructor(msg,status){super(msg);this.status=status}}

function createSyncEngine({store,backend,state,bases=null,log=()=>{},tooNewData=()=>false,wait=ms=>new Promise(r=>setTimeout(r,ms))}){
  let running=null;
  // 지문은 같은 글이면 다시 계산하지 않음: 올리기는 고칠 때마다(5초 뒤) 모든 작품 파일의 지문을 보는데, 대부분은 그대로라서
  //   (문자열을 열쇠로 찾는 건 글자를 한 번 훑는 것뿐이라 SHA-1 계산보다 훨씬 빠름) · 너무 많이 쌓이지 않게 오래된 것부터 버림
  const shaMemo=new Map();
  const sha=t=>{
    let s=shaMemo.get(t);
    if(s!==undefined){shaMemo.delete(t);shaMemo.set(t,s);return s}
    s=backend.sha(t);shaMemo.set(t,s);
    if(shaMemo.size>120)shaMemo.delete(shaMemo.keys().next().value);
    return s;
  };

  /* 한 바퀴: 이 기기에서 받기 · 합치기를 끝내고, 올릴 파일을 모아서 돌려줌 */
  async function pass(cfg,st,R,res,pushOnly,cache,texts){
    const remoteF=R.files,base=st.files,out={};
    const blob=async(s,rel)=>{if(!cache.has(s)){const t=await backend.blob(cfg,s,rel);cache.set(s,t);texts.set(s,t)}return cache.get(s)};
    const baseText=async(s,rel)=>{const t=bases&&bases.get(rel,s);if(t!=null&&sha(t)===s){cache.set(s,t);return t}return blob(s,rel)};
    const look=rel=>{const L=store.syncRead(rel),Ls=L!=null?sha(L):null,Rs=remoteF[rel]||null,B=base[rel]||null;if(L!=null)texts.set(Ls,L);return {rel,L,Ls,Rs,B,localCh:Ls!==B,remoteCh:Rs!==B}};
    const tooNew=async rel=>{      // 다른 기기의 더 새 앱이 만든 작품 글: 받지도 합치지도 않음 (이 앱이 다루면 새 내용이 망가질 수 있음)
      if(!isWork(rel)||!remoteF[rel])return false;
      let d;try{d=JSON.parse(await blob(remoteF[rel],rel))}catch(e){return false}
      if(!tooNewData(d))return false;
      if(!res.needUpdate.includes(rel))res.needUpdate.push(rel);
      return true;
    };
    async function step(d){
      const {rel,L,Ls,Rs,localCh,remoteCh}=d;
      if(Ls===Rs){if(Rs)base[rel]=Rs;return}
      if(!pushOnly&&remoteCh&&Rs&&await tooNew(rel))return;      // 맞춘 버전(base)도 그대로: 앱을 업데이트한 뒤 받으면 됨 (그동안 이 기기 것은 올리지 않음)
      if(pushOnly){      // 올리기만: 다른 기기가 고친 파일은 받기 전까지 건드리지 않음 (덮어쓰면 그쪽 글이 사라짐) · 취향은 이 기기 것
        if(L==null||!localCh)return;
        if(remoteCh&&Rs&&rel===LIB){store.syncWrite(rel,await blob(Rs,rel));base[rel]=Rs;out[rel]=store.syncRead(rel);return}      // 작품 목록은 합쳐도 잃는 게 없음: 막으면 새 작품이 다른 기기에 영영 안 보임
        if(remoteCh&&Rs&&rel!==PREFS){if(!isUse(rel))res.blocked.push(rel);return}
        out[rel]=L;return;
      }
      if(remoteCh&&Rs&&(!localCh||L==null)){      // 받기
        const text=await blob(Rs,rel),d2=look(rel);
        if(d2.Ls!==Ls)return step(d2);      // 받는 사이에 이 기기에서 썼음: 덮으면 방금 쓴 카드가 사라짐 → 다시 보고 합침 (받은 글은 cache 에 있어 바로)
        store.syncWrite(rel,text);base[rel]=Rs;res.pulled.push(rel);
        const after=store.syncRead(rel);if(after!=null&&sha(after)!==Rs)out[rel]=after;      // 작품 목록처럼 합친 결과가 다르면 올림
        return;
      }
      if(L==null)return;      // 이 기기에 없는 파일: 상대 쪽은 지우지 않음
      if(remoteCh&&Rs){      // 둘 다 바뀜
        const text=await blob(Rs,rel);
        if(rel===LIB)store.syncWrite(rel,text);      // 합침
        else if(isWork(rel)){
          let bt=null;if(d.B)try{bt=await baseText(d.B,rel)}catch(e){log('동기화: 지난 버전 받기',e)}      // 마지막으로 맞춘 버전: 누가 무엇을 바꿨는지 가르는 기준
          const m=store.syncConflict(rel,text,bt);
          if(m){res.merged.push(rel);if(m.asks)res.conflicts.push({rel,name:m.name,asks:m.asks})}
        }else if(store.syncMerge)store.syncMerge(rel,text);      // 리포트 · 사용 기록
        base[rel]=Rs;out[rel]=store.syncRead(rel);      // 취향 · 보기 상태: 이 기기 것을 올림
        return;
      }
      out[rel]=L;      // 올리기
    }
    // 작품 목록 · 취향 먼저: 목록을 맞춰야 새 작품의 파일을 받을 자리가 생김
    for(const rel of [LIB,PREFS])await step(look(rel));
    const libBefore=store.syncRead(LIB);
    // 작품 파일: 필요한 것을 한꺼번에 받아 두고 차례로 맞춤
    // 작품 파일 + 글꼴 (글꼴은 서버에만 있는 것도: 다른 기기에서 올린 글꼴을 받음 · 이 기기에서 지운 건 빼고)
    const ign=rel=>!!(store.syncIgnore&&store.syncIgnore(rel));
    const paths=new Set(store.syncPaths().filter(rel=>rel.startsWith('works/')||isSide(rel)));
    for(const rel of Object.keys(remoteF))if(isSide(rel))paths.add(rel);
    const ds=[...paths].filter(rel=>!ign(rel)).map(look);
    if(!pushOnly){
      const need=[];
      for(const d of ds)if(d.Ls!==d.Rs&&d.remoteCh&&d.Rs){need.push([d.Rs,d.rel]);if(d.localCh&&d.L!=null&&d.B&&isWork(d.rel)&&!(bases&&bases.get(d.rel,d.B)!=null))need.push([d.B,d.rel])}
      await pmap(need,async([s,rel])=>{try{await blob(s,rel)}catch(e){if(!cache.has(s))log('동기화: 미리 받기',e)}});
    }
    for(const d of ds)await step(d);
    if(!pushOnly){      // 합치는 동안 작품 목록이 또 바뀌었으면(수정 시각 등) 같이 올림
      const lt=store.syncRead(LIB);if(lt!=null&&lt!==libBefore)out[LIB]=lt;
    }
    return out;
  }

  function begin(){
    const cfg=backend.config();
    if(!cfg)return null;
    let st=state.read()||{};
    const key=backend.key(cfg);
    if(st.key!==key)st={key,files:{}};      // 상대를 바꾸면 처음부터
    st.files=st.files||{};
    return {cfg,st};
  }
  function keepBases(st,texts){      // 맞춘 작품 글의 사본을 남겨 둠: 다음에 양쪽에서 고치면 이걸 기준으로 합침
    if(!bases)return;
    for(const [rel,s] of Object.entries(st.files))if(isWork(rel)&&texts.has(s)){try{bases.set(rel,s,texts.get(s))}catch(e){log('동기화: 기준 글 남기기',e)}}
  }
  const NOCFG={ok:false,error:'동기화 설정이 없어요',skipped:true};
  async function run(pushOnly){      // pushOnly: 올리기만 · 아니면 받기까지
    const b=begin();if(!b)return {...NOCFG};
    const {cfg,st}=b,res={ok:true,pulled:[],pushed:[],merged:[],conflicts:[],blocked:[],needUpdate:[]},cache=new Map(),texts=new Map();
    try{
      let fontsOut={},Rlast=null;
      for(let i=0;;i++){
        const R=await backend.remote(cfg,st);
        res.blocked=[];
        const out=await pass(cfg,st,R,res,pushOnly,cache,texts);
        fontsOut={};for(const rel of Object.keys(out))if(isSide(rel)){fontsOut[rel]=out[rel];delete out[rel]}      // 글꼴은 따로 (아래)
        if(!Object.keys(out).length){backend.remember(st,R);Rlast=R;break}
        try{
          const rels=Object.keys(out).sort((a,b)=>order(a)-order(b)),sorted={};for(const r of rels)sorted[r]=out[r];
          const N=await backend.commit(cfg,R,sorted);
          for(const r of N.rels)texts.set(N.files[r],out[r]);
          backend.remember(st,R);backend.remember(st,N);for(const rel of N.rels)st.files[rel]=N.files[rel];res.pushed.push(...N.rels);Rlast=N;break;
        }catch(e){
          if((e.status===409||e.status===422)&&i<4){await wait(300*(i+1));continue}      // 그사이 다른 기기가 올림: 처음부터 다시 (받은 · 합친 건 그대로 남아 있음)
          throw e;
        }
      }
      // 글꼴: 작품을 올린 뒤 하나씩 따로 올림 — 큰 글꼴 하나가 서버에서 거절돼도 작품 동기화는 막히지 않게 (실패한 글꼴은 다음에 다시)
      for(const rel of Object.keys(fontsOut)){
        try{const N=await backend.commit(cfg,Rlast,{[rel]:fontsOut[rel]});backend.remember(st,N);st.files[rel]=N.files[rel];res.pushed.push(rel);Rlast=N}
        catch(e){log('동기화: 딸린 파일 올리기 '+rel,e);(res.fontFailed=res.fontFailed||[]).push(rel);if(e.status===409||e.status===422)break}      // 그사이 다른 기기가 올림: 나머지는 다음 바퀴에
      }
      st.last=Date.now();keepBases(st,texts);state.write(st);
    }catch(e){state.write(st);return {...res,ok:false,error:e.message||String(e),status:e.status}}
    return res;
  }
  /* 다른 기기에서 고친 작품 글이 있는지 확인만 (받지 않음): 어느 기기에서 · 언제 */
  async function check(){
    const b=begin();if(!b)return {...NOCFG};
    const {cfg,st}=b;
    try{
      const R=await backend.remote(cfg,st),local=new Set(store.syncPaths());
      const pending=Object.keys(R.files).filter(rel=>{
        if(!/^works\/[\w-]+\/storyline\.json$/.test(rel))return false;      // 작품 글만 (보기 상태 · 취향 · 목록 순서는 알릴 거리 아님)
        const Rs=R.files[rel];if(Rs===(st.files[rel]||null))return false;      // 이미 맞춘 버전
        const L=local.has(rel)?store.syncRead(rel):null;return !(L!=null&&sha(L)===Rs);      // 이미 같은 글
      }).sort();
      const fonts=Object.keys(R.files).filter(rel=>isSide(rel)&&!isUse(rel)&&(!local.has(rel)||rel.startsWith('feedback/')&&sha(store.syncRead(rel)||'')!==R.files[rel])&&R.files[rel]!==(st.files[rel]||null)&&!(store.syncIgnore&&store.syncIgnore(rel)));      // 다른 기기에서 올린 글꼴 · 적거나 고친 리포트 (클라우드는 바로 받음)
      backend.remember(st,R);      // 상대 목록을 기억해 둠: 그대로면 다음 확인은 요청 하나로 (맞춘 버전은 따로라 받기 전엔 계속 알림)
      st.checked=Date.now();state.write(st);
      if(!pending.length)return {ok:true,pending:[],fonts};
      const sig=pending.map(r=>r+':'+R.files[r]).join('|');
      let at=null,from=null;
      try{({at,from}=await backend.lastEdit(cfg,pending[0],R)||{})}catch(e){}
      const ids=pending.map(r=>r.split('/')[1]);
      return {ok:true,pending,ids,sig,at,from,dismissed:st.dismissed===sig,fonts};
    }catch(e){return {ok:false,error:e.message||String(e),status:e.status}}
  }
  const dismiss=sig=>{const st=state.read()||{};st.dismissed=sig;state.write(st)};      // '나중에': 같은 내용으로는 다시 묻지 않음
  // 동시에 두 번 돌지 않게: 차례로
  let chain=Promise.resolve();
  const serial=fn=>{const p=chain.then(fn,fn);chain=p.catch(()=>{});return p};
  const now=()=>running||(running=serial(()=>run(false)).finally(()=>{running=null}));
  const push=()=>serial(()=>run(true));
  const checkNow=()=>serial(check);
  const lastSync=()=>(state.read()||{}).last||0;
  const reset=()=>state.write({});      // 연결을 끊거나 계정을 바꿀 때
  return {sync:now,push,check:checkNow,dismiss,lastSync,reset};
}
/* global module */
if(typeof module!=='undefined')module.exports={createSyncEngine,SyncError,isWork};
