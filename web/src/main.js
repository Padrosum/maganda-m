import { resolveImpact } from "./impact.js";
// Adrian Padros, Ablası için canını bile verir.
//
// سُورَةُ النَّاسِ
// بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
// قُلْ أَعُوذُ بِرَبِّ النَّاسِ ﴿١﴾
// مَلِكِ النَّاسِ ﴿٢﴾
// إِلَٰهِ النَّاسِ ﴿٣﴾
// مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ ﴿٤﴾
// الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ ﴿٥﴾
// مِنَ الْجِنَّةِ وَالنَّاسِ ﴿٦﴾
//
// Adrian Padros, Ablası için canını bile verir.
// Maganda Motoriçe (eski adı PMG).
// Gün batımında şehir pisti, motor seçme garajı, takip kamerası; mobil öncelikli.
// URL: ?log=1 hata/durum raporunu sunucuya yollar (tools/serve.py),
//      ?auto=1 otopilot sürer (test), ?nomenu=1 garajı atlar, ?bike=<id> motor.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Bike } from "./bike.js";
import { BIKES, byId, ratings, isLocked, CODE } from "./bikes.js";
import { Track } from "./track.js";
import { Input } from "./input.js";
import { EngineSound } from "./audio.js";
import { Autopilot } from "./autopilot.js";
import { Minimap } from "./minimap.js";
import { City } from "./city.js";
import { Traffic } from "./traffic.js";
import { BigMap, poiIcon, makePois, onShopLogo } from "./washmap.js";
import { Dirt } from "./dirt.js";
import { Walk } from "./walk.js";
import { Ragdoll } from "./ragdoll.js";
import { Sfx } from "./sfx.js";
import { view, pt, rect, onView, setFlip, askMotion, isIOS } from "./orient.js";
import { Billboards, billboardSpots, teaSigns, statuePlaques, offroadSigns, townSigns, turkFlag, goldPlaques } from "./billboards.js";
import { Crowd, Roaches } from "./npcs.js";
import { Animals } from "./animals.js";
import { Harbor } from "./harbor.js";
import { detailCity } from "./textures.js";
import { Grass } from "./grass.js";
import { Balconies } from "./balconies.js";
import { Trees } from "./trees.js";
import { Tekel } from "./tekel.js";
import { Doner, FoodShop } from "./doner.js";
import { ShopPanel, TEKEL_MENU, DONER_MENU, BURGER_MENU, CIGKOFTE_MENU, effectText } from "./shops.js";
import { Rally } from "./rally.js";
import { Missions } from "./missions.js";
import { Navigator } from "./nav.js";
import { Ambulance } from "./ambulance.js";
import { Police } from "./police.js";
import { Hospital } from "./hospital.js";
import { Fx } from "./fx.js";
import { GRADES, SKY_MIAMI, installGrade, applyCityPalette } from "./grade.js";
import { PAINTS, applyPaint } from "./paint.js";
import { Sea } from "./sea.js";
import { Radar, RADARS, CHECKPOINTS, Checkpoints, addHighway, ticket } from "./radar.js";
import { GetUp } from "./getup.js";
installGrade(); // CustomToneMapping kancası ilk gölgelendirici derlemesinden önce
import { speak, hush, attachVoiceContext, voiceStats } from "./voice.js";
import { Body, J } from "./body.js";
import { Blood } from "./gore.js";
import { Radio, STATIONS } from "./radio.js";
import { Weather } from "./weather.js";
import { Net, cleanCode, cleanName } from "./net.js";

const params = new URLSearchParams(location.search);
const LOG = params.has("log");
const AUTO = params.has("auto");
const mobile = matchMedia("(pointer: coarse)").matches;
const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d = null) => { try { return localStorage.getItem(`pmg.${k}`) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(`pmg.${k}`, String(v)); } catch {} },
};

// ---------- Tanı raporu (yalnız ?log=1) ----------
const report = (kind, data) => {
  if (!LOG) return;
  const body = JSON.stringify({ t: +performance.now().toFixed(0), kind, ...data });
  fetch("/log", { method: "POST", body, keepalive: true }).catch(() => {});
};
if (LOG) {
  addEventListener("error", (e) => report("error", { msg: e.message, at: `${e.filename}:${e.lineno}` }));
  addEventListener("unhandledrejection", (e) => report("error", { msg: String(e.reason?.stack || e.reason) }));
  for (const level of ["error", "warn"]) {
    const orig = console[level].bind(console);
    console[level] = (...a) => { report(level, { msg: a.map(String).join(" ").slice(0, 800) }); orig(...a); };
  }
}

// ---------- Çizici ve sahne ----------
const canvas = $("view");
// Telefonda son işlem yok (bloom/HDR hedefi bant genişliği yer): doğrudan çizim + donanım MSAA
const POST = params.has("post") || (!mobile && !params.has("nopost"));
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !POST, powerPreference: "high-performance" });
const MAX_PR = Math.min(devicePixelRatio, mobile ? 1.5 : 2);
let pixelRatio = MAX_PR;
renderer.setPixelRatio(pixelRatio);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.info.autoReset = false; // son işlem geçişleri dahil kare başına sayılır

const scene = new THREE.Scene();
const HORIZON = new THREE.Color("#e0916a");
scene.fog = new THREE.FogExp2(HORIZON.clone().lerp(new THREE.Color("#5b4a6e"), 0.45), 0.0011);

const SUN_DIR = new THREE.Vector3(-0.55, 0.16, 0.82).normalize();
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1500, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color("#1d2452") }, mid: { value: new THREE.Color("#7c4f86") },
      horizon: { value: HORIZON }, sunDir: { value: SUN_DIR },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform vec3 top, mid, horizon, sunDir; varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); float h = clamp(d.y, -0.1, 1.0);
        vec3 c = mix(horizon, mid, smoothstep(0.0, 0.2, h)); c = mix(c, top, smoothstep(0.2, 0.75, h));
        float s = max(dot(d, sunDir), 0.0);
        c += vec3(1.0, 0.6, 0.32) * (pow(s, 900.0) * 5.0 + pow(s, 10.0) * 0.4);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }),
);
sky.frustumCulled = false;
sky.renderOrder = -1;
scene.add(sky);

// Yansıma ortamı: aynı gökyüzü + koyu asfalt zemin + birkaç sokak lambası
// parıltısı. Vernikli boya, krom ve vizör gün batımını yansıtır.
{
  const env = new THREE.Scene();
  const s2 = sky.clone();
  s2.geometry = new THREE.SphereGeometry(50, 32, 16);
  env.add(s2);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(49, 32), new THREE.MeshBasicMaterial({ color: "#1b1719" }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.5;
  env.add(ground);
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.4, 1.6) });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.5), glow);
    m.position.set(Math.cos(a) * 30, 9, Math.sin(a) * 30);
    m.lookAt(0, 0, 0);
    env.add(m);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(env, 0.02).texture;
  scene.environmentIntensity = 0.85;
  pmrem.dispose();
}

const hemi = new THREE.HemisphereLight("#a0a8e6", "#3a2520", 0.7);
scene.add(hemi);
const sun = new THREE.DirectionalLight("#ffb27c", 2.6);
sun.castShadow = true;
const SM = mobile ? 1024 : 2048; // 16 m'lik gölge kutusuna 2048 yeter (0,8 cm/teksel)
sun.shadow.mapSize.set(SM, SM);
Object.assign(sun.shadow.camera, { left: -8, bottom: -8, right: 8, top: 8, near: 1, far: 120 });
sun.shadow.radius = 3;
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 4500);
scene.add(camera); // yıkamadaki tabanca kameraya bağlı
sky.renderOrder = -10;
sky.material.depthTest = false; // uzak dağlar gökyüzü küresinin ardında kalmasın
const baseFov = () => (view.w < view.h ? 80 : 62);
// Son işlem: MSAA'lı HDR hedef -> (masaüstünde) GTAO temas gölgesi -> hafif
// bloom (farlar, stop, güneş) -> ton eşleme ve renk uzayı.
const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: mobile ? 2 : 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
let gtao = null;
if (POST && !mobile && !params.has("noao")) {
  gtao = new GTAOPass(scene, camera, 1, 1);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.blendIntensity = 0.85;
  gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 8 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 8 });
  composer.addPass(gtao);
}
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.16, 0.45, 0.95);
// Hafif parıltı yarım çözünürlükte yeter: dahili ekran kartında birkaç ms kazanç
const bloomSize = bloom.setSize.bind(bloom);
bloom.setSize = (w, h) => bloomSize(Math.max(64, Math.round(w * 0.5)), Math.max(64, Math.round(h * 0.5)));
composer.addPass(bloom);
composer.addPass(new OutputPass());
const setPR = (pr) => { renderer.setPixelRatio(pr); if (POST) composer.setPixelRatio(pr); };
setPR(pixelRatio);

function resize() {
  renderer.setSize(view.w, view.h, false);
  if (POST) composer.setSize(view.w, view.h);
  camera.aspect = view.w / view.h;
  camera.updateProjectionMatrix();
}
onView(resize); // dönüş ve boyut değişimi orient.js'ten
resize();

// ---------- Yükleme ----------
const loader = new GLTFLoader();
// Şehir ve araçlar Draco ile sıkıştırılmış (5,7 MB -> 0,9 MB)
const draco = new DRACOLoader().setDecoderPath("./vendor/three/addons/libs/draco/");
loader.setDRACOLoader(draco);
const progress = {};
const showProgress = () => {
  const v = Object.values(progress);
  $("load-text").textContent = `Yükleniyor, %${Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100)}`;
};
const load = (url, track = false) =>
  new Promise((res, rej) => {
    if (track) progress[url] = 0;
    loader.load(url, (gltf) => {
      if (track) { progress[url] = 1; showProgress(); }
      res(gltf);
    }, (e) => {
      if (track && e.total) { progress[url] = Math.min(1, e.loaded / e.total); showProgress(); }
    }, rej);
  });
const bikeCache = new Map();
const loadBike = (id, track = false) => {
  if (!bikeCache.has(id)) bikeCache.set(id, load(`./assets/${id}.glb`, track));
  return bikeCache.get(id);
};

// Açılışta son sürülen motor seçili gelir (kilitliyse son bakılana, o da kilitliyse ZX-6R'ye düşer)
let lastRide = store.get("bike.ridden", "");
let currentId = byId[params.get("bike")] ? params.get("bike")
  : [lastRide, store.get("bike")].find((id) => byId[id] && !isLocked(byId[id], store)) || "zx6r";
const KORFEZ = !params.has("nokorfez");
const [cityGltf, trackData, cityData, carsGltf, tekelGltf, ablaBoardGltf, kolaBoardGltf, roachGltf, rallyGltf, donerGltf, burgerGltf, cigkofteGltf, treesGltf, hospitalGltf, korfezGltf, korfezData] = await Promise.all([
  load("./assets/city.glb?v=20261223", true),
  fetch("./assets/track.json?v=20261223").then((r) => r.json()),
  fetch("./assets/city.json?v=20261223").then((r) => r.json()),
  load("./assets/cars.glb?v=2", true),
  load("./assets/tekel.glb", true),
  load("./assets/billboard_abla.glb", true),
  load("./assets/billboard_kola.glb?v=20261218", true),
  load("./assets/roach.glb?v=20261218b", true),
  load("./assets/rally.glb?v=20261217", true),
  load("./assets/doner.glb?v=20261216", true),
  load("./assets/burger.glb?v=20261217", true),
  load("./assets/cigkofte.glb?v=20261217", true),
  params.has("notrees") ? null : load("./assets/trees.glb?v=20261220", true),
  load("./assets/hospital.glb?v=20261219", true).catch((e) => { console.error(e); return null; }),
  KORFEZ ? load("./assets/korfez.glb?v=20261223", true).catch((e) => { console.error(e); return null; }) : null,
  KORFEZ ? fetch("./assets/korfez.json?v=20261223").then((r) => r.json()).catch((e) => { console.error(e); return null; }) : null,
  loadBike(currentId, true),
]);
// İkinci şehir Körfez (blender/korfez_layout.py): verisi Altay'ınkiyle birleşir, sahnesi şehir kökünün altına girer
if (korfezGltf && korfezData && cityData.korfez) mergeCity(cityData, korfezData);
else if (cityData.korfez) cityData.korfez = null;
/** Körfez'in ızgara verisini Altay'ınkine ekler: düğüm ve şerit dizinleri kaydırılır */
function mergeCity(A, K) {
  const nOff = Math.max(...A.nodes.map((n) => n.id)) + 1, sOff = A.segs.length, lOff = A.lots.length;
  const cat = (k) => { A[k] = [...(A[k] || []), ...(K[k] || [])]; };
  K.tree_spots = (K.tree_spots || []).map((t) => [...t, "P"]); // sahil şehri: çoğu palmiye
  for (const k of ["solids", "solid_curb", "parks", "trees", "tree_spots", "buildings", "walls", "roads", "boards"]) cat(k);
  A.segs = [...A.segs, ...K.segs.map((s) => ({ ...s, next: s.next.map((i) => i + sOff), ...(s.node !== undefined ? { node: s.node + nOff } : {}) }))];
  A.nodes = [...A.nodes, ...K.nodes.map((n) => ({ ...n, id: n.id + nOff }))];
  A.signals = [...A.signals, ...K.signals.map((g) => ({ ...g, node: g.node + nOff }))];
  A.lots = [...A.lots, ...K.lots.map((L) => ({ ...L, id: L.id + lOff, town: K.name }))];
  A.flats = [K.flat];
  // Körfez şubeleri (aynı dükkânlar) ve görev durakları
  A.korfezShops = Object.fromEntries(["tekel", "doner", "burger", "cigkofte"].map((k) => [k, K[k]]).filter(([, v]) => v));
  A.korfezPlaces = K.places || [];
  A.korfezMosque = K.mosque || null;
  A.segSplit = sOff; // trafik: Körfez şeritleri ayrı doldurulur
  // Altay'ın doğu çıkışı: kavşaktan Körfez Yolu'nun başına (yol bulucu için)
  const L = A.korfez.link;
  A.roads.push({ a: L.a, b: L.b, hw: 5, boulevard: false });
}

const city = cityGltf.scene;
if (cityData.korfez) city.add(korfezGltf.scene);
let seaMesh = null, sea = null; // tek su düzlemi (Padrosia denizi ve göl)
const SHADOW_RECEIVERS = new Set(["Road", "Markings", "Sidewalk", "Lots", "StartLine", "Grass", "ViewRoads", "ViewProps"]);
city.traverse((o) => {
  if (!o.isMesh) return;
  let top = o;
  while (top.parent && top.parent !== city && !/^PMG_(City|Korfez)$/.test(top.parent.name)) top = top.parent;
  o.receiveShadow = SHADOW_RECEIVERS.has(top.name) || SHADOW_RECEIVERS.has(o.name);
  o.castShadow = false;
  const mt = o.material;
  if (mt?.name?.startsWith("Lake_Water")) seaMesh = o; // deniz + göl: web/src/sea.js gölgelendiricisi
  if (mt?.name?.startsWith("Terrain_")) mt.envMapIntensity = 0.6;
});
city.updateMatrixWorld(true);
city.traverse((o) => { o.matrixAutoUpdate = false; });
scene.add(city);
// Ayrıntılı dokular (açılışta üretilir) ve çimen sapları
const texReady = params.has("notex") ? Promise.resolve(null)
  : detailCity(city, { mobile, anisotropy: renderer.capabilities.getMaxAnisotropy() }).catch((e) => { console.warn("doku", e); return null; });
texReady.then((i) => {
  window.pmgTex = i || { off: true };
  // Yeni gölgelendiriciler sürüşte takılma yapmasın: paralel derle
  if (i) renderer.compileAsync?.(scene, camera).catch(() => {});
});

// Blender reklam panosu ("Ablası da Adrian'ı çok seviyor"): başlangıç bulvarında, Kara Panter Tekel'in hemen doğusunda
const ABLA_BOARD = { x: -151.4, y: 0.15, z: -5.6, yaw: 0.62 };
cityData.walls = [...(cityData.walls || []), [ABLA_BOARD.x - 2.3, ABLA_BOARD.z - 1.3, ABLA_BOARD.x + 2.3, ABLA_BOARD.z + 1.3]];
// "Kolaçekirdek" panoları (blender/billboard_kola.py): yoldan 5 m içeride, binaya/yola taşmayan,
// yola ~70° açılı (iki yönden okunur) boş yerler; kaide çarpışma kutusu 2.4 m
const KOLA_BOARDS = [[-208, -80, 0.349], [-28, -4, 1.92], [66, -4, 0.349], [-130, 260, 0.349], [-28, -248, 0.349]]
  .map(([x, z, yaw]) => ({ x, z, yaw }));
for (const b of KOLA_BOARDS) cityData.walls.push([b.x - 1.2, b.z - 1.2, b.x + 1.2, b.z + 1.2]);
const track = new Track(trackData);
const cityMap = new City(cityData);
if (seaMesh) {
  const mb = cityData.map_bounds || [-2000, -2000, 2000, 2000];
  sea = new Sea(seaMesh, cityMap.ground, { water: cityData.terrain?.water ?? -2.6, box: [mb[0] - 500, mb[1] - 500, mb[2] + 500, mb[3] + 500], mobile });
}
const harbor = new Harbor(scene, cityData, cityMap.ground, { water: cityData.terrain?.water ?? -2.6, mobile }); // Körfez limanı, feribot, fener
const KORFEZ_CARS = cityData.korfez && !params.has("notraffic") ? (mobile ? 20 : 35) : 0;
const CAR_COUNT = params.has("notraffic") ? 0 : (+params.get("traffic") || (mobile ? 55 : 85)) + KORFEZ_CARS;
const traffic = new Traffic(cityData, carsGltf, scene, CAR_COUNT,
  { shadows: !mobile, camera, lodDist: mobile ? 45 : 90, farDist: mobile ? 420 : 900, extraCars: KORFEZ_CARS });
const input = new Input();
const engine = new EngineSound();
const sfx = new Sfx(engine);
const weather = new Weather({ scene, sky, sun, hemi, renderer, bloom, city, sfx, mobile });
if (params.has("time")) weather.setTime(+params.get("time"));
if (params.has("weather")) weather.setWeather(params.get("weather"));
if (params.has("time") || params.has("weather")) { weather.autoCycle = false; weather.autoWeather = false; }
// ---------- Radyo: üç istasyon, oyunda bestelenmiş şarkılar (Q ya da 📻) ----------
const radio = new Radio(engine);
let radioShowT = 0;
function showRadio() {
  const el = $("radio-name"), S = radio.info;
  el.innerHTML = S ? `<b>📻 ${S.name}</b><small>♪ ${S.song}</small>` : "<b>📻 Radyo kapalı</b>";
  el.classList.add("show");
  radioShowT = 2.8;
}
function cycleRadio() {
  if (!engine.ctx) startAudio();
  radio.cycle();
  store.set("radio", radio.station);
  showRadio();
}
/** Radyonun ses düzeyi sahneye göre; her karede çağrılır */
function radioLevel(dt) {
  const v = { ride: 1, walk: 0.35, dead: 0.3, map: 0.6, garage: 0.55, paused: 0.5, cutscene: 0 }[mode] ?? 0.6;
  radio.setLevel(v);
  if (radioShowT > 0 && (radioShowT -= dt) <= 0) $("radio-name").classList.remove("show");
}
// Reklam panoları, yayalar, Lülülü
new Billboards(scene, renderer, billboardSpots(cityData));
teaSigns(scene, cityData.views || []);
statuePlaques(scene, cityData.pads || []);
const flagWave = turkFlag(scene, cityData.pads || []);
// Şehrin adı Altay: giriş tabelaları (tepe yolu ve kordonun iki ucu, gelene bakar)
townSigns(scene, [[158, 336, 0], [249, -376, Math.PI], [-311, -376, Math.PI]]
  .map(([x, z, yaw]) => ({ x, z, yaw, y: cityMap.groundAt(x, z) })), "ALTAY", "Hoş geldiniz · Nüfus 120.000");
