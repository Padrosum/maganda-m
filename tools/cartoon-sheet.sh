#!/bin/sh
# tools/cartoon-sheet.sh <sahne> t1,t2,...  -> cartoon/out/sheet-<sahne>.png (oyundaki %12 bantlar çizili)
set -e; cd "$(dirname "$0")/.."
tools/cartoon.sh "$1" --stills "$2" >/dev/null
ins=""; n=0; for t in $(echo "$2" | tr , ' '); do f=$(printf "cartoon/out/%s-%.2fs.png" "$1" "$t"); ins="$ins -i $f"; n=$((n+1)); done
cols=3; [ $n -lt 3 ] && cols=$n
ffmpeg -y -loglevel error $ins -filter_complex "$(i=0; while [ $i -lt $n ]; do printf "[%d]drawbox=y=0:h=ih*0.12:c=black@0.85:t=fill,drawbox=y=ih*0.88:h=ih*0.12:c=black@0.85:t=fill,scale=640:-1[v%d];" $i $i; i=$((i+1)); done; i=0; while [ $i -lt $n ]; do printf "[v%d]" $i; i=$((i+1)); done; echo "xstack=inputs=$n:layout=$(i=0; while [ $i -lt $n ]; do printf "%s%d_%d" "$([ $i -gt 0 ] && echo '|')" $(( (i%cols)*640 )) $(( (i/cols)*360 )); i=$((i+1)); done):fill=white")" "cartoon/out/sheet-$1.png"
