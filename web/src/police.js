// Adrian Padros, Ablası için canını bile verir.
// Polis kovalamacası: radara hızlı yakalanınca, yaya ezince ya da ekip otosuna
// çarpınca "aranma" yıldızı (1–3) yanar. Yıldız kadar ekip otosu (blender/police.py)
// yakındaki bir yol düğümünde doğar, yol ağı rotasıyla (Navigator) peşine düşer,
// yakına gelince doğrudan sıkıştırır. Dururken ya da yerdeyken ekip dibindeyse
// yakalanırsın (ceza); ekipleri yeterince uzakta tutarsan "ektin" sayılır (maganda puanı).

import * as THREE from "three";

const MAX_STARS = 3;
const SPEED = [0, 25, 30, 35]; // yıldıza göre hedef hız (m/s): ~90 / 108 / 126 km/s
const ACCEL = 7.5, BRAKE = 11; // m/s²
const TURN = 1.6; // en çok dönüş hızı (rad/s) 10 m/s'de; hızla azalır
const LEN = 4.66, WID = 1.84; // gövde (çarpışma kutusu)
const LOSE_DIST = 150; // bu uzaklığın dışındaysan kaçış süresi işler
const BUST_DIST = 6.5;

function angDiff(a, b) {
  const d = a - b;
  return Math.atan2(Math.sin(d), Math.cos(d));
}

export class Police {
  constructor(scene, gltf, nav, city, { shadows = true } = {}) {
    this.scene = scene;
    this.nav = nav;
    this.city = city;
    this.proto = gltf.scene;
    this.proto.traverse((o) => { if (o.isMesh) { o.castShadow = shadows; o.receiveShadow = false; } });
    this.units = [];
    this.stars = 0;
    this.escape = 0; // kaçış ilerlemesi (sn)
    this.bust = 0; // yakalanma ilerlemesi (sn)
    this.t = 0;
    this.lineCool = 0;
  }

  get active() { return this.stars > 0; }
  /** Kaçmak için gereken süre (sn) */
  get escapeNeed() { return 7 + 4 * this.stars; }

