// Claude 연결을 진짜 앱으로: 설정 → Claude 탭에서 연결 · 제안함에 넣은 제안이 포스트잇 · 위키로 · Claude 설정대로 켠 서버가 작품을 읽음
const test=require('node:test');
const assert=require('node:assert');
const fs=require('fs'),path=require('path');
const {spawn}=require('child_process');
const {launch,newHome,waitSaved,close}=require('./helpers');

function runServer(entry,msgs){return new Promise((res,rej)=>{
  const p=spawn(entry.command,entry.args,{env:{...process.env,...entry.env},stdio:['pipe','pipe','pipe']});
  let out='';p.stdout.on('data',c=>out+=c);p.on('error',rej);
  p.on('close',()=>res(out.trim().split('\n').filter(Boolean).map(l=>JSON.parse(l))));
  p.stdin.end(msgs.map(m=>JSON.stringify(m)).join('\n')+'\n');
})}

test('Claude 연결: 연결하기 · 제안 받기 · 되돌리기 · 설정대로 켠 서버', async()=>{
  const home=newHome(),cfgHome=path.join(home,'cfg');fs.mkdirSync(cfgHome,{recursive:true});
  const {app,win,problems}=await launch(home,{XDG_CONFIG_HOME:cfgHome});      // 리눅스: appData = XDG_CONFIG_HOME → Claude 설정도 임시 폴더에
  // 맥 · 윈도우는 XDG_CONFIG_HOME 을 안 보므로 직접 바꿈: 쓰는 사람의 진짜 Claude 설정을 건드리지 않게
  await app.evaluate(({app:a},d)=>a.setPath('appData',d),cfgHome);
  try{
    assert.ok((await win.evaluate(()=>appShell.claude.status().config)).startsWith(cfgHome),'Claude 설정은 임시 폴더에');
    // 설정 → Claude 탭
    await win.evaluate(()=>{UI.setTab='claude';showSettings()});
    await win.getByRole('button',{name:'연결하기',exact:true}).click();
    await win.waitForFunction(()=>appShell.claude.status().connected);
    const cfgFile=await win.evaluate(()=>appShell.claude.status().config);
    const entry=JSON.parse(fs.readFileSync(cfgFile,'utf8')).mcpServers.novelmaker;
    assert.equal(entry.env.ELECTRON_RUN_AS_NODE,'1');assert.ok(fs.existsSync(entry.args[0]),'서버 파일을 앱 데이터 폴더에 복사');
    await win.getByRole('button',{name:'다시 연결'}).waitFor();
    await win.evaluate(()=>closeModal());      // 대화상자가 열려 있거나 글을 쓰는 중이면 제안은 기다렸다 들어옴 (마지막 입력 15초 뒤)

    // 제안함에 제안을 넣으면 몇 초 안에 들어옴
    const id=await win.evaluate(()=>LIB.current);
    const inbox=path.join(home,'user','claude-inbox'),file=path.join(inbox,id+'.jsonl');
    const first=await win.evaluate(()=>S.characters[0].name);
    fs.writeFileSync(file,JSON.stringify({id:'t1',at:Date.now(),via:'local',reason:'시험 제안',items:[
      {type:'card',text:'Claude 가 낸 장면',characters:[first],episode:2},
      {type:'wiki',title:'설정 점검',body:'## 어긋난 곳\n- **하나**: 둘\n- 셋\n\n문단'},
      {type:'card',text:'모양이 이상한 항목',characters:'문자열'},null,{type:'모름'},{type:'card',text:{}}]})+'\n'+'{망가진 줄\n');      // 이상한 항목 · 줄이 섞여도 멈추지 않음
    assert.equal(await win.evaluate(()=>S.cards.some(c=>c.kind==='claude')),false);      // 방금 눌렀으니 아직
    await win.waitForFunction(()=>S.cards.some(c=>c.kind==='claude'),null,{timeout:40000});
    const got=await win.evaluate(()=>{const c=S.cards.find(c=>c.kind==='claude'&&c.text.includes('Claude 가 낸'));const r=S.wiki.find(r=>r.title==='설정 점검');
      return {text:c.text,chars:eff(c).map(id=>charById(id).name),kind:S.kinds.find(k=>k.id==='claude').name,parent:r&&r.parent,body:r&&r.body,top:S.wiki.some(r=>r.id==='wg_claude')}});
    assert.equal(got.text,'(2화 제안) Claude 가 낸 장면');
    assert.equal(await win.evaluate(()=>S.cards.filter(c=>c.kind==='claude').length),2);      // 이상한 항목 중 글이 있는 카드는 인물 없이 들어감assert.ok(got.chars.includes(first));assert.equal(got.kind,'Claude 제안');
    assert.equal(got.parent,'wg_claude');assert.ok(got.top);assert.match(got.body,/<h3>어긋난 곳<\/h3><ul><li><b>하나<\/b>: 둘<\/li><li>셋<\/li><\/ul><p>문단<\/p>/);
    assert.ok(!fs.existsSync(file)&&!fs.existsSync(file+'.taking'),'넣은 제안은 제안함에서 지움');
    // 같은 제안이 다시 와도 두 번 넣지 않음
    fs.writeFileSync(file,JSON.stringify({id:'t1',items:[{type:'card',text:'Claude 가 낸 장면'}]})+'\n');
    await new Promise(r=>setTimeout(r,4000));      // 3초마다 확인하니 한 번은 지나감
    assert.equal(await win.evaluate(()=>S.cards.filter(c=>c.kind==='claude').length),2);
    // ⌘Z 한 번이면 제안 묶음이 빠짐
    await win.evaluate(()=>undo());
    assert.equal(await win.evaluate(()=>S.cards.some(c=>c.kind==='claude')||S.wiki.some(r=>r.title==='설정 점검')),false);
    await win.evaluate(()=>redo());
    await waitSaved(win);

    // Claude 데스크톱이 켜는 그대로 서버를 켜서 읽어 봄
    const rs=await runServer(entry,[{jsonrpc:'2.0',id:1,method:'initialize',params:{}},{jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'get_cards',arguments:{filter:'all'}}}]);
    assert.match(rs.find(r=>r.id===2).result.content[0].text,/Claude 가 낸 장면/);

    // 물어보기 창 · 정리본
    await win.evaluate(()=>{closeModal();window.__sent=[];window.claudeSend=t=>{window.__sent.push(t)}});      // 진짜로 Claude 를 열지 않게
    await win.locator('.claude-top').click();      // 위쪽 바 ✦ 버튼
    await win.getByRole('button',{name:/설정 모순 찾기/}).click();      // 누르면 바로 보냄
    assert.match((await win.evaluate(()=>window.__sent))[0],/get_overview/);
    assert.equal(await win.evaluate(()=>$('modal').classList.contains('on')),false);
    await win.keyboard.press('ControlOrMeta+j');      // ⌘J → 직접 적고 ⌘Enter
    await win.locator('.claude-q').fill('하린 말투가 일정한지 봐 줘');
    await win.locator('.claude-q').press('ControlOrMeta+Enter');
    assert.match((await win.evaluate(()=>window.__sent))[1],/노벨메이커의 .+하린 말투/);
    // 인물 · 포스트잇 우클릭 메뉴
    const cid=await win.evaluate(()=>S.cards.find(c=>!c.discarded).id);
    const items=await win.evaluate(id=>{const a=claudeMenuItems(S.characters[0]).map(x=>x.label||x.title),b=claudeMenuItems(null,[id]);b[1].fn();return {a,b:b.map(x=>x.label||x.title)}},cid);
    assert.ok(items.a.includes('이 인물 정리')||items.a.includes('설정 모순 찾기'));
    assert.ok(items.b.includes('이어질 장면'));
    assert.match((await win.evaluate(()=>window.__sent))[2],new RegExp(cid));
    assert.match(await win.evaluate(()=>claudeDigest.fullMarkdown(S,workName())),/# 타임라인/);
    await win.evaluate(()=>closeModal());

    // 끊기
    await win.evaluate(()=>{UI.setTab='claude';showSettings()});
    await win.getByRole('button',{name:'끊기'}).click();
    await win.waitForFunction(()=>!appShell.claude.status().connected);
    assert.equal(JSON.parse(fs.readFileSync(cfgFile,'utf8')).mcpServers.novelmaker,undefined);
    assert.deepEqual(problems,[]);
  }finally{await close(app)}
});
