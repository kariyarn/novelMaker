#!/bin/zsh
# 순정 Electron.app 에 앱 코드를 넣어 "캐릭터 스토리라인.app" 조립
set -e
cd "$(dirname "$0")"
# electron-builder 로 만든 맥 앱은 Electron 44 에서 켜자마자 죽어서(SIGTRAP) 이 방식으로 만듦
OUT="dist/캐릭터 스토리라인.app"
rm -rf dist/_el "$OUT"; mkdir -p dist/_el
if [ -d node_modules/electron/dist/Electron.app ]; then                 # npm 으로 받은 Electron (CI)
  ditto node_modules/electron/dist/Electron.app dist/_el/Electron.app
else
  ZIP=$(ls ~/Library/Caches/electron/electron-v*-darwin-arm64.zip | tail -1)
  unzip -q "$ZIP" -d dist/_el
fi
mv dist/_el/Electron.app "$OUT"; rm -rf dist/_el
node tools/bundle.js app-dist      # 앱 코드 한 벌 (윈도우 · 자동 업데이트와 같은 것)
cp launcher.js app-dist/
cp -R app-dist "$OUT/Contents/Resources/app"
[ -f icon.icns ] && cp icon.icns "$OUT/Contents/Resources/electron.icns"      # 앱 아이콘
P="$OUT/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Set :CFBundleName 캐릭터 스토리라인" -c "Set :CFBundleIdentifier local.character.storyline" "$P"
/usr/libexec/PlistBuddy -c "Add :CFBundleDisplayName string 캐릭터 스토리라인" "$P" 2>/dev/null || true
xattr -cr "$OUT"
codesign --force --deep --sign - "$OUT"
echo "built: $OUT"