// Körfez giriş tabelaları (Körfez Yolu'nun iki ucunda)
if (cityData.korfez) {
  const [a, b] = cityData.korfez.signs;
  // yolun sağında, gelen sürücüye bakar (doğuya giden için güney yanı, batıya giden için kuzey)
  townSigns(scene, [{ x: a[0], z: a[1] + 8, y: a[2], yaw: -Math.PI / 2 }], "KÖRFEZ", "Hoş geldiniz · Sahil şehri");
  townSigns(scene, [{ x: b[0], z: b[1] - 8, y: b[2], yaw: Math.PI / 2 }], "ALTAY", "Körfez Yolu · Dağ geçidi");
}
// Köy giriş tabelaları ve şehir merkezindeki altın motor heykelinin plaketi
for (const v of cityData.villages || []) if (v.sign) townSigns(scene, [{ x: v.sign[0], z: v.sign[1], y: v.sign[2], yaw: v.sign[3] }], v.name.toLocaleUpperCase("tr"), "Köyü · Altay");
for (const t of cityData.towns || []) if (t.sign) townSigns(scene, [{ x: t.sign[0], z: t.sign[1], y: t.sign[2], yaw: t.sign[3] }], t.name.toLocaleUpperCase("tr"), `${t.sub} · Hoş geldiniz`);
goldPlaques(scene, cityData.gold_statue);
// Açık arazi girişleri: tepe yolunun başı ve Dağ Terası'nın yanı (şehre bakar)
offroadSigns(scene, cityMap.ground.offroad.flatMap((r) => [[r[0] + 520, r[1] + 9], [r[0] + 270, r[1] + 32]])
  .map(([x, z]) => ({ x, z, y: cityMap.ground.terrainAt(x, z) - 0.1, yaw: Math.PI })));
const crowd = new Crowd(scene, cityData, sfx, { count: params.has("nonpc") ? 0 : mobile ? 48 : 120, shadows: !mobile, far: mobile ? 110 : 180, spawn: trackData.spawn.position });
crowd.camera = camera;
// Hamam böcekleri: Altay'ın arsaları ve parkları, doğuşa yakın olandan başlayarak sırayla
const roachAreas = (() => {
  const sp = trackData.spawn.position;
  const d = (r) => Math.hypot((r[0] + r[2]) / 2 - sp[0], (r[1] + r[3]) / 2 - sp[2]);
  return [...cityData.lots.filter((L) => !L.town).map((L) => L.rect), ...(cityData.parks || [])].sort((a, b) => d(a) - d(b));
})();
const roach = new Roaches(scene, roachGltf, roachAreas, sfx, {
  count: params.has("noroach") ? 0 : mobile ? 8 : 16, groundAt: (x, z) => cityMap.groundAt(x, z),
  shadows: !mobile, far: mobile ? 70 : 110,
});
const animals = new Animals(scene, cityData, cityMap, sfx, crowd.bubbles,
  { camera, scale: params.has("noanimals") ? 0 : mobile ? 0.6 : 1, shadows: !mobile, far: mobile ? 100 : 150 });
// Egzoz patlaması, lastik izi/dumanı, toz, kıvılcım, hız çizgileri (?nofx=1 kapatır)
const grass = params.has("nograss") ? null : new Grass(scene, city, cityMap, { mobile, shadows: !mobile });
const grassPush = new THREE.Vector3();
// Fransız balkonları (sıvalı/tuğla cephelerde boy pencereler önünde) ve gerçekçi ağaçlar
const balconies = params.has("nobalcony") ? null : new Balconies(scene, cityData.buildings, { mobile, shadows: !mobile });
const trees = params.has("notrees") ? null : new Trees(scene, cityData.tree_spots, treesGltf, { mobile, shadows: !mobile });
if (trees) city.traverse((o) => { if (o.isMesh && /^Trees/.test(o.name)) o.visible = false; });

