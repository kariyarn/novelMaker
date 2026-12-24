/* ---------- Claude 연결 (화면 쪽) ----------
   - 제안 받기: Claude 가 MCP 도구(propose_cards · propose_wiki)로 넣은 제안을 'Claude 제안' 분류 포스트잇 · 위키 '✦ Claude 정리' 행으로
     위키 옮기기 정리안(propose_wiki_moves)은 바로 바꾸지 않고 S.wkPlans 에 담아 둠 → 사용자가 위키에서 보고 골라 적용 (features/wikiPlan.js)
     (앱: claudeLink.js 가 제안함 파일을 읽어 claudeBridge.ingest 를 부름 · 웹: web/boot.js 가 서버 제안함에서 받아서)
     사용자의 원래 카드 · 위키는 고치지 않음. 되돌리기(⌘Z) 한 번에 그 제안 묶음이 빠짐. 고르지 않은 카드는 무덤 규칙대로
   - 설정 → Claude 탭: 내 컴퓨터 연결(Claude 데스크톱 · Claude Code) · 원격 연결(claude.ai · 폰) · 정리본 내보내기
   - Claude에게 물어보기: 지금 보는 인물 · 화를 넣은 요청 글을 복사하고 Claude 를 엶 */
const CLAUDE_KIND={id:'claude',name:'Claude 제안',color:'#e6dcff',icon:'✦'};
const CLAUDE_WIKI='wg_claude';
const claudeSeen=new Set();      // 같은 제안을 두 번 넣지 않게 (이 창이 켜져 있는 동안)

function claudeKind(){
  let k=S.kinds.find(x=>x.id===CLAUDE_KIND.id);
  if(!k){k={...CLAUDE_KIND,key:'',dest:'draft'};S.kinds.push(k)}
  return k;
}
/* 줄글 · 목록 마크다운 → 위키 본문 HTML (wkClean 이 허용하는 태그만) */
function claudeMdHtml(md){
  const out=[];let list=null,tb=null;
  const inl=t=>escHtml(t).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/(^|[^*])\*(?!\s)(.+?)\*/g,'$1<i>$2</i>');
  String(md||'').split('\n').forEach(raw=>{
    const l=raw.trim(),m=l.match(/^([-*•]|\d+[.)])\s+(.*)$/);
    if(m){const tag=/^\d/.test(m[1])?'ol':'ul';if(!list||list.tag!==tag){list={tag,items:[]};out.push(list)}list.items.push(inl(m[2]));return}
    list=null;if(!l){tb=null;return}
    if(/^\|.*\|$/.test(l)){if(/^\|[\s:|-]+\|$/.test(l))return;const C=l.slice(1,-1).split('|').map(x=>inl(x.trim())),t=tb?'td':'th';if(!tb){tb={rows:[]};out.push(tb)}tb.rows.push(`<tr>${C.map(x=>`<${t}>${x}</${t}>`).join('')}</tr>`);return}
    tb=null;
    const hd=l.match(/^(#{1,6})\s+(.*)$/);
    if(hd)out.push(`<${hd[1].length<=2?'h3':'h4'}>${inl(hd[2])}</${hd[1].length<=2?'h3':'h4'}>`);
    else if(l.startsWith('>'))out.push(`<blockquote>${inl(l.replace(/^>\s?/,''))}</blockquote>`);
    else out.push(`<p>${inl(l)}</p>`);
  });
  return out.map(x=>typeof x==='string'?x:x.rows?`<table>${x.rows.join('')}</table>`:`<${x.tag}>${x.items.map(i=>`<li>${i}</li>`).join('')}</${x.tag}>`).join('');
}
/* 이미 넣은 제안 묶음 id: 카드 · 위키 행 · 휴지통(지운 카드 · 위키 행)에 남은 표시 */
function claudeHad(){
  const had=new Set(),mark=o=>{if(o&&o.claude&&o.claude.rid)had.add(o.claude.rid)};
  S.cards.forEach(mark);wikiRows().forEach(mark);(S.wkPlans||[]).forEach(p=>{if(p&&p.rid)had.add(p.rid)});      // 정리안은 적용 · 버린 뒤에도 표시를 남겨 둠
  (S.trash||[]).forEach(x=>{const d=x&&x.data;if(!d)return;mark(d);if(Array.isArray(d.rows))d.rows.forEach(mark)});
  return had;
}
/* 제안 항목 하나를 믿을 수 있는 모양으로 (손으로 고친 제안함 · 서버 줄이 이상해도 멈추지 않게) */
function claudeItem(it){
  if(!it||typeof it!=='object')return null;
  const str=(v,n)=>typeof v==='string'||typeof v==='number'?String(v).slice(0,n):'';
  if(it.type==='card'){const text=str(it.text,4000).trim();if(!text)return null;
    return {type:'card',text,characters:Array.isArray(it.characters)?it.characters.map(x=>str(x,80)).filter(Boolean).slice(0,12):[],episode:Number.isInteger(it.episode)?it.episode:undefined}}
  if(it.type==='moves'){
    const id=v=>v==null||v===''?null:str(v,80);
    const moves=(Array.isArray(it.moves)?it.moves:[]).slice(0,80).filter(m=>m&&typeof m==='object'&&str(m.item,80)).map(m=>({item:str(m.item,80),to:id(m.to),
      group:str(m.group,200).trim()||undefined,alts:Array.isArray(m.alts)?m.alts.slice(0,3).map(id):undefined,why:str(m.why,300).trim()||undefined}));
    return moves.length?{type:'moves',moves}:null;
  }
  if(it.type==='wiki'){const title=str(it.title,200).trim();if(!title)return null;return {type:'wiki',title,body:str(it.body,20000),about:str(it.about,80)}}
  return null;
}
const claudeFind=name=>{const k=nameKey(name);return k?S.characters.find(c=>nameKey(c.name)===k||(c.aliases||[]).some(a=>nameKey(a)===k)):null};

