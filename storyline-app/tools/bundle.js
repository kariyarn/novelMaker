// 화면 코드 · 모양 묶기: index.html 이 불러오던 <script> · <link> 를 순서대로 이어 붙이고 줄임 (앱 · 웹이 같이 씀)
//   켤 때 80개 가까운 파일을 하나씩 읽던 시간이 없어짐. 개발 중(npm start)에는 원래 파일 그대로 씀
//   사용: node tools/bundle.js [만들 폴더]   → 설치본 · 업데이트에 들어갈 앱 전체를 폴더 하나로 (기본 app-dist/)
//   맥(build.sh) · 윈도우(electron-builder 의 beforePack) · 업데이트 묶음(pack-code.js)이 모두 이 폴더를 씀 → 한쪽에만 파일이 빠지는 일이 없음
const fs=require('fs'),path=require('path');
const APP=path.join(__dirname,'..');
const JS=/<script\s+src="([^"]+)"><\/script>\n?/g,CSS=/<link rel="stylesheet" href="([^"]+)">\n?/g;
const FILES=['main.js','updater.js','claudeLink.js','freewriteLink.js','terminalLink.js','inbox.js','terminal','mcp','store.js','preload.js','package.json','storage','note','build/icon.png','styles/fonts','styles/tex','src/input/smartInput.js'];      // smartInput.js 는 포스트잇 창(note.html)도 따로 씀

let es;
function esbuild(must){
  if(es===undefined)for(const p of ['esbuild','/tmp/esb/node_modules/esbuild'])try{es=require(p);break}catch(e){es=null}      // 뒤의 것: Vercel (vercel.json 의 installCommand)
  if(!es&&must)throw new Error('esbuild 가 없어요: npm ci 를 먼저 해 주세요');
  return es;
}
const once=t=>{let n=0;return ()=>n++?'':t};
// → {html, js, css}: html 은 묶은 파일 하나씩만 부르게 바뀐 것
function bundleScreen({jsTag,cssTag,must}){
  const src=fs.readFileSync(path.join(APP,'index.html'),'utf8'),read=l=>l.map(f=>fs.readFileSync(path.join(APP,f),'utf8'));
  const scripts=[...src.matchAll(JS)].map(m=>m[1]),styles=[...src.matchAll(CSS)].map(m=>m[1]);
  if(!scripts.length||!styles.length)throw new Error('index.html 에서 화면 코드를 찾지 못함');
  let js=read(scripts).join('\n;\n'),css=read(styles).join('\n');      // 같은 전역에서 순서대로 돌던 보통 스크립트라 이어 붙여도 같음
  const t=esbuild(must);
  if(t){const o={minify:true,legalComments:'none',charset:'utf8',target:['chrome111','safari16.4']};js=t.transformSync(js,o).code;css=t.transformSync(css,{...o,loader:'css'}).code}
  return {html:src.replace(JS,once(jsTag)).replace(CSS,once(cssTag)),js,css,scripts:scripts.length};
}
function stage(out=path.join(APP,'app-dist')){
  const b=bundleScreen({jsTag:'<script src="src/app.js"></script>\n',cssTag:'<link rel="stylesheet" href="styles/app.css">\n',must:true});
  fs.rmSync(out,{recursive:true,force:true});
  for(const f of FILES)fs.cpSync(path.join(APP,f),path.join(out,f),{recursive:true});
  for(const [f,t] of [['index.html',b.html],['src/app.js',b.js],['styles/app.css',b.css]])fs.writeFileSync(path.join(out,f),t);
  return out;
}
module.exports={bundleScreen,stage,default:async()=>{stage()}};      // default: electron-builder 의 beforePack
if(require.main===module)console.log('앱을 묶었어요:',stage(process.argv[2]&&path.resolve(process.argv[2])));
