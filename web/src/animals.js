// Adrian Padros, Ablası için canını bile verir.
// Hayvanlar: sokak kedileri, köpekler (hızlı geçen motoru kovalar), güvercin
// sürüleri (yaklaşınca havalanır), gölde ördekler, yaylada koyunlar ve çoban
// köpeği, köylerde tavuk ve keçiler, Körfez sahilinde martılar.
//
// Eklemli gövde: her türün gövdesi, kafası, kuyruğu, bacakları ve kanatları ayrı
// InstancedMesh parçalarıdır. Bacaklar kalçadan döner; adım evresi kat edilen
// yola bağlıdır (ayak kaymaz): yavaşta dört vuruşlu yürüyüş, hızlıda dörtnal.
// Dönüşler yumuşak (tür başına dönüş hızı), kafa yakındaki motora bakar, koyun
// ve keçi otlar, tavuk ve güvercin gagalar, kedi ve köpek oturur ya da yatar,
// köpek kuyruk sallar. Konum yüksekliği ve gövde eğimi şehrin zemininden.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const LINES = {
  cat: ["Miyav!", "Mırrr...", "Pıhh!", "Miyaaav"],
  catFlee: ["Pıhh!", "Fısss!", "Maganda!"],
  dog: ["Hav hav!", "Hav!", "Hırrr... hav!"],
  sheep: ["Meee!", "Meeeh", "Mee mee!"],
  duck: ["Vak vak!", "Vak!"],
  pigeon: ["Gurr gurr", "Guguk?"],
  hen: ["Gıt gıt gıdaak!", "Gıt gıt", "Gıdaaak!"],
  rooster: ["Ü-ürü-üüü!", "Kukuriku!"],
  goat: ["Meeehehe!", "Mee-ee-ee!", "Bıeeh!"],
  gull: ["Ak ak ak!", "Kiyaaa!", "Ak-ak!"],
  catFed: ["Mırrr... mırrr", "Miyav ❤", "Mırr, sağ ol!", "Nom nom nom"],
  catHungry: ["Miyaav? (aç)", "Mama var mı?", "Miyav miyav!"],
};
const ACCENT = { cat: "#ff9f3a", catFlee: "#ff9f3a", catFed: "#ff6aa0", catHungry: "#ff9f3a", dog: "#c08a50",
  sheep: "#8bd36a", duck: "#3fa9ff", pigeon: "#9aa0b0", hen: "#e0a020", rooster: "#d04020", goat: "#b0c070", gull: "#e8eef4" };

