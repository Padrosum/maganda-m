// Adrian Padros, Ablası için canını bile verir.
// Yayalar ve Lülülü diyen hamam böceği.
// Yayalar kaldırımlarda blok çevresinde yürür; her gövde parçası tek
// InstancedMesh (bütün kalabalık ~7 çizim çağrısı). Bazı kadınlar "Ben divayım"
// der; motor hızlı geçince ya da korna çalınınca yayalar laf atar.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { toVertexColors } from "./merge.js";
import { speak } from "./voice.js";
import { GESTURES, LEG, clamp, damp, dampAngle, envelope, footDrop, gait, idle, layer, newPose, smooth, stepLength, wrapAngle } from "./anim.js";

const CURB = 0.15;
const SKIN = ["#f1c7a5", "#d9a37a", "#b97f56", "#8a5a3c", "#e8b896"];
const HAIR = ["#1d1410", "#3b2416", "#6b4423", "#b8863b", "#111", "#7a2e1c"];
const SHIRT = ["#c0392b", "#2c3e50", "#27ae60", "#f1c40f", "#8e44ad", "#ecf0f1", "#d35400", "#16a085", "#e84393", "#34495e"];
const PANTS = ["#1f2a3a", "#2d2d2d", "#4a3b2a", "#3b4f6b", "#6b6b6b"];
const SHOES = ["#141414", "#f2f2f2", "#5a3a22", "#202a44", "#8a1c1c"];
const ELDER_HAIR = ["#e4e6eb", "#cfd4dc", "#b6bcc6"];
const ELDER_SHIRT = ["#7d5a3c", "#556347", "#7e3b33", "#4a5368", "#a87e48", "#6b4f62"];
const ELDER_HAT = ["#3b2c22", "#4b525c", "#6c4a32", "#8e5c38", "#2d343e"];
const ELDER_CANE = ["#5a381d", "#3f2612", "#6e4624"];
const DUTLUK_MAIN = "Buralar eskiden dutluktu, Motoriçem geldi şehir büyüdü!";
const DUTLUK_LINES = [
  DUTLUK_MAIN,
  "Eskiden burada tek bir dut ağacı vardı, şimdi bulvar olmuş!",
  "Motoriçem bu şehri şenlendirdi, maşallah!",
  "Hey gidi günler, buralar hep dutluktu yeğenim!",
];
const DUTLUK_HONK = [
  "Yavaş ol evladım, buralar eskiden dutluktu!",
  "Korna çalma yeğenim, eskiden burada dut toplardık!",
];
const DIVA_LINES = ["Ben divayım!", "Ben divayım, çekil!", "Diva geçiyor!", "Gerçek Diva Motoriçe'dir!"];
const MAN_LINES = ["Abi yavaş!", "Maganda mısın kardeşim?", "Oha, ne hız!", "Egzozu delik mi abi?", "Maganda!"];
const WOMAN_FAST = ["Ayy bu motorcular da yok mu?", "Maganda!", "Ayy, ödüm koptu!"];
// motor yanında durunca dedikodu
const GOSSIP = ["Adrian, Ablasını çok seviyor!", "Gerçek Diva Motoriçe'dir!", "Ben divayım", "Ayy bu motorcular da yok mu?", "Altay'ın en güzel motoru bu mu?"];
const HONK_W = ["Ben divayım, korna çalma!", "Kibar ol biraz!"];
const HONK_M = ["Ne var abi?", "Korna mı çaldın bana?", "Sakin ol şampiyon!"];
// biri ezilince çevredekiler
const SCREAM_W = ["Ayy! Ambulans çağırın!", "Katil maganda!", "İmdaat!"];
const SCREAM_M = ["Ambulans çağırın!", "Adamı ezdi!", "Kaçma lan!", "Plakayı alın!"];
const rnd = (a) => a[Math.floor(Math.random() * a.length)];

