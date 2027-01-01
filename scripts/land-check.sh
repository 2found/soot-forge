#!/usr/bin/env bash
# What must pass before work lands on main (RELEASE.md, `delivery.check`): the catalog, the scripts, and the
# tests of every plugin that changed or whose tests use one that did.
set -euo pipefail
cd "$(dirname "$0")/.."
version() { node -p 'JSON.parse(require("fs").readFileSync(0)).version'; }

# A new version on main is the release. Landing work is not a yes to one.
base="$(git merge-base HEAD origin/main 2>/dev/null || git merge-base HEAD main)"
if [ "$(git show "$base:package.json" | version)" != "$(version <package.json)" ]; then
  echo "The version in package.json changed: that is a release, which the owner says yes to. Take it out of this change." >&2
  exit 1
fi

[ -d node_modules ] || npm ci --ignore-scripts
node --test scripts/*.test.mjs
node scripts/validate.mjs

changed="$(git diff --name-only "$base" HEAD | sed -n 's#^plugins/\([^/]*\)/.*#\1#p' | sort -u)"
for dir in plugins/*/; do
  ls "$dir"tests/*.test.mjs >/dev/null 2>&1 || continue
  for p in $changed; do
    if [ "$dir" = "plugins/$p/" ] || grep -rqF "/$p/" "$dir"tests; then
      echo "== $dir"
      node --test "$dir"tests/*.test.mjs
      break
    fi
  done
done