// ---------- Grafik kalitesi (masaüstü) ----------
// Otomatik: kayıtlı kademeden başlar; sürerken FPS 48'in altında kalırsa bir
// kademe iner ve bunu hatırlar; uzun süre akıcıysa (o oturumda inmemişse) bir
// kademe çıkar. Telefonun kendi çözünürlük ayarı ayrı.
const GFX = {
  high: { pr: Math.min(devicePixelRatio, 2), ao: true, bloom: true, shadow: 2048, grass: 1 },
  med: { pr: Math.min(devicePixelRatio, 1), ao: false, bloom: true, shadow: 2048, grass: 0.7 },
  low: { pr: Math.min(devicePixelRatio, 1) * 0.8, ao: false, bloom: false, shadow: 1024, grass: 0.45 },
};
const TIERS = ["low", "med", "high"];
const GFX_NAME = { low: "Düşük", med: "Orta", high: "Yüksek" };
let gfxPref = GFX[params.get("gfx")] ? params.get("gfx") : store.get("gfx", "auto");
let gfxTier = gfxPref === "auto" ? (GFX[store.get("gfx.auto")] ? store.get("gfx.auto") : "high") : gfxPref;
let gfxDropped = false, gfxSlow = 0, gfxFast = 0;
function applyGfx(t) {
  if (mobile) return;
  gfxTier = t;
  const g = GFX[t];
  pixelRatio = g.pr;
  setPR(pixelRatio);
  if (gtao) gtao.enabled = g.ao;
  bloom.enabled = g.bloom;
  if (sun.shadow.mapSize.x !== g.shadow) {
    sun.shadow.mapSize.set(g.shadow, g.shadow);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  grass?.setQuality(g.grass);
  balconies?.setQuality(0.6 + g.grass * 0.4);
  trees?.setQuality(g.grass);
  for (const el of $("gfx").querySelectorAll("button")) el.setAttribute("aria-checked", String(el.dataset.gfx === gfxPref));
}
for (const el of $("gfx").querySelectorAll("button")) {
  el.addEventListener("click", () => {
    gfxPref = el.dataset.gfx;
    store.set("gfx", gfxPref);
    gfxSlow = gfxFast = 0;
    applyGfx(gfxPref === "auto" ? (GFX[store.get("gfx.auto")] ? store.get("gfx.auto") : "high") : gfxPref);
  });
}
applyGfx(gfxTier);
// Renk filtresi: Miami (varsayılan) ya da Doğal; ?grade=natural ile de seçilir
let gradePref = GRADES[params.get("grade")] ? params.get("grade") : GRADES[store.get("grade")] ? store.get("grade") : "miami";
function applyGrade(g) {
  gradePref = GRADES[g] ? g : "miami";
  renderer.toneMapping = GRADES[gradePref].tone;
  weather.setPalette(gradePref === "miami" ? SKY_MIAMI : null);
  applyCityPalette(city, gradePref);
  document.body.dataset.grade = gradePref;
  for (const el of $("grade").querySelectorAll("button")) el.setAttribute("aria-checked", String(el.dataset.grade === gradePref));
}
for (const el of $("grade").querySelectorAll("button")) {
  el.addEventListener("click", () => {
    store.set("grade", el.dataset.grade);
    applyGrade(el.dataset.grade);
  });
}
applyGrade(gradePref);
texReady.then(() => applyCityPalette(city, gradePref, { rebase: true })); // ayrıntılı cepheler rengi sıfırlar
/** 2 sn'lik FPS ölçümüyle otomatik kademe */
function autoGfx(fps) {
  if (mobile || gfxPref !== "auto" || mode !== "ride") return;
  gfxSlow = fps < 48 ? gfxSlow + 1 : 0;
  gfxFast = fps > 57 ? gfxFast + 1 : 0;
  const i = TIERS.indexOf(gfxTier);
  if (gfxSlow >= 2 && i > 0) {
    gfxDropped = true;
    store.set("gfx.auto", TIERS[i - 1]);
    applyGfx(TIERS[i - 1]);
    toast("Grafik: " + GFX_NAME[gfxTier], "Akıcılık için otomatik düşürüldü (garajdan değiştirebilirsin)");
    gfxSlow = 0;
  } else if (gfxFast >= 15 && !gfxDropped && i < TIERS.length - 1) {
    store.set("gfx.auto", TIERS[i + 1]);
    applyGfx(TIERS[i + 1]);
    gfxFast = 0;
  }
}
const fx = params.has("nofx") ? null : new Fx(scene, { groundAt: (x, z) => cityMap.groundAt(x, z), sfx, mobile });
// Körfez şubeleri aynı modellerin kopyasıyla kurulur (önce kopyala: kurucu modeli sahneye taşır)
const KS = cityData.korfezShops || {};
const twin = (g, on) => (g && on ? { ...g, scene: g.scene.clone(true) } : null);
const kGltf = { tekel: twin(tekelGltf, KS.tekel), doner: twin(donerGltf, KS.doner), burger: twin(burgerGltf, KS.burger), cigkofte: twin(cigkofteGltf, KS.cigkofte) };
const tekel = new Tekel(scene, cityData.tekel, tekelGltf, sfx, crowd.bubbles, { shadows: !mobile });
const doner = new Doner(scene, cityData.doner, donerGltf, sfx, crowd.bubbles, { shadows: !mobile });
const burger = new FoodShop(scene, cityData.burger, burgerGltf, sfx, crowd.bubbles, { shadows: !mobile, kind: "burger" });
const cigkofte = new FoodShop(scene, cityData.cigkofte, cigkofteGltf, sfx, crowd.bubbles, { shadows: !mobile, kind: "cigkofte" });
const branches = {
  tekel: new Tekel(scene, KS.tekel, kGltf.tekel, sfx, crowd.bubbles, { shadows: !mobile }),
  doner: new Doner(scene, KS.doner, kGltf.doner, sfx, crowd.bubbles, { shadows: !mobile }),
  burger: new FoodShop(scene, KS.burger, kGltf.burger, sfx, crowd.bubbles, { shadows: !mobile, kind: "burger" }),
  cigkofte: new FoodShop(scene, KS.cigkofte, kGltf.cigkofte, sfx, crowd.bubbles, { shadows: !mobile, kind: "cigkofte" }),
};
// İki kentte de cepheleri bırak, uzaktan seçilemeyen eşya ve karakterleri gizle.
const shopDetails = [];
for (const shop of [tekel, doner, burger, cigkofte, ...Object.values(branches)]) {
  if (!shop.obj) continue;
  const parts = [];
  shop.obj.traverse(o => {
    if (/_Props$/.test(o.name) || ["Panter", "Usta", "Mavis", "Doner_Spit"].includes(o.name)) parts.push(o);
  });
  shopDetails.push({ root: shop.obj, parts });
}
function updateShopDetails() {
  const range = mobile ? 110 : 170;
  for (const { root, parts } of shopDetails) {
    const near = camera.position.distanceToSquared(root.position) < range * range;
    for (const part of parts) part.visible = near;
  }
}

const rally = new Rally(scene, cityData.rally, rallyGltf, sfx, crowd.bubbles, { shadows: !mobile });
// Hız kamerası (bulvar): ceza + maganda puanı
addHighway((cityData.ribbons || []).find((r) => r.name === "Körfez Yolu"));
const radar = new Radar(scene, (x, z) => cityMap.groundAt(x, z), { shadows: !mobile });
let magandaPts = Number(store.get("maganda", 0)) || 0;
function renderMaganda(pop = false) {
  const el = $("maganda-pts");
  if (!el) return;
  el.hidden = magandaPts <= 0;
  document.body.classList.toggle("mag", magandaPts > 0); // kazanç/kayıp etiketi maganda satırının altına iner
  el.textContent = `Maganda ★ ${magandaPts}`;
  if (pop) { el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }
}
renderMaganda();
function radarCatch(kmh, R = radar.last.R) {
  const t = ticket(kmh, R.limit);
  if (!t) { toast(`Radar · ${kmh} km/s`, `${R.name} · sınır ${R.limit}, temiz geçtin`); return null; }
  radar.shoot();
  sfx.cameraFlash?.();
  const fl = $("radar-flash");
  fl.classList.remove("on"); void fl.offsetWidth; fl.classList.add("on");
  const paid = Math.min(money, t.fine);
  addMoney(-paid, "Radar cezası");
  magandaPts += t.pts;
  store.set("maganda", magandaPts);
  renderMaganda(true);
  toast(`📸 Radara yakalandın! ${kmh} km/s`, `${R.name} (${R.limit}) · Ceza −${paid} ₺ · Maganda +${t.pts} (toplam ${magandaPts})`);
  buzz([30, 40, 30]);
  // 25 km/s'den fazla aşım ekip çağırır (60+ aşımda iki yıldız)
  if (t.over >= 25) setTimeout(() => wanted(t.over >= 60 ? 2 : 1, `Radar ${kmh} km/s · ekip yolda`), 1400);
  report("radar", { kmh, fine: paid, pts: t.pts, at: R.id });
  return { ...t, paid };
}
const ablaBoard = ablaBoardGltf.scene;
ablaBoard.position.set(ABLA_BOARD.x, ABLA_BOARD.y, ABLA_BOARD.z);
ablaBoard.rotation.y = ABLA_BOARD.yaw;
ablaBoard.traverse((o) => {
  if (!o.isMesh) return;
  o.castShadow = !mobile;
  o.receiveShadow = true;
});
ablaBoard.updateMatrixWorld(true);
ablaBoard.traverse((o) => { o.matrixAutoUpdate = false; });
scene.add(ablaBoard);
for (const b of KOLA_BOARDS) {
  const o = kolaBoardGltf.scene.clone();
  o.position.set(b.x, cityMap.groundAt(b.x, b.z) - 0.05, b.z);
  o.rotation.y = b.yaw;
  o.traverse((m) => { if (m.isMesh) { m.castShadow = !mobile; m.receiveShadow = true; } });
  o.updateMatrixWorld(true);
  o.traverse((m) => { m.matrixAutoUpdate = false; });
  scene.add(o);
}
// ---------- Yaya ezme, kan ve can (PCG'den) ----------
// Adrian Padros, Ablası için canını bile verir.
const GORE = !params.has("nogore");
const blood = new Blood(scene, (x, z) => cityMap.groundAt(x, z), { mobile });
const corpses = []; // {body, ped, t}
const hex = (c) => `#${c.getHexString()}`;
const PLAYER_LOOK = { shirt: "#1d1a24", pants: "#22252c", skin: "#e0b090", hair: "#15100c" };
let hp = 100, hurtAt = -10, dead = null, runOvers = 0, shownHp = -1, goreFrame = 0;
function renderHp(hit = false) {
  const v = Math.ceil(hp);
  const el = $("hp-meter");
  el.hidden = !(mode === "ride" || mode === "walk" || mode === "dead");
  if (v !== shownHp) {
    shownHp = v;
    el.style.setProperty("--hp", `${v}%`);
    el.querySelector("span").textContent = `Can ${v}`;
    el.classList.toggle("low", v <= 30);
  }
  if (hit) { el.classList.remove("hit"); void el.offsetWidth; el.classList.add("hit"); }
}
/** Hasar al: kırmızı kenar, can çubuğu; sıfırda ölürsün */
function hurt(n) {
  if (dead || n <= 0) return;
  hp = Math.max(0, hp - n);
  hurtAt = clock;
  const v = $("hurt");
  v.style.transition = "none";
  v.style.opacity = String(Math.min(0.85, 0.2 + n / 40));
  requestAnimationFrame(() => { v.style.transition = "opacity 1.4s"; v.style.opacity = "0"; });
  buzz([40, 30, 60]);
  renderHp(true);
  if (hp <= 0) die();
}
/** Ölüm: sürerken kaza ragdoll'u, yürürken kendi gövden yere yığılır */
function die() {
  cancelGetUp();
  dead = { t: 0, body: null, from: mode };
  hideFeed();
  hideShopPrompts();
  $("dead").hidden = false;
  $("crash-prompt").hidden = true;
  input.release();
  if (mode === "walk") {
    walk.leave();
    const body = new Body(scene, PLAYER_LOOK, { shadows: !mobile });
    body.pose({ amp: 0.3 });
    body.place(walk.pos.x, cityMap.groundAt(walk.pos.x, walk.pos.z), walk.pos.z, walk.yaw);
    body.toRagdoll({ x: walk.hitV?.[0] || 0, y: 1.5, z: walk.hitV?.[1] || 0 });
    body.render();
    if (GORE) blood.pool(body);
    dead.body = body;
    camYaw = walk.yaw + Math.PI;
    camPos.copy(camera.position);
    mode = "dead";
  } else if (!ragdoll.active && !bike.car) {
    crashRider("wall", new THREE.Vector3(-Math.sin(bike.yaw) * bike.speed, 1, -Math.cos(bike.yaw) * bike.speed));
  } else if (bike.car) engine.suspend(true);
  speak("Ah...", { force: true, rate: 0.8 });
  callAmbulance();
  renderDeadText();
  report("dead", { from: dead.from });
}
function revive() {
  const from = dead.from;
  if (dead.body) {
    blood.forget(dead.body);
    dead.body.dispose(scene);
  }
  dead = null;
  hp = 100;
  $("dead").hidden = true;
  const fade = $("fade");
  fade.classList.remove("flash");
  void fade.offsetWidth;
  fade.classList.add("flash");
  if (hospital) {
    ambulance?.hide(); // seni hastaneye götürdü
    dischargeAtHospital();
    renderHp();
    return;
  }
  ambulance?.leave();
  if (from === "walk") {
    // ambulans motorun yanına bırakır
    mountBike();
  } else {
    if (bike.car) { engine.suspend(bike.wrecked); }
    if (bike.crashed > 0 || ragdoll.active) getUp();
  }
  toast("Ambulans yetişti", "Canın yerine geldi · dikkatli sür");
  renderHp();
}
/** Taburcu: motor hastane avlusunda yola bakar, sen giriş kapısından yürüyerek çıkarsın */
function dischargeAtHospital() {
  const H = hospital;
  cancelGetUp();
  ragdoll.stop();
  getUpBusy = false;
  $("crash-prompt").hidden = true;
  if (bike.car) {
    if (bike.wrecked) { bike.repair(); $("crash-prompt").innerHTML = "Kalk, motora bin <kbd>E</kbd>"; }
    engine.suspend(false);
  }
  if (walk.active) walk.leave();
  const b = H.bike;
  bike.place(b.x, b.z, b.yaw);
  followGround(0);
  renderDamage();
  if (AUTO) { mountBike(); return; } // otopilot testleri yürümez
  mode = "walk";
  input.release();
  engine.mute(true);
  bike.leanNode.rotation.z = bike.quad || bike.car ? 0 : 0.1; // yan sehpa
  setRider(false);
  $("hud").hidden = true;
  $("touch").hidden = true;
  $("wash-prompt").hidden = true;
  walk.enter(null, bike, dirtOf());
  const d = H.door;
  walk.pos.set(d.x, 0, d.z);
  walk.yaw = d.yaw;
  walk.pitch = -0.08;
  toast("Taburcu oldun", mobile ? "Altay Devlet Hastanesi · motorun kapının önünde, yanına git ve Bin'e dokun"
    : "Altay Devlet Hastanesi · motorun kapının önünde, yanına git ve E ile bin");
  report("discharged", { x: b.x, z: b.z });
}
/** Yayayı ez: ragdoll olur, savrulur, kan fışkırır */
function runOver(ped, vx, vz, speed) {
  crowd.knockDown(ped);
  const gy = cityMap.groundAt(ped.x, ped.z);
  const body = new Body(scene, { shirt: hex(ped.shirt), pants: hex(ped.skirt ? ped.skin : ped.pants), skin: hex(ped.skin), hair: hex(ped.hair) }, { shadows: !mobile });
  body.pose({ phase: ped.phase, amp: 1, panic: 0.6, t: clock });
  body.place(ped.x, gy, ped.z, ped.yaw);
  const k = bike.car ? 1.0 : 0.85;
  body.toRagdoll({ x: vx * k, y: 1.6 + speed * 0.2, z: vz * k });
  const dir = new THREE.Vector3(vx, speed * 0.35, vz).normalize();
  body.impulse(J.pelvis, dir, speed * 0.35);
  body.impulse(J.head, new THREE.Vector3(-dir.x, 0.6, -dir.z).normalize(), speed * 0.15);
  body.render();
  corpses.push({ body, ped, t: 0 });
  if (GORE) {
    const pel = body.joint(J.pelvis);
    blood.burst(pel.x, pel.y + 0.2, pel.z, dir, Math.round(12 + speed * 1.4), 0.6 + speed / 20);
    blood.pool(body);
  }
  // en eski cesetler kaldırılır
  while (corpses.length > (mobile ? 6 : 12)) removeCorpse(corpses[0]);
  engine.thump(0.8);
  sfx.carCrash?.(0.25 + Math.min(0.5, speed / 40));
  buzz([50, 30, 50]);
  kick = Math.max(kick, 0.8 + speed / 25);
  crowd.scare(ped.x, ped.z);
  runOvers++;
  if (runOvers === 5) setTimeout(() => playCutscene("aglama"), 2600);
  wanted(1, "Yaya ezdin, polis peşinde");
  toast(runOvers === 1 ? "Yaya ezdin!" : `${runOvers}. yaya!`, bike.car ? "Maganda!" : "Yavaşla, kendin de uçarsın");
  report("runover", { v: +speed.toFixed(1), n: runOvers });
}
function removeCorpse(c) {
  blood.forget(c.body);
  c.body.dispose(scene);
  corpses.splice(corpses.indexOf(c), 1);
  const P = mode === "walk" ? walk.pos : bike.object.position;
  crowd.revive(c.ped, P.x, P.z);
}
/** Sürerken önündeki yayaları yokla */
function checkRunOver() {
  if (bike.crashed > 0 || bike.speed < 3) return;
  const p = bike.object.position;
  const fx_ = -Math.sin(bike.yaw), fz_ = -Math.cos(bike.yaw);
  const sp = bike.speed * bike.dir;
  for (const o of bike.car ? [1.7, 0.4, -1.2] : [0.6]) {
    const ped = crowd.hitTest(p.x + fx_ * o * Math.sign(sp || 1), p.z + fz_ * o * Math.sign(sp || 1), bike.car ? 1.15 : 0.75);
    if (!ped) continue;
    runOver(ped, fx_ * sp, fz_ * sp, bike.speed);
    bike.speed *= bike.car ? 0.9 : 0.75;
    if (bike.car) { bike.damage = Math.min(99, bike.damage + 2); renderDamage(true); }
    else {
      hurt(4 + bike.speed * 0.3);
      // hızlı motorla yayaya çarpmak sürücüyü de fırlatır
      if (bike.speed > 10 && Math.random() < 0.4 && !params.has("nocrash") && !dead) {
        crashRider("ped", new THREE.Vector3(fx_ * sp, 0, fz_ * sp));
        toast("Yayaya çarpıp uçtun", "Kalkıp motora bin");
      }
    }
    return;
  }
}
/** Yürürken trafikteki araç çarparsa */
let walkHitAt = -10, policeHitAt = -10;
function checkWalkerHit() {
  const c = traffic.collide(walk.pos.x, walk.pos.z, 0.35);
  if (!c) return;
  const v = Math.hypot(c.car[0], c.car[1]);
  walk.pos.x = c.x + c.nx * 0.2;
  walk.pos.z = c.z + c.nz * 0.2;
  if (v < 3 || clock - walkHitAt < 0.8) return;
  walkHitAt = clock;
  walk.hitV = [c.car[0] * 0.9 + c.nx * 2, c.car[1] * 0.9 + c.nz * 2];
  if (GORE) blood.burst(walk.pos.x, (walk.gy ?? 0) + 1.0, walk.pos.z, new THREE.Vector3(c.nx, 0.5, c.nz).normalize(), Math.round(8 + v), 0.8);
  engine.thump(0.8);
  sfx.carCrash?.(0.4);
  toast("Araba çarptı!", "Karşıdan karşıya geçerken bak");
  hurt(v * 6);
}
/** Cesetler, kan, canın yenilenmesi, ölüm sayacı */
function updateGore(dt) {
  for (const c of [...corpses]) {
    c.t += dt;
    c.body.step(dt, cityMap);
    if (!c.body.sleeping || c.t < 0.1) c.body.render();
    const pel = c.body.joint(J.pelvis);
    const P = camera.position;
    if (c.t > 90 || (c.t > 25 && Math.hypot(pel.x - P.x, pel.z - P.z) > 90)) removeCorpse(c);
  }
  blood.update(dt);
  if (dead) {
    dead.t += dt;
    if (dead.body) { dead.body.step(dt, cityMap); dead.body.render(); }
    if (!ambulance?.active && dead.t > 1.5 && !dead.called) { dead.called = true; callAmbulance(); }
    if (ambulance?.arrived) {
      dead.at ??= dead.t;
      if (dead.t - dead.at > 1.4 && dead.t > 3.6) ambulanceArrived();
    } else if (dead.t > (ambulance?.active ? 40 : 3.6)) revive(); // takıldıysa ya da ambulans yüklenmediyse
    if ((goreFrame & 15) === 0) renderDeadText();
  } else if (hp < 100 && clock - hurtAt > 6) {
    hp = Math.min(100, hp + dt * 5);
  }
  if ((goreFrame++ & 7) === 0 || dead) renderHp();
  const dp = updatePolice(dt);
  if (ambulance || police) {
    const d = ambulance ? ambulance.update(dt, camera.position) : Infinity;
    // tek siren sesi: en yakındaki; polis yakında "yelp" (hızlı) çalar
    if (dp < d) sfx.siren(dp, dp < 60 ? 2 : 1);
    else sfx.siren(d, ambulance?.state === "coming" && ambulance.remaining < 50 ? 2 : 1);
  }
}
function renderDeadText() {
  if (!dead) return;
  const el = $("dead").querySelector("small");
  const a = ambulance?.active ? ambulance : null;
  el.textContent = !a ? "Ambulans geliyor…" : a.arrived ? "112 ekibi yanında" : `112 ambulansı geliyor · ${Math.round(a.remaining)} m`;
}
let honk = false, hornCool = 0, hudFrame = 0;
function playerHorn() {
  if (hornCool > 0 || (mode !== "ride" && mode !== "walk")) return;
  hornCool = 0.5;
  honk = true;
  sfx.horn(0, { player: true });
  net.horn();
}
const tmpListener = new THREE.Vector3();
/** Yayalar, böcek, korna ve bas: oyuncu (motor ya da yürüyen) konumuna göre */
function updateLife(dt) {
  const who = mode === "walk" ? { x: walk.pos.x, z: walk.pos.z, speed: 0 }
    : { x: bike.object.position.x, z: bike.object.position.z, speed: bike.speed };
  const live = mode === "ride" || mode === "walk";
  crowd.update(dt, live ? who : null, honk);
  roach.update(dt, who, honk, live); // garajda da motordan kaçar, ama konuşmaz
  animals.update(dt, live ? who : null, honk);
  tekel.update(dt, live ? who : null, honk);
  doner.update(dt, live ? who : null, honk);
  burger.update(dt, live ? who : null, honk);
  cigkofte.update(dt, live ? who : null, honk);
  for (const b of Object.values(branches)) if (b.obj) b.update(dt, live ? who : null, honk);
  rally.update(dt, live ? who : null, honk);
  const rk = radar.update(dt, mode === "ride" && !bike.crashed && !AUTO ? bike : null);
  if (rk !== null) radarCatch(rk);
  updateRadarWarn();
  const cp = checkpoints?.update(dt, mode === "ride" && !bike.crashed && !AUTO && !dead ? playerState() : null);
  if (cp && !police?.active) {
    wanted(1, `${cp.name} · ${cp.kmh} km/s`);
    sfx.megaphone?.(0);
  }
  honk = false;
  hornCool -= dt;
  if (tipsy > 0) {
    tipsy = Math.max(0, tipsy - dt);
    const fxEl = $("tipsy-fx");
    fxEl.style.opacity = live ? (Math.min(1, tipsy / 10) * (0.55 + 0.25 * Math.sin(clock * 1.7))).toFixed(3) : "0";
    if (tipsy === 0) { fxEl.style.opacity = "0"; if (live) toast("Ayıldın", "Kafa yerine geldi"); updateMissionUi(); }
  }
  const L = tmpListener.copy(camera.position);
  for (const e of traffic.events) if (live) sfx.horn(Math.hypot(e.x - L.x, e.z - L.z), { maganda: e.maganda });
  let dm = Infinity;
  if (live) for (const c of traffic.cars) if (c.maganda) dm = Math.min(dm, Math.hypot(c.x - L.x, c.z - L.z));
  sfx.bass(dm);
}
const pilot = new Autopilot(track, traffic);
const minimap = new Minimap($("minimap"), track, cityMap);

// ---------- İlgi noktaları (yıkama, seyir): dünyadaki işaretler, büyük harita ----------
function iconTexture(P, target) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  poiIcon(c.getContext("2d"), P, 64, 64, 54, target);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const POIS = makePois(cityMap);
const pinMats = {};
for (const kind of new Set(["wash", "view", "shop", "doner", "burger", "cigkofte", "statue", "offroad", "rally", "village", "hill", "hospital", ...POIS.map((P) => P.kind)])) {
  const P = { kind };
  pinMats[kind] = new THREE.SpriteMaterial({ map: iconTexture(P, false), sizeAttenuation: false, depthWrite: false });
  pinMats[kind + "T"] = new THREE.SpriteMaterial({ map: iconTexture(P, true), sizeAttenuation: false, depthWrite: false });
}
onShopLogo(() => {
  pinMats.shop.map = iconTexture({ kind: "shop" }, false);
  pinMats.shop.needsUpdate = true;
  pinMats.shopT.map = iconTexture({ kind: "shop" }, true);
  pinMats.shopT.needsUpdate = true;
});
const pins = POIS.map((P) => {
  const sp = new THREE.Sprite(pinMats[P.kind]);
  sp.position.set(P.center[0], (P.y || 0) + (P.kind === "wash" ? 6.2 : P.kind === "shop" || P.kind === "doner" || P.kind === "burger" || P.kind === "cigkofte" ? 6.8 : P.kind === "statue" ? 9 : P.kind === "rally" ? 7.2 : P.kind === "hospital" ? 16 : P.kind === "offroad" ? 7 : P.kind === "mosque" ? 30 : P.kind === "fener" ? 34 : P.kind === "kasaba" ? 14 : 5), P.center[1]);
  sp.scale.setScalar(0.045);
  sp.renderOrder = 5;
  scene.add(sp);
  return sp;
});
let poiTarget = null, lastPoi = null, activeRoute = null;
const nav = new Navigator(cityMap);
// 112 ambulansı: başlangıcı yavaşlatmasın diye arkadan yüklenir; bayılınca gelir
let ambulance = null, ambCutSeen = false;
const hospital = cityData.hospital && hospitalGltf ? new Hospital(scene, cityData.hospital, hospitalGltf, cityMap, { shadows: !mobile }) : null;
load("./assets/ambulance.glb?v=20261219").then((g) => {
  hospital?.addAmbulances(g.scene); // önce kopyala: oyun ambulansı ışık malzemelerini değiştirir
  ambulance = new Ambulance(scene, g, nav, cityMap, { shadows: !mobile });
}).catch((e) => console.error(e));
// Polis kovalamacası (blender/police.py): radar, yaya ezme ya da ekibe çarpma aranma yıldızı yakar
let police = null, checkpoints = null;
if (!params.has("nopolice")) load("./assets/police.glb?v=20261217").then((g) => {
  checkpoints = new Checkpoints(scene, (x, z) => cityMap.groundAt(x, z), g, { shadows: !mobile }); // önce kopyala
  police = new Police(scene, g, nav, cityMap, { shadows: !mobile });
}).catch((e) => console.error(e));
/** Radar uyarısı (belirteç): önde 170 m içinde radar varsa HUD'da kamera + sınır */
let radarWarnShown = "";
function updateRadarWarn() {
  const el = $("radar-warn");
  if (!el) return;
  const a = mode === "ride" && !dead && !AUTO ? radar.ahead(bike.object.position.x, bike.object.position.z, bike.yaw) : null;
  const txt = a ? `${a.R.limit}|${Math.round(a.dist / 10) * 10}` : "";
  if (txt === radarWarnShown) return;
  radarWarnShown = txt;
  el.hidden = !a;
  if (!a) return;
  el.querySelector("b").textContent = a.R.limit;
  el.querySelector("small").textContent = `${Math.round(a.dist / 10) * 10} m`;
  el.classList.toggle("over", bike.speed * 3.6 > a.R.limit);
}
function playerState() {
  const riding = mode === "ride";
  const P = riding ? bike.object.position : walk.pos;
  return {
    x: P.x, z: P.z, yaw: riding ? bike.yaw : walk.yaw ?? 0, speed: riding ? bike.speed : 0,
    down: riding ? bike.crashed > 0 || bike.speed < 2 : true,
    present: (riding || mode === "walk") && !dead,
  };
}
/** Aranma yıldızını yak (level en az, aktifse +1) */
function wanted(level, why) {
  if (!police || AUTO || dead || (mode !== "ride" && mode !== "walk")) return;
  const was = police.stars;
  const st = police.raise(level, playerState());
  if (st === was) return;
  renderWanted(true);
  toast(was ? `🚨 Aranma ${"★".repeat(st)}` : "🚨 Polis peşinde!", why || "Ekipleri atlat ya da kenara çek");
  sfx.megaphone?.(0);
  report("wanted", { stars: st, why });
}
let wantedShown = "";
function renderWanted(pop = false) {
  const el = $("wanted");
  if (!el) return;
  const on = !!police?.active;
  if (el.hidden !== !on) el.hidden = !on;
  document.body.classList.toggle("chase", on);
  if (!on) { wantedShown = ""; return; }
  const st = "★".repeat(police.stars) + "☆".repeat(3 - police.stars);
  const esc = Math.min(99, Math.round((100 * police.escape) / police.escapeNeed));
  const txt = police.bust > 0.3 ? `🚨 ${st} · YAKALANIYORSUN` : esc > 0 ? `🚨 ${st} · Kaçış %${esc}` : `🚨 ${st} · Aranıyorsun`;
  if (txt !== wantedShown) { el.textContent = txt; wantedShown = txt; }
  el.classList.toggle("bust", police.bust > 0.3);
  if (pop) { el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }
}
function updatePolice(dt) {
  if (!police) return Infinity;
  if (dead && police.active) { police.clear(); renderWanted(); }
  const r = police.update(dt, playerState(), camera.position);
  if (r.busted) {
    const fine = Math.min(money, 150 * r.busted + 50);
    if (fine > 0) addMoney(-fine, "Polis cezası");
    const lost = Math.min(magandaPts, r.busted);
    magandaPts -= lost;
    store.set("maganda", magandaPts);
    renderMaganda(true);
    toast("🚔 Yakalandın!", `Ceza −${fine} ₺${lost ? ` · Maganda puanı −${lost}` : ""}`);
    crowd.bubbles.say("Ehliyet, ruhsat!", playerState(), 2.6, "#7fb2ff", 3);
    speak("Ehliyet, ruhsat lütfen!", { force: true, female: false, role: "police" });
    buzz([80, 60, 80]);
    report("busted", { stars: r.busted, fine });
  } else if (r.escaped) {
    const pts = 2 * r.escaped;
    magandaPts += pts;
    store.set("maganda", magandaPts);
    renderMaganda(true);
    toast("😎 Polisi ektin!", `Maganda puanı +${pts} (toplam ${magandaPts})`);
    report("escaped", { stars: r.escaped });
  }
  if (r.line && r.linePos) {
    crowd.bubbles.say(r.line, r.linePos, 3.2, "#7fb2ff", 2.6);
    const pd = Math.hypot(r.linePos.x - camera.position.x, r.linePos.z - camera.position.z);
    if (!speak(r.line, { female: false, d: pd * 0.7, rate: 1.04, role: "police" })) sfx.megaphone?.(pd);
  }
  if ((goreFrame & 7) === 0 || r.busted || r.escaped) renderWanted();
  return r.siren;
}
function callAmbulance() {
  if (!ambulance || !dead) return;
  const p = dead.from === "walk" ? walk.pos : ragdoll.active ? ragdoll.hips : bike.object.position;
  ambulance.call(p.x, p.z);
}
/** Ambulans geldi: ilk bayılışta ara sahne (sedyeyle alınırsın), sonra doğrudan canlanırsın */
function ambulanceArrived() {
  if (!dead) return;
  if (dead.cut) { if (!cut && !cutBusy && mode !== "cutscene") revive(); return; } // ara sahne yarıda kesildiyse
  if (params.has("ambcut") || (!ambCutSeen && !params.has("nocut") && !AUTO)) {
    dead.cut = true;
    ambCutSeen = true;
    playCutscene("ambulans");
  } else revive();
}
const bigMap = new BigMap($("map"), cityMap, track, {
  nav,
  onTarget(P) {
    poiTarget = P;
    activeRoute = null;
    // küçük harita kendi listesindeki aynı noktayı bilsin (görev noktaları dâhil)
    minimap.target = P ? minimap.pois.find((q) => q.kind === P.kind && q.id === P.id) || P : null;
    pins.forEach((sp, i) => (sp.material = POIS[i].kind === P?.kind && POIS[i].id === P?.id
      ? pinMats[POIS[i].kind + "T"] : pinMats[POIS[i].kind]));
  },
});
const missions = new Missions(scene, cityMap, store, {
  sfx,
  tekel,
  doner,
  burger,
  cigkofte,
  branches,
  toast,
  onTarget: (P) => bigMap.setTarget(P),
});
function openMap() {
  if (mode !== "ride") return;
  mode = "map";
  hideShopPrompts();
  input.release();
  engine.suspend(true);
  const p = bike.object.position;
  bigMap.open(p.x, p.z, bike.yaw);
}
function closeMap() {
  if (mode !== "map") return;
  bigMap.close();
  mode = "ride";
  engine.suspend(false);
}
$("map-open").addEventListener("click", openMap);
$("minimap").addEventListener("click", openMap);
$("map-close").addEventListener("click", closeMap);
$("map-nearest").addEventListener("click", () => {
  const p = bike.object.position;
  bigMap.setTarget(bigMap.nearest(p.x, p.z, "wash"));
});
$("map-view").addEventListener("click", () => {
  const p = bike.object.position;
  bigMap.setTarget(bigMap.nearest(p.x, p.z, "view"));
});
$("map-clear").addEventListener("click", () => bigMap.setTarget(null));
const inRect = (r, x, z, pad = 0) => x > r[0] - pad && x < r[2] + pad && z > r[1] - pad && z < r[3] + pad;
/** Bir noktaya girince: hedefse varış, değilse adı. Yıkama yerinde inme çağrısı. */
function checkPois() {
  const p = bike.object.position;
  const P = POIS.find((q) => inRect(q.rect, p.x, p.z));
  if (P && P !== lastPoi) {
    const hit = poiTarget && poiTarget.kind === P.kind && poiTarget.id === P.id && !missions.delivery && !missions.hill;
    if (hit) bigMap.setTarget(null);
    if (P.kind === "wash") toast(P.name, hit ? "Vardın. Dur ve motordan in" : "Motor yıkama");
    else if (P.kind === "shop") toast(P.name, hit ? "Vardın! Dur, menü ve görevler için G" : "Tekel bayii · 7/24");
    else if (P.kind === "doner") toast(P.name, hit ? "Vardın! Dur, menü ve görevler için G" : "Döner · ayran · 7/24");
    else if (P.kind === "burger") toast(P.name, hit ? "Vardın! Dur, menü ve görevler için G" : "Izgara burger · patates · 7/24");
    else if (P.kind === "cigkofte") toast(P.name, hit ? "Vardın! Dur, menü ve görevler için G" : "Dürüm çiğköfte · şalgam");
    else if (P.kind === "statue") toast(P.name, hit ? "Vardın. Altay'ın kalbi" : "Şehir meydanı");
    else if (P.kind === "offroad") toast(P.name, hit ? "Vardın. Yol dışına çık, tepelere tırman" : "Yol dışı serbest, ATV'ye uygun");
    else if (P.kind === "rally") toast(P.name, hit ? "Vardın! Başkan Adrian kürsüde" : "Başkan Adrian konuşuyor");
    else if (P.kind === "hospital") toast(P.name, hit ? "Vardın! Acil servis saçağın sağında" : "Acil servis · 7/24 · 112");
    else if (P.kind === "village") toast(P.name, hit ? "Vardın. Köy meydanı" : "Altay köyü");
    else if (P.kind === "kasaba") toast(P.name, hit ? "Vardın. Saat kulesinin önü" : P.sub);
    else if (P.kind === "mosque") toast(P.name, hit ? "Vardın. Avluya yan kapılardan girilir" : P.sub);
    else if (P.kind === "fener") toast(P.name, hit ? "Vardın. Gece ışığı koyu tarar" : P.sub);
    else if (P.kind === "beach") toast(P.name, hit ? "Vardın. İskeleye motorla çıkabilirsin" : P.sub);
    else if (P.kind === "hill") toast(P.name, "Tepe Yolu başlangıcı · Geçersen kronometre başlar");
    else toast(P.name, hit ? "Vardın. Manzaranın tadını çıkar" : "Seyir terası");
  }
  lastPoi = P || null;
  const canWash = P && P.kind === "wash" && bike.speed < 1.5 && !bike.crashed;
  $("wash-prompt").hidden = !canWash;
  return canWash ? P : null;
}

// ---------- Kedi besleme ve Başkan'ın ödülü ----------
// Adrian Padros, Ablası için canını bile verir.
const CAT_GOAL = 10;
let catsFed = Number(store.get("cats.fed", 0)) || 0;
let feedTarget = null;
function renderCatMeter(pop = false) {
  const m = $("cat-meter");
  m.hidden = catsFed === 0;
  m.querySelector("b").textContent = catsFed;
  m.querySelector("small").textContent = catsFed < CAT_GOAL ? `/${CAT_GOAL}` : "";
  if (pop) { m.classList.remove("pop"); void m.offsetWidth; m.classList.add("pop"); }
}
renderCatMeter();
/** Yakında aç kedi varsa besleme çağrısı (motor dururken ya da yürürken) */
function checkCats() {
  const live = mode === "walk" || (mode === "ride" && bike.speed < 1.2 && !bike.crashed);
  const at = mode === "walk" ? walk.pos : bike.object.position;
  feedTarget = live ? animals.hungryCat(at.x, at.z, mode === "walk" ? 2.8 : 4) : null;
  $("feed-prompt").hidden = !feedTarget;
  $("feed-touch").hidden = !feedTarget;
}
function hideFeed() {
  feedTarget = null;
  $("feed-prompt").hidden = $("feed-touch").hidden = true;
}
function feedCat() {
  if (!feedTarget) return;
  animals.feed(feedTarget);
  feedTarget = null;
  $("feed-prompt").hidden = true;
  $("feed-touch").hidden = true;
  catsFed++;
  store.set("cats.fed", catsFed);
  renderCatMeter(true);
  report("feed", { n: catsFed });
  if (catsFed >= CAT_GOAL && !store.get("unlock.impala")) {
    toast("10 kedi doydu!", "Başkan Adrian seni heykelin başında bekliyor");
    setTimeout(() => playCutscene(), 1800);
  } else if (catsFed < CAT_GOAL) toast(`Kedi doydu (${catsFed}/${CAT_GOAL})`, catsFed === 1 ? "Altay'da 10 kedi doyur, Başkan'ın sürprizi var" : "Mırrr...");
  else toast("Kedi doydu", `Bugüne kadar ${catsFed} kedi`);
}
$("feed-prompt").addEventListener("click", feedCat);
$("feed-touch").addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); feedCat(); });