// ---------- Konuşma balonu ----------
const bubbleTex = new Map();
function bubbleTexture(text, accent) {
  const key = text + accent;
  if (bubbleTex.has(key)) return bubbleTex.get(key);
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 160;
  const g = c.getContext("2d");
  g.font = `700 64px "Barlow Condensed", system-ui, sans-serif`;
  const w = Math.min(492, g.measureText(text).width + 56);
  const x0 = (512 - w) / 2;
  g.fillStyle = "#fff";
  g.strokeStyle = accent;
  g.lineWidth = 8;
  g.beginPath();
  g.roundRect(x0, 8, w, 104, 22);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(240, 108); g.lineTo(256, 150); g.lineTo(276, 108);
  g.fill();
  g.fillStyle = "#15111f";
  g.textAlign = "center";
  g.textBaseline = "middle";
  let s = 64;
  const fit = (t, min) => {
    while (g.measureText(t).width > w - 36 && s > min) { s -= 2; g.font = `700 ${s}px "Barlow Condensed", system-ui, sans-serif`; }
  };
  fit(text, 40);
  const sp = [...text.matchAll(/ /g)].map((m) => m.index);
  if (g.measureText(text).width > w - 36 && sp.length) {
    // uzun replik: boşluktan ortaya en yakın yerde iki satır
    const cut = sp.reduce((a, i) => (Math.abs(i - text.length / 2) < Math.abs(a - text.length / 2) ? i : a));
    const l1 = text.slice(0, cut), l2 = text.slice(cut + 1);
    s = 46; g.font = `700 ${s}px "Barlow Condensed", system-ui, sans-serif`;
    fit(l1.length > l2.length ? l1 : l2, 24);
    g.fillText(l1, 256, 39);
    g.fillText(l2, 256, 84);
  } else {
    fit(text, 24);
    g.fillText(text, 256, 62);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  bubbleTex.set(key, t);
  return t;
}

class Bubbles {
  constructor(scene, n = 8) {
    this.pool = [];
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
      s.scale.set(2.6, 0.81, 1);
      s.visible = false;
      s.renderOrder = 5;
      scene.add(s);
      this.pool.push({ s, t: 0, follow: null, dy: 0 });
    }
  }
  say(text, follow, dy, accent = "#ff4fa3", dur = 2.6) {
    let b = this.pool.find((p) => p.follow === follow) || this.pool.find((p) => p.t <= 0);
    if (!b) b = this.pool.reduce((a, p) => (p.t < a.t ? p : a));
    b.s.material.map = bubbleTexture(text, accent);
    b.s.material.needsUpdate = true;
    b.t = dur;
    b.follow = follow;
    b.dy = dy;
    b.s.visible = true;
  }
  update(dt) {
    for (const b of this.pool) {
      if (b.t <= 0) continue;
      b.t -= dt;
      const f = b.follow;
      b.s.position.set(f.x, f.y + b.dy + Math.min(0.15, (2.6 - b.t) * 0.6), f.z);
      b.s.material.opacity = Math.min(1, b.t * 3);
      if (b.t <= 0) { b.s.visible = false; b.follow = null; }
    }
  }
}

// ---------- Yayalar ----------
function topAt(geo, h) { geo.translate(0, -h / 2, 0); return geo; } // menteşe üstte

