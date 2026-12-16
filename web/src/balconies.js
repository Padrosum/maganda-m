// Adrian Padros, Ablası için canını bile verir.
// Fransız balkonları: sıvalı ve tuğla binalarda üst kat pencereleri boydan kapıdır
// (textures.js `french`), önlerinde ferforje korkuluk ve taş döşeme durur.
// Konumlar city.json `buildings`'ten: cephe dokusu 3 m'de bir pencere sütunu, 3,2 m'de bir kat.
import * as THREE from "three";

const STYLES = { Facade_Plaster: 1, Facade_Brick: 1 };
const COL = 3.0, FLOOR = 3.2, CURB_SKIP = 0.9;
const RW = 0.66, RH = 0.98, DEPTH = 0.24; // yarı genişlik, korkuluk boyu, duvardan çıkıntı
const CHUNK = 96;

/** Ferforje deseni: çerçeve, çubuklar, ortada oval madalyon ve C kıvrımları (alfa ile kesilir) */
function ironTexture() {
  const W = 512, H = 384;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  g.strokeStyle = g.fillStyle = "#fff";
  g.lineCap = "round";
  const bar = (x0, y0, x1, y1, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  // çerçeve
  bar(6, 10, W - 6, 10, 16);
  bar(6, H - 14, W - 6, H - 14, 14);
  bar(10, 10, 10, H - 10, 14);
  bar(W - 10, 10, W - 10, H - 10, 14);
  bar(6, H - 70, W - 6, H - 70, 7); // alt bant
  // dik çubuklar (madalyonun arkasından geçmez)
  const mx = W / 2, my = H * 0.46, rx = 86, ry = 104;
  for (let x = 40; x < W - 20; x += 32) {
    const dx = (x - mx) / (rx + 14);
    if (Math.abs(dx) < 1) {
      const dy = (ry + 14) * Math.sqrt(1 - dx * dx);
      bar(x, 14, x, my - dy, 7);
      bar(x, my + dy, x, H - 70, 7);
    } else bar(x, 14, x, H - 70, 7);
    if (Math.abs(x - mx) > rx + 30) { // çubuk uçlarında mızrak topuzu
      g.beginPath(); g.arc(x, 30, 6, 0, 7); g.fill();
    }
  }
  // alt bantta halkalar
  for (let x = 40; x < W - 20; x += 32) { g.lineWidth = 5; g.beginPath(); g.arc(x + 16, H - 42, 12, 0, 7); g.stroke(); }
  // madalyon
  g.lineWidth = 10; g.beginPath(); g.ellipse(mx, my, rx, ry, 0, 0, 7); g.stroke();
  g.lineWidth = 6; g.beginPath(); g.ellipse(mx, my, rx - 26, ry - 30, 0, 0, 7); g.stroke();
  // C kıvrımları (madalyon içinde dört yaprak, iki yanda sarmal)
  const scroll = (x, y, r, a0, flip) => {
    g.lineWidth = 6; g.beginPath();
    for (let t = 0; t <= 1; t += 0.04) {
      const a = a0 + flip * t * Math.PI * 2.2, rr = r * (1 - t * 0.72);
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      t ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.stroke();
  };
  for (const s of [-1, 1]) {
    scroll(mx + s * 26, my - 18, 26, s > 0 ? Math.PI : 0, s);
    scroll(mx + s * 26, my + 22, 26, s > 0 ? Math.PI : 0, -s);
    scroll(mx + s * (rx + 58), my, 36, s > 0 ? Math.PI : 0, s);
  }
  g.beginPath(); g.arc(mx, my, 9, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Yerel çerçeve: x duvar boyunca, y yukarı, z duvardan dışarı; köken pencere ortası, kat tabanı, duvar yüzü */
function railGeometry() {
  const pos = [], nor = [], uv = [], idx = [];
  const quad = (p, n, t) => {
    const b = pos.length / 3;
    for (let i = 0; i < 4; i++) { pos.push(...p[i]); nor.push(...n); uv.push(...t[i]); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  const SOLID = [[0.5, 0.985], [0.5, 0.985], [0.5, 0.985], [0.5, 0.985]]; // dokunun dolu üst bandı
  const box = (x0, y0, z0, x1, y1, z1, t = SOLID, skipBack = true) => {
    quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], t);
    if (!skipBack) quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], t);
    quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], t);
    quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], t);
    quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], t);
    quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], t);
  };
  const iron0 = idx.length;
  // ön ızgara (çift yüz malzeme) ve iki yan dönüş
  const yb = 0.07, yt = RH - 0.04;
  quad([[-RW, yb, DEPTH], [RW, yb, DEPTH], [RW, yt, DEPTH], [-RW, yt, DEPTH]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  quad([[RW, yb, DEPTH], [RW, yb, 0], [RW, yt, 0], [RW, yt, DEPTH]], [1, 0, 0], [[0, 0], [0.12, 0], [0.12, 1], [0, 1]]);
  quad([[-RW, yb, 0], [-RW, yb, DEPTH], [-RW, yt, DEPTH], [-RW, yt, 0]], [-1, 0, 0], [[0.12, 0], [0, 0], [0, 1], [0.12, 1]]);
  // tutamak (küpeşte) ve yan kollar
  box(-RW - 0.03, RH - 0.05, DEPTH - 0.035, RW + 0.03, RH, DEPTH + 0.035);
  box(RW - 0.02, RH - 0.05, 0, RW + 0.03, RH, DEPTH);
  box(-RW - 0.03, RH - 0.05, 0, -RW + 0.02, RH, DEPTH);
  const ironN = idx.length - iron0;
  const stone0 = idx.length;
  // taş döşeme ve altında iki konsol
  box(-RW - 0.1, -0.02, 0, RW + 0.1, 0.07, DEPTH + 0.08);
  for (const s of [-1, 1]) box(s * RW - 0.06, -0.26, 0, s * RW + 0.06, -0.02, DEPTH);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.addGroup(iron0, ironN, 0);
  geo.addGroup(stone0, idx.length - stone0, 1);
  return geo;
}

export class Balconies {
  constructor(scene, buildings, { mobile = false, shadows = true } = {}) {
    this.range0 = this.range = mobile ? 85 : 170;
    const iron = new THREE.MeshStandardMaterial({
      name: "Balcony_Iron", color: 0x1c1d21, metalness: 0.55, roughness: 0.5,
      alphaMap: ironTexture(), alphaTest: 0.5, side: THREE.DoubleSide,
    });
    const stone = new THREE.MeshStandardMaterial({ name: "Balcony_Stone", color: 0xcfc6b4, roughness: 0.85 });
    this.materials = [iron, stone];
    const geo = railGeometry();
    // pencere sütunları → parçalar
    const chunks = new Map();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    let count = 0;
    // 2,4 m'lik ara sokaklarda karşı duvara bakan pencerelere korkuluk koyma (görünmez, boşa üçgen)
    const grid = new Map(), G = 32;
    for (const b of buildings || []) {
      for (let gx = Math.floor(b[0] / G); gx <= Math.floor(b[2] / G); gx++)
        for (let gy = Math.floor(b[1] / G); gy <= Math.floor(b[3] / G); gy++) {
          const k = gx + "," + gy;
          (grid.get(k) || grid.set(k, []).get(k)).push(b);
        }
    }
    const blocked = (x, y, hz) => (grid.get(Math.floor(x / G) + "," + Math.floor(y / G)) || [])
      .some((b) => x > b[0] && x < b[2] && y > b[1] && y < b[3] && b[4] + b[5] > hz);
    for (const [x0, y0, x1, y1, z0, h, style, ox] of buildings || []) {
      if (!STYLES[style]) continue;
      const floors = Math.floor((h + 0.01) / FLOOR);
      if (floors < 2) continue;
      const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      let run = 0;
      for (let k = 0; k < 4; k++) {
        const [ax, ay] = c[k], [bx, by] = c[(k + 1) % 4];
        const w = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / w, dy = (by - ay) / w;
        // Blender dışa normal (dy, -dx) → three (nx, -ny)
        const nx = dy, nz = dx;
        q.setFromAxisAngle(up, Math.atan2(nx, nz));
        for (let s = (((1.5 - (run + ox)) % COL) + COL) % COL; s < w; s += COL) {
          if (s < CURB_SKIP || s > w - CURB_SKIP) continue;
          const px = ax + dx * s, py = ay + dy * s;
          for (let f = 1; f < floors; f++) {
            if (blocked(px + dy * 3, py - dx * 3, z0 + f * FLOOR + 1)) continue; // Blender dışa normal (dy, -dx)
            const key = `${Math.floor(px / CHUNK)},${Math.floor(py / CHUNK)}`;
            let list = chunks.get(key);
            if (!list) chunks.set(key, (list = []));
            m.compose(new THREE.Vector3(px, z0 + f * FLOOR, -py), q, one);
            list.push(m.clone());
            count++;
          }
        }
        run += w;
      }
    }
    this.chunks = [];
    for (const list of chunks.values()) {
      const im = new THREE.InstancedMesh(geo, this.materials, list.length);
      list.forEach((mm, i) => im.setMatrixAt(i, mm));
      im.computeBoundingSphere();
      im.castShadow = shadows;
      im.receiveShadow = shadows;
      im.name = "Balconies";
      im.visible = false;
      scene.add(im);
      this.chunks.push(im);
    }
    this.count = count;
    this.t = 0;
  }

  /** Kameraya yakın parçalar görünür (uzakta korkuluk birkaç piksel, dokudaki kapı yeter) */
  update(dt, cam) {
    if ((this.t -= dt) > 0) return;
    this.t = 0.35;
    for (const im of this.chunks) {
      const s = im.boundingSphere;
      im.visible = s.center.distanceTo(cam) - s.radius < this.range;
    }
  }

  setQuality(k) { this.range = this.range0 * k; }
}
