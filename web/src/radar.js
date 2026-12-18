// Hız kameraları (radar): yolun iki yanında direk, üstünde radar kutusu ve hız
// sınırı tabelası. Motor kamera çizgisini yol içinde geçince hız ölçülür; sınırı
// aşan flaşa yakalanır: ceza kesilir ama "maganda puanı" da kazanılır.
// Her radardan ~65 m önce iki yönde mavi "RADAR DENETİMİ" uyarı tabelası durur
// (belirteç); haritada ve küçük haritada kamera simgesiyle görünür.
// Polis noktaları: yol kenarında tepe lambası yanıp sönen park hâlinde ekip otoları;
// önlerinden çok hızlı geçen aranır (main.js wanted()).
import * as THREE from "three";
import { bakeStatic } from "./merge.js";

/** c: kamera çizgisinin ortası [x, z], d: yol yönü (birim), hw: yol yarı genişliği */
export const RADARS = [
  { id: "altay-bulvar", name: "Altay Bulvarı", town: "Altay", c: [-78, -20], d: [1, 0], hw: 9.4, limit: 70 },
  { id: "altay-kuzey", name: "Altay Kuzey Bulvarı", town: "Altay", c: [50, -150], d: [0, 1], hw: 9.4, limit: 70 },
  { id: "korfez-sahil", name: "Körfez Sahil Bulvarı", town: "Körfez", c: [1335, 20], d: [1, 0], hw: 9.4, limit: 70 },
  { id: "korfez-bulvar", name: "Körfez Bulvarı", town: "Körfez", c: [1200, -115], d: [0, 1], hw: 9.4, limit: 70 },
  { id: "korfez-liman", name: "Liman Caddesi", town: "Körfez", c: [1380, 155], d: [0, 1], hw: 5, limit: 50 },
];
export const RADAR = RADARS[0]; // eski API (testler)

/** Polis noktaları: c yol ekseninde bir nokta, d yol yönü, side +1 sağ / -1 sol kenar */
export const CHECKPOINTS = [
  { id: "altay-bulvar", name: "Altay Bulvarı Polis Noktası", c: [120, -20], d: [1, 0], hw: 9.4, side: -1, limit: 70 },
  { id: "altay-kuzey", name: "Altay Kuzey Polis Noktası", c: [50, -240], d: [0, 1], hw: 9.4, side: 1, limit: 70 },
  { id: "korfez-sahil", name: "Körfez Sahil Polis Noktası", c: [1425, 20], d: [1, 0], hw: 9.4, side: 1, limit: 70 },
  { id: "korfez-bulvar", name: "Körfez Bulvarı Polis Noktası", c: [1200, 125], d: [0, 1], hw: 9.4, side: -1, limit: 70 },
];

/** Körfez Yolu'na (dağ geçidi) radar ve polis çevirmesi: şeridin ortasından */
export function addHighway(ribbon) {
  const P = ribbon?.pts;
  if (!P || P.length < 120 || RADARS.some((R) => R.id === "korfez-yolu")) return;
  const at = (i) => {
    const a = P[Math.max(0, i - 3)], b = P[Math.min(P.length - 1, i + 3)];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
    return { c: [P[i][0], P[i][1]], d: [dx / L, dz / L] };
  };
  const ir = Math.round(P.length * 0.38), ic = Math.round(P.length * 0.7);
  RADARS.push({ id: "korfez-yolu", name: "Körfez Yolu", town: "Körfez Yolu", ...at(ir), hw: ribbon.hw, limit: 90, along: P, idx: ir });
  CHECKPOINTS.push({ id: "korfez-yolu", name: "Körfez Yolu Polis Çevirmesi", ...at(ic), hw: ribbon.hw - 3.2, side: 1, limit: 90 });
}

function limitSign(limit) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#d0141c"; g.lineWidth = 14;
  g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "#111"; g.font = "bold 58px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(String(limit), 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Kamera simgesi (tuval): uyarı tabelası, harita ve küçük harita ortak çizer */