// ---------- Parça geometrileri (ileri = +Z, yukarı = +Y) ----------
function part(geo, color, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  geo = geo.toNonIndexed();
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  geo.applyMatrix4(m);
  const c = new THREE.Color(color);
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  for (const k of Object.keys(geo.attributes)) if (!["position", "normal", "color"].includes(k)) geo.deleteAttribute(k);
  return geo;
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const S = (r, ws = 8, hs = 6) => new THREE.SphereGeometry(r, ws, hs);
const C = (r0, r1, h, s = 6) => new THREE.CylinderGeometry(r0, r1, h, s);
const M = (...g) => mergeGeometries(g);
const W = "#ffffff", DARK = "#1a1612", PINK = "#e79a9a";

// Ortak birim parçalar: bacak (üst ucu kalçada, aşağı uzanır), kuyruk (kökten -Z'ye), kanat (+X'e)
const LEG = part(new THREE.CylinderGeometry(0.5, 0.42, 1, 6), W, 0, -0.5, 0);
const TAIL = part(new THREE.CylinderGeometry(1, 0.55, 1, 6), W, 0, 0, -0.5, Math.PI / 2);
const WING = M(part(B(1, 0.04, 1), W, 0.5, 0, 0), part(B(0.35, 0.04, 0.55), "#2a2a2a", 0.95, 0, -0.18));

// Tür tanımları: gövde, kafa (boyun ekleminde), kuyruk kökü, bacaklar, yürüyüş
const KINDS = {
  cat: {
    body: () => M(part(B(0.16, 0.15, 0.36), W, 0, 0.27, 0), part(S(0.09), W, 0, 0.27, 0.13, 0, 0, 0, 1, 0.95, 1.1),
      part(S(0.095), W, 0, 0.27, -0.12, 0, 0, 0, 1, 0.95, 1.1)),
    head: () => M(part(S(0.085), W, 0, 0.03, 0.05), part(S(0.04), W, 0, -0.005, 0.11),
      part(C(0, 0.032, 0.075, 4), W, -0.045, 0.1, 0.04), part(C(0, 0.032, 0.075, 4), W, 0.045, 0.1, 0.04),
      part(S(0.014, 4, 3), PINK, 0, 0.015, 0.145)),
    neck: [0, 0.33, 0.19], tail: { at: [0, 0.31, -0.2], r: 0.017, len: 0.34 },
    legs: { hip: 0.22, w: 0.045, at: [[-0.055, 0.14], [0.055, 0.14], [-0.055, -0.14], [0.055, -0.14]] },
    stride: 0.42, turn: 5, sp: [0.55, 5.5], legColor: null,
  },
  dog: {
    body: () => M(part(B(0.24, 0.25, 0.58), W, 0, 0.53, 0), part(S(0.14), W, 0, 0.54, 0.22, 0, 0, 0, 0.9, 0.95, 1),
      part(S(0.13), W, 0, 0.53, -0.22, 0, 0, 0, 0.95, 0.95, 1)),
    head: () => M(part(B(0.19, 0.19, 0.2), W, 0, 0.08, 0.06), part(B(0.11, 0.1, 0.16), "#8a7a6a", 0, 0.03, 0.21),
      part(S(0.03, 5, 4), DARK, 0, 0.07, 0.29), part(B(0.06, 0.13, 0.03), "#5a4a3a", -0.085, 0.17, 0.02, 0, 0, 0.35),
      part(B(0.06, 0.13, 0.03), "#5a4a3a", 0.085, 0.17, 0.02, 0, 0, -0.35)),
    neck: [0, 0.62, 0.3], tail: { at: [0, 0.62, -0.3], r: 0.028, len: 0.3 },
    legs: { hip: 0.43, w: 0.075, at: [[-0.08, 0.23], [0.08, 0.23], [-0.08, -0.23], [0.08, -0.23]] },
    stride: 0.75, turn: 4.5, sp: [0.9, 4], legColor: null,
  },
  sheep: {
    body: () => M(part(new THREE.IcosahedronGeometry(0.42, 1), W, 0, 0.68, 0, 0, 0, 0, 0.8, 0.72, 1.12)),
    head: () => M(part(B(0.15, 0.19, 0.24), DARK, 0, 0, 0.09, 0.25), part(B(0.13, 0.04, 0.05), DARK, -0.1, 0.06, 0.02),
      part(B(0.13, 0.04, 0.05), DARK, 0.1, 0.06, 0.02), part(S(0.09), W, 0, 0.08, 0.02)),
    neck: [0, 0.74, 0.4], tail: { at: [0, 0.68, -0.45], r: 0.05, len: 0.12 },
    legs: { hip: 0.47, w: 0.065, at: [[-0.13, 0.22], [0.13, 0.22], [-0.13, -0.22], [0.13, -0.22]] },
    stride: 0.6, turn: 2.6, sp: [0.4, 2.6], legColor: new THREE.Color("#2a2420"),
  },
  goat: {
    body: () => M(part(B(0.23, 0.27, 0.56), W, 0, 0.58, 0), part(S(0.13), W, 0, 0.58, 0.2, 0, 0, 0, 0.9, 1, 1)),
    head: () => M(part(B(0.13, 0.16, 0.24), W, 0, 0.06, 0.1, -0.35), part(C(0.01, 0.025, 0.2, 4), "#6a5a48", -0.04, 0.2, 0.0, -0.7),
      part(C(0.01, 0.025, 0.2, 4), "#6a5a48", 0.04, 0.2, 0.0, -0.7), part(B(0.04, 0.1, 0.03), W, 0, -0.05, 0.19),
      part(B(0.1, 0.03, 0.05), W, -0.09, 0.1, 0.02), part(B(0.1, 0.03, 0.05), W, 0.09, 0.1, 0.02)),
    neck: [0, 0.69, 0.27], tail: { at: [0, 0.7, -0.28], r: 0.025, len: 0.12 },
    legs: { hip: 0.45, w: 0.055, at: [[-0.08, 0.21], [0.08, 0.21], [-0.08, -0.21], [0.08, -0.21]] },
    stride: 0.6, turn: 3.2, sp: [0.5, 3.2], legColor: null,
  },
  hen: {
    body: () => M(part(S(0.16, 10, 7), W, 0, 0.25, 0, 0, 0, 0, 0.9, 0.95, 1.2), part(B(0.04, 0.2, 0.16), W, 0, 0.37, -0.18, -0.5)),
    head: () => M(part(S(0.075, 8, 6), W, 0, 0.06, 0.03), part(B(0.025, 0.07, 0.09), "#d01818", 0, 0.14, 0.03),
      part(C(0, 0.025, 0.06, 4), "#e0a020", 0, 0.05, 0.11, Math.PI / 2), part(B(0.03, 0.05, 0.03), "#d01818", 0, -0.01, 0.08)),
    neck: [0, 0.34, 0.12], tail: null,
    legs: { hip: 0.17, w: 0.02, at: [[-0.05, 0], [0.05, 0]] },
    stride: 0.22, turn: 6, sp: [0.35, 2.8], legColor: new THREE.Color("#e0a020"), biped: true,
  },
  pigeon: {
    body: () => M(part(S(0.1, 8, 6), W, 0, 0.13, 0, 0, 0, 0, 1, 1, 1.6), part(B(0.08, 0.02, 0.13), "#555a66", 0, 0.14, -0.19, 0.25)),
    head: () => M(part(S(0.052, 8, 6), "#6f7480", 0, 0.04, 0.02), part(C(0, 0.014, 0.05, 4), "#d0a050", 0, 0.03, 0.07, Math.PI / 2),
      part(S(0.04, 6, 4), "#5a8a7a", 0, -0.02, 0.0)),
    neck: [0, 0.19, 0.1], tail: null,
    legs: { hip: 0.07, w: 0.015, at: [[-0.03, 0.01], [0.03, 0.01]] },
    wings: { at: [0.06, 0.17, 0.02], len: 0.26, wid: 0.13 },
    stride: 0.09, turn: 7, sp: [0.3, 1.5], legColor: new THREE.Color(PINK), biped: true,
  },
  duck: {
    body: () => M(part(S(0.2, 10, 7), W, 0, 0.06, 0, 0, 0, 0, 0.85, 0.6, 1.3), part(B(0.1, 0.05, 0.12), W, 0, 0.12, -0.26, -0.4)),
    head: () => M(part(C(0.04, 0.05, 0.12, 6), W, 0, 0.04, 0.0), part(S(0.085, 8, 6), "#1f6b3a", 0, 0.12, 0.03),
      part(B(0.06, 0.03, 0.1), "#f0a020", 0, 0.1, 0.13)),
    neck: [0, 0.12, 0.18], tail: null, legs: null,
    stride: 0.4, turn: 3, sp: [0.35, 1.8], legColor: null,
  },
  gull: {
    body: () => M(part(S(0.11, 10, 7), W, 0, 0.17, 0, 0, 0, 0, 0.9, 0.85, 2.0), part(B(0.12, 0.02, 0.14), W, 0, 0.18, -0.26, 0.1),
      part(B(0.17, 0.03, 0.26), "#a8b0ba", 0, 0.24, -0.02)),
    head: () => M(part(S(0.07, 8, 6), W, 0, 0.03, 0.04), part(B(0.022, 0.03, 0.08), "#e8c030", 0, 0.02, 0.13)),
    neck: [0, 0.21, 0.17], tail: null,
    legs: { hip: 0.11, w: 0.018, at: [[-0.035, 0.0], [0.035, 0.0]] },
    wings: { at: [0.07, 0.22, 0.03], len: 0.58, wid: 0.17, color: new THREE.Color("#a8b0ba") },
    stride: 0.16, turn: 3.5, sp: [0.4, 2.2], legColor: new THREE.Color("#e0a070"), biped: true,
  },
};
// Bacak evreleri (döngü kesri): [sol ön, sağ ön, sol arka, sağ arka]; ikiayaklılarda karşılıklı
const WALK4 = [0.25, 0.75, 0.0, 0.5], GALLOP = [0.1, 0.22, 0.55, 0.67], BIPED = [0, 0.5];

function heartGeo() {
  return M(part(S(0.06, 8, 6), "#ff3a6a", -0.045, 0, 0), part(S(0.06, 8, 6), "#ff3a6a", 0.045, 0, 0),
    part(C(0.085, 0, 0.12, 4), "#ff3a6a", 0, -0.06, 0, 0, Math.PI / 4));
}

const COATS = {
  cat: ["#e08a3a", "#9a9a9a", "#2a2624", "#f2ece2", "#c8a070", "#5a4a40"],
  dog: ["#b08050", "#e8dcc4", "#3a3028", "#8a6a48", "#d8b890"],
  sheep: ["#f2efe6", "#e8e2d2", "#d8d2c4", "#3a3430"],
  duck: ["#8a6a48", "#f4f2ec", "#9a7a58"],
  pigeon: ["#7c8290", "#8c92a0", "#6a707c", "#a0a4ae"],
  hen: ["#f4efe4", "#b0602a", "#8a4a22", "#e8d0a0", "#2a2420"],
  goat: ["#f0ece4", "#3a302a", "#9a7050", "#c8b8a0"],
  gull: ["#f6f7f8", "#eef0f2"],
};

export class Animals {
  constructor(scene, data, city, sfx, bubbles, { camera, scale = 1, shadows = true, far = 140 } = {}) {
    this.city = city;
    this.sfx = sfx;
    this.bubbles = bubbles;
    this.camera = camera;
    this.far = far;
    this.list = [];
    this.t = 0;
    const add = (kind, x, z, extra = {}) => {
      const yaw = Math.random() * TAU;
      const a = { kind, x, z, y: 0, yaw, tyaw: yaw, hx: x, hz: z, state: "idle", t: Math.random() * 4,
        v: 0, g: Math.random(), phase: Math.random() * 6, cool: Math.random() * 6, color: new THREE.Color(rnd(COATS[kind])),
        size: 0.9 + Math.random() * 0.25, pose: "stand", ps: 0, pl: 0, hy: 0, hp: 0, wag: 0, pitch: 0, roll: 0,
        peck: 0, graze: 0, flap: 0, ...extra };
      this.list.push(a);
      return a;
    };
    const n = (k) => Math.max(1, Math.round(k * scale));

    // Kediler ve köpekler: büyük adaların kaldırımları
    const blocks = data.solids.filter((r) => r[2] - r[0] > 22 && r[3] - r[1] > 22);
    const onBlock = (inset) => {
      const r = rnd(blocks);
      const side = Math.floor(Math.random() * 4), u = Math.random();
      const x = side < 2 ? r[0] + inset + u * (r[2] - r[0] - 2 * inset) : side === 2 ? r[0] + inset : r[2] - inset;
      const z = side >= 2 ? r[1] + inset + u * (r[3] - r[1] - 2 * inset) : side === 0 ? r[1] + inset : r[3] - inset;
      return [x, z];
    };
    for (let i = 0; i < n(36); i++) add("cat", ...onBlock(1.0 + Math.random() * 2), { roam: 7 });
    for (let i = 0; i < n(7); i++) add("dog", ...onBlock(1.5), { roam: 10 });
    const flock = (cx, cz, k, r0 = 3, r1 = 9) => {
      for (let j = 0; j < k; j++) {
        const a = Math.random() * TAU, r = r0 + Math.random() * (r1 - r0);
        add("pigeon", cx + Math.cos(a) * r, cz + Math.sin(a) * r, { roam: 6, fx: cx, fz: cz });
      }
    };
    // Tepe Meydanı ve teraslar: kediler, güvercin sürüleri
    for (const v of data.views || []) {
      const c = v.center;
      for (let k = 0; k < (v.y ? 3 : 2); k++) add("cat", c[0] + (Math.random() - 0.5) * 16, c[1] + (Math.random() - 0.5) * 16, { roam: 9 });
      flock(c[0], c[1], n(9));
    }
    // Cami avluları: şadırvanın çevresinde güvercinler
    for (const m of [data.mosque, data.korfezMosque]) {
      if (!m?.p) continue;
      flock(m.p[0], m.p[1], n(12), 18, 27); // harimin çevresi, avlu
    }
    // Tepe yolunun kenarındaki mahalle köpekleri (yolun yanında yatarlar)
    const hill = (data.ribbons || []).find((r) => r.name === "Tepe Yolu");
    if (hill) for (let k = 0; k < n(4); k++) {
      const i = 40 + Math.floor((k + 0.5) / n(4) * (hill.pts.length - 80));
      const p = hill.pts[i], q = hill.pts[i + 1];
      const tx = q[0] - p[0], tz = q[1] - p[1], L = Math.hypot(tx, tz) || 1;
      const sg = k % 2 ? 1 : -1;
      add("dog", p[0] + (-tz / L) * sg * (hill.hw - 0.8), p[1] + (tx / L) * sg * (hill.hw - 0.8), { roam: 4, lazy: true });
    }
    // Ördekler: kordonun göl tarafında ve iskelenin çevresinde
    const kordon = (data.ribbons || []).find((r) => r.name === "Kordon");
    const lake = data.lake?.c;
    this.water = data.terrain?.water ?? -2.6;
    if (kordon && lake) {
      const P = kordon.pts;
      const step = Math.max(8, Math.floor(P.length / n(7)));
      for (let i = 20; i < P.length - 20; i += step) {
        const p = P[i], q = P[i + 1];
        const tx = q[0] - p[0], tz = q[1] - p[1], L = Math.hypot(tx, tz) || 1;
        let sx = -tz / L, sz = tx / L;
        if (sx * (lake[0] - p[0]) + sz * (lake[1] - p[1]) < 0) { sx = -sx; sz = -sz; }
        for (let k = 0; k < 3; k++) {
          const d = kordon.hw + 12 + Math.random() * 12;
          add("duck", p[0] + sx * d + (Math.random() - 0.5) * 6, p[1] + sz * d + (Math.random() - 0.5) * 6, { roam: 6, swim: true });
        }
      }
    }
    const pier = (data.ribbons || []).find((r) => r.name === "İskele");
    if (pier) {
      const e = pier.pts[pier.pts.length - 1];
      for (let k = 0; k < n(4); k++) add("duck", e[0] + (Math.random() - 0.5) * 16, e[1] - 4 - Math.random() * 10, { roam: 7, swim: true });
    }
    // Yayla: koyun sürüsü ve çoban köpeği (Kangal)
    const pasture = (data.pads || []).find((p) => p.kind === "pasture");
    if (pasture) {
      for (let k = 0; k < n(14); k++) {
        const a = Math.random() * TAU, r = Math.random() * (pasture.r - 6);
        add("sheep", pasture.c[0] + Math.cos(a) * r, pasture.c[1] + Math.sin(a) * r, { roam: pasture.r - 4, fx: pasture.c[0], fz: pasture.c[1] });
      }
      add("dog", pasture.c[0] + 6, pasture.c[1], { roam: pasture.r - 4, fx: pasture.c[0], fz: pasture.c[1], kangal: true, size: 1.45,
        color: new THREE.Color("#d8c098") });
    }
    // Köyler: kediler, tavuklar, bir horoz ve keçiler meydanın çevresinde
    for (const v of data.villages || []) {
      const [cx, cz] = v.c, R = (v.r || 22) - 4;
      const at = (r0) => { const a = Math.random() * TAU, r = r0 + Math.random() * (R - r0); return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; };
      for (let k = 0; k < n(6); k++) add("cat", ...at(4), { roam: 8, fx: cx, fz: cz });
      for (let k = 0; k < n(8); k++) add("hen", ...at(5), { roam: R, fx: cx, fz: cz });
      add("hen", ...at(5), { roam: R, fx: cx, fz: cz, rooster: true, size: 1.25, color: new THREE.Color("#b0401a") });
      for (let k = 0; k < n(4); k++) add("goat", ...at(8), { roam: R + 6, fx: cx, fz: cz });
      add("dog", ...at(6), { roam: R, fx: cx, fz: cz });
    }
    // Kasabalar: meydanda kediler, saat kulesinin çevresinde güvercinler, bir iki köpek
    for (const t of data.towns || []) {
      const [cx, cz] = t.c, R = t.r - 3;
      const at = (r0) => { const a = Math.random() * TAU, r = r0 + Math.random() * (R - r0); return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; };
      for (let k = 0; k < n(6); k++) add("cat", ...at(5), { roam: 9, fx: cx, fz: cz });
      flock(cx, cz, n(10), 4, 10);
      for (let k = 0; k < n(2); k++) add("dog", ...at(8), { roam: R, fx: cx, fz: cz, lazy: true });
    }
    // Körfez sahili: kumda ve iskelede dinlenen, koyun üstünde süzülen martılar
    const BC = data.beach;
    if (BC) {
      this.beach = BC;
      const kp = (data.ribbons || []).find((r) => r.name === BC.pier);
      for (let k = 0; k < n(16); k++) {
        const cz = BC.z0 + Math.random() * (BC.z1 - BC.z0);
        add("gull", BC.shore + 30 + Math.random() * 60, cz, { state: "soar", fx: BC.shore + 40 + Math.random() * 60, fz: cz,
          orbit: 18 + Math.random() * 30, alt: 10 + Math.random() * 16, ang: Math.random() * TAU, dir: Math.random() < 0.5 ? 1 : -1,
          roam: 8, y: 14, t: 10 + Math.random() * 40 });
      }
      for (let k = 0; k < n(10); k++) {
        if (kp && k % 2) {
          const p = kp.pts[8 + Math.floor(Math.random() * (kp.pts.length - 10))];
          add("gull", p[0] + (Math.random() - 0.5) * 3, p[1] + (Math.random() - 0.5) * 3, { roam: 4, perch: true });
        } else {
          const cz = BC.z0 + Math.random() * (BC.z1 - BC.z0);
          add("gull", BC.shore + 4 + Math.random() * 14, cz, { roam: 8 });
        }
      }
    }

    if (scale <= 0) this.list.length = 0;
    // ---- parça örnek ağları ----
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const wingMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
    this.mesh = {};
    const mk = (key, geo, cnt, m = mat, shadow = shadows) => {
      const im = new THREE.InstancedMesh(geo, m, Math.max(1, cnt));
      im.count = 0;
      im.castShadow = shadow;
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < Math.max(1, cnt); i++) im.setColorAt(i, new THREE.Color());
      scene.add(im);
      this.mesh[key] = im;
    };
    const count = (k) => this.list.filter((a) => a.kind === k).length;
    let legs = 0, tails = 0, wings = 0;
    for (const [k, K] of Object.entries(KINDS)) {
      const c = count(k);
      mk(`b_${k}`, K.body(), c);
      mk(`h_${k}`, K.head(), c, mat, false);
      legs += c * (K.legs ? K.legs.at.length : 0);
      tails += K.tail ? c : 0;
      wings += K.wings ? c * 2 : 0;
    }
    mk("leg", LEG, legs, mat, false);
    mk("tail", TAIL, tails, mat, false);
    mk("wing", WING, wings, wingMat, false);
    mk("heart", heartGeo(), count("cat"), new THREE.MeshBasicMaterial({ vertexColors: true }), false);
    for (const a of this.list) if (a.state !== "soar") this.#ground(a);
    this._m = new THREE.Matrix4();
    this._b = new THREE.Matrix4();
    this._l = new THREE.Matrix4();
    this._r = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler(0, 0, 0, "YXZ");
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
    this.counts = {};
  }

  #ground(a) {
    if (a.swim) { a.y = this.water + 0.02; return; }
    a.y = this.city.groundAt(a.x, a.z); // kaldırım yüksekliği dahil
  }

  #say(a, key, d, dy) {
    if (key === "hen" && a.rooster) key = "rooster";
    this.bubbles.say(rnd(LINES[key]), a, dy, ACCENT[key]);
    const snd = { catFlee: "hiss", catFed: "purr", catHungry: "cat" }[key] || key;
    this.sfx.animal(snd, d);
  }

  /** Oyuncunun yanındaki aç kedi (beslenebilir) */
  hungryCat(x, z, r = 3.5) {
    let best = null, bd = r;
    for (const a of this.list) {
      if (a.kind !== "cat" || a.fed) continue;
      const d = Math.hypot(a.x - x, a.z - z);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }

  /** Kediyi besle: mırlar, oturur, başında kalp belirir */
  feed(a, d = 1) {
    a.fed = true;
    a.state = "idle";
    a.pose = "sit";
    a.t = 6;
    a.v = 0;
    a.cool = 4;
    a.heart = 4;
    this.#say(a, "catFed", d, 1.0);
  }

  /** bike: {x, z, speed} ya da null; honk: korna çalındı */
  update(dt, bike, honk = false) {
    if (!(dt > 1e-4)) { this.#draw(); return; } // duraklama: hız hesapları sıfıra bölmesin
    const cam = this.camera;
    this.t += dt;
    for (const a of this.list) {
      const dx = bike ? a.x - bike.x : 1e9, dz = bike ? a.z - bike.z : 1e9;
      const d = Math.hypot(dx, dz);
      const dc = cam ? Math.hypot(a.x - cam.position.x, a.z - cam.position.z) : 0;
      a.cool -= dt;
      a.t -= dt;
      a.phase += dt;
      a.near = d;
      if (d >= 60 && dc > this.far && a.state !== "fly" && a.state !== "soar" && a.state !== "land") { a.skip = true; continue; } // uzak: dondur
      a.skip = false;
      switch (a.kind) {
        case "pigeon": this.#pigeon(a, dt, d, dx, dz, bike, honk); break;
        case "gull": this.#gull(a, dt, d, dx, dz, bike, honk); break;
        case "dog": this.#dog(a, dt, d, dx, dz, bike, honk); break;
        default: this.#walker(a, dt, d, dx, dz, bike, honk);
      }
      this.#animate(a, dt, bike, d, dx, dz);
    }
    this.#draw();
  }

  /** Yumuşak dönüş: hedef yöne tür başına en çok rate rad/sn */
  #steer(a, dt, rate) {
    const e = wrap(a.tyaw - a.yaw);
    const k = clamp(e, -rate * dt, rate * dt);
    a.yaw = wrap(a.yaw + k);
    a.turnRate = k / Math.max(dt, 1e-3);
  }

  /** Boşta: tür başına davranış seç (oturma, yatma, otlama, gagalama) */
  #idlePose(a) {
    const r = Math.random();
    a.pose = "stand";
    if (a.kind === "cat") a.pose = r < 0.4 ? "sit" : r < 0.65 ? "lie" : "stand";
    else if (a.kind === "dog") a.pose = r < (a.lazy ? 0.2 : 0.35) ? "sit" : r < (a.lazy ? 0.8 : 0.6) ? "lie" : "stand";
    else if (a.kind === "sheep" || a.kind === "goat") a.pose = r < 0.75 ? "graze" : r < 0.82 && a.kind === "sheep" ? "lie" : "stand";
    else if (a.kind === "hen" || a.kind === "pigeon" || a.kind === "gull") a.pose = r < 0.6 ? "peck" : "stand";
    else if (a.kind === "duck") a.pose = r < 0.3 ? "dabble" : "stand";
  }

  /** kedi, koyun, ördek, tavuk, keçi: gezin, dur, motordan kaç */
  #walker(a, dt, d, dx, dz, bike, honk) {
    const K = KINDS[a.kind];
    const fleeR = a.kind === "sheep" || a.kind === "goat" ? 9 : a.kind === "duck" ? 10 : a.kind === "gull" ? 8 : 6;
    if (bike && ((d < fleeR && bike.speed > 0.8) || (honk && d < 22))) {
      if (a.state !== "flee") {
        a.state = "flee";
        a.pose = "stand";
        a.t = 1.2 + Math.random();
        a.startle = 0.18; // irkilme: kaçmadan önce bir an sıçrar
        if (a.cool <= 0) {
          a.cool = 5 + Math.random() * 4;
          this.#say(a, a.kind === "cat" ? "catFlee" : a.kind, d, a.kind === "sheep" ? 1.6 : 1.0);
        }
      }
      a.tyaw = Math.atan2(dx, dz) + (Math.random() - 0.5) * 0.3;
    } else if (bike && a.cool <= 0 && d < 12 && Math.random() < dt * 0.15) {
      a.cool = 8 + Math.random() * 6;
      const key = a.kind !== "cat" ? a.kind : !a.fed && bike.speed < 1 && d < 5 ? "catHungry" : a.fed ? "catFed" : "cat";
      this.#say(a, key, d, a.kind === "sheep" || a.kind === "goat" ? 1.6 : 1.0);
    }
    if (a.heart > 0) a.heart -= dt;
    if (a.t <= 0) {
      if (a.state === "walk" || a.state === "flee") {
        a.state = "idle";
        a.t = 2.5 + Math.random() * 6;
        this.#idlePose(a);
      } else {
        a.state = "walk";
        a.pose = "stand";
        a.t = 1.5 + Math.random() * 3.5;
        const hx = a.fx ?? a.hx, hz = a.fz ?? a.hz;
        const far = Math.hypot(a.x - hx, a.z - hz) > a.roam;
        a.tyaw = far ? Math.atan2(hx - a.x, hz - a.z) : a.yaw + (Math.random() - 0.5) * 2.4;
      }
    }
    if (a.state === "walk" && Math.random() < dt * 0.4) a.tyaw += (Math.random() - 0.5) * 0.8; // yürürken hafif kıvrılır
    this.#steer(a, dt, K.turn * (a.state === "flee" ? 1.8 : 1));
    // dönüş açısı büyükken yavaşla: yerinde dönmez, kıvrılarak döner
    const align = Math.max(0.25, Math.cos(clamp(wrap(a.tyaw - a.yaw), -1.5, 1.5)));
    let st = 1;
    if (a.startle > 0) { a.startle -= dt; st = 0; }
    const target = (a.state === "flee" ? K.sp[1] : a.state === "walk" ? K.sp[0] : 0) * align * st;
    a.v += (target - a.v) * Math.min(1, dt * (target > a.v ? 3.5 : 6));
    this.#move(a, dt);
  }

  #move(a, dt) {
    if (a.v < 0.01) return;
    const nx = a.x + Math.sin(a.yaw) * a.v * dt, nz = a.z + Math.cos(a.yaw) * a.v * dt;
    if (a.swim) {
      if (this.city.groundAt(nx, nz) > this.water && !this.city.ground.inFlat(nx, nz) && this.city.ground.nearest(nx, nz)?.out < 6) {
        a.tyaw = a.yaw + Math.PI * 0.7;
        a.v *= 0.5;
        return;
      }
    } else if (a.kind === "sheep" || a.kangal) {
      if (Math.hypot(nx - a.fx, nz - a.fz) > a.roam + 2) { a.tyaw = Math.atan2(a.fx - a.x, a.fz - a.z); return; }
    } else if (a.perch) {
      if (Math.hypot(nx - a.hx, nz - a.hz) > a.roam) { a.tyaw = Math.atan2(a.hx - a.x, a.hz - a.z); return; }
    } else if (this.city.walls.inside(nx, nz, 0.3)) {
      a.tyaw = a.yaw + Math.PI * (0.5 + Math.random());
      a.v *= 0.3;
      return;
    }
    a.x = nx;
    a.z = nz;
    this.#ground(a);
  }

  /** köpek: hızlı geçen motoru havlayarak kovalar, sonra yerine döner */
  #dog(a, dt, d, dx, dz, bike, honk) {
    const K = KINDS.dog;
    if (a.state === "chase") {
      if (!bike || a.t <= 0 || d > 45) { a.state = "home"; a.t = 8; }
      else {
        a.tyaw = Math.atan2(-dx, -dz);
        this.#steer(a, dt, 6);
        a.v += (Math.min(a.kangal ? 11 : 9.5, (bike.speed || 0) + 2) - a.v) * Math.min(1, dt * 3);
        if (d < 2.2) a.v *= 0.6; // dibine kadar gelir, ısırmaz
        a.bark = (a.bark || 0) - dt;
        if (a.bark <= 0) { a.bark = 0.7 + Math.random() * 0.5; a.barkT = 0.25; this.#say(a, "dog", d, a.kangal ? 1.5 : 1.2); }
        this.#free(a, dt);
        return;
      }
    }
    if (a.state === "home") {
      const hx = a.fx ?? a.hx, hz = a.fz ?? a.hz;
      const dh = Math.hypot(hx - a.x, hz - a.z);
      if (dh < 2 || a.t <= 0) { a.state = "idle"; a.t = 3; this.#idlePose(a); }
      else { a.tyaw = Math.atan2(hx - a.x, hz - a.z); this.#steer(a, dt, K.turn); a.v += (2.6 - a.v) * Math.min(1, dt * 3); this.#free(a, dt); }
      return;
    }
    if (bike && a.cool <= 0 && ((d < 16 && bike.speed > 5) || (honk && d < 25))) {
      a.state = "chase";
      a.pose = "stand";
      a.t = 4 + Math.random() * 2.5;
      a.cool = 12 + Math.random() * 8;
      a.bark = 0;
      return;
    }
    this.#walker(a, dt, 1e9, dx, dz, null, false);
  }

  /** serbest koşu (kovalama, eve dönüş): yalnız binalardan sakınır */
  #free(a, dt) {
    const nx = a.x + Math.sin(a.yaw) * a.v * dt, nz = a.z + Math.cos(a.yaw) * a.v * dt;
    if (this.city.walls.inside(nx, nz, 0.3)) return;
    const c = this.city.ground.contain(nx, nz, 0.3);
    a.x = c ? c.x : nx;
    a.z = c ? c.z : nz;
    this.#ground(a);
  }

  /** güvercin: yerde gagalar; motor ya da korna gelince havalanır, tur atıp konar */
  #pigeon(a, dt, d, dx, dz, bike, honk) {
    if (a.state === "fly") {
      a.ft += dt;
      const r = 7 + (a.phase0 % 5);
      const ang = a.ft * 0.9 + a.phase0;
      const tx = a.fx + Math.cos(ang) * r, tz = a.fz + Math.sin(ang) * r;
      const ty = a.gy + (a.t > 1.2 ? 7 + (a.phase0 % 4) : 0.1);
      const k = Math.min(1, dt * 2.2);
      const ox = a.x, oz = a.z, oy = a.y;
      a.x += (tx - a.x) * k;
      a.z += (tz - a.z) * k;
      a.y += (ty - a.y) * k;
      const vx = (a.x - ox) / dt, vz = (a.z - oz) / dt;
      a.vy = (a.y - oy) / dt;
      if (Math.hypot(vx, vz) > 0.2) { a.tyaw = Math.atan2(vx, vz); this.#steer(a, dt, 6); }
      a.flap = a.vy > -0.4 ? 1 : 0; // yükselirken çırpar, inerken süzülür
      if (a.t <= 0 && a.y - a.gy < 0.25) { a.state = "idle"; a.t = 2 + Math.random() * 3; this.#ground(a); this.#idlePose(a); }
      return;
    }
    if (bike && ((d < 9 && bike.speed > 1.5) || (honk && d < 30))) {
      a.state = "fly";
      a.pose = "stand";
      a.t = 5 + Math.random() * 3;
      a.ft = 0;
      a.phase0 = Math.random() * 6.28;
      a.gy = a.y;
      if (a.cool <= 0) { a.cool = 4; this.sfx.animal("wings", d); }
      return;
    }
    if (bike && a.cool <= 0 && d < 10 && Math.random() < dt * 0.1) { a.cool = 9; this.#say(a, "pigeon", d, 0.6); }
    this.#walker(a, dt, 1e9, dx, dz, null, false);
  }

  /** martı: koyun üstünde süzülür (seyrek çırpar, dönüşte yatar); kumda/iskelede yürür, motor gelince havalanır */
  #gull(a, dt, d, dx, dz, bike, honk) {
    if (a.state === "soar") {
      a.ang += a.dir * dt * (6.5 / a.orbit);
      const tx = a.fx + Math.cos(a.ang) * a.orbit, tz = a.fz + Math.sin(a.ang) * a.orbit;
      const ty = this.water + a.alt + Math.sin(this.t * 0.3 + a.orbit) * 2;
      const k = Math.min(1, dt * 1.2);
      const ox = a.x, oz = a.z, oy = a.y;
      a.x += (tx - a.x) * k;
      a.z += (tz - a.z) * k;
      a.y += (ty - a.y) * k;
      a.vy = (a.y - oy) / dt;
      const vx = (a.x - ox) / dt, vz = (a.z - oz) / dt;
      if (Math.hypot(vx, vz) > 0.2) { a.tyaw = Math.atan2(vx, vz); this.#steer(a, dt, 2.5); }
      a.flap = a.vy > 0.6 || Math.sin(this.t * 0.7 + a.orbit) > 0.8 ? 1 : 0; // çoğu zaman süzülür
      if (a.cool <= 0 && bike && d < 45 && Math.random() < dt * 0.05) { a.cool = 10; this.#say(a, "gull", d, 0.6); }
      if (!a.perch && a.t <= 0 && this.beach && Math.random() < dt * 0.05) { // ara sıra kumsala iner
        a.state = "land";
        a.lx = this.beach.shore + 4 + Math.random() * 14;
        a.lz = clamp(a.z, this.beach.z0, this.beach.z1);
        a.ly = this.city.groundAt(a.lx, a.lz);
      }
      return;
    }
    if (a.state === "land") {
      const k = Math.min(1, dt * 1.1);
      const ox = a.x, oz = a.z, oy = a.y;
      a.x += (a.lx - a.x) * k;
      a.z += (a.lz - a.z) * k;
      a.y += (a.ly - a.y) * k * 0.8;
      a.vy = (a.y - oy) / dt;
      const vx = (a.x - ox) / dt, vz = (a.z - oz) / dt;
      if (Math.hypot(vx, vz) > 0.2) { a.tyaw = Math.atan2(vx, vz); this.#steer(a, dt, 3); }
      a.flap = Math.hypot(a.x - a.lx, a.z - a.lz) < 4 ? 1 : 0; // konarken çırpar
      if (Math.hypot(a.x - a.lx, a.z - a.lz) < 0.4 && a.y - a.ly < 0.3) {
        a.state = "idle"; a.t = 6 + Math.random() * 12; a.hx = a.x; a.hz = a.z; a.y = a.ly; a.v = 0; this.#idlePose(a);
      }
      return;
    }
    if (bike && ((d < 11 && bike.speed > 1.2) || (honk && d < 30))) { // havalan: süzülme yörüngesine
      a.state = "soar";
      a.pose = "stand";
      a.fx = a.x + 30 + Math.random() * 30;
      a.fz = a.z + (Math.random() - 0.5) * 30;
      a.orbit = 15 + Math.random() * 25;
      a.alt = 8 + Math.random() * 14;
      a.ang = Math.atan2(a.z - a.fz, a.x - a.fx);
      a.dir = Math.random() < 0.5 ? 1 : -1;
      a.t = 20 + Math.random() * 30;
      if (a.cool <= 0) { a.cool = 5; this.#say(a, "gull", d, 0.6); }
      return;
    }
    if (a.state === "idle" && a.t <= 0 && !a.perch && Math.random() < 0.3) {
      a.state = "soar"; a.t = 25 + Math.random() * 30; a.fx = a.x + 40; a.fz = a.z; a.orbit = 20 + Math.random() * 20;
      a.alt = 10 + Math.random() * 12; a.ang = Math.PI; a.dir = 1;
      return;
    }
    this.#walker(a, dt, 1e9, dx, dz, null, false);
  }

  /** Duruş, kafa, kuyruk, kanat ve adım evresi */
  #animate(a, dt, bike, d, dx, dz) {
    const K = KINDS[a.kind];
    const k = Math.min(1, dt * 4);
    const vr = clamp(a.v / K.sp[1], 0, 1);
    const flying = a.state === "fly" || a.state === "soar" || a.state === "land";
    // adım evresi: kat edilen yol / adım boyu (dörtnalda adım uzar): ayak kaymaz
    if (!flying) a.g = (a.g + (a.v * dt) / (K.stride * (1 + vr * 0.9))) % 1;
    a.vr = vr;
    const sit = a.pose === "sit" && a.v < 0.1, lie = a.pose === "lie" && a.v < 0.1;
    a.ps += ((sit ? 1 : 0) - a.ps) * Math.min(1, dt * 3);
    a.pl += ((lie ? 1 : 0) - a.pl) * Math.min(1, dt * 2);
    a.graze += ((a.pose === "graze" && a.v < 0.15 ? 1 : 0) - a.graze) * Math.min(1, dt * 2.5);
    // kafa: yakındaki motora bakar (boynun döndüğü kadar), otlarken yere iner
    let hy = 0, hp = 0;
    const look = bike && d < 14 && !flying && a.state !== "flee" && a.graze < 0.5;
    if (look) hy = clamp(wrap(Math.atan2(-dx, -dz) - a.yaw), -1.1, 1.1);
    else if (a.state === "idle") hy = Math.sin(a.phase * 0.35 + a.hx) * 0.5 * (a.pl > 0.5 ? 0.2 : 1); // etrafı süzer
    if (a.graze > 0.01) hp = a.graze * (1.0 + Math.sin(a.phase * 5) * 0.08);
    if (a.pose === "peck" && a.v < 0.1) {
      a.peck -= dt;
      if (a.peck < -0.6 - Math.random() * 1.2) a.peck = 0.25;
      if (a.peck > 0) hp = 1.1 * Math.sin((a.peck / 0.25) * Math.PI);
    }
    a.dab = a.pose === "dabble" && a.v < 0.1 ? Math.max(0, Math.sin(a.phase * 0.8)) ** 3 : (a.dab || 0) * 0.9;
    if (a.pl > 0.5) hp = Math.max(hp, 0.3 * a.pl);
    a.hy += (hy - a.hy) * k;
    a.hp += (hp - a.hp) * Math.min(1, dt * 8);
    if (a.barkT > 0) a.barkT -= dt;
    // kuyruk: köpek yakındaki yavaş motora sevinir
    const happy = a.kind === "dog" && bike && d < 10 && bike.speed < 2 && a.state !== "chase";
    a.wagA = (a.wagA || 0) + ((happy ? 0.7 : a.state === "chase" ? 0.25 : 0.08) - (a.wagA || 0)) * k;
    a.wag += dt * (happy ? 16 : 5);
    // kanat evresi: çırparken hızlı, süzülürken neredeyse durgun
    a.wp = (a.wp || 0) + dt * (a.kind === "gull" ? 3.2 : 9) * (flying ? (a.flap > 0.5 ? 1 : 0.12) : 0);
    // gövde eğimi: yokuş; uçarken yatış ve dalış
    if (!flying && a.near < 50) {
      const L = (K.legs && !K.biped ? Math.abs(K.legs.at[0][1]) * 2 : 0.3) * a.size;
      const fx = Math.sin(a.yaw) * L, fz = Math.cos(a.yaw) * L;
      const hf = a.swim ? a.y : this.city.groundAt(a.x + fx * 0.5, a.z + fz * 0.5);
      const hb = a.swim ? a.y : this.city.groundAt(a.x - fx * 0.5, a.z - fz * 0.5);
      a.pitch += (clamp(Math.atan2(hb - hf, L), -0.5, 0.5) - a.pitch) * k;
      a.roll *= 0.9;
    } else if (flying) {
      a.pitch += (clamp(-(a.vy || 0) * 0.08, -0.5, 0.5) - a.pitch) * k;
      a.roll += (clamp(-(a.turnRate || 0) * 0.35, -0.7, 0.7) - a.roll) * k;
    }
  }

  // ---- çizim ----
  #put(key, m, color) {
    const im = this.mesh[key];
    const i = this.c[key]++;
    im.setMatrixAt(i, m);
    im.setColorAt(i, color);
  }

  #draw() {
    const cam = this.camera;
    const far2 = this.far * this.far;
    this.c = { leg: 0, tail: 0, wing: 0, heart: 0 };
    for (const k in KINDS) { this.c[`b_${k}`] = 0; this.c[`h_${k}`] = 0; }
    const { _m: Mt, _b: Mb, _l: L, _r: R, _q: q, _e: e, _p: p, _s: s } = this;
    for (const a of this.list) {
      if (a.skip) continue;
      if (cam) {
        const ex = a.x - cam.position.x, ez = a.z - cam.position.z;
        if (ex * ex + ez * ez > far2) continue;
      }
      const K = KINDS[a.kind];
      const flying = a.state === "fly" || a.state === "soar" || a.state === "land";
      const legs = K.legs;
      const hip = legs ? legs.hip : 0;
      const quad = !!legs && !K.biped;
      const step = TAU * a.g;
      // gövde: adımda yaylanma (dörtnalda daha çok), öne-arkaya salınım, nefes
      let bob = 0, sway = 0;
      if (!flying && a.v > 0.05) {
        bob = Math.abs(Math.sin(step * 2)) * 0.1 * hip * (0.4 + a.vr * 1.4);
        sway = quad ? Math.sin(step * 2) * 0.07 * a.vr : 0;
      }
      if (a.kind === "duck") bob = Math.sin(a.phase * 2.2) * 0.012;
      const breathe = 1 + Math.sin(a.phase * (a.state === "flee" || a.state === "chase" ? 9 : 2.2)) * 0.015;
      // oturma: arka kalça çevresinde burun yukarı; yatma: göbek yere iner
      const zH = quad ? legs.at[2][1] : 0, zF = quad ? legs.at[0][1] : 0;
      const sitP = -0.55 * a.ps, drop = hip * (0.42 * a.ps + 0.72 * a.pl);
      const jump = a.startle > 0 ? Math.sin((a.startle / 0.18) * Math.PI) * 0.12 * hip * 5 : 0;
      e.set(a.pitch + sway + (a.dab || 0) * 1.1 - a.graze * 0.08, a.yaw, a.roll, "YXZ");
      q.setFromEuler(e);
      p.set(a.x, a.y + bob - drop * a.size + jump, a.z);
      s.setScalar(a.size);
      Mb.compose(p, q, s);
      if (quad && a.ps > 0.01) {
        const c = Math.cos(sitP), sn = Math.sin(sitP);
        L.makeTranslation(0, hip - (hip * c - zH * sn), zH - (hip * sn + zH * c));
        Mb.multiply(L).multiply(R.makeRotationX(sitP));
      }
      this.#put(`b_${a.kind}`, Mt.copy(Mb).multiply(L.makeScale(1, breathe, 1)), a.color);
      // kafa
      const nk = K.neck;
      let nz = nk[2];
      if (K.biped && !flying && a.v > 0.05 && a.kind !== "gull") nz += Math.sin(step * 2) * 0.025; // güvercin/tavuk baş itişi
      e.set(a.hp + (a.pl > 0.5 ? 0.25 : 0) + a.ps * 0.45 - (a.barkT > 0 ? 0.25 : 0), a.hy, 0, "YXZ");
      L.makeRotationFromEuler(e).setPosition(nk[0], nk[1] - a.graze * 0.05, nz);
      this.#put(`h_${a.kind}`, Mt.copy(Mb).multiply(L), a.color);
      // kuyruk
      if (K.tail) {
        const T = K.tail;
        let tp, ty;
        if (a.kind === "cat") { tp = a.pl > 0.5 ? -0.1 : a.ps > 0.5 ? -0.35 : 0.9 + Math.sin(a.phase * 1.3) * 0.15; ty = Math.sin(a.phase * 1.7) * 0.35; }
        else if (a.kind === "dog") { tp = a.state === "chase" ? 0.15 : 0.55; ty = Math.sin(a.wag) * a.wagA; }
        else { tp = -0.6; ty = Math.sin(a.phase * 3) * 0.2; }
        e.set(tp, ty, 0, "YXZ");
        L.makeRotationFromEuler(e).setPosition(T.at[0], T.at[1], T.at[2]);
        L.multiply(R.makeScale(T.r, T.r, T.len));
        this.#put("tail", Mt.copy(Mb).multiply(L), a.color);
      }
      // bacaklar: kalçadan salınım; oturma/yatma katlanır; uçarken toplanır
      if (legs) {
        const lc = K.legColor || a.color;
        const offs = K.biped ? BIPED : a.vr > 0.6 ? GALLOP : WALK4;
        const amp = a.v > 0.05 ? (K.biped ? 0.55 : 0.3 + 0.45 * a.vr) : 0;
        for (let i = 0; i < legs.at.length; i++) {
          const [lx, lz] = legs.at[i];
          const front = lz > 0.01;
          let th = Math.sin(TAU * (a.g + offs[i])) * amp, len = hip;
          if (quad) {
            if (a.ps > 0.01) {
              if (front) { th += 0.55 * a.ps; len = hip * (1 - 0.42 * a.ps) + (zF - zH) * Math.sin(0.55 * a.ps); }
              else { th += -1.25 * a.ps; len = hip * (1 - 0.35 * a.ps); }
            }
            if (a.pl > 0.01) { th += (front ? -1.35 : -1.2) * a.pl; len *= 1 - 0.25 * a.pl; }
          }
          if (flying) { th = 0.9; len = hip * 0.6; }
          L.makeRotationX(th).setPosition(lx, hip, lz);
          L.multiply(R.makeScale(legs.w, len, legs.w));
          this.#put("leg", Mt.copy(Mb).multiply(L), lc);
        }
      }
      // kanatlar: uçarken çırpma/süzülme, yerde gövdeye katlı
      if (K.wings) {
        const Wd = K.wings;
        const flapA = flying ? (a.flap > 0.5 ? Math.sin(a.wp * TAU) * 0.85 : 0.12 + Math.sin(a.wp * TAU) * 0.05) : 0;
        const wc = Wd.color || a.color;
        for (const side of [1, -1]) {
          if (flying) {
            L.makeRotationZ(side * flapA).setPosition(side * Wd.at[0], Wd.at[1], Wd.at[2]);
            L.multiply(R.makeScale(side * Wd.len, 1, Wd.wid));
          } else { // katlı: gövde boyunca, arkaya
            L.makeRotationY(side * (Math.PI / 2 - 0.12)).setPosition(side * Wd.at[0] * 0.75, Wd.at[1] - 0.01, Wd.at[2] + 0.04);
            L.multiply(R.makeScale(side * Wd.len * 0.62, 1, Wd.wid * 0.6));
          }
          this.#put("wing", Mt.copy(Mb).multiply(L), wc);
        }
      }
      if (a.heart > 0) {
        p.set(a.x, a.y + 0.75 + (4 - a.heart) * 0.12, a.z);
        q.setFromEuler(e.set(0, cam ? Math.atan2(cam.position.x - a.x, cam.position.z - a.z) : 0, 0));
        s.setScalar(Math.min(1, a.heart) * 1.3);
        this.#put("heart", Mt.compose(p, q, s), this._c.set(0xffffff));
      }
    }
    const counts = {};
    for (const key in this.mesh) {
      const im = this.mesh[key];
      im.count = this.c[key] || 0;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      if (key.startsWith("b_")) counts[key.slice(2)] = im.count;
      else if (!key.startsWith("h_")) counts[key] = im.count;
    }
    this.counts = counts;
  }
}
