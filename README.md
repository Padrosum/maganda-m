# PMG: Padros' Motor Game

Web tabanlı, mobil öncelikli 3D motosiklet sürüş oyunu: gün batımında şehir
içi pist, garajdan seçilen altı motor, ön kaldırma.

## Motorlar

| Motor | Tür | Fizik karakteri |
|---|---|---|
| ZX-6R | Supersport | dengeli, yüksek devir (i4) |
| ZX-4RR | Supersport | hafif, en çevik spor; daha az güç |
| MT-25 | Naked | dik oturuş, düşük güç; ön kaldırmak için tam kaldırma gerekir |
| Panigale V4 | Superbike | en güçlü ve hızlı; kendiliğinden kalkmaya hazır (V4) |
| Hayabusa | Hyperbike | uzun ve ağır: düzde çok hızlı, virajda tembel |
| Chopper | Cruiser | ağır, az yatar, V-twin |

Modeller ve kaplamalar özgün, düşük poligonlu yorumlardır; logo ya da marka
yazısı yok. Teknik değerler (cc, hp, kg) yaklaşık. Değerler ve fizik
`web/src/bikes.js`'te.

> Not: Model adları gerçek ürün adlarıdır. Oyun herkese açık yayımlanacaksa
> (itch.io vb.) adları özgün adlarla değiştirmek gerekir; tek dosya:
> `web/src/bikes.js` (`name`).

## Yapı

| Yol | İçerik |
|---|---|
| `blender/chopper.py` | Chopper → `assets/chopper.glb` |
| `blender/sport.py` | Beş spor motor (kesit istasyonlarıyla kaporta) → `assets/<id>.glb` |
| `blender/rider.py` | Ortak sürücü: iskelet, gövde, pozlar (motora göre uyarlanır) |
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

**Motorlar** (her biri ~350-450 KB, 8,5-12 bin üçgen), aynı hiyerarşi:

```
PMG_<id>               kök (yerde, dingil mesafesinin ortası)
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
| `Wheelie` | ön kalkınca öne yüklenme, baş ufka; eklemeli |

Spor motorlarda `Lean_L/R` virajın içine sarkma (hang-off, iç diz açık),
gövde eğimi sürücünün kolları elciğe rahat uzanacak biçimde kendiliğinden
bulunur (`rider.fit_lean`).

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

**Kontroller.** Dokunmatik direksiyon garajda seçilir: *Kaydır* (sol yarıda
yatay kaydır; başparmak menzili aşılınca merkez onu izler), *Düğme* (iki yön
düğmesi), *Eğim* (telefonu direksiyon gibi çevir). Sağda Fren ve Gaz; Gaz'a
basılıyken başparmağı yukarı kaydırmak ön kaldırır (ne kadar yukarı, o kadar).
Titreşim: vites, yere iniş, çarpma, devrilme. Klavye: ← → / A D dön, ↑ / W
gaz, ↓ / S fren, boşluk ön kaldır, R baştan, Esc duraklat; garajda ← → motor
değiştirir, Enter sürer.

**Sürüş.** Direksiyon hedef yatışı verir; yatış sönümlü bir yayla hedefe
gider, dönüş yatıştan çıkar (`ω = g·tan φ / v`); düşük hızda gidon
geometrisine geçilir. Çeviklik (yay sertliği) ve en büyük yatış motora göre.
Motor: 6 vites otomatik, vites başına tork eğrisi, devir kesici, motor freni;
son hız hava direnciyle kendiliğinden oturur. Süspansiyon gazda çöker, frende
dalar.

**Ön kaldırma.** Arka aks çevresinde yunuslama: itiş torku (a·h) ile
yerçekimi torku (g·b) yarışır, sürücü geri yüklenince kalkış kolaylaşır.
Denge açısını (`atan(b/h)`, ~45°) geçen motor devrilir; birkaç saniye sonra
pistte yeniden başlar. *Ön kaldırma desteği* (varsayılan açık) gücü keserek
motoru güvenli bir açıda tutar ve bırakınca yumuşak indirir; kapatılınca gazı
aralıklı vererek dengede tutmak gerekir. Göstergedeki yay, açıyı ve sarı denge
bölgesini gösterir. En uzun ön kaldırma ve en iyi tur her motor için ayrı
saklanır.

## Test

```sh
python3 tools/serve.py &
python3 tools/smoke.py          # garaj, altı motorda destekli ön kaldırma,
                                # Panigale otopilot turu, mobil (844×390):
                                # motor seç, Gaz, sola kaydır, Gaz'da yukarı kaydır
```

`tools/cdp.py` başsız Chrome'u DevTools protokolüyle sürer (yalnız standart
kütüphane). `?log=1` ile açılan sayfa hata ve durum raporlarını sunucuya
yollar (`tools/log.txt`). `pmg.simulate(sn)` oyunu çizmeden hızlı simüle eder.

## Varlıkları yeniden üretmek

```sh
./build-assets.sh            # Blender 4.4+ (5.3 ile sınandı)
./build-assets.sh --preview  # renders/ altına önizlemeler + renders/motorlar.jpg
blender -b -P blender/sport.py -- mt25   # tek motor
blender -b -P blender/scene.py   # vitrin: altı motor başlangıç ızgarasında
python3 tools/icons.py           # renderlardan web simgeleri ve kapak
blender blender/pmg_sahne.blend  # sahneyi Blender'da açmak için
```
