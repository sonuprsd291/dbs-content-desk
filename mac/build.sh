#!/bin/zsh
# Makes "Content Desk.app" and a DMG in dist/. Only files that are in git go in, so no scripts, plans, keys or videos of yours.
# Needs: npm install, npm run bottles, npm run tools, a Mac with an Apple chip. Nothing is downloaded or uploaded.
set -e
cd "${0:A:h}/.."; ROOT="$PWD"; V=$(node -p 'require("./package.json").version'); OUT="$ROOT/dist"; APP="$OUT/Content Desk.app"; R="$APP/Contents/Resources"
for need in tools/bin/node tools/chrome node_modules; do [[ -e $need ]] || { echo "$need is missing. See the first lines of this file."; exit 1; }; done
rm -rf "$APP"; mkdir -p "$APP/Contents/MacOS" "$R/app" "$OUT/icon.iconset"
git archive HEAD package.json README.md src public characters | tar -x -C "$R/app"
rm -f "$R/app/src/import-desk.ts" "$R/app/src/tools.ts" "$R/app/src/bottles.ts"
cp -Rc "$ROOT/tools/" "$R/app/tools"; mkdir -p "$R/app/bin"; swiftc -O -parse-as-library -target arm64-apple-macosx26.0 native/mediakit.swift -o "$R/app/bin/mediakit"
cp -Rc "$ROOT/node_modules/" "$R/app/node_modules"; for x in typescript @typescript @types; do rm -rf "$R/app/node_modules/$x"; done; rm -f "$R"/app/node_modules/.bin/tsc*
MODEL=ggml-large-v3-turbo-q5_0.bin; [[ -f data/models/$MODEL ]] && { mkdir -p "$R/app/models"; cp -c "data/models/$MODEL" "$R/app/models/"; } || echo "Without the listening model: the check of the voice stays off."
swiftc mac/icon.swift -o "$OUT/icon" && "$OUT/icon" public/icon.svg "$OUT/icon.iconset" && iconutil -c icns "$OUT/icon.iconset" -o "$R/AppIcon.icns"; rm -rf "$OUT/icon.iconset" "$OUT/icon"
swiftc -O -parse-as-library -target arm64-apple-macosx26.0 mac/ContentDesk.swift mac/Update.swift -o "$APP/Contents/MacOS/Content Desk"
cat > "$APP/Contents/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict>
<key>CFBundleName</key><string>Content Desk</string><key>CFBundleDisplayName</key><string>Content Desk</string><key>CFBundleIdentifier</key><string>com.marketingwithdbs.contentdesk</string>
<key>CFBundleExecutable</key><string>Content Desk</string><key>CFBundleIconFile</key><string>AppIcon</string><key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>$V</string><key>CFBundleVersion</key><string>$(git rev-list --count HEAD)</string><key>LSMinimumSystemVersion</key><string>26.0</string><key>LSApplicationCategoryType</key><string>public.app-category.productivity</string><key>NSHighResolutionCapable</key><true/>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
<key>NSCameraUsageDescription</key><string>To film your answers.</string><key>NSMicrophoneUsageDescription</key><string>To record your voice.</string><key>NSSpeechRecognitionUsageDescription</key><string>To turn your recordings into captions, on this Mac.</string>
<key>NSAppleEventsUsageDescription</key><string>To show the window where you choose a folder.</string><key>NSLocalNetworkUsageDescription</key><string>So that a client on your Wi-Fi can open the page you share.</string>
<key>NSDesktopFolderUsageDescription</key><string>Your finished work is kept in the Content Desk folder on the Desktop.</string><key>NSDocumentsFolderUsageDescription</key><string>To use the photos and clips you choose.</string><key>NSDownloadsFolderUsageDescription</key><string>To save what you download.</string>
</dict></plist>
P
find "$R/app" -name .DS_Store -delete
zsh mac/check.sh "$R/app"
xattr -cr "$APP"; codesign --force --sign - "$APP"; codesign --verify --strict "$APP"
D="$OUT/dmg"; rm -rf "$D"; mkdir "$D"; cp -Rc "$APP" "$D/"; ln -s /Applications "$D/Applications"
F="$OUT/Content Desk $V.dmg"; rm -f "$F"; hdiutil create -quiet -volname "Content Desk" -srcfolder "$D" -fs APFS -format ULFO "$F"; rm -rf "$D"
# The changed part alone, for copies that update themselves: everything except the large tools.
U="$OUT/Content-Desk-$V-update.zip"; P="$OUT/part"; rm -rf "$P" "$U"; mkdir "$P"; cp -Rc "$APP" "$P/"; for x in tools node_modules models; do rm -rf "$P/Content Desk.app/Contents/Resources/app/$x"; done
ditto -c -k --keepParent "$P/Content Desk.app" "$U"; rm -rf "$P"
echo "Ready: $U ($(du -h "$U" | cut -f1)) and $F ($(du -h "$F" | cut -f1)), app $(du -sh "$APP" | cut -f1)"
