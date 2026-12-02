// 웹 아이콘 만들기 (한 번 돌려서 web/ 에 넣어 둠 · 아이콘을 바꿨을 때만 다시): node tools/make-web-icons.js
//   icon.svg 는 맥 앱 아이콘이라 모서리가 투명 → iPhone 홈 화면에 넣으면 투명한 곳이 검게 채워짐
//   - web/icon-180.png: iPhone 홈 화면 (apple-touch-icon) — 둥근 네모를 꽉 채움 (모서리는 iOS 가 깎음)
//   - web/icon-maskable.png: 안드로이드 (모양은 기기가 정함) — 바탕을 끝까지 칠하고 그림은 가운데 안전 영역 안에
const fs=require('fs'),path=require('path');
const {chromium}=require('playwright-core');
const APP=path.join(__dirname,'..');
(async()=>{
  const svg=fs.readFileSync(path.join(APP,'icon.svg'),'utf8');
  const full=svg.replace(/rx="185"/g,'rx="0"').replace('<g filter="url(#sh)">','<g>')
    .replace(/<rect x="100" y="100" width="824" height="824" rx="0" fill="none" stroke[^>]*\/>/,'');      // 테두리 빛 선은 빼고
  const touch=full.replace('viewBox="0 0 1024 1024"','viewBox="100 100 824 824"');
  const maskable=full.replace('<g><rect x="100" y="100" width="824" height="824" rx="0" fill="url(#bg)"/></g>','<rect x="0" y="0" width="1024" height="1024" fill="url(#bg)"/>')
    .replace('<rect x="100" y="100" width="824" height="824" fill="url(#dots)"/>','<rect x="0" y="0" width="1024" height="1024" fill="url(#dots)"/>')
    .replace('<clipPath id="sq"><rect x="100" y="100" width="824" height="824" rx="0"/></clipPath>','<clipPath id="sq"><rect x="0" y="0" width="1024" height="1024"/></clipPath>');
  if(touch===svg||maskable===full)throw new Error('icon.svg 모양이 바뀌어서 웹 아이콘을 못 만듦');
  const b=await chromium.launch();
  try{
    for(const [name,src,size] of [['icon-180.png',touch,180],['icon-maskable.png',maskable,512]]){
      const p=await b.newPage({viewport:{width:size,height:size},deviceScaleFactor:1});
      await p.setContent(`<style>html,body{margin:0;background:#b98d58}svg{display:block;width:${size}px;height:${size}px}</style>${src.replace(/width="1024" height="1024"/,'')}`);
      await p.screenshot({path:path.join(APP,'web',name),omitBackground:false});await p.close();
      console.log('만듦: web/'+name);
    }
  }finally{await b.close()}
})();
