// 집중 모드 '모스' 보기의 글자 → 모스부호 바꾸기 (src/features/zenMorse.js): node --test
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),path=require('path'),vm=require('vm');

function load(){
  const ctx={Math,Map,ZV:{}};vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/features/zenMorse.js'),'utf8')+';this.zmCodes=zmCodes;this.zmLay=zmLay;',ctx);
  return ctx;
}

test('한글은 자모로 풀어서 한글 모스부호로', ()=>{
  const {zmCodes}=load();
  assert.deepEqual([...zmCodes('갑')],['.-..','.','.--']);      // ㄱ ㅏ ㅂ
  assert.deepEqual([...zmCodes('나')],['..-.','.']);      // 받침 없음
  assert.deepEqual([...zmCodes('꽃')],['.-..','.-..','.-','-.-.']);      // ㄲ = ㄱㄱ
  assert.deepEqual([...zmCodes('와')],['-.-','.-','.']);      // ㅘ = ㅗㅏ
  assert.deepEqual([...zmCodes('닭')],['-...','.','...-','.-..']);      // ㄺ = ㄹㄱ
  assert.deepEqual([...zmCodes('개')],['.-..','--.-']);      // ㅐ
  assert.deepEqual([...zmCodes('ㅋ')],['-..-']);      // 자모만 따로
  assert.deepEqual([...zmCodes('ㅠ')],['.-.']);
});

test('영어 · 숫자 · 문장부호는 국제 모스부호로 · 모르는 글자는 null', ()=>{
  const {zmCodes}=load();
  assert.deepEqual([...zmCodes('S')],['...']);
  assert.deepEqual([...zmCodes('o')],['---']);
  assert.deepEqual([...zmCodes('7')],['--...']);
  assert.deepEqual([...zmCodes('?')],['..--..']);
  assert.deepEqual([...zmCodes('“')],['.-..-.']);      // 둥근 따옴표도 "
  assert.deepEqual([...zmCodes('…')],['.-.-.-','.-.-.-','.-.-.-']);
  assert.equal(zmCodes('🙂'[0]),null);
  assert.equal(zmCodes('#'),null);
});

test('테이프 자리: 점 1칸 · 선 3칸 · 기호 사이 1칸 · 자모 사이 3칸 · 글자 뒤 5칸 · 띄어쓰기 9칸', ()=>{
  const {zmLay}=load();
  const a=zmLay('아');      // ㅇ(-.-) ㅏ(.)
  assert.equal(JSON.stringify(a.els),JSON.stringify([[0,'-'],[4,'.'],[6,'-'],[12,'.']]));
  assert.equal(a.w,13+5);
  assert.equal(zmLay(' ').w,9);
  assert.ok(zmLay('\n').nl);
  assert.ok(zmLay('#').box);
  assert.equal(zmLay('🙂'[1]).w,0,'이모지 뒤쪽 반은 자리 없음');
});
