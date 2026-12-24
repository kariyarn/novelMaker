// 앱 개선용 기록: 버그 · 고칠 점 리포트와 기능 사용 횟수 (앱 · 웹이 같이 씀) — 작품과 상관없는 앱 전체 것
//   r-<id>  리포트 {id, at, upd, text, status:'open'|'done', images:[이미지 id], ctx:{screen, size, …}} · 지우면 {id, gone:true, upd}
//   i-<id>  리포트에 붙인 이미지 {id, data:'data:image/jpeg;base64,…'} · 지우면 {id, gone:true}
//   u-<기기> 사용 기록 {dev, name, days:{'2026-12-24':{'기능 이름':횟수}}} — 기능 이름과 횟수만, 작품 내용은 담지 않음
//           wr:{'2026-12-24':{작품 id:쓴 글자 수}} 집필 기록 (features/writeLog.js)
//           이미지 id 가 wk 로 시작하면 위키 본문의 사진 (features/wikiBlocks.js)
//   'feedback/<id>.json' 으로 동기화 (storage/syncCore.js · 글꼴과 같은 길) → Claude 연결(mcp/feedback.js)이 읽음
const FB_ID=/^[riu]-[\w-]{1,60}$/;
const fbRel=id=>`feedback/${id}.json`,fbIdOf=rel=>{const m=/^feedback\/([riu]-[\w-]{1,60})\.json$/.exec(rel);return m?m[1]:null};
const fbParse=t=>{try{const o=JSON.parse(t);return o&&typeof o==='object'&&!Array.isArray(o)?o:null}catch(e){return null}};
/* 두 기기에서 다르게 바뀐 것: 리포트는 나중에 고친 쪽(지운 건 지운 대로) · 사용 횟수는 날마다 큰 쪽 */
function fbMerge(id,mine,theirs){
  const a=fbParse(mine),b=fbParse(theirs);if(!a)return theirs;if(!b)return mine;
  if(id[0]!=='u'){if(!!a.gone!==!!b.gone)return a.gone?mine:theirs;return (b.upd||0)>(a.upd||0)?theirs:mine}
  const big=f=>{const out={};for(const o of [a,b])for(const [d,m] of Object.entries(o[f]||{})){const t=out[d]=out[d]||{};for(const [k,n] of Object.entries(m||{}))t[k]=Math.max(k in t?t[k]:-Infinity,+n||0)}return out};
  return JSON.stringify({...a,days:big('days'),...(a.wr||b.wr?{wr:big('wr')}:{})});
}
// kv: {ids() → [id], get(id) → 글 | null, put(id, 글) → 성공 여부}
function createFeedback(kv){
  return {
    ids:()=>kv.ids().filter(id=>FB_ID.test(id)),
    read:id=>FB_ID.test(String(id))?kv.get(id):null,
    write:(id,text)=>FB_ID.test(String(id))&&!!fbParse(text)&&kv.put(id,text)!==false,
  };
}
const NOFEEDBACK={ids:()=>[],read:()=>null,write:()=>false};
/* global module */
if(typeof module!=='undefined')module.exports={createFeedback,fbMerge,fbRel,fbIdOf,NOFEEDBACK};