// ---------- Ekonomi (₺), Tekel alışverişi & Mini Şehir Görevleri + Navigasyon ----------
let money = Number(store.get("money", 150));
if (!Number.isFinite(money) || money < 0) money = 150;
let earnTimer = 0, lastDriftPay = -10;
function renderMoney(pop = false) {
  const el = $("money-meter");
  const show = (mode === "ride" || mode === "walk") && !dead;
  el.hidden = !show;
  const txt = `${Math.round(money)} ₺`;
  el.querySelector("b").textContent = txt;
  const gm = $("garage-money");
  if (gm) gm.querySelector("b").textContent = txt;
  if (pop) { el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }
}
function showEarn(delta, label = "") {
  if (!delta) return;
  const ep = $("earn-pop");
  if (!ep) return;
  const v = Math.round(Math.abs(delta)), sign = delta > 0 ? "+" : "−";
  ep.textContent = label ? `${sign}${v} ₺ · ${label}` : `${sign}${v} ₺`;
  ep.classList.toggle("loss", delta < 0);
  ep.classList.add("show");
  earnTimer = 2.2;
}
/** Para kaybı: cüzdan kırmızı titrer, altında kırmızı "−X ₺ · neden" etiketi */
function showLoss(delta, label) {
  for (const id of ["money-meter", "garage-money"]) {
    const el = $(id);
    if (!el) continue;
    el.classList.remove("pop", "loss"); void el.offsetWidth; el.classList.add("loss");
  }
  if (mode === "ride" || mode === "walk") showEarn(delta, label);
}
function flashEds() {
  const f = $("eds-flash");
  if (!f) return;
  f.style.transition = "none";
  f.style.opacity = "0.52";
  requestAnimationFrame(() => { f.style.transition = "opacity 0.45s"; f.style.opacity = "0"; });
}
function addMoney(delta, label = "") {
  const before = money;
  money = Math.max(0, Math.round(money + delta));
  store.set("money", money);
  renderMoney(delta > 0);
  if (delta > 0 && label && (mode === "ride" || mode === "walk")) showEarn(delta, label);
  if (money < before) showLoss(money - before, label);
}
// Dükkânlar: Kara Panter Tekel, Maviş Döner, Kırmızı Hamburger, Urfa Çiğköfte. Yakındayken G (ya da dokunmatik düğme) paneli açar.
const SHOPS = {
  tekel: { id: "tekel", name: "Kara Panter Tekel", sub: "Tekel bayii · 7/24 · Kara Panter", accent: "#f2ae2e", menu: TEKEL_MENU, npc: tekel },
  doner: { id: "doner", name: "Maviş Döner", sub: "Odun közünde yaprak döner · ayran", accent: "#5aa9ff", menu: DONER_MENU, npc: doner, icon: "🌯", short: "Döner" },
  burger: { id: "burger", name: "Kırmızı Hamburger", sub: "Izgara burger · çıtır patates · 7/24", accent: "#ff5a4e", menu: BURGER_MENU, npc: burger, icon: "🍔", short: "Burger" },
  cigkofte: { id: "cigkofte", name: "Urfa Çiğköfte", sub: "Urfalı abiden dürüm çiğköfte · acılı şalgam", accent: "#ff9a3c", menu: CIGKOFTE_MENU, npc: cigkofte, icon: "🥙", short: "Çiğköfte" },
};
SHOPS.tekel.icon = "🍺";
SHOPS.tekel.short = "Tekel";
// Körfez şubeleri: aynı ad ve menü, Körfez'e özgü görev listesi
for (const [k, npc] of Object.entries(branches)) {
  if (!npc.obj) continue;
  SHOPS[`k_${k}`] = { ...SHOPS[k], id: `k_${k}`, npc, sub: `${SHOPS[k].sub} · Körfez şubesi` };
}
for (const S of Object.values(SHOPS)) {
  S.jobs = () => missions.offers[S.id];
  S.active = () => missions.delivery;
}
let tipsy = 0; // çakırkeyif (sn): direksiyon sallanır, ekran kenarı bulanıklaşır
let nearShop = null, lastShopLabel = "";
const shopPanel = new ShopPanel($("shop-panel"), {
  onBuy: (it) => buyItem(it),
  onJob: (j) => takeJob(j),
  onCancelJob: () => { missions.cancelDelivery("Dükkâna uğrayıp yeniden alabilirsin"); updateMissionUi(); shopPanel.render(); },
  onClose: () => updateMissionUi(),
});
function hideShopPrompts() {
  shopPanel.close();
  $("shop-prompt").hidden = true;
  $("shop-touch").hidden = true;
  $("energy-meter").hidden = true;
  $("tipsy-meter").hidden = true;
  $("mission-hud").hidden = true;
  $("nav-hud").hidden = true;
  $("money-meter").hidden = true;
  $("radar-warn").hidden = true;
  radarWarnShown = "";
  $("earn-pop")?.classList.remove("show");
  earnTimer = 0;
}
function activeActor() {
  if (mode === "walk") return { x: walk.pos.x, z: walk.pos.z, yaw: walk.yaw, speed: 0 };
  if (mode === "ride" && bike) return { x: bike.object.position.x, z: bike.object.position.z, yaw: bike.yaw, speed: bike.speed };
  return null;
}
function shopAt(who) {
  if (!who) return null;
  for (const S of Object.values(SHOPS)) if (S.npc.canShop(who)) return S;
  return null;
}
function canAct() {
  const who = activeActor();
  return who && !dead && !(mode === "ride" && bike.crashed) ? who : null;
}
function openShop(id = null, tab = "menu") {
  const who = canAct();
  const S = id ? SHOPS[id] : shopAt(who);
  if (!S || !who || (!id && !S.npc.canShop(who))) return false;
  if (document.pointerLockElement) document.exitPointerLock?.();
  input.release();
  shopPanel.show(S, money, tab);
  updateMissionUi();
  return true;
}
/** Ürün al: can, enerji, ayılma, çakırkeyif */
function buyItem(it, shopId = null) {
  const S = shopId ? SHOPS[shopId] : shopPanel.shop || shopAt(activeActor());
  if (!S || !canAct()) return false;
  const res = S.npc.buy(it, money);
  if (!res) return false;
  if (res.denied) {
    toast("Para yetersiz", `${it.name} ${it.price} ₺ · Bir görev al, para kazan`);
    shopPanel.setTab("jobs");
    return false;
  }
  addMoney(-it.price, it.name);
  if (it.hp) { hp = Math.min(100, hp + it.hp); renderHp(); }
  if (it.boost && bike) bike.energyBoost = Math.max(bike.energyBoost || 0, it.boost);
  if (it.sober && tipsy > 0) { tipsy = 0; toast("Ayıldın", "Kafa yerine geldi"); }
  if (it.tipsy) tipsy = Math.min(90, tipsy + it.tipsy);
  if (!it.sober || !tipsy) toast(`${it.icon} ${it.name} (-${it.price} ₺)`, `${effectText(it)} · Kalan ${money} ₺`);
  shopPanel.setMoney(money);
  updateMissionUi();
  return true;
}
function takeJob(j) {
  if (missions.delivery || !canAct()) return false;
  missions.startJob(j);
  updateMissionUi();
  return true;
}
/** Eski kısayollar (testler ve B tuşu): Tekel'den ilk ürünü al / kurye görevini aç-kapa */
function buyTekel(it = TEKEL_MENU[0]) { return tekel.canShop(activeActor()) ? buyItem(it, "tekel") : false; }
function toggleCourier() {
  if (missions.delivery) {
    missions.cancelDelivery("Dükkâna uğrayıp yeniden alabilirsin");
    updateMissionUi();
    return true;
  }
  return openShop(null, "jobs");
}
let routeFrame = 0;
function updateNav(who) {
  if (!poiTarget || !who || dead || !(mode === "ride" || mode === "walk")) {
    activeRoute = null;
    $("nav-hud").hidden = true;
    return;
  }
  if (!activeRoute || (routeFrame++ % 4 === 0)) {
    activeRoute = nav.route(who.x, who.z, poiTarget.center[0], poiTarget.center[1], who.yaw);
  } else {
    // Yön oku açısı her karede akıcı güncellensin
    const wp = activeRoute.wp || poiTarget.center;
    const dx = wp[0] - who.x, dz = wp[1] - who.z;
    const cs = Math.cos(who.yaw), sn = Math.sin(who.yaw);
    activeRoute.relAngle = Math.atan2(dx * cs - dz * sn, dx * (-sn) + dz * (-cs));
  }
  const nh = $("nav-hud");
  nh.hidden = false;
  $("nav-arrow").style.setProperty("--nav-deg", `${((activeRoute.relAngle * 180) / Math.PI).toFixed(1)}deg`);
  $("nav-hint").textContent = activeRoute.hint;
  const distStr = activeRoute.dist < 1000 ? `${Math.round(activeRoute.dist / 10) * 10} m` : `${(activeRoute.dist / 1000).toFixed(1).replace(".", ",")} km`;
  $("nav-dist").textContent = `${poiTarget.name} · ${distStr}`;
}
function updateMissionUi() {
  const who = activeActor();
  const live = !!who && !dead && (mode === "walk" || (mode === "ride" && !bike.crashed));
  renderMoney();
  nearShop = live ? shopAt(who) : null;
  if (shopPanel.open && (!nearShop || nearShop !== shopPanel.shop)) shopPanel.close();
  const showPrompt = !!nearShop && !shopPanel.open;
  $("shop-prompt").hidden = !showPrompt;
  $("shop-touch").hidden = !showPrompt;
  if (showPrompt) {
    const sl = `${nearShop.id}|${missions.delivery ? 1 : 0}`;
    if (sl !== lastShopLabel) {
      lastShopLabel = sl;
      $("shop-prompt").style.setProperty("--shop-accent", nearShop.accent);
      $("shop-touch").style.setProperty("--shop-accent", nearShop.accent);
      $("shop-prompt").innerHTML = `<b>${nearShop.name}</b><span>Menü ve görevler</span><kbd>G</kbd>`;
      $("shop-touch").innerHTML = `<span aria-hidden="true">${nearShop.icon}</span>${nearShop.short}`;
    }
  }
  if (shopPanel.open) shopPanel.setMoney(money);
  const tm = $("tipsy-meter");
  tm.hidden = !(live && tipsy > 0);
  if (!tm.hidden) tm.querySelector("b").textContent = Math.ceil(tipsy);
  const eb = Math.ceil(bike?.energyBoost || 0);
  const em = $("energy-meter");
  em.hidden = !(live && eb > 0);
  if (!em.hidden) em.querySelector("b").textContent = eb;
  const mh = $("mission-hud");
  if ((mode === "ride" || mode === "walk") && !dead && missions.delivery) {
    const D = missions.delivery;
    mh.classList.remove("hill");
    mh.hidden = false;
    mh.classList.toggle("fragile", !!D.fragile);
    mh.classList.toggle("hot", !!D.hot);
    const stopTxt = D.stops.length > 1 ? ` ${D.stopIdx + 1}/${D.stops.length}` : "";
    mh.querySelector("b").textContent = `${D.icon} ${D.name}${stopTxt} · ${D.pay} ₺`;
    mh.querySelector("span").textContent = `${Math.ceil(D.timeLeft)} sn · ${Math.round(D.dist ?? 0)} m${D.fragile ? " · kırılır!" : ""}`;
  } else if (mode === "ride" && !dead && missions.hill) {
    mh.classList.add("hill");
    mh.hidden = false;
    mh.querySelector("b").textContent = "⛰️ Tepe Tırmanışı";
    mh.querySelector("span").textContent = `${fmt(missions.hill.t)} · ${Math.round(missions.hill.dist ?? 0)} m`;
  } else {
    mh.hidden = true;
  }
  updateNav(who);
}
$("shop-prompt").addEventListener("click", () => openShop());
$("shop-touch").addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); openShop(); });

/** Ara sahne (Blender: blender/cutscene.py): altın motor heykelinin meydanında
 *  Başkan Adrian tebrik eder, kurdeleli İmpala'yı verir. */
