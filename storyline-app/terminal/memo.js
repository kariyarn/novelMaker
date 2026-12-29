#!/usr/bin/env node
// 터미널 모드: 앱 창 없이 터미널에서 새 메모 쓰기 (쓰기만 · 카드를 읽거나 고치지 않음)
//   앱이 <앱 데이터>/terminal/ 에 복사해 두고 novel.cmd · novel.command 로 켬 (terminalLink.js). Node 를 따로 깔지 않게 앱 실행 파일을 Node 처럼 씀
//   작품 파일은 건드리지 않음: 메모는 <inbox>/<작품 id>.jsonl 에 {id, at, text} 한 줄로 남기고 앱이 카드로 만듦 (inbox.js)
//   쓰던 글은 한 줄마다 <inbox>/drafts/<작품 id>-<프로세스 번호>.txt 에: 창이 갑자기 닫혀도 다음에 이어 쓰게
//   사용: node terminal/memo.js --inbox <대기함> --data <저장 폴더> [--mirror <로컬 사본>] [--pipe]
//     --pipe: 키보드 대신 표준 입력에서 읽음 (시험용)
const fs=require('fs'),path=require('path');

const CMD={save:['/저장','/s','/ㄴ'],cancel:['/취소','/c','/ㅊ'],work:['/작품','/w','/ㅈ'],quit:['/끝','/q','/ㅂ'],clear:['/정리','/clear','/칟ㅁㄱ'],view:['/보기','/v','/ㅍ'],undo:['/줄지움','/u','/ㅕ'],list:['/목록','/l','/ㅣ'],help:['/도움','/h','/ㅗ']};      // 한글 자판인 채로 눌러도 되게
const cmdOf=l=>{const t=l.trim().toLowerCase();return Object.keys(CMD).find(k=>CMD[k].includes(t))||''};      // 줄 전체가 명령과 같을 때만
const bodyOf=L=>L.join('\n').replace(/^(?:[ \t]*\n)+/,'').trimEnd();      // 앞뒤 빈 줄만 뺌 (첫 줄 들여쓰기는 그대로)
const alive=pid=>{try{process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}};
const HELP=['  /저장 (/s)  메모 한 장으로 저장하고 새 메모','  /취소 (/c)  쓰던 글 버리기','  /보기 (/v)  지금 쓰던 글을 처음부터 보기 · 글자 수','  /줄지움 (/u)  마지막 줄 지우기','  /목록 (/l)  이번에 저장한 메모 보기','  /정리 (/clear)  화면만 깨끗하게 (쓰던 글은 그대로)','  /작품 (/w)  다른 작품 고르기','  /끝   (/q)  끝내기','  Enter 는 줄바꿈이에요. 명령은 그 줄에 명령만 적었을 때만 알아들어요.'];

