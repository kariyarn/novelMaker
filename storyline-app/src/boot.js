/* ============ 시작: 모든 파일을 불러온 뒤 실행 ============ */
if(graveTick())save();      // 기한이 지난 카드를 무덤으로 · 타이머가 없는 카드는 오늘부터 (features/grave.js)
if(dotOn())UI.mode='write';      // 도트 모드로 쓰다 껐으면 그대로 (features/write.js)
applySettings();afterWorkChange();drawerSync();autoFitSheet();frAutoLeft();renderAll();loadFonts();savePrefs();
phoneMaybeStart();      // 웹 버전 · 좁은 화면이면 폰 화면 (features/phone.js)
newsCheck();      // 업데이트 뒤 새로워진 점 (features/whatsNew.js)
lockCheck();      // 잠긴 작품이면 화면을 그리자마자 잠금 화면 (features/lock.js)
if(!PHONE&&!UIP.toured&&S.demo&&!(LIB&&LIB.novels&&LIB.novels.length>1))setTimeout(()=>showFirst(),400);
if(pendingConflicts().length)setTimeout(showSyncConflicts,600);      // 다른 기기와 다르게 고친 글이 남아 있으면 고르게
