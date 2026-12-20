// Sürüş efektleri: egzoz patlaması ve dumanı, lastik izi ve dumanı, toprakta
// toz, kazada kıvılcım, yüksek hızda rüzgâr çizgileri. Hepsi tek havuzlu
// parçacık sistemiyle çizilir (iki Points: normal ve parlayan).
import * as THREE from "three";

const VERT = `
attribute float size;
attribute vec3 velocity;
attribute float kind;
varying vec2 axis;
varying float phase;
varying float particle;
attribute float alpha;
attribute vec3 pcolor;
varying float vA;
varying vec3 vC;
uniform float scale;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = max(0.1, -mv.z);
  gl_PointSize = min(size * scale / d, 0.35 * scale);
  particle = kind;
  phase = float(gl_VertexID) * 2.39996 + size * 2.0;
  vec3 vel = mat3(modelViewMatrix) * velocity;
  vec2 drift = vel.xy + mv.xy * vel.z / d;
  axis = length(drift) > 0.001 ? normalize(drift) : vec2(0.0, 1.0);
  if (kind == 2.0 || kind == 6.0) {
    gl_PointSize = clamp(gl_PointSize + length(drift) * scale * 0.018 / d, 2.0, 38.0);
  }
  // kameranın dibindeki parçacıklar ekranı kaplamasın
  vA = alpha * smoothstep(0.8, 3.5, d);
  vC = pcolor;
}`;
const FRAG = `
varying float vA;
varying vec3 vC;
varying vec2 axis;
varying float phase;
varying float particle;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r = dot(q, q);
  if (r > 1.0) discard;
  float a = vA;
  vec3 col = vC;
  if (particle == 2.0 || particle == 6.0) {
    q.y = -q.y;
    float side = dot(q, vec2(axis.y, -axis.x));
    float width = max(0.13, fwidth(side) * 0.72);
    a *= exp(-side * side / (width * width)) * (1.0 - r);
    col *= 1.25 + 0.85 * dot(q, axis);
  } else if (particle == 1.0) {
    col *= 1.0 + 3.0 * exp(-r * 9.0);
    a *= exp(-r * 4.0) * (1.0 - r);
  } else {
    // Birbirinin aynısı daireler yerine katmanlı, dönen duman.
    float fold = sin(5.0*q.x + phase + sin(7.0*q.y - phase));
    float billow = sin(8.0*q.y + phase + 1.6*fold);
    a *= (1.0 - smoothstep(0.04, 0.96, r + 0.14*fold + 0.09*billow)) * (1.0-r);
    col *= 0.95 + 0.15 * fold - 0.21 * q.y;
  }
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// kind: 0 duman, 1 alev, 2 kıvılcım, 3 toz, 4 lastik dumanı, 5 su sisi, 6 damla
const KIND = [
  { c0: [0.55, 0.55, 0.58], c1: [0.42, 0.42, 0.45], a: 0.26, s0: 0.12, s1: 0.7, drag: 1.4, g: -0.35 },
  { c0: [1.0, 0.8, 0.3], c1: [1.0, 0.22, 0.03], a: 1.0, s0: 0.5, s1: 0.12, drag: 5, g: -0.5 },
  { c0: [1.0, 0.95, 0.6], c1: [1.0, 0.45, 0.1], a: 1.0, s0: 0.05, s1: 0.03, drag: 0.6, g: 9.8 },
  { c0: [0.5, 0.39, 0.26], c1: [0.47, 0.4, 0.31], a: 0.2, s0: 0.3, s1: 1.4, drag: 2.5, g: -0.15 },
  { c0: [0.85, 0.85, 0.88], c1: [0.72, 0.72, 0.76], a: 0.16, s0: 0.25, s1: 1.1, drag: 2.0, g: -0.35 },
  { c0: [0.52, 0.69, 0.88], c1: [0.32, 0.42, 0.56], a: 0.23, s0: 0.08, s1: 0.88, drag: 2.6, g: 1.7 },
  { c0: [0.65, 0.84, 1.0], c1: [0.28, 0.41, 0.62], a: 0.78, s0: 0.022, s1: 0.012, drag: 1.1, g: 9.8 },
];

class Pool {
  constructor(scene, n, additive) {
    this.n = n;
    this.p = new Float32Array(n * 3);
    this.v = new Float32Array(n * 3);
    this.c = new Float32Array(n * 3);
    this.s = new Float32Array(n);
    this.a = new Float32Array(n);
    this.life = new Float32Array(n);
    this.age = new Float32Array(n);
    this.k = new Uint8Array(n);
    this.i = 0;
    this.live = 0;
    const g = new THREE.BufferGeometry();
    const attr = (arr, d) => new THREE.BufferAttribute(arr, d).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("position", attr(this.p, 3));
    // Dizin tamponu sayesinde yalnız canlı yuvaları çiz.
    this.indices = new Uint16Array(n);
    g.setIndex(attr(this.indices, 1));
    g.setDrawRange(0, 0);
    g.setAttribute("velocity", attr(this.v, 3));
    g.setAttribute("kind", attr(this.k, 1));
    g.setAttribute("pcolor", attr(this.c, 3));
    g.setAttribute("size", attr(this.s, 1));
    g.setAttribute("alpha", attr(this.a, 1));
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { scale: { value: 600 } },
    });
    this.pts = new THREE.Points(g, this.mat);
    this.pts.frustumCulled = false;
    this.pts.renderOrder = 5;
    scene.add(this.pts);
  }
  emit(kind, x, y, z, vx, vy, vz, life) {
    const i = this.i;
    this.i = (i + 1) % this.n;
    this.p.set([x, y, z], i * 3);
    this.v.set([vx, vy, vz], i * 3);
    this.life[i] = life;
    this.age[i] = 0;
    this.k[i] = kind;
  }
  update(dt) {
    let live = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.age[i] >= this.life[i]) { this.a[i] = 0; continue; }
      this.indices[live++] = i;
      const K = KIND[this.k[i]];
      this.age[i] += dt;
      const t = Math.min(1, this.age[i] / this.life[i]);
      const j = i * 3, dr = Math.exp(-K.drag * dt);
      this.v[j] *= dr; this.v[j + 1] = this.v[j + 1] * dr - K.g * dt; this.v[j + 2] *= dr;
      this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt;
      for (let q = 0; q < 3; q++) this.c[j + q] = K.c0[q] + (K.c1[q] - K.c0[q]) * t;
      this.s[i] = K.s0 + (K.s1 - K.s0) * Math.sqrt(t);
      this.a[i] = K.a * (1 - t) * Math.min(1, this.age[i] * 25);
    }
    this.live = live;
    const g = this.pts.geometry;
    this.pts.visible = live > 0;
    g.setDrawRange(0, live);
    if (!live) return;
    g.index.clearUpdateRanges();
    g.index.addUpdateRange(0, live);
    g.index.needsUpdate = true;
    for (const n of ["position", "pcolor", "size", "alpha", "velocity", "kind"]) g.attributes[n].needsUpdate = true;
  }
}

/** Lastik izi: zemine yapışık şerit parçaları (halka arabellek). */
class Skids {
  constructor(scene, n = 1400) {
    this.n = n;
    this.pos = new Float32Array(n * 4 * 3);
    const idx = new Uint32Array(n * 6);
    for (let i = 0; i < n; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
      color: 0x3b3542, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    g.setDrawRange(0, 0);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
    this.i = 0;
    this.used = 0;
    this.prev = null;
  }
  /** (x,y,z) yeni nokta; null: iz kesilir */
  add(x, y, z, w = 0.09) {
    const P = this.prev;
    if (!P) { this.prev = [x, y, z]; return; }
    const dx = x - P[0], dz = z - P[2], L = Math.hypot(dx, dz);
    if (L < 0.12) return; // kısa parça yok: önceki noktada bekle
    this.prev = [x, y, z];
    if (L > 3) return;
    const nx = (-dz / L) * w, nz = (dx / L) * w;
    const j = this.i * 12;
    this.pos.set([P[0] + nx, P[1], P[2] + nz, P[0] - nx, P[1], P[2] - nz, x + nx, y, z + nz, x - nx, y, z - nz], j);
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.i = (this.i + 1) % this.n;
    this.used = Math.min(this.n, this.used + 1);
    this.mesh.geometry.setDrawRange(0, this.used * 6);
  }
  cut() { this.prev = null; }
}

export class Fx {
  constructor(scene, { groundAt, sfx, mobile }) {
    this.groundAt = groundAt;
    this.sfx = sfx;
    this.mobile = mobile;
    this.soft = new Pool(scene, mobile ? 320 : 520, false);
    this.glow = new Pool(scene, mobile ? 220 : 360, true);
    this.skids = new Skids(scene);
    this.sprayAcc = 0;
    this.tireAcc = 0;
    this.smokeAcc = 0;
    this.dustAcc = 0;
    this.lastGas = 0;
    this.pops = []; // planlanmış patlamalar (sn)
    this.popCool = 0;
    this.v = new THREE.Vector3();
    this.w = new THREE.Vector3();
    this.skid = 0;
    this.#speedLines();
  }

  setViewport(h, pixelRatio) {
    // gl_PointSize = size * scale / mesafe: ekran yüksekliğine göre
    const s = h * pixelRatio * 0.9;
    this.soft.mat.uniforms.scale.value = s;
    this.glow.mat.uniforms.scale.value = s;
  }

  /** Motor değişince egzoz uçlarını bul */
  attach(bike) {
    this.bike = bike;
    this.exh = ["Exhaust_1", "Exhaust_2"].map((n) => bike.model.getObjectByName(n)).filter(Boolean);
    this.skids.cut();
  }

  #exhaust(k) {
    const o = this.exh[k % Math.max(1, this.exh.length)];
    if (o) return o.getWorldPosition(this.v);
    const p = this.bike.object.position, y = this.bike.yaw;
    return this.v.set(p.x + Math.sin(y) * 1.0, p.y + 0.4, p.z + Math.cos(y) * 1.0);
  }

  /** Egzoz patlaması: n tane art arda "pat" */
  backfire(n = 2) {
    if (this.popCool > 0) return;
    this.popCool = 0.6;
    for (let i = 0; i < n; i++) this.pops.push(i * (0.06 + Math.random() * 0.07));
  }

  #pop() {
    const b = this.bike, sy = Math.sin(b.yaw), cy = Math.cos(b.yaw);
    const vx = -sy * b.speed, vz = -cy * b.speed;
    for (let k = 0; k < Math.max(1, this.exh.length); k++) {
      const e = this.#exhaust(k);
      this.glow.emit(1, e.x, e.y, e.z, vx + sy * 2, 0.2, vz + cy * 2, 0.12);
      for (let i = 0; i < 14; i++) {
        const s = 2 + Math.random() * 5;
        this.glow.emit(1, e.x, e.y, e.z, vx + sy * s + (Math.random() - 0.5) * 1.5,
          (Math.random() - 0.3) * 1.2, vz + cy * s + (Math.random() - 0.5) * 1.5, 0.1 + Math.random() * 0.14);
      }
      for (let i = 0; i < 4; i++) {
        this.glow.emit(2, e.x, e.y, e.z, vx + sy * 4 + (Math.random() - 0.5) * 3, 1 + Math.random() * 2,
          vz + cy * 4 + (Math.random() - 0.5) * 3, 0.3);
      }
      for (let i = 0; i < 3; i++) this.soft.emit(0, e.x, e.y, e.z, vx + sy * 1.5, 0.5, vz + cy * 1.5, 0.9);
    }
    this.sfx.backfire?.();
  }

  /** Kıvılcım patlaması (duvara/araca sürtünme) */
  sparks(x, y, z, n = 24, dirx = 0, dirz = 0) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 6;
      this.glow.emit(2, x, y, z, Math.cos(a) * s * 0.6 + dirx, 1 + Math.random() * 3.5, Math.sin(a) * s * 0.6 + dirz,
        0.25 + Math.random() * 0.35);
    }
  }

  /** dt: sim adımı; input: gaz/fren; surface: asphalt|cobble|dirt|wood|... */
  update(dt, bike, input, surface, active) {
    if (bike !== this.bike) this.attach(bike);
    this.popCool -= dt;
    for (let i = this.pops.length - 1; i >= 0; i--) {
      if ((this.pops[i] -= dt) <= 0) { this.pops.splice(i, 1); this.#pop(); }
    }
    let skid = 0, scrape = 0;
    if (active) {
      const P = bike.phys, rr = (bike.rpm - P.idle) / (P.redline - P.idle);
      const gas = input.gas ?? 0, brake = input.brake ?? 0;
      // Patlama: yüksek devirde gaz aniden kesilince ya da gazsız vites küçültünce
      if (!bike.crashed) {
        if (this.lastGas > 0.7 && gas < 0.1 && rr > 0.55 && bike.speed > 4) this.backfire(2 + (Math.random() * 2 | 0));
        for (const e of bike.events) {
          if (e === "downshift" && gas < 0.2 && bike.speed > 6 && Math.random() < 0.7) this.backfire(1 + (Math.random() * 2 | 0));
          if (e === "driftExit" && rr > 0.45) this.backfire(1);
        }
      }
      this.lastGas = gas;

      const sy = Math.sin(bike.yaw), cy = Math.cos(bike.yaw), p = bike.object.position;
      // Rölanti dumanı; gazla kalkışta koyu duman
      this.smokeAcc += dt * (bike.speed < 2 ? (gas > 0.5 ? 26 : 6) : 0);
      while (this.smokeAcc > 1) {
        this.smokeAcc--;
        const e = this.#exhaust(Math.random() * 2 | 0);
        this.soft.emit(0, e.x, e.y, e.z, sy * (0.4 + gas), 0.25 + Math.random() * 0.2, cy * (0.4 + gas), 1.4 + Math.random() * 0.8);
      }

      // Arka teker teması
      const wr = bike.wheelR ? bike.wheelR.getWorldPosition(this.w) : this.w.set(p.x + sy * 0.7, p.y, p.z + cy * 0.7);
      const gx = wr.x, gz = wr.z, gy = this.groundAt(gx, gz) + 0.03;
      const hard = surface === "asphalt" || surface === "cobble" || surface === "sidewalk";
      // Islak asfaltta lastik iki yana su atar. Kısa ömürlü damlalar
      // yerçekimiyle iner, daha hafif sis arkada asılı kalır.
      const wet = bike.wetness ?? 0;
      if (hard && !bike.crashed && wet > 0.04 && bike.speed > 3 && p.y - gy < 0.65) {
        const speed = Math.min(1, (bike.speed - 3) / 21);
        this.sprayAcc += dt * wet * speed * (this.mobile ? 60 : 108);
        while (this.sprayAcc >= 1) {
          this.sprayAcc--;
          const side = (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 2.3);
          const ahead = bike.speed * (0.08 + Math.random() * 0.18);
          const mist = Math.random() < 0.38;
          const rise = (0.55 + Math.random() * 1.85) * (0.56 + speed * 0.44);
          this.soft.emit(mist ? 5 : 6, gx, gy + 0.06, gz,
            cy * side - sy * ahead, mist ? rise * 0.64 : rise, -sy * side - cy * ahead,
            mist ? 0.58 : 0.14 + rise * 0.12);
        }
      }
      const braking = !bike.crashed && brake > 0.5 && bike.speed > 5 && bike.pitch < 0.03;
      const launch = !bike.crashed && gas > 0.9 && bike.speed > 0.3 && bike.speed < 7 && bike.gear === 1 && bike.pitch < 0.05;
      const drifting = !bike.crashed && (bike.drift ?? 0) > 0.22 && bike.speed > 5 && bike.pitch < 0.05;
      // ATV/araba understeer: tutunma sınırında ön teker kayar, lastik öter
      const scrubbing = !bike.crashed && (bike.scrub ?? 0) > 0.25 && bike.speed > 6;
      if ((braking || launch || drifting || scrubbing) && hard) {
        if (wet < 0.55) this.skids.add(gx, gy, gz, drifting && bike.car ? 0.14 : 0.09);
        else this.skids.cut();
        const driftSkid = drifting ? Math.min(1, 0.5 + 0.5 * bike.drift) : 0;
        skid = Math.max(braking ? Math.min(1, bike.speed / 20) : 0, launch ? 0.8 : 0, driftSkid, scrubbing ? 0.35 + 0.45 * bike.scrub : 0);
        const smokeRate = drifting ? 32 * bike.drift : launch ? 40 : 18 * skid;
        this.tireAcc += dt * smokeRate * (1 - wet * 0.95);
        while (this.tireAcc >= 1) {
          this.tireAcc--;
          this.soft.emit(4, gx, gy + 0.15, gz, sy * (launch ? 2.5 : drifting ? 1.4 : 0.5) + (Math.random() - 0.5), 0.6, cy * (launch ? 2.5 : drifting ? 1.4 : 0.5) + (Math.random() - 0.5), 1.2 + Math.random());
        }
      } else this.skids.cut();

      // Toprakta toz
      if (surface === "dirt" && bike.speed > 4 && bike.pitch < 0.2) {
        this.dustAcc += dt * (1 - wet * 0.88) * Math.min(this.mobile ? 40 : 60, bike.speed * 2.5 + brake * 20 + (bike.drift ?? 0) * 35);
        while (this.dustAcc > 1) {
          this.dustAcc--;
          this.soft.emit(3, gx + (Math.random() - 0.5) * 0.4, gy + 0.1, gz + (Math.random() - 0.5) * 0.4,
            sy * bike.speed * 0.15 + (Math.random() - 0.5) * 1.5, 0.4 + Math.random() * 0.8,
            cy * bike.speed * 0.15 + (Math.random() - 0.5) * 1.5, 1.0 + Math.random() * 0.8);
        }
      }

      // Kaza: motor yerde kayarken kıvılcım
      if (bike.crashed > 0 && bike.speed > 1.5 && hard) {
        scrape = Math.min(1, bike.speed / 12);
        const n = Math.random() < dt * 90 * scrape ? 3 : 0;
        for (let i = 0; i < n; i++) {
          this.glow.emit(2, p.x + (Math.random() - 0.5) * 0.8, gy + 0.05, p.z + (Math.random() - 0.5) * 0.8,
            sy * bike.speed * 0.5 + (Math.random() - 0.5) * 3, 0.8 + Math.random() * 2.5,
            cy * bike.speed * 0.5 + (Math.random() - 0.5) * 3, 0.2 + Math.random() * 0.3);
        }
      }
      for (const e of bike.events) if (e === "hit") this.sparks(p.x, p.y + 0.4, p.z, 18, -sy * bike.speed * 0.4, -cy * bike.speed * 0.4);
    } else this.skids.cut();
    this.skid += (skid - this.skid) * Math.min(1, dt * 12);
    this.sfx.skid?.(this.skid, scrape);
    this.soft.update(dt);
    this.glow.update(dt);
  }

  // ---------- Hız çizgileri (2B kaplama) ----------
  #speedLines() {
    const c = (this.lines = document.createElement("canvas"));
    c.id = "speedfx";
    c.setAttribute("aria-hidden", "true");
    document.getElementById("app").insertBefore(c, document.getElementById("view").nextSibling);
    this.ctx2 = c.getContext("2d");
    this.streaks = Array.from({ length: this.mobile ? 34 : 56 }, () => this.#streak(Math.random()));
    this.k = 0;
  }
  #streak(r) {
    return { a: Math.random() * Math.PI * 2, r, len: 0.08 + Math.random() * 0.18, w: 0.6 + Math.random() * 1.4 };
  }

  /** Her karede: kmh ile çizgi yoğunluğu; ride değilse silinir */
  draw(dt, kmh, on) {
    const k = on ? Math.min(1, Math.max(0, (kmh - 95) / 90)) : 0;
    this.k += (k - this.k) * Math.min(1, dt * 4);
    const c = this.lines, x = this.ctx2;
    if (this.k < 0.01) {
      if (c.style.opacity !== "0") { c.style.opacity = "0"; x.clearRect(0, 0, c.width, c.height); }
      return;
    }
    const W = Math.round(c.clientWidth / 2), H = Math.round(c.clientHeight / 2);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    c.style.opacity = "1";
    x.clearRect(0, 0, W, H);
    // kenar kararması: hızla daralan tünel
    const R = Math.hypot(W, H) / 2;
    const vg = x.createRadialGradient(W / 2, H / 2, R * (0.75 - this.k * 0.2), W / 2, H / 2, R);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, `rgba(0,0,0,${0.45 * this.k})`);
    x.fillStyle = vg;
    x.fillRect(0, 0, W, H);
    x.strokeStyle = "#fff";
    x.lineCap = "round";
    const sp = dt * (0.9 + kmh / 120);
    for (const s of this.streaks) {
      s.r += sp * (0.4 + s.r);
      if (s.r > 1.05) Object.assign(s, this.#streak(0.35 + Math.random() * 0.2));
      if (s.r < 0.45) continue; // orta alan temiz kalsın
      const r0 = s.r * R, r1 = (s.r + s.len) * R, ca = Math.cos(s.a), sa = Math.sin(s.a);
      x.globalAlpha = this.k * 0.55 * Math.min(1, (s.r - 0.45) * 4);
      x.lineWidth = s.w;
      x.beginPath();
      x.moveTo(W / 2 + ca * r0, H / 2 + sa * r0);
      x.lineTo(W / 2 + ca * r1, H / 2 + sa * r1);
      x.stroke();
    }
    x.globalAlpha = 1;
  }

  clear() {
    this.skids.cut();
    this.sprayAcc = this.tireAcc = this.smokeAcc = this.dustAcc = 0;
    this.soft.life.fill(0);
    this.glow.life.fill(0);
    this.pops.length = 0;
  }
}