  /** Aranma seviyesini yükselt (en az `level`, ya da +1). Döndürür: yeni yıldız sayısı */
  raise(level, player) {
    const before = this.stars;
    this.stars = Math.min(MAX_STARS, Math.max(this.stars + (before > 0 ? 1 : 0), level));
    this.escape = 0;
    while (this.units.filter((u) => u.state === "chase").length < this.stars) {
      if (!this.#spawn(player)) break;
    }
    return this.stars;
  }

  /** Kovalamacayı bitir: ekipler yavaşlayıp çekilir */
  clear() {
    this.stars = 0;
    this.escape = 0;
    this.bust = 0;
    for (const u of this.units) { u.state = "leave"; u.t = 0; }
  }

  /** Hepsini anında kaldır (garaja dönüş) */
  reset() {
    this.clear();
    for (const u of this.units) { u.state = "off"; u.obj.visible = false; }
  }

  #make() {
    const obj = new THREE.Group();
    obj.name = "Police";
    const model = this.proto.clone(true);
    const lights = { red: [], blue: [] };
    model.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const out = mats.map((m) => {
        const k = m.name === "Pol_LightRed" ? "red" : m.name === "Pol_LightBlue" ? "blue" : null;
        if (!k) return m;
        const c = m.clone();
        lights[k].push(c);
        return c;
      });
      o.material = Array.isArray(o.material) ? out : out[0];
    });
    obj.add(model);
    this.scene.add(obj);
    const wheels = ["FL", "FR", "RL", "RR"].map((n) => model.getObjectByName(`Wheel_${n}`)).filter(Boolean);
    return { obj, lights, wheels };
  }

  /** Oyuncudan 70–140 m uzakta, tercihen arkasında bir yol düğümünde doğ */
  #spawn(player) {
    const nodes = this.nav.nodes || [];
    const fx = -Math.sin(player.yaw || 0), fz = -Math.cos(player.yaw || 0);
    let best = null, bestScore = -Infinity;
    for (let k = 0; k < 40 && nodes.length; k++) {
      const n = nodes[Math.floor(Math.random() * nodes.length)];
      const dx = n[0] - player.x, dz = n[1] - player.z, d = Math.hypot(dx, dz);
      if (d < 70 || d > 140) continue;
      const behind = -(dx * fx + dz * fz) / d; // 1 = tam arkada
      const used = this.units.some((u) => Math.hypot(u.x - n[0], u.z - n[1]) < 25);
      const score = behind + Math.random() * 0.4 - (used ? 3 : 0);
      if (score > bestScore) { bestScore = score; best = n; }
    }
    if (!best) return false;
    let u = this.units.find((q) => q.state === "off");
    if (!u) { u = this.#make(); this.units.push(u); }
    Object.assign(u, {
      state: "chase", x: best[0], z: best[1], v: 8, t: 0, replan: 0, pts: null,
      yaw: Math.atan2(-(player.x - best[0]), -(player.z - best[1])), ph: Math.random(),
    });
    u.obj.visible = true;
    this.#place(u);
    return true;
  }

  #place(u) {
    u.obj.position.set(u.x, this.city.groundAt(u.x, u.z), u.z);
    u.obj.rotation.set(0, u.yaw, 0);
  }

  /** Rotada konuma en yakın noktadan `ahead` m ilerideki hedef */
  #aim(u, ahead) {
    const P = u.pts;
    let bi = 0, bd = Infinity;
    for (let i = 0; i < P.length - 1; i++) {
      const [ax, az] = P[i], [bx, bz] = P[i + 1];
      const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((u.x - ax) * vx + (u.z - az) * vz) / l2));
      const d = Math.hypot(ax + vx * t - u.x, az + vz * t - u.z);
      if (d < bd) { bd = d; bi = i + t; }
    }
    let i = Math.floor(bi), rest = ahead;
    let [px, pz] = [P[i][0] + (P[Math.min(i + 1, P.length - 1)][0] - P[i][0]) * (bi - i), P[i][1] + (P[Math.min(i + 1, P.length - 1)][1] - P[i][1]) * (bi - i)];
    while (i < P.length - 1) {
      const [bx, bz] = P[i + 1];
      const l = Math.hypot(bx - px, bz - pz);
      if (l >= rest) return [px + ((bx - px) * rest) / l, pz + ((bz - pz) * rest) / l, i + 1];
      rest -= l;
      px = bx; pz = bz; i++;
    }
    return [px, pz, i];
  }

  /**
   * Her kare. player: {x, z, yaw, speed, down (yerde/durdu), present (oyuncu sahada)}
   * Döndürür: {siren: en yakın ekibe uzaklık, busted?, escaped?, stars, line?}
   */
  update(dt, player, camPos) {
    this.t += dt;
    this.lineCool = Math.max(0, this.lineCool - dt);
    const res = { siren: Infinity, stars: this.stars };
    let nearest = Infinity;
    for (const u of this.units) {
      if (u.state === "off") continue;
      u.t += dt;
      const dx = player.x - u.x, dz = player.z - u.z, dist = Math.hypot(dx, dz);
      let want = 0, tx = u.x, tz = u.z;
      if (u.state === "chase" && player.present) {
        nearest = Math.min(nearest, dist);
        if (dist < 22) {
          // dipte: doğrudan oyuncunun biraz önünü hedefle (sıkıştır)
          const lead = Math.min(1.2, dist / 18);
          tx = player.x - Math.sin(player.yaw) * player.speed * lead;
          tz = player.z - Math.cos(player.yaw) * player.speed * lead;
          want = Math.min(SPEED[this.stars], player.speed + (dist > 8 ? 6 : 1.5));
          if (dist < 7 && player.speed < 2) want = 0; // yanında dur
        } else {
          u.replan -= dt;
          if (u.replan <= 0 || !u.pts) {
            u.replan = 1.1 + Math.random() * 0.4;
            const r = this.nav.route(u.x, u.z, player.x, player.z, u.yaw);
            const p = r?.pts || r;
            u.pts = Array.isArray(p) && p.length >= 2 ? p : [[u.x, u.z], [player.x, player.z]];
          }
          const [ax, az, idx] = this.#aim(u, 9 + u.v * 0.45);
          tx = ax; tz = az;
          want = SPEED[this.stars] * (dist > 120 ? 1.12 : 1); // uzaktaysa yetişmeye çalışır
          // virajdan önce yavaşla: sonraki kırılma noktasında yön ne kadar dönüyor
          const P = u.pts;
          if (idx < P.length - 1) {
            const a = P[idx - 1] || [u.x, u.z], b = P[idx], c = P[idx + 1];
            const h1 = Math.atan2(b[0] - a[0], b[1] - a[1]), h2 = Math.atan2(c[0] - b[0], c[1] - b[1]);
            const bend = Math.abs(angDiff(h2, h1));
            const dB = Math.hypot(b[0] - u.x, b[1] - u.z);
            if (bend > 0.5 && dB < 40) want = Math.min(want, 9 + dB * 0.45 + (1 - bend / Math.PI) * 8);
          }
        }
      } else {
        // çekil: ileri yavaşça devam et, görüş dışında kaybol
        want = 9;
        tx = u.x - Math.sin(u.yaw) * 10;
        tz = u.z - Math.cos(u.yaw) * 10;
        const P = camPos || { x: player.x, z: player.z };
        if (u.t > 2 && (Math.hypot(u.x - P.x, u.z - P.z) > 110 || u.t > 20)) { u.state = "off"; u.obj.visible = false; continue; }
      }
      // sürüş: hedefe dön, hızlan/yavaşla
      const wantYaw = Math.atan2(-(tx - u.x), -(tz - u.z));
      const turn = TURN * (10 / Math.max(10, u.v)) ** 0.6 * Math.min(1, u.v / 3 + 0.3);
      const d = angDiff(wantYaw, u.yaw);
      u.yaw += Math.max(-turn * dt, Math.min(turn * dt, d));
      if (Math.abs(d) > 1.2) want = Math.min(want, 8); // ters yöndeyse yavaşça dön
      u.v += Math.max(-BRAKE * dt, Math.min(ACCEL * dt, want - u.v));
      u.v = Math.max(0, u.v);
      u.x += -Math.sin(u.yaw) * u.v * dt;
      u.z += -Math.cos(u.yaw) * u.v * dt;
      // binalara, ağaçlara girmesin (öndeki ve arkadaki iki çember)
      for (const o of [1.4, -1.4]) {
        const ox = -Math.sin(u.yaw) * o, oz = -Math.cos(u.yaw) * o;
        const h = this.city.collideBike(u.x + ox, u.z + oz, 0.95);
        if (h && h.kind !== "edge") {
          u.x = h.x - ox; u.z = h.z - oz;
          u.v *= 0.86;
        }
      }
      for (const w of u.wheels) w.rotation.x -= (u.v * dt) / 0.32;
      this.#place(u);
      // tepe lambası: kırmızı / mavi çakar
      const ph = (this.t * 2.6 + u.ph) % 1;
      const red = ph < 0.5 && ((ph * 8) | 0) % 2 === 0;
      const blue = ph >= 0.5 && (((ph - 0.5) * 8) | 0) % 2 === 0;
      for (const m of u.lights.red) m.emissiveIntensity = red ? 10 : 0.25;
      for (const m of u.lights.blue) m.emissiveIntensity = blue ? 10 : 0.25;
      if (camPos) res.siren = Math.min(res.siren, Math.hypot(u.x - camPos.x, u.z - camPos.z));
    }
    // ekipler birbirinin içine girmesin
    const on = this.units.filter((u) => u.state !== "off");
    for (let i = 0; i < on.length; i++)
      for (let j = i + 1; j < on.length; j++) {
        const a = on[i], b = on[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
        if (d > 0.01 && d < 3.4) {
          const k = (3.4 - d) / 2 / d;
          a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k;
        }
      }
    if (!this.stars) return res;
    // yakalanma: ekip dibinde, sen durmuş ya da yerdeysen
    if (player.present && nearest < BUST_DIST && player.down) this.bust += dt;
    else this.bust = Math.max(0, this.bust - dt * 2);
    if (this.bust > 2.2) {
      res.busted = this.stars;
      this.clear();
      return res;
    }
    // kaçış: bütün ekipler uzakta (ya da hiç ekip yok) kaldıkça ilerler
    if (nearest > LOSE_DIST) this.escape += dt;
    else this.escape = Math.max(0, this.escape - dt * (nearest < 40 ? 2 : 0.6));
    if (this.escape >= this.escapeNeed) {
      res.escaped = this.stars;
      this.clear();
      return res;
    }
    // eksik ekip (kaybolan, sıkışan) tamamlanır
    if (player.present && Math.random() < dt * 0.4 && this.units.filter((u) => u.state === "chase").length < this.stars) this.#spawn(player);
    // megafon repliği
    if (nearest < 45 && this.lineCool <= 0) {
      this.lineCool = 7 + Math.random() * 4;
      const L = player.speed < 2 ? ["Ellerini görebileceğim yere koy!", "Kımıldama!"]
        : ["Sağa çek!", "Motorlu araç sürücüsü, durun!", "Kenara çek dedik!", "Kaçma, kaçamazsın!"];
      res.line = L[Math.floor(Math.random() * L.length)];
      const u = on.reduce((a, b) => (Math.hypot(a.x - player.x, a.z - player.z) < Math.hypot(b.x - player.x, b.z - player.z) ? a : b));
      res.linePos = u.obj.position;
    }
    res.nearest = nearest;
    return res;
  }

  /** Motor bir ekip otosuna girdiyse dışarı it (traffic.collide ile aynı biçim) */
  collide(x, z, r = 0.4) {
    for (const u of this.units) {
      if (u.state === "off") continue;
      const dx = x - u.x, dz = z - u.z;
      if (dx * dx + dz * dz > 16) continue;
      const fx = -Math.sin(u.yaw), fz = -Math.cos(u.yaw);
      const lz = dx * fx + dz * fz, lx = dx * -fz + dz * fx;
      const hl = LEN / 2 + r, hw = WID / 2 + r;
      if (Math.abs(lz) > hl || Math.abs(lx) > hw) continue;
      const pl = hl - Math.abs(lz), pw = hw - Math.abs(lx);
      let nx, nz;
      if (pw < pl) { const s = Math.sign(lx) || 1; nx = -fz * s; nz = fx * s; x += nx * pw; z += nz * pw; }
      else { const s = Math.sign(lz) || 1; nx = fx * s; nz = fz * s; x += nx * pl; z += nz * pl; }
      return { x, z, nx, nz, car: [fx * u.v, fz * u.v], police: true };
    }
    return null;
  }

  /** Küçük harita için ekip konumları */
  blips() {
    return this.units.filter((u) => u.state !== "off").map((u) => ({ x: u.x, z: u.z, police: true, on: ((this.t * 4) | 0) % 2 === 0 }));
  }
}
