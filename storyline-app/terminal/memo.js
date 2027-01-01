#!/usr/bin/env node
// 터미널 모드: 앱 창 없이 터미널에서 새 메모 쓰기 (쓰기만 · 카드를 읽거나 고치지 않음)
//   앱이 <앱 데이터>/terminal/ 에 복사해 두고 novel.cmd · novel.command 로 켬 (terminalLink.js). Node 를 따로 깔지 않게 앱 실행 파일을 Node 처럼 씀
//   작품 파일은 건드리지 않음: 메모는 <inbox>/<작품 id>.jsonl 에 {id, at, text} 한 줄로 남기고 앱이 카드로 만듦 (inbox.js)
//   쓰던 글은 한 줄마다 <inbox>/drafts/<작품 id>-<프로세스 번호>.txt 에: 창이 갑자기 닫혀도 다음에 이어 쓰게
//   사용: node terminal/memo.js --inbox <대기함> --data <저장 폴더> [--mirror <로컬 사본>] [--pipe]
//     --result <파일>: 끝낸 결과를 화면 대신 이 파일에 (윈도우는 끝날 때 chcp 가 화면을 지워서, 켜는 파일이 그 뒤에 보여 줌)
//   클라우드 로그인 · 올리기는 terminal/cloud.js
//     --pipe: 키보드 대신 표준 입력에서 읽음 (시험용)
const fs=require('fs'),path=require('path');

const CMD={save:['/저장','/s','/ㄴ'],cancel:['/취소','/c','/ㅊ'],work:['/작품','/w','/ㅈ'],quit:['/끝','/q','/ㅂ'],clear:['/정리','/clear','/칟ㅁㄱ'],view:['/보기','/v','/ㅍ'],undo:['/줄지움','/u','/ㅕ'],list:['/목록','/l','/ㅣ'],set:['/설정','/set','/ㄴㄷㅅ'],edit:['/메모장','/e','/ㄷ'],login:['/로그인','/login','/ㅣㅐ햐ㅜ'],logout:['/로그아웃','/logout','/ㅣㅐ해ㅕㅅ'],help:['/도움','/h','/ㅗ']};      // 한글 자판인 채로 눌러도 되게
const cmdOf=l=>{const t=l.trim().toLowerCase();return Object.keys(CMD).find(k=>CMD[k].includes(t))||''};      // 줄 전체가 명령과 같을 때만
const bodyOf=L=>L.join('\n').replace(/^(?:[ \t]*\n)+/,'').trimEnd();      // 앞뒤 빈 줄만 뺌 (첫 줄 들여쓰기는 그대로)
const plain=t=>t.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');      // 메모장이 남긴 표시(BOM) · 줄바꿈
/* 글자가 차지하는 칸 (한글은 두 칸) · 칸에 맞춰 자르기 */
const cells=c=>/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6\u{1f300}-\u{1faff}]/u.test(c)?2:1;
function fit(t,w){
  let n=0,cut='';for(const c of t){n+=cells(c);if(n<=w-2)cut+=c}
  return n<=w?t:cut+'…';
}
const alive=pid=>{try{process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}};
const HELP=['  /저장 (/s)  메모 한 장으로 저장하고 새 메모','  /취소 (/c)  쓰던 글 버리기','  /보기 (/v)  지금 쓰던 글을 처음부터 보기 · 글자 수','  /줄지움 (/u)  마지막 줄 지우기','  /목록 (/l)  이번에 저장한 메모 보기','  /정리 (/clear)  화면만 깨끗하게 (쓰던 글은 그대로)','  /설정 (/set)  저장하면 화면 비우기 · 저장 단축키','  /메모장 (/e)  쓰던 글을 메모장에서 고치기','  /로그인 · /로그아웃  클라우드 (로그인해 두면 저장할 때 바로 올라가요)','  /작품 (/w)  다른 작품 고르기','  /끝   (/q)  끝내기','  Enter 는 줄바꿈이에요. 명령은 그 줄에 명령만 적었을 때만 알아들어요.'];

