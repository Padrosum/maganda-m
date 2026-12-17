// Adrian Padros, Ablası için canını bile verir.
// Körfez limanı: Körfez İskelesi'ne bağlı balıkçı kayıkları ve yatlar, koyda
// demirli tekneler, açıkta tur atan feribot ve sahil fenerinin dönen ışığı.
// Tekneler deniz gölgelendiricisindeki dalgalarla aynı yön ve dalga boyunda
// sallanır (yükseklik + yunuslama + yalpa, dalga eğiminden). Fener ışını gece
// güçlenir, gündüz soluk bir hüzme olarak kalır.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const TAU = Math.PI * 2;
// sea.js ile aynı üç dalga: [yön, dalga sayısı, hız, genlik]; genlik teknede ölçekli
const WAVES = [[[1, 0.35], 0.085, 1.25, 0.55], [[-0.4, 1], 0.13, 1.6, 0.32], [[0.8, -0.7], 0.21, 2.1, 0.18]]
  .map(([d, k, sp, a]) => { const L = Math.hypot(d[0], d[1]); return [d[0] / L, d[1] / L, k, sp, a]; });

function swell(x, z, t, out) {
  let h = 0, gx = 0, gz = 0;
  for (const [dx, dz, k, sp, a] of WAVES) {
    const ph = (x * dx + z * dz) * k + t * sp;
    h += Math.sin(ph) * a;
    const c = Math.cos(ph) * a * k;
    gx += c * dx;
    gz += c * dz;
  }
  out.h = h * 0.35;
  out.gx = gx * 0.35;
  out.gz = gz * 0.35;
  return out;
}

function part(geo, color, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  geo = geo.toNonIndexed();
  geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
  const c = new THREE.Color(color), n = geo.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  for (const k of Object.keys(geo.attributes)) if (!["position", "normal", "color"].includes(k)) geo.deleteAttribute(k);
  return geo;
}
const Bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const Cy = (r0, r1, h, s = 8) => new THREE.CylinderGeometry(r0, r1, h, s);

/** Tekne gövdesi: uzunluk boyunca daralan, pruvası sivri kesitli kabuk (ileri = +Z) */
function hull(len, beam, depth, color, deck = "#c8a878") {
  const g = new THREE.BufferGeometry();
  const N = 9, pos = [];
  const sec = (u) => { // u: 0 kıç .. 1 pruva
    const w = beam * 0.5 * (u < 0.7 ? 0.82 + 0.18 * Math.sin((u / 0.7) * Math.PI * 0.5) : Math.max(0, Math.cos(Math.min(1, (u - 0.7) / 0.3) * Math.PI * 0.5)) ** 0.8);
    const z = (u - 0.5) * len;
    const sheer = depth * (0.6 + 0.4 * u * u); // pruva yüksek
    return [[-w, sheer, z], [w, sheer, z], [w * 0.45, -depth * 0.35, z], [-w * 0.45, -depth * 0.35, z]];
  };
  const S = [];
  for (let i = 0; i <= N; i++) S.push(sec(i / N));
  const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < N; i++) {
    const A = S[i], Bn = S[i + 1];
    quad(A[1], Bn[1], Bn[2], A[2]); // sancak
    quad(A[3], Bn[3], Bn[0], A[0]); // iskele
    quad(A[2], Bn[2], Bn[3], A[3]); // omurga
  }
  quad(S[0][0], S[0][1], S[0][2], S[0][3]); // ayna kıç
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const parts = [part(g, color, 0, 0, 0)];
  // güverte, su hattı şeridi
  const dl = len * 0.82;
  parts.push(part(Bx(beam * 0.78, 0.06, dl), deck, 0, depth * 0.62, -len * 0.06));
  parts.push(part(Bx(beam * 0.92, 0.12, len * 0.7), "#f4f0e6", 0, depth * 0.05, -len * 0.08, 0, 0, 0, 1, 1, 1));
  return parts;
}

