/* ---------- 새로워진 점: 업데이트한 뒤 한 번 작은 카드로 · 지난 것은 도움말 → 새로워진 점에 쌓임 ----------
   새 기능을 넣으면 NEWS 맨 앞에 하나 더함. id 는 커지기만 하는 숫자 (본 것은 모든 기기가 같이 기억 — UIP.newsSeen) */
const NEWS=[
  {id:2,at:'2026-12-25',items:[
    ['바로가기판','⌥Q 를 누르면 마우스 자리에 자주 쓰는 단추가 나와요. 무엇을 넣을지 직접 골라요'],
    ['퇴고할 일','카드 · 화 · 위키 메뉴에서 적고, 위쪽 ⋯ 메뉴에서 모아 봐요'],
    ['집필 기록','위쪽 ⋯ 메뉴에서 날마다 쓴 글자 수를 봐요. 이제부터 쌓여요'],
    ['위키 표 · 사진','도구 줄의 ＋ 로 넣어요. 사진은 붙여넣기도 돼요'],
    ['위키 가지 그림','몰아 보기에서 ‘가지’를 누르면 문서 제목만 나무처럼 보여요'],
    ['단축키 바꾸기','도움말 → 단축키에서 바꿔요']]},
  {id:1,at:'2026-12-24',items:[
    ['뒤로 가기','⌘[ 나 위쪽 ‹ 단추로 방금 보던 화면에 돌아가고, ⌘] 로 다시 앞으로 가요'],
    ['접어도 보이는 목록','왼쪽 목록을 접으면 이름만 남은 좁은 띠에서 바로 옮겨 다녀요'],
    ['위키 지난 글','문서의 ⋯ 메뉴 → 지난 글에서 그 문서만 되돌려요'],
    ['최근 바뀐 문서','위키 첫 화면에 모여요. 다른 기기나 Claude가 바꾼 문서는 파란 점으로 보여요'],
    ['찾기 창 미리 보기','⌘F 에서 고른 줄의 내용이 옆에 보이고, 검색어가 없으면 최근 고친 것이 나와요']]},
];
const newsRow=([t,d])=>h('div',{class:'newsr'},h('b',{},t),h('span',{},d));
function newsCheck(){      // 켤 때 한 번 (boot.js)
  const top=NEWS[0].id,seen=UIP.newsSeen||0;if(seen>=top||PHONE)return;
  if(!seen&&S.demo){UIP.newsSeen=top;saveUIP();return}      // 처음 쓰는 사람에게는 다 새것이라 안 띄움
  const done=()=>{el.remove();UIP.newsSeen=top;saveUIP()};
  const items=NEWS.filter(n=>n.id>seen).flatMap(n=>n.items);
  const el=h('div',{id:'newsc',role:'status'},h('div',{class:'newsh'},'새로워진 점',h('span',{class:'sp'}),h('button',{class:'cbtn',title:'닫기',onclick:done},'✕')),
    ...items.slice(0,3).map(newsRow),
    items.length>3?h('button',{class:'quiet',onclick:()=>{done();UI.helpTab='news';showShortcuts()}},`${items.length-3}개 더 보기`):null);
  document.body.append(el);
}