/* 설정: <대기함>/settings.json — 터미널의 /설정 과 앱의 설정 화면이 같이 씀 */
const KEYS=['ctrl+s','f2',''],KEY_NAME={'ctrl+s':'Ctrl+S','f2':'F2','':'끔'};
const settingsFile=inbox=>path.join(inbox,'settings.json');
function readSettings(inbox){
  let o={};try{o=JSON.parse(fs.readFileSync(settingsFile(inbox),'utf8'))||{}}catch(e){}
  return {clear:o.clear!==false,key:KEYS.includes(o.key)?o.key:KEYS[0]};
}
function writeSettings(inbox,patch){
  const o={...readSettings(inbox),...patch};fs.mkdirSync(inbox,{recursive:true});fs.writeFileSync(settingsFile(inbox),JSON.stringify(o));return readSettings(inbox);
}

/* 한 줄씩 받아서 움직임: feed(줄) · end()(입력이 끝남) → 끝낼 때면 true · prompt(): 지금 물어볼 말 */
function createMemo({works,inbox,say,wipe=()=>{},pid=process.pid,isAlive=alive,now=Date.now,onSaved=()=>{},size=()=>null,account=null,askLogin=false,onLogin=()=>{},editor=null}){      // size(): 창 크기 {rows, cols} · 모르면 null
  const drafts=path.join(inbox,'drafts');
  let list=[],work=null,mode='pick',lines=[],count=0,ask=null,found=null,warned=false,unsaved=false,at=0,back='',email='',pending=null,first=false;      // first: 켜자마자 하는 로그인
  const saved=[];      // 이번에 켜고 저장한 메모 [작품 이름, 첫 줄] (/목록)
  const draftFile=()=>path.join(drafts,`${work.id}-${pid}.txt`);
  function keep(){      // 쓰던 글을 파일로 (비었으면 지움)
    try{
      if(!bodyOf(lines)){fs.rmSync(draftFile(),{force:true});return}
      fs.mkdirSync(drafts,{recursive:true});fs.writeFileSync(draftFile(),lines.join('\n'));warned=false;
    }catch(e){if(!warned){warned=true;say('! 쓰던 글을 임시로 남기지 못했어요: '+e.message)}}
  }
  function put(text,quiet){      // 대기함에 한 장 → 됐으면 true
    try{
      fs.mkdirSync(inbox,{recursive:true});const at=now();
      fs.appendFileSync(path.join(inbox,work.id+'.jsonl'),JSON.stringify({id:'t'+at.toString(36)+Math.random().toString(36).slice(2,8),at,text})+'\n');
      count++;unsaved=false;saved.push([work.name,text.split('\n').find(l=>l.trim()).trim()]);if(!quiet)say(`✓ 저장했어요 (메모 ${count}장째)`);onSaved(work.id);return true;
    }catch(e){unsaved=true;say('! 저장하지 못했어요. 쓰던 글은 그대로 있어요: '+e.message);return false}
  }
  function save(quiet){
    const t=bodyOf(lines);if(!t){lines=[];keep();say('아직 쓴 글이 없어요');return true}
    if(!put(t,quiet))return false;
    lines=[];keep();return true;
  }
  function pick(){
    list=works().filter(w=>!w.archived).sort((a,b)=>(!!b.current-!!a.current)||(b.updated||0)-(a.updated||0));
    work=null;lines=[];mode='pick';at=0;
    if(!list.length){say('작품이 없어요. 앱에서 작품을 먼저 만들어 주세요.');return true}
    showList();return false;
  }
  function showList(){      // 창 크기를 알면 한 화면에 들어가는 만큼만 (↑↓ · PgUp PgDn 으로 넘김)
    const v=size(),name=w=>w.name+(w.current?' (최근)':'');say('');
    if(!v){say('작품을 골라 주세요 (Enter 만 누르면 1번)');list.forEach((w,i)=>say(`  ${i+1}. ${name(w)}`));return}
    const n=Math.max(1,v.rows-5),from=Math.floor(at/n)*n,cut=t=>say(fit(t,v.cols-1));      // 빈 줄 · 제목 · 쪽 · 입력 줄을 뺀 만큼
    cut('작품 고르기: ↑↓ Enter · 번호');
    list.slice(from,from+n).forEach((w,i)=>cut(`${from+i===at?'>':' '} ${from+i+1}. ${name(w)}`));
    if(list.length>n)cut(`  ${from/n+1}/${Math.ceil(list.length/n)}쪽 · PgUp PgDn`);
  }
  function move(key){      // 작품 고르는 중의 화살표 → 움직였으면 true
    const v=size();if(mode!=='pick'||!v||!list.length)return false;
    const n=Math.max(1,v.rows-5),to={up:at-1,down:at+1,pageup:at-n,pagedown:at+n,home:0,end:list.length-1}[key];
    if(to===undefined)return false;
    at=Math.max(0,Math.min(list.length-1,to));wipe();showList();return true;
  }
  /* 클라우드 로그인: 이메일 → 비밀번호 → 하던 곳으로 */
  function login(){
    if(!account)return say('여기서는 로그인할 수 없어요');
    const u=account.user();if(u)return say(`이미 로그인돼 있어요: ${u.email||''} · 바꾸려면 /로그아웃 먼저`);
    back=mode;mode='email';say('클라우드 이메일을 적어 주세요 (Enter 만 누르면 그만두기)');
  }
  function start(){      // 로그인하지 않았으면 켜자마자 로그인부터 (Enter 만 누르면 건너뜀) → 작품 고르기
    if(!askLogin||!account||account.user()||!works().some(w=>!w.archived))return pick();
    first=true;askFirst();return false;
  }
  function askFirst(){mode='email';say('');say('클라우드에 로그인해 주세요. 한 번만 하면 다음부터는 바로 시작해요');say('이메일을 적어 주세요 (Enter 만 누르면 로그인 없이 쓰기 · /끝)')}
  function goBack(){if(first){first=false;pick();return}mode=back;if(mode==='pick')showList();else say('이어서 쓰세요')}
  function signIn(pw){
    mode='wait';say('로그인하는 중…');
    pending=Promise.resolve(account.signIn(email,pw)).catch(e=>({ok:false,error:e.message})).then(r=>{
      pending=null;
      if(first){      // 틀리면 다시 물어봄 · 되면 작품 고르기로
        if(!r.ok){say('! 로그인하지 못했어요: '+r.error);askFirst();return}
        say('✓ 로그인했어요. 이제 저장하면 바로 클라우드에 올라가요');goBack();onLogin();return;
      }
      goBack();say(r.ok?'✓ 로그인했어요. 이제 저장하면 바로 클라우드에 올라가요':'! 로그인하지 못했어요: '+r.error);if(r.ok)onLogin();
    });
  }
  function logout(){
    if(!account||!account.user())return say('로그인돼 있지 않아요');
    pending=Promise.resolve(account.signOut()).catch(()=>{}).then(()=>{pending=null;say('로그아웃했어요. 메모는 이 컴퓨터에만 저장돼요')});
  }
  /* 메모장: 임시로 남기는 그 파일을 그대로 엶 (메모장을 연 채 창이 닫혀도 다음에 이어 쓰게) */
  function edit(){
    if(!editor)return say('여기서는 메모장을 열 수 없어요');
    try{fs.mkdirSync(drafts,{recursive:true});fs.writeFileSync(draftFile(),'\uFEFF'+lines.join('\r\n'))}      // BOM: 메모장이 한글을 UTF-8 로 읽고 저장하게
    catch(e){return say('! 메모장으로 열지 못했어요. 쓰던 글은 그대로 있어요: '+e.message)}
    mode='edit';say('메모장에서 고치고, 저장한 뒤 닫으면 여기로 돌아와요 (안 돌아오면 Enter)');editor(draftFile());
  }
  function edited(){      // 메모장이 닫힘 · Enter: 고친 글을 가져옴
    if(mode!=='edit')return;
    mode='write';let t;
    try{t=bodyOf([plain(fs.readFileSync(draftFile(),'utf8')).normalize('NFC')])}catch(e){return say('! 고친 글을 읽지 못했어요. 열기 전 글로 이어서 쓰세요: '+e.message)}
    lines=t?t.split('\n'):[];keep();
    if(!t)return say('글이 비어 있어요. 새로 쓰세요');
    quote(t);say('메모장에서 고친 글이에요. 이어서 쓰거나 /저장 하세요');
  }
  function recover(){      // 갑자기 닫힌 창이 남긴 글이 있으면 하나씩 물어봄
    found=null;let names=[];try{names=fs.readdirSync(drafts)}catch(e){}
    for(const n of names){
      const m=/^(.+)-(\d+)\.txt$/.exec(n);if(!m||m[1]!==work.id||(+m[2]!==pid&&isAlive(+m[2])))continue;
      let t='';try{t=plain(fs.readFileSync(path.join(drafts,n),'utf8'))}catch(e){continue}
      if(!bodyOf([t])){fs.rmSync(path.join(drafts,n),{force:true});continue}
      found={file:path.join(drafts,n),text:t};mode='recover';
      say('');say('지난번에 쓰던 글이 남아 있어요');say(t.split('\n').map(l=>'  │ '+l).join('\n'));say('  1. 이어 쓰기   2. 메모로 저장   3. 버리기');return;
    }
    begin();
  }
  function begin(){const k=readSettings(inbox).key;mode='write';say('');say(`[${work.name}] 새 메모 · /저장${k?` (${KEY_NAME[k]})`:''}  /메모장  /취소  /작품  /끝  /도움`)}
  function saveClear(){      // /저장: 켜 두었으면 화면을 비우고 새 메모부터
    if(!bodyOf(lines)||!readSettings(inbox).clear)return save();
    if(!save(true))return;
    wipe();begin();say(`✓ 저장했어요 (메모 ${count}장째)`);
  }
  function showSet(){const s=readSettings(inbox);mode='set';say('');say('바꿀 것의 번호를 적어 주세요 (Enter 만 누르면 닫기)');say(`  1. 저장하면 화면 비우기: ${s.clear?'켬':'끔'}`);say(`  2. 저장 단축키: ${KEY_NAME[s.key]}`)}
  function resume(){mode='write';say('이어서 쓰세요')}
  const leave=how=>how==='quit'?true:pick();
  function question(kind,how){ask={kind,how};mode='ask';say(kind==='drop'?'쓰던 글을 버릴까요?   1. 버리기   2. 계속 쓰기':'쓰던 글이 있어요.   1. 저장   2. 버리기   3. 계속 쓰기')}

  const quote=t=>say(t.split('\n').map(l=>'  │ '+l).join('\n'));
  function view(){const t=bodyOf(lines);if(!t)return say('아직 쓴 글이 없어요');quote(t);say(`  공백 빼고 ${[...t.replace(/\s/g,'')].length}자`)}
  function undo(){
    if(!bodyOf(lines))return say('아직 쓴 글이 없어요');
    const l=lines.pop();keep();say(l.trim()?'마지막 줄을 지웠어요: '+l.trim():'마지막 빈 줄을 지웠어요');
  }
  function listSaved(){
    if(!saved.length)return say('이번에 저장한 메모가 아직 없어요');
    saved.forEach(([w,l],i)=>{const c=[...l];say(`  ${i+1}. [${w}] ${c.length>40?c.slice(0,40).join('')+'…':l}`)});
  }
  function tidy(){      // 화면만 비우고 지금 하던 것을 다시 보여 줌
    wipe();
    if(mode==='pick')pick();else if(mode==='recover')recover();else if(mode==='ask')question(ask.kind,ask.how);else if(mode==='set')showSet();
    else{begin();if(bodyOf(lines))quote(bodyOf(lines))}
  }

  function feed(raw){
    const line=String(raw).normalize('NFC'),t=line.trim(),c=cmdOf(line);
    if(mode==='email'){if(first&&c==='quit')return true;if(!t){goBack();return false}email=t;mode='pw';say('비밀번호를 적어 주세요 (화면에 보이지 않아요)');return false}
    if(mode==='pw'){if(!raw)goBack();else signIn(String(raw));return false}
    if(mode==='edit'){if(!t||c==='edit')edited();else say('메모장에서 고치는 중이에요. 저장했으면 여기서 Enter 만 눌러 주세요');return false}
    if(c==='clear'){tidy();return false}
    if(mode==='pick'||mode==='write'){if(c==='login'){login();return false}if(c==='logout'){logout();return false}}
    if(mode==='pick'){
      if(c==='quit')return true;
      const w=!t?list[at]:/^\d+$/.test(t)?list[+t-1]:list.find(x=>x.name.normalize('NFC')===t);
      if(!w){say('목록의 번호를 적어 주세요 (끝내려면 /끝)');return false}
      work=w;recover();return false;
    }
    if(mode==='recover'){
      if(c==='quit')return true;      // 남은 글은 그대로 두고
      if(t==='1'){lines=found.text.split('\n');keep();if(!warned&&found.file!==draftFile())fs.rmSync(found.file,{force:true});begin();say('  (이어서 쓰세요)');return false}
      if(t==='2'){if(put(bodyOf([found.text])))fs.rmSync(found.file,{force:true});else{unsaved=false;return false}recover();return false}
      if(t==='3'){fs.rmSync(found.file,{force:true});recover();return false}
      say('1 · 2 · 3 가운데 하나를 적어 주세요');return false;
    }
    if(mode==='ask'){
      const {kind,how}=ask,go=kind==='drop'?{1:'drop',2:'stay'}[t]:{1:'save',2:'drop',3:'stay'}[t];
      if(!go){say(kind==='drop'?'1 · 2 가운데 하나를 적어 주세요':'1 · 2 · 3 가운데 하나를 적어 주세요');return false}
      mode='write';
      if(go==='stay'){say('이어서 쓰세요');return false}
      if(go==='save'){if(!save())return false}else{lines=[];unsaved=false;keep();say('버렸어요')}
      return how?leave(how):false;
    }
    if(mode==='set'){
      if(t!=='1'&&t!=='2'){resume();return false}
      const s=readSettings(inbox);
      try{writeSettings(inbox,t==='1'?{clear:!s.clear}:{key:KEYS[(KEYS.indexOf(s.key)+1)%KEYS.length]})}catch(e){say('! 설정을 저장하지 못했어요: '+e.message)}
      showSet();return false;
    }
    if(c==='set'){showSet();return false}
    if(c==='help'){HELP.forEach(l=>say(l));return false}
    if(c==='edit'){edit();return false}
    if(c==='view'){view();return false}
    if(c==='undo'){undo();return false}
    if(c==='list'){listSaved();return false}
    if(c==='save'){saveClear();return false}
    if(c==='cancel'){if(bodyOf(lines))question('drop','');else say('아직 쓴 글이 없어요');return false}
    if(c==='work'||c==='quit'){if(bodyOf(lines)){question('leave',c);return false}lines=[];keep();return leave(c)}
    lines.push(line);keep();return false;
  }
  function end(){edited();if(work&&bodyOf(lines))save();return true}      // Ctrl+D · 입력 끝: 쓰던 글을 저장하고 끝
  const prompt=()=>mode==='write'?'':'> ';
  return {start,feed,end,prompt,busy:()=>!!bodyOf(lines),writing:()=>mode==='write',secret:()=>mode==='pw',pending:()=>pending,count:()=>count,move,edited,failed:()=>unsaved};
}
/* 끝낼 때 보여 줄 한 줄 · r: 마지막 올리기 결과 · waiting: 대기함에 남은 것이 있는지 */
function summary({count,r,waiting}){
  const head=count?`이번에 메모 ${count}장을 저장했어요`:'';
  if(!waiting)return count||r&&r.n?`✓ ${head||'남아 있던 메모를 보냈어요'} · ${r&&r.login?'켜져 있는 앱이 가져갔어요':'모두 클라우드로 보냈어요'}`:'새로 저장한 메모 없이 끝냈어요';
  return `! ${head?head+' · ':''}아직 이 컴퓨터에만 있는 메모가 있어요${r&&r.error?': '+r.error:''}\n  메모는 그대로 있어요. ${r&&r.login?'다음에 켜서 /로그인 하면 올라가요':'다음에 켤 때 다시 올려요'}`;
}
module.exports={createMemo,summary,fit,readSettings,writeSettings};

