/* 취향진단.html 만들기: 진짜 앱(storyline-app)의 CSS · JS 를 한 파일 안에 넣어서,
   흉내 낸 화면이 아니라 '지금 앱 그대로'에서 설정 하나씩만 바꿔 보게 함.
   실행: node design/도구/취향진단-만들기.js  → design/취향진단.html
   앱 코드가 바뀌면 다시 실행하면 됨 (앱 파일은 읽기만 함) */
const fs=require('fs'),path=require('path');
const APP=path.join(__dirname,'../../storyline-app');
const OUT=path.join(__dirname,'../취향진단.html');
const SHELL=path.join(__dirname,'취향진단-틀.html');

let html=fs.readFileSync(path.join(APP,'index.html'),'utf8');
const esc=s=>s.replace(/<\/script/gi,'<\\/script');
html=html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/,'');      // 한 파일에 넣은 글(인라인)을 막지 않게
html=html.replace(/<link rel="stylesheet" href="([^"]+)">/g,(m,f)=>`<style>${fs.readFileSync(path.join(APP,f),'utf8')}</style>`);
html=html.replace(/<link [^>]*>/g,'');      // 아이콘 · manifest 같은 나머지 링크는 필요 없음
html=html.replace(/<script src="([^"]+)"><\/script>/g,(m,f)=>`<script>${esc(fs.readFileSync(path.join(APP,f),'utf8'))}</script>`);
if(/<script src=/.test(html))throw new Error('안 넣은 스크립트가 남았어요');

// 맨 앞: 브라우저 저장소 대신 메모리 (사용자의 진짜 데이터에 손대지 않음 · 샌드박스에서도 돌게)
const PRE=`<script>(function(){const mk=()=>{const m={};return {getItem:k=>Object.prototype.hasOwnProperty.call(m,k)?m[k]:null,setItem:(k,v)=>{m[k]=String(v)},removeItem:k=>{delete m[k]},clear:()=>{for(const k in m)delete m[k]},key:i=>Object.keys(m)[i]||null,get length(){return Object.keys(m).length}}};
const ls=mk();ls.setItem('storyline_ui_v1',JSON.stringify({toured:true}));
try{Object.defineProperty(window,'localStorage',{value:ls,configurable:true})}catch(e){}
try{Object.defineProperty(window,'sessionStorage',{value:mk(),configurable:true})}catch(e){}
try{window.matchMedia=(q=>{const o=window.matchMedia.bind(window);return s=>/prefers-color-scheme/.test(s)?{matches:false,media:s,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}:o(s)})()}catch(e){}
})();<\/script>`;
// 맨 뒤: 바깥(진단 화면)에서 설정을 받아 그대로 적용
const POST=`<style id="tz"></style><script>(function(){
const TOK={pm:{base:'',soft:':root{--pm:72%!important}',pale:':root{--pm:50%!important}'},
  shadow:{base:'',flat:':root{--shadow:0 0 0 1px var(--line)!important}.kcard.board{box-shadow:0 0 0 1px var(--line)!important}',lift:':root{--shadow:0 2px 4px rgba(0,0,0,.08),0 14px 34px rgba(0,0,0,.13)!important}.kcard.board{box-shadow:0 2px 4px rgba(0,0,0,.08),0 14px 34px rgba(0,0,0,.13)!important}'},
  line:{base:'',faint:':root{--line:color-mix(in srgb,var(--ink) 5%,transparent)!important}',strong:':root{--line:color-mix(in srgb,var(--ink) 17%,transparent)!important}'}};
let last='';
function apply(c){
  try{
    const s=S.settings;
    s.theme=c.theme;s.family=c.family;s.font=c.font;s.noteShape=c.noteShape;s.boardPat=c.boardPat;s.boardBg=c.boardBg;s.hlStyle=c.hlStyle;s.leftStyle=c.leftStyle;s.look='tidy';s.simple=false;
    UI.mode=c.screen==='tl'?'tl':'story';
    if(UI.mode==='story'){const a=S.characters[0];if(a)UI.sel=a.id}
    document.getElementById('tz').textContent=['pm','shadow','line'].map(k=>TOK[k][c[k]||'base']||'').join('');
    if(typeof closeModal==='function'&&document.getElementById('modal')&&document.getElementById('modal').classList.contains('on'))closeModal();
    applySettings();renderAll();
    if(UI.mode==='story'&&typeof fitView==='function'){try{fitView(UI.sel)}catch(e){}}
    parent.postMessage({tz:'applied',key:c.key},'*');
  }catch(e){parent.postMessage({tz:'error',msg:String(e&&e.message||e)},'*')}
}
addEventListener('message',e=>{const d=e.data;if(d&&d.tz==='apply')apply(d.cfg)});
function extra(){      // 보드가 너무 비지 않게 예시 카드 몇 장 더 (이 화면 안에서만)
  const T=[['scene','도윤이 하린의 우산을 거꾸로 접는다. 하린은 그게 더 빨리 마른다는 걸 처음 안다.'],['line','"그건 빌려준 거예요, 준 거예요?" — 도윤'],['memo','도윤의 아비투스: 계산은 빠르고 감정은 늦게 온다.'],['scene','비 오는 새벽, 도윤이 배달 가방에서 도시락 두 개를 꺼낸다.'],['line','"고맙다는 말은 얼마예요?" — 하린']];
  T.forEach(([k,t])=>S.cards.push(newCard(k,t)));autoLinkAll();
}
let tries=0;(function ready(){if(typeof S!=='undefined'&&typeof renderAll==='function'&&document.querySelector('.kcard')){try{extra();renderAll()}catch(e){}setTimeout(()=>parent.postMessage({tz:'ready'},'*'),500)}else if(tries++<200)setTimeout(ready,50)})();
document.addEventListener('keydown',e=>{if(['1','2','3','4','5','t','T','Enter','ArrowLeft','ArrowRight'].includes(e.key)&&!(e.target&&(e.target.isContentEditable||/INPUT|TEXTAREA/.test(e.target.tagName))))parent.postMessage({tz:'key',key:e.key},'*')});
})();<\/script>`;
html=html.replace(/<head>/,'<head>'+PRE).replace(/<\/body>/,POST+'</body>');

const shell=fs.readFileSync(SHELL,'utf8');
const LS=new RegExp(String.fromCharCode(0x2028),'g'),PS=new RegExp(String.fromCharCode(0x2029),'g');
const data=JSON.stringify(html).replace(/</g,'\\u003c').replace(LS,'\\u2028').replace(PS,'\\u2029');
const out=shell.replace('/*__APP__*/null',()=>data);
fs.writeFileSync(OUT,out);
console.log('만듦:',OUT,(out.length/1024|0)+'KB');
