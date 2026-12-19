# Maganda Motoriçe

Tarayıcıda (telefonda da) oynanan 3D motosiklet oyunu: dağlar ve göl
arasındaki vadide maganda trafiğiyle dolu bir şehir, çay ocaklı seyir
terasları, garajdan seçilen altı motor, ön kaldırma, kaza ve ragdoll, yolda
kirlenen motoru inip köpük ve suyla yıkama, Lülülü diyen hamam böceği,
"Ben divayım" diyen yayalar, Şovelye Kedi ve Başkan Adrian Padros panoları.

Kod GPL-3.0-or-later lisanslı (`LICENSE`, `NOTICE`). Eski çalışma adı: PMG.

**Oyna:** https://motoricem.org/ · [p3ge](https://github.com/Padrosum/p3ge) motoru ile yapılmıştır.

[![Bir kahve ısmarla](https://img.shields.io/badge/Bir%20kahve%20%C4%B1smarla-buymeacoffee.com%2Fpadrosum-ffd400?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/padrosum)

## Şehir hayatı

- **Körfez** (`blender/korfez_layout.py`): Altay'ın doğusunda, dağların ardında
  ikinci şehir, bir sahil şehri. Altay'ın doğu çıkışından (x = 330) **Körfez Yolu**
  dağ geçidinden 556 m kıvrılarak iner: bariyerler, lambalar, Başkan Adrian ve
  Şovelye Kedi panoları, iki uçta mavi şehir tabelaları. Körfez'de kendi ızgarası,
  bulvarları, trafiği ve ışıkları, yayaları, 8 yıkama yeri ve palmiyeleri var.
  Doğusunda palmiyeli sahil şeridi, kumsal ve dalgalı deniz yer alır. Aynı şehir
  üreticisi iki kez çalışır: `blender -b -P blender/city.py` (Altay, arazi, deniz,
  yol) ve `PMG_CITY=korfez blender -b -P blender/city.py` (`korfez.glb` +
  `korfez.json`). Oyunda Körfez'in verisi Altay'ınkiyle birleşir (`mergeCity`).
  Trafik iki ağa ayrı dağıtılır, bu yüzden Altay trafiği eskisiyle aynı akar.
  `?nokorfez` kapatır.
- **Padrosia**: oyun bir ada ülkesinde geçiyor. Şimdilik iki şehir var: Altay ve
  Körfez. Adanın kıyısı gürültülü bir süperelips (`korfez_layout.ISLAND`, `city.py`
  `island_s`). Dağlar kıyıya doğru alçalır, Körfez bir koyun içinde durur. Tek su
  düzlemini `web/src/sea.js` çizer: derinliğe göre turkuazdan laciverte geçen renk,
  hareketli dalgalar, gökyüzü yansıması, güneş parıltısı ve kıyı köpüğü. Derinlik
  araziden bir kez örneklenir. Görünmez kıyı duvarı (`Ground.sea`) denize
  açılmayı engeller.
- **Körfez şubeleri**: Kara Panter Tekel, Maviş Döner, Kırmızı Hamburger ve Urfa
  Çiğköfte Körfez bulvarında da var. Aynı ad, menü ve görev şablonlarını kullanırlar.
  Görev durakları Körfez'in kavşakları ve sahili (`korfez_layout.PLACES`).
- **Radarlar ve polis noktaları** (`web/src/radar.js`):
  - 6 radar: Altay'da 2, Körfez'de 3, Körfez Yolu'nda 1 (sınır 90).
  - Her radardan ~65 m önce iki yönde mavi "RADAR DENETİMİ" tabelası durur.
    Önde radar varken HUD'da uyarı çıkar, sınırı aşıyorsan yanıp söner.
  - 5 polis noktası, yol kenarında park hâlinde ekip otosu. Önünden sınırın
    30 km/s üstünde geçen aranır.
  - İkisi de haritada ve küçük haritada simgeyle görünür.
- **Camiler** (`city.py` `cami_build`): her şehirde bir külliye. Altay Merkez
  Camii dört, Körfez Sahil Camii iki minareli. Avlu duvarı, taç kapı, son cemaat
  yeri, kasnaklı kubbe, şerefeleri gece yanan minareler, şadırvan ve çınarlar.
- **Kasabalar** (`city.py` `TOWN_DEFS`): Yeşilova (batı ova kasabası, Altay'ın
  batı çıkışından), Çamlıca (Körfez Yolu'nun kuzeyinde dağ kasabası) ve
  Kumburnu (Körfez'in güney çıkışından sahil kasabası). Her birinde düz bir
  yayla, arnavut kaldırımlı meydan, saat kulesi, küçük cami, dükkânlı çarşı
  sokağı, tenteli evler ve kendi tabelası var. Haritada mor künyeyle görünürler.
- **Körfez sahili**: kumsalda şemsiyeler, şezlonglar, güneşlenenler, cankurtaran
  kulesi ve voleybol filesi; Körfez İskelesi (motorla çıkılır) ve ona bağlı
  kayık, sandal, yat ve yelkenliler; koyda demirli tekneler, açıkta tur atan
  feribot (`web/src/harbor.js`); kuzey burnunda gece dönen ışığıyla fener;
  kordonda büfeler (mısır, dondurma, simit, balık-ekmek, çay ocağı), lambalar
  ve denize bakan banklar.
- **Harita**: Padrosia'nın kabartması tek seferde tuvale çizilir: deniz derinliği,
  kıyı köpüğü, kıyıdan 180 m'deki kara suları çizgisi, yükseklik renkleri ve
  eş yükselti eğrileri. Üstünde şehir sınırları, şehir künyeleri, deniz adları,
  pusula gülü, başlık kartuşu ve lejant yer alır.
- **Polis kovalamacası** (`web/src/police.js`, model `blender/police.py`):
  radarda 25 km/s'den fazla aşım, yaya ezmek ya da ekip otosuna çarpmak aranma
  yıldızı yakar (en çok ★★★). Yıldız sayısı kadar beyaz-lacivert ekip otosu
  arkanda bir yol düğümünde doğar ve yol ağı rotasıyla sirenli kovalar. Yakına
  gelince doğrudan sıkıştırır, megafonla bağırır ("Sağa çek!"). Ekip dibindeyken
  durur ya da yere düşersen **yakalanırsın**: ceza ve maganda puanı kaybı.
  Ekipleri 150 m'den uzakta tutarsan kaçış çubuğu dolar ve **polisi ektin** olur:
  maganda puanı kazanırsın. Ekipler küçük haritada kırmızı-mavi yanıp söner.
  `?nopolice` kapatır.
- **Kayma (Shift)**: kayarken lastik yanlamasına sürtünür, motor belirgin hız
  kaybeder (25 m/s'de saniyede yaklaşık 20 km/s; hızla ve kayma açısıyla artar).

- **Hız kamerası** (`web/src/radar.js`): bulvarda (x = -78) iki yanda radar
  direği ve "70" tabelası. Sınırı aşıp geçen flaşa yakalanır: ceza
  (25 ₺ + aşım başına, en çok 300 ₺) ama **maganda puanı** da kazanır
  (her 30 km/s aşım +1). Puan cüzdanın altında görünür, saklanır.
- **Garaj ekranı**: üstte marka, cüzdan, bağış ve ⚙ ayarlar paneli
  (direksiyon, grafik, renk, ön kaldırma desteği); solda motor kartı (kendi
  içinde kayar); sağda sürüklenince dönen motor; altta kaydırılabilir motor
  seçici ve *Sür* (kilitli satılık motorda *Satın al*). Boyutlar oyun
  yüksekliğine göre `--ui` ölçeğiyle küçülür (`orient.js`; telefonda alt
  sınır 0,78, dokunma hedefi en az 36 px); 640×300'den masaüstüne kadar hiçbir
  öğe ekran dışına taşmaz. Dar/dik masaüstü penceresinde kart sahnenin altına iner.
- **Motor boyası** (`web/src/paint.js`): garajda ana boya rengi seçilir
  (Fabrika, kırmızı, siyah, beyaz, turkuaz, pembe, mor, yeşil, turuncu,
  metalik altın); motor başına saklanır.
- **Kazadan kalkış** (`web/src/getup.js`): motordaki asıl sürücü (aynı
  kask, tulum, iskelet) kalkar. Ragdoll durunca kinematik moda geçer;
  sürücü sırtüstü yatıştan doğrulur, tek dize kalkar, ayağa kalkıp üstünü
  silker, başını sallar, motora yürüyüp biner. E ile geçilebilir.
- **Animasyon sistemi** (`web/src/anim.js`): klip yerine her karede durumdan
  hesaplanan yordamsal poz. Yayalar eklemli (uyluk, baldır, ayakkabı, üst
  kol, ön kol): adım fazı yürünen yola bağlı (ayak kaymaz), yürü→koş geçişi
  hızla harmanlanır, kalça basan ayağa göre iner kalkar, köşelerde yumuşak
  döner. Durup telefona bakar, sohbet eder, etrafa bakınır; diva eller belde
  yürür. Kornada irkilip motora döner, yumruk sallar; hızla gelen motordan
  kenara çekilir; yakından geçen motora başını çevirir; kazada kollar havada
  kaçar. Sürücüde klip katmanlarının üstüne yaylı ikincil hareket: frende
  gövde öne gider, gazda geri, süspansiyon göğse gecikmeli gelir, baş
  virajın içine bakar ve yatışta ufka göre dik kalır, dururken etrafa
  bakınır. 120 yaya kare başına ~0,2 ms.
- **Miami renk filtresi** (`web/src/grade.js`): varsayılan görünüm canlı
  Miami renkleri, pembe ölçülü. Öğlen turkuaz gök, gün batımında mor-mavi gök
  ve şeftali-turuncu ufuk, gece lacivert; cepheler pastele çekilir (tuğla
  şeftali-terakota, sıva limon-krem, beton nane, cam turkuaz), neonlar parlar.
  Derecelendirme three'nin `CustomToneMapping` kancasında yapılır (doygunluk,
  gölgede turkuaz-mavi, ışıkta sıcak şeftali), bu yüzden son işlemsiz
  telefonda da aynı görünür. Garajda *Renk: Miami / Doğal* ile ya da
  `?grade=natural` ile değiştirilir.
- **Maganda trafiği** (`web/src/traffic.js`): araçların %20'si maganda;
  koyu/beyaz/kırmızı boya, altta renkli neon, hız sınırının ~%35 üstü, yakın
  takip, sert kalkış; sarıda (hızlı ve çizgiye yakınsa) basıp geçer, yeşil
  yanınca kornaya asılır, bası uzaktan duyulur. Motor önünü kesen her araç
  bir süre sonra korna çalar.
- **Yürüme**: dururken F ya da üstteki yürüyen adam düğmesi: motordan inip
  şehirde birinci şahıs gez (WASD, Shift koş; telefonda çubuğu sonuna kadar
  itmek koşturur). Motorun 3 m yakınında E ya da "Motora bin".
- **Kaldırım ve park**: bordüre çarpınca kaza yok, motor kaldırıma çıkar (tok
  darbe); parkın çiminde de gezilir. Kaza yalnız binaya, ağaca, büfe/bank gibi
  katı eşyaya ya da araca hızlı çarpınca olur. Şehir dışı yol kenarı kaydırır.
- **Efektler** (`web/src/fx.js`, `?nofx=1` kapatır): yüksek devirde gaz aniden
  kesilince ya da gazsız vites küçülünce egzozdan alev ve "pat pat"; rölantide
  ve kalkışta egzoz dumanı. Sert frende ve birinci viteste tam gaz kalkışta
  asfaltta kalıcı lastik izi, beyaz duman ve cıyaklama; toprak yolda arka
  tekerden toz. Kazada motor yerde kayarken kıvılcım ve metal sürtünmesi,
  bordüre sürtünürken kıvılcım. 95 km/s üstünde ekran kenarında rüzgâr
  çizgileri ve kararma. Kameranın dibindeki duman ekranı kaplamaz.
- **Serbest kamera**: sürerken ekranın boş bir yerini fareyle ya da parmakla
  sürükle: kamera motorun çevresinde döner ve eğilir; fare tekerleği ya da iki
  parmak yakınlaştırır. Bırakıp sürünce 2,5 sn sonra arkaya döner, motor
  dururken açı kalır. Çift tıklama / çift dokunma ya da C sıfırlar.
- **Radyo**: Q tuşu ya da göstergedeki radyo düğmesi istasyon değiştirir
  (Altay Rock FM "Kordon'da Gaz", Kordon Soft "Gün Batımı", Gece Yolu FM
  "Gece Yolu", sonra kapalı). Üç şarkı da `web/src/radio.js` içinde notalarıyla
  bestelendi ve WebAudio ile anında sentezlenir; ses dosyası ve telif yok.
  Yürürken radyo uzaktan duyulur, ara sahnede susar; son istasyon hatırlanır.
- **Korna**: H tuşu ya da göstergedeki korna düğmesi. Yakındaki yayalar laf
  atar, hamam böceği "Lülülü" diye cevap verir.
- **Yayalar** (`web/src/npcs.js`): kaldırımlarda blok çevresinde yürüyen
  kadın ve erkekler (masaüstünde 56, telefonda 30; her gövde parçası tek
  InstancedMesh, bütün kalabalık 7 çizim çağrısı). Kadınların bir kısmı
  "Ben divayım" der; motor hızlı geçerse erkekler "Abi yavaş!" diye seslenir.
  Masaüstünde 120, telefonda 48 kişi. Motor dururken yanındakiler dedikodu
  yapar ("Adrian, Ablasını çok seviyor!", "Gerçek Diva Motoriçe'dir!"),
  hızlı geçince kadınlar "Ayy bu motorcular da yok mu?" der. Replikler
  tarayıcının Türkçe sesiyle de okunur (`web/src/voice.js`, Web Speech API;
  Türkçe ses yoksa yalnız balon).
- **Kaza repliği**: devrilince 1/3 olasılıkla "Ayy Ayy dönemiyorumm!".
- **Yaya ezme, kan ve can** (Maganda: Kaos'tan): kaldırımdaki yayaya çarpınca
  eklemli gövdesi ragdoll olup savrulur, kan fışkırır, yerde leke ve cesedin
  altında kan gölü kalır; çevredekiler çığlık atıp kaçar. Hızlı motorla çarpan
  sürücü de uçabilir. Sol üstte can çubuğu: kaza, araba darbesi ve yürürken
  trafiğe kapılmak can götürür, 6 sn hasarsız kalınca dolar. Can biterse
  "BAYILDIN" ve **112 ambulansı** çağrılır (`web/src/ambulance.js`,
  model `blender/ambulance.py`): 35–80 m ötedeki bir yol düğümünden yol ağı
  rotasıyla, siren (WebAudio, yaklaşırken "yelp") ve kırmızı-mavi çakarlarla
  gelir, yanında durur; ekranda kalan mesafe yazar. İlk bayılışta ambulans ara
  sahnesi oynar (`blender/cutscene_ambulance.py`): sağlıkçılar Elif ve Mert
  boyunluk takıp seni sedyeyle ambulansa alır. Ardından **Altay Devlet
  Hastanesi**'nden taburcu olursun: giriş kapısından yürüyerek çıkarsın,
  motorun (ya da araban, onarılmış) avluda yola bakar; yanına gidip E (dokunmatikte
  Bin) ile binersin.
  `?ambcut=1` ara sahneyi her seferinde oynatır, `?nocut=1` hiç oynatmaz.
  `?nogore=1` kanı kapatır.
- **Altay Devlet Hastanesi** (`blender/hospital.py` → `hospital.glb`,
  `web/src/hospital.js`): merkezin doğusunda, yarış rotasının geçtiği bulvara
  bakan tam bir ada (`city.py` `HOSP_BLOCK`; adanın binaları çekilişler aynı
  kalacak şekilde atlanır, şehrin geri kalanı değişmez). Dört katlı podyum,
  14 katlı kule ve çatıda helikopter pisti, mavi "H" levhası, ışıklı ACİL
  saçağı altında park hâlinde iki ambulans, yaklaşma saçağı, bayraklar ve
  totem. Haritada mavi "H" rozeti.
- **Altay**: şehrin adı. Girişlerde mavi "ALTAY" tabelaları; üç köy
  (Gülbahçe, Pınarbaşı, Kekliktepe) kendi yollarıyla bağlı: arnavut kaldırımlı
  meydan, çeşme, kahvehane, kiremit çatılı evler, Pınarbaşı'nda cami. Şehir
  merkezindeki parkta altın motor heykeli, kaidesinde "Bu oyun hayatımdaki en
  iyi dostum, ablam için yapıldı". Tepe Meydanı'nda dalgalanan Türk bayrağı.
- **Hayvanlar** (`web/src/animals.js`): kediler (şehirde 36, her köyde 6),
  köpekler, koyunlar, ördekler, güvercinler; köylerde tavuk, horoz ve keçi.
  Her türün birkaç ses çeşidi var (yavru miyavı, tıslama, mırlama, uluma,
  hırlama, kuzu, horoz ötüşü...).
- **Kedi besleme**: motor dururken ya da yürürken aç bir kedinin yanında
  G ya da "Kediyi besle" (telefonda ortada beliren turuncu 🐱 Besle düğmesi):
  kedi mırlar, başında kalp çıkar, sayaç artar.
  **10 kedi** doyunca ara sahne (`blender/cutscene.py`): altın heykelin
  önünde Başkan Adrian tebrik eder ve kurdeleli **İmpala**'yı hediye eder.
  Sahne kaçarsa (sayfa yenilendi, sayaç 10'u geçti) sürüşe çıkınca oynar.
- **Başkan'ın gözyaşları**: beşinci yaya ezilince ara sahne
  (`blender/cutscene_office.py` → `cutscene_office.glb`): Başkan Adrian makam
  odasında, arkasında Atatürk posteri ve Türk bayrağı, elinde kalp çerçevede
  "Motoriçe'm" fotoğrafıyla ağlar.
  `?nonpc=1` kapatır.
- **Lülülü**: garajın olduğu arsada dolaşan çizgi film hamam böceği; ara ara
  konuşma balonuyla ve sentezlenmiş "lülülü" sesiyle öter, motor yaklaşınca
  kaçar.
- **Reklam panoları** (`web/src/billboards.js`, canvas'ta çizilir): Şovelye
  Kedi "Motoriçe'ye selam olsun!", Belediye Başkanı Adrian Padros (üç
  slogan), oyunun kendi reklamı. Yıkama arsalarının arkasında, teraslarda,
  kordon boyunca, tepe yolunun virajlarında, Tepe Meydanı'nda, yaylada ve
  şehirdeki çatılarda (kedi ve başkan ağırlıklı).
- **Göl kenarı (Kordon)**: şehrin kuzeyinden çıkan, kıyıyı izleyen sahil yolu;
  göl tarafında korkuluk ve fenerler, taş rıhtım duvarı, Göl Terası önünde
  taş köprü ve göle uzanan tahta iskele. Göl yüzeyi dalgalanır (shader).
- **Yokuşlar**: güneyden çıkan virajlı Tepe Yolu (%8–9 eğim, bariyerler, orta
  bölümü parke taşı, kenarında gecekondular) ~46 m yükseklikteki Tepe
  Meydanı'na çıkar: göbekte bronz Başkan Adrian Padros heykeli (plaketli),
  bayrak, çay ocağı ve şehir manzarası. Oradan toprak Yayla Yolu otlağa iner.
  Yokuşta motor yavaşlar, inişte hızlanır, gövde eğime göre yatar.
- **Yol çeşitleri**: asfalt, parke taşı (titretir; batıdaki bazı sokaklar
  da parke), toprak (titretir, motoru 4 kat hızlı kirletir), iskele
  tahtaları (tıkırdar), taş köprü ve çizgili hız kesiciler (hızlı geçince
  sarsar, "Hız kesici!" uyarısı).
- **Hayvanlar** (`web/src/animals.js`): sokak kedileri (motordan kaçar,
  "Miyav!", "Pıhh!"), sokak köpekleri (hızlı geçen motoru havlayarak
  kovalar, yetişemeyince evine döner), teraslarda güvercin sürüleri
  (yaklaşınca ya da kornada havalanıp tur atar, sonra konar), gölde
  ördekler, yaylada koyun sürüsü ve Kangal, kasaba meydanlarında ve cami
  avlularında güvercinler, Körfez sahilinde martılar (süzülür, kumsala ve
  iskeleye konar, motor yaklaşınca havalanır). Sesleri sentezlenir.
  Eklemli gövde: gövde, kafa, kuyruk, bacak ve kanat ayrı InstancedMesh
  parçaları. Adım evresi kat edilen yola bağlı (ayak kaymaz), yavaşta dört
  vuruşlu yürüyüş, hızlıda dörtnal; yumuşak dönüş, irkilme, kafa motora bakar;
  kedi ve köpek oturur ya da yatar, koyun ve keçi otlar, kuşlar gagalar, ördek
  baş aşağı dalar, köpek sevinince kuyruk sallar; gövde yokuşa göre eğilir.
  `?noanimals=1` kapatır.
- **Kara Panter Tekel** (`blender/tekel.py`, `web/src/tekel.js`): başlangıç
  bulvarı kenarında 7/24 açık köşe tekel bayii; Blender'da üretilen 3B ışıklı
  tabela ve Kara Panter logosu (`web/assets/kara-panter.png`), raflar,
  buzdolapları, dışarıda plastik masa-sandalyeler ve bira kasaları. Tezgâh
  arkasındaki satıcı Kara Panter (tespihli, kasketli, altın zincirli)
  yaklaşınca başıyla takip eder, el sallar, hırlar ve laf atar (*"Hoş geldin
  abi!"*, *"Buz gibi bira var!"*, ayrılırken *"İçtiysen sürme abi!"*).
  Motordan inip (F) yürüyerek **içeri girilir**: kapı açık, damalı karo, ada
  reyonu (kuruyemiş), dondurma dolabı, gazete standı, duvarda maç açık TV,
  saat ve logo. Kara Panter'in gözleri sarı; içeri girince "Hoş geldin abi,
  içeri buyur!" der.
- **Maviş Döner** (`blender/doner.py`, `web/src/doner.js`): Tekel'in tam
  karşısında, bulvarın kuzeyinde mavi-beyaz dönerci. Işıklı tabela, çizgili
  tente, A-pano; içeride dama karo, çini kuşak, kızıl ocakta dönen yaprak
  döner ve davlumbaz, salata vitrini, lavaş, ayran makinesi ve bakır taslar,
  ışıklı menü panosu, ayran dolabı, masalar ve asma lambalar. Tezgâhta bıyıklı
  Döner Ustası ara ara şişe dönüp döner keser; dışarıdaki masada mavi gözlü
  beyaz kedi Maviş kuyruk sallar. İçeri yürüyerek girilir.
- **Kırmızı Hamburger** (`blender/burger.py`): Döner'in batısında kırmızı-beyaz
  hamburgerci. Çatıda dev burger maketi; içeride kırmızı-krem dama zemin,
  közde köfteler ve eriyen cheddar ile ızgara, fritöz ve patates sepetleri,
  camlı vitrinde hazır burgerler, sos şişeleri, kola dolabı. Kırmızı kasketli
  ustanın elinde spatula; ara ara ızgaraya dönüp köfte çevirir.
- **Urfa Çiğköfte** (`blender/cigkofte.py`): Tekel'in doğusunda dürüm
  çiğköfteci. İsot kırmızısı cephe, Urfa taşı renkli dama zemin; tezgâhta dev
  bakır tepside yoğrulmuş çiğköfte, marul-maydanoz kasaları, limon, nar ekşisi,
  isot kâseleri, lavaş yığını; arkada şalgam dolabı, duvarda Balıklıgöl
  tablosu, çatıda dev dürüm. Dükkânı **Urfalı Abi** işletir: kocaman pala
  bıyık, siyah yelek, boynunda kırmızı-beyaz puşi; iki eliyle köfte yoğurur,
  "gardaş" diye konuşur. Dükkân kiti ortak: `blender/shop_kit.py`, oyunda
  `FoodShop` (`web/src/doner.js`).
- **Dükkân paneli** (`web/src/shops.js`): iki dükkânda da yakında durup **G**
  (dokunmatikte alttaki düğme) menüyü açar; *Menü* ve *Görevler* sekmeleri,
  `1-9` seçer, `Tab` sekme değiştirir. Tekel: çay, gazoz, **Volim** (ayıltır),
  **Soğuk Bira** (30 sn çakırkeyif: direksiyon sallanır, ekran kenarı kararır),
  Panter Enerji, *Kara Panter Menü* ve *Maç Menüsü*. Döner: köpüklü ayran
  (ayıltır), yarım ekmek, dürüm, *Maviş Menü*, İskender. Hamburger: kola,
  patates, Kırmızı Burger, Cheeseburger, *Duble Menü*. Çiğköfte: acılı şalgam
  (ayıltır), dürüm, acılı dürüm (uzun enerji), *Urfa Menü*, porsiyon.
- **Dükkân görevleri** (`web/src/missions.js`): her dükkân 4 görev sunar,
  alınan görevin yerine yenisi gelir. Tekel: kurye, kırılacak bira kasası
  (kaza = kasa kırılır), üç duraklı gece tedariki, toptancıdan mal getirme,
  buz gibi bira servisi (dar süre), mitinge semaver çayı. Döner: sıcak paket,
  ayran kasası, toplu İskender (iki adres), Maviş'in mahalle kedileri,
  fırından lavaş. Hamburger: sıcak burger, üç duraklı gece turu, kola kasası,
  miting ekibine burger, karşıdaki Tekel'e nöbet yemeği. Çiğköfte: kurye,
  acılı dürüm ekspres, şalgam kasası, köyden isot, mitinge çiğköfte, Döner
  Ustası'na komşu ikramı.
- **Teraslar**: banklar ve dürbüne ek olarak tenteli çay ocağı (tabelalı),
  çay masaları ve tabureler, piknik masaları, çiçeklikler, ağaçlar.
- **Dokular** (`web/src/textures.js`, `?notex=1` kapatır): indirme yok, açılışta
  tarayıcıda üretilir (garaj ekranındayken, parça parça). Asfalt (agrega,
  çatlak, yama, yağ lekesi, ara sıra su birikintisi), parke taşı kaldırım,
  Arnavut kaldırımı, çakıl, çim, kuru ot, kaya, kum, kar, toprak yol, çatı
  membranı, yaprak ve ağaç kabuğu: tekrarlanan ayrıntı dokusu + normal
  haritası dünya koordinatından üç yönlü örneklenir, malzemenin kendi rengini
  çarpar. Binalar: tuğla örgü, pencere çerçevesi, denizlik, panjur kutusu,
  yarı inik panjur, balkon, klima, çanak anten, perde/jaluzi/silüetli yanık
  pencereler, akıntı izleri; sıvalı ve tuğla binalarda üst katlar taş söveli,
  kilit taşlı boy kapı-pencere (sıvada iki yana açık panjur kanatları); zemin katta Türkçe tabelalı dükkânlar (bakkal,
  eczane, berber, çay ocağı, döner…), bazıları kepenkli ve grafitili.
- **Grafik kalitesi** (masaüstü, garajda "Grafik": Oto / Düşük / Orta / Yüksek;
  `?gfx=low|med|high`): Yüksek ortam gölgelemesi (GTAO) + tam çözünürlük, Orta
  GTAO'suz ve 1× çözünürlük, Düşük 0,8× çözünürlük, parlamasız, küçük gölge
  haritası, seyrek çimen. Oto kayıtlı kademeden başlar, sürerken FPS 48'in
  altında kalırsa bir kademe iner ve hatırlar; uzun süre akıcıysa bir çıkar.
  Parlama yarım çözünürlükte, gölge haritası 2048.
- **Çimen** (`web/src/grass.js`, `?nograss=1` kapatır): parklar, refüjler ve
  otlu yamaçlarda kameranın çevresinde sap sap çimen (kuru yamaçta seyrek
  sarı ot, arada çiçek). Rüzgârda dalgalanır, motor ve yürüyen sürücü içinden
  geçince yana yatar; uzakta seyrelip yumuşakça kaybolur.
- **Fransız balkonları** (`web/src/balconies.js`, `?nobalcony=1` kapatır):
  sıvalı ve tuğla binaların üst kat pencerelerinin önünde 3B ferforje
  korkuluk (madalyon ve C kıvrımlı alfa deseni, küpeşte) ve konsollu taş
  döşeme. Konumlar `city.json` `buildings`'ten dokudaki pencere sütunlarına
  oturur; dar ara sokağa bakan pencereler atlanır, kameraya yakın parçalar çizilir.
- **Ağaçlar** (`blender/trees.py` → `assets/trees.glb`, `web/src/trees.js`,
  `?notrees=1` eski top ağaçlara döner): çınar, ıhlamur ve tepelerde çam;
  dallı gövde ve yaprak kartları, taç merkezinden yumuşak normaller ve içe
  doğru koyulaşan gölge, rüzgârda salınım ve yaprak titremesi, ağaç başına
  ton farkı (ara sıra sararmış). Yakında ayrıntılı, uzakta sade sürüm.
- **Sesler** (`web/src/sfx.js`, hepsi WebAudio sentezi): yıkamada köpük
  tıslaması ve su şırıltısı (isabet edince tok), kornalar, maganda bası,
  "lülülü", yaya mırıltısı, hayvan sesleri ve panter hırlaması.

## Motorlar

| Motor | Tür | Fizik karakteri |
|---|---|---|
| Z*-6R | Supersport | dengeli, yüksek devir (i4) |
| Z*-4RR | Supersport | hafif, en çevik spor; daha az güç |
| M*-25 | Naked | dik oturuş, düşük güç; ön kaldırmak için tam kaldırma gerekir |
| Pan*gale V4 | Superbike | en güçlü ve hızlı; kendiliğinden kalkmaya hazır (V4) |
| Hay*busa | Hyperbike | uzun ve ağır: düzde çok hızlı, virajda tembel |
| Chopper | Cruiser | ağır, az yatar, V-twin |
| ATV 450 | Arazi (ATV) | dört teker, yatmaz; ön tekerler döner, gövde viraja karşı yalpalar; toprakta en az yavaşlayan |
| GS 1200 🔒 | Macera | boxer iki silindir, yan çantalar; ağır ama dengeli |
| İmpala '67 🔒 | Klasik araba | 1967: siyah, kanatsız uzun gövde, yatık arka cam, ızgarada dörtlü far, üçlü stoplar; uzun ve ağır |
| Cabrio 🔒 | Üstü açık araba | hızlı ve çevik araba |

**Araba kazası:** arabalar devrilmez; sert çarpmada (≥3 m/s) çarpılan yerde
sac gerçekten göçer, araç savrulur, kıvılcım, sac/cam sesi ve sarsıntı olur.
Hasar göstergesi birikir; %45'ten sonra kaputtan duman, %100'de araba
hurdaya döner ve stop eder: "Arabayı onar" (E) göçükleri düzeltir. R ya da
yeni sürüş de onarır.

**Kilitli araçlar:** garajda kilitli araç seçilince kod kutusu çıkar; kod
`sena` (büyük/küçük harf fark etmez) üçünü de açar. İmpala ayrıca 10 kedi
besleyince açılır. Kilit `localStorage` (`pmg.unlock.*`) içinde tutulur.

**Geri vites:** dururken fren (S / ↓) basılı tutulunca ~0,5 sn sonra geri
vites girer (göstergede **R**); fren geri iter, gaz önce frenler, durunca
ileri vitese döner. ATV geri 16 km/s, motor yürüme hızında gider.

**Açık arazi:** şehrin kuzeyinden tepelere uzanan otlu yamaçlarda
(x −360…440, z 326…505) yol dışına serbestçe çıkılır. Yalnız çok dik
yamaç, ağaç, ev ve bölge sınırı durdurur. Toprak ve çimen motoru
yavaşlatır; ATV pek etkilenmez. Girişlerde "AÇIK ARAZİ" tabelası var,
haritada taralı turuncu alan. Bölge `web/src/city.js` → `OFFROAD`.

**Tepe Meydanı:** başkan Adrian Padros'un heykelinin yanında artık el ele
tuttuğu, altın taçlı **Kraliçem** duruyor; ortak kaidede iki plaket.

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
| `blender/city.py` | Şehir: yol ağı, bulvarlar, kavşak ışıkları, bordürlü adalar, binalar, boş arsalar, kordon, iskele, tepe ve yayla yolları → `assets/city.glb`, `city.json`, `track.json` |
| `blender/cars.py` | Trafik araçları (sedan, hatchback, SUV, taksi, dolmuş) → `assets/cars.glb` |
| `blender/tekel.py` | Kara Panter Tekel bayii (içi gezilebilir), satıcı Kara Panter ve rozet logo → `assets/tekel.glb`, `web/assets/kara-panter.png` |
| `blender/burger.py`, `blender/cigkofte.py` | Kırmızı Hamburger ve Urfa Çiğköfte (ortak kit `blender/shop_kit.py`) → `assets/burger.glb`, `assets/cigkofte.glb` (`-- --preview in\|out\|usta`) |
| `blender/doner.py` | Maviş Döner (içi gezilebilir), Döner Ustası, dönen şiş, kedi Maviş → `assets/doner.glb` (`-- --preview in|out` önizleme) |
| `blender/cutscene_office.py` | Başkan Adrian'ın makam odasında ağladığı ara sahne → `assets/cutscene_office.glb` |
| `blender/ambulance.py` | 112 ambulansı (açılan arka kapılar, sedye, tepe lambası) → `assets/ambulance.glb` (`-- --preview` .blend kaydeder) |
| `blender/cutscene_ambulance.py` | Kaza yerine gelen 112 ekibinin ara sahnesi → `assets/cutscene_ambulance.glb` (`-- --save` .blend kaydeder) |
| `blender/hospital.py` | Altay Devlet Hastanesi (yerleşim sabitlerini `city.py` de kullanır) → `assets/hospital.glb` (`-- --preview` .blend kaydeder) |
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

**city.glb** (Draco ile ~0,8 MB, ~106 bin üçgen, 37 malzeme): şehrin çevresinde arazi
(sığ vadi, kuzeyde göl, kaya ve karlı dağlar, 300 ağaç; yakında 12 m, uzakta
seyrekleşen ızgara), kenar kavşaklardan dış halkayı kesip uçurum üstü
teraslara (korkuluk, bank, dürbün, lamba) varan üç seyir yolu, arsalarda
yıkama tentesi, makine ve tabela; 8×7 ızgara yol ağı (iki
şeritli sokaklar 50 km/s; x=50 ve y=20'de refüjlü, yön başına iki şeritli
bulvarlar 70 km/s), birkaç kapatılmış sokakla T kavşaklar, 41 bordürlü ada
(köşeleri yuvarlatılmış), 344 bina, sinyalize kavşaklar, sokak lambası, ağaç,
park, PMG start kapısı. **8 boş arsa** yola açık, çakıl zeminli ve çitli: ileride
motor yıkama yerleri buraya gelecek.

**city.json** (three.js koordinatlarında): `solids` (bordürlü alanlar
`[x0, z0, x1, z1, köşe yarıçapları]`), `walls` (binalar, kamera için),
`roads`, şerit grafiği `segs` (`pts`, `next`, `speed`, kavşağa varanlarda
`node`/`approach`, bağlantılarda `turn`), `nodes` (ışık kolları ve faz
kayması), `signals` (ışık başları), `lots` (`rect`, `center`, `entry`, `yaw`),
`bounds`, `map_bounds`, `views` (teraslar), `lake`, `terrain` (harita için
72×72 yükselti ızgarası); `lots` öğelerinde `machine`.

**cars.glb** (Draco ile ~160 KB, araç başına ~5-6 bin üçgen): `Car_<tür>` kökleri ve ~800 üçgenli `CarLOD_<tür>` uzak görünümleri;
`Car_Paint` örnek başına renklenir, far/stop/taksi lambası malzemeleri oyunda
ışıyan renkle değişir (frende stop parlar).

**track.json**: bulvardan başlayıp sokaklardan dönen 1,44 km tur rotası
(2 m aralıklı `[x, z]`), `length`, `spawn {position, yaw}`.

**Trafik** (`web/src/traffic.js`): masaüstünde 85, telefonda 55 araç (`?traffic=N` ile değişir) şerit
grafiğinde ilerler, kavşakta rastgele yön seçer (düz gitme daha olası). Takip
akıllı sürücü modeliyle (IDM): öndeki araç, kırmızı ışık ve önündeki motor
engel sayılır. Işıklar her kavşakta kolları sırayla yeşile alır (8 s yeşil,
2,5 s sarı, 1,5 s hepsi kırmızı). Her tür ve malzeme için InstancedMesh; her
karede örnekler yeniden dizilir: kameranın görmediği ve çok uzaktaki araçlar
çizilmez, uzaktakiler (masaüstünde 90 m, telefonda 45 m ötesi) Blender'da
üretilen %14 üçgenli LOD ile çizilir.
Motor araca ya da bordüre sıyırarak değince yana itilir (`web/src/city.js`); kamera
binaya girmez.

**Kaza.** Bordüre dik hız 8,5 m/s'yi (~31 km/s), araca göre bağıl hız 6,5
m/s'yi geçerse ya da ön kaldırırken motor devrilirse sürücü motordan kopar
(`web/src/ragdoll.js`): iskeletin her kemiği bir Verlet parçacığı, gövde katı,
diz/dirsek katlanma sınırlı; yerçekimi, zemin sürtünmesi, bordür ve araç
gövdesiyle çarpışma. Kemik yönleri her karede parçacıklardan kurulur. Kamera
düşen sürücüye döner; sürücü durunca *Kalk, motora bin* (E) çıkar, motor önü
açık yöne çevrilip yola devam edilir. `?nocrash=1` kazayı kapatır. `?notraffic=1` trafiği kapatır.

## Çalıştırma

Derleme adımı ve npm gerekmez: three.js r187 (ve Draco çözücüsü) `web/vendor/three`
altında gömülü, modüller importmap ile yüklenir. Bütün yollar göreli: `web/`
klasörü olduğu gibi herhangi bir statik sunucuya, alt klasöre de konabilir.

**GitHub Pages.** `.github/workflows/pages.yml`, `main`e her push'ta `web/`
klasörünü yayınlar. Depoyu GitHub'a gönderdikten sonra bir kez Settings →
Pages → Source: **GitHub Actions** seçilir; adres
`https://<kullanıcı>.github.io/<depo>/` olur. İlk yükleme ~3 MB (şehir ve
araçlar Draco ile sıkıştırılmış, motor modeli seçilince gelir). Eğim
direksiyonu iOS'ta HTTPS ister; Pages bunu sağlar.

```sh
python3 tools/serve.py          # http://localhost:8080
python3 tools/serve.py --lan    # telefondan: aynı Wi-Fi'de yazdığı adresi aç
```

Telefonda tarayıcıdan açıp "Ana ekrana ekle" denirse tam ekran, yatay
uygulama gibi açılır (PWA manifest + simgeler).

**Hep yatay.** Telefon dik tutulsa da oyun yatay açılır, kullanıcının
çevirmesi beklenmez: `web/src/orient.js` dik ekranda bütün arayüzü (`#app`)
CSS ile 90° döndürür (oyunun üstü ekranın sağına; telefon üstü sola
çevrilince düz görünür), dokunma koordinatlarını (`pt`, `rect`), güvenli
alanları ve `vw`/`vh` birimlerini (`--vw`/`--vh`) oyun düzlemine çevirir.
Kullanıcı telefonu yan çevirince normal yataya geçilir.

**iPhone 15.** Yön kilidi açıkken Safari telefonun hangi yana çevrildiğini
bildirmez. "Sür"e basınca hareket izni istenir; izin verilirse tutuş yönü
yerçekiminden bulunur ve görüntü kendiliğinden düz çevrilir. İzin yoksa
garajdaki ⟲ düğmesi görüntüyü 180° çevirir (seçim hatırlanır). Safari'de
bir kez "Paylaş → Ana Ekrana Ekle" ipucu çıkar (tam ekran için); sessiz
anahtar açıkken de ses çalar (`navigator.audioSession`); yatayda yazı
büyütme kapalı; adres çubuğu açılıp kapanınca boyut yeniden ölçülür. Android'de ilk
dokunuşta tam ekran + yatay kilit de denenir (iOS Safari kilidi desteklemez).

**Telefon (iPhone 15, Galaxy S25 hedefli).** 120 Hz ekranlarda kare hızı
60'ta tutulur (GPU ve pil); Android'de Sür'e basınca tam ekran ve yatay kilit;
iOS'ta kıstırma/çift dokunma yakınlaştırması engelli, ses dokunma bitince
açılır; grafik bağlamı kaybolursa sayfa kendini yeniler; küçük harita iki
karede bir çizilir; arayüzde bulanıklık (backdrop-filter) yok. Son işlem (bloom, HDR hedefi) kapalı, doğrudan çizim ve donanım
MSAA; gölge haritası 1024; çözünürlük çarpanı 1,5'ten başlar, kare hızı 45'in
altına düşünce 0,75'e kadar iner. `?post=1` son işlemi telefonda açar,
`?nopost=1` masaüstünde kapatır.

**Kontroller.** Dokunmatik direksiyon garajda seçilir: *Kaydır* (sol yarıda
yatay kaydır; başparmak menzili aşılınca merkez onu izler), *Düğme* (iki yön
düğmesi), *Eğim* (telefonu direksiyon gibi çevir). Sağda Fren ve Gaz; Gaz'a
basılıyken başparmağı yukarı kaydırmak ön kaldırır (ne kadar yukarı, o kadar).
Titreşim: vites, yere iniş, çarpma, devrilme. Klavye: ← → / A D dön, ↑ / W
gaz, ↓ / S fren, boşluk ön kaldır, M harita, E yıkamada in, R baştan, Esc duraklat; garajda ← → motor
değiştirir, Enter sürer.

**Harita.** 8 motor yıkama yeri (mavi damla), 4 seyir noktası (yeşil dağ:
Göl Terası, Doğu Yamacı, Dağ Terası, Tepe Meydanı) ve **Kara Panter Tekel**
(altın çerçeveli Kara Panter logosu) işaretli. Büyük harita M tuşuyla,
üstteki harita düğmesiyle ya da küçük haritaya dokununca açılır; açıkken oyun
durur. Haritada bir noktaya ya da listedeki satıra dokununca o nokta hedef
olur (turuncu): küçük harita kenarında yön oku ve mesafe çıkar, şehirde
noktaların üstünde damla işareti durur. Hedefe girince "Vardın" yazar.
*En yakın yıkama* / *En yakın teras* en yakını seçer. M ya da Esc kapatır.
Harita sürüklenir; fare tekerleği, iki parmak, sağdaki +/− düğmeleri ya da
+ / − tuşlarıyla yakınlaşır (14×'e kadar). Yükselti gölgesi ve 10/50 m eş
yükselti eğrileri, binalar, parklar, yakında ağaçlar, bölge adları (Göl,
Tepe Mahallesi, meydanlar), açık arazi alanı, ölçek çubuğu ve kuzey oku
çizilir. "Konumum" düğmesi motora yakınlaşır, köşeli düğme tümünü gösterir.

**Kirlenme ve yıkama.** Motor sürdükçe kirlenir: tekerlekler, egzoz ve alt
gövde daha hızlı (`web/src/dirt.js`, köşe noktası başına kir/köpük/ıslaklık;
gölgelendirici lekeli çamur, köpük kabarcığı ve ıslak parlaklık çizer, kir
cilayı söndürür). Sağ üstteki çubuk kiri gösterir. Bir yıkama yerinde durunca
*Motordan in* (E) çıkar: sürücü iner, motor tentenin altına park eder, oyun
birinci şahsa geçer (`web/src/walk.js`). Önce **köpük** sık, sonra **su** ile
durula; köpüksüz su az temizler, akan su isabetin altını da durular.
Masaüstü: WASD yürü, fare bak (tıklayınca imleç kilitlenir), sol tık sık,
Q / 1 / 2 / tekerlek araç değiştir, E motora bin. Dokunmatik: solda yürüme
çubuğu, sağ yarıda sürükleyerek bak, Sık / Köpük-Su / Motora bin düğmeleri.
Temizlik %100 olunca "Pırıl pırıl" çıkar.

**Şehir.** Tur rotası zorunlu değil: bütün sokaklarda serbestçe sürülür.
Tur, başlangıç çizgisi rota üstündeyken ileri geçilince sayılır. Sağ üstteki
küçük harita motoru merkeze alır, gidiş yönü yukarı: yollar, turuncu tur
rotası ve mavi boş arsalar. Garajda motor başlangıca en yakın arsada durur.

**Sürüş.** Direksiyon hedef yatışı verir; yatış sönümlü bir yayla hedefe
gider, dönüş yatıştan çıkar (`ω = g·tan φ / v`); düşük hızda gidon
geometrisine geçilir. Çeviklik (yay sertliği) ve en büyük yatış motora göre.
Motor: 6 vites otomatik, vites başına tork eğrisi, devir kesici, motor freni;
son hız hava direnciyle kendiliğinden oturur. Süspansiyon gazda çöker, frende
dalar.

**Ön kaldırma.** Arka aks çevresinde yunuslama: itiş torku (a·h) ile
yerçekimi torku (g·b) yarışır, sürücü geri yüklenince kalkış kolaylaşır.
Denge açısını (`atan(b/h)`, ~45°) geçen motor devrilir; birkaç saniye sonra
olduğu yerde doğrulur. *Ön kaldırma desteği* (varsayılan açık) gücü keserek
motoru güvenli bir açıda tutar ve bırakınca yumuşak indirir; kapatılınca gazı
aralıklı vererek dengede tutmak gerekir. Göstergedeki yay, açıyı ve sarı denge
bölgesini gösterir. En uzun ön kaldırma ve en iyi tur her motor için ayrı
saklanır.

## Test

```sh
python3 tools/serve.py &
python3 tools/smoke.py          # garaj, altı motorda destekli ön kaldırma,
                                # Pan*gale otopilot: trafiksiz 3 tur (bordüre
                                # sıfır çarpma), trafikte 2 tur (ışığa uyar,
                                # öndeki araca göre yavaşlar), mobil (844×390):
                                # motor seç, Gaz, sola kaydır, Gaz'da yukarı kaydır
python3 tools/smoke.py all      # + harita, yıkama (in, köpükle, durula, E ile bin),
                                # (trafikli otopilot testi ?nocrash=1 ile koşar: bot
                                # sola dönerken karşıdan gelene yol vermez)
                                # kaza (bordüre 80 km/s, ragdoll, kalk, bin),
                                # dik telefon (393×852): yatay tuval, gaz + kaydırma
```

`tools/cdp.py` başsız Chrome'u DevTools protokolüyle sürer (yalnız standart
kütüphane). `?log=1` ile açılan sayfa hata ve durum raporlarını sunucuya
yollar (`tools/log.txt`). `pmg.simulate(sn)` oyunu çizmeden hızlı simüle eder.

## Varlıkları yeniden üretmek

```sh
./build-assets.sh            # Blender 4.4+ (5.3 ile sınandı)
./build-assets.sh --preview  # renders/ altına önizlemeler + renders/motorlar.jpg
blender -b -P blender/sport.py -- mt25   # tek motor
blender -b -P blender/atv.py             # ATV (assets/atv.glb)
blender -b -P blender/car_ride.py        # İmpala ve Cabrio (sürülebilir arabalar)
blender -b -P blender/cutscene.py        # 10 kedi ara sahnesi (impala.glb gerekir)
blender -b -P blender/scene.py   # vitrin: altı motor başlangıç ızgarasında
python3 tools/icons.py           # renderlardan web simgeleri ve kapak
blender blender/pmg_sahne.blend  # sahneyi Blender'da açmak için
```

## Destek

Oyun ücretsiz ve açık kaynak. Beğendiysen geliştiriciye bir kahve
ısmarlayabilirsin: https://buymeacoffee.com/padrosum

## Lisans

Oyun kodu ve Blender betikleri GNU GPL 3.0 veya sonrası (`GPL-3.0-or-later`;
tam metin `LICENSE`, telif ve üçüncü taraf bildirimi `NOTICE`). 19 Aralık
2026'dan önce yayımlanan sürümler MIT ile çıkmıştı; o kopyalar MIT olarak
kalır. Üçüncü taraf: three.js (MIT), PeerJS (MIT), Draco çözücüsü
(Apache 2.0), Barlow Condensed yazı tipi (SIL OFL 1.1).
Motor adları yayın için hafif sansürlüdür; modeller esinlenmedir, marka
logosu içermez.
