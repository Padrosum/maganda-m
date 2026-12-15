// Şehir içi mini görevler:
// 1) Kara Panter Tekel kurye teslimatı (Miting Alanı, köyler, Tepe Meydanı)
// 2) Tepe Tırmanışı zaman yarışı (Tepe Yolu başlangıcından Tepe Meydanı zirvesine)
import * as THREE from "three";

const CARGOS = ["Semaver çayı", "Soğuk gazoz kasası", "Acil büfe paketi", "Kuruyemiş kolisi", "Sıcak poğaça"];

const EDS_SPOTS = [
  { id: "bulvar-bati", name: "Batı Bulvar EDS", road: [-85, -20], pole: [-85, -31.4], yaw: 0, minKmh: 110 },
  { id: "bulvar-dogu", name: "Doğu Bulvar EDS", road: [195, -20], pole: [195, -31.4], yaw: 0, minKmh: 110 },
  { id: "kuzey-bulvar", name: "Kuzey Bulvar EDS", road: [50, 115], pole: [61.4, 115], yaw: -Math.PI / 2, minKmh: 110 },
];

function makeEdsCamera() {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b404c, roughness: 0.55, metalness: 0.4 });
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x1b1d24, roughness: 0.45, metalness: 0.2 });
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffd400 });
  const lensMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xff3b4e });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.6, 10), poleMat);
  pole.position.y = 2.3;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.45, 10), stripeMat);
  stripe.position.y = 2.6;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 0.48), boxMat);
  head.position.set(0, 4.65, 0.12);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12), lensMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(-0.1, 4.65, 0.37);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), ledMat);
  led.position.set(0.18, 4.78, 0.37);
  g.add(pole, stripe, head, lens, led);
  return { group: g, led };
}

function makeRing(color, r = 4.2, height = 9) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(r, 0.22, 10, 40),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.25;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.45, r * 0.85, height, 20, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.y = height * 0.5;
  g.add(ring, beam);
  return { group: g, ring, beam };
}

function makeGate(color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 });
  const pillarGeo = new THREE.CylinderGeometry(0.16, 0.2, 4.6, 10);
  const L = new THREE.Mesh(pillarGeo, mat); L.position.set(-4.2, 2.3, 0);
  const R = new THREE.Mesh(pillarGeo, mat); R.position.set(4.2, 2.3, 0);
  const top = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.36, 0.36), mat); top.position.set(0, 4.6, 0);
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(8.2, 0.5),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
  );
  line.rotation.x = -Math.PI / 2;
  line.position.y = 0.08;
  g.add(L, R, top, line);
  return g;
}

export class Missions {
  constructor(scene, city, store, { sfx, tekel, toast, onTarget }) {
    this.scene = scene;
    this.city = city;
    this.store = store;
    this.sfx = sfx;
    this.tekel = tekel;
    this.toast = toast;
    this.onTarget = onTarget;

    this.deliveries = Number(store.get("missions.deliveries", 0)) || 0;
    this.hillBest = Number(store.get("missions.hillBest", Infinity));
    if (!Number.isFinite(this.hillBest) || this.hillBest <= 0) this.hillBest = Infinity;

    this.orders = this.#buildOrders(city);
    this.orderIdx = 0;
    this.delivery = null; // { ...order, timeLeft, total }

    // Tepe Tırmanışı noktaları: Tepe Yolu alt girişi -> Tepe Meydanı
    const tepe = (city.data.ribbons || []).find((r) => r.name === "Tepe Yolu") || city.data.ribbons?.[2];
    const p0 = tepe?.pts?.[0] || [150, 325, 0];
    const p1 = tepe?.pts?.[Math.min(6, (tepe?.pts?.length || 2) - 1)] || [150, 340, 0];
    const summit = (city.data.views || []).find((v) => v.id === 3 || v.name === "Tepe Meydanı");
    const sp = summit?.center || [62, 562];

    this.hillStart = { x: p0[0], z: p0[1], yaw: Math.atan2(p1[0] - p0[0], p1[1] - p0[1]) };
    this.hillEnd = { x: sp[0], z: sp[1], name: summit?.name || "Tepe Meydanı", r: 20 };
    this.hill = null; // { t }
    this.hillCool = 0;

    // 3B görseller
    this.beacon = makeRing(0xff9f3a, 5.5, 14);
    this.beacon.group.visible = false;
    scene.add(this.beacon.group);

    this.startGate = makeGate(0x38bdf8);
    this.startGate.position.set(this.hillStart.x, city.groundAt(this.hillStart.x, this.hillStart.z), this.hillStart.z);
    this.startGate.rotation.y = this.hillStart.yaw;
    scene.add(this.startGate);

    this.finishBeacon = makeRing(0xf2ae2e, 6.2, 16);
    this.finishBeacon.group.position.set(this.hillEnd.x, city.groundAt(this.hillEnd.x, this.hillEnd.z), this.hillEnd.z);
    this.finishBeacon.group.visible = false;
    scene.add(this.finishBeacon.group);

    // 3B EDS / Hız kameraları (ana bulvar kaldırımlarında)
    this.eds = EDS_SPOTS.map((s) => {
      const m = makeEdsCamera();
      const gy = city.groundAt(s.pole[0], s.pole[1]);
      m.group.position.set(s.pole[0], gy, s.pole[1]);
      m.group.rotation.y = s.yaw;
      scene.add(m.group);
      return { ...s, best: Number(store.get(`eds.${s.id}`, 0)) || 0, cool: 0, mesh: m };
    });

    this.t = 0;
  }