/* 지금 제안을 넣으면 안 되는 까닭 (없으면 '') */
function claudeBusy(workId){
  if(typeof LIB!=='undefined'&&LIB&&workId&&LIB.current!==workId)return '다른 작품';
  if(UI.noSave)return '읽기 전용';
  if(typeof LOCKED!=='undefined'&&LOCKED)return '잠김';      // 잠금 화면 위에 알림(제안 내용)이 뜨지 않게: 풀면 들어옴
  if(typeof syncIdle==='function'&&!syncIdle())return '쓰는 중';      // 글을 쓰거나 대화상자가 열려 있으면 잠시 뒤에 (동기화 받기와 같은 규칙)
  return '';
}
const claudeBridge={
  /* 제안 묶음들 [{id, at, reason, items:[{type:'card',text,characters,episode} | {type:'wiki',title,body,about}]}] → {ok, cards, wiki} */
  ingest(workId,recs){
    const why=claudeBusy(workId);if(why)return {ok:false,why};
    const had=claudeHad();
    recs=(Array.isArray(recs)?recs:[]).filter(r=>r&&typeof r==='object'&&Array.isArray(r.items)&&!claudeSeen.has(r.id)&&!had.has(r.id))      // 같은 제안은 한 번만 (앱을 다시 켠 뒤에도)
      .map(r=>({...r,items:r.items.map(claudeItem).filter(Boolean)}));      // 모양이 이상한 항목은 미리 거름 (넣다가 멈춰서 반쯤 들어가지 않게)
    if(!recs.length)return {ok:true,cards:0,wiki:0};
    let nc=0,nw=0,nm=0;const reasons=[];
    act(()=>{
      const kind=claudeKind();
      recs.forEach(r=>{
        if(r.reason)reasons.push(String(r.reason).slice(0,120));
        r.items.forEach(it=>{
          if(it.type==='card'){
            let t=it.text;
            if(Number.isInteger(it.episode)&&it.episode>0)t=`(${it.episode}화 제안) `+t;
            const c=newCard(kind.id,t);c.claude={at:r.at||Date.now(),via:r.via||'local',rid:String(r.id||'')};
            autoLinkCard(c);
            it.characters.forEach(n=>{const e=claudeFind(n);if(e&&!c.chars.includes(e.id)){c.chars.push(e.id);c.offChars=(c.offChars||[]).filter(x=>x!==e.id)}});
            S.cards.unshift(c);nc++;
          }else if(it.type==='moves'){
            (S.wkPlans=S.wkPlans||[]).push({id:uid(),rid:String(r.id||''),at:r.at||Date.now(),via:r.via||'local',reason:String(r.reason||'').slice(0,200),moves:it.moves});nm+=it.moves.length;
          }else if(it.type==='wiki'){
            const rows=wikiRows();
            let top=rowById(CLAUDE_WIKI);if(!top){top=newWikiRow(null,'✦ Claude 정리','<p>Claude 가 정리해서 제안한 문서예요. 마음에 들면 원하는 묶음으로 끌어 옮겨요.</p>');top.id=CLAUDE_WIKI;rows.push(top)}
            const e=it.about?claudeFind(it.about):null;
            const row=newWikiRow(top.id,it.title,wkClean(claudeMdHtml(it.body)+(e?`<p><i>대상: ${escHtml(e.name)}</i></p>`:'')));
            row.claude={at:r.at||Date.now(),rid:String(r.id||'')};rows.push(row);nw++;
          }
        });
      });
    });
    recs.forEach(r=>claudeSeen.add(r.id));
    const what=[nc?`카드 ${nc}장`:'',nw?`위키 문서 ${nw}개`:'',nm?`위키 정리안 ${nm}건`:''].filter(Boolean).join(' · ');
    if(what)toast(`✦ Claude 제안 ${what}이 들어왔어요${nm?' · 위키에서 보고 적용해요':reasons[0]?' — '+reasons[0]:''}`,{undo:true});
    if(nm&&typeof wkPlanBadge==='function')wkPlanBadge();
    return {ok:true,cards:nc,wiki:nw,moves:nm};
  },
};

