// Kazadan sonra kalkış: motordaki ASIL sürücü (aynı kask, tulum, iskelet) yerden kalkar.
// Ragdoll kinematik moda geçer; 15 eklemli poz (body.js gövdesi görünmez, yalnız
// eklem hesabı için) her karede sürücü iskeletinin parçacıklarına eşlenir ve kemikler
// onlardan kurulur. Sıra: sırtüstü yatıştan doğrulma, tek diz, ayağa kalkma,
// silkelenme ve baş sallama, motora yürüme; motora binince iskelet sele yerine döner.
// Poz anahtarları yerel uzayda (ileri -Z, yukarı +Y, sağ +X); ilk 0,7 sn ragdoll'un
// yattığı gerçek pozdan animasyona yumuşak geçilir.
import * as THREE from "three";
import { Body, J } from "./body.js";
import { smooth, dampAngle } from "./anim.js";

const N = 15;
// [head, neck, pelvis, lsh, rsh, lel, rel, lha, rha, lhi, rhi, lkn, rkn, lft, rft]
const K = {
  lie: [
    [0, 0.14, 0.74], [0, 0.12, 0.54], [0, 0.12, 0], [-0.2, 0.12, 0.48], [0.2, 0.12, 0.48],
    [-0.4, 0.08, 0.32], [0.4, 0.08, 0.3], [-0.46, 0.06, 0.06], [0.44, 0.06, 0.08],
    [-0.1, 0.11, 0], [0.1, 0.11, 0], [-0.15, 0.1, -0.45], [0.17, 0.27, -0.36], [-0.17, 0.06, -0.9], [0.17, 0.06, -0.74],
  ],
  sit: [
    [0, 0.8, 0.08], [0, 0.6, 0.12], [0, 0.13, 0], [-0.2, 0.55, 0.12], [0.2, 0.55, 0.12],
    [-0.3, 0.3, 0.26], [0.3, 0.3, 0.26], [-0.3, 0.05, 0.32], [0.3, 0.05, 0.32],
    [-0.1, 0.12, 0], [0.1, 0.12, 0], [-0.12, 0.36, -0.34], [0.12, 0.36, -0.34], [-0.12, 0.06, -0.66], [0.12, 0.06, -0.66],
  ],
  kneel: [
    [0, 1.24, -0.1], [0, 1.05, -0.06], [0, 0.56, 0.05], [-0.2, 1.0, -0.04], [0.2, 1.0, -0.04],
    [-0.16, 0.8, -0.24], [0.26, 0.8, -0.26], [0.04, 0.62, -0.4], [0.18, 0.62, -0.42],
    [-0.1, 0.53, 0.05], [0.1, 0.53, 0.05], [-0.12, 0.07, 0.08], [0.12, 0.5, -0.4], [-0.12, 0.06, 0.5], [0.12, 0.06, -0.4],
  ],
};

/** Zaman çizelgesi (sn): [başlangıç, anahtar] — aralar harmanlanır */
const TL = [[0, "lie"], [0.55, "lie"], [1.25, "sit"], [1.55, "sit"], [2.2, "kneel"], [2.45, "kneel"], [3.05, "stand"]];
const DUST_T = 3.05, DUST_END = 4.15;

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

export class GetUp {
  /** ragdoll: yerde yatan sürücü; from: {x, z, yaw} (baş +Z yönünde); bikeAt: () => {x, z} binilecek yer */
  constructor(scene, ragdoll, from, bikeAt) {
    this.scene = scene;
    this.ragdoll = ragdoll;
    this.body = new Body(scene, {}, { shadows: false });
    this.body.group.visible = false; // yalnız eklem hesabı
    this.from = from;
    this.bikeAt = bikeAt;
    this.start = ragdoll.snapshot();
    this.t = 0;
    this.x = from.x; this.z = from.z; this.yaw = from.yaw;
    this.walkT = 0;
    this.done = false;
    this.body.pose({ amp: 0 });
    K.stand = Array.from({ length: N }, (_, j) => [this.body.local[j * 3], this.body.local[j * 3 + 1], this.body.local[j * 3 + 2]]);
    this.walkDur = null;
    this.targets = {};
  }

  get pelvis() {
    return this.ragdoll.hips;
  }

