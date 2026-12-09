#!/bin/bash
# Merges the fork's locale patches into services/web/locales before an image
# build: the highest v* directory replaces whole files, then the added
# translations win key by key. A file that already holds the result is not
# written, so running it again on patched locales changes nothing.

set -euo pipefail

cd "$(dirname "$0")/../.."

locales=services/web/locales
patches=$locales/locales_patches
patch_dir=$(printf '%s\n' "$patches"/v*/ | sort -V | tail -n1)

for added in "$patches"/added/*.json; do
  lang=$(basename "$added")
  [ "$lang" = added-translations.json ] && continue
  target=$locales/$lang
  base=$target
  if [ -f "$patch_dir$lang" ]; then
    base=$patch_dir$lang
  fi
  if jq -s '.[0] * .[1]' "$base" "$added" | cmp -s - "$target"; then
    continue
  fi
  jq -s '.[0] * .[1]' "$base" "$added" > "$target.tmp"
  mv "$target.tmp" "$target"
  echo "Patched $target"
done