const CUT_LINES = [
  [0.4, "Başkan Adrian", "Hoş geldin! Duydum ki Altay'ın on kedisini doyurmuşsun."],
  [3.6, "Başkan Adrian", "Bu şehirde kediler bizim canımız. Sen artık onların dostusun."],
  [6.6, "Başkan Adrian", "Tebrikler! Bütün Altay sana minnettar."],
  [8.6, "Başkan Adrian", "Ve bu da benden sana küçük bir hediye..."],
  [11.2, "Başkan Adrian", "Bu İmpala artık senin! Garajda seni bekliyor."],
];
// 10 kedi doymuş ama ara sahne izlenmemişse (sayfa yenilendi, sahne kaçtı) sürüşe çıkınca oynar
/** Giriş: Adrian Padros motorun yanında (blender/cutscene_intro.py). Garajdan önce, geçilebilir. */
const GIRIS_LINES = [
  [0.4, "Adrian Padros", "Ablam sonunda bu kırmızı motora sahip oldu."],
  [7.6, "Adrian Padros", "Onu kutluyorum, Hayırlı uğurlu olsun!"],
];
/** Beş yaya ezilince: Başkan Adrian makam odasında Motoriçe'si için ağlar (blender/cutscene_office.py) */
const OFFICE_LINES = [
  [0.4, "Başkan Adrian", "Beş... Beş can, Altay'ın kaldırımlarında..."],
  [3.6, "Başkan Adrian", "Ya Motoriçe'm de o kaldırımda yürüyor olsaydı?"],
  [7.2, "Başkan Adrian", "Motoriçe'm... Bu şehri senin için kurdum ben..."],
  [10.8, "Başkan Adrian", "Yavaş sür evladım... Yavaş sür."],
  [13.4, "Başkan Adrian", "Altay'ın yayaları kimsesiz değil!"],
];
/** Bayılınca gelen 112 ekibi (blender/cutscene_ambulance.py): Elif ve Mert sedyeyle alır */
const ELIF = { female: true, pitch: 1.0, rate: 1.05 }, MERT = { female: false, pitch: 0.85, rate: 1.0 };
const AMB_LINES = [
  [0.4, "112 Ekibi", "Merkez, olay yerine ulaştık. Motosiklet kazası, bir yaralı.", ELIF],
  [4.2, "Sağlıkçı Mert", "Bilinci kapalı ama solunumu var! Sedyeyi getir!", MERT],
  [7.2, "Sağlıkçı Elif", "Geliyor! Boyunluğu tak, kaskı çıkarmıyoruz.", ELIF],
  [9.4, "Sağlıkçı Mert", "Üç deyince kaldırıyoruz. Bir, iki, üç!", MERT],
  [11.6, "Sağlıkçı Elif", "Altay Devlet Hastanesi'ne geçiyoruz, acili haberdar edin.", ELIF],
  [14.2, "Sağlıkçı Mert", "Dayan motorcu. Kask hayatını kurtardı.", MERT],
];
const CUTS = {
  odul: {
    url: "./assets/cutscene.glb", lines: CUT_LINES, video: "./assets/cutscenes/odul.mp4?v=20261222",
    voice: { female: false, role: "adrian", rate: 1.0 },
    place(root) {
      const G = cityData.gold_statue;
      root.position.set(G.p[0], G.y - 2.4, G.p[1]);
      root.rotation.y = G.yaw;
    },
    done() {
      store.set("unlock.impala", 1);
      renderGarage();
      toast("İmpala senin!", "Garaja dön, İmpala'yı seç ve sür");
    },
  },
  aglama: {
    url: "./assets/cutscene_office.glb", lines: OFFICE_LINES, video: "./assets/cutscenes/aglama.mp4?v=20261222",
    voice: { female: false, role: "adrian", rate: 0.96 },
    // kapalı oda: şehrin çok uzağında (gölge kamerasının dışında), kendi ışığıyla
    place(root) {
      root.position.set(3000, 0, 3000);
      for (const [x, y, z, i] of [[0, 2.9, -1, 7], [0, 2.9, -3.4, 4], [0.4, 1.9, 0.6, 1.5]]) {
        const l = new THREE.PointLight("#ffe7c4", i, 14, 2);
        l.position.set(x, y, z);
        root.add(l);
      }
    },
    done() { toast("Başkan Adrian çok üzgün", "Yayalara dikkat et, yavaş sür"); },
  },
  ambulans: {
    url: "./assets/cutscene_ambulance.glb?v=20261219", lines: AMB_LINES, where: "dead", video: "./assets/cutscenes/ambulans.mp4?v=20261222",
    // akşam sokağı: diğer setlerin uzağında; sokak lambaları ve tepe lambası ışıkları
    place(root) {
      root.position.set(3000, 0, -3000);
      $("dead").hidden = true;
      for (const [x, y, z, i] of [[3.6, 6, 6, 16], [-3.6, 6, -18, 16], [3.6, 6, -30, 10], [-3.6, 6, 18, 10], [3, 2.5, 2, 4]]) {
        const l = new THREE.PointLight("#ffc98f", i, 26, 2);
        l.position.set(x, y, z);
        root.add(l);
      }
      const amb = root.getObjectByName("Ambulance");
      const red = [], blue = [];
      root.traverse((o) => {
        if (!o.isMesh) return;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          if (m.name === "Amb_LightRed") red.push(m);
          if (m.name === "Amb_LightBlue") blue.push(m);
        }
      });
      const lr = new THREE.PointLight("#ff2a1a", 0, 16, 2), lb = new THREE.PointLight("#2a5cff", 0, 16, 2);
      lr.position.set(-0.5, 2.6, -1.25);
      lb.position.set(0.5, 2.6, -1.25);
      amb?.add(lr, lb);
      this.flash = { red, blue, lr, lb };
    },
    tick(c) {
      const F = this.flash;
      if (!F) return;
      const ph = (c.t * 2.2) % 1;
      const r = ph < 0.5 && ((ph * 8) | 0) % 2 === 0, b = ph >= 0.5 && (((ph - 0.5) * 8) | 0) % 2 === 0;
      for (const m of F.red) m.emissiveIntensity = r ? 9 : 0.25;
      for (const m of F.blue) m.emissiveIntensity = b ? 9 : 0.25;
      F.lr.intensity = r ? 14 : 0;
      F.lb.intensity = b ? 14 : 0;
    },
    done() {
      this.flash = null;
      ambulance?.hide();
      if (dead) revive();
      if (!hospital) toast("Taburcu oldun", "Altay Devlet Hastanesi · 112 ücretsizdir, dikkatli sür");
    },
  },
  giris: {
    url: "./assets/cutscene_intro.glb?v=20261219k", lines: GIRIS_LINES, where: "garage", video: "./assets/cutscenes/giris.mp4?v=20261222",
    voice: { female: false, role: "adrian", pitch: 0.82, rate: 0.98 },
    // açık sokak: şehrin ve makam odasının uzağında, kendi ışığıyla
    place(root) {
      root.position.set(-3000, 0, 3000);
      for (const [x, y, z, i] of [[0.3, 2.5, 3.2, 14], [2.2, 1.7, 0.4, 6], [-1.4, 2.3, -1.6, 5]]) {
        const l = new THREE.PointLight("#ffd2a8", i, 18, 2);
        l.position.set(x, y, z);
        root.add(l);
      }
    },
    done() {},
  },
};
let cut = null, cutPending = catsFed >= CAT_GOAL && !store.get("unlock.impala") ? "odul" : null, cutSkip = false, cutGen = 0, cutBusy = false;
const cutVideo = $("cut-video");
function openCutVideo(url) {
  return new Promise((res) => {
    const v = cutVideo;
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      v.oncanplay = v.onerror = null;
      if (!ok) { stopCutVideo(); res(null); return; }
      v.hidden = false;
      v.muted = false;
      v.volume = 1;
      $("cut-unmute").hidden = true;
      v.play().then(() => res(v), () => {
        // Tarayıcı ilk açılışta sesli autoplay'i engelledi: sessiz başlat, "Sesi aç" göster
        v.muted = true;
        v.play().then(() => {
          $("cut-unmute").hidden = false;
          res(v);
        }, () => { stopCutVideo(); res(null); });
      });
    };
    const timer = setTimeout(() => finish(false), 12000);
    v.oncanplay = () => finish(true);
    v.onerror = () => finish(false);
    v.muted = false;
    v.src = url;
    v.load();
  });
}
function stopCutVideo() {
  cutVideo.pause();
  cutVideo.hidden = true;
  $("cut-unmute").hidden = true;
  if (cutVideo.getAttribute("src")) { cutVideo.removeAttribute("src"); cutVideo.load(); }
}
$("cut-unmute").addEventListener("click", (e) => {
  e.stopPropagation();
  if (!cut?.video) return;
  cut.video.muted = false;
  cut.video.volume = 1;
  cut.video.play().catch(() => {});
  $("cut-unmute").hidden = true;
  hush();
});
function abortCutscene() {
  cutGen++;
  cutBusy = false;
  cutSkip = false;
  hush();
  stopCutVideo();
  if (cut) {
    if (cut.root) scene.remove(cut.root);
    camera.fov = cut.fov0;
    camera.updateProjectionMatrix();
    cut = null;
  }
  $("cutscene").hidden = true;
  if (bike) bike.object.visible = true;
}
async function playCutscene(id = "odul") {
  if (cut || cutBusy) return;
  const C = CUTS[id];
  if (!C) return;
  if (C.where === "garage") {
    if (mode !== "garage") return;
  } else if (C.where === "dead") {
    if (!dead) return;
  } else if (mode !== "ride" || bike.crashed) { cutPending = id; return; } // yürürken: motora binince başlar
  cutPending = null;
  const prev = mode;
  const gen = ++cutGen;
  cutBusy = true;
  mode = "cutscene";
  input.release();
  $("garage").hidden = true;
  $("hud").hidden = true;
  $("touch").hidden = true;
  $("feed-prompt").hidden = true;
  $("feed-touch").hidden = true;
  hideShopPrompts();
  $("hp-meter").hidden = true;
  $("cutscene").hidden = false;
  $("cut-sub").textContent = "";
  $("toast").classList.remove("show");
  toastTimer = 0;
  bike.object.visible = false;
  // çizgi film videosu (cartoon/*.js -> assets/cutscenes/*.mp4); açılmazsa Blender GLB sahnesine düşer
  if (C.video && !params.has("glbcut")) {
    const v = await openCutVideo(C.video);
    if (gen !== cutGen || mode !== "cutscene") {
      stopCutVideo();
      if (gen === cutGen) { cutBusy = false; bike.object.visible = true; }
      if (C.where === "dead" && dead && mode !== "cutscene") revive();
      return;
    }
    if (v) {
      if (C.where === "dead") $("dead").hidden = true;
      cut = { video: v, t: 0, dur: v.duration || 0, line: -1, root: null, camObj: null, fov0: camera.fov, prev, C };
      cutBusy = false;
      engine.suspend(true);
      if (cutSkip) endCutscene();
      return;
    }
  }
  let gltf;
  try {
    gltf = await load(C.url);
  } catch (e) {
    console.error(e);
    if (gen !== cutGen) return;
    cutBusy = false;
    bike.object.visible = true;
    $("cutscene").hidden = true;
    mode = prev;
    if (prev === "garage") $("garage").hidden = false;
    else { $("hud").hidden = false; $("touch").hidden = !mobile; }
    if (C.where === "dead" && dead) revive();
    return;
  }
  if (gen !== cutGen || mode !== "cutscene") {
    if (gen === cutGen) { cutBusy = false; bike.object.visible = true; }
    if (C.where === "dead" && dead && mode !== "cutscene") revive();
    return;
  }
  const root = gltf.scene;
  C.place(root);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(root);
  const mixer = new THREE.AnimationMixer(root);
  let dur = 0;
  for (const clip of gltf.animations) {
    const a = mixer.clipAction(clip);
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
    a.play();
    dur = Math.max(dur, clip.duration);
  }
  let camObj = null;
  root.traverse((o) => { if (o.isCamera && !camObj) camObj = o; });
  const fov0 = camera.fov;
  if (camObj) camera.fov = camObj.fov;
  camera.updateProjectionMatrix();
  cut = { mixer, t: 0, dur, line: -1, root, camObj, fov0, prev, C };
  cutBusy = false;
  engine.suspend(true);
  if (cutSkip) endCutscene();
}
function updateCutscene(dt) {
  if (!cut) return;
  if (cut.video) {
    const v = cut.video;
    cut.t = v.currentTime;
    if (v.paused && !v.ended && cut.t < 0.05) v.play().catch(() => {});
    cutLines();
    if (v.ended || (cut.dur && cut.t >= cut.dur - 0.02)) endCutscene();
    return;
  }
  cut.t += dt;
  cut.mixer.update(dt);
  cut.C.tick?.(cut);
  cut.root.updateMatrixWorld(true);
  if (cut.camObj) {
    cut.camObj.matrixWorld.decompose(camera.position, camera.quaternion, tmp);
    camPos.copy(camera.position);
  }
  cutLines();
  if (cut.t > cut.dur + 0.8) endCutscene();
}
function cutLines() {
  const L = cut.C.lines;
  const i = L.findLastIndex((l) => cut.t >= l[0]);
  if (i !== cut.line) {
    cut.line = i;
    const [, who, text] = L[i] || [];
    if (text) {
      $("cut-sub").innerHTML = `<b>${who}:</b> ${text}`;
      // MP4 ara sahne kendi gömülü sesini çalıyorsa çift ses üretme; GLB yedeğinde ya da sessizde speak() kullan
      if (!cut.video || cut.video.muted) {
        const v = L[i][3] || cut.C.voice || {};
        speak(text, { force: true, female: v.female ?? true, rate: v.rate ?? 1.0, pitch: v.pitch ?? 0.9, role: v.role ?? "" });
      }
    }
  }
}
function endCutscene() {
  if (!cut) { cutSkip = mode === "cutscene"; return; }
  cutSkip = false;
  hush();
  stopCutVideo();
  if (cut.root) scene.remove(cut.root);
  camera.fov = cut.fov0;
  camera.updateProjectionMatrix();
  bike.object.visible = true;
  $("cutscene").hidden = true;
  const C = cut.C;
  const prev = cut.prev;
  cut = null;
  if (prev === "garage") {
    mode = "garage";
    $("garage").hidden = false;
    $("hud").hidden = true;
    $("touch").hidden = true;
  } else {
    mode = "ride";
    $("hud").hidden = false;
    $("touch").hidden = !mobile;
  }
  renderHp();
  engine.suspend(false);
  placeCamera(0, true);
  C.done();
  report("cutscene", { done: true, url: C.url });
}
$("cut-skip").addEventListener("click", endCutscene);

// ---------- Kir ve yıkama (FPS) ----------
const dirts = new Map(); // motor kimliği -> Dirt
const dirtOf = () => {
  if (!dirts.has(currentId) || dirts.get(currentId).bike !== bike) dirts.set(currentId, new Dirt(bike));
  return dirts.get(currentId);
};
let dirtWarned = false;
function updateDirtMeter() {
  const d = dirtOf();
  const pct = Math.round(d.visible * 100);
  $("dirt-meter").style.setProperty("--dirt", `${pct}%`);
  $("dirt-meter").querySelector("span").textContent = `Kir %${pct}`;
  if (pct > 45 && !dirtWarned) {
    dirtWarned = true;
    toast("Motor kirlendi", "Haritadan (M) bir yıkama yeri seç");
  }
}
const walk = new Walk({
  scene, camera, canvas, mobile, sfx, city: cityMap,
  onExit: () => mountBike(),
  onClean: () => toast("Pırıl pırıl", "Motora binip yola çıkabilirsin"),
});
let washLot = null;
let mountedAt = -10, lastCrash = null;
function startWash() {
  if (mode !== "ride" || bike.crashed > 0 || clock - mountedAt < 0.8) return;
  const P = checkPois();
  if (!P) return;
  washLot = P.src;
  mode = "walk";
  input.release();
  engine.mute(true);
  // Motoru tentenin altına, yola bakar biçimde park et; sürücü iner, motor yan sehpada
  bike.place(washLot.center[0], washLot.center[1], washLot.yaw + Math.PI);
  bike.leanNode.rotation.z = bike.quad ? 0 : 0.1;
  setRider(false);
  $("hud").hidden = true;
  $("touch").hidden = true;
  $("wash-prompt").hidden = true;
  walk.enter(washLot, bike, dirtOf());
}
/** Motordan in, şehirde yürü (F ya da "İn" düğmesi) */
function startWalk() {
  if (mode !== "ride" || bike.crashed > 0 || clock - mountedAt < 0.8) return;
  if (bike.speed > 1.5) { toast("Önce dur", "Motordan inmek için yavaşla"); return; }
  mode = "walk";
  input.release();
  engine.mute(true);
  bike.speed = 0;
  bike.reverse = false;
  bike.leanNode.rotation.z = bike.quad ? 0 : 0.1; // yan sehpa (ATV düz durur)
  setRider(false);
  $("hud").hidden = true;
  $("touch").hidden = true;
  $("wash-prompt").hidden = true;
  walk.enter(null, bike, dirtOf());
}
$("walk-off").addEventListener("click", startWalk);
function mountBike() {
  mode = "ride";
  mountedAt = clock;
  setRider(true);
  bike.leanNode.rotation.z = 0;
  $("hud").hidden = false;
  $("touch").hidden = !mobile;
  engine.mute(false);
  dirtOf().recompute();
  dirtWarned = dirtOf().visible > 0.45;
  updateDirtMeter();
  placeCamera(0, true);
}
function setRider(on) {
  for (const n of ["Rider", "Rider_Armature"]) {
    const o = bike.model.getObjectByName(n);
    if (o) o.visible = on;
  }
}
$("wash-prompt").addEventListener("click", startWash);

// ---------- Kaza: sürücü ragdoll olur, kalkıp motora biner ----------
const ragdoll = new Ragdoll(scene, (x, z, r, y) => cityMap.collideBike(x, z, r) || (y < 0.95 ? traffic.collide(x, z, r) : null),
  (x, z) => cityMap.groundAt(x, z));
const CRASH_WALL = 8.5, CRASH_CAR = 6.5;
// ---------- Araba kazası: göçük, hasar, duman, stop ----------
// Adrian Padros, Ablası için canını bile verir.
const CAR_HIT = 3; // m/s: bundan sert çarpma hasar verir
let carHitAt = -1; // art arda sürtünme tek kaza sayılsın
function renderDamage(hit = false) {
  const m = $("dmg-meter");
  m.hidden = !bike.car || mode !== "ride";
  if (m.hidden) return;
  const d = Math.round(bike.damage);
  m.style.setProperty("--dmg", `${d}%`);
  m.querySelector("span").textContent = bike.wrecked ? "Hurda! %100" : `Hasar %${d}`;
  if (hit) { m.classList.remove("hit"); void m.offsetWidth; m.classList.add("hit"); }
}
function carCrash(close, wall) {
  const p = bike.object.position;
  const sev = Math.min(1, (close - CAR_HIT) / 14);
  bike.damage = Math.min(100, bike.damage + 6 + close * 3.2);
  const hit = new THREE.Vector3(wall.px, p.y + .6, wall.pz);
  bike.dent(hit, new THREE.Vector3(wall.nx, 0, wall.nz), 0.06 + sev * 0.28);
  fx?.sparks(hit.x, hit.y, hit.z, 20 + Math.round(sev * 40), wall.nx * 2, wall.nz * 2);
  sfx.carCrash(0.3 + sev);
  engine.thump(1);
  buzz([80, 40, 120]);
  kick = 1 + sev * 2;
  if (sev > 0.35) ouch();
  if (sev > 0.15) hurt(sev * 28);
  report("carcrash", { v: +close.toFixed(1), dmg: Math.round(bike.damage), car: !!wall.car });
  if (bike.damage >= 100 && !bike.wrecked) {
    bike.wrecked = true;
    toast("Araba hurdaya döndü!", "Motor stop etti · Onarmak için E");
    engine.suspend(true);
    $("crash-prompt").innerHTML = "Arabayı onar <kbd>E</kbd>";
    $("crash-prompt").hidden = false;
  } else toast(wall.car ? "Araca çarptın!" : "Kaza yaptın!", `Hasar %${Math.round(bike.damage)}`);
  renderDamage(true);
}
/** Hasarlı araba kaputtan duman çıkarır */
let smokeAcc = 0;
function carSmoke(dt) {
  if (!bike.car || bike.damage < 45 || !fx) return;
  smokeAcc += dt * (bike.wrecked ? 40 : (bike.damage - 40) * 0.35);
  const p = bike.object.position, fx_ = -Math.sin(bike.yaw), fz_ = -Math.cos(bike.yaw);
  while (smokeAcc > 1) {
    smokeAcc--;
    const k = bike.wrecked ? 1 : 0.6;
    fx.soft.emit(bike.damage > 80 ? 0 : 4, p.x + fx_ * 1.9 + (Math.random() - 0.5) * 0.6, p.y + 0.95, p.z + fz_ * 1.9 + (Math.random() - 0.5) * 0.6,
      (Math.random() - 0.5) * 0.4, 0.8 + Math.random() * 0.8 * k, (Math.random() - 0.5) * 0.4, 1.4 + Math.random() * 1.2);
  }
}
function repairCar() {
  const fade = $("fade");
  fade.classList.remove("flash");
  void fade.offsetWidth;
  fade.classList.add("flash");
  bike.repair();
  $("crash-prompt").hidden = true;
  $("crash-prompt").innerHTML = "Kalk, motora bin <kbd>E</kbd>";
  engine.suspend(false);
  renderDamage();
  toast("Araba onarıldı", "Göçükler düzeldi, motor çalışıyor");
}
const HIT_TEXT = { building: "Binaya çarptın", tree: "Ağaca çarptın", prop: "Çarptın" }; // m/s, engele doğru kapanma hızı
let crashAt = -10, getUpBusy = false;
/** Kazada üçte bir ihtimalle sürücü sızlanır */
function ouch() {
  if (Math.random() >= 1 / 3) return;
  const p = bike.object.position;
  crowd.bubbles.say("Ayy Ayy dönemiyorumm!", p, 2.2, "#ff4fa3", 2.8);
  speak("Ayy ayy, dönemiyorummm!", { force: true, rate: 1.1 });
}
function crashRider(reason, vel) {
  bike.crash(reason);
  ouch();
  const spin = reason === "loop" ? -0.6 : 1;
  ragdoll.start(bike.model, vel, spin);
  const sp = Math.hypot(vel.x, vel.z);
  if (GORE && ragdoll.active && sp > 6) {
    const h = ragdoll.hips;
    blood.burst(h.x, h.y + 0.3, h.z, new THREE.Vector3(vel.x, 2, vel.z).normalize(), Math.round(sp * 0.8), 0.6);
  }
  hurt(reason === "loop" ? 10 : Math.max(8, (sp - 5) * 3.2));
}
/** Motoru olduğu yerde, önü en açık yöne doğrultur ve kamerayı arkasına alır */
function standBike() {
  const p = bike.object.position;
  const c = cityMap.collide(p.x, p.z, 0.6);
  const x = c ? c.x : p.x, z = c ? c.z : p.z;
  // Önü en açık yöne çevir (duvara bakarak kalkmasın), mümkünse eski yöne yakın
  let yaw = bike.yaw, best = -1;
  for (let k = 0; k < 16; k++) {
    const yy = bike.yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8;
    const fx = -Math.sin(yy), fz = -Math.cos(yy);
    let d = 1;
    while (d < 30 && !cityMap.collide(x + fx * d, z + fz * d, 0.6)) d += 1;
    const score = d - Math.ceil(k / 2) * 0.8;
    if (score > best) { best = score; yaw = yy; }
  }
  bike.place(x, z, yaw);
  input.release();
  placeCamera(0, true);
}
// Kalkış animasyonu: sürücü yerden kalkar, silkelenir, motora yürüyüp biner (getup.js)
let getUpAnim = null;
function mountPoint() {
  // motorun sol yanı (yatık motorun gövdesinden biraz açıkta)
  const p = bike.object.position, y = bike.yaw;
  return { x: p.x - Math.cos(y) * 0.75, z: p.z + Math.sin(y) * 0.75 };
}
function finishGetUp() {
  if (!getUpAnim) return;
  getUpAnim.dispose();
  getUpAnim = null;
  ragdoll.stop(); // sürücü iskeleti seleye geri takılır
  standBike();
}
function cancelGetUp() {
  if (!getUpAnim) return;
  getUpAnim.dispose();
  getUpAnim = null;
  ragdoll.stop();
}
function getUp() {
  if (getUpAnim) { finishGetUp(); return; } // ikinci basış: animasyonu geç
  if (getUpBusy || (dead && dead.t < 3.6) || (!bike.crashed && !ragdoll.active)) return;
  $("crash-prompt").hidden = true;
  if (ragdoll.active && !AUTO && !dead && !bike.car) {
    const h = ragdoll.hips.clone();
    const hd = ragdoll.P[ragdoll.by.head]?.p || h;
    const yaw = Math.atan2(hd.x - h.x, hd.z - h.z);
    // aynı sürücü modeli: ragdoll kinematik moda geçer, iskelet animasyonla kalkar
    getUpAnim = new GetUp(scene, ragdoll, { x: h.x, z: h.z, yaw }, mountPoint);
    getUpAnim.update(0, (x, z) => cityMap.groundAt(x, z));
    input.release();
    return;
  }
  getUpBusy = true;
  // kararma yalnız görsel: sıfırlama hemen yapılır (zamanlayıcıya bağlı değil)
  const fade = $("fade");
  fade.classList.remove("flash");
  void fade.offsetWidth;
  fade.classList.add("flash");
  ragdoll.stop();
  standBike();
  getUpBusy = false;
}
$("crash-prompt").addEventListener("click", () => (bike.wrecked ? repairCar() : getUp()));
$("horn").addEventListener("pointerdown", (e) => { e.stopPropagation(); playerHorn(); });
$("radio").addEventListener("pointerdown", (e) => { e.stopPropagation(); cycleRadio(); });
const startAudio = () => { engine.start(); engine.setEngine(bike.phys.engine); attachVoiceContext(engine.ctx); };
input.firstGesture = startAudio;
addEventListener("pointerdown", startAudio, { once: true });
addEventListener("touchend", startAudio, { once: true }); // iOS Safari sesi dokunma bitince açar
// Android: ilk dokunuşta tam ekran + yatay kilit (iOS desteklemez; orada dik ekranda
// oyun orient.js ile döndürülmüş açılır)
function goLandscape() {
  if (!mobile || !document.fullscreenEnabled || document.fullscreenElement) return;
  document.documentElement.requestFullscreen({ navigationUI: "hide" })
    .then(() => screen.orientation?.lock?.("landscape")).catch(() => {});
}
addEventListener("pointerup", goLandscape, { once: true });
// iOS: iki parmakla yakınlaştırma ve çift dokunma yakınlaştırması oyunu kaydırmasın
for (const ev of ["gesturestart", "gesturechange", "dblclick"]) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); toast("Grafik sıfırlandı", "Yeniden yükleniyor"); setTimeout(() => location.reload(), 1200); });

