// Şehir içi mini görevler:
// 1) Dükkân görevleri (Kara Panter Tekel, Maviş Döner, Kırmızı Hamburger, Urfa Çiğköfte): kurye, kırılacak kasa
//    (kaza = kasa kırılır), sıcak paket (dar süre), çok duraklı tedarik ve
//    toptancıdan mal getirme. Her dükkân 4 görev sunar; biri bitince yenilenir.
// 2) Tepe Tırmanışı zaman yarışı (Tepe Yolu başlangıcından Tepe Meydanı zirvesine)
// 3) EDS hız kameraları
import * as THREE from "three";

const TEKEL_CARGO = ["Semaver çayı", "Soğuk gazoz kasası", "Acil büfe paketi", "Kuruyemiş kolisi", "Sıcak poğaça", "Volim kolisi"];
const DONER_CARGO = ["Sıcak dürüm", "Yarım ekmek döner", "Porsiyon İskender", "Dürüm + ayran", "Lahmacun-dürüm ikilisi"];
const BURGER_CARGO = ["Duble menü", "Cheeseburger paketi", "Aile boyu patates", "Kırmızı Burger kutusu", "Gece atıştırmalığı"];
const CIGKOFTE_CARGO = ["Acılı dürüm", "Porsiyon çiğköfte", "Urfa menü", "Şalgam kolisi", "Nar ekşili dürüm"];
const CARGO = { tekel: TEKEL_CARGO, doner: DONER_CARGO, burger: BURGER_CARGO, cigkofte: CIGKOFTE_CARGO };
/** Dükkân -> harita/hedef türü (places kind) ve adı */
export const SHOP_PLACES = {
  tekel: { kind: "shop", name: "Kara Panter Tekel" },
  doner: { kind: "doner", name: "Maviş Döner" },
  burger: { kind: "burger", name: "Kırmızı Hamburger" },
  cigkofte: { kind: "cigkofte", name: "Urfa Çiğköfte" },
};
const ROAD = 1.35; // kuş uçuşu -> yol mesafesi tahmini
/** Körfez şubeleri "k_" önekli: aynı ad, aynı menü ve görev şablonları */
export const shopBase = (shop) => shop.replace(/^k_/, "");
const shopTown = (shop) => (shop.startsWith("k_") ? 1 : 0);

