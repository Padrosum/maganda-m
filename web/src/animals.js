// Adrian Padros, Ablası için canını bile verir.
// Hayvanlar: sokak kedileri, köpekler (hızlı geçen motoru kovalar), güvercin
// sürüleri (yaklaşınca havalanır), gölde ördekler, yaylada koyunlar ve çoban
// köpeği. Her tür tek InstancedMesh (köşe renkli birleşik gövde); güvercin
// kanatları ayrı. Konum yüksekliği şehrin zemininden (yokuş, kaldırım).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const rnd = (a) => a[Math.floor(Math.random() * a.length)];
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
  catFed: ["Mırrr... mırrr", "Miyav ❤", "Mırr, sağ ol!", "Nom nom nom"],
  catHungry: ["Miyaav? (aç)", "Mama var mı?", "Miyav miyav!"],
};

// ---------- Gövdeler (ileri = +Z, taban y = 0) ----------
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
const W = "#ffffff", DARK = "#1a1612", PINK = "#e79a9a";

function catGeo() {
  const g = [part(B(0.17, 0.17, 0.4), W, 0, 0.27, 0), part(S(0.1), W, 0, 0.39, 0.23),
    part(C(0, 0.035, 0.08, 4), W, -0.05, 0.5, 0.24), part(C(0, 0.035, 0.08, 4), W, 0.05, 0.5, 0.24),
    part(S(0.015, 4, 3), PINK, 0, 0.38, 0.33), part(C(0.018, 0.014, 0.36), W, 0, 0.42, -0.28, -0.7)];
  for (const [x, z] of [[-0.06, 0.14], [0.06, 0.14], [-0.06, -0.14], [0.06, -0.14]]) g.push(part(B(0.05, 0.2, 0.05), W, x, 0.1, z));
  return mergeGeometries(g);
}
function dogGeo() {
  const g = [part(B(0.25, 0.28, 0.68), W, 0, 0.52, 0), part(B(0.2, 0.22, 0.24), W, 0, 0.7, 0.42),
    part(B(0.12, 0.1, 0.16), "#8a7a6a", 0, 0.64, 0.6), part(S(0.03, 5, 4), DARK, 0, 0.68, 0.68),
    part(B(0.06, 0.12, 0.03), "#5a4a3a", -0.09, 0.8, 0.38, 0, 0, 0.3), part(B(0.06, 0.12, 0.03), "#5a4a3a", 0.09, 0.8, 0.38, 0, 0, -0.3),
    part(C(0.03, 0.02, 0.32), W, 0, 0.72, -0.4, -0.9)];
  for (const [x, z] of [[-0.08, 0.24], [0.08, 0.24], [-0.08, -0.24], [0.08, -0.24]]) g.push(part(B(0.08, 0.4, 0.08), W, x, 0.2, z));
  return mergeGeometries(g);
}
function sheepGeo() {
  const g = [part(new THREE.IcosahedronGeometry(0.42, 1), W, 0, 0.66, 0, 0, 0, 0, 0.8, 0.75, 1.15),
    part(B(0.17, 0.22, 0.25), DARK, 0, 0.78, 0.5), part(B(0.12, 0.05, 0.05), DARK, -0.12, 0.85, 0.46),
    part(B(0.12, 0.05, 0.05), DARK, 0.12, 0.85, 0.46)];
  for (const [x, z] of [[-0.14, 0.24], [0.14, 0.24], [-0.14, -0.24], [0.14, -0.24]]) g.push(part(B(0.07, 0.42, 0.07), DARK, x, 0.21, z));
  return mergeGeometries(g);
}
function duckGeo() {
  return mergeGeometries([part(S(0.2, 10, 7), W, 0, 0.06, 0, 0, 0, 0, 0.85, 0.6, 1.3),
    part(S(0.09, 8, 6), "#1f6b3a", 0, 0.24, 0.2), part(B(0.06, 0.03, 0.1), "#f0a020", 0, 0.22, 0.31),
    part(B(0.1, 0.05, 0.12), W, 0, 0.12, -0.26, -0.4)]);
}
function pigeonGeo() {
  return mergeGeometries([part(S(0.1, 8, 6), W, 0, 0.13, 0, 0, 0, 0, 1, 1, 1.6),
    part(S(0.055, 8, 6), "#6f7480", 0, 0.24, 0.12), part(C(0, 0.015, 0.05, 4), "#d0a050", 0, 0.23, 0.18, Math.PI / 2),
    part(B(0.1, 0.02, 0.12), "#555a66", 0, 0.14, -0.18, 0.3), part(B(0.015, 0.1, 0.015), PINK, -0.03, 0.05, 0),
    part(B(0.015, 0.1, 0.015), PINK, 0.03, 0.05, 0)]);
}
function henGeo() {
  // tavuk: tombul gövde, ibik, gaga; horoz için kuyruk tüyü renk ile verilir
  return mergeGeometries([part(S(0.16, 10, 7), W, 0, 0.24, 0, 0, 0, 0, 0.9, 0.95, 1.2),
    part(S(0.08, 8, 6), W, 0, 0.42, 0.13), part(B(0.025, 0.07, 0.09), "#d01818", 0, 0.51, 0.13),
    part(C(0, 0.025, 0.06, 4), "#e0a020", 0, 0.41, 0.22, Math.PI / 2), part(B(0.03, 0.05, 0.03), "#d01818", 0, 0.35, 0.19),
    part(B(0.04, 0.2, 0.16), W, 0, 0.36, -0.18, -0.5), part(B(0.02, 0.14, 0.02), "#e0a020", -0.05, 0.07, 0),
    part(B(0.02, 0.14, 0.02), "#e0a020", 0.05, 0.07, 0)]);
}
function goatGeo() {
  const g = [part(B(0.24, 0.3, 0.6), W, 0, 0.55, 0), part(B(0.16, 0.2, 0.26), W, 0, 0.78, 0.38, 0.35),
    part(C(0.01, 0.025, 0.2, 4), "#6a5a48", -0.05, 0.95, 0.3, -0.6), part(C(0.01, 0.025, 0.2, 4), "#6a5a48", 0.05, 0.95, 0.3, -0.6),
    part(B(0.05, 0.1, 0.04), W, 0, 0.62, 0.5), part(C(0.02, 0.01, 0.12), W, 0, 0.72, -0.33, -0.8)];
  for (const [x, z] of [[-0.08, 0.22], [0.08, 0.22], [-0.08, -0.22], [0.08, -0.22]]) g.push(part(B(0.06, 0.42, 0.06), DARK, x, 0.21, z));
  return mergeGeometries(g);
}
function heartGeo() {
  return mergeGeometries([part(S(0.06, 8, 6), "#ff3a6a", -0.045, 0, 0), part(S(0.06, 8, 6), "#ff3a6a", 0.045, 0, 0),
    part(C(0.085, 0, 0.12, 4), "#ff3a6a", 0, -0.06, 0, 0, Math.PI / 4)]);
}
function wingGeo() {
  // sol kanat: gövde yanından +X'e uzanır (sağ kanat aynası)
  return mergeGeometries([part(B(0.26, 0.015, 0.13), W, 0.13, 0, 0)]);
}

