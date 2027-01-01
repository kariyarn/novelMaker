// 아이콘 만들기 (icon.svg 를 바꿨을 때만 다시): node tools/make-web-icons.js
//   - build/icon.png: 윈도우 · 트레이 · 웹  /  icon.icns: 맥 (맥에서 돌릴 때만)
//   - web/icon-180.png: iPhone 홈 화면 — 둥근 네모를 꽉 채움 (모서리는 iOS 가 깎음 · 투명하면 검게 채워짐)
//   - web/icon-maskable.png: 안드로이드 (모양은 기기가 정함) — 바탕을 끝까지 칠하고 그림은 가운데 안전 영역 안에
const fs=require('fs'),os=require('os'),path=require('path'),{execFileSync}=require('child_process');
const {chromium}=require('playwright-core');
const APP=path.join(__dirname,'..'),PLATE=/<rect id="plate"[^>]*>/;
(async()=>{
  const svg=fs.readFileSync(path.join(APP,'icon.svg'),'utf8');
  if(!PLATE.test(svg))throw new Error('icon.svg 모양이 바뀌어서 웹 아이콘을 못 만듦');
  const full=svg.replace(PLATE,'<rect width="1024" height="1024" fill="url(#bg)"/>'),touch=full.replace('viewBox="0 0 1024 1024"','viewBox="100 100 824 824"');
  const set=fs.mkdtempSync(path.join(os.tmpdir(),'icon-'))+'/icon.iconset';fs.mkdirSync(set);
  const mac=[16,32,128,256,512].flatMap(n=>[[`${set}/icon_${n}x${n}.png`,svg,n],[`${set}/icon_${n}x${n}@2x.png`,svg,n*2]]);
  const b=await chromium.launch();
  try{
    for(const [out,src,size] of [['build/icon.png',svg,512],['web/icon-180.png',touch,180],['web/icon-maskable.png',full,512],...mac]){
      const p=await b.newPage({viewport:{width:size,height:size},deviceScaleFactor:1});
      await p.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${src.replace(' width="1024" height="1024">','>')}`);
      await p.screenshot({path:path.resolve(APP,out),omitBackground:true});await p.close();
    }
  }finally{await b.close()}
  if(process.platform==='darwin')execFileSync('iconutil',['-c','icns',set,'-o',path.join(APP,'icon.icns')]);
  fs.rmSync(path.dirname(set),{recursive:true});console.log('아이콘을 만들었어요');
})();