/** Görev şablonları: kind, ikon, başlık, açıklama, hız (m/s, süre hesabı), ödeme çarpanı */
const TEMPLATES = {
  tekel: [
    { kind: "courier", icon: "📦", title: (c) => `Kurye: ${c}`, desc: "Tekel'den paketi kap, süre bitmeden teslim et", v: 13, pay: 1.0, far: true },
    { kind: "fragile", icon: "🍾", title: () => "Kırılacak Kasa", desc: "Şişe dolu bira kasası: kaza yaparsan kasa kırılır", v: 10.5, pay: 1.6, fragile: true },
    { kind: "multi", icon: "🚚", title: () => "Gece Tedariki", desc: "Sırayla üç noktaya mal bırak", v: 13, pay: 0.95, stops: 3 },
    { kind: "pickup", icon: "🔁", title: (c) => "Toptancıdan Mal", desc: "Köy bakkalından malı al, Tekel'e getir", v: 13, pay: 1.15, back: true, village: true },
    { kind: "hot", icon: "🧊", title: () => "Buz Gibi Bira Servisi", desc: "Maç başlıyor: bira ısınmadan yetiştir, süre dar", v: 16, pay: 1.3, hot: true },
    { kind: "rally", icon: "🫖", title: () => "Mitinge Semaver Çayı", desc: "Başkan Adrian'ın ekibine sıcak çay yetiştir", v: 13, pay: 1.2, rally: true },
  ],
  doner: [
    { kind: "hot", icon: "🔥", title: (c) => `Sıcak Paket: ${c}`, desc: "Döner soğumadan yetiştir: süre dar, bahşiş bol", v: 16, pay: 1.35, hot: true },
    { kind: "fragile", icon: "🥛", title: () => "Ayran Kasası", desc: "Cam şişe ayran: kaza yaparsan kasa kırılır", v: 10.5, pay: 1.55, fragile: true },
    { kind: "multi", icon: "🍛", title: () => "Toplu İskender Siparişi", desc: "İki adrese sıcak İskender", v: 14, pay: 1.0, stops: 2 },
    { kind: "cats", icon: "🐱", title: () => "Maviş'in Mahalle Kedileri", desc: "Artan eti heykel meydanındaki kedilere götür", v: 12, pay: 1.4, statue: true },
    { kind: "pickup", icon: "🫓", title: () => "Fırından Lavaş", desc: "Köy fırınından taze lavaşı al, Döner'e getir", v: 13, pay: 1.15, back: true, village: true },
  ],
  burger: [
    { kind: "hot", icon: "🍔", title: (c) => `Sıcak Burger: ${c}`, desc: "Köfte soğumadan, patates yumuşamadan yetiştir", v: 16, pay: 1.35, hot: true },
    { kind: "multi", icon: "🌙", title: () => "Gece Burger Turu", desc: "Gece acıkanlara sırayla üç paket", v: 13.5, pay: 1.0, stops: 3 },
    { kind: "fragile", icon: "🥤", title: () => "Kola Kasası", desc: "Cam şişe kola: kaza yaparsan kasa kırılır", v: 10.5, pay: 1.55, fragile: true },
    { kind: "rally", icon: "📣", title: () => "Miting Ekibine Burger", desc: "Başkan Adrian'ın sahne ekibi acıktı, sıcak yetiştir", v: 14, pay: 1.25, rally: true, hot: true },
    { kind: "neighbor", icon: "🤝", title: () => "Tekel'e Burger", desc: "Kara Panter'in nöbet yemeği: karşıya hızlıca götür", v: 9, pay: 1.6, to: "tekel" },
  ],
  cigkofte: [
    { kind: "courier", icon: "🌯", title: (c) => `Kurye: ${c}`, desc: "Çiğköfteyi kap, süre bitmeden teslim et", v: 13, pay: 1.0, far: true },
    { kind: "hot", icon: "🌶️", title: () => "Acılı Dürüm Ekspres", desc: "Acı soğumaz ama müşteri bekleyemez: süre dar", v: 16, pay: 1.3, hot: true },
    { kind: "fragile", icon: "🍷", title: () => "Şalgam Kasası", desc: "Cam şişe şalgam: kaza yaparsan kasa kırılır", v: 10.5, pay: 1.55, fragile: true },
    { kind: "pickup", icon: "🌶", title: () => "Köyden İsot", desc: "Köydeki bahçeden taze isotu al, dükkâna getir", v: 13, pay: 1.2, back: true, village: true },
    { kind: "rally", icon: "📣", title: () => "Mitinge Çiğköfte", desc: "Başkan Adrian'ın kalabalığına tepsi tepsi dürüm", v: 13, pay: 1.2, rally: true },
    { kind: "neighbor", icon: "🤝", title: () => "Döner'e Dürüm İkramı", desc: "Urfalı abiden Döner Ustası'na komşu ikramı", v: 9, pay: 1.6, to: "doner" },
  ],
};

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
  constructor(scene, city, store, { sfx, tekel, doner, burger, cigkofte, branches = {}, toast, onTarget }) {
    this.scene = scene;
    this.city = city;
    this.store = store;
    this.sfx = sfx;
    this.tekel = tekel;
    this.doner = doner;
    this.toast = toast;
    this.onTarget = onTarget;

    this.deliveries = Number(store.get("missions.deliveries", 0)) || 0;
    this.hillBest = Number(store.get("missions.hillBest", Infinity));
    if (!Number.isFinite(this.hillBest) || this.hillBest <= 0) this.hillBest = Infinity;

    this.places = this.#buildPlaces(city);
    this.seq = Number(store.get("missions.seq", 0)) || 0; // görev çekilişi sırası (kalıcı)
    this.npcs = { tekel, doner, burger, cigkofte };
    for (const [k, npc] of Object.entries(branches)) if (npc?.obj) this.npcs[`k_${k}`] = npc;
    this.offers = Object.fromEntries(Object.keys(this.npcs).map((k) => [k, []]));
    for (const k of Object.keys(this.offers)) this.refill(k);
    this.delivery = null; // aktif görev: { ...job, stopIdx, center, name, timeLeft, total, dist }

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

  /** Görev hedefleri: dükkânlar, miting, köyler, seyir terasları, heykel meydanı */
  #buildPlaces(city) {
    const d = city.data;
    const P = [];
    const front = (S, name, kind, id) => {
      if (!S) return;
      const fx = -Math.sin(S.yaw || 0), fz = -Math.cos(S.yaw || 0);
      P.push({ kind, id, name, center: [S.p[0] + fx * 4, S.p[1] + fz * 4], r: 9, shop: true });
    };
    for (const [k, sp] of Object.entries(SHOP_PLACES)) {
      front(d[k], sp.name, sp.kind, 0);
      front(d.korfezShops?.[k], sp.name, sp.kind, 1);
    }
    // Körfez durakları: kavşaklar ve sahil (Altay'dan gelen kurye için uzak, Körfez'in sıcak paketi için yakın)
    (d.korfezPlaces || []).forEach((q, i) => P.push({ kind: "town", id: i, name: q.name, center: q.p, r: 16, far: true }));
    if (d.rally?.p) P.push({ kind: "rally", id: 0, name: "Miting Alanı", center: d.rally.p, r: 22, far: true });
    (d.villages || []).forEach((v, i) => P.push({ kind: "village", id: i, name: `${v.name} Köyü`, center: v.c, r: 24, far: true, village: true }));
    // Kasabalar: meydan (saat kulesi önü) ve çarşı caddesinin girişi
    (d.towns || []).forEach((t, i) => {
      P.push({ kind: "kasaba", id: i * 2, name: `${t.name} Meydanı`, center: t.c, r: 20, far: true });
      P.push({ kind: "kasaba", id: i * 2 + 1, name: `${t.name} Çarşısı`, center: [(t.gate[0] * 2 + t.c[0]) / 3, (t.gate[1] * 2 + t.c[1]) / 3], r: 14, far: true });
    });
    (d.views || []).forEach((v) => P.push({ kind: "view", id: v.id, name: v.name, center: v.center, r: 22, far: v.id === 3 }));
    if (d.gold_statue?.p) P.push({ kind: "statue", id: 0, name: "Altın Motor Heykeli", center: d.gold_statue.p, r: 16, statue: true });
    return P;
  }

  /** Mulberry32: görev çekilişleri yeniden yüklemede de aynı sırayla gelsin */
  #rand() {
    let t = (this.seq = (this.seq + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  #pick(list, avoid = []) {
    const pool = list.filter((p) => !avoid.includes(p));
    return pool.length ? pool[Math.floor(this.#rand() * pool.length)] : list[0];
  }

  #shopPlace(shop) {
    const kind = SHOP_PLACES[shopBase(shop)]?.kind, town = shopTown(shop);
    return this.places.find((p) => p.kind === kind && p.id === town);
  }

  /** Şablondan somut görev üret */
  #makeJob(shop, T) {
    const home = this.#shopPlace(shop);
    if (!home) return null;
    const cargo = CARGO[shopBase(shop)][Math.floor(this.#rand() * 5)];
    // aynı dükkânın listesinde zaten hedef olan yerler son çare olarak seçilsin
    const taken = new Set((this.offers?.[shop] || []).flatMap((j) => j.stops.map((x) => x.name)));
    const fresh = this.places.filter((p) => !p.shop && !taken.has(p.name));
    const others = fresh.length >= 3 ? fresh : this.places.filter((p) => !p.shop);
    const stops = [];
    if (T.to) {
      const to = this.#shopPlace(shopTown(shop) ? `k_${T.to}` : T.to);
      if (!to) return null;
      stops.push(to);
    } else if (T.statue) stops.push(this.places.find((p) => p.statue) || this.#pick(others));
    else if (T.rally) stops.push(this.places.find((p) => p.kind === "rally") || this.#pick(others));
    else if (T.village) stops.push(this.#pick(others.filter((p) => p.village)));
    else if (T.far) stops.push(this.#pick(others.filter((p) => p.far)));
    else if (T.hot) {
      // sıcak paket: dükkâna 700 m'den yakın noktalar
      const near = others.filter((p) => Math.hypot(p.center[0] - home.center[0], p.center[1] - home.center[1]) < 700);
      stops.push(this.#pick(near.length ? near : others));
    } else {
      for (let k = 0; k < (T.stops || 1); k++) stops.push(this.#pick(others, stops));
    }
    if (T.back) stops.push(home);
    let dist = 0, prev = home.center;
    for (const s of stops) {
      dist += Math.hypot(s.center[0] - prev[0], s.center[1] - prev[1]) * ROAD;
      prev = s.center;
    }
    const par = Math.round(dist / T.v + (T.hot ? 10 : T.to ? 8 : 16) + 6 * (stops.length - 1));
    const pay = Math.max(45, Math.round(((40 + dist * 0.11) * T.pay) / 5) * 5);
    return {
      id: `${shop}-${T.kind}-${this.seq >>> 0}`,
      shop, kind: T.kind, icon: T.icon, title: T.title(cargo), desc: T.desc, cargo,
      fragile: !!T.fragile, hot: !!T.hot,
      stops: stops.map((p) => ({ kind: p.kind, id: p.id, name: p.name, center: p.center, r: p.r })),
      par, pay, dist: Math.round(dist),
    };
  }

  /** Dükkânın görev listesini 4'e tamamla (her şablon türünden en çok bir) */
  refill(shop) {
    const T = TEMPLATES[shopBase(shop)];
    const list = this.offers[shop];
    if (!T || !list) return;
    let guard = 0;
    while (list.length < Math.min(4, T.length) && guard++ < 20) {
      const free = T.filter((t) => !list.some((j) => j.kind === t.kind));
      const t = free[Math.floor(this.#rand() * free.length)];
      const j = t && this.#makeJob(shop, t);
      if (j) list.push(j);
    }
    this.store.set("missions.seq", this.seq);
  }

  /** Eski API: Tekel'den ilk kurye görevini al */
  startDelivery(idx = null) {
    const list = this.offers.tekel;
    const j = idx === null ? list.find((x) => x.kind === "courier") || list[0] : list[idx % list.length];
    return j ? this.startJob(j) : null;
  }

  /** Görevi başlat: dükkânın listesinden düşer, yerine yenisi gelir */
  startJob(job) {
    if (this.delivery) return null;
    const list = this.offers[job.shop];
    const i = list.indexOf(job);
    if (i >= 0) list.splice(i, 1);
    this.refill(job.shop);
    this.delivery = { ...job, stopIdx: 0, timeLeft: job.par, total: job.par, crashedOnce: false };
    this.#aim();
    this.sfx?.mission?.(false);
    const who = this.npcs[job.shop];
    const first = job.stops[0].name;
    const line = job.fragile ? `Kasa emanet! ${first}'na yavaş yavaş, ${job.pay} ₺ senin!`
      : job.hot ? `Paket sıcak! ${first}'na uç, soğumasın!`
      : job.stops.length > 1 ? `${job.stops.length} durak var, ilk durak ${first}! Toplam ${job.pay} ₺!`
      : `${job.cargo} hazır! ${first}'na yetiştir, ${job.pay} ₺ kap!`;
    who?.sayMission?.(line);
    this.toast?.(`${job.icon} ${job.title}`, `${job.stops.map((s) => s.name).join(" → ")} · ${job.pay} ₺ · ${job.par} sn`);
    return this.delivery;
  }

  #aim() {
    const D = this.delivery;
    const S = D.stops[D.stopIdx];
    D.center = S.center;
    D.r = S.r;
    D.name = S.name;
    D.stopName = S.name;
    const gy = this.city.groundAt(S.center[0], S.center[1]);
    this.beacon.group.position.set(S.center[0], gy, S.center[1]);
    this.beacon.group.visible = true;
    this.onTarget?.({ kind: S.kind, id: S.id, name: S.name, center: S.center });
  }

  cancelDelivery(reason = "") {
    if (!this.delivery) return;
    this.delivery = null;
    this.beacon.group.visible = false;
    this.onTarget?.(null);
    if (reason) this.toast?.("Görev iptal", reason);
  }

  #fail(title, sub) {
    this.delivery = null;
    this.beacon.group.visible = false;
    this.onTarget?.(null);
    this.sfx?.nope?.();
    this.toast?.(title, sub);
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

    // 1) Aktif dükkân görevi
    if (this.delivery) {
      const D = this.delivery;
      D.timeLeft = Math.max(0, D.timeLeft - dt);
      const dist = Math.hypot(who.x - D.center[0], who.z - D.center[1]);
      D.dist = dist;
      if (D.fragile && crashed) {
        this.#fail({ doner: "Ayran kasası kırıldı!", burger: "Kola kasası kırıldı!", cigkofte: "Şalgam kasası kırıldı!" }[shopBase(D.shop)] || "Bira kasası kırıldı!", "Kaza yaptın, görev başarısız · Dükkândan yenisini al");
      } else if (dist <= D.r && !crashed) {
        if (D.stopIdx < D.stops.length - 1) {
          D.stopIdx++;
          this.sfx?.mission?.(false);
          this.toast?.(`Durak tamam (${D.stopIdx}/${D.stops.length})`, `Sıradaki: ${D.stops[D.stopIdx].name}`);
          this.#aim();
        } else {
          const spent = Math.max(0.1, D.total - D.timeLeft);
          const ratio = D.total > 0 ? Math.max(0, D.timeLeft / D.total) : 0;
          const tip = Math.round((ratio * (D.hot ? 70 : 40)) / 5) * 5;
          const pay = (D.pay || 75) + tip;
          earned += pay;
          this.deliveries++;
          this.store.set("missions.deliveries", this.deliveries);
          this.delivery = null;
          this.beacon.group.visible = false;
          this.onTarget?.(null);
          this.sfx?.mission?.(true);
          const tipStr = tip > 0 ? ` (${D.pay} + ${tip} bahşiş)` : "";
          this.toast?.(`${D.icon} Görev tamam! +${pay} ₺`, `${D.name}${tipStr} · ${spent.toFixed(1)} sn`);
          delivered = { pay, tip, spent, shop: D.shop, kind: D.kind, title: D.title };
        }
      } else if (D.timeLeft <= 0) {
        this.#fail(D.hot ? "Döner soğudu!" : "Süre doldu", "Dükkâna uğrayıp yeni görev alabilirsin");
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
