// Claude 연결: 작품 데이터(storyline.json 을 읽은 객체)를 Claude 가 읽기 좋은 글로 정리
//   파일 · 화면과 상관없는 순수 함수만 (앱 화면 · 내 컴퓨터 연결(mcp/local.js) · 원격 연결(api/mcp.js)이 같이 씀)
//   잠긴 작품도 그대로 읽음 (작품 암호는 화면 잠금이라 글은 평문)
(function(){
const s=v=>String(v==null?'':v);
const one=t=>s(t).replace(/\s+/g,' ').trim();
const cut=(t,n)=>{t=one(t);return t.length>n?t.slice(0,n-1)+'…':t};
const strip=html=>s(html).replace(/<img [^>]*>/gi,'(사진)').replace(/<\/t[dh]>(?=<t[dh])/gi,' | ').replace(/<\/tr>/gi,'\n').replace(/<\/(p|li|h\d|div|blockquote)>/gi,'\n').replace(/<br\s*\/?>/gi,'\n').replace(/<li[^>]*>/gi,'- ').replace(/<[^>]+>/g,'')
  .replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\n{3,}/g,'\n\n').trim();
const norm=t=>one(t).toLowerCase().replace(/\s+/g,'');
const arr=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];

/* 작품 객체를 한 번 훑어 찾아보기 표를 만듦 */
function index(st){
  st=st&&typeof st==='object'?st:{};
  const chars=arr(st.characters),cards=arr(st.cards),eps=arr(st.episodes),shelves=arr(st.shelves),wiki=arr(st.wiki);
  const kinds=arr(st.kinds).length?arr(st.kinds):[{id:'scene',name:'장면 · 대사'},{id:'memo',name:'메모',dest:'wiki'}];
  const ch=new Map(chars.map(c=>[c.id,c])),cd=new Map(cards.map(c=>[c.id,c]));
  const where=new Map();
  eps.forEach((e,i)=>arr(e.cardIds?e.cardIds.map(id=>({id})):[]).forEach(({id})=>{if(!where.has(id))where.set(id,{ep:i+1,title:s(e.title)})}));
  shelves.forEach(sh=>(sh.cardIds||[]).forEach(id=>{if(!where.has(id))where.set(id,{shelf:s(sh.name)||'보관'})}));
  const kindName=id=>{const k=kinds.find(x=>x.id===id)||kinds[0];return k?s(k.name):''};
  const who=c=>[...new Set([...(c.chars||[]),...(c.autoChars||[])])].filter(id=>ch.has(id)).map(id=>s(ch.get(id).name));
  return {st,chars,cards,eps,shelves,wiki,kinds,ch,cd,where,kindName,who};
}
const isSetting=c=>c.kind==='setting';
const live=c=>!c.discarded;
function placeOf(X,c){
  if(c.discarded)return '무덤';
  const w=X.where.get(c.id);
  if(w)return w.ep?`${w.ep}화`:`보관 · ${w.shelf}`;
  if(c.filed)return '위키에 정리됨';
  return '아직 안 씀';
}
function cardLine(X,c,{place=true,full=false}={}){
  const tags=[X.kindName(c.kind)];if(c.star)tags.push('★꼭 쓸 것');if(place)tags.push(placeOf(X,c));
  const w=X.who(c);
  const txt=full?s(c.text).trim():cut(c.text,220);
  const br=Array.isArray(c.branches)&&c.branches.length?` (갈래 ${c.branches.length}개)`:'';
  return `- [${tags.join(' · ')}]${w.length?' {'+w.join(', ')+'}':''} ${txt.replace(/\n/g,'\n  ')||'(빈 카드)'}${br}  ⟨id:${c.id}⟩`;
}
function rowTitle(X,r){if(r.ent&&X.ch.has(r.ent))return s(X.ch.get(r.ent).name);return s(r.title)||'제목 없음'}
function rowPath(X,r){const out=[];let x=r,n=0;const by=new Map(X.wiki.map(w=>[w.id,w]));while(x&&n++<50){out.unshift(rowTitle(X,x));x=x.parent?by.get(x.parent):null}return out.join(' › ')}

