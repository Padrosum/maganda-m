// PMG: Padros' Motor Game — ilk prototip.
// Sahne: gün batımı şehir pisti, takip kamerası, mobil öncelikli çizim ayarları.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Bike } from "./bike.js";
import { Track } from "./track.js";
import { Input } from "./input.js";
import { EngineSound } from "./audio.js";

const canvas = document.getElementById("view");
const mobile = matchMedia("(pointer: coarse)").matches;

// --- Çizici: mobilde piksel oranı sınırlı, kenar yumuşatma yok ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const HORIZON = new THREE.Color("#d98a63");
scene.fog = new THREE.FogExp2(HORIZON.clone().lerp(new THREE.Color("#5b4a6e"), 0.35), 0.0026);

// Krom ve boya yansımaları için ortam haritası
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

// --- Gökyüzü: degrade küre + güneş parıltısı (doku yok) ---
const SUN_DIR = new THREE.Vector3(-0.55, 0.16, 0.82).normalize();
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1500, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color("#28305e") },
      mid: { value: new THREE.Color("#8a5a8c") },
      horizon: { value: HORIZON },
      sunDir: { value: SUN_DIR },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform vec3 top, mid, horizon, sunDir; varying vec3 vDir;
      void main(){ float h = clamp(vDir.y, -0.1, 1.0);
        vec3 c = mix(horizon, mid, smoothstep(0.0, 0.18, h)); c = mix(c, top, smoothstep(0.18, 0.7, h));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        c += vec3(1.0, 0.62, 0.35) * (pow(s, 600.0) * 4.0 + pow(s, 12.0) * 0.35);
        gl_FragColor = vec4(c, 1.0); }`,
  }),
);
sky.frustumCulled = false;
scene.add(sky);

// --- Işıklar: alçak gün batımı güneşi + gök/yer dolgu ---
scene.add(new THREE.HemisphereLight("#9aa6e0", "#2a1d1c", 0.55));
const sun = new THREE.DirectionalLight("#ffb07a", 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
const sc = sun.shadow.camera;
sc.left = sc.bottom = -12;
sc.right = sc.top = 12;
sc.near = 1;
sc.far = 120;
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 2000);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // Dikey ekranda dikey görüş açısını büyüt ki yol sığsın
  camera.fov = w < h ? 78 : 62;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

// --- Yükleme ---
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
  load("./city.glb"),
  load("./chopper.glb"),
  fetch("./track.json").then((r) => r.json()),
]);

const city = cityGltf.scene;
city.traverse((o) => {
  if (!o.isMesh) return;
  o.matrixAutoUpdate = false; // şehir durağan
  o.updateMatrix();
  if (["Road", "Markings", "Kerbs", "Sidewalk"].includes(o.name) || o.parent?.name === "Road") {
    o.receiveShadow = true;
  }
});
scene.add(city);

const track = new Track(trackData);
const bike = new Bike(bikeGltf);
scene.add(bike.object);
const sp = trackData.spawn;
bike.place(sp.position[0], sp.position[2], sp.yaw);
track.reset(sp.position[0], sp.position[2]);

const input = new Input();
const engine = new EngineSound();
input.firstGesture = () => engine.start();

// --- Tur sayımı ---
const hud = {
  kmh: document.getElementById("kmh"),
  lap: document.getElementById("lap"),
  time: document.getElementById("time"),
  best: document.getElementById("best"),
};
let lap = 0, lapStart = 0, best = Infinity, clock = 0;
const fmt = (t) => {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, "0")}`;
};

// --- Kamera takibi ---
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const tmp = new THREE.Vector3();
function placeCamera(dt, snap = false) {
  const b = bike.object;
  const fx = -Math.sin(bike.yaw), fz = -Math.cos(bike.yaw);
  const sp01 = Math.min(1, bike.speed / 40);
  const back = 5.2 + sp01 * 1.6;
  tmp.set(b.position.x - fx * back, 1.9 + sp01 * 0.5, b.position.z - fz * back);
  const k = snap ? 1 : 1 - Math.exp(-dt * 5);
  camPos.lerp(tmp, k);
  tmp.set(b.position.x + fx * 5, 1.0, b.position.z + fz * 5);
  camLook.lerp(tmp, snap ? 1 : 1 - Math.exp(-dt * 8));
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  // Hız hissi: görüş açısı ve hafif yatış
  const baseFov = innerWidth < innerHeight ? 78 : 62;
  camera.fov += (baseFov + sp01 * 10 - camera.fov) * Math.min(1, dt * 3);
  camera.updateProjectionMatrix();
  camera.rotateZ(bike.lean * 0.18);
}
placeCamera(0, true);

document.getElementById("loading").classList.add("done");

// --- Döngü ---
let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;

  input.update(dt);
  bike.update(dt, input);

  // Pist sınırı ve tur
  const p = bike.object.position;
  const loc = track.locate(p.x, p.z);
  const limit = track.barrier - 0.6;
  if (Math.abs(loc.lateral) > limit) {
    const s = Math.sign(loc.lateral) * limit;
    p.x = loc.px + loc.nx * s + loc.tx * loc.along;
    p.z = loc.pz + loc.nz * s + loc.tz * loc.along;
    bike.hitWall(loc.tx, loc.tz);
  }
  const n = track.n;
  if (loc.prev > n - 40 && loc.i < 40) {
    // başlangıç çizgisi ileri yönde geçildi
    if (lap > 0) {
      const t = clock - lapStart;
      if (t < best) { best = t; hud.best.textContent = `EN İYİ ${fmt(best)}`; }
    }
    lap++;
    lapStart = clock;
  }

  hud.kmh.textContent = Math.round(bike.speed * 3.6);
  hud.lap.textContent = lap ? `TUR ${lap}` : "TUR —";
  hud.time.textContent = fmt(lap ? clock - lapStart : 0);
  engine.update(bike.rpm, bike.throttle);

  // Gölge kamerası motoru izler
  sun.position.copy(p).addScaledVector(SUN_DIR, 60);
  sun.target.position.copy(p);
  sky.position.copy(camera.position);

  placeCamera(dt);
  renderer.render(scene, camera);
});

// Geliştirme için konsoldan erişim
Object.assign(window, { pmg: { bike, track, scene, renderer, camera } });