/* 한 줄씩 받아서 움직임: feed(줄) · end()(입력이 끝남) → 끝낼 때면 true · prompt(): 지금 물어볼 말 */
function createMemo({works,inbox,say,wipe=()=>{},pid=process.pid,isAlive=alive,now=Date.now}){
  const drafts=path.join(inbox,'drafts');
  let list=[],work=null,mode='pick',lines=[],count=0,ask=null,found=null,warned=false,unsaved=false;
  const saved=[];      // 이번에 켜고 저장한 메모 [작품 이름, 첫 줄] (/목록)
  const draftFile=()=>path.join(drafts,`${work.id}-${pid}.txt`);
  function keep(){      // 쓰던 글을 파일로 (비었으면 지움)
    try{
      if(!bodyOf(lines)){fs.rmSync(draftFile(),{force:true});return}
      fs.mkdirSync(drafts,{recursive:true});fs.writeFileSync(draftFile(),lines.join('\n'));warned=false;
    }catch(e){if(!warned){warned=true;say('! 쓰던 글을 임시로 남기지 못했어요: '+e.message)}}
  }
  function put(text){      // 대기함에 한 장 → 됐으면 true
    try{
      fs.mkdirSync(inbox,{recursive:true});const at=now();
      fs.appendFileSync(path.join(inbox,work.id+'.jsonl'),JSON.stringify({id:'t'+at.toString(36)+Math.random().toString(36).slice(2,8),at,text})+'\n');
      count++;unsaved=false;saved.push([work.name,text.split('\n').find(l=>l.trim()).trim()]);say(`✓ 저장했어요 (메모 ${count}장째)`);return true;
    }catch(e){unsaved=true;say('! 저장하지 못했어요. 쓰던 글은 그대로 있어요: '+e.message);return false}
  }
  function save(){
    const t=bodyOf(lines);if(!t){lines=[];keep();say('아직 쓴 글이 없어요');return true}
    if(!put(t))return false;
    lines=[];keep();return true;
  }
  function pick(){
    list=works().filter(w=>!w.archived).sort((a,b)=>(!!b.current-!!a.current)||(b.updated||0)-(a.updated||0));
    work=null;lines=[];mode='pick';
    if(!list.length){say('작품이 없어요. 앱에서 작품을 먼저 만들어 주세요.');return true}
    say('');say('작품을 골라 주세요 (Enter 만 누르면 1번)');list.forEach((w,i)=>say(`  ${i+1}. ${w.name}${w.current?' (최근)':''}`));return false;
  }
  function recover(){      // 갑자기 닫힌 창이 남긴 글이 있으면 하나씩 물어봄
    found=null;let names=[];try{names=fs.readdirSync(drafts)}catch(e){}
    for(const n of names){
      const m=/^(.+)-(\d+)\.txt$/.exec(n);if(!m||m[1]!==work.id||(+m[2]!==pid&&isAlive(+m[2])))continue;
      let t='';try{t=fs.readFileSync(path.join(drafts,n),'utf8')}catch(e){continue}
      if(!bodyOf([t])){fs.rmSync(path.join(drafts,n),{force:true});continue}
      found={file:path.join(drafts,n),text:t};mode='recover';
      say('');say('지난번에 쓰던 글이 남아 있어요');say(t.split('\n').map(l=>'  │ '+l).join('\n'));say('  1. 이어 쓰기   2. 메모로 저장   3. 버리기');return;
    }
    begin();
  }
  function begin(){mode='write';say('');say(`[${work.name}] 새 메모 · /저장  /취소  /작품  /끝  /도움`)}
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
    if(mode==='pick')pick();else if(mode==='recover')recover();else if(mode==='ask')question(ask.kind,ask.how);
    else{begin();if(bodyOf(lines))quote(bodyOf(lines))}
  }

  function feed(raw){
    const line=String(raw).normalize('NFC'),t=line.trim(),c=cmdOf(line);
    if(c==='clear'){tidy();return false}
    if(mode==='pick'){
      if(c==='quit')return true;
      const w=!t?list[0]:/^\d+$/.test(t)?list[+t-1]:list.find(x=>x.name.normalize('NFC')===t);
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
    if(c==='help'){HELP.forEach(l=>say(l));return false}
    if(c==='view'){view();return false}
    if(c==='undo'){undo();return false}
    if(c==='list'){listSaved();return false}
    if(c==='save'){save();return false}
    if(c==='cancel'){if(bodyOf(lines))question('drop','');else say('아직 쓴 글이 없어요');return false}
    if(c==='work'||c==='quit'){if(bodyOf(lines)){question('leave',c);return false}lines=[];keep();return leave(c)}
    lines.push(line);keep();return false;
  }
  function end(){if((mode==='write'||mode==='ask')&&bodyOf(lines))save();return true}      // Ctrl+D · 입력 끝: 쓰던 글을 저장하고 끝
  const prompt=()=>mode==='write'?'':'> ';
  return {start:pick,feed,end,prompt,busy:()=>!!bodyOf(lines),failed:()=>unsaved};
}
module.exports={createMemo};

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
  const M=createMemo({works:library,inbox,say,wipe});
  const rl=require('readline').createInterface({input,output:process.stdout,terminal:!!input.isTTY,historySize:0});
  let over=false;const done=()=>{if(over)return;over=true;rl.close();process.exitCode=M.failed()?1:0;if(input!==process.stdin)input.destroy()};
  const next=()=>{rl.setPrompt(input.isTTY?M.prompt():'');rl.prompt()};
  say('노벨메이커 · 터미널 메모');
  if(M.start())done();
  else{
    rl.on('line',l=>{if(over)return;if(M.feed(l))done();else next()});
    rl.on('SIGINT',()=>{say('');if(M.busy())say('쓰던 글은 남겨 뒀어요. 다음에 이어 쓸 수 있어요.');done()});      // Ctrl+C
    rl.on('close',()=>{if(!over){say('');M.end();done()}});
    next();
  }
}