export function drawCamera(g, x, y, w, col = "#fff") {
  g.save();
  g.translate(x, y);
  g.fillStyle = col;
  const u = w / 10;
  g.beginPath();
  g.roundRect(-5 * u, -2.6 * u, 8 * u, 5.4 * u, 1.1 * u);
  g.moveTo(3 * u, -1.2 * u); g.lineTo(5.2 * u, -2.6 * u); g.lineTo(5.2 * u, 2.8 * u); g.lineTo(3 * u, 1.4 * u);
  g.closePath();
  g.fill();
  g.globalCompositeOperation = "destination-out";
  g.beginPath(); g.arc(-1 * u, 0.1 * u, 1.7 * u, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = "source-over";
  g.beginPath(); g.arc(-1 * u, 0.1 * u, 0.9 * u, 0, Math.PI * 2); g.fill();
  g.restore();
}

function warnSign(limit) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 320;
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.beginPath(); g.roundRect(0, 0, 256, 320, 26); g.fill();
  g.fillStyle = "#1557c0";
  g.beginPath(); g.roundRect(10, 10, 236, 300, 20); g.fill();
  // kamera simgesinin deliği tabelanın mavisini göstersin diye ayrı tuvalde çizilir
  const ic = document.createElement("canvas");
  ic.width = ic.height = 200;
  drawCamera(ic.getContext("2d"), 100, 100, 150);
  g.drawImage(ic, 28, 0);
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "bold 52px sans-serif";
  g.fillText("RADAR", 128, 196);
  g.font = "bold 28px sans-serif";
  g.fillText("DENETİMİ", 128, 238);
  g.font = "bold 30px sans-serif";
  g.fillText(`${limit} km/s`, 128, 282);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class Radar {
  constructor(scene, ground, { shadows = true } = {}) {
    this.group = new THREE.Group();
    this.group.name = "Radar";
    const pole = new THREE.MeshStandardMaterial({ color: "#8a8f96", metalness: 0.7, roughness: 0.35 });
    const housing = new THREE.MeshStandardMaterial({ color: "#f2c230", roughness: 0.45 });
    const dark = new THREE.MeshStandardMaterial({ color: "#16181c", roughness: 0.3, metalness: 0.4 });
    const signs = new Map(), warns = new Map();
    const signMat = (l) => signs.get(l) || signs.set(l, new THREE.MeshBasicMaterial({ map: limitSign(l), transparent: true, side: THREE.DoubleSide })).get(l);
    const warnMat = (l) => warns.get(l) || warns.set(l, new THREE.MeshBasicMaterial({ map: warnSign(l) })).get(l);
    const backMat = new THREE.MeshStandardMaterial({ color: "#7c828a", metalness: 0.6, roughness: 0.5 });
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.09, 4.4, 10);
    const boxGeo = new THREE.BoxGeometry(0.62, 0.5, 0.55);
    const hoodGeo = new THREE.BoxGeometry(0.7, 0.06, 0.7);
    const lensGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.08, 16).rotateX(Math.PI / 2);
    const flashGeo = new THREE.BoxGeometry(0.2, 0.14, 0.04);
    const discGeo = new THREE.CircleGeometry(0.42, 28);
    const wPoleGeo = new THREE.CylinderGeometry(0.06, 0.07, 3.1, 8);
    const wGeo = new THREE.PlaneGeometry(1.05, 1.31);
    const wBackGeo = new THREE.BoxGeometry(1.09, 1.35, 0.04);
    this.units = RADARS.map((R) => {
      const flashMat = new THREE.MeshStandardMaterial({ color: "#dfe8ff", emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.2 });
      const nx = -R.d[1], nz = R.d[0]; // yolun bir yanı
      for (const side of [-1, 1]) {
        const x = R.c[0] + nx * side * (R.hw + 1.4), z = R.c[1] + nz * side * (R.hw + 1.4);
        const g = new THREE.Group();
        g.position.set(x, ground(x, z), z);
        g.rotation.y = Math.atan2(-nx * side, -nz * side); // kutunun önü (+z yerel) yola bakar
        const p = new THREE.Mesh(poleGeo, pole); p.position.y = 2.2;
        const box = new THREE.Mesh(boxGeo, housing); box.position.set(0, 4.1, 0.18);
        const hood = new THREE.Mesh(hoodGeo, dark); hood.position.set(0, 4.38, 0.22);
        const lens = new THREE.Mesh(lensGeo, dark); lens.position.set(-0.13, 4.1, 0.47);
        const flash = new THREE.Mesh(flashGeo, flashMat); flash.position.set(0.15, 4.12, 0.47);
        const s = new THREE.Mesh(discGeo, signMat(R.limit)); s.position.set(0, 3.2, 0.1);
        for (const m of [p, box, hood, lens]) m.castShadow = shadows;
        g.add(p, box, hood, lens, flash, s);
        this.group.add(g);
      }
      // uyarı tabelaları: iki yönden gelenin sağında, kameradan ~65 m önce
      for (const dir of [1, -1]) {
        let x, z, fx = R.d[0] * dir, fz = R.d[1] * dir; // geliş yönü
        if (R.along) {
          const P = R.along, i = Math.max(2, Math.min(P.length - 3, R.idx - dir * 32));
          const a = P[i - 2], b = P[i + 2], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          fx = ((b[0] - a[0]) / L) * dir; fz = ((b[1] - a[1]) / L) * dir;
          x = P[i][0] - fz * (R.hw - 0.7); z = P[i][1] + fx * (R.hw - 0.7);
        } else {
          x = R.c[0] - fx * 65 - fz * (R.hw + 1.6); z = R.c[1] - fz * 65 + fx * (R.hw + 1.6);
        }
        const g = new THREE.Group();
        g.position.set(x, ground(x, z), z);
        g.rotation.y = Math.atan2(-fx, -fz); // yüzü (+z yerel) gelen sürücüye bakar
        const p = new THREE.Mesh(wPoleGeo, pole); p.position.y = 1.55;
        const back = new THREE.Mesh(wBackGeo, backMat); back.position.set(0, 2.55, -0.04);
        const face = new THREE.Mesh(wGeo, warnMat(R.limit)); face.position.set(0, 2.55, 0);
        p.castShadow = back.castShadow = shadows;
        g.add(p, back, face);
        this.group.add(g);
      }
      return { R, flashMat, prev: null, cool: 0, flash: 0 };
    });
    // Tek ortak flaş ışığı: radar başına iki nokta ışık (sıfır şiddette bile) her pikselin
    // gölgelendiricisinde hesaplanıyordu. Flaş anında çakan radarın yol ortasına taşınır.
    this.light = new THREE.PointLight("#e8f0ff", 0, 34, 1.6);
    this.light.position.set(RADARS[0].c[0], 5, RADARS[0].c[1]);
    this.group.add(this.light);
    this.ground = ground;
    // ~120 parça (direk, kutu, tabela...) malzemeye göre birleşir
    bakeStatic(this.group);
    this.group.updateMatrixWorld(true);
    this.group.traverse((o) => { if (o !== this.light) o.matrixAutoUpdate = false; });
    scene.add(this.group);
    this.last = this.units[0];
  }

  /** Bu kare bir kamera çizgisi geçildiyse ölçülen hızı (km/s) döndürür, yoksa null; this.last o radar */
  update(dt, bike) {
    let out = null;
    for (const u of this.units) {
      u.cool = Math.max(0, u.cool - dt);
      if (u.flash > 0) {
        u.flash = Math.max(0, u.flash - dt);
        const k = u.flash > 0.12 ? 1 : u.flash / 0.12;
        u.flashMat.emissiveIntensity = 8 * k;
        const L = this.light;
        if (L.userData.unit !== u) {
          L.userData.unit = u;
          L.position.set(u.R.c[0], this.ground(u.R.c[0], u.R.c[1]) + 4.6, u.R.c[1]);
        }
        L.intensity = 90 * k;
      }
      if (!bike) { u.prev = null; continue; }
      const p = bike.object.position, R = u.R;
      const ox = p.x - R.c[0], oz = p.z - R.c[1];
      const s = ox * R.d[0] + oz * R.d[1], lat = Math.abs(-ox * R.d[1] + oz * R.d[0]);
      const crossed = u.prev !== null && u.prev * s <= 0 && u.prev !== s && Math.abs(s) < 15;
      u.prev = s;
      if (!crossed || u.cool > 0 || lat > R.hw + 0.5) continue;
      u.cool = 2.5;
      this.last = u;
      out = Math.round(bike.speed * 3.6);
    }
    return out;
  }

  /** Önümüzdeki en yakın radar (uyarı göstergesi): {R, dist} ya da null */
  ahead(x, z, yaw, range = 170) {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    let best = null;
    for (const { R } of this.units) {
      const dx = R.c[0] - x, dz = R.c[1] - z, d = Math.hypot(dx, dz);
      if (d > range || d < 3 || (dx * fx + dz * fz) / d < 0.55) continue;
      if (!best || d < best.dist) best = { R, dist: d };
    }
    return best;
  }

  /** Flaş patlat (son geçilen radar) */
  shoot() {
    this.last.flash = 0.35;
  }
}