// ---------- Durum ----------
let bike = null;
let mode = "garage"; // garage | ride | paused | map | walk
let lap = 0, lapStart = 0, clock = 0;
const laps = [];
const ZERO = { steer: 0, gas: 0, brake: 0, lift: 0 };
const fmt = (t) => {
  if (!isFinite(t)) return "—";
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, "0")}`;
};
const bestLap = (id) => Number(store.get(`best.${id}`, Infinity));
const bestWheelie = (id) => Number(store.get(`wheelie.${id}`, 0));

async function selectBike(id) {
  currentId = id;
  store.set("bike", id);
  renderGarage();
  const gltf = await loadBike(id);
  if (currentId !== id) return;
  if (bike) scene.remove(bike.object);
  bike = new Bike(gltf, byId[id]);
  applyPaint(bike.model, id, store.get(`paint.${id}`, "orig"));
  bike.assist = $("assist").checked;
  scene.add(bike.object);
  if (mode === "garage") placeGarage();
  else placeAtSpawn();
  engine.setEngine(bike.phys.engine);
  // Arka planda diğer motorları da indir
  for (const b of BIKES) loadBike(b.id);
}

function placeAtSpawn() {
  fx?.clear();
  for (const c of [...corpses]) removeCorpse(c);
  blood.clear();
  hp = 100;
  renderHp();
  cancelGetUp();
  ragdoll.stop();
  bike.repair?.();
  $("crash-prompt").hidden = true;
  $("crash-prompt").innerHTML = "Kalk, motora bin <kbd>E</kbd>";
  renderDamage();
  const sp = trackData.spawn;
  bike.place(sp.position[0], sp.position[2], sp.yaw);
  track.reset(sp.position[0], sp.position[2]);
  traffic.spawnAll(CAR_COUNT, [sp.position[0], sp.position[2]]);
  lap = 0;
  lapStart = clock;
  laps.length = 0;
  input.recenterTilt();
}

/** Garaj: motor başlangıca en yakın boş arsada, yola bakar. */
const sp0 = trackData.spawn.position;
const garageLot = cityMap.lots.reduce((a, b) =>
  Math.hypot(a.center[0] - sp0[0], a.center[1] - sp0[2]) < Math.hypot(b.center[0] - sp0[0], b.center[1] - sp0[2]) ? a : b);
function placeGarage() {
  bike.place(garageLot.center[0], garageLot.center[1], garageLot.yaw + Math.PI);
}

// ---------- Çok oyunculu: oda kodlu serbest gezinti (net.js) ----------
async function makeRemoteBike(id, paint) {
  const spec = byId[id] || byId.zx6r;
  const g = await loadBike(spec.id);
  const model = cloneSkinned(g.scene);
  // Boya her oyuncuya ayrı: malzemeleri kopyala ki yerel motorun rengi değişmesin
  model.traverse((o) => {
    if (o.isMesh && o.material) o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
  });
  const b = new Bike({ ...g, scene: model }, spec);
  applyPaint(b.model, spec.id, paint || "orig");
  return b;
}
if (!store.get("mp.name")) store.set("mp.name", `Motorcu ${10 + ((Math.random() * 90) | 0)}`);
const net = new Net({
  scene,
  makeBike: makeRemoteBike,
  me: () => ({ name: store.get("mp.name", "Motorcu"), bike: currentId, paint: store.get(`paint.${currentId}`, "orig") }),
  local: () => (mode === "garage" || mode === "cutscene" || !bike ? null : { bike, walking: mode === "walk" }),
  onChange: () => renderNet(),
  onToast: (a, b) => toast(a, b),
  onHorn: (at) => { if (mode !== "garage") sfx.horn(at.distanceTo(camera.position)); },
});
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function renderNet() {
  const on = net.active, busy = net.role === "connecting";
  $("mp-btn").classList.toggle("live", on);
  $("mp-out").hidden = on;
  $("mp-in").hidden = !on;
  $("mp-host").disabled = busy;
  $("mp-join").disabled = busy;
  $("mp-status").textContent = net.status;
  $("mp-code-show").textContent = net.code || "—";
  $("mp-role").textContent = net.role === "host" ? "Odayı sen kurdun. Sen çıkarsan oda kapanır." : "Ev sahibi çıkarsa oda kapanır.";
  $("mp-list").innerHTML = on ? net.roster().map((p) =>
    `<li><i style="background:${esc(p.color || "#888")}"></i><b>${esc(p.name)}</b>${p.me ? " <small>(sen)</small>" : ""}<span>${esc(byId[p.bike]?.name || "")}</span></li>`).join("") : "";
  $("mp-hud").hidden = !on;
  $("mp-hud").innerHTML = on ? `<span aria-hidden="true">👥</span> <b>${net.count}</b> <small>${esc(net.code)}</small>` : "";
}
function toggleNet(open = $("mp-sheet").hidden) {
  $("mp-sheet").hidden = !open;
  $("mp-btn").setAttribute("aria-expanded", String(open));
  if (open) { toggleSettings(false); $("mp-name").value = store.get("mp.name", ""); renderNet(); }
}
$("mp-btn").addEventListener("click", (e) => { e.stopPropagation(); toggleNet(); });
$("garage").addEventListener("pointerdown", (e) => {
  if (!$("mp-sheet").hidden && !e.target.closest("#mp-sheet, #mp-btn")) toggleNet(false);
});
$("mp-name").addEventListener("change", (e) => {
  const n = cleanName(e.target.value);
  if (n) store.set("mp.name", n);
  e.target.value = store.get("mp.name", "");
  renderNet();
});
$("mp-code").addEventListener("input", (e) => { e.target.value = cleanCode(e.target.value); });
$("mp-host").addEventListener("click", () => { $("mp-name").dispatchEvent(new Event("change")); net.host(); });
$("mp-joinform").addEventListener("submit", (e) => {
  e.preventDefault();
  $("mp-name").dispatchEvent(new Event("change"));
  net.join($("mp-code").value);
});
$("mp-leave").addEventListener("click", () => net.leave("Odadan çıktın."));
$("mp-share").addEventListener("click", async () => {
  const url = net.link();
  try {
    if (navigator.share && mobile) await navigator.share({ title: "Maganda Motoriçe", text: `Odama gel: ${net.code}`, url });
    else { await navigator.clipboard.writeText(url); toast("Bağlantı kopyalandı", net.code); }
  } catch { /* paylaşım iptal edildi */ }
});
addEventListener("beforeunload", () => { if (net.active) net.leave(); });
if (cleanCode(params.get("oda")).length === 5) {
  $("mp-code").value = cleanCode(params.get("oda"));
  setTimeout(() => { toggleNet(true); net.join($("mp-code").value); }, 0);
}

/** Devrilmeden sonra: olduğu yerde, aynı yöne doğrulur. */
function respawnHere() {
  fx?.clear();
  const p = bike.object.position;
  bike.place(p.x, p.z, bike.yaw);
  placeCamera(0, true);
}

// ---------- Garaj ----------
const revSegs = [];
for (let i = 0; i < 24; i++) {
  const el = document.createElement("i");
  if (i >= 20) el.className = "red";
  $("revbar").append(el);
  revSegs.push(el);
}
// Boya seçici: motor başına saklanır
for (const p of PAINTS) {
  const el = document.createElement("button");
  el.type = "button";
  el.dataset.paint = p.key;
  el.title = p.name;
  el.setAttribute("aria-label", `Boya: ${p.name}`);
  if (p.hex) el.style.setProperty("--sw", p.hex);
  else el.classList.add("orig");
  el.addEventListener("click", () => setPaint(p.key));
  $("paint").append(el);
}
function setPaint(key, id = currentId) {
  store.set(`paint.${id}`, key);
  if (bike && currentId === id) applyPaint(bike.model, id, key);
  renderPaint();
}
function renderPaint() {
  const cur = store.get(`paint.${currentId}`, "orig");
  for (const el of $("paint").querySelectorAll("button")) el.setAttribute("aria-pressed", String(el.dataset.paint === cur));
  const p = PAINTS.find((x) => x.key === cur);
  $("paint-name").textContent = p ? p.name : "Fabrika";
}
for (const b of BIKES) {
  const el = document.createElement("button");
  el.textContent = b.name;
  el.dataset.id = b.id;
  el.addEventListener("click", () => selectBike(b.id));
  $("bike-list").append(el);
}
function renderGarage() {
  const b = byId[currentId];
  document.documentElement.style.setProperty("--livery", b.color);
  const name = $("bike-name");
  name.textContent = b.name;
  name.classList.remove("swap");
  void name.offsetWidth;
  name.classList.add("swap");
  $("bike-kind").textContent = `${b.kind}, ${b.cc} cc`;
  $("bike-spec").innerHTML = [["Güç", `${b.hp} hp`], ["Ağırlık", `${b.kg} kg`], ["Son hız", `${Math.round(b.phys.top * 3.6)} km/s`]]
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  $("bike-bars").innerHTML = Object.entries(ratings(b))
    .map(([k, v]) => `<span>${k}</span><div class="segs">${Array.from({ length: 10 }, (_, i) => `<i class="${i < Math.round(v * 10) ? "on" : ""}"></i>`).join("")}</div>`)
    .join("");
  renderPaint();
  const bl = bestLap(b.id), bw = bestWheelie(b.id);
  const rec = [];
  if (isFinite(bl)) rec.push(`En iyi tur ${fmt(bl)}`);
  if (bw > 0) rec.push(`en uzun ön kaldırma ${Math.round(bw)} m`);
  $("bike-best").textContent = rec.length ? rec.join(", ").replace(/^./, (c) => c.toUpperCase()) : "Bu motorla henüz tur atmadın";
  for (const el of $("bike-list").children) {
    const active = el.dataset.id === b.id;
    el.setAttribute("aria-current", String(active));
    el.classList.toggle("locked", isLocked(byId[el.dataset.id], store));
    el.classList.toggle("last", el.dataset.id === lastRide);
    el.title = el.dataset.id === lastRide ? "Son sürdüğün motor" : "";
    if (active) el.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }
  const locked = isLocked(b, store);
  $("unlock").hidden = !locked;
  $("start").disabled = locked;
  renderMoney();
  const buyBtn = $("buy-bike");
  if (buyBtn && locked && b.price) {
    const poor = money < b.price;
    buyBtn.hidden = false;
    buyBtn.classList.toggle("poor", poor);
    buyBtn.textContent = poor ? `Satın al · ${b.price} ₺ (${b.price - money} ₺ eksik)` : `Satın al · ${b.price} ₺`;
  } else if (buyBtn) buyBtn.hidden = true;
  // Kilitli ve satılık: alt şeritte Sür'ün yerinde satın alma düğmesi
  const cta = $("buy-cta"), sell = locked && !!b.price;
  cta.hidden = !sell;
  $("start").hidden = sell;
  if (sell) {
    cta.classList.toggle("poor", money < b.price);
    cta.textContent = `Satın al · ${b.price} ₺`;
  }
  if (locked) {
    $("bike-best").textContent = b.id === "impala"
      ? "Altay'da 10 kedi besle, parayla al ya da kodu gir."
      : "Kurye, tepe tırmanışı veya akrobasiyle para biriktir — ya da kodu gir.";
  }
}
function buyBike(id = currentId) {
  const b = byId[id];
  if (!b || !isLocked(b, store) || !b.price) return false;
  if (money < b.price) {
    const f = $("unlock");
    f.classList.remove("bad");
    void f.offsetWidth;
    f.classList.add("bad");
    sfx.nope();
    buzz(60);
    toast("Para yetersiz", `${b.name} için ${b.price - money} ₺ daha gerekli`);
    return false;
  }
  addMoney(-b.price, b.name);
  store.set(`unlock.${b.id}`, 1);
  sfx.mission(true);
  renderGarage();
  toast(`${b.name} satın alındı!`, `Kalan cüzdan: ${money} ₺`);
  buzz([20, 40, 20]);
  return true;
}
$("buy-bike").addEventListener("click", () => buyBike());
$("buy-cta").addEventListener("click", () => buyBike());
// Kilit kodu: "sena" (büyük/küçük harf fark etmez) kilitli araçların hepsini açar
$("unlock").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = $("unlock"), v = $("unlock-code").value.trim().toLocaleLowerCase("tr");
  if (v === CODE) {
    store.set("unlock.sena", 1);
    $("unlock-code").value = "";
    $("unlock-code").blur();
    renderGarage();
    toast("Kilit açıldı", "Tüm kilitli motorlar ve araçlar artık senin");
    buzz([20, 40, 20]);
  } else {
    f.classList.remove("bad");
    void f.offsetWidth;
    f.classList.add("bad");
    buzz(60);
  }
});
const cycle = (d) => {
  const i = BIKES.findIndex((b) => b.id === currentId);
  selectBike(BIKES[(i + d + BIKES.length) % BIKES.length].id);
};
$("prev").addEventListener("click", () => cycle(-1));
$("next").addEventListener("click", () => cycle(1));

// Direksiyon biçimi ve ön kaldırma desteği
const setSteerMode = async (m) => {
  if (m === "tilt" && !(await input.enableTilt())) m = "drag";
  input.setMode(m);
  store.set("steer", m);
  for (const el of $("steer-mode").children) el.setAttribute("aria-checked", String(el.dataset.mode === m));
};
for (const el of $("steer-mode").children) el.addEventListener("click", () => setSteerMode(el.dataset.mode));
setSteerMode(store.get("steer", "drag") === "tilt" ? "drag" : store.get("steer", "drag"));
$("assist").checked = store.get("assist", "1") === "1";
$("assist").addEventListener("change", (e) => { store.set("assist", e.target.checked ? 1 : 0); if (bike) bike.assist = e.target.checked; });

// Garaj ayarlar paneli (dişli düğmesi)
function toggleSettings(open = $("g-settings").hidden) {
  if (open && !$("mp-sheet").hidden) toggleNet(false);
  $("g-settings").hidden = !open;
  $("g-settings-btn").setAttribute("aria-expanded", String(open));
}
$("g-settings-btn").addEventListener("click", (e) => { e.stopPropagation(); toggleSettings(); });
$("garage").addEventListener("pointerdown", (e) => {
  if (!$("g-settings").hidden && !e.target.closest("#g-settings, #g-settings-btn")) toggleSettings(false);
});

// Garajda sahneyi sürükleyerek motorun çevresinde dön
let orbit = 0.6, orbitDrag = null;
$("garage").addEventListener("pointerdown", (e) => {
  if (e.target === $("garage") || e.target.classList.contains("g-stage")) orbitDrag = { x: pt(e).x, o: orbit };
});
addEventListener("pointermove", (e) => { if (orbitDrag) orbit = orbitDrag.o - (pt(e).x - orbitDrag.x) * 0.008; });
addEventListener("pointerup", () => (orbitDrag = null));