/* 작품 개요: 처음에 읽을 것 */
function overview(st,name){
  const X=index(st),L=[`# ${name||'작품'} · 개요`,''];
  const people=X.chars.filter(c=>!isSetting(c)),sets=X.chars.filter(isSetting);
  const liveCards=X.cards.filter(live),used=liveCards.filter(c=>X.where.has(c.id)),stars=liveCards.filter(c=>c.star);
  const usedEps=X.eps.map((e,i)=>({e,i})).filter(({e})=>(e.cardIds||[]).length||e.title);
  L.push(`- 인물 ${people.length} · 설정 ${sets.length} · 카드 ${liveCards.length}장(화·보관에 넣은 것 ${used.length} · 아직 안 쓴 것 ${liveCards.length-used.length} · ★ ${stars.length}) · 무덤 ${X.cards.length-liveCards.length} · 화 ${usedEps.length}/${X.eps.length} · 위키 행 ${X.wiki.length}`);
  if(st&&st.settings&&st.settings.lock&&st.settings.lock.hash)L.push('- 이 작품은 앱에서 암호로 잠겨 있어요 (Claude 연결로는 그대로 읽어요)');
  const W=st&&st.work;
  if(W){
    if(one(W.longGoal))L.push('','## 작품 목표',one(W.longGoal));
    const wf=arr(W.fields).filter(f=>one(f.value));if(wf.length){L.push('','## 작품 노트');wf.forEach(f=>L.push(`- **${one(f.label)}**: ${cut(f.value,300)}`))}
  }
  if(people.length){L.push('','## 인물');people.forEach(c=>L.push(`- **${s(c.name)}**${c.role?` (${one(c.role)})`:''}${(c.aliases||[]).length?` · 별명 ${c.aliases.join(', ')}`:''}${one(c.summary)?' — '+cut(c.summary,160):''}`))}
  if(sets.length){L.push('','## 설정');sets.forEach(c=>L.push(`- **${s(c.name)}**${one(c.summary)?' — '+cut(c.summary,160):''}`))}
  if(usedEps.length){L.push('','## 화 목록');usedEps.forEach(({e,i})=>L.push(`- ${i+1}화${e.title?' · '+one(e.title):''} (카드 ${(e.cardIds||[]).length})${one(e.memo)?' — '+cut(e.memo,120):''}`))}
  const top=X.wiki.filter(r=>!r.parent);if(top.length){L.push('','## 위키 맨 위 묶음');top.forEach(r=>L.push(`- ${rowTitle(X,r)} (하위 ${X.wiki.filter(w=>w.parent===r.id).length})`))}
  const td=arr(X.st.todos).filter(t=>!t.done);if(td.length){L.push('','## 퇴고할 일');td.slice(0,60).forEach(t=>{const r=t.ref||{},i=X.eps.findIndex(e=>e.id===r.id),c=X.cd.get(r.id),w=X.wiki.find(x=>x.id===r.id);L.push(`- ${cut(t.text,200)}${i>=0?` (${i+1}화)`:c?` (${placeOf(X,c)} · ${cut(c.text,40)})`:w?` (위키 · ${rowTitle(X,w)})`:''}`)})}
  if(stars.length){L.push('','## ★ 꼭 쓸 것');stars.slice(0,40).forEach(c=>L.push(cardLine(X,c)))}
  L.push('','> 더 자세히: get_entity(인물·설정) · get_timeline(화) · get_wiki · get_cards · search');
  return L.join('\n');
}

