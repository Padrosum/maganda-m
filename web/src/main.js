// PMG: Padros' Motor Game — prototip.
// Gün batımında şehir pisti, takip kamerası, mobil öncelikli çizim.
// URL seçenekleri: ?log=1 hata/durum raporunu sunucuya yollar (tools/serve.py),
// ?auto=1 otopilot oyunda da sürer (test), ?nomenu=1 başlık ekranını atlar.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Bike } from "./bike.js";
import { Track } from "./track.js";
import { Input } from "./input.js";
import { EngineSound } from "./audio.js";
import { Autopilot } from "./autopilot.js";
import { Minimap } from "./minimap.js";

const params = new URLSearchParams(location.search);
const LOG = params.has("log");
const mobile = matchMedia("(pointer: coarse)").matches;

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

const canvas = document.getElementById("view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: "high-performance" });
const MAX_PR = Math.min(devicePixelRatio, mobile ? 1.5 : 2);
let pixelRatio = MAX_PR;
renderer.setPixelRatio(pixelRatio);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const HORIZON = new THREE.Color("#e0916a");
const FOG = HORIZON.clone().lerp(new THREE.Color("#5b4a6e"), 0.45);
scene.fog = new THREE.FogExp2(FOG, 0.0024);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;

// ---------- Gökyüzü ----------
const SUN_DIR = new THREE.Vector3(-0.55, 0.16, 0.82).normalize();
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1500, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color("#1d2452") },
      mid: { value: new THREE.Color("#7c4f86") },
      horizon: { value: HORIZON },
      sunDir: { value: SUN_DIR },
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

// ---------- Işıklar ----------
scene.add(new THREE.HemisphereLight("#a0a8e6", "#3a2520", 0.7));
const sun = new THREE.DirectionalLight("#ffb27c", 2.6);
sun.castShadow = true;
const SM = mobile ? 1024 : 2048;
sun.shadow.mapSize.set(SM, SM);
const sc = sun.shadow.camera;
sc.left = sc.bottom = -10;
sc.right = sc.top = 10;
sc.near = 1;
sc.far = 120;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 2000);
const baseFov = () => (innerWidth < innerHeight ? 80 : 62);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = baseFov();
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

// ---------- Yükleme ----------
const loadText = document.getElementById("load-text");
const loader = new GLTFLoader();
const progress = {};
const load = (url) =>
  new Promise((res, rej) =>
    loader.load(url, res, (e) => {
      progress[url] = e.total ? e.loaded / e.total : 0;
      const p = Object.values(progress).reduce((a, b) => a + b, 0) / 2;
      loadText.textContent = `Yükleniyor… %${Math.round(p * 100)}`;
    }, rej),
  );

const [cityGltf, bikeGltf, trackData] = await Promise.all([
  load("./assets/city.glb"),
  load("./assets/chopper.glb"),
  fetch("./assets/track.json").then((r) => r.json()),
]);

const city = cityGltf.scene;
const SHADOW_RECEIVERS = new Set(["Road", "Markings", "Kerbs", "Sidewalk", "Barriers"]);
city.traverse((o) => {
  if (!o.isMesh) return;
  let top = o;
  while (top.parent && top.parent !== city && top.parent.name !== "PMG_City") top = top.parent;
  o.receiveShadow = SHADOW_RECEIVERS.has(top.name) || SHADOW_RECEIVERS.has(o.name);
  o.castShadow = false;
});
city.updateMatrixWorld(true);
city.traverse((o) => { o.matrixAutoUpdate = false; });
scene.add(city);

const track = new Track(trackData);
const bike = new Bike(bikeGltf);
scene.add(bike.object);
const spawn = trackData.spawn;
function respawn() {
  bike.place(spawn.position[0], spawn.position[2], spawn.yaw);
  track.reset(spawn.position[0], spawn.position[2]);
  lap = 0;
  lapStart = clock;
  input.recenterTilt();
}