function startRide() {
  if (isLocked(byId[currentId], store)) { $("unlock-code").focus(); return; }
  lastRide = currentId;
  store.set("bike.ridden", currentId);
  if (mode === "cutscene" || cut || cutBusy) abortCutscene();
  // Android (S25): tam ekran + yatay kilit; iOS'ta yok sayılır
  goLandscape();
  if (view.rot) askMotion(); // iPhone yön kilidi açık: tutuşu sensörden bul
  startAudio();
  mode = "ride";
  // son dinlenen istasyon sürüşe çıkınca çalar
  const st = Number(store.get("radio", -1));
  if (!radio.playing && st >= 0 && st < STATIONS.length) { radio.tune(st); showRadio(); }
  if (!$("mp-sheet").hidden) toggleNet(false);
  $("garage").hidden = true;
  $("pause-menu").hidden = true;
  $("hud").hidden = false;
  $("touch").hidden = !mobile;
  placeAtSpawn();
  resetFreeCam();
  placeCamera(0, true);
  if (!store.get("freecam")) {
    store.set("freecam", 1);
    setTimeout(() => toast("Serbest kamera", mobile ? "Boş yere dokunup sürükle, iki parmakla yakınlaş"
      : "Fareyle sürükle, tekerlekle yakınlaş · C sıfırlar"), 1500);
  }
  report("start", { bike: currentId });
}
function toGarage() {
  cancelGetUp();
  ragdoll.stop();
  hideFeed();
  hideShopPrompts();
  missions.cancelHill();
  missions.cancelDelivery();
  police?.reset();
  renderWanted();
  $("crash-prompt").hidden = true;
  mode = "garage";
  $("garage").hidden = false;
  $("hud").hidden = true;
  $("touch").hidden = true;
  $("pause-menu").hidden = true;
  input.release();
  placeGarage();
  renderGarage();
  engine.suspend(false);
}
function pause(on) {
  if (on && mode !== "ride") return;
  if (!on && mode !== "paused") return;
  hideFeed();
  if (on) hideShopPrompts();
  mode = on ? "paused" : "ride";
  if (on) hush();
  $("pause-menu").hidden = !on;
  input.release();
  engine.suspend(on);
}
$("start").addEventListener("click", startRide);
// Dönük ekranda baş aşağı görünüyorsa 180° çevir (sensör izni yoksa)
$("flip").addEventListener("click", () => { setFlip(!view.flip); toast(view.flip ? "Görüntü çevrildi" : "Görüntü düz"); });
// iPhone Safari'de tam ekran yok: bir kez "Ana Ekrana Ekle" ipucu
const standalone = navigator.standalone || matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches;
if (isIOS && !standalone && !store.get("a2hs", "")) {
  $("a2hs").hidden = false;
  $("a2hs-close").addEventListener("click", () => { $("a2hs").hidden = true; store.set("a2hs", 1); });
}
// iPhone sessiz anahtarı açıkken de oyun sesi çalsın (Safari 16.4+)
if (navigator.audioSession) try { navigator.audioSession.type = "playback"; } catch {}
$("pause").addEventListener("click", () => pause(true));
$("resume").addEventListener("click", () => pause(false));
$("restart").addEventListener("click", () => { pause(false); placeAtSpawn(); placeCamera(0, true); });
$("to-garage").addEventListener("click", toGarage);
$("weather-btn").addEventListener("click", () => {
  const w = weather.cycleWeather();
  toast(weather.label, `Hava: ${w} (T: vakit değiştir)`);
});
$("weather-btn").addEventListener("contextmenu", (e) => {
  e.preventDefault();
  const n = weather.cycleTime();
  toast(weather.label, `Vakit: ${n}`);
});
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(true); });
addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement) return; // kod yazılırken oyun tuşları çalışmasın
  if (mode === "cutscene") { if (e.code === "Enter" || e.code === "Escape" || e.code === "Space") endCutscene(); return; }
  if (shopPanel.open) { if (shopPanel.key(e)) e.preventDefault(); return; }
  if (e.code === "KeyG" && (mode === "ride" || mode === "walk")) { if (feedTarget) feedCat(); else openShop(); return; }
  if (e.code === "KeyB" && (mode === "ride" || mode === "walk")) { toggleCourier(); return; }
  if (e.code === "KeyT" && (mode === "ride" || mode === "walk" || mode === "garage")) {
    const n = weather.cycleTime();
    toast(weather.label, `Vakit: ${n}`);
    return;
  }
  if (e.code === "KeyY" && (mode === "ride" || mode === "walk" || mode === "garage")) {
    const w = weather.cycleWeather();
    toast(weather.label, `Hava: ${w}`);
    return;
  }
  if (mode === "garage") {
    if (e.code === "Escape" && !$("g-settings").hidden) { toggleSettings(false); return; }
    if (e.target?.tagName === "INPUT") return; // kilit kodu yazarken
    if (e.code === "Enter") startRide();
    if (e.code === "ArrowLeft") cycle(-1);
    if (e.code === "ArrowRight") cycle(1);
  } else if (mode === "map") {
    if (e.code === "Escape" || e.code === "KeyM") closeMap();
    else if (e.code === "Equal" || e.code === "NumpadAdd") bigMap.zoomBy(1.6);
    else if (e.code === "Minus" || e.code === "NumpadSubtract" || e.code === "Slash") bigMap.zoomBy(1 / 1.6);
  } else if (mode === "walk") {
    if (e.code === "KeyH") playerHorn(); // diğer yürüme tuşlarını Walk işler
  } else if (e.code === "KeyM") openMap();
  else if (e.code === "KeyH") playerHorn();
  else if (e.code === "KeyQ" && (mode === "ride" || mode === "garage")) cycleRadio();
  else if (e.code === "KeyE" && mode === "ride") { if (bike.wrecked) repairCar(); else if (bike.crashed) getUp(); else startWash(); }
  else if (e.code === "Escape" || e.code === "KeyP") pause(mode === "ride");
  else if (e.code === "KeyR" && mode === "ride") { placeAtSpawn(); placeCamera(0, true); }
  else if (e.code === "KeyC" && mode === "ride") resetFreeCam(true);
  else if (e.code === "KeyF" && mode === "ride") startWalk();
});

// ---------- Kamera ----------
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
let camYaw = 0, shake = 0, kick = 0, wheelieCam = 0;
// ---------- Serbest kamera ----------
// Sürerken ekranın boş yerini sürükle (fare ya da parmak): kamera motorun
// çevresinde döner/eğilir. Tekerlek ya da iki parmak: yakınlaş. Bırakıp
// sürünce 2,5 sn sonra arkaya döner (motor dururken açı kalır). Çift
// tıklama / çift dokunma ya da C: sıfırla.
const freeCam = { yaw: 0, pitch: 0, zoom: 1, idle: 99, ptrs: new Map(), pinch: 0, tapEnd: 0, down: null };
const FC_PITCH = [-0.3, 1.15], FC_ZOOM = [0.55, 2.4];
function resetFreeCam(zoom = false) {
  freeCam.yaw = 0;
  freeCam.pitch = 0;
  if (zoom) freeCam.zoom = 1;
}
{
  const cv = $("view");
  const clamp = (v, [a, b]) => Math.min(b, Math.max(a, v));
  const pinchDist = () => {
    const [a, b] = [...freeCam.ptrs.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  cv.addEventListener("pointerdown", (e) => {
    if (mode !== "ride" || ragdoll.active) return;
    const now = performance.now();
    // çift dokunma: iki kısa, kıpırdamayan dokunuş art arda
    if (freeCam.ptrs.size === 0 && e.pointerType !== "mouse" && now - freeCam.tapEnd < 300) resetFreeCam(true);
    if (freeCam.ptrs.size === 0) freeCam.down = { t: now, ...pt(e) };
    else freeCam.down = null; // ikinci parmak: dokunuş sayılmaz
    freeCam.ptrs.set(e.pointerId, pt(e));
    try { cv.setPointerCapture(e.pointerId); } catch { /* yoksay */ }
    if (freeCam.ptrs.size === 2) freeCam.pinch = pinchDist();
    freeCam.idle = 0;
  });
  cv.addEventListener("pointermove", (e) => {
    const prev = freeCam.ptrs.get(e.pointerId);
    if (!prev) return;
    const cur = pt(e);
    freeCam.ptrs.set(e.pointerId, cur);
    freeCam.idle = 0;
    if (freeCam.ptrs.size === 1) {
      const k = e.pointerType === "mouse" ? 0.006 : 0.009;
      freeCam.yaw -= (cur.x - prev.x) * k;
      freeCam.yaw = Math.atan2(Math.sin(freeCam.yaw), Math.cos(freeCam.yaw));
      freeCam.pitch = clamp(freeCam.pitch + (cur.y - prev.y) * k * 0.8, FC_PITCH);
    } else if (freeCam.ptrs.size === 2) {
      const d = pinchDist();
      if (freeCam.pinch > 0 && d > 0) freeCam.zoom = clamp(freeCam.zoom * (freeCam.pinch / d), FC_ZOOM);
      freeCam.pinch = d;
    }
  });
  const up = (e) => {
    if (!freeCam.ptrs.has(e.pointerId)) return;
    const d = freeCam.down, q = pt(e);
    freeCam.tapEnd = d && freeCam.ptrs.size === 1 && performance.now() - d.t < 250 && Math.hypot(q.x - d.x, q.y - d.y) < 12
      ? performance.now() : 0;
    freeCam.ptrs.delete(e.pointerId);
    freeCam.pinch = freeCam.ptrs.size === 2 ? pinchDist() : 0;
  };
  cv.addEventListener("pointerup", up);
  cv.addEventListener("pointercancel", up);
  cv.addEventListener("dblclick", () => { if (mode === "ride") resetFreeCam(true); });
  cv.addEventListener("wheel", (e) => {
    if (mode !== "ride") return;
    e.preventDefault();
    freeCam.zoom = clamp(freeCam.zoom * Math.exp(e.deltaY * 0.0012), FC_ZOOM);
    freeCam.idle = 0;
  }, { passive: false });
  cv.style.touchAction = "none";
}

// Garaj sahnesinin merkezi, ekran ortasına göre NDC olarak (x sağa, y yukarı)
let stageNdc = { x: 0.32, y: 0 }, stageAt = 0;
function garageStage() {
  const now = performance.now();
  if (now - stageAt < 250) return stageNdc;
  stageAt = now;
  const el = document.querySelector("#garage .g-stage");
  if (!el || $("garage").hidden) return stageNdc;
  const r = rect(el);
  if (r.width < 10) return stageNdc;
  stageNdc = { x: ((r.left + r.width / 2) / view.w) * 2 - 1, y: -(((r.top + r.height / 2) / view.h) * 2 - 1) };
  return stageNdc;
}
function placeCamera(dt, snap = false) {
  const p = bike.object.position;
  const gy = cityMap.groundAt(p.x, p.z); // yokuşta kamera zeminle yükselir
  if (mode === "garage") {
    orbit += dt * (orbitDrag ? 0 : 0.18);
    const r = (mobile ? 3.9 : 4.4) * (bike.car ? 1.75 : 1);
    tmp.set(p.x + Math.sin(orbit + bike.yaw) * r, gy + 1.25 + (bike.car ? 0.6 : 0), p.z + Math.cos(orbit + bike.yaw) * r);
    camPos.lerp(tmp, snap ? 1 : 1 - Math.exp(-dt * 4));
    camera.position.copy(camPos);
    // Motor kartın yanındaki boş sahnenin ortasında dursun: bakış noktası,
    // sahne merkezinin ekran ortasından sapması kadar kaydırılır (NDC → dünya).
    camera.fov = baseFov() - 8;
    camera.updateProjectionMatrix();
    const st = garageStage();
    const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = camPos.distanceTo(tmp.set(p.x, gy + 0.75, p.z));
    const right = new THREE.Vector3().subVectors(p, camPos).setY(0).normalize().cross(THREE.Object3D.DEFAULT_UP);
    camera.lookAt(tmp.addScaledVector(right, -st.x * tv * camera.aspect * dist).setY(gy + 0.75 - st.y * tv * dist));
    return;
  }
  if (mode === "dead" && dead?.body) {
    const h = dead.body.joint(J.pelvis);
    camYaw += dt * 0.3;
    tmp.set(h.x + Math.sin(camYaw) * 4.5, h.y + 3.2, h.z + Math.cos(camYaw) * 4.5);
    const kc = cityMap.clampCamera(h.x, h.z, tmp.x, tmp.z, tmp.y);
    if (kc < 1) { tmp.x = h.x + (tmp.x - h.x) * kc; tmp.z = h.z + (tmp.z - h.z) * kc; }
    camPos.lerp(tmp, snap ? 1 : 1 - Math.exp(-dt * 2));
    camera.position.copy(camPos);
    camera.lookAt(h);
    return;
  }
  if (ragdoll.active || getUpAnim) {
    // Kaza: kamera düşen sürücüye döner, yavaşça çevresinde dolanır (kalkarken de)
    const h = getUpAnim ? getUpAnim.pelvis : ragdoll.hips;
    camYaw += dt * 0.25;
    const hg = cityMap.groundAt(h.x, h.z);
    tmp.set(h.x + Math.sin(camYaw) * 5.5, Math.max(hg + 1.4, h.y + 2.2), h.z + Math.cos(camYaw) * 5.5);
    const kc = cityMap.clampCamera(h.x, h.z, tmp.x, tmp.z, tmp.y);
    if (kc < 1) { tmp.x = h.x + (tmp.x - h.x) * kc; tmp.z = h.z + (tmp.z - h.z) * kc; }
    camPos.lerp(tmp, snap ? 1 : 1 - Math.exp(-dt * 3));
    camLook.lerp(tmp.set(h.x, h.y + 0.2, h.z), snap ? 1 : 1 - Math.exp(-dt * 6));
    kick *= Math.exp(-dt * 6);
    camera.position.copy(camPos);
    camera.position.y += Math.sin((shake += dt * 30) * 1.3) * kick * 0.08;
    camera.lookAt(camLook);
    camera.fov += (baseFov() - camera.fov) * Math.min(1, dt * 3);
    camera.updateProjectionMatrix();
    return;
  }
  let d = bike.yaw - camYaw;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  camYaw = snap ? bike.yaw : camYaw + d * (1 - Math.exp(-dt * 5.5));
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
  const s01 = Math.min(1, bike.speed / 45);
  // serbest kamera: bırakılınca, motor gidiyorsa arkaya döner
  freeCam.idle += dt;
  if (freeCam.ptrs.size === 0 && freeCam.idle > 2.5 && bike.speed > 2) {
    const k = 1 - Math.exp(-dt * 1.8);
    freeCam.yaw -= freeCam.yaw * k;
    freeCam.pitch -= freeCam.pitch * k;
  }
  const fcw = Math.min(1, (Math.abs(freeCam.yaw) + Math.abs(freeCam.pitch)) * 2.5); // serbest bakış ağırlığı
  const oy = camYaw + freeCam.yaw, ofx = -Math.sin(oy), ofz = -Math.cos(oy);
  const cpi = Math.cos(freeCam.pitch), spi = Math.sin(freeCam.pitch);
  const back = (4.6 + s01 * 1.6) * freeCam.zoom * (bike.car ? 1.55 : 1);
  const lift = bike.pitch * 0.9;
  // Ön kalkınca kamera alçalır ve yana kayar: siluet görünsün
  wheelieCam += ((bike.pitch > 0.08 ? 1 : 0) - wheelieCam) * (snap ? 1 : 1 - Math.exp(-dt * 2.5));
  const side = wheelieCam * 1.6;
  const hb = back * cpi * (1 - wheelieCam * 0.2);
  const cx_ = p.x - ofx * hb - ofz * side, cz_ = p.z - ofz * hb + ofx * side;
  const cgc = cityMap.groundAt(cx_, cz_);
  const cg = Math.max(gy, cgc);
  tmp.set(cx_, Math.max(cg + 1.7 + (bike.car ? 0.7 : 0) + s01 * 0.35 - wheelieCam * 0.55 + spi * back, cgc + 0.45), cz_);
  camPos.lerp(tmp, snap ? 1 : 1 - Math.exp(-dt * (freeCam.ptrs.size ? 14 : 8)));
  tmp.set(p.x + fx * 6, cityMap.groundAt(p.x + fx * 6, p.z + fz * 6) + 0.95 + lift, p.z + fz * 6);
  if (fcw > 0) tmp.lerp(tmp2.set(p.x, gy + 0.9, p.z), fcw); // döndürünce motora bak
  camLook.lerp(tmp, snap ? 1 : 1 - Math.exp(-dt * 10));
  // Kamera binaların içine girmesin: motordan kameraya ilk duvarda dur
  const kc = cityMap.clampCamera(p.x, p.z, camPos.x, camPos.z, camPos.y - gy);
  if (kc < 1) {
    camPos.x = p.x + (camPos.x - p.x) * kc;
    camPos.z = p.z + (camPos.z - p.z) * kc;
  }
  camera.position.copy(camPos);
  shake += dt * 30;
  kick *= Math.exp(-dt * 6);
  const amp = s01 * s01 * 0.02 + kick * 0.08;
  camera.position.y += Math.sin(shake * 1.3) * amp;
  camera.position.x += Math.sin(shake * 0.9) * amp * 0.6;
  camera.lookAt(camLook);
  camera.fov += (baseFov() + s01 * 14 - camera.fov) * Math.min(1, dt * 3);
  camera.updateProjectionMatrix();
  camera.rotateZ(bike.lean * 0.22);
}

// ---------- Bildirimler ----------
let toastTimer = 0;
function toast(title, sub = "") {
  $("toast").innerHTML = sub ? `${title}<small>${sub}</small>` : title;
  $("toast").classList.add("show");
  toastTimer = 1.8;
}
const buzz = (p) => { if (mode === "ride" && navigator.vibrate) navigator.vibrate(p); };

function handleEvents() {
  for (const e of bike.events) {
    if (e === "shift") { engine.shift(); buzz(8); }
    else if (e === "reverse") {
      buzz(15);
      if (!store.get("reverse")) { store.set("reverse", 1); toast("Geri vites", "Fren basılıyken geri gider, gaz verince ileri"); }
    }
    else if (e === "land") { engine.thump(0.5); buzz(20); kick = 1; }
    else if (e === "hit") { engine.thump(0.3); buzz(30); kick = 0.6; }
    else if (e === "crash") {
      if (bike.crashReason === "loop") {
        ouch();
        const f = -Math.sin(bike.yaw) * bike.speed, g = -Math.cos(bike.yaw) * bike.speed;
        ragdoll.start(bike.model, new THREE.Vector3(f * 0.6, 0.5, g * 0.6), -0.6);
        hurt(10);
      }
      if (bike.crashReason !== "loop") continue;
      engine.thump(1); buzz([60, 40, 90]); kick = 1.5;
      toast("Devrildin", "Ön fazla kalktı, gazı erken kes");
      report("crash", { bike: currentId });
    } else if (e.wheelie && mode === "ride") {
      const { dist } = e.wheelie;
      const isBest = dist > bestWheelie(currentId) && dist > 8;
      if (isBest) store.set(`wheelie.${currentId}`, dist.toFixed(1));
      if (!AUTO && dist >= 12) {
        const base = Math.min(60, Math.max(10, Math.round(dist / 3 / 5) * 5));
        const total = base + (isBest ? 25 : 0);
        addMoney(total, isBest ? "Tek Teker Rekoru" : `${Math.round(dist)} m Tek Teker`);
        if (isBest) toast(`${Math.round(dist)} m ön kaldırma · +${total} ₺`, "Bu motorla en uzunu");
      } else if (isBest) {
        toast(`${Math.round(dist)} m ön kaldırma`, "Bu motorla en uzunu");
      }
    } else if (e.drift && mode === "ride" && !AUTO) {
      if (clock - lastDriftPay > 2.5) {
        const pay = Math.min(40, Math.max(10, Math.round((e.drift.time * 14 + e.drift.speed * 0.45) / 5) * 5));
        lastDriftPay = clock;
        addMoney(pay, "Temiz Drift");
      }
    }
  }
}

// ---------- Oyun adımı (çizimden bağımsız; testte hızlı simülasyon için) ----------
function step(dt) {
  weather.brake = mode === "ride" ? input.brake : 0;
  if (mode === "paused" || mode === "map") return null;
  if (mode === "cutscene") { updateCutscene(dt); animals.update(dt, null); return null; }
  if (mode === "walk") {
    weather.update(dt, bike, camera, true);
    traffic.update(dt, bike, false);
    fx?.update(dt, bike, ZERO, surface, false);
    walk.update(dt);
    if (!params.has("nocrash")) checkWalkerHit();
    updateLife(dt);
    updateGore(dt);
    checkCats();
    {
      const mr = missions.update(dt, { x: walk.pos.x, z: walk.pos.z, speed: 0 }, { riding: false, crashed: false, dead: !!dead });
      if (mr.delivered) { hp = Math.min(100, hp + 15); renderHp(); }
      if (mr.earned > 0) addMoney(mr.earned, mr.delivered ? "Kurye Teslimatı" : "");
      if (earnTimer > 0 && (earnTimer -= dt) <= 0) $("earn-pop")?.classList.remove("show");
      updateMissionUi();
    }
    return null;
  }
  if (mode === "dead") {
    traffic.update(dt, bike, false);
    fx?.update(dt, bike, ZERO, surface, false);
    updateLife(dt);
    updateGore(dt);
    return null;
  }
  clock += dt;
  weather.update(dt, bike, camera, mode === "ride" || mode === "walk");
  traffic.update(dt, bike, mode === "ride");
  updateLife(dt);
  if (mode === "garage") {
    if (!$("hp-meter").hidden) renderHp();
    bike.update(dt, ZERO);
    followGround(dt);
    fx?.update(dt, bike, ZERO, surface, false);
    return null;
  }
  if (AUTO) pilot.drive(bike, input, dt);
  else input.update(dt);
  // Çakırkeyif: direksiyona yavaş, düzensiz salınım eklenir (girdinin kendisi bozulmaz)
  const steer0 = input.steer;
  if (tipsy > 0 && !AUTO) {
    const k = Math.min(1, tipsy / 12) * Math.min(1, bike.speed / 6);
    input.steer = Math.max(-1, Math.min(1, steer0 + k * (0.34 * Math.sin(clock * 1.1) + 0.16 * Math.sin(clock * 2.9 + 1))));
  }
  bike.update(dt, bike.wrecked || dead ? ZERO : input);
  input.steer = steer0;
  carSmoke(dt);
  handleEvents();
  fx?.update(dt, bike, input, surface, true);
  if (bike.crashed > 0 && !ragdoll.active && !getUpAnim && bike.crashed > 1.6) respawnHere();
  ragdoll.update(dt);
  if (getUpAnim && getUpAnim.update(dt, (x, z) => cityMap.groundAt(x, z))) finishGetUp();
  if (ragdoll.active) {
    const ready = bike.crashed > 1.2 && ragdoll.settled;
    if (ready && $("crash-prompt").hidden && !getUpBusy && !dead && !getUpAnim) $("crash-prompt").hidden = false;
    if (ready && AUTO && bike.crashed > 2.5) getUp();
  }
  const p = bike.object.position;
  // Binalar, ağaçlar, katı eşyalar ve trafikteki araçlar: dışarı it, yana kaydır.
  // Kaldırıma ve parka çıkılabilir; yol kenarı (kind "edge") yalnız kaydırır.
  // Araba uzun: gövde boyunca ön, orta, arka üç çember
  let wall = null;
  for (const o of bike.car ? [0, 1.6, -1.6] : [0]) {
    const fx_ = -Math.sin(bike.yaw) * o, fz_ = -Math.cos(bike.yaw) * o;
    const qx = p.x + fx_, qz = p.z + fz_;
    const h = cityMap.collideBike(qx, qz, bike.radius) || police?.collide(qx, qz, bike.radius - 0.05) || checkpoints?.collide(qx, qz, bike.radius - 0.05);
    if (h) {
      const radius = bike.radius - (h.car ? .05 : 0);
      wall = { ...h, x: h.x - fx_, z: h.z - fz_, ox: fx_, oz: fz_,
        px: h.x - radius * h.nx, pz: h.z - radius * h.nz };
      break;
    }
  }
  const beforeKmh = Math.round(bike.speed * 3.6);
  let response = null;
  if (wall) {
    p.x = wall.x;
    p.z = wall.z;
    if (wall.kind === "edge") {
      if (bike.speed > 2 && !bike.crashed) bike.hitWall(-wall.nz, wall.nx);
    } else response = resolveImpact(bike, wall);
  }
  const collision = traffic.finishStep(bike);
  if (collision && (!response || collision.result.close > response.close)) {
    wall = collision.hit;
    response = collision.result;
  }
  if (response) {
    const { close, vx, vz } = response;
    if (wall.police && close > 2 && clock - policeHitAt > 3) { policeHitAt = clock; wanted(1, "Ekip otosuna çarptın!"); }
    if (bike.car && close > CAR_HIT) {
      if (clock - carHitAt > 0.6) carCrash(close, wall);
      carHitAt = clock;
    } else if (!bike.crashed && !bike.car && close > (wall.car ? CRASH_CAR : CRASH_WALL) && !params.has("nocrash")) {
      crashRider(wall.car ? "car" : "wall", new THREE.Vector3(vx, 0, vz));
      engine.thump(1); buzz([60, 40, 90]); kick = 1.5;
      toast(wall.car ? "Araca çarptın" : HIT_TEXT[wall.kind] || "Çarptın", "Yavaşla, kalkıp motora bin");
      report("crash", { bike: currentId, reason: wall.car ? "car" : "wall", v: +close.toFixed(1) });
      lastCrash = { reason: wall.car ? "car" : "wall", v: +close.toFixed(1), x: +p.x.toFixed(1), z: +p.z.toFixed(1), kmh: beforeKmh, t: +clock.toFixed(1), nx: wall.nx, nz: wall.nz, car: wall.car };
    }
  }
  followGround(dt);
  if (mode === "ride" && !dead) checkRunOver();
  updateGore(dt);
  if (mode === "ride") {
    checkPois();
    checkCats();
    {
      const mr = missions.update(dt, { x: p.x, z: p.z, speed: bike.speed }, { riding: true, crashed: bike.crashed > 0, dead: !!dead });
      if (mr.delivered) { hp = Math.min(100, hp + 15); renderHp(); }
      if (mr.eds && !AUTO) {
        flashEds();
        toast(
          mr.eds.record ? `EDS Rekoru! ${mr.eds.kmh} km/s · +${mr.eds.pay} ₺` : `EDS Flaş! ${mr.eds.kmh} km/s · +${mr.eds.pay} ₺`,
          mr.eds.name
        );
      }
      if (mr.earned > 0 && !AUTO) {
        const lbl = mr.eds ? (mr.eds.record ? `EDS Rekoru ${mr.eds.kmh} km/s` : `EDS ${mr.eds.kmh} km/s`)
          : mr.hillDone ? "Tepe Tırmanışı" : mr.delivered ? "Kurye Teslimatı" : "";
        addMoney(mr.earned, lbl);
      }
      if (earnTimer > 0 && (earnTimer -= dt) <= 0) $("earn-pop")?.classList.remove("show");
      updateMissionUi();
    }
    if (cutPending && !bike.crashed && !dead) playCutscene(cutPending);
    // toprak yolda motor çok daha çabuk kirlenir
    dirtOf().ride(dt, bike.speed * (surface === "dirt" ? 4 : 1));
  }
  const loc = track.locate(p.x, p.z);
  // Tur: rota üstündeyken başlangıç çizgisi ileri yönde geçilince
  if (loc.dist < 12 && loc.prev > track.n - 40 && loc.i < 40) {
    if (lap > 0) {
      const t = clock - lapStart;
      laps.push(+t.toFixed(2));
      report("lap", { lap, t: +t.toFixed(2), bike: currentId });
      if (!AUTO && t < bestLap(currentId)) {
        store.set(`best.${currentId}`, t.toFixed(3));
        toast(fmt(t), "Bu motorla en iyi tur");
      }
    }
    lap++;
    lapStart = clock;
  }
  return loc;
}

// ---------- Zemin: yokuş, hız kesici, yüzey ----------
let wasCurb = false;
let groundPitch = 0, onBump = false, bumpWarned = false, surface = "asphalt", plankAcc = 0;
function followGround(dt) {
  const p = bike.object.position;
  const fx = -Math.sin(bike.yaw), fz = -Math.cos(bike.yaw);
  const y = cityMap.groundAt(p.x, p.z);
  surface = cityMap.ground.surf;
  bike.wetness = weather.wetness;
  bike.rough = surface === "dirt" || surface === "grass" ? 1 : surface === "cobble" ? 0.25 : 0;
  const yF = cityMap.groundAt(p.x + fx * 0.8, p.z + fz * 0.8), yB = cityMap.groundAt(p.x - fx * 0.8, p.z - fz * 0.8);
  const g = Math.max(-0.4, Math.min(0.4, (yF - yB) / 1.6));
  bike.grade = bike.crashed ? 0 : g;
  bike.followHeight(Math.max(y, (yF + yB) / 2) + 0.02, dt);
  groundPitch += (Math.atan(g) - groundPitch) * Math.min(1, dt * 14);
  bike.object.rotation.x = bike.crashed ? 0 : groundPitch;
  const onCurb = surface === "sidewalk" || surface === "grass";
  if (mode !== "ride" || bike.crashed) { wasCurb = onCurb; return; }
  if (onCurb !== wasCurb && bike.speed > 2) {
    // bordürden çıkış/iniş: tok darbe ve yaylanma
    kick = Math.max(kick, 0.3 + bike.speed / 25);
    engine.thump(Math.min(0.8, 0.25 + bike.speed / 30));
    bike.suspRate += onCurb ? -.85 : .55;
    buzz(25);
  }
  wasCurb = onCurb;
  if (surface === "grass" && bike.speed > 3) kick = Math.max(kick, 0.05 + bike.speed / 140);
  // Hız kesici: sarsıntı, tok ses; hızlıysan uyarı
  const bh = cityMap.ground.bumpAt(p.x, p.z);
  if (bh > 0.03 && !onBump && bike.speed > 4) {
    onBump = true;
    kick = Math.max(kick, 0.35 + bike.speed / 18);
    engine.thump(Math.min(1, 0.3 + bike.speed / 25));
    bike.suspRate -= Math.min(1.3, bike.speed * .075);
    buzz(35);
    if (bike.speed > 16 && !bumpWarned) { bumpWarned = true; toast("Hız kesici!", "Maganda olma, yavaşla"); }
  } else if (bh < 0.01) onBump = false;
  // Yüzey: parke taşı titretir, iskele tahtaları tıkırdar
  if (surface === "cobble" && bike.speed > 3) kick = Math.max(kick, 0.12 + bike.speed / 70);
  if (surface === "dirt" && bike.speed > 3) kick = Math.max(kick, 0.06 + bike.speed / 120);
  if (surface === "wood" && bike.speed > 2) {
    plankAcc += bike.speed * dt;
    if (plankAcc > 1.4) { plankAcc = 0; engine.thump(0.12); kick = Math.max(kick, 0.12); }
  }
}

// ---------- Gösterge ----------
const ARC = (t0, t1) => {
  const pt = (t) => [100 - 80 * Math.cos(t * Math.PI), 100 - 80 * Math.sin(t * Math.PI)];
  const [x0, y0] = pt(t0), [x1, y1] = pt(t1);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)} A80 80 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
};
function drawHud() {
  $("kmh").textContent = Math.round(bike.speed * 3.6);
  const n = bike.speed < 0.5 && bike.gear === 1 && !bike.reverse;
  $("gear").textContent = bike.reverse ? "R" : n ? "N" : bike.gear;
  $("gear").classList.toggle("n", n);
  const rr = bike.rpm / bike.phys.redline;
  const lit = Math.round(rr * 24);
  revSegs.forEach((el, i) => el.classList.toggle("on", i < lit));
  $("revbar").classList.toggle("shift", rr > 0.94 && bike.gear < 6 && Math.floor(clock * 12) % 2 === 0);
  $("lap").textContent = lap ? `Tur ${lap}` : "Isınma turu";
  $("time").textContent = fmt(clock - lapStart);
  const bl = bestLap(currentId);
  $("best").textContent = isFinite(bl) ? `En iyi ${fmt(bl)}` : "";
  // küçük harita telefonda iki karede bir (2B canvas çizimi ucuz değil)
  if (!mobile || (hudFrame++ & 1) === 0) minimap.draw(bike.object.position.x, bike.object.position.z, bike.yaw, activeRoute, police?.active ? police.blips() : null, checkpoints?.list, net.active ? net.blips() : null);
  updateDirtMeter();

  const w = $("wheelie");
  const up = bike.pitch > 0.04 && !bike.crashed;
  w.hidden = !up;
  if (up) {
    const span = bike.thB + 0.1;
    $("wheelie-zone").setAttribute("d", ARC(Math.max(0, (bike.thB - 0.3) / span), (bike.thB - 0.06) / span));
    $("wheelie-needle").style.transform = `rotate(${-90 + 180 * Math.min(1, bike.pitch / span)}deg)`;
    w.classList.toggle("danger", bike.pitch > bike.thB - 0.04);
    $("wheelie-dist").textContent = `${Math.round(bike.wheelie.dist)} m`;
  }
}