const COATS = {
  cat: ["#e08a3a", "#9a9a9a", "#2a2624", "#f2ece2", "#c8a070", "#5a4a40"],
  dog: ["#b08050", "#e8dcc4", "#3a3028", "#8a6a48", "#d8b890"],
  sheep: ["#f2efe6", "#e8e2d2", "#d8d2c4", "#3a3430"],
  duck: ["#8a6a48", "#f4f2ec", "#9a7a58"],
  pigeon: ["#7c8290", "#8c92a0", "#6a707c", "#a0a4ae"],
  hen: ["#f4efe4", "#b0602a", "#8a4a22", "#e8d0a0", "#2a2420"],
  goat: ["#f0ece4", "#3a302a", "#9a7050", "#c8b8a0"],
};

export class Animals {
  constructor(scene, data, city, sfx, bubbles, { camera, scale = 1, shadows = true, far = 140 } = {}) {
    this.city = city;
    this.sfx = sfx;
    this.bubbles = bubbles;
    this.camera = camera;
    this.far = far;
    this.list = [];
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const wingMat = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide });
    this.mesh = {};
    const mk = (kind, geo, n, m = mat) => {
      const im = new THREE.InstancedMesh(geo, m, Math.max(1, n));
      im.count = 0;
      im.castShadow = shadows;
      im.frustumCulled = false;
      for (let i = 0; i < Math.max(1, n); i++) im.setColorAt(i, new THREE.Color());
      scene.add(im);
      this.mesh[kind] = im;
    };
    const add = (kind, x, z, extra = {}) => {
      const a = { kind, x, z, y: 0, yaw: Math.random() * 6.28, hx: x, hz: z, state: "idle", t: Math.random() * 4,
        v: 0, phase: Math.random() * 6, cool: Math.random() * 6, color: new THREE.Color(rnd(COATS[kind])),
        size: 0.9 + Math.random() * 0.25, ...extra };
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
    // Altay'ın sokak kedileri: beslenmeyi bekliyorlar
    for (let i = 0; i < n(36); i++) add("cat", ...onBlock(1.0 + Math.random() * 2), { roam: 7 });
    for (let i = 0; i < n(7); i++) add("dog", ...onBlock(1.5), { roam: 10 });
    // Tepe Meydanı ve teraslar: kediler, güvercin sürüleri
    const views = data.views || [];
    for (const v of views) {
      const c = v.center;
      for (let k = 0; k < (v.y ? 3 : 2); k++) add("cat", c[0] + (Math.random() - 0.5) * 16, c[1] + (Math.random() - 0.5) * 16, { roam: 9 });
      for (let k = 0; k < n(9); k++) {
        const a = Math.random() * 6.28, r = 3 + Math.random() * 6;
        add("pigeon", c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, { roam: 6, fx: c[0], fz: c[1] });
      }
    }
    // Tepe yolunun kenarındaki mahalle köpekleri (yolun yanında yatarlar)
    const hill = (data.ribbons || []).find((r) => r.name === "Tepe Yolu");
    if (hill) for (let k = 0; k < n(4); k++) {
      const i = 40 + Math.floor((k + 0.5) / n(4) * (hill.pts.length - 80));
      const p = hill.pts[i], q = hill.pts[i + 1];
      const tx = q[0] - p[0], tz = q[1] - p[1], L = Math.hypot(tx, tz) || 1;
      const sg = k % 2 ? 1 : -1;
      add("dog", p[0] + (-tz / L) * sg * (hill.hw - 0.8), p[1] + (tx / L) * sg * (hill.hw - 0.8), { roam: 4 });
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
        const a = Math.random() * 6.28, r = Math.random() * (pasture.r - 6);
        add("sheep", pasture.c[0] + Math.cos(a) * r, pasture.c[1] + Math.sin(a) * r, { roam: pasture.r - 4, fx: pasture.c[0], fz: pasture.c[1] });
      }
      add("dog", pasture.c[0] + 6, pasture.c[1], { roam: pasture.r - 4, fx: pasture.c[0], fz: pasture.c[1], kangal: true, size: 1.45,
        color: new THREE.Color("#d8c098") });
    }

    // Köyler: kediler, tavuklar, bir horoz ve keçiler meydanın çevresinde
    for (const v of data.villages || []) {
      const [cx, cz] = v.c, R = (v.r || 22) - 4;
      const at = (r0) => { const a = Math.random() * 6.28, r = r0 + Math.random() * (R - r0); return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; };
      for (let k = 0; k < n(6); k++) add("cat", ...at(4), { roam: 8, fx: cx, fz: cz });
      for (let k = 0; k < n(8); k++) add("hen", ...at(5), { roam: R, fx: cx, fz: cz });
      add("hen", ...at(5), { roam: R, fx: cx, fz: cz, rooster: true, size: 1.25, color: new THREE.Color("#b0401a") });
      for (let k = 0; k < n(4); k++) add("goat", ...at(8), { roam: R + 6, fx: cx, fz: cz });
      add("dog", ...at(6), { roam: R, fx: cx, fz: cz });
    }

    if (scale <= 0) this.list.length = 0;
    const count = (k) => this.list.filter((a) => a.kind === k).length;
    mk("cat", catGeo(), count("cat"));
    mk("dog", dogGeo(), count("dog"));
    mk("sheep", sheepGeo(), count("sheep"));
    mk("duck", duckGeo(), count("duck"));
    mk("pigeon", pigeonGeo(), count("pigeon"));
    mk("wing", wingGeo(), count("pigeon") * 2, wingMat);
    mk("hen", henGeo(), count("hen"));
    mk("goat", goatGeo(), count("goat"));
    mk("heart", heartGeo(), count("cat"), new THREE.MeshBasicMaterial({ vertexColors: true }));
    for (const a of this.list) this.#ground(a);
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler(0, 0, 0, "YXZ");
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._w = new THREE.Matrix4();
    this.counts = {};
  }

  #ground(a) {
    if (a.swim) { a.y = this.water + 0.02; return; }
    let y = this.city.groundAt(a.x, a.z);
    // groundAt kaldırım yüksekliğini zaten ekler
    a.y = y;
  }

  #say(a, key, d, dy) {
    if (key === "hen" && a.rooster) key = "rooster";
    this.bubbles.say(rnd(LINES[key]), a, dy, { cat: "#ff9f3a", catFlee: "#ff9f3a", catFed: "#ff6aa0", catHungry: "#ff9f3a", dog: "#c08a50",
      sheep: "#8bd36a", duck: "#3fa9ff", pigeon: "#9aa0b0", hen: "#e0a020", rooster: "#d04020", goat: "#b0c070" }[key]);
    // tür başına farklı sesler: kaçarken tıslama, beslenince mırlama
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
    a.t = 6;
    a.v = 0;
    a.cool = 4;
    a.heart = 4;
    this.#say(a, "catFed", d, 1.0);
  }

  /** bike: {x, z, speed} ya da null; honk: korna çalındı */
  update(dt, bike, honk = false) {
    const cam = this.camera;
    for (const a of this.list) {
      const dx = bike ? a.x - bike.x : 1e9, dz = bike ? a.z - bike.z : 1e9;
      const d = Math.hypot(dx, dz);
      const dc = cam ? Math.hypot(a.x - cam.position.x, a.z - cam.position.z) : 0;
      a.cool -= dt;
      a.t -= dt;
      a.phase += dt * (2 + a.v * 4);
      const near = d < 60;
      if (!near && dc > this.far && a.state !== "fly") continue; // uzak: dondur
      switch (a.kind) {
        case "pigeon": this.#pigeon(a, dt, d, dx, dz, bike, honk); break;
        case "dog": this.#dog(a, dt, d, dx, dz, bike, honk); break;
        default: this.#walker(a, dt, d, dx, dz, bike, honk);
      }
    }
    this.#draw();
  }

  /** kedi, koyun, ördek: gezin, dur, motordan kaç */
  #walker(a, dt, d, dx, dz, bike, honk) {
    const fleeR = a.kind === "sheep" || a.kind === "goat" ? 9 : a.kind === "duck" ? 10 : 6;
    if (bike && ((d < fleeR && bike.speed > 0.8) || (honk && d < 22))) {
      if (a.state !== "flee") {
        a.state = "flee";
        a.t = 1.2 + Math.random();
        if (a.cool <= 0) {
          a.cool = 5 + Math.random() * 4;
          this.#say(a, a.kind === "cat" ? "catFlee" : a.kind, d, a.kind === "sheep" ? 1.6 : 1.0);
        }
      }
      a.yaw = Math.atan2(dx, dz) + (Math.random() - 0.5) * 0.3;
    } else if (bike && a.cool <= 0 && d < 12 && Math.random() < dt * 0.15) {
      a.cool = 8 + Math.random() * 6;
      const key = a.kind !== "cat" ? a.kind : !a.fed && bike.speed < 1 && d < 5 ? "catHungry" : a.fed ? "catFed" : "cat";
      this.#say(a, key, d, a.kind === "sheep" || a.kind === "goat" ? 1.6 : 1.0);
    }
    if (a.heart > 0) a.heart -= dt;
    if (a.t <= 0) {
      if (a.state === "walk" || a.state === "flee") { a.state = "idle"; a.t = 2 + Math.random() * 5; }
      else {
        a.state = "walk";
        a.t = 1.5 + Math.random() * 3;
        // yuvadan uzaklaştıysa geri dön
        const hx = a.fx ?? a.hx, hz = a.fz ?? a.hz;
        const far = Math.hypot(a.x - hx, a.z - hz) > a.roam;
        a.yaw = far ? Math.atan2(hx - a.x, hz - a.z) : a.yaw + (Math.random() - 0.5) * 2.4;
      }
    }
    const sp = { cat: [0.5, 5.5], sheep: [0.4, 2.6], duck: [0.35, 1.8], dog: [0.9, 4], pigeon: [0.3, 1.5], hen: [0.35, 2.8], goat: [0.5, 3.2] }[a.kind];
    const target = a.state === "flee" ? sp[1] : a.state === "walk" ? sp[0] : 0;
    a.v += (target - a.v) * Math.min(1, dt * 5);
    this.#move(a, dt);
  }

  #move(a, dt) {
    if (a.v < 0.01) return;
    let nx = a.x + Math.sin(a.yaw) * a.v * dt, nz = a.z + Math.cos(a.yaw) * a.v * dt;
    if (a.swim) {
      // ördek karaya çıkmasın
      if (this.city.groundAt(nx, nz) > this.water && !this.city.ground.inFlat(nx, nz) && this.city.ground.nearest(nx, nz)?.out < 6) {
        a.yaw += Math.PI * 0.7;
        return;
      }
    } else if (a.kind === "sheep" || a.kangal) {
      const hx = a.fx, hz = a.fz;
      if (Math.hypot(nx - hx, nz - hz) > a.roam + 2) { a.yaw = Math.atan2(hx - a.x, hz - a.z); return; }
    } else {
      // binalara girmesin
      const c = this.city.walls.inside(nx, nz, 0.3);
      if (c) { a.yaw += Math.PI * (0.5 + Math.random()); return; }
    }
    a.x = nx;
    a.z = nz;
    this.#ground(a);
  }

  /** köpek: hızlı geçen motoru havlayarak kovalar, sonra yerine döner */
  #dog(a, dt, d, dx, dz, bike, honk) {
    if (a.state === "chase") {
      if (!bike || a.t <= 0 || d > 45) { a.state = "home"; a.t = 8; }
      else {
        a.yaw = Math.atan2(-dx, -dz);
        a.v += (Math.min(a.kangal ? 11 : 9.5, (bike.speed || 0) + 2) - a.v) * Math.min(1, dt * 3);
        if (d < 2.2) a.v *= 0.6; // dibine kadar gelir, ısırmaz
        a.bark = (a.bark || 0) - dt;
        if (a.bark <= 0) { a.bark = 0.7 + Math.random() * 0.5; this.#say(a, "dog", d, a.kangal ? 1.5 : 1.2); }
        this.#free(a, dt);
        return;
      }
    }
    if (a.state === "home") {
      const hx = a.fx ?? a.hx, hz = a.fz ?? a.hz;
      const dh = Math.hypot(hx - a.x, hz - a.z);
      if (dh < 2 || a.t <= 0) { a.state = "idle"; a.t = 3; a.v = 0; }
      else { a.yaw = Math.atan2(hx - a.x, hz - a.z); a.v += (3 - a.v) * Math.min(1, dt * 3); this.#free(a, dt); }
      return;
    }
    if (bike && a.cool <= 0 && ((d < 16 && bike.speed > 5) || (honk && d < 25))) {
      a.state = "chase";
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

  /** güvercin: yerde gagalar; motor ya da korna gelince havalanır, dönüp konar */
  #pigeon(a, dt, d, dx, dz, bike, honk) {
    if (a.state === "fly") {
      a.ft += dt;
      const r = 7 + (a.phase0 % 5);
      const ang = a.ft * 0.9 + a.phase0;
      const tx = a.fx + Math.cos(ang) * r, tz = a.fz + Math.sin(ang) * r;
      const ty = a.gy + (a.t > 1.2 ? 7 + (a.phase0 % 4) : 0.1);
      const k = Math.min(1, dt * 2.2);
      const ox = a.x, oz = a.z;
      a.x += (tx - a.x) * k;
      a.z += (tz - a.z) * k;
      a.y += (ty - a.y) * k;
      a.yaw = Math.atan2(a.x - ox, a.z - oz);
      if (a.t <= 0 && a.y - a.gy < 0.25) { a.state = "idle"; a.t = 2 + Math.random() * 3; this.#ground(a); }
      return;
    }
    if (bike && ((d < 9 && bike.speed > 1.5) || (honk && d < 30))) {
      a.state = "fly";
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

  #draw() {
    const cam = this.camera;
    const far2 = this.far * this.far;
    const M = this.mesh;
    const c = { cat: 0, dog: 0, sheep: 0, duck: 0, pigeon: 0, wing: 0, hen: 0, goat: 0, heart: 0 };
    for (const a of this.list) {
      if (cam) {
        const ex = a.x - cam.position.x, ez = a.z - cam.position.z;
        if (ex * ex + ez * ez > far2) continue;
      }
      const moving = a.v > 0.15 && a.state !== "fly";
      const bob = moving ? Math.abs(Math.sin(a.phase * 2.2)) * 0.04 * a.size : a.kind === "duck" ? Math.sin(a.phase) * 0.015 : 0;
      let pitch = 0;
      if (a.kind === "pigeon" && a.state !== "fly" && a.state === "idle") pitch = Math.max(0, Math.sin(a.phase * 1.7)) * 0.5; // gagalama
      if ((a.kind === "sheep" || a.kind === "goat") && a.state === "idle") pitch = 0.25; // otluyor
      if (a.kind === "hen" && a.state === "idle") pitch = Math.max(0, Math.sin(a.phase * 2.3)) * 0.6; // eşeleniyor
      this._e.set(pitch, a.yaw, a.state === "fly" ? Math.sin(a.phase) * 0.2 : 0);
      this._q.setFromEuler(this._e);
      this._p.set(a.x, a.y + bob, a.z);
      this._s.setScalar(a.size * (a.kind === "pigeon" ? 1.1 : 1));
      this._m.compose(this._p, this._q, this._s);
      const im = M[a.kind];
      im.setMatrixAt(c[a.kind], this._m);
      im.setColorAt(c[a.kind], a.color);
      c[a.kind]++;
      if (a.heart > 0) {
        // beslenen kedinin başında süzülen kalp
        this._p.set(a.x, a.y + 0.75 + (4 - a.heart) * 0.12, a.z);
        this._q.setFromEuler(this._e.set(0, (cam ? Math.atan2(cam.position.x - a.x, cam.position.z - a.z) : 0), 0));
        this._s.setScalar(Math.min(1, a.heart) * 1.3);
        M.heart.setMatrixAt(c.heart++, this._m.compose(this._p, this._q, this._s));
      }
      if (a.kind === "pigeon") {
        const flap = a.state === "fly" ? Math.sin(a.phase * 6) * 0.9 : -0.1;
        const fold = a.state === "fly" ? 1 : 0.35;
        for (const side of [1, -1]) {
          this._w.makeRotationZ(flap * side).premultiply(new THREE.Matrix4().makeScale(side * fold, 1, 1));
          this._w.setPosition(side * 0.06, 0.16, 0);
          const wm = this._m.clone().multiply(this._w);
          M.wing.setMatrixAt(c.wing, wm);
          M.wing.setColorAt(c.wing, a.color);
          c.wing++;
        }
      }
    }
    for (const k in c) {
      M[k].count = c[k];
      M[k].instanceMatrix.needsUpdate = true;
      if (M[k].instanceColor) M[k].instanceColor.needsUpdate = true;
    }
    this.counts = c;
  }
}
