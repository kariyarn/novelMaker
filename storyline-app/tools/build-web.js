// 웹 버전 만들기 (Vercel 이 올릴 때 실행): web-dist/ 에 그대로 올리면 되는 파일을 만듦
// 사용: node tools/build-web.js
//   index.html 을 웹용으로 바꿈: 화면 코드 <script> 들을 빼고 web/storage.bundle.js 하나로 시작 (로그인 → 작품 받기 → 화면 코드를 순서대로 불러옴)
//   web/boot.js 에서 시작해 require 로 이어진 storage/ · web/ 파일을 하나로 묶음 (fs 같은 Node 전용 모듈을 쓰면 빌드가 멈춤)
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {CLOUD}=require('../storage/cloud');
const APP=path.join(__dirname,'..'),OUT=path.join(APP,'web-dist');

function copy(rel,to=rel){
  const src=path.join(APP,rel),dst=path.join(OUT,to);
  fs.mkdirSync(path.dirname(dst),{recursive:true});
  fs.cpSync(src,dst,{recursive:true});
}
const walk=(dir,pre='')=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(d=>d.isDirectory()?walk(path.join(dir,d.name),pre+d.name+'/'):[pre+d.name]);
/* 아주 작은 묶음기: require('./…') 만 따라감 */
function bundle(entry,virtual){
  const mods=[],ids=new Map();
  function add(file){
    if(ids.has(file))return ids.get(file);
    const id=mods.length;ids.set(file,id);
    const m={file,code:virtual[file]!=null?virtual[file]:fs.readFileSync(file,'utf8'),deps:{}};mods.push(m);
    for(const [,req] of m.code.matchAll(/require\(\s*'([^']+)'\s*\)/g)){
      if(!req.startsWith('.'))throw new Error(`${path.relative(APP,file)}: 웹에서 쓸 수 없는 모듈 '${req}'`);
      let f=path.resolve(path.dirname(file),req);if(!f.endsWith('.js'))f+='.js';
      if(virtual[f]==null&&!fs.existsSync(f))throw new Error(`${path.relative(APP,file)}: '${req}' 를 찾을 수 없음`);
      m.deps[req]=add(f);
    }
    return id;
  }
  add(entry);
  const defs=mods.map(m=>`/* ${path.relative(APP,m.file).split(path.sep).join('/')} */\nfunction(module,exports,require){\n${m.code}\n}`).join(',\n');
  return `// 만든 파일: tools/build-web.js 가 storage/ · web/ 에서 묶음 (직접 고치지 말 것)\n(function(){'use strict';\nconst defs=[\n${defs}\n];\nconst deps=${JSON.stringify(mods.map(m=>m.deps))},cache=[];\n`+
    `function load(id){if(cache[id])return cache[id].exports;const module={exports:{}};cache[id]=module;defs[id].call(module.exports,module,module.exports,p=>load(deps[id][p]));return module.exports}\nload(0);\n})();\n`;
}

