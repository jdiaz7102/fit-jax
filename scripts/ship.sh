#!/usr/bin/env bash
# Rebuild the GitHub Pages bundle into docs/, commit with the given message, push main.
set -euo pipefail
cd "$(dirname "$0")/.."
MSG="$1"
rm -rf .next out && npm run build:pages >/tmp/fitjax-build.log 2>&1 || { tail -30 /tmp/fitjax-build.log; exit 1; }
rm -rf docs && cp -r out docs && touch docs/.nojekyll
git add -A
git -c user.name="jdiaz7102" -c user.email="jdiaz7102@users.noreply.github.com" commit -qm "$MSG"
git -c credential.helper= -c "credential.helper=!gh auth git-credential" push -q origin main
git log --oneline -1