  #buildOrders(city) {
    const d = city.data;
    const tekelPos = d.tekel?.p || [-163.9, -6.6];
    const list = [];
    if (d.rally?.p) {
      list.push({ kind: "rally", id: 0, name: "Miting Alanı", cargo: "Semaver çayı", center: d.rally.p, r: 22, par: 45, pay: 75 });
    }
    (d.villages || []).forEach((v, i) => {
      const dist = Math.hypot(v.c[0] - tekelPos[0], v.c[1] - tekelPos[1]);
      list.push({
        kind: "village",
        id: i,
        name: `${v.name} Köyü`,
        cargo: CARGOS[(i + 1) % CARGOS.length],
        center: v.c,
        r: 24,
        par: Math.max(42, Math.round(dist / 12) + 18),
        pay: Math.max(80, Math.round(dist / 6.5 / 5) * 5),
      });
    });
    const summit = (d.views || []).find((v) => v.id === 3 || v.name === "Tepe Meydanı");
    if (summit) {
      list.push({
        kind: "view",
        id: summit.id,
        name: summit.name,
        cargo: "Soğuk gazoz kolisi",
        center: summit.center,
        r: 22,
        par: 75,
        pay: 135,
      });
    }
    return list;
  }

  /** Tekel'den yeni kurye siparişi al (veya index belirt) */
  startDelivery(idx = null) {
    if (!this.orders.length) return null;
    const pick = idx === null ? this.orders[this.orderIdx++ % this.orders.length] : this.orders[idx % this.orders.length];
    this.delivery = { ...pick, timeLeft: pick.par, total: pick.par };
    const gy = this.city.groundAt(pick.center[0], pick.center[1]);
    this.beacon.group.position.set(pick.center[0], gy, pick.center[1]);
    this.beacon.group.visible = true;
    this.onTarget?.({ kind: pick.kind, id: pick.id, name: pick.name, center: pick.center });
    this.sfx?.mission?.(false);
    this.tekel?.sayMission?.(`${pick.cargo} hazır! ${pick.name}'na yetiştir, ${pick.pay} ₺ kap!`);
    this.toast?.(`Kurye: ${pick.name}`, `${pick.cargo} · ${pick.pay} ₺ (+hız bahşişi) · ${pick.par} sn`);
    return this.delivery;
  }

  cancelDelivery(reason = "") {
    if (!this.delivery) return;
    this.delivery = null;
    this.beacon.group.visible = false;
    this.onTarget?.(null);
    if (reason) this.toast?.("Sipariş iptal", reason);
  }

  /** Tepe Tırmanışı zaman yarışını başlat */
  startHill() {
    if (this.hill) return this.hill;
    this.hill = { t: 0 };
    this.finishBeacon.group.visible = true;
    this.onTarget?.({ kind: "view", id: 3, name: this.hillEnd.name, center: [this.hillEnd.x, this.hillEnd.z] });
    this.sfx?.mission?.(false);
    this.toast?.("Tepe Tırmanışı başladı!", `${this.hillEnd.name} zirvesine bas (+75 ₺ / rekor +150 ₺)`);
    return this.hill;
  }

  cancelHill() {
    if (!this.hill) return;
    this.hill = null;
    this.hillCool = 3;
    this.finishBeacon.group.visible = false;
  }

  /** Her oyun karesi */
  update(dt, who, { riding = false, crashed = false, dead = false } = {}) {
    this.t += dt;
    if (this.hillCool > 0) this.hillCool = Math.max(0, this.hillCool - dt);

    // İşaret animasyonları
    if (this.beacon.group.visible) {
      this.beacon.ring.scale.setScalar(1 + 0.08 * Math.sin(this.t * 5));
      this.beacon.beam.rotation.y += dt * 1.1;
    }
    if (this.finishBeacon.group.visible) {
      this.finishBeacon.ring.scale.setScalar(1 + 0.08 * Math.sin(this.t * 5));
      this.finishBeacon.beam.rotation.y -= dt * 1.1;
    }

    if (!who || dead) return { delivered: false, hillDone: false, eds: null, earned: 0 };

    let delivered = false;
    let hillDone = false;
    let eds = null;
    let earned = 0;

    // 1) Aktif kurye teslimatı
    if (this.delivery) {
      const D = this.delivery;
      D.timeLeft = Math.max(0, D.timeLeft - dt);
      const dist = Math.hypot(who.x - D.center[0], who.z - D.center[1]);
      D.dist = dist;
      if (dist <= D.r && !crashed) {
        const spent = Math.max(0.1, D.total - D.timeLeft);
        const ratio = D.total > 0 ? Math.max(0, D.timeLeft / D.total) : 0;
        const tip = Math.round(ratio * 40 / 5) * 5;
        const pay = (D.pay || 75) + tip;
        earned += pay;
        this.deliveries++;
        this.store.set("missions.deliveries", this.deliveries);
        this.delivery = null;
        this.beacon.group.visible = false;
        this.onTarget?.(null);
        this.sfx?.mission?.(true);
        const tipStr = tip > 0 ? ` (${D.pay} + ${tip} bahşiş)` : "";
        this.toast?.(`Teslimat tamam! +${pay} ₺`, `${D.name}${tipStr} · ${spent.toFixed(1)} sn`);
        delivered = { pay, tip, spent };
      } else if (D.timeLeft <= 0) {
        this.delivery = null;
        this.beacon.group.visible = false;
        this.onTarget?.(null);
        this.toast?.("Teslimat süresi doldu", "Tekel'e uğrayıp yeni sipariş alabilirsin");
      }
    }

    // 2) Tepe Tırmanışı kapısı + zirve
    if (!this.hill && riding && !crashed && this.hillCool <= 0 && (who.speed ?? 0) > 1.5) {
      const ds = Math.hypot(who.x - this.hillStart.x, who.z - this.hillStart.z);
      if (ds < 10.5) this.startHill();
    } else if (this.hill) {
      this.hill.t += dt;
      const de = Math.hypot(who.x - this.hillEnd.x, who.z - this.hillEnd.z);
      this.hill.dist = de;
      if (de <= this.hillEnd.r && riding && !crashed) {
        const rec = this.hill.t;
        const best = rec < this.hillBest;
        const pay = best ? 150 : 75;
        earned += pay;
        if (best) {
          this.hillBest = rec;
          this.store.set("missions.hillBest", rec.toFixed(3));
        }
        this.hill = null;
        this.hillCool = 6;
        this.finishBeacon.group.visible = false;
        if (!this.delivery) this.onTarget?.(null);
        this.sfx?.mission?.(true);
        const m = Math.floor(rec / 60), s = (rec - m * 60).toFixed(2).padStart(5, "0");
        this.toast?.(`Tepe Zirvesi! ${m}:${s} · +${pay} ₺`, best ? "Yeni tırmanış rekoru! (+75 ₺ bonus)" : "Zirve ödülü");
        hillDone = { t: rec, best, pay };
      } else if (this.hill.t > 180) {
        this.cancelHill();
        if (!this.delivery) this.onTarget?.(null);
        this.toast?.("Tırmanış zaman aşımı", "Tepe Yolu başlangıcından yeniden deneyebilirsin");
      }
    }

    // 3) EDS hız kameraları: ana bulvarlarda 110 km/s üstü geçişe flaş + hız rekoru bonusu
    const kmh = Math.round((who.speed || 0) * 3.6);
    for (const c of this.eds) {
      if (c.cool > 0) c.cool = Math.max(0, c.cool - dt);
      if (c.mesh?.led) c.mesh.led.visible = Math.floor(this.t * 3 + c.road[0]) % 2 === 0;
      if (!riding || crashed || c.cool > 0 || kmh < c.minKmh) continue;
      if (Math.hypot(who.x - c.road[0], who.z - c.road[1]) <= 11.5) {
        c.cool = 8;
        const record = kmh > c.best;
        if (record) {
          c.best = kmh;
          this.store.set(`eds.${c.id}`, kmh);
        }
        const pay = record ? 50 : 20;
        earned += pay;
        this.sfx?.cameraFlash?.();
        eds = { id: c.id, name: c.name, kmh, pay, record };
      }
    }

    return { delivered, hillDone, eds, earned };
  }
}