export class Crowd {
  constructor(scene, city, sfx, { count = 50, shadows = true, far = 160, spawn = null } = {}) {
    this.sfx = sfx;
    this.far = far;
    this.bubbles = new Bubbles(scene);
    // yürüyüş yolları: büyük blokların kaldırım ortası (kenardan 1,7 m içeride)
    this.paths = city.solids
      .map((r) => [r[0] + 1.7, r[1] + 1.7, r[2] - 1.7, r[3] - 1.7])
      .filter((r) => r[2] - r[0] > 22 && r[3] - r[1] > 22);
    const mk = (geo, n, cast = shadows) => {
      n = Math.max(1, n);
      const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), n);
      m.count = 0;
      m.castShadow = cast;
      m.frustumCulled = false;
      for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color());
      scene.add(m);
      return m;
    };
    const N = count;
    const elderCount = N > 0 ? Math.min(N, Math.max(8, Math.round(N * 0.14))) : 0;
    // Eklemli gövde: uyluk/baldır/ayakkabı, üst kol/ön kol (el dahil), gövde, baş, saç, etek + Eski Altaylı kasket & baston
    const fore = mergeGeometries([
      topAt(new THREE.BoxGeometry(0.085, 0.24, 0.09), 0.24),
      new THREE.BoxGeometry(0.08, 0.09, 0.05).translate(0, -0.28, -0.005),
    ]);
    const hatGeo = mergeGeometries([
      new THREE.CylinderGeometry(0.132, 0.144, 0.065, 10),
      new THREE.BoxGeometry(0.16, 0.024, 0.11).translate(0, -0.025, -0.105),
    ]);
    const caneGeo = mergeGeometries([
      topAt(new THREE.CylinderGeometry(0.017, 0.013, 0.88, 6), 0.88),
      new THREE.BoxGeometry(0.032, 0.032, 0.12).translate(0, -0.016, -0.04),
    ]);
    this.m = {
      thigh: mk(topAt(new THREE.BoxGeometry(0.14, LEG.thigh, 0.16), LEG.thigh), N * 2),
      shin: mk(topAt(new THREE.BoxGeometry(0.12, LEG.shin, 0.13), LEG.shin), N * 2),
      shoe: mk(new THREE.BoxGeometry(0.11, LEG.foot + 0.01, 0.24).translate(0, -LEG.foot / 2, -0.05), N * 2),
      upper: mk(topAt(new THREE.BoxGeometry(0.1, 0.3, 0.11), 0.3), N * 2),
      fore: mk(fore, N * 2),
      torso: mk(new THREE.BoxGeometry(0.36, 0.56, 0.21), N),
      head: mk(new THREE.SphereGeometry(0.12, 10, 8), N),
      cap: mk(new THREE.SphereGeometry(0.128, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), N, false),
      long: mk(new THREE.BoxGeometry(0.25, 0.34, 0.1), N, false),
      skirt: mk(new THREE.CylinderGeometry(0.19, 0.33, 0.46, 10, 1, true), N),
      hat: mk(hatGeo, elderCount, false),
      cane: mk(caneGeo, elderCount, false),
    };
    this.m.skirt.material.side = THREE.DoubleSide;
    // Başlangıç bulvarına yakın bloklar: ilk Eski Altaylı ("dutlukçu") NPC'ler oyuncunun yolunda dolaşsın
    const spX = spawn ? spawn[0] : -217;
    const spZ = spawn ? spawn[2] : -17;
    const nearPaths = [...this.paths].sort((a, b) => {
      const da = Math.hypot((a[0] + a[2]) / 2 - (spX + 55), (a[1] + a[3]) / 2 - spZ);
      const db = Math.hypot((b[0] + b[2]) / 2 - (spX + 55), (b[1] + b[3]) / 2 - spZ);
      return da - db;
    });
    this.peds = [];
    this.elderLines = 0;
    for (let i = 0; i < N && this.paths.length; i++) {
      const elder = i < elderCount;
      const female = elder ? i % 2 === 1 : Math.random() < 0.5;
      let path = this.paths[Math.floor(Math.random() * this.paths.length)];
      let s0 = null;
      let dir = Math.random() < 0.5 ? 1 : -1;
      if (elder && i < 5 && nearPaths.length) {
        // Başlangıç bulvarının kuzey/güney kaldırım ve yol kenarlarına yerleştir
        path = nearPaths[i % Math.min(2, nearPaths.length)];
        const w = path[2] - path[0], h = path[3] - path[1];
        const southOfBulvar = path[1] > spZ; // güney bloğu: kuzey kenarı (s in [0, w]) bulvara bakar
        const along = Math.max(8, Math.min(w - 8, 16 + i * 22));
        s0 = southOfBulvar ? along : w + h + (w - along);
        dir = i % 2 === 0 ? 1 : -1;
      }
      const per = 2 * (path[2] - path[0] + path[3] - path[1]);
      // Eski Altaylıların çoğu kaldırımdan hafifçe yol kenarına inip yolda dolaşır (bordürden ~0.55 m dışarıda)
      const roadOff = elder && (i < 4 || Math.random() < 0.65) ? -2.25 : 0;
      this.peds.push({
        female, elder, roadOff, toldDutluk: false,
        diva: !elder && female && Math.random() < 0.45,
        skirt: female && Math.random() < (elder ? 0.75 : 0.6),
        path, per, s: s0 !== null ? s0 : Math.random() * per, dir,
        v: elder ? 0.74 + Math.random() * 0.24 : 1.0 + Math.random() * 0.6,
        phase: Math.random() * 6,
        h: (elder ? 0.88 + Math.random() * 0.08 : 0.92 + Math.random() * 0.14) - (female ? 0.05 : 0),
        x: 0, y: roadOff < -1.7 ? 0.02 : CURB, z: 0, yaw: null, yawT: 0,
        cool: elder && i < 5 ? 0.5 : Math.random() * 5, down: false, panic: 0,
        // animasyon durumu: walk | idle | react | panic; jest katmanı ve bakış
        state: "walk", stateT: 0, nextIdle: 8 + Math.random() * 50, spd: 0, k: Math.random(),
        gest: null, gT: 0, gDur: 0, gNext: null, look: 0, off: 0, offT: 0, nx: 0, nz: 0, faceBike: false,
        shoe: new THREE.Color(rnd(SHOES)),
        skin: new THREE.Color(rnd(SKIN)),
        hair: new THREE.Color(rnd(elder ? ELDER_HAIR : HAIR)),
        shirt: new THREE.Color(rnd(elder ? ELDER_SHIRT : SHIRT)),
        pants: new THREE.Color(rnd(PANTS)),
        hat: elder ? new THREE.Color(rnd(ELDER_HAT)) : null,
        cane: elder ? new THREE.Color(rnd(ELDER_CANE)) : null,
      });
    }
    this._m = new THREE.Matrix4();
    this._p = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    this.camera = null;
    this.t = 0;
    this._pose = newPose();
    this._base = newPose();
    this._k = Array.from({ length: 8 }, () => new THREE.Matrix4());
  }

  #pos(p) {
    const [x0, z0, x1, z1] = p.path;
    const w = x1 - x0, h = z1 - z0;
    let s = ((p.s % p.per) + p.per) % p.per;
    let x, z, dx, dz;
    if (s < w) { x = x0 + s; z = z0; dx = 1; dz = 0; }
    else if ((s -= w) < h) { x = x1; z = z0 + s; dx = 0; dz = 1; }
    else if ((s -= h) < w) { x = x1 - s; z = z1; dx = -1; dz = 0; }
    else { s -= w; x = x0; z = z1 - s; dx = 0; dz = -1; }
    // yürüme çizgisine dik (sağ el) yön: kenara çekilme + yol kenarı dolaşma ofseti
    p.nx = -dz; p.nz = dx;
    const totalOff = (p.off || 0) + (p.roadOff || 0);
    p.x = x + p.nx * totalOff; p.z = z + p.nz * totalOff;
    p.y = totalOff < -1.7 ? 0.02 : CURB;
    // three.js: yaw 0 = -Z'ye bakar; yürüyüş yönüne çevir
    p.yawT = Math.atan2(-dx * p.dir, -dz * p.dir);
  }

  /** (x, z) çevresinde r içindeki ayaktaki ilk yaya */
  hitTest(x, z, r) {
    for (const p of this.peds) {
      if (p.down) continue;
      if (Math.abs(p.x - x) < r && Math.abs(p.z - z) < r && Math.hypot(p.x - x, p.z - z) < r) return p;
    }
    return null;
  }

  /** Ezilen yaya kalabalıktan çıkar (ragdoll'u dışarıda çizilir) */
  knockDown(p) {
    p.down = true;
  }

  /** Cesedi kaldırılan yaya uzakta bir kaldırımda yeniden yürümeye başlar */
  revive(p, ax, az) {
    for (let k = 0; k < 20; k++) {
      const path = this.paths[Math.floor(Math.random() * this.paths.length)];
      const cx = (path[0] + path[2]) / 2, cz = (path[1] + path[3]) / 2;
      if (k < 19 && Math.hypot(cx - ax, cz - az) < 120) continue;
      p.path = path;
      p.per = 2 * (path[2] - path[0] + path[3] - path[1]);
      p.s = Math.random() * p.per;
      break;
    }
    p.down = false;
    p.panic = 0;
    p.state = "walk";
    p.gest = null;
    p.yaw = null;
  }

  /** Kaza yerinin çevresindekiler çığlık atıp kaçar */
  scare(x, z, r = 25) {
    let said = 0;
    for (const p of this.peds) {
      if (p.down) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d > r) continue;
      p.panic = 6 + Math.random() * 3;
      this.#gesture(p, "panic", p.panic);
      // olay yerinden uzaklaşan yöne dön
      const ahead = { ...p };
      ahead.s += 1;
      this.#pos(ahead);
      if (Math.hypot(ahead.x - x, ahead.z - z) < d) p.dir *= -1;
      if (said < 2 && d < 18) {
        said++;
        const t = rnd(p.female ? SCREAM_W : SCREAM_M);
        this.bubbles.say(t, p, 2.05 * p.h, "#e0302a", 2.4);
        if (!speak(t, { female: p.female, d })) this.sfx?.chatter(d, p.female);
        p.cool = 8;
      }
    }
  }

  /** bike: {x, z, speed}; honk: bu karede korna çalındı mı */
  /** Jest başlat (dur sn); next: [ad, sn] ardından gelecek jest */
  #gesture(p, name, dur, next = null) {
    p.gest = name;
    p.gT = 0;
    p.gDur = dur;
    p.gNext = next;
  }

  /** Dur ve bir şey yap (telefon, bakınma, sohbet, eller belde) */
  #stop(p, dur, gest, faceBike = false, next = null) {
    p.state = faceBike ? "react" : "idle";
    p.stateT = dur;
    p.faceBike = faceBike;
    if (gest) this.#gesture(p, gest, dur, next);
  }

  /** Durumlar ve davranış: zamanlayıcılar, korna/hız tepkisi, kenara çekilme, bakış */
  #think(p, dt, bike, honk, db) {
    p.panic -= dt;
    p.cool -= dt;
    p.stateT -= dt;
    p.gT += dt;
    if (p.gest && p.gT >= p.gDur) {
      if (p.gNext) this.#gesture(p, p.gNext[0], p.gNext[1]);
      else p.gest = null;
    }
    if (p.panic > 0) p.state = "panic";
    else if (p.state === "panic") { p.state = "walk"; p.gest = null; }
    if ((p.state === "idle" || p.state === "react") && p.stateT <= 0) p.state = "walk";
    if (p.state === "walk" && (p.nextIdle -= dt) <= 0) {
      p.nextIdle = 25 + Math.random() * 55;
      const g = p.diva && Math.random() < 0.5 ? "akimbo" : rnd(["phone", "phone", "look", "chat"]);
      this.#stop(p, 4 + Math.random() * 6, g);
    }
    if (!bike) return;
    // laf atma + jest
    if (p.cool <= 0 && p.panic <= 0) {
      const col = p.elder ? "#f2ae2e" : p.female ? "#ff4fa3" : "#3fa9ff";
      if (p.elder && honk && db < 26) {
        const t = rnd(DUTLUK_HONK);
        this.bubbles.say(t, p, 2.1 * p.h, col, 3.8);
        if (!speak(t, { female: p.female, d: db, role: "elder" })) this.sfx?.chatter(db, p.female);
        this.elderLines++;
        p.cool = 7;
        this.#stop(p, 3.2, "wave", true);
      } else if (p.elder && db < 20) {
        const t = !p.toldDutluk || Math.random() < 0.55 ? DUTLUK_MAIN : rnd(DUTLUK_LINES);
        p.toldDutluk = true;
        this.bubbles.say(t, p, 2.1 * p.h, col, 4.0);
        if (!speak(t, { female: p.female, d: db, role: "elder" })) this.sfx?.chatter(db, p.female);
        this.elderLines++;
        p.cool = 10 + Math.random() * 5;
        this.#stop(p, 3.8, "wave", true);
      } else if (honk && db < 22) {
        const t = rnd(p.female ? HONK_W : HONK_M);
        this.bubbles.say(t, p, 2.05 * p.h, col);
        if (!speak(t, { female: p.female, d: db })) this.sfx?.chatter(db, p.female);
        p.cool = 6;
        // irkil, motora dön, yumruk salla (kadınlar elleri belde)
        this.#stop(p, 2.6, "flinch", true, [p.female ? "akimbo" : "fist", 2.1]);
        p.gDur = 0.45;
      } else if (p.diva && db < 14) {
        const t = rnd(DIVA_LINES);
        this.bubbles.say(t, p, 2.05 * p.h, "#ff4fa3");
        if (!speak(t, { female: true, d: db })) this.sfx?.chatter(db, true);
        p.cool = 9 + Math.random() * 6;
        this.#gesture(p, Math.random() < 0.5 ? "akimbo" : "wave", 2.4);
      } else if (db < 9 && bike.speed > 14) {
        const t = rnd(p.female ? WOMAN_FAST : MAN_LINES);
        this.bubbles.say(t, p, 2.05 * p.h, col);
        if (!speak(t, { female: p.female, d: db })) this.sfx?.chatter(db, p.female);
        p.cool = 8;
        this.#stop(p, 1.9, p.female ? "shrug" : "fist", true);
      } else if (db < 6 && bike.speed < 1.5 && Math.random() < 0.02) {
        const t = rnd(GOSSIP);
        this.bubbles.say(t, p, 2.05 * p.h, col, 3.2);
        if (!speak(t, { female: p.female, d: db })) this.sfx?.chatter(db, p.female);
        p.cool = 14 + Math.random() * 10;
        this.#stop(p, 3.4, "chat", true);
      }
    }
    // hızla üstüne gelen motordan kenara çekil
    if (db < 7 && bike.speed > 6 && p.state !== "panic") {
      const fx = -Math.sin(bike.yaw), fz = -Math.cos(bike.yaw);
      const rx = p.x - bike.x, rz = p.z - bike.z;
      const ahead = rx * fx + rz * fz;
      const side = rx * -fz + rz * fx; // motor çizgisine göre yan
      if (ahead > 0 && Math.abs(side) < 2.2) {
        const away = Math.sign((-fz * p.nx + fx * p.nz) * (side || 1)) || 1;
        p.offT = away * 0.9;
        if (p.gest !== "flinch") this.#gesture(p, "flinch", 0.7, null);
      }
    }
    // bakış: yakındaki motora başını çevir (arkasında kalmışsa değil)
    let lookT = 0;
    if (db < 16 && p.state !== "panic" && p.yaw !== null) {
      const rel = wrapAngle(Math.atan2(-(bike.x - p.x), -(bike.z - p.z)) - p.yaw);
      if (Math.abs(rel) < 2.1) lookT = clamp(rel, -1.25, 1.25);
      if (p.state === "react") p.yawT = p.yaw + rel; // tepki: motora dön
    }
    p.look = damp(p.look, lookT, 5, dt);
  }

  update(dt, bike, honk = false) {
    const cam = this.camera;
    const far2 = this.far * this.far;
    const M = this.m;
    this.t += dt;
    const T = this.t;
    let n2 = 0, n = 0, nLong = 0, nSkirt = 0, nHat = 0, nCane = 0;
    const { _m: m, _p: P, _q: q, _e: e, _v: v, _s: one, _k: K, _pose: pose, _base: base } = this;
    /** out = parent · T(x,y,z) · R(euler) */
    const chain = (out, parent, x, y, z, rx, ry, rz, order) => {
      out.makeRotationFromEuler(e.set(rx, ry, rz, order)).setPosition(x, y, z);
      return out.premultiply(parent);
    };
    const put = (im, idx, mat, color) => {
      im.setMatrixAt(idx, mat);
      im.setColorAt(idx, color);
    };
    for (const p of this.peds) {
      if (p.down) continue;
      const db = bike ? Math.hypot(p.x - bike.x, p.z - bike.z) : 1e9;
      this.#think(p, dt, bike, honk, db);
      const target = p.state === "panic" ? p.v * 3.4 : p.state === "walk" ? p.v : 0;
      p.spd = damp(p.spd, target, p.state === "panic" ? 5 : 3.2, dt);
      p.s += p.spd * p.dir * dt;
      // adım fazı yürünen yola bağlı: yarım döngü (π) = bir adım, ayak kaymaz
      p.phase += (p.spd * dt / stepLength(p.spd)) * Math.PI;
      p.offT = damp(p.offT, 0, 0.35, dt);
      p.off = damp(p.off, p.offT, 7, dt);
      const yawT = p.state === "react" ? p.yawT : null;
      this.#pos(p);
      if (yawT !== null) p.yawT = yawT;
      p.yaw = p.yaw === null ? p.yawT : dampAngle(p.yaw, p.yawT, p.state === "panic" ? 12 : 7, dt);
      if (cam) {
        const d2 = (p.x - cam.position.x) ** 2 + (p.z - cam.position.z) ** 2;
        if (d2 > far2) continue;
      }
      // ---- poz: yürüyüş/koşu + durma + jest + bakış ----
      Object.assign(pose, base);
      gait(pose, p.phase, p.spd, { hip: p.diva ? 2 : p.female ? 1.4 : 1, arm: p.female ? 0.8 : 1 });
      if (p.elder) pose.lean += 0.11; // hafif yaşlı duruşu
      idle(pose, T, p.k, 1 - smooth(0.05, 0.7, p.spd));
      if (p.gest) layer(pose, GESTURES[p.gest](p.gT, p.k), envelope(p.gT, p.gDur, 0.2, 0.3) * (p.gest === "panic" ? 0.8 : 1));
      pose.headYaw += p.look * 0.72;
      pose.twist += p.look * 0.28;
      // kalça yüksekliği: basan (daha uzun uzanan) ayak yere değer
      const hipY = Math.max(footDrop(pose.lThigh, pose.lKnee), footDrop(pose.rThigh, pose.rKnee));

      // ---- matrisler ----
      P.compose(v.set(p.x, p.y, p.z), q.setFromEuler(e.set(0, p.yaw, 0)), one.set(p.h, p.h, p.h));
      const pel = chain(K[0], P, 0, hipY, 0, 0, pose.pelvisYaw, pose.pelvisRoll, "YZX");
      const tor = chain(K[1], pel, 0, 0, 0, -pose.lean, pose.twist, pose.roll, "XYZ");
      put(M.torso, n, chain(m, tor, 0, 0.28, 0, 0, 0, 0, "XYZ"), p.shirt);
      const neck = chain(K[2], tor, 0, 0.58, 0, -pose.headPitch, pose.headYaw, pose.headRoll, "YXZ");
      put(M.head, n, chain(m, neck, 0, 0.13, 0, 0, 0, 0, "XYZ"), p.skin);
      put(M.cap, n, chain(m, neck, 0, 0.155, 0.01, -0.25, 0, 0, "XYZ"), p.hair);
      if (p.elder) put(M.hat, nHat++, chain(m, neck, 0, 0.235, 0.0, -0.06, 0, 0, "XYZ"), p.hat);
      if (p.female) put(M.long, nLong++, chain(m, neck, 0, 0.04, 0.085, 0.08, 0, 0, "XYZ"), p.hair);
      if (p.skirt) put(M.skirt, nSkirt++, chain(m, pel, 0, -0.19, 0, 0, 0, 0, "XYZ"), p.shirt);
      const legC = p.skirt ? p.skin : p.pants;
      for (const side of [-1, 1]) {
        const L = side < 0 ? "l" : "r";
        // kol: omuz → (yana açma, öne kaldırma) → dirsek
        const sh = chain(K[3], tor, side * 0.235, 0.53, 0, pose[L + "Pitch"], 0, side * pose[L + "Roll"], "ZXY");
        put(M.upper, n2, sh, p.shirt);
        const fArm = chain(K[6], sh, 0, -0.3, 0, pose[L + "Elbow"], 0, 0, "XYZ");
        put(M.fore, n2, fArm, p.skin);
        if (p.elder && side === 1) {
          // sağ elde baston: yürürken öne doğru hafif açıyla yere uzanır
          put(M.cane, nCane++, chain(m, fArm, 0.02, -0.27, -0.04, -0.18, 0, 0, "XYZ"), p.cane);
        }
        // bacak: kalça → diz → ayak (yere paralel kalır)
        const th = pose[L + "Thigh"], kn = pose[L + "Knee"];
        const hip = chain(K[4], pel, side * 0.09, 0, 0, th, 0, 0, "XYZ");
        put(M.thigh, n2, hip, legC);
        const shin = chain(K[5], hip, 0, -LEG.thigh, 0, -kn, 0, 0, "XYZ");
        put(M.shin, n2, shin, legC);
        put(M.shoe, n2, chain(m, shin, 0, -LEG.shin, 0, kn - th, 0, 0, "XYZ"), p.shoe);
        n2++;
      }
      n++;
    }
    const set = (im, c) => {
      im.count = c;
      im.instanceMatrix.needsUpdate = true;
      im.instanceColor.needsUpdate = true;
    };
    for (const k of ["thigh", "shin", "shoe", "upper", "fore"]) set(M[k], n2);
    set(M.torso, n); set(M.head, n); set(M.cap, n);
    set(M.long, nLong); set(M.skirt, nSkirt);
    set(M.hat, nHat); set(M.cane, nCane);
    this.bubbles.update(dt);
  }

  /** Test/hata ayıklama: durum sayıları */
  stats() {
    const s = { walk: 0, idle: 0, react: 0, panic: 0, gest: 0, elders: 0, elderLines: this.elderLines, drawn: this.m.torso.count };
    for (const p of this.peds) if (!p.down) { s[p.state]++; if (p.gest) s.gest++; if (p.elder) s.elders++; }
    return s;
  }
}