function build(){
  fs.rmSync(OUT,{recursive:true,force:true});fs.mkdirSync(OUT,{recursive:true});
  let html=fs.readFileSync(path.join(APP,'index.html'),'utf8');
  const scripts=[...html.matchAll(/<script\s+src="([^"]+)"><\/script>\n?/g)].map(m=>m[1]);
  if(!scripts.length)throw new Error('index.html 에서 화면 코드를 찾지 못함');
  html=html.replace(/<script\s+src="[^"]+"><\/script>\n?/g,'');
  // 서버와 주고받을 수 있게 (그 외 주소는 여전히 막음)
  if(!/connect-src 'self'/.test(html))throw new Error('index.html 의 Content-Security-Policy 모양이 바뀜');
  html=html.replace("connect-src 'self'",`connect-src 'self' ${CLOUD.url}`);
  html=html.replace('</head>',[
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<meta name="mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-title" content="스토리라인">',
    '<meta name="theme-color" content="#f3f3f2" media="(prefers-color-scheme: light)">',
    '<meta name="theme-color" content="#1c1c1e" media="(prefers-color-scheme: dark)">',
    '<link rel="manifest" href="web/manifest.webmanifest">',
    '<link rel="icon" href="icon.svg" type="image/svg+xml">',
    '<link rel="apple-touch-icon" href="web/icon-180.png">',      // 모서리까지 꽉 찬 아이콘 (투명한 모서리는 iPhone 이 검게 채움)
    '<link rel="stylesheet" href="web/web.css">',
    '</head>'].join('\n'));
  html=html.replace('</body>','<script src="web/storage.bundle.js"></script>\n</body>');
  fs.writeFileSync(path.join(OUT,'index.html'),html);
  // 화면 코드 · 모양 · 아이콘
  const dirs=new Set(scripts.map(s=>s.split('/')[0]));
  for(const d of dirs)if(d!=='storage'&&d!=='mcp')copy(d);
  for(const s of scripts)if(s.startsWith('storage/')||s.startsWith('mcp/'))copy(s);      // storage/ · mcp/ 는 화면이 쓰는 파일만 (나머지는 앱 · 서버 전용)
  copy('styles');copy('icon.svg');copy('build/icon.png','icon.png');
  copy('web/web.css');copy('web/icon-180.png');copy('web/icon-maskable.png');      // 웹 아이콘: tools/make-web-icons.js 로 만들어 둔 것
  fs.writeFileSync(path.join(OUT,'web/manifest.webmanifest'),JSON.stringify({
    name:'캐릭터 스토리라인',short_name:'스토리라인',start_url:'/',display:'standalone',background_color:'#f3f3f2',theme_color:'#f3f3f2',lang:'ko',
    icons:[{src:'/icon.png',sizes:'512x512',type:'image/png',purpose:'any'},{src:'/icon.svg',sizes:'any',type:'image/svg+xml'},{src:'/web/icon-maskable.png',sizes:'512x512',type:'image/png',purpose:'maskable'},{src:'/web/icon-180.png',sizes:'180x180',type:'image/png'}]},null,1));
  for(const s of scripts)if(!fs.existsSync(path.join(OUT,s)))throw new Error('빠진 파일: '+s);
  // 화면 코드 60여 개를 파일 하나로 이어 붙임: 하나씩 받으면 첫 로딩이 길어짐 ('작품을 받는 중…'). 원래도 같은 전역에서 순서대로 돌던 보통 스크립트라 이어 붙여도 같음
  const app=scripts.map(s=>`/* ${s} */\n${fs.readFileSync(path.join(APP,s),'utf8')}\n;`).join('\n');
  fs.writeFileSync(path.join(OUT,'web/app.bundle.js'),'// 만든 파일: tools/build-web.js 가 index.html 의 화면 코드를 순서대로 이어 붙임 (직접 고치지 말 것)\n'+app);
  const entry=path.join(APP,'web/boot.js');
  fs.writeFileSync(path.join(OUT,'web/storage.bundle.js'),bundle(entry,{[path.join(APP,'web/app-scripts.js')]:`module.exports=${JSON.stringify(['web/app.bundle.js'])};`}));
  // 서비스 워커: 만든 파일을 모두 담아 둠 (인터넷이 없어도 열리게). 버전은 파일 내용으로 → 올릴 때마다 바뀜
  const files=walk(OUT).sort(),hash=crypto.createHash('sha1');
  for(const f of files)hash.update(f+'\0').update(fs.readFileSync(path.join(OUT,f)));
  const sw=fs.readFileSync(path.join(APP,'web/sw.js'),'utf8').replace("'__VERSION__'",JSON.stringify(hash.digest('hex').slice(0,12))).replace('__FILES__',JSON.stringify(files.map(f=>'/'+f)));
  if(/__(VERSION|FILES)__/.test(sw))throw new Error('web/sw.js 의 자리 표시가 바뀜');
  fs.writeFileSync(path.join(OUT,'sw.js'),sw);
  return {out:OUT,scripts:scripts.length};
}
if(require.main===module){const r=build();console.log(`웹 버전을 만들었어요: ${path.relative(process.cwd(),r.out)} (화면 코드 ${r.scripts}개)`)}
module.exports={build};
