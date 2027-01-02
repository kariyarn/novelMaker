/* ============ 집필실의 놀이 위젯: 고양이 · 원고지 · 글감 뽑기 · 될까? · 오래 못 본 인물 ============
   틀(자리 · 끌기 · 켜고 끄기)은 writeSide.js. 처음에는 꺼져 있고 톱니 → 위젯에서 켬 */
/* 고양이: 쓰는 동안 곁에 서 있고, 쉬면 앉고, 오래 비우면 졺. 누르면 기지개. 글 쓰는 데 방해되지 않게 1초에 한 번만 움직임
   그림: shangri-la 의 'A Cat' (OpenGameArt · CC0). # 몸 · o 눈과 발 */
const CAT=[
  '................|................|....#...#.......|....##.##.......|....#####.......|...#o##o##......|....#####..#....|.....##...#.#...|....#o##..#.#...|....#o###...#...|....######.#....|....######.#....|....o#o#oo#.....',
  '................|................|....#...#.......|....##.##.......|....#####.......|...#o##o##.#....|....#####...#...|.....##.....#...|....#o##....#...|....#o#####.#...|....########....|....########....|....o#o#oo#.....',
  '................|................|...#...#........|...##.##...#....|...#####....#...|..#o##o##...#...|...#####.....#..|.....##......#..|....#o#######...|....#o######....|....########....|....#.#..#.#....|....o.o..o.o....',
  '................|..#...#........#|..##.##.......#.|..#####......#..|.#o##o##.....#..|..#####.###..#..|....##.#####.#..|....o########...|....o###.###....|....###..#.#....|....#.#..#.#....|....#.#..#.#....|....o.o..o.o....',
  '..#...#........#|..##.##.......#.|..#####......#..|.#o##o##.....#..|..#o###.###..#..|....##.#####.#..|....o########...|....o###.#.#....|....###..#.#....|....#.#..#.#....|....#.#..#.#....|....o.o..o.o....|................',
].map(f=>f.split('|'));
function wsCat(play){
  const w=WS.g.cat;if(w.hidden||WS.pet&&!play)return;const t=WS.typed.at(-1),ago=Date.now()-(t?t[0]:WS.born),mood=play?'기지개 켜는 중':t&&ago<2e4?'같이 쓰는 중':ago<18e4?'기다리는 중':'조는 중';
  const s=calmMotion()?0:Date.now()/1000|0,f=play?CAT[play[0]]:mood==='같이 쓰는 중'?CAT[s%4<2?3:2]:CAT[mood==='기다리는 중'&&s%6===0?1:0],F=mood==='조는 중'?f.map(r=>r.replace('#o##o##','#######')):f;
  if(!w.firstChild)w.append(h('button',{class:'wscat',type:'button','aria-label':'고양이 쓰다듬기',onclick:()=>{if(WS.pet)return;WS.pet=true;const L=calmMotion()?[2]:[1,2,3,4,3,4,3,2,1,0];L.forEach((k,i)=>setTimeout(()=>wsCat([k]),i*170));setTimeout(()=>{WS.pet=false;wsCat()},L.length*170+500)}}),h('small'));
  const key=F.join()+mood;if(w.dataset.key===key)return;w.dataset.key=key;
  w.firstChild.innerHTML=dotSvg(16,13,(x,y)=>F[y][x]==='#')+dotSvg(16,13,(x,y)=>F[y][x]==='o');w.lastChild.textContent=mood;
}
/* 원고지: 오늘 쓴 글자가 200자 원고지 칸을 하나씩 채움. 다 차면 새 장 */
function wsSheet(){
  const w=WS.g.sheet;if(w.hidden)return;const n=Math.max(0,WS.day),p=Math.floor(n/200),k=n%200,at=(x,y)=>y*20+x<k;
  if(!w.firstChild)w.append(h('div',{class:'wssheet','aria-hidden':'true'}),h('small'));
  if(WS.page!=null&&p>WS.page&&!calmMotion())w.firstChild.animate([{translate:'0 -14px',opacity:0},{translate:'0 0',opacity:1}],{duration:420,easing:'ease-out'});
  WS.page=p;w.firstChild.innerHTML=dotSvg(20,10,at)+dotSvg(20,10,(x,y)=>!at(x,y));w.lastChild.textContent=`오늘 원고지 ${p+1}장째 · ${k}칸`;
}
/* 글감 뽑기: 이 작품의 인물 + 곳 + 일. 마음에 들면 기다리는 글로 */
const IDEA_AT=['비 오는 옥상','막차가 떠난 정류장','불 꺼진 부엌','아무도 없는 교실','장례식장 복도','시장 골목 끝','안개 낀 강가','잠긴 서재','병원 대기실','첫눈 오는 마당','무너진 성벽 아래','낯선 여관방','달리는 마차 안','폐쇄된 지하철역','잔칫집 뒤뜰','새벽 항구','높은 탑 꼭대기','오래된 우물가','정전된 엘리베이터','고향집 문 앞'];
const IDEA_DO=['숨긴 편지를 들킨다','하지 말아야 할 약속을 한다','죽은 줄 알았던 사람을 본다','거짓말을 거짓말로 덮는다','가장 아끼는 물건을 잃는다','적에게 도움을 받는다','처음으로 먼저 사과한다','이름을 잘못 부른다','들어서는 안 될 말을 엿듣는다','남의 죄를 뒤집어쓴다','마지막 기회를 양보한다','웃다가 갑자기 운다','낯선 아이를 떠맡는다','오래된 상처를 보여 준다','열쇠 하나를 받는다','돌아가지 않겠다고 말한다','누군가를 몰래 뒤따른다','자기 편을 의심한다','비밀을 팔아넘긴다','약속 시간에 나타나지 않는다','모르는 척 지나친다','받지 말아야 할 선물을 받는다','한 사람만 구할 수 있다','옛 이름으로 불린다'];
const wsAny=L=>L[Math.random()*L.length|0];
function wsIdea(){
  const w=WS.g.idea;if(w.hidden)return;
  const draw=(L,live)=>{WS.idea=L;const ro=wrRO();w.replaceChildren(h('div',{class:'wsidea in','aria-live':live?'off':'polite'},...(L?L.map((t,i)=>h(i?'span':'b',{},t)):[h('span',{},'막힐 때 눌러 보세요')])),
    h('div',{class:'wsrow'},wrBtn(L?'다시 뽑기':'글감 뽑기',roll),L&&!ro?dotBtn('plus','기다리는 글로 두기',()=>{act(()=>{const c=newCard(S.kinds[0].id,`${L[0]}, ${L[1]}. ${L[2]}.`);S.cards.unshift(c);autoLinkCard(c)});draw(null);renderAll();toast('기다리는 글에 두었어요')}):null))};
  const one=()=>{const P=S.characters.filter(c=>c.kind!=='setting').map(c=>c.name);return [P.length?wsAny(P):'주인공',wsAny(IDEA_AT),wsAny(IDEA_DO)]};
  const roll=()=>{clearTimeout(WS.it);let n=calmMotion()?0:7;const go=()=>{draw(one(),n>0);if(n-->0)WS.it=setTimeout(go,60+(7-n)*18);else{const b=w.querySelector('button');if(b)b.focus({preventScroll:true})}};go()};
  if(!w.firstChild||w.dataset.ro!==String(wrRO())){w.dataset.ro=String(wrRO());draw(WS.idea||null)}
}
/* 될까?: 이야기의 갈림길에서 던지는 주사위. 눈마다 답이 다름 */
const DICE=[['안 된다','게다가 일이 더 꼬인다'],['안 된다','깨끗이 막힌다'],['안 된다','하지만 뜻밖의 길이 보인다'],['된다','하지만 값을 치른다'],['된다','바라던 그대로'],['된다','그리고 더 좋은 일이 따라온다']];
const PIPS=['4','08','048','0268','02468','023568'];
function wsDice(){
  const w=WS.g.dice;if(w.hidden||w.firstChild)return;
  const b=h('button',{class:'wsdie in',type:'button','aria-label':'주사위 던지기'}),a=h('b',{'aria-live':'polite'},'될까?'),s=h('small',{},'갈림길에서 던져 보세요'),face=n=>{b.innerHTML=dotSvg(3,3,(x,y)=>PIPS[n].includes(y*3+x))};
  face(4);b.onclick=()=>{const n=Math.random()*6|0;clearInterval(WS.dt);const end=()=>{face(n);a.textContent=DICE[n][0];s.textContent=DICE[n][1]};if(calmMotion())return end();
    let k=0;b.animate([{rotate:'0deg',translate:'0 0'},{rotate:'200deg',translate:'0 -14px'},{rotate:'360deg',translate:'0 0'}],{duration:520,easing:'cubic-bezier(.3,.7,.4,1)'});WS.dt=setInterval(()=>{if(++k>6){clearInterval(WS.dt);end()}else face(Math.random()*6|0)},75)};
  w.append(b,a,s);
}
/* 오래 못 본 인물: 마지막으로 쓴 화에서 거슬러 올라가 가장 오래 안 나온 셋. 한 번도 안 나온 인물은 뺌 */
function wsGone(){
  const w=WS.g.gone;if(w.hidden)return;const E=S.episodes,end=E.findLastIndex(e=>e.cardIds.length),at=new Map();
  for(let i=0;i<=end;i++)E[i].cardIds.forEach(id=>{const c=cardById(id);if(c)eff(c).forEach(k=>at.set(k,i))});
  const L=S.characters.filter(c=>c.kind!=='setting'&&at.has(c.id)).map(c=>[c,end-at.get(c.id)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,3);
  w.replaceChildren(h('small',{},'오래 못 본 인물'),...L.map(([c,n])=>h('button',{class:'wsgo',type:'button','aria-label':`${c.name}, ${n}화째 안 나옴. 인물 보기`,onclick:()=>dotWho(c.id)},dotIcon(c),h('span',{},c.name),h('small',{},`${n}화째`))),...(L.length?[]:[h('small',{},end<0?'화에 글을 놓으면 알려 줘요':'모두 마지막 화에 나왔어요')]));
}
const wsToys=()=>{wsCat();wsSheet();wsIdea();wsDice();wsGone()};
