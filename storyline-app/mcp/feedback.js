// Claude 연결: 앱 개선용 기록(사용 기록 · 리포트)을 읽기 좋은 글로 (자료 모양은 storage/feedback.js)
//   source.feedback(머리글자, id?) → [객체] : 'u' 사용 기록 · 'r' 리포트 · 'i' 이미지
const day=t=>{const d=new Date(t||0);return isNaN(d)?'?':d.toISOString().slice(0,16).replace('T',' ')};
const CTX={screen:'화면',size:'창 크기',device:'기기',version:'버전',theme:'테마',browser:'브라우저'};
function usageText(list,days=30,now=Date.now()){
  days=Math.max(1,Math.min(400,Math.floor(+days)||30));
  const from=new Date(now-(days-1)*864e5).toISOString().slice(0,10),sum={},used=new Set(),devs=[];
  for(const u of list){
    if(!u||u.gone)continue;let n=0;
    for(const [d,m] of Object.entries(u.days||{})){if(d<from)continue;for(const [k,v] of Object.entries(m||{})){sum[k]=(sum[k]||0)+(+v||0);n+=k.startsWith('화면 시간:')?0:+v||0;used.add(d)}}
    if(n)devs.push(`${u.name||'기기'} ${n}번`);
  }
  const rows=Object.entries(sum).sort((a,b)=>b[1]-a[1]),time=rows.filter(([k])=>k.startsWith('화면 시간:')),acts=rows.filter(([k])=>!k.startsWith('화면 시간:'));
  if(!rows.length)return `최근 ${days}일 사용 기록이 없어요.`;
  return [`# 노벨메이커 사용 기록 · 최근 ${days}일 (기록이 있는 날 ${used.size}일)`,devs.length?'기기: '+devs.join(' · '):'',
    '\n## 화면별 쓴 시간 (분)',...(time.length?time.map(([k,v])=>`- ${k.slice(7)}: ${v}`):['- (없음)']),
    '\n## 기능별 쓴 횟수',...(acts.length?acts.map(([k,v])=>`- ${k}: ${v}`):['- (없음)']),
    '\n> 세는 기능만 나와요. 목록에 없다고 꼭 안 쓴 것은 아니에요.'].filter(Boolean).join('\n');
}
const live=list=>list.filter(r=>r&&r.id&&!r.gone).sort((a,b)=>(b.at||0)-(a.at||0));
function reportsText(list,status='open'){
  const all=live(list),L=all.filter(r=>status==='all'||(r.status==='done'?'done':'open')===status);
  if(!L.length)return `리포트가 없어요 (${{open:'남은 것',done:'끝난 것',all:'전체'}[status]||status}).`;
  return `# 리포트 ${L.length}건\n`+L.map(r=>`- [${r.status==='done'?'끝남':'남음'}] ${day(r.at)} · ${(r.ctx&&r.ctx.screen)||'?'} · ${String(r.text||'(글 없음)').replace(/\s+/g,' ').slice(0,300)}${(r.images||[]).length?` · 이미지 ${r.images.length}장`:''}  ⟨id:${r.id}⟩`).join('\n');
}
function reportText(r){
  return [`# 리포트 ${r.id} · ${r.status==='done'?'끝남':'남음'}`,`적은 때(UTC): ${day(r.at)}`,...Object.entries(r.ctx||{}).filter(([k,v])=>CTX[k]&&v).map(([k,v])=>`${CTX[k]}: ${v}`),'',String(r.text||'(글 없음)')].join('\n');
}
const imageOf=i=>{const m=i&&!i.gone&&/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(String(i.data||''));return m?{type:'image',mimeType:m[1],data:m[2]}:null};
module.exports={usageText,reportsText,reportText,imageOf,live};
