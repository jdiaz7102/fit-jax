#!/usr/bin/env bash
# Prepared for GitHub Pages publishing (main branch, /docs). NOT run automatically.
# Creates PUBLIC repo jdiaz7102/fit-jax, pushes source + docs/ build, enables Pages.
# Run only after the owner has approved publishing.
set -euo pipefail
REPO=jdiaz7102/fit-jax
cd "$(dirname "$0")/.."
gh auth status >/dev/null
[ "$(gh api user -q .login)" = "jdiaz7102" ] || { echo "not logged in as jdiaz7102"; exit 1; }
if gh repo view "$REPO" >/dev/null 2>&1; then echo "$REPO already exists - stopping"; exit 1; fi
rm -rf .next out && npm run build:pages
rm -rf docs && cp -r out docs && touch docs/.nojekyll
git checkout -B main
git add -A && git -c user.name="jdiaz7102" -c user.email="jdiaz7102@users.noreply.github.com" commit -qm "Publish GitHub Pages build to /docs" || true
gh repo create "$REPO" --public --description "FIT JAX - Everything fitness. One place. (local-first PWA)" --homepage "https://jdiaz7102.github.io/fit-jax/"
git remote remove origin 2>/dev/null || true
git remote add origin "https://github.com/$REPO.git"
# use gh as the credential helper for this push only (no global git config changes)
git -c credential.helper= -c "credential.helper=!gh auth git-credential" push -u origin main
gh api -X POST "repos/$REPO/pages" -f "source[branch]=main" -f "source[path]=/docs"
echo "Pages enabled; poll: gh api repos/$REPO/pages/builds/latest -q .status"
