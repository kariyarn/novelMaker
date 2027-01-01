/* ---------- 터미널 모드 (화면 쪽) ----------
   터미널에서 쓴 메모(terminal/memo.js)를 새 카드로 받음. 앱: terminalLink.js 가 대기함을 읽어 terminalBridge.ingest 를 부름
   카드의 term={rid}: 같은 메모를 두 번 넣지 않게 (앱을 다시 켠 뒤에도) */
const termSeen=new Set();
function termHad(){
  const had=new Set(termSeen),mark=o=>{if(o&&o.term&&o.term.rid)had.add(o.term.rid)};
  S.cards.forEach(mark);(S.trash||[]).forEach(x=>mark(x&&x.data));
  return had;
}
const terminalBridge={
  /* recs: [{id, at, text}] → {ok, cards} */
  ingest(workId,recs){
    const why=claudeBusy(workId);if(why)return {ok:false,why};      // 다른 작품 · 읽기 전용 · 잠김 · 쓰는 중: 다음에
    const had=termHad();
    recs=(Array.isArray(recs)?recs:[]).filter(r=>{      // 이상한 줄 · 이미 넣은 줄은 거름
      if(!r||typeof r!=='object'||typeof r.text!=='string'||!r.text.trim()||typeof r.id!=='string'||had.has(r.id))return false;
      had.add(r.id);return true});
    if(!recs.length)return {ok:true,cards:0};
    const kind=S.kinds.some(k=>k.id==='memo')?'memo':noteBridge.defaultKind();
    act(()=>recs.forEach(r=>{
      const c=newCard(kind,r.text);if(Number.isFinite(r.at))c.created=r.at;c.term={rid:r.id};if(/^[\w-]{4,40}$/.test(r.id))c.id=r.id;      // 만든 때는 터미널에서 저장한 때 · 카드 id 는 메모 id: 두 기기가 같은 메모를 같이 받아도 합칠 때 한 장
      autoLinkCard(c);S.cards.unshift(c);wlAdd(wlNs(r.text));termSeen.add(r.id);
    }));
    flushWork();      // 대기함을 비우기 전에 작품 파일에 먼저 씀
    toast(`터미널 메모 ${recs.length}장을 넣었어요`,{undo:true});
    return {ok:true,cards:recs.length};
  },
};
/* 웹(web/boot.js): 서버 메모함의 줄 → 카드 */
function terminalIngest(work,recs){return terminalBridge.ingest(work,recs)}
function terminalRows(row){      // 설정 → 글쓰기
  const T=window.appShell&&appShell.terminal;if(!T)return [];
  const on=T.registered(),st=T.settings(),set=o=>{T.set(o);showSettings()};
  const reg=async()=>{const r=await T.register(!on);if(!r.ok)return toast(r.error||'바꾸지 못했어요');
    toast(on?'novel 명령을 지웠어요':r.fresh?'등록했어요 · 터미널을 새로 열고 novel 을 쳐 보세요':'등록했어요 · 터미널에서 novel 을 쳐 보세요');showSettings()};
  return [row('터미널 모드',on?'터미널에 novel 만 치면 바로 새 메모를 써요 · 터미널에서 /로그인 해 두면 저장할 때 바로 클라우드에 올라가고, 어느 기기든 그 작품을 열 때 카드로 들어와요':'앱 창 없이 터미널에서 새 메모를 써요 · 터미널에서 /로그인 해 두면 저장할 때 바로 클라우드에 올라가고, 어느 기기든 그 작품을 열 때 카드로 들어와요',
    h('button',{class:'on',onclick:async()=>{const r=await T.open();if(!r.ok)toast(r.error||'터미널을 열지 못했어요')}},'터미널로 열기'),
    h('button',{title:'터미널에 novel 이라고만 쳐서 켜기',onclick:reg},on?'novel 명령 해제':'novel 명령 등록'),
    h('button',{onclick:async()=>{const r=await T.command();if(!r.ok)return toast(r.error);await claudeCopy(r.value);toast('명령을 복사했어요 · 터미널에 붙여넣어요')}},'명령 복사')),
    row('터미널: 저장하면 화면 비우기','저장한 글을 지우고 빈 화면에서 새 메모를 시작해요 · 터미널에서는 /설정',seg([['1','켜기'],['0','끄기']],st.clear?'1':'0',k=>set({clear:k==='1'}))),
    row('터미널: 저장 단축키','/저장 을 치지 않고 바로 저장해요',seg([['ctrl+s','Ctrl+S'],['f2','F2'],['','끄기']],st.key,k=>set({key:k})))];
}