/* 웹(web/boot.js): 서버 제안함 줄 → ingest */
function claudeReady(work){return !claudeBusy(work)}
function claudeWorkId(){return typeof LIB!=='undefined'&&LIB?LIB.current:null}
function claudeIngestRows(work,rows){return claudeBridge.ingest(work,rows.map(r=>({id:'r'+r.id,at:Date.parse(r.created_at)||Date.now(),via:'remote',reason:r.reason||'',items:Array.isArray(r.items)?r.items:[]})))}

/* ---------- Claude에게 물어보기: 요청 글을 만들어 복사하고 Claude 를 엶 ----------
   부르는 곳: 위쪽 바 ✦ 버튼 · ⌘J · 인물/설정 우클릭 · 포스트잇 우클릭 · 메뉴(⋯)
   정해 둔 요청은 누르면 바로 보냄 (한 번에) */
function claudeContext(ent,cards){
  const w=workName(),sel=ent||(UI.sel&&charById(UI.sel));
  const cs=(cards||[]).map(id=>typeof id==='string'?cardById(id):id).filter(Boolean);
  const one=t=>String(t||'').replace(/\s+/g,' ').trim();
  const cut=t=>{t=one(t);return t.length>160?t.slice(0,160)+'…':t};
  return {w,who:sel&&sel.name?sel.name:'',isSet:!!sel&&sel.kind==='setting',
    cards:cs.length?cs.map(c=>`[${c.id}] ${cut(c.text)||'(빈 카드)'}`).join('\n'):''};
}
const CLAUDE_ASKS=[
  ['정리','이 인물 정리',c=>c.who&&!c.cards?`노벨메이커의 ‘${c.w}’ 작품에서 ‘${c.who}’을(를) get_entity 와 search 로 모두 읽고, 성격 · 말씨 · 목표 · 관계 변화 · 아직 안 쓴 장면을 한 문서로 정리해 줘. 빈 곳도 짚어 줘. 정리본은 propose_wiki 로 남겨 줘.`:null],
  ['점검','설정 모순 찾기',c=>c.cards?null:`노벨메이커의 ‘${c.w}’ 작품을 get_overview 로 보고${c.who?` ‘${c.who}’ 중심으로`:''} get_entity · get_wiki · get_timeline 을 읽어서 설정끼리, 설정과 장면이 어긋나는 곳을 근거(카드 id · 위키 행)와 함께 찾아 줘. 고치는 방법은 두 가지씩.`],
  ['아이디어','다음 화 아이디어',c=>c.cards?null:`노벨메이커의 ‘${c.w}’ 작품의 타임라인(get_timeline)과 아직 안 쓴 카드(get_cards) · ★꼭 쓸 카드를 읽고, 다음 화 전개를 세 갈래로 제안해 줘. 인물 목표 · 관계 단계를 근거로. 내가 고르면 propose_cards 로 장면 카드를 넣어 줘.`],
  ['아이디어','이 인물 장면 아이디어',c=>c.who&&!c.isSet&&!c.cards?`노벨메이커의 ‘${c.w}’ 작품에서 ‘${c.who}’의 시트 · 관계 · 쓴 장면을 읽고, 아직 안 나온 면을 보여 줄 장면 아이디어 5개를 propose_cards 로 넣어 줘 (characters 에 ‘${c.who}’).`:null],
  ['정리','무덤 살리기',c=>c.cards?null:`노벨메이커의 ‘${c.w}’ 작품의 무덤 카드(get_cards filter=grave)를 지금 타임라인과 비교해서, 다시 살릴 만한 카드 5장을 이유 · 들어갈 화와 함께 골라 줘.`],
  ['정리','위키 정리',c=>c.cards?null:`노벨메이커의 ‘${c.w}’ 작품의 위키 목차와 정리할 메모(get_wiki)를 보고, 메모마다 어느 묶음에 들어가면 좋을지 · 엉뚱한 곳에 있는 행 · 새로 만들면 좋을 묶음을 정리해서 propose_wiki_moves 로 정리안을 보내 줘. 애매한 건 alts 에 후보를 넣어 내가 고르게 해 줘.`],
  ['점검','이 카드 점검',c=>c.cards?`노벨메이커의 ‘${c.w}’ 작품에서 아래 카드를 search · get_entity 로 관련 설정 · 앞뒤 화와 함께 읽고, 설정과 어긋나거나 어색한 곳, 더 살릴 점을 짚어 줘.\n${c.cards}`:null],
  ['아이디어','이어질 장면',c=>c.cards?`노벨메이커의 ‘${c.w}’ 작품에서 아래 카드를 앞뒤 화 · 나오는 인물 설정과 함께 읽고, 이 뒤에 이어질 장면 아이디어 3개를 propose_cards 로 넣어 줘.\n${c.cards}`:null],
  ['아이디어','다른 갈래로',c=>c.cards?`노벨메이커의 ‘${c.w}’ 작품에서 아래 카드를 읽고, 같은 사건을 다르게 풀어 보는 갈래 3개를 propose_cards 로 넣어 줘 (인물 설정은 지키면서).\n${c.cards}`:null],
];
async function claudeCopy(t){
  try{await navigator.clipboard.writeText(t)}catch(e){const ta=h('textarea',{style:'position:fixed;left:-999px;top:0'},t);document.body.append(ta);ta.select();document.execCommand('copy');ta.remove()}
}
async function claudeSend(text){
  await claudeCopy(text);
  const C=window.appShell&&appShell.claude;
  if(C&&C.status().connected&&await C.openClaude()){toast('요청을 복사했어요 · Claude 데스크톱 새 대화에 붙여넣어요 (⌘V)');return}
  window.open('https://claude.ai/new?q='+encodeURIComponent(text),'_blank','noopener');
  toast('claude.ai 를 열었어요 · 노벨메이커 커넥터가 켜져 있어야 작품을 읽어요');
}
const claudeAsksFor=c=>CLAUDE_ASKS.map(([g,label,f])=>{const t=f(c);return t?{g,label,t}:null}).filter(Boolean);
// 직접 적은 요청: 어떤 작품 · 인물 · 카드 얘기인지 앞에 붙임
function claudeWrap(t,c){
  if(/노벨메이커/.test(t))return t;
  return `노벨메이커의 ‘${c.w}’ 작품${c.who&&!c.cards?`(특히 ‘${c.who}’)`:''}을 읽고 답해 줘: ${t}${c.cards?`\n대상 카드:\n${c.cards}`:''}`;
}
// 우클릭 메뉴에 넣는 항목 (인물 · 설정 / 포스트잇)
function claudeMenuItems(ent,cards){
  const c=claudeContext(ent,cards);
  return [{title:'✦ Claude 에게'},...claudeAsksFor(c).map(a=>({label:a.label,fn:()=>claudeSend(a.t)})),{label:'직접 물어보기…',fn:()=>setTimeout(()=>showClaudeAsk(ent,cards),0)}];
}
function showClaudeAsk(ent,cards){
  if(ent&&ent.target)ent=null;      // 버튼 onclick 에서 이벤트가 넘어온 경우
  const c=claudeContext(ent,cards);
  const send=t=>{t=String(t||'').trim();if(!t)return toast('요청을 고르거나 적어 주세요');try{localStorage.removeItem('claudeDraft')}catch(e){}closeModal();claudeSend(t)};
  const ta=h('textarea',{class:'claude-q','data-cmdenter':'1',rows:4,placeholder:'직접 물어보기 — 예: 하린이 도윤에게 마음을 여는 계기가 너무 갑작스러운지 봐 줘  (⌘Enter 로 보내기)','aria-label':'Claude 에게 보낼 요청'});
  try{ta.value=localStorage.getItem('claudeDraft')||''}catch(e){}
  ta.addEventListener('input',()=>{try{localStorage.setItem('claudeDraft',ta.value)}catch(e){}});      // 닫았다 열어도 적던 글이 남게
  ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();e.stopPropagation();const go=()=>{const t=ta.value.trim();if(!t)return toast('요청을 적어 주세요');send(claudeWrap(t,c))};if(e.isComposing||e.keyCode===229)setTimeout(go,0);else go()}});      // 한글 조합 중이어도 (확정된 뒤 보냄)
  const items=claudeAsksFor(c).map(a=>h('button',{class:'claude-ask',title:a.t,'aria-label':a.label,onclick:()=>send(a.t)},h('small',{},a.g),a.label));
  const what=c.cards?(cards.length>1?`포스트잇 ${cards.length}장`:'이 포스트잇'):c.who;
  openModal(mtitle('Claude에게 물어보기'),
    h('p',{class:'muted'},`‘${c.w}’${what?` · ${what}`:''} — 아래 요청을 누르면 바로 Claude 로 보내요. 제안은 ‘Claude 제안’ 포스트잇으로 들어와요.`),
    h('div',{class:'claude-asks'},...items),ta,
    h('div',{class:'dlgrow'},h('button',{onclick:()=>{UI.setTab='claude';showSettings()}},'연결 설정…'),h('button',{class:'on',onclick:()=>{const t=ta.value.trim();if(!t)return toast('요청을 고르거나 적어 주세요');send(claudeWrap(t,c))}},'Claude 로 보내기 ⌘↵')));
  setTimeout(()=>ta.focus(),30);
}