/* 인물 · 설정 찾기: 이름 · 별명 (정확히 → 앞부분 → 포함) */
function findEntity(st,q){
  const X=index(st),k=norm(q);if(!k)return null;
  const names=c=>[c.name,...(c.aliases||[])].map(norm);
  return X.chars.find(c=>c.id===q)||X.chars.find(c=>names(c).includes(k))||X.chars.find(c=>names(c).some(n=>n.startsWith(k)))||X.chars.find(c=>names(c).some(n=>n.includes(k)))||null;
}
function entity(st,q){
  const X=index(st),c=findEntity(st,q);
  if(!c)return `‘${q}’ 인물 · 설정을 찾지 못했어요. 있는 이름: ${X.chars.map(x=>x.name).join(', ')||'(없음)'}`;
  const L=[`# ${s(c.name)} (${isSetting(c)?'설정':'인물'})`,''];
  if(c.role)L.push(`- 역할: ${one(c.role)}`);
  if((c.aliases||[]).length)L.push(`- 별명: ${c.aliases.join(', ')}`);
  if(one(c.summary))L.push(`- 한 줄 요약: ${one(c.summary)}`);
  if(one(c.longGoal))L.push(`- 긴 목표: ${one(c.longGoal)}`);
  const goals=arr(c.goals);if(goals.length){L.push('','## 목표');goals.forEach(g=>L.push(`- [${g.state==='done'?'이룸':g.state==='drop'?'버림':'진행'}] ${one(g.text)}`))}
  if(one(c.memo))L.push('','## 메모',s(c.memo).trim());
  const fs=arr(c.fields).filter(f=>one(f.value));
  if(fs.length){L.push('','## 시트');let g=null;fs.forEach(f=>{if(f.group&&f.group!==g){g=f.group;L.push(`### ${g}`)}L.push(`- **${one(f.label)}**: ${s(f.value).trim().replace(/\n/g,'\n  ')}`)})}
  const rel=arr(c.relations);
  const back=X.chars.filter(o=>o!==c&&arr(o.relations).some(r=>r.to===c.id));
  if(rel.length||back.length){
    L.push('','## 관계');
    rel.forEach(r=>{const o=X.ch.get(r.to);if(o)L.push(`- → ${s(o.name)}${r.stage?` [${r.stage}]`:''}${(r.types||[]).length?` (${r.types.join(', ')})`:''}${one(r.note)?': '+one(r.note):''}`)});
    back.forEach(o=>arr(o.relations).filter(r=>r.to===c.id).forEach(r=>L.push(`- ← ${s(o.name)}${r.stage?` [${r.stage}]`:''}${one(r.note)?': '+one(r.note):''}`)));
  }
  const wrow=X.wiki.find(r=>r.ent===c.id);
  if(wrow){L.push('','## 위키 문서');if(strip(wrow.body))L.push(strip(wrow.body));X.wiki.filter(r=>r.parent===wrow.id).forEach(r=>L.push(`- **${rowTitle(X,r)}**${strip(r.body)?': '+cut(strip(r.body),300):''}`))}
  const mine=X.cards.filter(k=>[...(k.chars||[]),...(k.autoChars||[])].includes(c.id));
  const on=mine.filter(k=>live(k)&&X.where.has(k.id)).sort((a,b)=>((X.where.get(a.id).ep||999)-(X.where.get(b.id).ep||999)));
  const idle=mine.filter(k=>live(k)&&!X.where.has(k.id)),dead=mine.filter(k=>!live(k));
  if(on.length){L.push('',`## 쓴 장면 (${on.length})`);on.slice(0,80).forEach(k=>L.push(cardLine(X,k)))}
  if(idle.length){L.push('',`## 아직 안 쓴 카드 (${idle.length})`);idle.slice(0,60).forEach(k=>L.push(cardLine(X,k)))}
  if(dead.length)L.push('',`(무덤 카드 ${dead.length}장: get_cards filter=grave)`);
  return L.join('\n');
}

/* 타임라인: 화 범위 (1부터) */
const BUDGET=90000;      // 한 번에 돌려주는 글 길이 (Claude 가 한 번에 읽기 좋은 만큼 · 넘으면 화 단위로 끊고 이어 읽는 법을 알려 줌)
function timeline(st,{from,to,full,budget=BUDGET}={}){
  const X=index(st),L=['# 타임라인',''];
  const a=Math.max(1,Math.floor(+from)||1),b=Math.min(X.eps.length,Math.floor(+to)||X.eps.length);
  let size=0;
  for(let i=a;i<=b;i++){
    const e=X.eps[i-1],cs=(e.cardIds||[]).map(id=>X.cd.get(id)).filter(Boolean);
    if(!cs.length&&!e.title&&!e.memo)continue;
    size=L.reduce((n,x)=>n+x.length+1,0);
    if(size>budget&&i>a){L.push(`> 길어서 ${i-1}화까지만 보여 줬어요. 이어서: get_timeline(from=${i}${to?`, to=${b}`:''})`);return L.join('\n')}
    L.push(`## ${i}화${e.title?' · '+one(e.title):''}`);
    if(one(e.memo))L.push(`> ${s(e.memo).trim().replace(/\n/g,'\n> ')}`);
    cs.forEach(c=>L.push(cardLine(X,c,{place:false,full})));L.push('');
  }
  if(!from&&!to)X.shelves.forEach(sh=>{const cs=(sh.cardIds||[]).map(id=>X.cd.get(id)).filter(c=>c&&live(c));if(cs.length){L.push(`## 보관 · ${s(sh.name)||'보관'}`);cs.forEach(c=>L.push(cardLine(X,c,{place:false,full})));L.push('')}});
  if(L.length<=2)L.push('(이 범위에는 아직 넣은 카드가 없어요)');
  return L.join('\n');
}

