// Claude 연결 (MCP 서버): 도구 · 프롬프트 정의와 JSON-RPC 처리. 주고받는 길(내 컴퓨터 stdio · 원격 HTTP)과 상관없음
//   source: {works() → [{id,name,archived,updated,current}], load(id) → 작품 객체, propose(id, items, meta) → {ok, message}}
//   내 컴퓨터: mcp/local.js · 원격(claude.ai 커넥터): api/mcp.js
const D=require('./digest'),F=require('./feedback');
const PROTOCOL='2025-06-18';
const SUPPORTED=['2025-06-18','2025-03-26','2024-11-05'];

const W={type:'string',description:'작품 이름이나 id. 비우면 가장 최근에 고친 작품'};
const TOOLS=[
  {name:'list_works',title:'작품 목록',description:'노벨메이커(캐릭터 스토리라인)의 작품 목록. 잠긴 작품 · 보관한 작품도 보여요. 다른 도구의 work 에 이름을 넣어요.',inputSchema:{type:'object',properties:{}},annotations:{readOnlyHint:true}},
  {name:'get_overview',title:'작품 개요',description:'작품 하나의 개요: 인물 · 설정 요약, 화 목록, 위키 묶음, ★꼭 쓸 카드, 숫자. 작품을 처음 볼 때 먼저 불러요.',inputSchema:{type:'object',properties:{work:W}},annotations:{readOnlyHint:true}},
  {name:'get_entity',title:'인물 · 설정 보기',description:'인물이나 설정 하나의 전부: 시트 항목, 목표, 관계(양쪽), 위키 문서, 이 인물이 나오는 카드(쓴 것 · 안 쓴 것).',inputSchema:{type:'object',properties:{work:W,name:{type:'string',description:'인물 · 설정 이름이나 별명'}},required:['name']},annotations:{readOnlyHint:true}},
  {name:'get_timeline',title:'타임라인',description:'화별로 넣은 카드(장면 · 대사)와 화 메모. from · to 로 화 범위를 좁혀요(1부터). full=true 면 카드 글을 자르지 않아요. 길면 화 단위로 끊고 이어 읽을 from 을 끝에 알려 줘요.',inputSchema:{type:'object',properties:{work:W,from:{type:'integer'},to:{type:'integer'},full:{type:'boolean'}}},annotations:{readOnlyHint:true}},
  {name:'get_wiki',title:'위키',description:'위키(설정 메모를 행으로 정리한 나무). query 가 없으면 목차(행마다 ⟨id⟩)와 아직 위키에 안 넣은 ‘정리할 메모’(⟨id⟩), 있으면 그 제목(또는 본문에 그 말이 든) 행의 본문.',inputSchema:{type:'object',properties:{work:W,query:{type:'string'}}},annotations:{readOnlyHint:true}},
  {name:'get_cards',title:'카드 모아 보기',description:'카드(포스트잇) 모아 보기. filter: unused(아직 화에 안 넣은 아이디어, 기본) · star(꼭 쓸 것) · grave(무덤: 버려진 아이디어) · all · 분류 이름. who 로 인물을 좁혀요.',inputSchema:{type:'object',properties:{work:W,filter:{type:'string'},who:{type:'string'},limit:{type:'integer'}}},annotations:{readOnlyHint:true}},
  {name:'search',title:'찾기',description:'인물 시트 · 카드(갈래 포함) · 위키 · 화 메모에서 낱말 찾기.',inputSchema:{type:'object',properties:{work:W,query:{type:'string'}},required:['query']},annotations:{readOnlyHint:true}},
  {name:'get_full_text',title:'작품 전체 정리본',description:'작품 전체를 마크다운 한 편으로 (인물 · 설정 · 타임라인 · 위키 · 안 쓴 카드). 길 수 있으니 전체를 훑어야 할 때만.',inputSchema:{type:'object',properties:{work:W}},annotations:{readOnlyHint:true}},
  {name:'propose_cards',title:'아이디어 카드 제안',description:'작품에 아이디어를 포스트잇으로 제안해요. 앱의 ‘Claude 제안’ 분류로 들어가고, 사용자가 고르지 않으면 카드 무덤 규칙대로 사라져요. 사용자의 글을 고치거나 지우지 않아요. 한 카드에 한 장면 · 대사 · 아이디어.',
    inputSchema:{type:'object',properties:{work:W,reason:{type:'string',description:'왜 제안하는지 한 줄 (앱 알림에 보여요)'},cards:{type:'array',minItems:1,maxItems:30,items:{type:'object',properties:{text:{type:'string'},characters:{type:'array',items:{type:'string'},description:'이어 줄 인물 · 설정 이름'},episode:{type:'integer',description:'이 화에 넣자는 제안이면 화 번호 (카드에 표시만 하고 화에 넣지는 않음)'}},required:['text']}}},required:['cards']},annotations:{readOnlyHint:false,destructiveHint:false}},
  {name:'propose_wiki',title:'위키 정리 제안',description:'위키에 정리한 문서를 제안해요. 위키 맨 위 ‘✦ Claude 정리’ 묶음 아래 새 행으로 들어가요 (기존 행은 고치지 않아요). body 는 줄글 · 목록(- ) 마크다운.',
    inputSchema:{type:'object',properties:{work:W,title:{type:'string'},body:{type:'string'},about:{type:'string',description:'이 문서가 다루는 인물 · 설정 이름 (있으면)'}},required:['title','body']},annotations:{readOnlyHint:false,destructiveHint:false}},
  {name:'propose_wiki_moves',title:'위키 옮기기 정리안',description:'위키를 다시 정리하는 안을 보내요: 정리할 메모를 어느 행 아래에 넣을지, 기존 행을 어디로 옮길지. 앱에서 사용자가 한 건씩 보고 고른 뒤 ‘적용’을 눌러야 바뀌고, 되돌리기 한 번에 전부 돌아가요 (바로 바뀌지 않음 · 글은 고치거나 지우지 않음). get_wiki(목차)의 ⟨id⟩ 로 가리켜요. 분류가 애매하면 억지로 정하지 말고 alts 에 다른 후보를 넣어 사용자가 고르게 해요.',
    inputSchema:{type:'object',properties:{work:W,reason:{type:'string',description:'정리안 전체를 한 줄로 (앱에 보여요)'},
      moves:{type:'array',minItems:1,maxItems:80,items:{type:'object',properties:{
        item:{type:'string',description:'옮길 것의 id: 정리할 메모나 아직 안 쓴 카드(대사 · 장면도 됨) ⟨id⟩ 또는 위키 행 ⟨id⟩'},
        to:{type:'string',description:'넣을 자리: 위키 행 ⟨id⟩. 비우거나 root 면 작품 바로 아래(맨 위 묶음)'},
        new_group:{type:'string',description:'to 아래에 이 제목의 묶음 행을 새로 만들어(같은 제목이 이미 있으면 그 행) 그 안에 넣어요. 여러 건에 같은 이름을 쓰면 한 묶음에 모여요'},
        alts:{type:'array',items:{type:'string'},maxItems:3,description:'애매할 때 다른 후보 자리(위키 행 ⟨id⟩ 또는 root). 사용자가 고름'},
        why:{type:'string',description:'왜 여기인지 한 줄'}},required:['item']}}},required:['moves']},annotations:{readOnlyHint:false,destructiveHint:false}},
  {name:'get_app_usage',title:'앱 사용 기록',description:'노벨메이커 앱을 고칠 때 참고하는 기록: 사용자가 어떤 기능을 몇 번, 어느 화면을 몇 분 썼는지. 앱(노벨메이커) 개선안 · 화면 정리를 말할 때 먼저 봐요. 소설 내용은 없어요.',inputSchema:{type:'object',properties:{days:{type:'integer',description:'최근 며칠 (기본 30)'}}},annotations:{readOnlyHint:true}},
  {name:'list_app_reports',title:'앱 리포트 목록',description:'사용자가 앱에서 적어 둔 버그 · 고칠 점 목록. 노벨메이커 앱을 고치거나 개선안을 낼 때 봐요. 이미지는 get_app_report 로.',inputSchema:{type:'object',properties:{status:{type:'string',enum:['open','done','all'],description:'open: 남은 것(기본) · done: 끝난 것 · all: 전체'}}},annotations:{readOnlyHint:true}},
  {name:'get_app_report',title:'앱 리포트 보기',description:'리포트 하나의 글 · 적을 때의 화면과 기기 · 붙인 이미지.',inputSchema:{type:'object',properties:{id:{type:'string',description:'list_app_reports 의 ⟨id⟩'}},required:['id']},annotations:{readOnlyHint:true}},
];
const PROMPTS=[
  {name:'check_consistency',title:'설정 모순 찾기',description:'인물 시트 · 위키 · 장면 사이의 어긋남을 찾아요',args:['work','focus'],text:a=>`노벨메이커의 ‘${a.work||'가장 최근 작품'}’ 작품을 get_overview 로 보고, ${a.focus?`‘${a.focus}’를 중심으로 `:''}get_entity · get_wiki · get_timeline 을 읽어서 설정끼리 · 설정과 장면이 어긋나는 곳을 찾아 줘. 어디와 어디가 어떻게 다른지 근거(카드 id · 위키 행)와 함께, 고치는 방법은 두 가지씩. 정리한 결과는 propose_wiki 로 ‘설정 점검’ 문서로 남겨 줘.`},
  {name:'next_episode',title:'다음 화 아이디어',description:'지금까지 흐름을 보고 다음 화 전개를 제안해요',args:['work','episode'],text:a=>`노벨메이커의 ‘${a.work||'가장 최근 작품'}’ 작품의 타임라인(get_timeline)과 아직 안 쓴 카드(get_cards unused) · ★꼭 쓸 카드를 읽고, ${a.episode?a.episode+'화':'다음 화'} 전개를 세 갈래로 제안해 줘. 인물 목표 · 관계 단계(get_entity)를 근거로. 마음에 드는 걸 내가 고르면 그때 propose_cards 로 장면 카드를 넣어 줘.`},
  {name:'revive_grave',title:'무덤 살리기',description:'버려진 카드 중 지금 흐름에 살릴 만한 것을 골라요',args:['work'],text:a=>`노벨메이커의 ‘${a.work||'가장 최근 작품'}’ 작품의 무덤 카드(get_cards filter=grave)를 지금 타임라인과 비교해서, 다시 살릴 만한 카드 5장을 골라 이유와 들어갈 화를 알려 줘.`},
  {name:'organize_character',title:'인물 정리',description:'인물 하나의 흩어진 설정 · 장면을 한 문서로 정리해요',args:['work','name'],text:a=>`노벨메이커의 ‘${a.work||'가장 최근 작품'}’ 작품에서 ‘${a.name||'주인공'}’을 get_entity 와 search 로 모두 읽고, 성격 · 말씨 · 목표 · 관계 변화 · 아직 안 쓴 장면을 한 문서로 정리해 줘. 빈 곳(시트에 안 채운 항목, 장면이 없는 관계)도 짚어 줘. 정리본은 propose_wiki 로 남겨 줘.`},
  {name:'tidy_wiki',title:'위키 정리',description:'흩어진 메모 · 위키를 묶음별로 정리안을 내요',args:['work'],text:a=>`노벨메이커의 ‘${a.work||'가장 최근 작품'}’ 작품의 위키 목차와 정리할 메모(get_wiki)를 보고, 메모마다 어느 묶음에 들어가면 좋을지 · 엉뚱한 곳에 있는 행 · 새로 만들면 좋을 묶음을 정리해서 propose_wiki_moves 로 정리안을 보내 줘. 애매한 건 alts 에 후보를 넣어 내가 고르게 해 줘.`},
];