/** Ceza ve maganda puanı: sınırın ne kadar üstünde */
export function ticket(kmh, limit = RADAR.limit) {
  const over = kmh - limit;
  if (over <= 0) return null;
  const fine = Math.min(300, 25 + Math.round((over * 1.5) / 5) * 5);
  const pts = 1 + Math.floor(over / 30);
  return { over, fine, pts };
}

const CAR_LEN = 4.9, CAR_WID = 2.0;

/**
 * Polis noktaları: park hâlinde ekip otoları (police.glb kopyası), tepe lambası
 * yanıp söner. Önünden 30 m içinde sınırı 30 km/s aşarak geçen aranır.
 */
export class Checkpoints {
  constructor(scene, ground, gltf, { shadows = true } = {}) {
    this.list = [];
    this.t = 0;
    if (!gltf) return;
    for (const C of CHECKPOINTS) {
      const nx = -C.d[1] * C.side, nz = C.d[0] * C.side;
      const off = C.hw + (C.hw > 7 ? 2.0 : 1.3);
      const x = C.c[0] + nx * off, z = C.c[1] + nz * off;
      const car = gltf.scene.clone(true);
      const yaw = Math.atan2(-C.d[0], -C.d[1]) + 0.1 * C.side; // yola paralel, burnu hafif yola dönük
      car.position.set(x, ground(x, z), z);
      car.rotation.y = yaw;
      const lamps = [];
      car.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = shadows;
        o.receiveShadow = true;
        const n = o.material?.name || "";
        if (n.startsWith("Pol_LightRed") || n.startsWith("Pol_LightBlue")) {
          o.material = o.material.clone();
          lamps.push({ m: o.material, red: n.startsWith("Pol_LightRed") });
        }
      });
      scene.add(car);
      this.list.push({ C, x, z, yaw, car, lamps, cool: 0 });
    }
  }

  /** p: oyuncu {x, z, speed m/s} ya da null; sınırı aşan geçiş olursa noktayı döndürür */
  update(dt, p) {
    this.t += dt;
    const ph = Math.floor(this.t * 3) % 2;
    let hit = null;
    for (const k of this.list) {
      k.cool = Math.max(0, k.cool - dt);
      for (const L of k.lamps) L.m.emissiveIntensity = (L.red ? ph : 1 - ph) ? 4 : 0.25;
      if (!p || k.cool > 0) continue;
      const kmh = p.speed * 3.6;
      if (kmh > k.C.limit + 30 && Math.hypot(p.x - k.x, p.z - k.z) < 30) {
        k.cool = 20;
        hit = { ...k.C, kmh: Math.round(kmh) };
      }
    }
    return hit;
  }

  /** traffic.collide ile aynı biçim: park hâlindeki ekip otosu engeldir */
  collide(x, z, r = 0.4) {
    for (const k of this.list) {
      const dx = x - k.x, dz = z - k.z;
      if (dx * dx + dz * dz > 16) continue;
      const fx = -Math.sin(k.yaw), fz = -Math.cos(k.yaw);
      const lz = dx * fx + dz * fz, lx = dx * -fz + dz * fx;
      const hl = CAR_LEN / 2 + r, hw = CAR_WID / 2 + r;
      if (Math.abs(lz) > hl || Math.abs(lx) > hw) continue;
      const pl = hl - Math.abs(lz), pw = hw - Math.abs(lx);
      let nx, nz;
      if (pw < pl) { const s = Math.sign(lx) || 1; nx = -fz * s; nz = fx * s; x += nx * pw; z += nz * pw; }
      else { const s = Math.sign(lz) || 1; nx = fx * s; nz = fz * s; x += nx * pl; z += nz * pl; }
      return { x, z, nx, nz, car: [0, 0], police: true, parked: true };
    }
    return null;
  }
}
