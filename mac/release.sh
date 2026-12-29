#!/bin/zsh
# Publishes the version in package.json on GitHub: the DMG for new people, and the small file for copies that update themselves.
# Use: npm run release -- notes.md   (after npm run app). It stays a hidden draft until both files arrived unchanged.
set -e
cd "${0:A:h}/.."; V=$(node -p 'require("./package.json").version'); N="$1"; T="v$V"; W=$(mktemp -d)
D="dist/Content Desk $V.dmg"; U="dist/Content-Desk-$V-update.zip"
[[ -f "$N" ]] || { echo "Give a file with the notes for this version."; exit 1; }; [[ -f "$D" && -f "$U" ]] || { echo "Run npm run app first."; exit 1; }
[[ -z "$(git status --porcelain)" ]] || { echo "Commit your changes first."; exit 1; }
git fetch -q origin; [[ "$(git rev-parse HEAD)" == "$(git rev-parse @{u})" ]] || { echo "Push your commits first."; exit 1; }
[[ "$(unzip -p "$U" "Content Desk.app/Contents/Info.plist" | plutil -extract CFBundleVersion raw -)" == "$(git rev-list --count HEAD)" ]] || { echo "The DMG is older than your last commit. Run npm run app again."; exit 1; }
[[ "$(gh release view $T --json isDraft -q .isDraft 2>/dev/null)" == false ]] && { echo "$T is already public. Raise the version."; exit 1; }
gh release view $T > /dev/null 2>&1 || gh release create $T --draft --target "$(git rev-parse HEAD)" --title "Content Desk $V" --notes-file "$N"
cp -c "$D" "$W/Content-Desk-$V.dmg"; cp -c "$U" "$W/"
gh release upload $T "$W"/* --clobber
for f in "$W"/*; do [[ "$(gh release view $T --json assets -q ".assets[]|select(.name==\"${f:t}\").digest")" == "sha256:$(shasum -a 256 "$f" | cut -d' ' -f1)" ]] || { echo "${f:t} did not arrive unchanged. The release stays hidden."; exit 1; }; done
gh release edit $T --draft=false --latest > /dev/null; rm -rf "$W"; gh release view $T --json url -q .url
