// 두 기기에서 같이 고쳤을 때의 순서 (storage/merge.js)
const test=require('node:test'),assert=require('node:assert');
const {mergeWork}=require('../storage/merge');
const work=(eps,cards={})=>({episodes:eps.split(' ').filter(Boolean).map(id=>({id,title:id,cardIds:cards[id]||[]}))});
const ids=(b,l,r)=>mergeWork(b,l,r,()=>'n').merged.episodes.map(e=>e.id).join(' ');
const cards=(b,l,r)=>mergeWork(b,l,r,()=>'n').merged.episodes[0].cardIds.join(' ');

test('합치기: 한쪽에서 끼운 화는 끼운 자리에 · 그사이 다른 쪽에서 카드를 놓아도', ()=>{
  const b=work('1 2 3'),put=work('1 2 3',{3:['k']}),ins=work('1 새 2 3');
  assert.equal(ids(b,put,ins),'1 새 2 3');assert.equal(ids(b,ins,put),'1 새 2 3');
  assert.equal(ids(b,put,work('새 1 2 3')),'새 1 2 3');
});
test('합치기: 한쪽에서 옮긴 화 순서를 따름 · 양쪽이 끝에 더한 화는 둘 다 · 지운 화는 지움', ()=>{
  const b=work('1 2 3'),put=work('1 2 3',{3:['k']});
  assert.equal(ids(b,put,work('3 1 2')),'3 1 2');assert.equal(ids(b,work('3 1 2'),put),'3 1 2');
  assert.equal(ids(b,work('1 2 3 가'),work('1 2 3 나')),'1 2 3 가 나');
  assert.equal(ids(b,put,work('1 3')),'1 3');
});
test('합치기: 화 안의 카드도 끼운 자리에 · 뺀 카드는 빠짐', ()=>{
  const w=a=>work('1',{1:a.split(' ')});
  assert.equal(cards(w('a b c'),w('a b c d'),w('a x b c')),'a x b c d');
  assert.equal(cards(w('a b c'),w('a c'),w('a b x c')),'a x c');
});