  /** 15 eklemli gövdeden sürücü iskeletinin parçacık hedefleri */
  #targets() {
    const P = this.body.p, T = this.targets;
    const j = (i, out = new THREE.Vector3()) => out.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    const set = (k, v) => { (T[k] ||= new THREE.Vector3()).copy(v); };
    const pel = j(J.pelvis), neck = j(J.neck), head = j(J.head);
    set("hips", pel);
    set("spine", _a.lerpVectors(pel, neck, 0.3));
    set("chest", _a.lerpVectors(pel, neck, 0.6));
    set("neck", _a.lerpVectors(pel, neck, 0.95));
    set("head", _a.lerpVectors(neck, head, 0.4));
    set("headTip", _a.subVectors(head, neck).multiplyScalar(1.5).add(neck));
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    // ayak burnu: yatarken yukarı, ayaktayken ileri
    const up = Math.max(0, Math.min(1, (neck.y - pel.y) / 0.5));
    const ang = (1 - up) * Math.PI * 0.45;
    for (const [s, sh, el, ha, hi, kn, ft] of [["L", J.lsh, J.lel, J.lha, J.lhi, J.lkn, J.lft], ["R", J.rsh, J.rel, J.rha, J.rhi, J.rkn, J.rft]]) {
      const S = j(sh), E = j(el), Hd = j(ha);
      set("shoulder" + s, _a.lerpVectors(neck, S, 0.25));
      set("upper_arm" + s, S);
      set("forearm" + s, E);
      set("hand" + s, Hd);
      set("hand" + s + "Tip", _b.subVectors(Hd, E).normalize().multiplyScalar(0.1).add(Hd));
      const F = j(ft);
      set("thigh" + s, j(hi));
      set("shin" + s, j(kn));
      set("foot" + s, _a.copy(F).setY(F.y + 0.05));
      set("foot" + s + "Tip", _c.set(F.x + fx * 0.16 * Math.cos(ang), F.y + 0.05 + 0.16 * Math.sin(ang), F.z + fz * 0.16 * Math.cos(ang)));
    }
    // başlangıçta ragdoll'un gerçek yatış pozundan geçiş
    const w = smooth(0, 0.7, this.t);
    if (w < 1) for (const k in T) if (this.start[k]) T[k].lerpVectors(this.start[k], T[k], w);
    return T;
  }

  #blend(t) {
    let i = 0;
    while (i < TL.length - 1 && t >= TL[i + 1][0]) i++;
    const [t0, a] = TL[i];
    const [t1, b] = TL[Math.min(i + 1, TL.length - 1)];
    const k = t1 > t0 ? smooth(0, 1, (t - t0) / (t1 - t0)) : 1;
    const A = K[a], B = K[b], L = this.body.local;
    for (let j = 0; j < N; j++) {
      for (let c = 0; c < 3; c++) L[j * 3 + c] = A[j][c] + (B[j][c] - A[j][c]) * k;
      // kalkarken gövde ileri-yukarı yay çizer (düz çizgi değil)
      if (a !== b) L[j * 3 + 1] += Math.sin(k * Math.PI) * 0.05;
    }
    if (t < 0.55) {
      // yerde inleyip kıpırdanma
      const w = Math.sin(t * 9) * 0.03;
      L[J.head * 3] += w; L[J.rkn * 3 + 1] += Math.abs(w) * 2;
    }
  }

  #dust(t) {
    // ayakta: sol el uyluğu, sağ el göğsü silker; baş sallanır
    const L = this.body.local, S = K.stand;
    for (let j = 0; j < N; j++) for (let c = 0; c < 3; c++) L[j * 3 + c] = S[j][c];
    const e = smooth(DUST_T, DUST_T + 0.15, t) * (1 - smooth(DUST_END - 0.2, DUST_END, t));
    const pat = Math.sin(t * 15);
    const set = (j, x, y, z) => {
      L[j * 3] += (x - L[j * 3]) * e; L[j * 3 + 1] += (y - L[j * 3 + 1]) * e; L[j * 3 + 2] += (z - L[j * 3 + 2]) * e;
    };
    set(J.lel, -0.27, 1.0, -0.1);
    set(J.lha, -0.13, 0.76 + pat * 0.08, -0.16);
    set(J.rel, 0.3, 1.1, -0.16);
    set(J.rha, 0.1, 1.2 + Math.sin(t * 15 + 1.6) * 0.07, -0.17);
    L[J.head * 3] += Math.sin(t * 19) * 0.035 * e;
    L[J.head * 3 + 2] += 0.02 * e;
  }

  /** dt ilerlet; bittiğinde true döner */
  update(dt, ground) {
    if (this.done) return true;
    this.t += dt;
    const t = this.t;
    let y = this.from.y;
    if (t < DUST_T) this.#blend(t);
    else if (t < DUST_END) this.#dust(t);
    else {
      // motora yürü: dön, birkaç adım
      const b = this.bikeAt();
      const dx = b.x - this.x, dz = b.z - this.z, d = Math.hypot(dx, dz);
      const want = Math.atan2(-dx, -dz);
      this.yaw = dampAngle(this.yaw, want, 8, dt);
      if (this.walkDur === null) this.walkDur = Math.min(2.2, Math.max(0.5, d / 1.5));
      this.walkT += dt;
      const v = d > 0.35 ? Math.min(1.5, d / Math.max(0.15, this.walkDur - this.walkT + 0.15)) : 0;
      if (d > 0.01) { this.x += (dx / d) * v * dt; this.z += (dz / d) * v * dt; }
      this.body.pose({ phase: this.walkT * 7.5, amp: Math.min(1, v / 1.2) });
      if (d < 0.4 || this.walkT > this.walkDur + 0.6) this.done = true;
    }
    if (t < DUST_END) {
      // yerden kalkarken bakış yönü ileri (ayaklara) döner
      this.yaw = dampAngle(this.yaw, this.from.yaw, 2, dt);
    }
    y = ground(this.x, this.z);
    this.body.place(this.x, y, this.z, this.yaw);
    this.ragdoll.drive(this.#targets());
    return this.done;
  }

  dispose() {
    this.body.dispose(this.scene);
  }
}
