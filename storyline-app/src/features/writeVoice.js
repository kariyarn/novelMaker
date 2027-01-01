/* ============ 눌러서 말하기 (집필실 · 손가락으로 쓰는 기기) ============
   마이크 단추를 누르고 있는 동안 말하면, 떼는 순간 커서 자리에 글로 들어감. 짧게 누르면 켜진 채로 있고 다시 누르면 끝.
   키보드를 띄우지 않으므로 화면이 그대로. 소리를 글로 바꾸는 것은 브라우저(사파리)의 기능이고, 앱은 소리를 따로 저장하거나 보내지 않음
   말로 고치기: 한 번에 한 말이 통째로 아래 말일 때만 알아들음 (이야기 속 문장과 헷갈리지 않게) */
const VOICE=window.SpeechRecognition||window.webkitSpeechRecognition;
const VO_MARK=[[/\s*(?:마침표|온점)(?=\s|$)/g,'.'],[/\s*(?:쉼표|반점)(?=\s|$)/g,','],[/\s*물음표(?=\s|$)/g,'?'],[/\s*느낌표(?=\s|$)/g,'!'],[/\s*말줄임표(?=\s|$)/g,'…'],[/(^|\s)따옴표 열고\s*/g,'$1“'],[/\s*따옴표 닫고(?=\s|$)/g,'”'],[/\s*(?:줄 ?바꿈|다음 줄)(?=\s|$)\s*/g,'\n']];
const voClean=t=>VO_MARK.reduce((s,[a,b])=>s.replace(a,b),t.replace(/\s+/g,' ').trim());
function voOrder(t,text){      // 말 → {k: 할 일}. 시킨 말이 아니면 null
  const s=t.replace(/[.,!?…]/g,'').replace(/\s+/g,' ').trim(),q=s.replace(/ /g,'');
  if(/^(되돌려|되돌리기|취소해|방금거취소)(줘|주세요)?$/.test(q))return {k:'undo'};
  if(/^(마지막|끝)문장(을)?(지워|삭제해)(줘|주세요)?$/.test(q))return {k:'cut'};
  if(/^(새글|새장면)(써줘|시작|열어줘|으로)?$/.test(q))return {k:'new'};
  const m=s.match(/^(.+?)(?:을|를) (.+?)(?:으로|로) (?:바꿔|고쳐) ?(?:줘|주세요)$/);
  if(m){const a=m[1].trim(),i=text.lastIndexOf(a);if(i>=0)return {k:'swap',a,b:m[2].trim(),i}}
  return null;
}
function voCut(text){const s=text.trimEnd(),i=Math.max(...[...s.slice(0,-1).matchAll(/[.!?…]["'”’]?\s+|\n/g)].map(m=>m.index+m[0].length),0);return s.slice(0,i).trimEnd()}      // 마지막 문장을 뺀 글
const VO_TAIL=['이가','을를','은는','과와'];
function voTail(w,rest){      // 바꾼 말의 받침에 맞게 바로 뒤의 조사도 (바람이 → 파도가)
  const k=w.charCodeAt(w.length-1)-0xAC00,p=VO_TAIL.find(x=>x.includes(rest[0]||' '));return k<0||k>11171||!p||!/^.(?=[\s.,!?…”’]|$)/.test(rest)?rest:p[k%28?0:1]+rest.slice(1)}
function voJoin(v,a,b,t){      // v 의 a~b 자리에 t 를 넣음: 앞뒤가 붙지 않게 띄어 줌
  const pre=a&&!/[\s“‘「『([]/.test(v[a-1])&&!/^[\s.,!?…”’]/.test(t)?' ':'',post=b<v.length&&!/[\s.,!?…”’]/.test(v[b])&&!/\s$/.test(t)?' ':'';return {text:v.slice(0,a)+pre+t+post+v.slice(b),at:a+pre.length+t.length};
}
let VO=null;      // 듣는 중: {rec, ta, id, a, b, done 확정된 말, now 지금 세션의 말, held 손가락, off 끝내는 중}
const voBtns=on=>document.querySelectorAll('.wrmic').forEach(b=>{b.setAttribute('aria-pressed',String(on));b.classList.toggle('ac',on)});
function voShow(){
  const box=document.querySelector('.wrpad,.wrpaper');let e=document.querySelector('.wrhear');if(!VO||!box){if(e)e.remove();return}
  if(!e||e.parentNode!==box){if(e)e.remove();e=h('div',{class:'wrhear',role:'status'},h('span',{class:'wrwave','aria-hidden':'true'},h('i'),h('i'),h('i'),h('i'),h('i')),h('p',{}));box.append(e)}
  e.lastChild.textContent=(VO.done+' '+VO.now).trim()||(VO.off?'글로 옮기는 중':VO.live?'듣고 있어요':'마이크를 켜는 중');
}
function voStart(held){
  if(VO||wrNo())return;const tas=wrTas(),ta=tas.find(t=>t===document.activeElement)||tas.find(t=>t.dataset.id===(wrNow().id||''))||tas[tas.length-1];if(!ta)return;
  VO={ta,id:ta.dataset.id,a:ta.selectionStart,b:ta.selectionEnd,done:'',now:'',held,live:false,heard:false,off:false};voBtns(true);voListen();voShow();
}
function voListen(){
  const v=VO,rec=v.rec=new VOICE();rec.lang='ko-KR';rec.continuous=true;rec.interimResults=true;
  rec.onstart=()=>{if(VO!==v)return rec.abort();v.live=true;voShow()};
  rec.onresult=e=>{if(VO!==v||v.rec!==rec)return;v.heard=true;v.now=[...e.results].map(r=>r[0].transcript).join(' ').replace(/\s+/g,' ').trim();voShow()};
  rec.onerror=e=>{if(VO===v&&v.rec===rec&&!/^(no-speech|aborted)$/.test(e.error)){v.err=e.error;v.off=true}};
  rec.onend=()=>{if(VO!==v||v.rec!==rec)return;const got=v.now;v.done=(v.done+' '+got).trim();v.now='';if(v.off||!got)return voDone();voListen()};      // 잠깐 쉬어서 브라우저가 먼저 끝냈으면 이어서 들음
  try{rec.start()}catch(e){if(v.done)voDone();else{v.err=e.name;voDone()}}
}
function voStop(){      // 더 듣지 않고 마지막 말을 기다림. 브라우저가 끝났다고 알려 주지 않는 일이 있어 2.5초까지만
  const v=VO;if(!v||v.off)return;v.off=true;voShow();try{v.rec.stop()}catch(e){}
  setTimeout(()=>{if(VO!==v)return;v.done=(v.done+' '+v.now).trim();v.now='';try{v.rec.abort()}catch(e){}voDone()},2500);
}
function voDone(){
  const v=VO;if(!v)return;VO=null;voBtns(false);voShow();const t=v.done;
  if(t)return voPut(v,t);
  if(v.err==='network')return toast('인터넷이 끊겨서 말을 글로 옮기지 못했어요');
  if(v.err==='not-allowed'&&v.held&&VO_PID!==null){VO_AGAIN=true;return}      // 누르는 순간에는 막고 뗀 뒤에만 허락하는 브라우저: 떼면 켜진 채로 다시
  if(v.err||!v.live)return toast(v.err?'여기서는 마이크를 쓸 수 없어요 · 마이크를 허용하거나 키보드의 마이크 단추를 써 주세요':'마이크가 켜지지 않았어요 · 허용을 누른 뒤에 다시 해 보고, 그래도 안 되면 키보드의 마이크 단추를 써 주세요');
  toast('들린 말이 없어요 · 단추를 누른 채 말해 주세요');
}
function voPut(v,said){
  const ta=v.ta.isConnected?v.ta:wrTas().find(t=>v.id&&t.dataset.id===v.id),old=ta?ta.value:'',o=ta?voOrder(said,old):null;
  if(!ta){      // 듣는 사이 그 글을 떠났으면 잃지 않게: 그 카드 끝에, 카드가 없으면 기다리는 글로
    const c=cardById(v.id),x=voClean(said);act(()=>{if(c){c.text=voJoin(c.text,c.text.length,c.text.length,x).text;stamp(c)}else S.cards.unshift(newCard(wrKind(),x))});return toast(c?'말하던 글 끝에 넣었어요':'기다리는 글에 넣었어요',{undo:true})}
  if(o&&o.k==='undo'){undo();return toastClose()}
  if(o&&o.k==='new')return wrBlank();
  let r,msg='말한 대로 넣었어요';
  if(o&&o.k==='cut'){const text=voCut(old);if(text===old)return toast('지울 문장이 없어요');r={text,at:text.length};msg='마지막 문장을 지웠어요'}
  else if(o){r={text:old.slice(0,o.i)+o.b+voTail(o.b,old.slice(o.i+o.a.length)),at:o.i+o.b.length};msg=`바꿨어요 · ${o.a} → ${o.b}`}
  else r=voJoin(old,Math.min(v.a,old.length),Math.min(v.b,old.length),voClean(said));
  lastEdit=0;ta.value=r.text;ta.setSelectionRange(r.at,r.at);      // lastEdit: 바로 앞의 글쓰기와 따로 되돌려지게
  if(!r.text.trim()&&ta.dataset.id){const c=cardById(ta.dataset.id);edit(()=>{c.text='';stamp(c)});fitOne(ta);wrFoot()}else wrInput(ta);
  lastEdit=0;toast(msg,{undo:true});
}
/* 단추는 하나를 계속 씀: 아래 줄은 글을 쓸 때마다 다시 그려지는데, 누르고 있는 단추가 사라지면 손을 떼도 모름 */
let VO_BTN=null,VO_PID=null,VO_AGAIN=false;
function wrMic(){
  if(!VOICE||wrRO()||!matchMedia('(pointer: coarse)').matches)return [];
  if(VO_BTN)return [VO_BTN];let at=0;
  const up=e=>{if(e.pointerId!==VO_PID)return;VO_PID=null;if(VO_AGAIN){VO_AGAIN=false;return voStart(false)}if(VO&&(e.type==='pointercancel'||performance.now()-at>350))voStop()};      // 짧게 눌렀으면 켜 둠
  const b=VO_BTN=dotBtn('mic','눌러서 말하기',e=>{if(e.detail===0){if(VO)voStop();else voStart(false)}},{class:'wrflat wrmic','aria-pressed':'false',oncontextmenu:e=>e.preventDefault(),onmousedown:e=>e.preventDefault(),
    onpointerdown:e=>{if(e.button||!e.isPrimary)return;e.preventDefault();if(VO)return voStop();VO_PID=e.pointerId;VO_AGAIN=false;at=performance.now();voStart(true);try{b.setPointerCapture(VO_PID)}catch(x){}},onpointerup:up,onpointercancel:up});
  b.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});return [b];      // 아이폰: 꾹 누를 때 글자 고르기 · 돋보기가 뜨지 않게
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)voStop()});