const BOATS = {
  // balıkçı kayığı: mavi-beyaz, küçük kabin, direk, lastik usturmaçalar
  kayik: (c) => {
    const p = hull(7, 2.4, 1.0, c);
    p.push(part(Bx(1.4, 1.1, 1.5), "#f4f2ea", 0, 1.15, -1.4), part(Bx(1.5, 0.08, 1.7), "#3a3e48", 0, 1.74, -1.4),
      part(Bx(1.2, 0.35, 0.05), "#4a7aa0", 0, 1.3, -0.64), part(Cy(0.05, 0.06, 3.2, 5), "#d8d0c0", 0, 2.2, 0.8),
      part(Bx(1.6, 0.05, 0.05), "#d8d0c0", 0, 3.3, 0.8), part(Cy(0.18, 0.18, 0.2, 8), "#1a1a1a", 1.05, 0.55, 0.6, 0, 0, Math.PI / 2),
      part(Cy(0.18, 0.18, 0.2, 8), "#1a1a1a", -1.05, 0.55, 0.6, 0, 0, Math.PI / 2), part(Bx(0.6, 0.4, 0.5), "#e06a2a", 0.4, 0.85, 1.8));
    return p;
  },
  // sandal: kürekli küçük tekne
  sandal: (c) => {
    const p = hull(4.2, 1.6, 0.6, c, "#b08a60");
    p.push(part(Bx(1.3, 0.05, 0.3), "#8a6a48", 0, 0.45, 0.3), part(Bx(1.3, 0.05, 0.3), "#8a6a48", 0, 0.45, -0.9),
      part(Bx(0.04, 0.04, 2.4), "#8a6a48", 0.75, 0.5, -0.2, 0, 0.25), part(Bx(0.04, 0.04, 2.4), "#8a6a48", -0.75, 0.5, -0.2, 0, -0.25));
    return p;
  },
  // motor yat: beyaz, iki katlı üst yapı, koyu camlar
  yat: (c) => {
    const p = hull(12, 3.6, 1.5, "#f6f6f4", "#c0a070");
    p.push(part(Bx(2.8, 1.2, 5), "#f8f8f6", 0, 1.6, -1.2), part(Bx(2.9, 0.5, 4.6), "#1c2a38", 0, 1.75, -1.0),
      part(Bx(2.2, 0.9, 2.6), "#f8f8f6", 0, 2.6, -1.8), part(Bx(2.3, 0.35, 2.3), "#1c2a38", 0, 2.65, -1.6),
      part(Bx(2.6, 0.06, 3.4), c, 0, 3.1, -2.2), part(Cy(0.04, 0.04, 1.8, 5), "#c0c4c8", 0, 3.9, -2.0),
      part(Bx(3.7, 0.18, 11), c, 0, 0.75, -0.3));
    return p;
  },
  // yelkenli: direk ve sarılı/açık yelken
  yelken: (c) => {
    const p = hull(9, 2.8, 1.2, c, "#d0b088");
    const sail = new THREE.BufferGeometry();
    sail.setAttribute("position", new THREE.Float32BufferAttribute([0, 1.6, -2.6, 0, 9.5, 0.4, 0, 1.6, 0.4, 0, 1.6, 0.8, 0, 8.5, 0.8, 0, 1.6, 3.6], 3));
    sail.computeVertexNormals();
    p.push(part(Cy(0.07, 0.09, 9, 6), "#e0e0e0", 0, 5.4, 0.6), part(sail, "#f6f2e8", 0, 0, 0),
      part(Bx(1.6, 0.6, 2.2), "#f4f0e6", 0, 1.3, -1.6), part(Bx(0.06, 0.06, 3.6), "#c0c0c0", 0, 1.7, -0.9));
    return p;
  },
};

function ferryGeo() {
  const p = hull(34, 9, 3.2, "#f2f2ee", "#8a8a88");
  p.push(part(Bx(8.6, 0.6, 31), "#c83a30", 0, 0.4, -0.5),
    part(Bx(8, 3, 20), "#f6f6f2", 0, 3.6, -2), part(Bx(8.1, 1, 19.6), "#2a3a4a", 0, 3.9, -2),
    part(Bx(6.6, 2.4, 11), "#f6f6f2", 0, 6.3, -4), part(Bx(6.7, 0.8, 10.4), "#2a3a4a", 0, 6.5, -4),
    part(Bx(5, 1.6, 3.2), "#f6f6f2", 0, 8.3, 0.5), part(Bx(5.1, 0.7, 3), "#1c2630", 0, 8.4, 0.5),
    part(Cy(0.9, 1.1, 3.2, 10), "#c83a30", 0, 9.4, -7), part(Cy(0.95, 0.95, 0.5, 10), "#1a1a1a", 0, 11.1, -7),
    part(Cy(0.08, 0.08, 4, 5), "#d0d0d0", 0, 10.6, 1.2), part(Bx(7.4, 0.12, 4.5), "#8a8a88", 0, 5.05, 10));
  for (let i = -4; i <= 4; i++) // can simitleri
    p.push(part(new THREE.TorusGeometry(0.35, 0.09, 5, 10), "#ff6a20", 4.06, 3.0, -2 + i * 2.2, 0, Math.PI / 2));
  return mergeGeometries(p);
}