if(require.main===module){
  const arg=n=>{const i=process.argv.indexOf('--'+n);return i>0?process.argv[i+1]:null};
  const inbox=arg('inbox');if(!inbox){process.stderr.write('--inbox 가 필요해요\n');process.exit(2)}
  const {library}=require('../mcp/local');
  const say=s=>process.stdout.write(s+'\n');
  let input=process.stdin;
  if(!process.argv.includes('--pipe')&&!input.isTTY&&process.platform==='win32'){      // 윈도우의 앱 실행 파일은 창 프로그램이라 키보드가 표준 입력에 이어지지 않음 → 콘솔을 직접 엶
    try{input=new (require('tty').ReadStream)(fs.openSync('\\\\.\\CONIN$','r+'))}
    catch(e){process.stderr.write('터미널 창에서 켜 주세요 ('+e.message+')\n');process.exit(2)}
  }
  const wipe=()=>{if(input.isTTY)process.stdout.write('\x1b[2J\x1b[H')};      // 보이는 화면만: 위로 올려 보는 지난 기록(3J)은 안 지움
  const {openCloud,createUploader}=require('./cloud'),readline=require('readline'),tty=!!input.isTTY;
  const result=arg('result');if(result)try{fs.rmSync(result,{force:true})}catch(e){}
  let over=false,closed=false,rl=null,M=null;
  /* 뒤늦게 오는 소식(올렸어요 등): 치던 줄이 있으면 그 줄이 끝난 뒤에 */
  const notes=[],note=s=>{notes.push(s);if(rl&&!working)next()};
  const cloud=openCloud({inbox,warn:s=>note('! '+s)}),up=createUploader({inbox,cloud});
  let told=false;
  const send=async()=>{
    const r=await up.run();if(over)return;
    if(r.ok){if(r.n)note(`✓ 메모 ${r.n}장을 클라우드에 올렸어요`)}
    else if(!r.login)note('! 클라우드에 올리지 못했어요 (이 컴퓨터에는 저장됨 · 다음에 다시 올려요): '+r.error);
    else if(!told){told=true;note('  아직 이 컴퓨터에만 있어요. /로그인 하면 클라우드에 바로 올라가요')}
  };
  /* 메모장: 닫히면 돌아옴. 켜자마자 끝나 버리는 메모장(이미 열린 창에 탭으로 여는 것)이면 Enter 를 기다림 */
  function editor(file){
    const env={...process.env},t0=Date.now();delete env.ELECTRON_RUN_AS_NODE;
    const [cmd,a]=process.platform==='win32'?[path.join(process.env.SystemRoot||'C:\\Windows','notepad.exe'),[file]]:process.platform==='darwin'?['open',['-W','-n','-a','TextEdit',file]]:['xdg-open',[file]];
    const p=require('child_process').spawn(cmd,a,{stdio:'ignore',env});p.unref();
    p.on('error',e=>back(()=>{say('! 메모장을 열지 못했어요: '+e.message);M.edited()}));
    p.on('exit',()=>{if(Date.now()-t0>1500)back(()=>M.edited())});
  }
  M=createMemo({works:library,inbox,say,wipe,account:cloud,askLogin:tty,editor,onSaved:()=>{send()},onLogin:()=>{told=false;send()},
    size:()=>tty&&process.stdout.rows?{rows:process.stdout.rows,cols:process.stdout.columns}:null});
  /* 비밀번호를 치는 동안은 화면에 쓰지 않음 */
  const output=new (require('stream').Writable)({write(c,e,cb){if(!M.secret())process.stdout.write(c);cb()}});
  Object.defineProperty(output,'columns',{get:()=>process.stdout.columns});Object.defineProperty(output,'rows',{get:()=>process.stdout.rows});
  rl=readline.createInterface({input,output,terminal:tty,historySize:0});
  async function done(){
    if(over)return;over=true;if(!closed)rl.close();if(input!==process.stdin)input.destroy();
    process.exitCode=M.failed()?1:0;
    if(up.waiting()||up.busy())if(cloud.user())say('클라우드로 보내는 중…');
    const r=await up.run(),s=summary({count:M.count(),r,waiting:up.waiting()});
    if(result)try{fs.writeFileSync(result,'\uFEFF'+s.replace(/\n/g,'\r\n')+'\r\n','utf16le');return}catch(e){}
    say(s);
  }
  function next(){
    if(over||closed)return;
    if(notes.length&&!rl.line&&!M.secret()){if(tty)process.stdout.write('\r\x1b[K');notes.splice(0).forEach(say)}
    if(rl.line)return;
    if(M.secret()){if(tty)process.stdout.write('\r> ')}
    rl.setPrompt(tty?M.prompt():'');rl.prompt();
  }
  /* 들어온 것을 차례로 하나씩: 로그인처럼 기다리는 일이 있으면 끝난 뒤에 다음 것 */
  const jobs=[];let working=false;
  async function pump(){
    if(working)return;working=true;
    while(jobs.length&&!over){
      let end=false;try{end=jobs.shift()()===true}catch(e){say('! '+e.message)}
      if(M.pending())await M.pending();
      if(end)done();else next();
    }
    working=false;if(notes.length)next();
  }
  const job=f=>{jobs.push(f);pump()};
  const back=f=>job(()=>{if(tty)process.stdout.write('\r\x1b[K');return f()});      // 메모장에서 돌아올 때: 떠 있던 입력 표시를 지우고
  say('노벨메이커 · 터미널 메모');
  const me=cloud.user();if(me)say(`클라우드: ${me.email||'로그인됨'}`);else if(!tty)say('클라우드에 로그인하지 않았어요 · /로그인 을 치면 저장할 때 바로 올라가요');
  if(M.start())done();
  else{
    rl.on('line',l=>{if(tty&&M.secret())process.stdout.write('\n');job(()=>M.feed(l))});
    if(tty)input.on('keypress',(s,k)=>{
      if(over||!k)return;
      if(!rl.line&&!working&&M.move(k.name))return next();      // 작품 고르기: 화살표
      const key=readSettings(inbox).key;if(!key||!M.writing()||(key==='f2'?k.name!=='f2':!(k.ctrl&&k.name==='s')))return;      // 저장 단축키: 치던 줄까지 넣고 /저장 과 똑같이
      if(rl.line)rl.write(null,{name:'return'});else process.stdout.write('\n');
      job(()=>{if(M.writing())return M.feed('/저장')});
    });
    rl.on('SIGINT',()=>{say('');if(M.busy())say('쓰던 글은 남겨 뒀어요. 다음에 이어 쓸 수 있어요.');done()});      // Ctrl+C
    rl.on('close',()=>{closed=true;if(!over){if(tty)say('');job(()=>M.end())}});
    next();if(me)send();      // 지난번에 못 올린 것부터
  }
}