/* 정리할 메모: 주로 위키로 가는 분류인데 아직 위키 · 화 · 보관 칸에 안 넣은 카드 (앱의 wkLive 와 같음) */
const kindDest=k=>k&&k.dest?k.dest:(k&&k.id==='memo'?'wiki':'draft');
const loose=X=>X.cards.filter(c=>live(c)&&!c.filed&&!X.where.has(c.id));      // 아직 어디에도 안 넣은 카드 (분류 상관없이 위키에 넣을 수 있음 · 앱의 wkFree)
function wikiMemos(X){
  const wk=new Set(X.kinds.filter(k=>kindDest(k)==='wiki').map(k=>k.id));
  return loose(X).filter(c=>wk.has(c.kind));
}
/* 위키: query 가 없으면 나무 전체(제목만), 있으면 맞는 행의 본문 */
function wiki(st,{query}={}){
  const X=index(st);
  if(!X.wiki.length)return '(위키가 비어 있어요)';
  if(!one(query)){
    const L=['# 위키 목차',''],walk=(p,d)=>X.wiki.filter(r=>(r.parent||null)===p).forEach(r=>{L.push(`${'  '.repeat(d)}- ${rowTitle(X,r)}${strip(r.body)?` (${strip(r.body).length}자)`:''}  ⟨id:${s(r.id)}⟩`);if(d<8)walk(r.id,d+1)});
    walk(null,0);
    const ms=wikiMemos(X);
    if(ms.length){L.push('',`## 정리할 메모 (${ms.length}) — 아직 위키에 안 넣은 메모`);ms.slice(0,200).forEach(c=>L.push(cardLine(X,c,{place:false,full:true})))}
    L.push('','> 본문은 get_wiki(query=제목) · 옮기기 정리안은 propose_wiki_moves (⟨id⟩ 로 가리킴)');return L.join('\n');
  }
  const k=norm(query),hit=X.wiki.filter(r=>norm(rowTitle(X,r)).includes(k)||norm(rowPath(X,r)).includes(k));
  const rows=hit.length?hit:X.wiki.filter(r=>norm(strip(r.body)).includes(k));
  if(!rows.length)return `‘${query}’ 위키 행을 찾지 못했어요`;
  const L=[];rows.slice(0,20).forEach(r=>{
    L.push(`## ${rowPath(X,r)}`,strip(r.body)||'(본문 없음)');
    const kids=X.wiki.filter(w=>w.parent===r.id);if(kids.length)L.push('하위: '+kids.map(w=>rowTitle(X,w)).join(' · '));
    L.push('');
  });
  return L.join('\n');
}

