// 작품(소설)별 파일 저장소: 원자적 쓰기 + 로컬 미러 + 자동 백업(압축) + 손상 시 복구
// 실제 일은 storage/ 의 모듈들이 나눠서 하고, 여기서는 묶어서 main.js 에 하나의 창구로 내놓음
//   storage/layout.js   폴더 구조 · 저장 위치 고르기
//   storage/files.js    원자적 쓰기 · 읽기 도구
//   storage/library.js  작품 목록 (+ legacy.js: 예전 단일 파일 구조 옮기기)
//   storage/works.js    작품 데이터 파일
//   storage/backups.js  자동 백업
//   storage/prefs.js    앱 전체 취향
//   storage/fonts.js    올린 글꼴
const fs=require('fs'),path=require('path');
const {rm}=require('./storage/files');
const {pickDir,wdir}=require('./storage/layout');
const {createLibrary}=require('./storage/library');
const {createWorks}=require('./storage/works');
const {createBackups}=require('./storage/backups');
const {createPrefs}=require('./storage/prefs');
const {createFonts}=require('./storage/fonts');      // 올린 글꼴 (동기화로 다른 기기와 같이 씀)
const {createFeedback}=require('./storage/feedback');      // 리포트 · 사용 기록 (앱 개선용)
const {atomicWrite}=require('./storage/files');
const {logError}=require('./storage/log');
const {createStoreCore}=require('./storage/storeCore');      // 저장 · 작품 관리 · 동기화 창구 (웹과 같이 씀)

function create(userData){
  const dirs=pickDir(userData);
  const library=createLibrary(dirs);
  const works=createWorks(dirs);
  const backups=createBackups(dirs);
  const prefs=createPrefs(dirs);
  const fonts=createFonts(dirs);
  const fbDir=path.join(dirs.mirror,'feedback');
  const feedback=createFeedback({
    ids:()=>{try{return fs.readdirSync(fbDir).filter(n=>n.endsWith('.json')).map(n=>n.slice(0,-5))}catch(e){return []}},
    get:id=>{try{return fs.readFileSync(path.join(fbDir,id+'.json'),'utf8')}catch(e){return null}},
    put:(id,text)=>{try{atomicWrite(path.join(fbDir,id+'.json'),text);return true}catch(e){logError('리포트 저장',e);return false}},
  });
  const cur=library.current;

  // 작품 파일 상태(수정 시각 · 크기): 동기화 · iCloud 가 그사이 파일을 건드렸는지 알아봄 (storeCore 가 씀)
  const sigOf=id=>{const parts=[];
    for(const d of [wdir(dirs.main,id),wdir(dirs.mirror,id)]){let names=[];try{names=fs.readdirSync(d)}catch(e){}
      names.filter(n=>/^storyline( \d+)?\.json$/.test(n)).sort().forEach(n=>{try{const st=fs.statSync(path.join(d,n));parts.push(n+':'+st.mtimeMs+':'+st.size)}catch(e){}});parts.push('|')}
    return parts.join(',')};
  const core=createStoreCore({library,works,backups,prefs,fonts,feedback,sigOf,removeWork:id=>{rm(wdir(dirs.main,id));rm(wdir(dirs.mirror,id))}});

  return {
    ...core,dirs,
    listBackups:()=>backups.list(cur()),
    readBackup:name=>backups.read(cur(),name),
    forceBackup:text=>backups.force(cur(),text),
    backupsDir:()=>backups.dir(cur()),
  };
}
module.exports={create};
