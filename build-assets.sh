#!/bin/sh
# Blender varlıklarını yeniden üretir: assets/*.glb (15 motor + ATV + 2 araba, şehir, Körfez, polis, trafik araçları, tekel, döner, hamburgerci, çiğköfteci, panolar, hamam böceği, ara sahneler), city.json, track.json
# Önizleme için: ./build-assets.sh --preview  (renders/ altına PNG)
set -e
cd "$(dirname "$0")"
BIKES="chopper zx6r zx4rr mt25 mt07 panigale hayabusa r1 s1000rr h2r cross bluebird makam xmax gs1200 atv impala cabrio"
blender -b -P blender/chopper.py
blender -b -P blender/sport.py
blender -b -P blender/cross.py
blender -b -P blender/scooter.py
blender -b -P blender/atv.py
blender -b -P blender/car_ride.py
blender -b -P blender/city.py
PMG_CITY=korfez blender -b -P blender/city.py # ikinci şehir: korfez.glb + korfez.json
blender -b -P blender/trees.py
blender -b -P blender/ambulance.py
blender -b -P blender/police.py
blender -b -P blender/cutscene_ambulance.py
blender -b -P blender/hospital.py
blender -b -P blender/cars.py
blender -b -P blender/tekel.py
blender -b -P blender/doner.py
blender -b -P blender/burger.py
blender -b -P blender/cigkofte.py
blender -b -P blender/rally.py -- --logo
blender -b -P blender/billboard_abla.py
blender -b -P blender/billboard_kola.py
blender -b -P blender/roach.py
blender -b -P blender/cutscene.py # impala.glb gerekir
blender -b -P blender/cutscene_office.py
blender -b -P blender/cutscene_intro.py # bluebird.glb gerekir
mkdir -p web/assets
for b in $BIKES; do cp "assets/$b.glb" web/assets/; done
cp assets/city.glb assets/city.json assets/trees.glb assets/cars.glb assets/track.json assets/tekel.glb assets/doner.glb assets/burger.glb assets/cigkofte.glb assets/billboard_abla.glb assets/billboard_kola.glb assets/roach.glb assets/cutscene.glb assets/cutscene_office.glb assets/cutscene_intro.glb assets/ambulance.glb assets/cutscene_ambulance.glb assets/hospital.glb assets/police.glb assets/korfez.glb assets/korfez.json web/assets/
if [ "$1" = "--preview" ]; then
  for b in $BIKES; do blender -b -P blender/preview.py -- "$b"; done
  blender -b -P blender/preview.py -- city
  python3 tools/sheet.py renders/motorlar.jpg $BIKES
fi