export class Harbor {
  /** data: city.json (beach, ribbons); ground: city.js Ground; water: su seviyesi */
  constructor(scene, data, ground, { water = -2.6, mobile = false } = {}) {
    this.water = water;
    this.boats = [];
    this.t = 0;
    const B = data.beach;
    if (!B) { this.off = true; return; }
    const group = this.group = new THREE.Group();
    group.name = "Harbor";
    scene.add(group);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05, side: THREE.DoubleSide });
    const geos = {};
    const geo = (kind, c) => geos[kind + c] ||= mergeGeometries(BOATS[kind](c));
    const deep = (x, z, m = 1.2) => ground.terrainAt(x, z) < water - m;
    const add = (kind, c, x, z, yaw, extra = {}) => {
      const m = new THREE.Mesh(geo(kind, c), mat);
      m.castShadow = !mobile;
      m.receiveShadow = false;
      group.add(m);
      this.boats.push({ m, x, z, yaw, yaw0: yaw, kind, ph: Math.random() * TAU, sw: 0, ...extra });
    };
    // İskele: iki yanına bağlı tekneler (pruva açığa)
    const pier = (data.ribbons || []).find((r) => r.name === B.pier);
    const HULL = ["#2a6aa8", "#e8e4d8", "#c83a30", "#2a8a6a", "#f0c040", "#3a4a8a"];
    if (pier) {
      const P = pier.pts, A = P[0], Z = P[P.length - 1];
      const L = Math.hypot(Z[0] - A[0], Z[1] - A[1]), ux = (Z[0] - A[0]) / L, uz = (Z[1] - A[1]) / L;
      const nx = -uz, nz = ux, yaw = Math.atan2(ux, uz);
      const slots = [["kayik", 0.22, 1], ["sandal", 0.3, -1], ["kayik", 0.42, -1], ["yat", 0.55, 1], ["kayik", 0.6, -1],
        ["yelken", 0.72, 1], ["sandal", 0.8, -1], ["yat", 0.9, -1], ["kayik", 0.88, 1]];
      slots.forEach(([k, u, sd], i) => {
        const beam = { kayik: 2.4, sandal: 1.6, yat: 3.6, yelken: 2.8 }[k];
        const off = pier.hw + 0.6 + beam / 2;
        const x = A[0] + ux * L * u + nx * sd * off, z = A[1] + uz * L * u + nz * sd * off;
        if (deep(x, z, 0.8)) add(k, HULL[i % HULL.length], x, z, yaw + (i % 3 === 0 ? Math.PI : 0), { moor: true });
      });
    }
    // Koyda demirli tekneler: kumsalın açığında, sığlığın bittiği yerde
    let placed = 0;
    for (let i = 0; i < 40 && placed < (mobile ? 6 : 10); i++) {
      const z = B.z0 + 30 + Math.random() * (B.z1 - B.z0 - 60);
      const x = B.shore + 70 + Math.random() * 160;
      if (!deep(x, z, 2.5) || this.boats.some((b) => Math.hypot(b.x - x, b.z - z) < 25)) continue;
      const k = ["yelken", "yat", "kayik", "yelken", "yat"][placed % 5];
      add(k, HULL[(placed + 2) % HULL.length], x, z, Math.random() * TAU, { anchor: true });
      placed++;
    }
    // Feribot: koyun açığında uzun bir elips; sığlığa denk gelen noktalar açığa itilir
    const cx = B.shore + 420, cz = (B.z0 + B.z1) / 2;
    const route = [];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * TAU;
      let x = cx + Math.cos(a) * 200, z = cz + Math.sin(a) * 520;
      for (let k = 0; k < 20 && !deep(x, z, 6); k++) x += 25;
      route.push(new THREE.Vector3(x, 0, z));
    }
    this.route = new THREE.CatmullRomCurve3(route, true);
    this.routeLen = this.route.getLength();
    this.ferry = new THREE.Mesh(ferryGeo(), mat);
    this.ferry.castShadow = !mobile;
    group.add(this.ferry);
    this.fu = 0.2;
    // Fener: dönen iki hüzme + ışık camında parlayan küre
    const [lx, lz, ly] = B.lighthouse;
    const beamGeo = new THREE.CylinderGeometry(0.4, 9, 120, 16, 1, true);
    beamGeo.translate(0, 60, 0);
    beamGeo.rotateZ(-Math.PI / 2);
    // hüzme boyunca solan saydamlık
    const pos = beamGeo.attributes.position, al = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) al[i] = 1 - pos.getX(i) / 120;
    beamGeo.setAttribute("alpha", new THREE.BufferAttribute(al, 1));
    this.beamMat = new THREE.ShaderMaterial({
      uniforms: { uOp: { value: 0.1 }, uCol: { value: new THREE.Color("#fff2c0") } },
      vertexShader: "attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform float uOp; uniform vec3 uCol; varying float vA; void main(){ gl_FragColor = vec4(uCol, uOp * vA * vA); }",
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.beam = new THREE.Group();
    this.beam.position.set(lx, ly, lz);
    const b1 = new THREE.Mesh(beamGeo, this.beamMat), b2 = new THREE.Mesh(beamGeo, this.beamMat);
    b2.rotation.y = Math.PI;
    b1.frustumCulled = b2.frustumCulled = false;
    this.beam.add(b1, b2);
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), new THREE.MeshBasicMaterial({ color: "#fff4c8" }));
    this.lamp.position.set(lx, ly, lz);
    group.add(this.beam, this.lamp);
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler(0, 0, 0, "YXZ");
    this._w = {};
  }

  update(dt, { night = 0, camera } = {}) {
    if (this.off || !(dt >= 0)) return;
    this.t += dt;
    const t = this.t, w = this._w, e = this._e;
    for (const b of this.boats) {
      if (camera && Math.hypot(camera.position.x - b.x, camera.position.z - b.z) > 900) { b.m.visible = false; continue; }
      b.m.visible = true;
      swell(b.x, b.z, t + b.ph * 0.02, w);
      // demirli tekne rüzgârla zincirinin çevresinde yavaşça salınır
      if (b.anchor) b.yaw = b.yaw0 + Math.sin(t * 0.05 + b.ph) * 0.6;
      if (b.moor) b.yaw = b.yaw0 + Math.sin(t * 0.3 + b.ph) * 0.03;
      const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
      const slopeF = w.gx * fx + w.gz * fz, slopeS = w.gx * fz - w.gz * fx;
      const k = b.kind === "yat" ? 0.6 : b.kind === "sandal" ? 1.4 : 1;
      e.set(-slopeF * 1.2 * k, b.yaw, slopeS * 1.6 * k + Math.sin(t * 0.9 + b.ph) * 0.02 * k, "YXZ");
      b.m.position.set(b.x, this.water + w.h * k - 0.15, b.z);
      b.m.quaternion.setFromEuler(e);
    }
    // feribot: ~6 m/sn, rotaya teğet
    this.fu = (this.fu + (dt * 6) / this.routeLen) % 1;
    const p = this.route.getPointAt(this.fu), tg = this.route.getTangentAt(this.fu);
    swell(p.x, p.z, t, w);
    const fyaw = Math.atan2(tg.x, tg.z);
    e.set(-(w.gx * tg.x + w.gz * tg.z) * 0.5, fyaw, Math.sin(t * 0.4) * 0.012, "YXZ");
    this.ferry.position.set(p.x, this.water + w.h * 0.3 - 0.3, p.z);
    this.ferry.quaternion.setFromEuler(e);
    // fener: 8 sn'de bir tur; gece parlak, gündüz neredeyse görünmez
    this.beam.rotation.y = (t * TAU) / 8;
    this.beamMat.uniforms.uOp.value = 0.04 + 0.42 * night;
    const L = 0.75 + 0.25 * night;
    this.lamp.material.color.setRGB(L, L * 0.94, L * 0.72);
  }
}
