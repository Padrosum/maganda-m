// Adrian Padros, Ablası için canını bile verir.
// Gerçekçi ağaçlar: Blender'daki dallı gövde + yaprak kartları (assets/trees.glb, blender/trees.py).
// city.json `tree_spots` [x, z, taban y, ölçek]; eski top ağaçlar (city.glb "Trees") gizlenir,
// çarpışma yine city.json `trees` ile. Yakında ayrıntılı (hi), uzakta sade (lo) sürüm; tür başına
// tek InstancedMesh, her 0,4 sn kameraya göre yeniden doldurulur.
import * as THREE from "three";

const KINDS = ["A", "B", "C", "P"];

function rand(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Yaprak öbeği dokusu: sivri uçlu yapraklar, damar, ton farkı; kenarlar dağınık (alfa) */
function leafTexture(needles) {
  const S = 512, c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d");
  const r = rand(needles ? 77 : 41);
  if (needles) {
    // dal: ortadan iki yana iğne demetleri
    g.lineCap = "round";
    for (let k = 0; k < 9; k++) {
      const ox = S * (0.18 + r() * 0.64), oy = S * (0.18 + r() * 0.64), a0 = r() * 6.28;
      g.strokeStyle = "rgb(70,50,32)"; g.lineWidth = 5;
      g.beginPath(); g.moveTo(ox - Math.cos(a0) * 120, oy - Math.sin(a0) * 120); g.lineTo(ox + Math.cos(a0) * 120, oy + Math.sin(a0) * 120); g.stroke();
      for (let i = 0; i < 90; i++) {
        const t = r() * 2 - 1, bx = ox + Math.cos(a0) * 120 * t, by = oy + Math.sin(a0) * 120 * t;
        const a = a0 + (r() < 0.5 ? 1 : -1) * (0.5 + r() * 0.7), L = 34 + r() * 40;
        const v = 0.7 + r() * 0.5;
        g.strokeStyle = `rgb(${(46 * v) | 0},${(88 * v) | 0},${(52 * v) | 0})`;
        g.lineWidth = 2 + r() * 1.5;
        g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a) * L, by + Math.sin(a) * L); g.stroke();
      }
    }
  } else {
    for (let i = 0; i < 230; i++) {
      // merkezde sık, kenarda seyrek
      const rr = Math.sqrt(r()) * S * 0.44, a = r() * 6.28;
      const x = S / 2 + Math.cos(a) * rr, y = S / 2 + Math.sin(a) * rr;
      const L = 30 + r() * 26, W = L * (0.42 + r() * 0.16), rot = r() * 6.28;
      const v = 0.62 + r() * 0.5, y2 = r() < 0.12 ? 1.25 : 1; // ara ara sararmış yaprak
      const col = [76 * v * y2 * y2, 116 * v * y2, 44 * v];
      g.save();
      g.translate(x, y); g.rotate(rot);
      g.fillStyle = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`;
      g.beginPath();
      g.moveTo(-L / 2, 0);
      g.quadraticCurveTo(-L * 0.1, -W, L / 2, 0);
      g.quadraticCurveTo(-L * 0.1, W, -L / 2, 0);
      g.fill();
      // açık damar ve gölgeli yarı
      g.fillStyle = "rgba(0,0,0,0.16)";
      g.beginPath(); g.moveTo(-L / 2, 0); g.quadraticCurveTo(-L * 0.1, W, L / 2, 0); g.closePath(); g.fill();
      g.strokeStyle = `rgba(200,230,150,0.35)`; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(-L / 2 - 6, 0); g.lineTo(L / 2 - 4, 0); g.stroke();
      g.restore();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Kabuk: dikey çatlaklar ve tonlu şeritler */
function barkTexture() {
  const W = 256, H = 512, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d"), r = rand(9);
  g.fillStyle = "#8a7a68"; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 160; i++) {
    const x = r() * W, w = 2 + r() * 10, v = 0.55 + r() * 0.7;
    g.fillStyle = `rgba(${(128 * v) | 0},${(112 * v) | 0},${(94 * v) | 0},0.55)`;
    g.fillRect(x, 0, w, H);
  }
  g.strokeStyle = "rgba(25,18,12,0.75)";
  for (let i = 0; i < 70; i++) {
    let x = r() * W, y = r() * H;
    g.lineWidth = 1 + r() * 2.5;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 8; y += 10 + r() * 16; g.lineTo(x, y); }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Rüzgâr: yükseklikle (h²) artan salınım; gövde ve yaprak aynı eğriyle oynar, yapraklar ayrıca titrer */
function windify(mt, flutter, time) {
  mt.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec2 wp = instanceMatrix[3].xz;
#else
  vec2 wp = vec2(0.0);
#endif
  float wh = max(position.y, 0.0) * 0.16;
  float ph = dot(wp, vec2(0.11, 0.07));
  float sw = sin(uTime * 1.1 + ph) * 0.6 + sin(uTime * 2.3 + ph * 1.7) * 0.25;
  transformed.x += sw * wh * wh * 0.55;
  transformed.z += cos(uTime * 0.9 + ph) * wh * wh * 0.3;
  ${flutter ? "transformed += normal * sin(uTime * 6.0 + dot(position, vec3(3.1, 2.3, 1.7)) + ph) * 0.035;" : ""}`);
    if (flutter) {
      // çift yüz: küresel taç normalleri arka yüzde ters çevrilmesin (yoksa taçta kara lekeler)
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace("normal *= faceDirection;", ""))
        // yaprak geçirgenliği: ışık arkadan gelince de hafif dolgun yeşil
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.06;");
    }
  };
  mt.customProgramCacheKey = () => (flutter ? "tree-leaf" : "tree-bark");
}