// ---------- Hamam böcekleri (Lülülü) ----------
// blender/roach.py: iki ayağı üzerinde yürüyen iskeletli böcek; Idle, Walk,
// Run, Talk animasyonları. Her böcek 20 sn'de bir "Lülülü!" der; ardından
// 5'te 3 ihtimalle Adrian dedikodusu gelir.
const ROACH_GOSSIP = "Adrian Ablası ile sinemaya, AVM'ye gittiler!";
const ROACH_EVERY = 20;    // sn: Lülülü aralığı
const ROACH_GOSSIP_P = 3 / 5;

export class Roaches {
  /**
   * gltf: roach.glb. areas: [[x0, z0, x1, z1], ...] dolaşılacak alanlar
   * (arsa, park). groundAt(x, z): zemin yüksekliği.
   */
  constructor(scene, gltf, areas, sfx, { count = 14, groundAt = () => 0.02, shadows = true, far = 120, scale = 0.85 } = {}) {
    this.sfx = sfx;
    this.far = far;
    this.groundAt = groundAt;
    this.bubbles = new Bubbles(scene, 6);
    this.group = new THREE.Group();
    this.group.name = "Roaches";
    scene.add(this.group);
    const clips = Object.fromEntries(gltf.animations.map((c) => [c.name, c]));
    // Tek malzeme (5 çağrı -> 1) ve yakın/uzak gövde: kalıp bir kez hazırlanır
    this.shadows = shadows;
    if (!gltf.userData.roachReady) {
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.05 });
      for (const name of ["Roach_Body", "Roach_Body_LOD"]) {
        const n = gltf.scene.getObjectByName(name);
        if (n && !n.isSkinnedMesh) toVertexColors(n, mat);
      }
      gltf.userData.roachReady = true;
    }
    this.list = [];
    for (let i = 0; i < count; i++) {
      const area = areas[i % areas.length];
      const obj = SkeletonUtils.clone(gltf.scene);
      obj.name = "Lululu";
      obj.scale.setScalar(scale * (0.9 + Math.random() * 0.25));
      // iskeletli ağın sınır küresi bir kez hesaplanıp donar: animasyon payıyla büyütülür
      let hi = null, lo = null;
      obj.traverse((o) => {
        if (!o.isSkinnedMesh) return;
        let p = o; while (p && !/^Roach_Body/.test(p.name)) p = p.parent;
        if (p && /LOD/.test(p.name)) lo = o; else hi = o;
        o.castShadow = false;
        o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.1);
      });
      this.group.add(obj);
      const mixer = new THREE.AnimationMixer(obj);
      const act = {};
      for (const k of ["Idle", "Walk", "Run", "Talk"]) if (clips[k]) act[k] = mixer.clipAction(clips[k]);
      const [x0, z0, x1, z1] = area;
      const r = {
        obj, mixer, act, area, cur: null, hi, lo, near: null, shadow: false,
        x: x0 + 2 + Math.random() * Math.max(0.1, x1 - x0 - 4),
        z: z0 + 2 + Math.random() * Math.max(0.1, z1 - z0 - 4),
        yaw: Math.random() * Math.PI * 2, target: null, rest: Math.random() * 3,
        sayIn: 2 + Math.random() * ROACH_EVERY, gossipIn: 0, talkT: 0, honkCd: 0,
        pos: { x: 0, y: 0, z: 0 }, h: 1.25 * obj.scale.x,
      };
      r.pos.x = r.x; r.pos.z = r.z;
      mixer.update(Math.random() * 2);
      this.#play(r, "Idle", 0);
      this.list.push(r);
    }
  }

  #play(r, name, fade = 0.25) {
    if (r.cur === name || !r.act[name]) return;
    const next = r.act[name];
    next.reset().setEffectiveWeight(1).play();
    if (r.cur && fade > 0) { r.act[r.cur].fadeOut(fade); next.fadeIn(fade); }
    else if (r.cur) r.act[r.cur].stop();
    r.cur = name;
  }

  #pick(r) {
    const [x0, z0, x1, z1] = r.area;
    r.target = [x0 + 1.5 + Math.random() * Math.max(0.1, x1 - x0 - 3), z0 + 1.5 + Math.random() * Math.max(0.1, z1 - z0 - 3)];
  }

  #say(r, text, db, dur) {
    this.bubbles.say(text, r.pos, r.h + 0.9, "#7a3b12", dur);
    r.talkT = Math.max(r.talkT, dur);
  }

  update(dt, who, honk = false, talk = true) {
    for (const r of this.list) {
      const db = who ? Math.hypot(who.x - r.x, who.z - r.z) : 1e9;
      // ---- konuşma ----
      r.sayIn -= dt;
      r.honkCd -= dt;
      if (talk && r.sayIn <= 0) {
        if (db < 35) {
          this.#say(r, "Lülülü!", db, 2.2);
          this.sfx?.lululu(db);
          r.sayIn = ROACH_EVERY;
          if (Math.random() < ROACH_GOSSIP_P) r.gossipIn = 2.3;
        } else r.sayIn = Math.random() * 4; // uzaktaysa yaklaşınca, hepsi birden değil
      }
      if (r.gossipIn > 0 && (r.gossipIn -= dt) <= 0) {
        if (talk && db < 40) {
          this.#say(r, ROACH_GOSSIP, db, 4.2);
          if (!speak(ROACH_GOSSIP, { female: true, d: db, rate: 1.08, role: "roach" })) this.sfx?.lululu(db);
        }
      }
      if (talk && honk && db < 30 && r.honkCd <= 0) {
        this.#say(r, "Lülülü!", db, 2.0);
        this.sfx?.lululu(db);
        r.honkCd = 4;
      }
      // ---- yürüyüş ----
      let speed = 0, dx = 0, dz = 0;
      const flee = who && db < 5;
      if (flee) {
        dx = r.x - who.x; dz = r.z - who.z;
        speed = 3.2;
        const [x0, z0, x1, z1] = r.area;
        if (r.x < x0 + 1 || r.x > x1 - 1 || r.z < z0 + 1 || r.z > z1 - 1) {
          this.#pick(r); speed = 2.4; dx = r.target[0] - r.x; dz = r.target[1] - r.z;
        }
        r.talkT = 0;
      } else if (r.talkT > 0) {
        r.talkT -= dt;
        if (who) { dx = who.x - r.x; dz = who.z - r.z; } // konuşurken oyuncuya döner
      } else if (r.rest > 0) {
        r.rest -= dt;
      } else {
        if (!r.target) this.#pick(r);
        dx = r.target[0] - r.x; dz = r.target[1] - r.z;
        if (Math.hypot(dx, dz) < 0.4) { r.target = null; r.rest = 1 + Math.random() * 4; dx = dz = 0; }
        else speed = 0.9;
      }
      if (dx || dz) {
        const want = Math.atan2(-dx, -dz);
        let d = want - r.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        r.yaw += d * Math.min(1, dt * (flee ? 9 : 5));
      }
      r.x += -Math.sin(r.yaw) * speed * dt;
      r.z += -Math.cos(r.yaw) * speed * dt;
      this.#play(r, speed > 2 ? "Run" : speed > 0 ? "Walk" : r.talkT > 0 ? "Talk" : "Idle");
      if (r.cur === "Run") r.act.Run.timeScale = speed / 2.6;
      const y = this.groundAt(r.x, r.z);
      r.pos.x = r.x; r.pos.y = y; r.pos.z = r.z;
      // ---- çizim: uzaktakiler gizli, animasyonları durur ----
      const vis = db < this.far;
      r.obj.visible = vis;
      if (!vis) continue;
      r.obj.position.set(r.x, y, r.z);
      // yakında tam gövde ve gölge; uzakta sade gövde, gölgesiz
      const near = db < 22 || !r.lo;
      if (near !== r.near) { r.near = near; if (r.hi) r.hi.visible = near; if (r.lo) r.lo.visible = !near; }
      const sh = this.shadows && db < 30;
      if (sh !== r.shadow) { r.shadow = sh; if (r.hi) r.hi.castShadow = sh; }
      r.obj.rotation.y = r.yaw;
      r.mixer.update(dt);
    }
    this.bubbles.update(dt);
  }

  /** Test/hata ayıklama */
  stats() {
    const s = { count: this.list.length, visible: 0, near: 0, shadow: 0 };
    for (const r of this.list) {
      if (r.obj.visible) { s.visible++; if (r.near) s.near++; if (r.shadow) s.shadow++; }
      s[r.cur] = (s[r.cur] || 0) + 1;
    }
    return s;
  }
}