const input = new Input();
const engine = new EngineSound();
input.firstGesture = () => engine.start();
const pilot = new Autopilot(track);
const minimap = new Minimap(document.getElementById("minimap"), track);

// ---------- Oyun durumu ----------
const $ = (id) => document.getElementById(id);
const hud = { kmh: $("kmh"), gear: $("gear"), lap: $("lap"), time: $("time"), best: $("best") };
let lap = 0, lapStart = 0, clock = 0;
let best = Number(localStorage.getItem("pmg.best") || Infinity);
let playing = false;
const fmt = (t) => {
  if (!isFinite(t)) return "—";
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, "0")}`;
};
const showBest = () => {
  const txt = isFinite(best) ? `EN İYİ ${fmt(best)}` : "";
  hud.best.textContent = txt;
  $("title-best").textContent = txt;
};
showBest();

function startGame() {
  engine.start();
  playing = true;
  $("title").hidden = true;
  $("hud").hidden = false;
  $("touch").hidden = !mobile;
  respawn();
  placeCamera(0, true);
  if (mobile) {
    document.documentElement.requestFullscreen?.({ navigationUI: "hide" })
      .then(() => screen.orientation?.lock?.("landscape"))
      .catch(() => {});
  }
  report("start", {});
}
function toMenu() {
  playing = false;
  $("title").hidden = false;
  $("hud").hidden = true;
  $("touch").hidden = true;
  respawn();
}
$("start").addEventListener("click", startGame);
$("restart").addEventListener("click", () => { respawn(); placeCamera(0, true); });
$("menu").addEventListener("click", toMenu);
$("tilt").addEventListener("change", async (e) => {
  if (e.target.checked && !(await input.enableTilt())) e.target.checked = false;
});
addEventListener("keydown", (e) => {
  if (e.code === "Enter" && !playing) startGame();
  if (e.code === "KeyR" && playing) { respawn(); placeCamera(0, true); }
  if (e.code === "Escape" && playing) toMenu();
});

// ---------- Kamera ----------
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const tmp = new THREE.Vector3();
let shake = 0;
function placeCamera(dt, snap = false) {
  const b = bike.object;
  const fx = -Math.sin(bike.yaw), fz = -Math.cos(bike.yaw);
  const s01 = Math.min(1, bike.speed / 40);
  const back = 5.0 + s01 * 1.8;
  tmp.set(b.position.x - fx * back, 1.85 + s01 * 0.45, b.position.z - fz * back);
  camPos.lerp(tmp, snap ? 1 : 1 - Math.exp(-dt * 5));
  tmp.set(b.position.x + fx * 6, 1.0, b.position.z + fz * 6);
  camLook.lerp(tmp, snap ? 1 : 1 - Math.exp(-dt * 9));
  // Kamera bariyerin dışına (binaların içine) taşmasın
  const cl = track.probe(camPos.x, camPos.z);
  const lim = track.barrier - 1.2;
  if (Math.abs(cl.lateral) > lim) {
    const k2 = Math.sign(cl.lateral) * lim;
    camPos.x = cl.px + cl.nx * k2 + cl.tx * cl.along;
    camPos.z = cl.pz + cl.nz * k2 + cl.tz * cl.along;
  }
  camera.position.copy(camPos);
  shake += dt * 30;
  const amp = s01 * s01 * 0.025;
  camera.position.y += Math.sin(shake * 1.3) * amp;
  camera.position.x += Math.sin(shake * 0.9) * amp * 0.6;
  camera.lookAt(camLook);
  camera.fov += (baseFov() + s01 * 12 - camera.fov) * Math.min(1, dt * 3);
  camera.updateProjectionMatrix();
  camera.rotateZ(bike.lean * 0.2);
}

respawn();
placeCamera(0, true);
document.getElementById("loading").classList.add("done");
if (params.has("nomenu")) startGame();


// ---------- Oyun adımı (çizimden bağımsız; testte hızlı simülasyon için) ----------
const laps = [];
function step(dt) {
  clock += dt;
  if (!playing || params.has("auto")) pilot.drive(bike, input, dt);
  else input.update(dt);
  bike.update(dt, input);
  const p = bike.object.position;
  const loc = track.locate(p.x, p.z);
  const limit = track.asphalt - 0.45; // bordür (kaldırım kenarı)
  if (Math.abs(loc.lateral) > limit) {
    const s = Math.sign(loc.lateral) * limit;
    p.x = loc.px + loc.nx * s + loc.tx * loc.along;
    p.z = loc.pz + loc.nz * s + loc.tz * loc.along;
    if (bike.speed > 2 && navigator.vibrate && playing) navigator.vibrate(30);
    bike.hitWall(loc.tx, loc.tz);
  }
  // Tur: başlangıç çizgisi ileri yönde geçilince
  if (loc.prev > track.n - 40 && loc.i < 40) {
    if (lap > 0) {
      const t = clock - lapStart;
      report("lap", { lap, t: +t.toFixed(2) });
      laps.push(+t.toFixed(2));
      if (playing && t < best) {
        best = t;
        localStorage.setItem("pmg.best", String(best));
        showBest();
      }
    }
    lap++;
    lapStart = clock;
  }

  return loc;
}

// ---------- Döngü ----------
let last = performance.now();
let frames = 0, frameTime = 0, statAt = 0, lowFpsFor = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  const loc = step(dt);
  const p = bike.object.position;

  if (playing) {
    hud.kmh.textContent = Math.round(bike.speed * 3.6);
    hud.gear.textContent = bike.speed < 0.5 ? "N" : `${bike.gear}. VİTES`;
    hud.lap.textContent = lap ? `TUR ${lap}` : "TUR —";
    hud.time.textContent = lap ? fmt(clock - lapStart) : "0:00.00";
    minimap.draw(p.x, p.z, bike.yaw);
  }
  engine.update(bike.rpm, bike.throttle);

  sun.position.copy(p).addScaledVector(SUN_DIR, 60);
  sun.target.position.copy(p);
  sky.position.copy(camera.position);
  placeCamera(dt);
  renderer.render(scene, camera);

  // Kare süresi: mobilde çözünürlüğü kendiliğinden ayarla
  frames++;
  frameTime += dt;
  if (now - statAt > 2000) {
    const fps = frames / frameTime;
    if (mobile) {
      if (fps < 45) lowFpsFor++;
      else lowFpsFor = 0;
      if (lowFpsFor >= 2 && pixelRatio > 0.75) { pixelRatio = Math.max(0.75, pixelRatio - 0.25); renderer.setPixelRatio(pixelRatio); lowFpsFor = 0; }
      else if (fps > 58 && pixelRatio < MAX_PR) { pixelRatio = Math.min(MAX_PR, pixelRatio + 0.25); renderer.setPixelRatio(pixelRatio); }
    }
    const info = renderer.info.render;
    report("stat", {
      fps: +fps.toFixed(1), kmh: Math.round(bike.speed * 3.6), lap, idx: loc.i,
      lateral: +loc.lateral.toFixed(2), calls: info.calls, tris: info.triangles, pr: pixelRatio, playing,
    });
    frames = 0; frameTime = 0; statAt = now;
  }
});

/** Test: çizmeden `sec` saniye oyun simüle eder (60 Hz). */
function simulate(sec) {
  let hits = 0;
  const n = Math.round(sec * 60);
  for (let k = 0; k < n; k++) {
    const before = bike.speed;
    step(1 / 60);
    if (bike.speed < before * 0.7 && before > 3) hits++;
  }
  placeCamera(0, true);
  return { kmh: Math.round(bike.speed * 3.6), lap, laps: [...laps], idx: track.idx, hits };
}

Object.assign(window, { pmg: { bike, track, scene, renderer, camera, startGame, simulate, input } });