/** Yaprak kartlarına taç merkezinden dışa bakan yumuşak normal ve içe doğru koyulaşan renk (AO) */
function softCrown(geo, pine) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox, c = new THREE.Vector3();
  bb.getCenter(c);
  const R = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z) / 2;
  const p = geo.attributes.position, n = geo.attributes.normal;
  const col = new Float32Array(p.count * 3), v = new THREE.Vector3(), fn = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    fn.fromBufferAttribute(n, i);
    const d = pine ? v.clone().setY((v.y - c.y) * 0.35).setX(v.x - c.x).setZ(v.z - c.z).add(new THREE.Vector3(0, 0.6, 0))
      : v.clone().sub(c);
    const out = Math.min(1, d.length() / R);
    d.normalize().multiplyScalar(0.8).addScaledVector(fn, 0.2).normalize();
    n.setXYZ(i, d.x, d.y, d.z);
    const h = (v.y - bb.min.y) / Math.max(0.01, bb.max.y - bb.min.y);
    const ao = 0.42 + 0.58 * Math.min(1, out * 0.85 + 0.15) * (0.72 + 0.28 * h);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = ao;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  n.needsUpdate = true;
}

export class Trees {
  constructor(scene, spots, gltf, { mobile = false, shadows = true } = {}) {
    this.spots = spots || [];
    this.near0 = this.near = mobile ? 45 : 95;
    this.far0 = this.far = mobile ? 260 : 700;
    this.time = { value: 0 };
    const leafTex = leafTexture(false), needleTex = leafTexture(true), barkTex = barkTexture();
    const mats = {
      bark: new THREE.MeshStandardMaterial({ name: "Tree_Bark", map: barkTex, color: 0xffffff, roughness: 0.95 }),
      leaf: new THREE.MeshStandardMaterial({ name: "Tree_Leaves", map: leafTex, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.78 }),
      needle: new THREE.MeshStandardMaterial({ name: "Tree_Needles", map: needleTex, alphaTest: 0.38, side: THREE.DoubleSide, vertexColors: true, roughness: 0.85 }),
    };
    windify(mats.bark, false, this.time);
    windify(mats.leaf, true, this.time);
    windify(mats.needle, true, this.time);
    this.materials = mats;
    // ağaç başına tür, yön, boy ve yaprak tonu (konumdan sabit)
    this.data = this.spots.map(([x, z, y, s, hint], i) => {
      const r = rand((Math.floor(x * 13.7) * 73856093) ^ (Math.floor(z * 7.3) * 19349663) ^ i);
      // hint "P": Körfez (sahil şehri) ağaçlarının çoğu palmiye
      const kind = hint === "P" && r() < 0.8 ? "P" : y > 1.2 && r() < 0.75 ? "C" : r() < 0.5 ? "A" : "B";
      const sc = s * (0.88 + r() * 0.24);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28), new THREE.Vector3(sc, sc * (0.92 + r() * 0.16), sc));
      const autumn = kind !== "C" && r() < 0.07;
      const tone = autumn ? new THREE.Color(1.45, 1.0, 0.42)
        : new THREE.Color(0.86 + r() * 0.24, 0.94 + r() * 0.16, 0.78 + r() * 0.2);
      return { x, z, kind, m, tone };
    });
    this.meshes = {};
    for (const k of KINDS) {
      for (const lod of ["hi", "lo"]) {
        const n = this.data.filter((d) => d.kind === k).length;
        if (!n) continue;
        for (const part of ["bark", "leaf"]) {
          const src = gltf.scene.getObjectByName(`Tree_${k}_${lod}_${part}`);
          if (!src) continue;
          const geo = src.geometry.clone();
          if (part === "leaf") softCrown(geo, k === "C");
          const mt = part === "bark" ? mats.bark : k === "C" ? mats.needle : mats.leaf;
          const im = new THREE.InstancedMesh(geo, mt, n);
          im.name = `Tree_${k}_${lod}_${part}`;
          im.count = 0;
          im.castShadow = shadows;
          im.receiveShadow = shadows && part === "leaf";
          if (part === "leaf") im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
          scene.add(im);
          (this.meshes[`${k}_${lod}`] ||= []).push(im);
        }
      }
    }
    this.t = 0;
    this.frustum = new THREE.Frustum();
    this.proj = new THREE.Matrix4();
    this.rotation = new THREE.Quaternion();
    this.bounds = new THREE.Sphere();
    this.cam = new THREE.Vector3(1e9, 0, 0);
  }

  #fill(cam) {
    const near2 = this.near * this.near, far2 = this.far * this.far;
    for (const list of Object.values(this.meshes)) for (const im of list) im.count = 0;
    for (const d of this.data) {
      const dx = d.x - cam.x, dz = d.z - cam.z, q = dx * dx + dz * dz;
      if (q > far2) continue;
      // Yakındaki gölge verenleri koru. Dönüş ve iki güncelleme arasındaki
      // hareket için koniyi mesafeyle genişlet.
      if (q > 75 * 75) {
        this.bounds.center.set(d.x, d.m.elements[13] + 6, d.z);
        this.bounds.radius = 22 + Math.sqrt(q) * 0.10;
        if (!this.frustum.intersectsSphere(this.bounds)) continue;
      }
      const list = this.meshes[`${d.kind}_${q < near2 ? "hi" : "lo"}`];
      if (!list) continue;
      for (const im of list) {
        const i = im.count++;
        im.setMatrixAt(i, d.m);
        if (im.instanceColor) im.setColorAt(i, d.tone);
      }
    }
    for (const list of Object.values(this.meshes)) for (const im of list) {
      if (!im.count) continue;
      for (const attr of [im.instanceMatrix, im.instanceColor]) {
        if (!attr) continue;
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, im.count * attr.itemSize);
        attr.needsUpdate = true;
      }
      im.computeBoundingSphere(); // görüş konisi dışındaki tür/sürüm hiç çizilmez
    }
  }

  update(dt, t, camera) {
    this.time.value = t;
    const cam = camera.position;
    if ((this.t -= dt) > 0 && this.cam.distanceToSquared(cam) < 64 &&
        Math.abs(this.rotation.dot(camera.quaternion)) > 0.9994 &&
        this.fov === camera.fov && this.aspect === camera.aspect) return;
    this.rotation.copy(camera.quaternion);
    this.fov = camera.fov;
    this.aspect = camera.aspect;
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.proj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.t = 0.4;
    this.cam.copy(cam);
    this.#fill(cam);
  }

  setQuality(k) {
    this.near = this.near0 * (0.5 + k * 0.5);
    this.far = this.far0 * (0.6 + k * 0.4);
    this.t = 0;
  }
}