/* 카드 모아 보기: unused(아직 안 쓴) · star · grave(무덤) · all · kind 이름 · 인물 이름 */
function cards(st,{filter='unused',who,limit=120}={}){
  const X=index(st);let list=X.cards.slice();const f=one(filter)||'unused';
  if(f==='unused')list=list.filter(c=>live(c)&&!X.where.has(c.id)&&!c.filed);
  else if(f==='star')list=list.filter(c=>live(c)&&c.star);
  else if(f==='grave')list=list.filter(c=>c.discarded);
  else if(f!=='all'){const k=X.kinds.find(x=>norm(x.name)===norm(f)||x.id===f);if(k)list=list.filter(c=>live(c)&&c.kind===k.id);else list=list.filter(live)}
  if(one(who)){const e=findEntity(st,who);if(!e)return `‘${who}’ 인물을 찾지 못했어요`;list=list.filter(c=>[...(c.chars||[]),...(c.autoChars||[])].includes(e.id))}
  list.sort((a,b)=>(b.updated||b.created||0)-(a.updated||a.created||0));
  const n=Math.max(1,Math.min(500,Math.floor(+limit)||120));
  const L=[`# 카드 (${f}${who?' · '+who:''}) ${list.length}장`,''];
  list.slice(0,n).forEach(c=>L.push(cardLine(X,c,{full:true})));
  if(list.length>n)L.push(`… ${list.length-n}장 더${n<500?' (limit 을 늘려서 · 최대 500)':' (filter · who 로 좁혀서)'}`);
  return L.join('\n');
}

/* 검색: 인물 · 카드 · 위키 · 화 메모 */
function search(st,q){
  const X=index(st),k=norm(q);if(!k)return '찾을 말을 적어 주세요';
  const has=t=>norm(t).includes(k),L=[`# ‘${q}’ 찾기`,''];
  const ents=X.chars.filter(c=>has(c.name)||(c.aliases||[]).some(has)||has(c.summary)||has(c.memo)||arr(c.fields).some(f=>has(f.value)));
  if(ents.length){L.push('## 인물 · 설정');ents.forEach(c=>{const f=arr(c.fields).find(f=>has(f.value));L.push(`- ${s(c.name)}${f?` · ${one(f.label)}: ${cut(f.value,140)}`:one(c.summary)?' — '+cut(c.summary,140):''}`)});L.push('')}
  const cs=X.cards.filter(c=>has(c.text)||(c.branches||[]).some(b=>has(b.text)));
  if(cs.length){L.push(`## 카드 (${cs.length})`);cs.slice(0,60).forEach(c=>L.push(cardLine(X,c)));L.push('')}
  const ws=X.wiki.filter(r=>has(rowTitle(X,r))||has(strip(r.body)));
  if(ws.length){L.push('## 위키');ws.slice(0,30).forEach(r=>L.push(`- ${rowPath(X,r)}: ${cut(strip(r.body),160)}`));L.push('')}
  const es=X.eps.map((e,i)=>({e,i})).filter(({e})=>has(e.title)||has(e.memo));
  if(es.length){L.push('## 화');es.forEach(({e,i})=>L.push(`- ${i+1}화 ${one(e.title)}: ${cut(e.memo,140)}`))}
  if(L.length<=2)L.push('(찾은 게 없어요)');
  return L.join('\n');
}

/* 작품 전체를 마크다운 한 편으로 (Claude 프로젝트에 올리는 정리본 · 앱 내보내기) */
function fullMarkdown(st,name){
  const X=index(st),L=[overview(st,name),''];
  X.chars.forEach(c=>{L.push('---','',entity(st,c.id).replace(/^# /,'## ').replace(/\n## /g,'\n### '),'')});
  L.push('---','',timeline(st,{full:true,budget:Infinity}),'');      // 정리본 파일은 자르지 않음 (Claude 도구로 보낼 때만 server.js 가 자름)
  if(X.wiki.length){L.push('---','','# 위키','');const walk=(p,d)=>X.wiki.filter(r=>(r.parent||null)===p).forEach(r=>{L.push(`${'#'.repeat(Math.min(6,d+2))} ${rowTitle(X,r)}`);if(strip(r.body))L.push(strip(r.body));L.push('');if(d<6)walk(r.id,d+1)});walk(null,0)}
  const idle=X.cards.filter(c=>live(c)&&!X.where.has(c.id)&&!c.filed);
  if(idle.length){L.push('---','',`# 아직 안 쓴 카드 (${idle.length})`,'');idle.forEach(c=>L.push(cardLine(X,c,{place:false,full:true})))}
  L.push('',`> 정리한 때: ${new Date().toISOString().slice(0,16).replace('T',' ')}`);
  return L.join('\n');
}

const api={BUDGET,index,wikiMemos,loose,rowPath,rowTitle,overview,findEntity,entity,timeline,wiki,cards,search,fullMarkdown,strip};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else if(typeof window!=='undefined')window.claudeDigest=api;
})();
