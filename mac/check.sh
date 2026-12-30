#!/bin/zsh
# Does the packed app work on a Mac that has nothing installed? Homebrew, developer tools and your own folders are blocked while it is tried.
A="$1"; X=$(mktemp -d); X="${X:A}"; bad=0; no() { echo "PROBLEM: $1"; bad=1; }
print -r -- "(version 1)(allow default)(deny file-read* (subpath \"/opt/homebrew\") (subpath \"/usr/local\") (subpath \"/Library/Developer\") (subpath \"$HOME/.cache\") (subpath \"$HOME/.npm\"))" > "$X/alone.sb"
alone() { env -i HOME="$X" PATH="$A/tools/bin:/usr/bin:/bin:/usr/sbin:/sbin" OPENSSL_CONF=/nonexistent NODE_OPTIONS=--use-bundled-ca sandbox-exec -f "$X/alone.sb" "$@"; }
# Every library a program asks for is inside the app or part of macOS.
find "$A" -type f \( -perm +111 -o -name "*.dylib" -o -name "*.so" -o -name "*.node" \) -print0 | xargs -0 file | grep "Mach-O" | grep -v "(for arch" | cut -d: -f1 | sort -u | while read -r f; do
  otool -L "$f" | grep "compatibility version" | awk '{print $1}' | while read -r l; do case "$l" in /opt/*|/usr/local/*|/Users/*) no "${f:t} needs $l";; @loader_path/*) [[ -e "${f:h}/${l#@loader_path/}" ]] || no "${f:t} misses $l";; esac; done
done
# Nothing asks for a newer macOS than the app says it needs.
find "$A" -type f \( -perm +111 -o -name "*.dylib" -o -name "*.so" -o -name "*.node" \) -print0 | while IFS= read -r -d '' f; do m=$(otool -l "$f" 2>/dev/null | awk '/minos/{print int($2); exit}'); (( ${m:-0} > 26 )) && echo "${f:t} needs macOS $m"; done > "$X/new.txt"; [[ -s "$X/new.txt" ]] && no "$(cat "$X/new.txt")"
alone node -e 'process.exit(require("tls").getCACertificates("default").length > 50 ? 0 : 1)' || no "node has no internet certificates"
alone ffmpeg -v error -f lavfi -i testsrc=d=1:s=320x240 -c:v libx264 -y "$X/a.mp4" && alone ffprobe -v error "$X/a.mp4" || no "ffmpeg"
alone whisper-cli --help > /dev/null 2>&1 || no "whisper-cli"
alone yt-dlp --version > /dev/null || no "yt-dlp"
alone "$A/bin/mediakit" locales > /dev/null || no "mediakit"
alone node "$A/node_modules/.bin/hyperframes" --version > /dev/null || no "hyperframes"
rm -rf "$X"; (( bad )) && exit 1; echo "Works alone: nothing from this Mac is needed."
