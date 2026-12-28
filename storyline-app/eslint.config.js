// 코드 검사 (npm run lint)
// 화면 코드(src/)는 모듈이 아닌 일반 <script> 라서 파일끼리 전역 이름을 나눠 씀.
// 그래서 index.html · note/note.html 에 적힌 파일들을 읽어 맨 위에 선언된 이름을 모아 전역으로 알려 줌
// → 오타 난 이름 · 지워진 함수를 부르는 곳(no-undef)을 잡을 수 있음. 새 파일을 index.html 에 넣으면 저절로 따라옴
const fs=require('fs'),path=require('path');
const espree=require('espree');
const globals=require('globals');
const js=require('@eslint/js');

const ES={ecmaVersion:'latest',sourceType:'script'};
function scriptsOf(html){      // html 이 불러오는 .js 파일 (앱 폴더 기준 경로)
  const dir=path.dirname(html);
  return [...fs.readFileSync(html,'utf8').matchAll(/<script\s+src="([^"]+)"/g)].map(m=>path.relative(__dirname,path.join(dir,m[1])).split(path.sep).join('/'));
}
function namesOf(pattern,out){      // const {a,b:[c]}=… 같은 모양에서 이름만
  if(!pattern)return;
  if(pattern.type==='Identifier')out.push(pattern.name);
  else if(pattern.type==='ObjectPattern')pattern.properties.forEach(p=>namesOf(p.type==='RestElement'?p.argument:p.value,out));
  else if(pattern.type==='ArrayPattern')pattern.elements.forEach(e=>namesOf(e,out));
  else if(pattern.type==='RestElement')namesOf(pattern.argument,out);
  else if(pattern.type==='AssignmentPattern')namesOf(pattern.left,out);
}
function topNames(files){      // 파일들 맨 위에 선언된 이름 → {이름: 'writable'}
  const g={};
  for(const f of files){
    let ast;try{ast=espree.parse(fs.readFileSync(path.join(__dirname,f),'utf8'),ES)}catch(e){continue}      // 문법 오류는 lint 가 따로 알려 줌
    for(const n of ast.body){
      const out=[];
      if(n.type==='FunctionDeclaration'||n.type==='ClassDeclaration')out.push(n.id.name);
      else if(n.type==='VariableDeclaration')n.declarations.forEach(d=>namesOf(d.id,out));
      out.forEach(x=>{g[x]='writable'});
    }
  }
  return g;
}
const mainFiles=scriptsOf(path.join(__dirname,'index.html'));
const noteFiles=scriptsOf(path.join(__dirname,'note','note.html'));

const sharedStorage=['storage/syncCore.js','storage/cloud.js','storage/sha1.js','storage/libraryCore.js','storage/storeCore.js','storage/feedback.js','storage/merge.js','storage/dataVersion.js'];      // 앱 · 웹이 같이 씀
const shared={
  'no-unused-vars':['warn',{vars:'local',args:'none',caughtErrors:'none'}],      // 맨 위 이름은 다른 파일이 쓰니까 안 따짐
  'no-empty':['error',{allowEmptyCatch:true}],
  'no-redeclare':['error',{builtinGlobals:false}],
  'no-cond-assign':['error','except-parens'],
  'no-control-regex':'off',
  'no-misleading-character-class':'off',
  'no-useless-escape':'off',
  'no-prototype-builtins':'off',
};

module.exports=[
  {ignores:['node_modules/**','dist/**','sync/**','web-dist/**','app-dist/**']},
  js.configs.recommended,
  {rules:shared},
  {      // 큰 창 화면 코드
    files:mainFiles,
    languageOptions:{...ES,globals:{...globals.browser,...topNames(mainFiles),nativeStore:'readonly',appShell:'readonly',claudeDigest:'readonly'}},
  },
  {      // Claude 연결 정리 엔진: 화면(<script>) · Node(mcp · api) 둘 다에서 씀
    files:['mcp/digest.js'],
    languageOptions:{globals:{module:'writable'}},
  },
  {      // 포스트잇 창 화면 코드
    files:noteFiles,
    languageOptions:{...ES,globals:{...globals.browser,...topNames(noteFiles),noteApi:'readonly'}},
  },
  {      // Electron 메인 · 저장소 · 도구 · 테스트 (Node)
    files:['*.js','storage/**/*.js','tools/**/*.js','test/**/*.js','note/preload.js','mcp/**/*.js','terminal/**/*.js','api/**/*.js'],
    ignores:[...mainFiles,...sharedStorage],
    languageOptions:{ecmaVersion:'latest',sourceType:'commonjs',globals:{...globals.node}},
  },
  {      // 웹 버전 시작 코드: 브라우저에서 돌지만 tools/build-web.js 가 require 로 묶음
    files:['web/**/*.js'],
    languageOptions:{ecmaVersion:'latest',sourceType:'commonjs',globals:{...globals.browser,require:'readonly',module:'writable'}},
  },
  {      // 서비스 워커: 브라우저 일꾼 (require 없음). __FILES__ 는 빌드가 채움
    files:['web/sw.js'],
    languageOptions:{ecmaVersion:'latest',sourceType:'script',globals:{...globals.serviceworker,__FILES__:'readonly'}},
  },
  {      // 앱 · 웹이 같이 쓰는 저장소 코드: Node 전용 이름을 쓰면 웹에서 멈춤
    files:sharedStorage,
    languageOptions:{ecmaVersion:'latest',sourceType:'commonjs',globals:{require:'readonly',module:'writable',setTimeout:'readonly',clearTimeout:'readonly',AbortController:'readonly',console:'readonly'}},
  },
  {      // 브라우저(웹 · 폰)에서 도는 코드: 예전 Safari(iOS 16.3 이하)가 모르는 정규식 lookbehind 를 글자로 쓰면 그 파일 전체가 멈춤
    files:[...mainFiles,'web/**/*.js',...sharedStorage],
    rules:{'no-restricted-syntax':['error',{selector:'Literal[regex.pattern=/\\(\\?<[=!]/]',message:'정규식 lookbehind (?<= (?<! 는 예전 Safari 에서 파일 전체를 멈춤 — new RegExp 로 만들고 안 되면 다른 방법으로 (src/views/card.js 의 HLRE 참고)'}]},
  },
  {      // E2E: Node 에서 돌지만 win.evaluate(() => …) 안은 화면에서 돌아서 화면 이름도 씀
    files:['e2e/**/*.js'],
    languageOptions:{ecmaVersion:'latest',sourceType:'commonjs',globals:{...globals.node,...globals.browser,...topNames(mainFiles),appShell:'readonly',nativeStore:'readonly',claudeDigest:'readonly'}},
  },
];
