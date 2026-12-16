// Adrian Padros, Ablası için canını bile verir.
// 112 ambulansı (Blender: blender/ambulance.py). Bayılınca yakın bir yol
// düğümünde doğar, Navigator rotasıyla siren ve tepe lambalarıyla gelir,
// yanında durur; canlanınca yoluna devam edip gözden kaybolur.

import * as THREE from "three";

const SPEED = 17; // m/s (~60 km/s): şehir içi, sirenli
const STOP = 6.5; // hedefe bu kadar kala durur (m)

export class Ambulance {
  constructor(scene, gltf, nav, city, { shadows = true } = {}) {
    this.scene = scene;
    this.nav = nav;
    this.city = city;
    this.object = new THREE.Group();
    this.object.name = "Ambulance112";
    const model = gltf.scene;
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = shadows;
      o.receiveShadow = false;
    });
    this.object.add(model);
    this.object.visible = false;
    scene.add(this.object);
    this.wheels = ["FL", "FR", "RL", "RR"].map((n) => model.getObjectByName(`Wheel_${n}`)).filter(Boolean);
    // tepe lambaları: örnek başına kopya, yanıp sönme parlaklığı
    this.lights = { red: [], blue: [] };
    model.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const out = mats.map((m) => {
        const k = m.name === "Amb_LightRed" ? "red" : m.name === "Amb_LightBlue" ? "blue" : null;
        if (!k) return m;
        const c = m.clone();
        this.lights[k].push(c);
        return c;
      });
      o.material = Array.isArray(o.material) ? out : out[0];
    });
    this.state = "idle"; // idle | coming | arrived | leaving
    this.pts = null;
    this.t = 0;
  }

  get active() { return this.state !== "idle"; }
  get arrived() { return this.state === "arrived"; }

  /** (tx, tz) noktasına çağır: 35–80 m uzaktaki bir yol düğümünden rota */
  call(tx, tz) {
    const nodes = this.nav.nodes || [];
    const far = [];
    for (const n of nodes) {
      const d = Math.hypot(n[0] - tx, n[1] - tz);
      if (d > 35 && d < 80) far.push(n);
    }
    let pts = null;
    for (let k = 0; k < 6 && far.length; k++) {
      const s = far[Math.floor(Math.random() * far.length)];
      const r = this.nav.route(s[0], s[1], tx, tz);
      const p = r?.pts || r;
      if (Array.isArray(p) && p.length >= 2) { pts = p; break; }
    }
    if (!pts) {
      // yol ağı yok/ulaşılamıyor: düz çizgiden gel
      const a = Math.random() * Math.PI * 2;
      pts = [[tx + Math.cos(a) * 45, tz + Math.sin(a) * 45], [tx, tz]];
    }
    this.#follow(pts, STOP);
    this.state = "coming";
    this.t = 0;
    this.target = [tx, tz];
    this.object.visible = true;
    this.#place(0);
    return this;
  }

  /** Canlanınca: önündeki yoldan 70 m devam edip kaybolur */
  leave() {
    if (this.state === "idle") return;
    const p = this.object.position, y = this.yaw;
    const fx = -Math.sin(y), fz = -Math.cos(y);
    this.#follow([[p.x, p.z], [p.x + fx * 90, p.z + fz * 90]], 0);
    this.state = "leaving";
    this.t = 0;
  }

  hide() {
    this.state = "idle";
    this.object.visible = false;
  }

  /** Kalan mesafe (m) */
  get remaining() { return this.pts ? Math.max(0, this.len - this.s) : 0; }

  #follow(pts, stop) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    this.pts = pts;
    this.cum = cum;
    this.len = Math.max(0, cum[cum.length - 1] - stop);
    this.s = 0;
    this.v = this.state === "arrived" ? 0 : SPEED * 0.6;
    const [x0, z0] = pts[0], [x1, z1] = pts[1];
    if (this.yaw === undefined || this.state === "idle") this.yaw = Math.atan2(-(x1 - x0), -(z1 - z0));
  }

  #at(s) {
    const { pts, cum } = this;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const seg = cum[i] - cum[i - 1] || 1;
    const u = Math.min(1, Math.max(0, (s - cum[i - 1]) / seg));
    const a = pts[i - 1], b = pts[i];
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, b[0] - a[0], b[1] - a[1]];
  }

  #place(dt) {
    const [x, z, dx, dz] = this.#at(this.s);
    // virajda yumuşak dönüş: biraz ilerideki noktaya bak
    const [ax, az] = this.#at(Math.min(this.len + 4, this.s + 5));
    let want = Math.hypot(ax - x, az - z) > 0.3 ? Math.atan2(-(ax - x), -(az - z)) : Math.atan2(-dx, -dz);
    let d = want - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += dt > 0 ? d * Math.min(1, dt * 5) : d;
    const o = this.object;
    o.position.set(x, this.city.groundAt(x, z), z);
    // model +Y (Blender) ileri = three -Z; yaw = 0 iken -Z'ye bakar
    o.rotation.set(0, this.yaw, 0);
  }

  /** Her kare. Döndürür: siren için uzaklık (Infinity = sessiz) */
  update(dt, camPos) {
    if (this.state === "idle") return Infinity;
    this.t += dt;
    if (this.state === "coming" || this.state === "leaving") {
      const left = this.len - this.s;
      // varışa yakın yavaşla (v² = 2·a·d, a = 6 m/s²)
      const cap = this.state === "coming" ? Math.sqrt(2 * 6 * Math.max(0, left)) : SPEED;
      const want = Math.min(SPEED, cap);
      this.v += Math.max(-9 * dt, Math.min(4 * dt, want - this.v));
      this.v = Math.max(0, this.v);
      this.s = Math.min(this.len, this.s + this.v * dt);
      for (const w of this.wheels) w.rotation.x -= (this.v * dt) / 0.37;
      this.#place(dt);
      if (this.state === "coming" && (left < 0.15 || (this.v < 0.3 && left < 1.5))) {
        this.state = "arrived";
        this.v = 0;
      }
      if (this.state === "leaving") {
        const P = camPos || this.object.position;
        const far = Math.hypot(this.object.position.x - P.x, this.object.position.z - P.z);
        if (this.s >= this.len - 0.1 || (this.t > 3 && far > 120) || this.t > 14) { this.hide(); return Infinity; }
      }
    }
    // tepe lambası: kırmızı/mavi çift çakar
    const ph = (this.t * 2.2) % 1;
    const red = ph < 0.5 ? ((ph * 8) | 0) % 2 === 0 : false;
    const blue = ph >= 0.5 ? (((ph - 0.5) * 8) | 0) % 2 === 0 : false;
    for (const m of this.lights.red) m.emissiveIntensity = red ? 9 : 0.25;
    for (const m of this.lights.blue) m.emissiveIntensity = blue ? 9 : 0.25;
    if (!camPos) return Infinity;
    return Math.hypot(this.object.position.x - camPos.x, this.object.position.z - camPos.z);
  }
}
