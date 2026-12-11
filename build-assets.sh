#!/bin/sh
# Blender varlıklarını yeniden üretir: assets/chopper.glb, assets/city.glb, assets/track.json
# Önizleme için: ./build-assets.sh --preview  (renders/ altına PNG)
set -e
cd "$(dirname "$0")"
blender -b -P blender/chopper.py
blender -b -P blender/city.py
python3 blender/inspect_glb.py assets/chopper.glb assets/city.glb
mkdir -p web/assets && cp assets/chopper.glb assets/city.glb assets/track.json web/assets/
if [ "$1" = "--preview" ]; then
  blender -b -P blender/preview.py -- chopper
  blender -b -P blender/preview.py -- city
fi