/* ---------- 설정 → Claude 탭 ---------- */
const claudeRemoteUrl=()=>{const w=IS_WEB()?location.origin:(localStorage.getItem('claudeRemoteBase')||'');return w?w.replace(/\/+$/,'')+'/api/mcp':''};
function claudeExportMd(){
  const t=claudeDigest.fullMarkdown(JSON.parse(JSON.stringify(S)),workName());
  dl(fileBase()+'-claude-정리본.md',t,'text/markdown');toast('정리본을 만들었어요 · claude.ai 프로젝트 지식에 올려요');
}
function claudeRows(row){
  const C=window.appShell&&appShell.claude,st=C?C.status():null;
  const rows=[];
  if(C){
    rows.push(row('Claude 데스크톱',st.connected?(st.stale?'연결돼 있지만 앱 자리가 바뀌었어요 · 다시 연결해 주세요':'연결됨 · Claude 데스크톱을 껐다 켜면 🔨 도구에 ‘novelmaker’가 보여요'):st.claudeFound?'Claude 데스크톱이 이 작품들을 읽고 제안할 수 있게 해요 (잠긴 작품 포함)':'Claude 데스크톱 앱을 먼저 설치해 주세요 (claude.ai/download)',
      h('button',{class:st.connected&&!st.stale?'':'on',onclick:async()=>{const r=await C.connect();if(r.ok){toast('연결했어요 · Claude 데스크톱을 껐다 켜 주세요');showSettings()}else toast(r.error||'연결하지 못했어요')}},st.connected?'다시 연결':'연결하기'),
      st.connected?h('button',{onclick:async()=>{await C.disconnect();toast('연결을 끊었어요');showSettings()}},'끊기'):null));
    rows.push(row('Claude Code','터미널에 붙여넣으면 Claude Code 에서도 작품을 읽어요',h('button',{onclick:async()=>{const r=await C.codeCommand();if(!r.ok)return toast(r.error);await claudeCopy(r.value);toast('명령을 복사했어요 · 터미널에 붙여넣어요')}},'명령 복사')));
  }else rows.push(row('내 컴퓨터 연결','맥 · Windows 앱의 설정 → Claude 에서 Claude 데스크톱과 연결해요'));
  const url=claudeRemoteUrl();
  rows.push(row('claude.ai · 폰',url?'claude.ai/customize/connectors → ＋ 추가 → 사용자 지정 커넥터 추가 → 이 주소 · 로그인은 클라우드 동기화 계정':'웹 버전 주소(예: https://○○○.vercel.app)를 넣으면 커넥터 주소를 만들어요',
    ...(IS_WEB()?[]:[h('input',{class:'dlgin',style:'width:220px',placeholder:'https://○○○.vercel.app',value:localStorage.getItem('claudeRemoteBase')||'',onchange:e=>{let v=e.target.value.trim();if(v){try{const u=new URL(v);if(u.protocol!=='https:')throw 0;v=u.origin}catch(err){toast('https:// 로 시작하는 웹 주소를 넣어 주세요');return}}localStorage.setItem('claudeRemoteBase',v);showSettings()}})]),
    url?h('button',{onclick:async()=>{await claudeCopy(url);toast('커넥터 주소를 복사했어요')}},'주소 복사'):null));
  rows.push(row('정리본','작품 전체를 Claude 가 읽기 좋은 마크다운 한 편으로 · 연결 없이 claude.ai 프로젝트에 올려 쓸 때',h('button',{onclick:claudeExportMd},'정리본 .md'),h('button',{onclick:async()=>{await claudeCopy(claudeDigest.fullMarkdown(JSON.parse(JSON.stringify(S)),workName()));toast('정리본을 복사했어요')}},'복사')));
  rows.push(row('물어보기','지금 보는 인물 · 작품으로 요청 글을 만들어 Claude 를 열어요',h('button',{class:'on',onclick:()=>{closeModal();showClaudeAsk()}},'Claude에게 물어보기…')));
  const n=S.cards.filter(c=>c.kind===CLAUDE_KIND.id&&!c.discarded).length;
  if(n)rows.push(row('받은 제안',`‘Claude 제안’ 포스트잇 ${n}장 · 고르지 않으면 카드 무덤 규칙대로 사라져요`));
  return rows;
}
