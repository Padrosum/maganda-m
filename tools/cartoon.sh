#!/bin/sh
# Ara sahne videoları (Sen Yapardın çizgi film kiti). Kit repo dışında: CARTOON_KIT (varsayılan ~/Projects/pmg-cartoon-kit).
#   tools/cartoon.sh giris --stills 1,4.5     -> cartoon/out/giris-*.png
#   tools/cartoon.sh giris --video            -> cartoon/out/giris.mp4
set -e
cd "$(dirname "$0")/.."
KIT=${CARTOON_KIT:-$HOME/Projects/pmg-cartoon-kit}
name=$1; shift
mkdir -p cartoon/out
if [ "$1" = "--video" ]; then exec node "$KIT/cartoon/make.mjs" "cartoon/$name.js" "cartoon/out/$name.mp4"
else exec node "$KIT/cartoon/make.mjs" "cartoon/$name.js" "cartoon/out/$name.png" --at "${2:-0}"; fi
