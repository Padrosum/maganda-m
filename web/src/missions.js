// Şehir içi mini görevler:
// 1) Kara Panter Tekel kurye teslimatı (Miting Alanı, köyler, Tepe Meydanı)
// 2) Tepe Tırmanışı zaman yarışı (Tepe Yolu başlangıcından Tepe Meydanı zirvesine)
import * as THREE from "three";

const CARGOS = ["Semaver çayı", "Soğuk gazoz kasası", "Acil büfe paketi", "Kuruyemiş kolisi", "Sıcak poğaça"];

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

    if (!who || dead) return { delivered: false, hillDone: false, earned: 0 };

    let delivered = false;
    let hillDone = false;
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

    return { delivered, hillDone, earned };
  }
}