const MAX_OUT=150000;      // 도구 하나가 돌려주는 글의 끝 (아주 큰 작품에서 Claude 의 대화 창을 다 채우지 않게)
const text=t=>{t=String(t);if(t.length>MAX_OUT)t=t.slice(0,MAX_OUT)+`\n\n> 너무 길어서 여기까지만 보여 줬어요 (전체 ${t.length.toLocaleString()}자). get_overview · get_entity · get_timeline(from·to) · get_wiki(query) 로 나눠 읽어 주세요.`;return {content:[{type:'text',text:t}]}};
const oops=t=>({content:[{type:'text',text:String(t)}],isError:true});
const norm=t=>String(t||'').replace(/\s+/g,'').toLowerCase();

function createMcp({source,name='novelmaker',version='1.0.0',instructions}){
  async function pickWork(q){
    const list=await source.works();
    if(!list.length)throw new Error('작품이 없어요');
    if(!q){const cur=list.find(w=>w.current&&!w.archived);return cur||list.filter(w=>!w.archived).sort((a,b)=>(b.updated||0)-(a.updated||0))[0]||list[0]}
    const k=norm(q);
    const w=list.find(x=>x.id===q)||list.find(x=>norm(x.name)===k)||list.find(x=>norm(x.name).includes(k));
    if(!w)throw new Error(`‘${q}’ 작품을 찾지 못했어요. 있는 작품: ${list.map(x=>x.name).join(', ')}`);
    return w;
  }
  async function workState(q){const w=await pickWork(q);const st=await source.load(w.id);if(!st)throw new Error(`‘${w.name}’ 작품 파일을 읽지 못했어요`);return {w,st}}
  const feedback=(kind,id)=>source.feedback?source.feedback(kind,id):Promise.resolve([]);      // 앱 개선용 기록 (mcp/feedback.js)
  const clean=(v,n)=>String(v==null?'':v).slice(0,n);

  async function callTool(nm,a={}){
    switch(nm){
      case 'list_works':{
        const list=await source.works();
        return text(list.length?list.map(w=>`- ${w.name}${w.current?' (지금 연 작품)':''}${w.archived?' (보관함)':''}${w.stats?` · 인물 ${w.stats.p} · 카드 ${w.stats.c} · ${w.stats.n}자`:''}${w.updated?` · 고친 때 ${new Date(w.updated).toISOString().slice(0,10)}`:''}  ⟨id:${w.id}⟩`).join('\n'):'(작품이 없어요)');
      }
      case 'get_overview':{const {w,st}=await workState(a.work);return text(D.overview(st,w.name))}
      case 'get_entity':{const {st}=await workState(a.work);return text(D.entity(st,String(a.name||'')))}
      case 'get_timeline':{const {st}=await workState(a.work);return text(D.timeline(st,{from:a.from,to:a.to,full:!!a.full}))}
      case 'get_wiki':{const {st}=await workState(a.work);return text(D.wiki(st,{query:a.query}))}
      case 'get_cards':{const {st}=await workState(a.work);return text(D.cards(st,{filter:a.filter,who:a.who,limit:a.limit||120}))}
      case 'search':{const {st}=await workState(a.work);return text(D.search(st,String(a.query||'')))}
      case 'get_full_text':{const {w,st}=await workState(a.work);return text(D.fullMarkdown(st,w.name))}
      case 'get_app_usage':return text(F.usageText(await feedback('u'),a.days));
      case 'list_app_reports':return text(F.reportsText(await feedback('r'),['open','done','all'].includes(a.status)?a.status:'open'));
      case 'get_app_report':{
        const id=String(a.id||'').replace(/^r-/,''),r=/^[\w-]{1,58}$/.test(id)?F.live(await feedback('r',id))[0]:null;
        if(!r)return oops('그 리포트를 찾지 못했어요 (list_app_reports 의 ⟨id⟩)');
        const pics=[];for(const x of (Array.isArray(r.images)?r.images:[]).slice(0,6)){const i=/^[\w-]{1,58}$/.test(String(x))&&F.imageOf((await feedback('i',x))[0]);if(i)pics.push(i)}
        const lost=(r.images||[]).length-pics.length,out=text(F.reportText(r)+(lost>0?`\n\n(이미지 ${lost}장은 아직 이쪽에 없어요: 적은 기기에서 동기화되면 보여요)`:''));
        out.content.push(...pics);return out;
      }
      case 'propose_cards':{
        const w=await pickWork(a.work);
        const cards=(Array.isArray(a.cards)?a.cards:[]).slice(0,30).map(c=>({type:'card',text:clean(c&&c.text,4000).trim(),characters:Array.isArray(c&&c.characters)?c.characters.slice(0,12).map(x=>clean(x,80)):[],episode:Number.isInteger(c&&c.episode)?c.episode:undefined})).filter(c=>c.text);
        if(!cards.length)return oops('넣을 카드 글이 없어요');
        if(cards.reduce((a,c)=>a+c.text.length,0)>60000)return oops('한 번에 넣기엔 너무 길어요 (모두 합쳐 6만 자까지) · 나눠서 제안해 주세요');
        const r=await source.propose(w.id,cards,{reason:clean(a.reason,200)});
        return r&&r.ok?text(`‘${w.name}’에 카드 ${cards.length}장을 제안했어요. ${r.message||''}`.trim()):oops(r&&r.message||'제안을 넣지 못했어요');
      }
      case 'propose_wiki_moves':{
        const {w,st}=await workState(a.work);
        const X=D.index(st),rows=new Map(X.wiki.map(r=>[String(r.id),r])),memos=new Set(D.loose(X).map(c=>String(c.id)));
        const spot=v=>{v=clean(v,80).trim();return !v||v==='root'||v==='null'?null:v};
        const bad=[],moves=[],seen=new Set();
        (Array.isArray(a.moves)?a.moves:[]).slice(0,80).forEach((m,i)=>{
          if(!m||typeof m!=='object')return bad.push(`${i+1}번: 모양이 이상해요`);
          const item=clean(m.item,80).trim(),to=spot(m.to),group=clean(m.new_group,200).trim();
          const alts=(Array.isArray(m.alts)?m.alts:[]).slice(0,3).map(spot).filter(x=>x!==to).filter((x,j,A)=>A.indexOf(x)===j);
          const isRow=rows.has(item),isMemo=memos.has(item);
          if(!isRow&&!isMemo)return bad.push(`${i+1}번: ‘${item}’은 위키 행도, 아직 안 넣은 카드도 아니에요 (get_wiki 목차 · get_cards 의 ⟨id⟩)`);
          if(seen.has(item))return bad.push(`${i+1}번: ‘${item}’을 두 번 옮기려 해요`);
          for(const t of [to,...alts])if(t&&!rows.has(t))return bad.push(`${i+1}번: 자리 ‘${t}’ 위키 행이 없어요`);
          if(isRow)for(const t of [to,...alts]){let x=t&&rows.get(t),n=0;while(x&&n++<60){if(String(x.id)===item)return bad.push(`${i+1}번: 행을 자기 안으로 옮길 수 없어요`);x=x.parent?rows.get(String(x.parent)):null}}
          seen.add(item);moves.push({item,to,group:group||undefined,alts:alts.length?alts:undefined,why:clean(m.why,300).trim()||undefined});
        });
        if(bad.length)return oops('정리안을 넣지 못했어요. 고쳐서 다시 보내 주세요:\n- '+bad.join('\n- '));
        if(!moves.length)return oops('옮길 것이 없어요');
        const r=await source.propose(w.id,[{type:'moves',moves}],{reason:clean(a.reason,200)});
        return r&&r.ok?text(`‘${w.name}’에 위키 정리안 ${moves.length}건을 보냈어요. 사용자가 앱에서 보고 고른 뒤 적용해요. ${r.message||''}`.trim()):oops(r&&r.message||'정리안을 넣지 못했어요');
      }
      case 'propose_wiki':{
        const w=await pickWork(a.work);
        const item={type:'wiki',title:clean(a.title,200).trim(),body:clean(a.body,20000).trim(),about:clean(a.about,80)};
        if(!item.title||!item.body)return oops('제목과 본문이 필요해요');
        const r=await source.propose(w.id,[item],{reason:''});
        return r&&r.ok?text(`‘${w.name}’ 위키에 ‘${item.title}’ 문서를 제안했어요. ${r.message||''}`.trim()):oops(r&&r.message||'제안을 넣지 못했어요');
      }
    }
    return oops('없는 도구예요: '+nm);
  }

  /* JSON-RPC 메시지 하나 → 답 (알림이면 null) */
  async function handle(msg){
    if(!msg||typeof msg!=='object')return {jsonrpc:'2.0',id:null,error:{code:-32600,message:'Invalid Request'}};
    const {id,method,params}=msg,isReq=id!==undefined&&id!==null;
    const ok=result=>isReq?{jsonrpc:'2.0',id,result}:null;
    const bad=(code,message)=>isReq?{jsonrpc:'2.0',id,error:{code,message}}:null;
    try{
      switch(method){
        case 'initialize':{
          const want=params&&params.protocolVersion;
          return ok({protocolVersion:SUPPORTED.includes(want)?want:PROTOCOL,capabilities:{tools:{listChanged:false},prompts:{listChanged:false}},serverInfo:{name,title:'노벨메이커',version},
            instructions:instructions||'노벨메이커(캐릭터 스토리라인) 소설 구상 노트를 읽는 도구예요. 처음엔 list_works → get_overview 로 작품을 파악하고, 필요한 부분만 get_entity · get_timeline · get_wiki · get_cards · search 로 읽어요. 제안은 propose_cards · propose_wiki 로 넣고, 위키를 다시 정리하는 안은 propose_wiki_moves 로 보내요(사용자가 보고 적용). 사용자의 원래 글은 고치지 않아요. 한국어로 답해요.'});
        }
        case 'ping':return ok({});
        case 'tools/list':return ok({tools:TOOLS});
        case 'tools/call':{
          const nm=params&&params.name;if(!TOOLS.some(t=>t.name===nm))return bad(-32602,'없는 도구예요: '+nm);
          try{return ok(await callTool(nm,(params&&params.arguments)||{}))}catch(e){return ok(oops(e.message||String(e)))}
        }
        case 'prompts/list':return ok({prompts:PROMPTS.map(p=>({name:p.name,title:p.title,description:p.description,arguments:p.args.map(n=>({name:n,description:{work:'작품 이름 (비우면 가장 최근 작품)',focus:'살펴볼 인물 · 설정 (선택)',episode:'몇 화 (선택)',name:'인물 이름'}[n],required:false}))}))});
        case 'prompts/get':{
          const p=PROMPTS.find(x=>x.name===(params&&params.name));if(!p)return bad(-32602,'없는 프롬프트예요');
          return ok({description:p.description,messages:[{role:'user',content:{type:'text',text:p.text((params&&params.arguments)||{})}}]});
        }
        case 'resources/list':return ok({resources:[]});
        case 'resources/templates/list':return ok({resourceTemplates:[]});
        default:
          if(method&&method.startsWith('notifications/'))return null;
          return bad(-32601,'Method not found: '+method);
      }
    }catch(e){return bad(-32603,e.message||String(e))}
  }
  return {handle,callTool,pickWork};
}
module.exports={createMcp,TOOLS,PROMPTS,PROTOCOL};
