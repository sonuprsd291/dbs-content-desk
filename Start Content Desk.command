#!/bin/zsh
# Double-click to start Content Desk. Close this window to stop it.
cd "${0:A:h}" || exit 1
export PATH="$PWD/tools/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
export NODE_OPTIONS="--use-bundled-ca" # also works on a Mac without Homebrew
P=${PORT:-4310}; URL="http://localhost:$P"
show() { [[ -z "$NO_OPEN" ]] && open "$URL"; }
if curl -s -o /dev/null -m 2 "$URL"; then echo "Content Desk is already running."; show; exit 0; fi
[[ -d node_modules ]] || npm install --no-fund --no-audit || exit 1
[[ -x bin/mediakit && ! native/mediakit.swift -nt bin/mediakit ]] || npm run -s build:native || [[ -x bin/mediakit ]] || exit 1
(for i in {1..40}; do curl -s -o /dev/null -m 1 "$URL" && { show; break; }; sleep 0.25; done) &
exec node src/server.ts
