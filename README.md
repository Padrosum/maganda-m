# PMG: Padros' Motor Game

Web tabanlı, mobil öncelikli 3D motosiklet sürüş oyunu. İlk prototip: bir
chopper, gün batımında şehir içi pist.

## Yapı

| Yol | İçerik |
|---|---|
| `blender/chopper.py` | Chopper + sürücü + iskelet + animasyonlar → `assets/chopper.glb` |
| `blender/city.py` | Pist (asfalt, çizgi, kerb, kaldırım, bariyer, start kapısı) ve şehir → `assets/city.glb`, `assets/track.json` |
| `blender/preview.py` | GLB'leri içe alıp önizleme çeker (`renders/`) |
| `blender/lib.py` | Kodla model kurma yardımcıları |
| `blender/scene.py` | Vitrin sahnesi (`blender/pmg_sahne.blend`), kapak ve simge görselleri |
| `web/` | Oyun istemcisi (three.js, derleme adımı yok) |
| `tools/` | Geliştirme sunucusu, başsız Chrome testleri |

Bütün modeller Blender betikleriyle kodla üretilir: elle düzenlenmiş `.blend`
yok, her şey `./build-assets.sh` ile yeniden üretilir.

## Varlıklar

Eksenler: Blender'da +Y ileri, +Z yukarı; three.js'te ileri −Z, yukarı +Y.

**chopper.glb** (~430 KB, ~12 bin üçgen)

```
PMG_Chopper            kök (yerde, dingil mesafesinin ortası)
├─ Body                şasi, depo, V-twin, egzoz, sele, çamurluk
│  ├─ Taillight, Exhaust_1, Exhaust_2   (boş noktalar)
├─ Wheel_Rear          orijin aksta; yerel X etrafında döner
├─ Steer               çatal + ape hanger; yerel Y = eğik direksiyon ekseni (35°)
│  ├─ Wheel_Front      orijin aksta; yerel X etrafında döner
│  ├─ Grip_L, Grip_R, Headlight
├─ Rider_Armature → Rider   19 kemikli sürücü
├─ Seat, Peg_L, Peg_R
```

- Tekerlek: `wheel.rotation.x -= hız / yarıçap * dt` (ileri yuvarlanma).
- Direksiyon: `steer.quaternion = q0 * Quat(Y, açı)`; pozitif açı sola.
- Kök `userData`: `wheelbase`, `wheel_radius_front/rear`, `rake_deg`, `steer_max_deg`.

Sürücü animasyonları (30 kare/sn):

| Klip | Kullanım |
|---|---|
| `Ride` | 2 sn döngü (nefes, baş); taban katman |
| `Steer_L`, `Steer_R` | gidon ±30° iken eller elcikte; eklemeli, ağırlık = direksiyon |
| `Lean_L`, `Lean_R` | virajda gövde içe; eklemeli |
| `Tuck` | gazda öne eğilme; eklemeli |
| `FootDown_L` | dururken sol ayak yerde; eklemeli |

Eklemeli klipler `AnimationUtils.makeClipAdditive(clip, 0, Ride)` ile
`Ride`'ın ilk karesine göre farka çevrilir. Kollar her pozda IK ile elciklere
oturtulup kareye yazıldı (çalışma anında IK gerekmez).

**city.glb** (~2,8 MB, ~54 bin üçgen, 24 malzeme): 1,37 km kapalı pist,
906 bina (kodla üretilmiş pencere ve ışıma dokuları), sokak lambası, ağaç,
neon tabela, park, PMG start kapısı, `Spawn` noktası.

**track.json**: orta çizgi (2 m aralıklı `[x, z]`), `half_width`, `barrier`,
`length`, `spawn {position, yaw}`.

## Çalıştırma

Derleme adımı ve npm gerekmez: three.js r187 `web/vendor/three` altında
gömülü, modüller importmap ile yüklenir. `web/` klasörü olduğu gibi herhangi
bir statik sunucuya (GitHub Pages, itch.io HTML5) konabilir.

```sh
python3 tools/serve.py          # http://localhost:8080
python3 tools/serve.py --lan    # telefondan: aynı Wi-Fi'de yazdığı adresi aç
```

Telefonda tarayıcıdan açıp "Ana ekrana ekle" denirse tam ekran, yatay
uygulama gibi açılır (PWA manifest + simgeler).

**Kontroller.** Dokunmatik: sol yarıda yatay sürükle = direksiyon, sağda GAZ
ve FREN; başlık ekranında "Telefonu eğerek dön" seçilirse eğimle sürülür
(deneysel). Klavye: ← → dön, ↑ gaz, ↓ / boşluk fren, R yeniden başla, Esc menü.

**Sürüş.** Arcade fizik: dönüş hızı hem gidon geometrisi hem yanal tutuşla
(~0,9 g) sınırlı; direksiyonu tam çekmek o hızdaki en dar virajı verir.
Yatış `atan(v·ω/g)`. Bordüre sürtünen motor duvar boyunca kayar, hız çarpma
açısına göre düşer. 6 vites, devir sesi WebAudio ile sentezlenir.

## Test

```sh
python3 tools/serve.py &
python3 tools/smoke.py          # masaüstü: 4 dk otopilot (≥2 tur, hata yok)
                                # mobil: 844×390, başlat, GAZ, sola sürükle
```

`tools/cdp.py` başsız Chrome'u DevTools protokolüyle sürer (yalnız standart
kütüphane). `?log=1` ile açılan sayfa hata ve durum raporlarını sunucuya
yollar (`tools/log.txt`). `pmg.simulate(sn)` oyunu çizmeden hızlı simüle eder.

## Varlıkları yeniden üretmek

```sh
./build-assets.sh            # Blender 4.4+ (5.3 ile sınandı)
./build-assets.sh --preview  # renders/ altına önizlemeler
blender -b -P blender/scene.py   # vitrin sahnesi + kapak/simge renderları
blender blender/pmg_sahne.blend  # sahneyi Blender'da açmak için
```