// ---------- Döngü ----------
await selectBike(currentId);
placeCamera(0, true);
$("loading").classList.add("done");
if (params.has("nomenu")) startRide();
else {
  renderGarage();
  if (!params.has("nocut") && !params.has("auto")) Promise.resolve(window.acilis).then(() => playCutscene("giris"));
}

let last = performance.now();
let frames = 0, statAt = last, lowFpsFor = 0;
renderer.setAnimationLoop((now) => {
  // 120 Hz ekranlarda (iPhone 15 Pro, S25) telefonda 60 fps yeter: GPU ve pil yarı yarıya
  if (mobile && now - last < 15.5) return;
  const elapsed = now - last;
  const dt = Math.min(0.05, elapsed / 1000);
  last = now;
  // Düşük kare hızında ince gövdeleri tek adımda atlamayı önle.
  const parts = mode === "ride" ? Math.max(1, Math.ceil(dt * (bike.speed + 36) / 1.15)) : 1;
  let loc;
  for (let i = 0; i < parts; i++) loc = step(dt / parts);
  net.update(dt);
  radioLevel(dt);
  if (sea) {
    const su = sky.material.uniforms;
    sea.update(now / 1000, { sunDir: weather.sunDir, top: su?.top?.value, horizon: su?.horizon?.value, sunColor: sun.color, sunInt: sun.intensity, night: weather.night });
  }
  harbor.update(dt, { night: weather.night, camera });
  if (camera.position.y > 20) flagWave(now / 1000); // yalnız tepeye yakınken dalgalandır
  if (grass) {
    if (mode === "walk") grassPush.set(walk.pos.x, walk.gy ?? 0, walk.pos.z);
    else grassPush.copy(bike.object.position);
    grass.update(now / 1000, camera.position, grassPush);
  }
  balconies?.update(dt, camera.position);
  if (mode === "ride") drawHud();
  if (toastTimer > 0 && (toastTimer -= dt) <= 0) $("toast").classList.remove("show");
  engine.update(bike.rpm, mode === "garage" ? 0 : bike.throttle, bike.speed);
  if (fx) {
    fx.setViewport(view.h, renderer.getPixelRatio());
    fx.draw(dt, bike.speed * 3.6, mode === "ride" && !bike.crashed);
  }

  const p = bike.object.position;
  sun.position.copy(p).addScaledVector(weather.sunDir, 60);
  sun.target.position.copy(p);
  sky.position.copy(camera.position);
  if (mode !== "paused" && mode !== "map" && mode !== "walk" && mode !== "cutscene") placeCamera(dt);
  updateShopDetails();
  trees?.update(dt, now / 1000, camera);
  renderer.info.reset();
  if (cut?.video) { /* video ekranı kaplıyor: 3B sahneyi çizme */ }
  else if (POST) composer.render(dt);
  else renderer.render(scene, camera);

  frames++;
  // Fizik adımı 50 ms ile sınırlı. Grafik kararları gerçek süreye dayanmalı.
  if (document.hidden || cut?.video || elapsed > 2000) {
    frames = lowFpsFor = gfxSlow = gfxFast = 0;
    statAt = now;
    return;
  }
  if (now - statAt > 2000) {
    const fps = 1000 * frames / (now - statAt);
    if (mobile) {
      if (fps < 45) lowFpsFor++;
      else lowFpsFor = 0;
      if (lowFpsFor >= 2 && pixelRatio > 0.75) { pixelRatio = Math.max(0.75, pixelRatio - 0.25); setPR(pixelRatio); lowFpsFor = 0; }
      else if (fps > 58 && pixelRatio < MAX_PR) { pixelRatio = Math.min(MAX_PR, pixelRatio + 0.25); setPR(pixelRatio); }
    } else autoGfx(fps);
    const info = renderer.info.render;
    report("stat", { fps: +fps.toFixed(1), kmh: Math.round(bike.speed * 3.6), lap, idx: loc?.i, mode,
      calls: info.calls, tris: info.triangles, pr: pixelRatio, bike: currentId });
    frames = 0; statAt = now;
  }
});

/** Test: çizmeden `sec` saniye oyun simüle eder (60 Hz). */
function simulate(sec) {
  let hits = 0, crashes = 0, maxPitch = 0, maxKmh = 0;
  const hitAt = [];
  const n = Math.round(sec * 60);
  for (let k = 0; k < n; k++) {
    step(1 / 60);
    if (bike.events.includes("hit")) {
      hits++;
      const q = bike.object.position;
      if (hitAt.length < 40) hitAt.push([Math.round(q.x), Math.round(q.z), Math.round(bike.speed * 3.6)]);
    }
    if (bike.events.includes("crash")) crashes++;
    maxPitch = Math.max(maxPitch, bike.pitch);
    maxKmh = Math.max(maxKmh, bike.speed * 3.6);
  }
  placeCamera(0, true);
  return { kmh: Math.round(bike.speed * 3.6), maxKmh: Math.round(maxKmh), lap, laps: [...laps], idx: track.idx, hits, crashes,
    maxPitch: +(maxPitch * 57.3).toFixed(1), gear: bike.gear, hitAt };
}

window.pmg = {
  get bike() { return bike; }, get mode() { return mode; }, track, scene, renderer, camera, input,
  ray: (x, z) => { const rc = new THREE.Raycaster(new THREE.Vector3(x, 200, z), new THREE.Vector3(0, -1, 0)); rc.camera = camera; return rc; },
  tp: (x, z, yaw = 0) => { ragdoll.stop(); $("crash-prompt").hidden = true; bike.place(x, z, yaw); followGround(0); placeCamera(0, true); },
  freeCam, placeCamera, fx, grass, balconies, trees, applyGrade, setPaint, get getUpAnim() { return getUpAnim; }, radar, radarCatch, get maganda() { return magandaPts; }, get grade() { return gradePref; }, texReady, composer, gtao, bloom, sun, applyGfx, gfx: () => ({ pref: gfxPref, tier: gfxTier, pr: pixelRatio }), startWalk, walk, animals, tekel, rally, feedCat, playCutscene, endCutscene, get cut() { return cut; }, get ambulance() { return ambulance; }, get police() { return police; }, get checkpoints() { return checkpoints; }, RADARS, wanted, hospital, harbor, get cutPending() { return cutPending; }, checkCats, startRide, toGarage, selectBike, simulate, pause, traffic, city: cityMap, openMap, closeMap, bigMap,
  get lastCrash() { return lastCrash; }, startWash, walk, crowd, roach, sfx, playerHorn, get dirt() { return dirtOf(); }, get poiTarget() { return poiTarget; },
  missions, buyTekel, toggleCourier, nav, buyBike, doner, burger, cigkofte, rally, shopPanel, openShop, buyItem, takeJob, SHOPS,
  get tipsy() { return tipsy; }, set tipsy(v) { tipsy = v; },
  get route() { return activeRoute; },
  get money() { return money; },
  set money(v) { money = Math.max(0, Math.round(v)); store.set("money", money); renderMoney(); },
  radio, cycleRadio, weather, ragdoll, getUp, blood, corpses, hurt, runOver,
  get hp() { return hp; }, set hp(v) { hp = v; renderHp(); }, get dead() { return dead; }, get runOvers() { return runOvers; },
  get orbit() { return orbit; }, set orbit(v) { orbit = v; }, net, speak, voiceStats,
};
