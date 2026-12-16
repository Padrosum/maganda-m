// Gelişmiş yordamsal animasyon sistemi.
// Kalıp klip yerine her karede fizikten ve durumdan hesaplanan poz:
//  - Spring / damp: ikinci derece yay (atalet, sarsıntı, gecikme) ve üstel yumuşatma
//  - Gait: adım fazı yürünen YOLA bağlı (ayak kaymaz), yürü→koş geçişi hızla harmanlanır,
//    kalça yüksekliği basan ayağa göre hesaplanır (gövde yere gömülmez, havada kalmaz)
//  - Jest katmanları: telefon, sohbet, el sallama, yumruk, omuz silkme, irkilme, eller belde,
//    tezahürat; her biri yumuşak giriş/çıkış zarfıyla temel pozun üstüne harmanlanır
//  - Bakış: baş (ve kısmen gövde) hedefe sınırlı açıyla, yaylı döner
// Eksen sözleşmesi (three.js, karakterin yerel uzayı): ileri -Z, yukarı +Y, sağ +X.
// Aşağı sarkan uzva +rx ileri salınım; dik duran gövde/başa +rx geriye yatış demektir.

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Kare hızından bağımsız üstel yumuşatma (lambda: 1/sn) */
export const damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));
export function dampAngle(a, b, lambda, dt) {
  let d = b - a;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return a + d * (1 - Math.exp(-lambda * dt));
}
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** İkinci derece yay: f doğal frekans (Hz), z sönüm (1 kritik, <1 sallanır) */
export class Spring {
  constructor(f = 2, z = 0.7, x = 0) {
    this.w = 2 * Math.PI * f;
    this.z = z;
    this.x = x;
    this.v = 0;
  }

  step(target, dt) {
    // yarı örtük Euler, alt adımlı: büyük dt'de patlamasın
    const n = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / n, w = this.w, z = this.z;
    for (let i = 0; i < n; i++) {
      this.v += (w * w * (target - this.x) - 2 * z * w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }

  kick(v) { this.v += v; }
}

/** Yumuşak giriş/çıkışlı zarf: t ∈ [0, dur] */
export function envelope(t, dur, fadeIn = 0.25, fadeOut = 0.35) {
  if (t <= 0 || t >= dur) return 0;
  return smooth(0, fadeIn, t) * (1 - smooth(dur - fadeOut, dur, t));
}

// ---------- İnsan pozu ----------
// Açılar radyan. Kollar: pitch (öne kaldırma), roll (yana açma, dışa +), elbow (bükme).
// Bacaklar: thigh (öne +), knee (bükme +). Gövde: lean (öne +), twist (sola +), roll, pelvisYaw.
export function newPose() {
  return {
    hipY: 0.85, lean: 0, twist: 0, roll: 0, pelvisYaw: 0, pelvisRoll: 0,
    headYaw: 0, headPitch: 0, headRoll: 0,
    lThigh: 0, lKnee: 0, rThigh: 0, rKnee: 0,
    lPitch: 0, lRoll: 0.06, lElbow: 0.15, rPitch: 0, rRoll: 0.06, rElbow: 0.15,
  };
}

/**
 * Jestler: (t sn, kişi tohumu) → üst gövde hedef açıları. Yalnız tanımlı anahtarlar karışır.
 */
export const GESTURES = {
  // sağ el telefonu yüzüne tutar, baş eğik; arada başparmakla kaydırır
  phone: (t) => ({ rPitch: 0.55, rRoll: 0.18, rElbow: 1.95 + Math.sin(t * 3.1) * 0.04, headPitch: 0.42, headYaw: -0.08, lElbow: 0.25 }),
  // sohbet: iki el sırayla anlatır, baş hafif sallanır
  chat: (t) => ({
    rPitch: 0.45 + Math.max(0, Math.sin(t * 2.6)) * 0.35, rElbow: 1.25 + Math.sin(t * 5.2) * 0.25, rRoll: 0.2,
    lPitch: 0.35 + Math.max(0, Math.sin(t * 2.6 + 2.2)) * 0.3, lElbow: 1.15 + Math.sin(t * 4.4 + 1) * 0.2, lRoll: 0.2,
    headYaw: Math.sin(t * 0.9) * 0.25, headPitch: Math.sin(t * 2.1) * 0.06,
  }),
  // el sallama: sağ kol yukarıda, ön kol iki yana
  wave: (t) => ({ rPitch: 0.5, rRoll: 2.35, rElbow: 0.55 + Math.sin(t * 10) * 0.45, headRoll: -0.08 }),
  // yumruk sallama
  fist: (t) => ({ rPitch: 1.75 + Math.sin(t * 15) * 0.18, rRoll: 0.25, rElbow: 1.45, lean: -0.05, headPitch: -0.12 }),
  // eller belde (diva duruşu)
  akimbo: (t) => ({ lPitch: -0.12, lRoll: 0.72, lElbow: 1.85, rPitch: -0.12, rRoll: 0.72, rElbow: 1.85, headRoll: 0.12 + Math.sin(t * 1.4) * 0.05, headPitch: -0.12 }),
  // omuz silkme
  shrug: (t) => {
    const k = Math.max(0, Math.sin(clamp(t / 1.2, 0, 1) * Math.PI));
    return { lPitch: 0.2, lRoll: 0.25 + 0.35 * k, lElbow: 1.45, rPitch: 0.2, rRoll: 0.25 + 0.35 * k, rElbow: 1.45, headRoll: 0.18 * k, headPitch: 0.1 * k };
  },
  // irkilme: kollar yüze, gövde geri
  flinch: () => ({ lPitch: 1.15, lRoll: 0.35, lElbow: 2.05, rPitch: 1.15, rRoll: 0.35, rElbow: 2.05, lean: -0.22, headPitch: 0.25 }),
  // tezahürat: iki kol havada, zıplayan bilekler
  cheer: (t) => ({ lPitch: 0.3, lRoll: 2.6 + Math.sin(t * 9) * 0.2, lElbow: 0.35, rPitch: 0.3, rRoll: 2.6 + Math.sin(t * 9 + 1.3) * 0.2, rElbow: 0.35, headPitch: -0.25 }),
  // panik: kollar havada çırpınır, baş arkaya döner
  panic: (t) => ({
    lPitch: 0.7, lRoll: 1.8 + Math.sin(t * 13) * 0.4, lElbow: 0.8 + Math.sin(t * 11) * 0.3,
    rPitch: 0.7, rRoll: 1.8 + Math.sin(t * 13 + 2) * 0.4, rElbow: 0.8 + Math.sin(t * 11 + 1) * 0.3,
    headYaw: Math.sin(t * 1.6) * 1.1, headPitch: -0.1,
  }),
  // etrafa bakınma
  look: (t) => ({ headYaw: Math.sin(t * 0.8) * 0.85, headPitch: -0.06 + Math.sin(t * 0.5) * 0.08 }),
};

/** Temel poz üstüne jest katmanı (w ağırlığıyla) */
export function layer(pose, g, w) {
  if (!(w > 0)) return;
  for (const k in g) if (k in pose) pose[k] += (g[k] - pose[k]) * w;
}

/**
 * Yürüme/koşma döngüsü. spd: m/s, ph: faz (bir tam döngü 2π = iki adım).
 * Koşu harmanı spd ile; stil: hip (kalça salınımı), arm (kol genliği).
 */
export const LEG = { thigh: 0.41, shin: 0.38, foot: 0.06 };
export function gait(pose, ph, spd, style = {}) {
  const walk = smooth(0.05, 0.9, spd); // dururken 0
  const run = smooth(2.0, 3.4, spd);
  const step = stepLength(spd);
  // adım uzunluğundan uyluk genliği: iki bacak arası açı ≈ adım / bacak
  const A = Math.asin(clamp(step / (2 * (LEG.thigh + LEG.shin + LEG.foot)), 0, 0.95)) * walk;
  for (const [s, off] of [["l", 0], ["r", Math.PI]]) {
    const p = ph + off;
    const sw = Math.sin(p), cw = Math.cos(p);
    // salınım evresinde (bacak öne giderken) diz bükülür; koşuda topuk kalçaya kalkar
    const swing = Math.max(0, cw);
    const knee = 0.05 + walk * (swing * (0.95 + 0.9 * run) + Math.max(0, -sw) * 0.12) + run * 0.25;
    pose[s + "Thigh"] = A * (sw + run * 0.25) + run * 0.12 * swing;
    pose[s + "Knee"] = knee;
  }
  // kollar bacakların tersine; koşuda dirsek 90° ve pompalama
  const arm = (style.arm ?? 1) * walk;
  pose.lPitch = -Math.sin(ph) * (0.32 + 0.4 * run) * arm + run * 0.25;
  pose.rPitch = Math.sin(ph) * (0.32 + 0.4 * run) * arm + run * 0.25;
  pose.lElbow = 0.18 + 0.22 * walk + 1.15 * run + Math.max(0, -Math.sin(ph)) * 0.25 * walk;
  pose.rElbow = 0.18 + 0.22 * walk + 1.15 * run + Math.max(0, Math.sin(ph)) * 0.25 * walk;
  pose.lRoll = pose.rRoll = 0.06 + 0.06 * run;
  // kalça dönüşü, karşı yönde omuz, yana yaylanma
  const hip = style.hip ?? 1;
  pose.pelvisYaw = Math.sin(ph) * (0.1 + 0.08 * run) * walk;
  pose.twist = -pose.pelvisYaw * 1.3;
  pose.pelvisRoll = Math.cos(ph * 2) * 0.03 * walk * hip + Math.sin(ph) * 0.05 * walk * (hip - 1);
  pose.lean = 0.04 * walk + 0.2 * run;
  pose.headPitch = -pose.lean * 0.6;
}

/** Adım uzunluğu (m): yavaş kısa, koşuda uzun */
export function stepLength(spd) {
  return clamp(0.42 + 0.2 * spd, 0.42, 1.35);
}

/** Durma pozu: ağırlık bir bacaktan ötekine, nefes, hafif bakınma (t: zaman, k: kişi tohumu) */
export function idle(pose, t, k = 0, w = 1) {
  if (!(w > 0)) return;
  const shift = Math.sin(t * 0.35 + k * 7) * 0.5 + 0.5; // 0 sol, 1 sağ
  const breath = Math.sin(t * 1.6 + k * 3);
  const mix = (key, v) => { pose[key] += (v - pose[key]) * w; };
  mix("lThigh", 0.02 + 0.05 * shift); mix("rThigh", 0.02 + 0.05 * (1 - shift));
  mix("lKnee", 0.04 + 0.16 * shift); mix("rKnee", 0.04 + 0.16 * (1 - shift));
  mix("pelvisRoll", (shift - 0.5) * 0.09);
  mix("pelvisYaw", 0);
  mix("twist", Math.sin(t * 0.21 + k) * 0.05);
  mix("lean", -0.01 + breath * 0.012);
  mix("lPitch", 0.03); mix("rPitch", 0.03);
  mix("lRoll", 0.08 + breath * 0.01); mix("rRoll", 0.08 + breath * 0.01);
  mix("lElbow", 0.16); mix("rElbow", 0.16);
  mix("headPitch", breath * 0.015);
}

/** Bacak ileri kinematiği: kalça eklemine göre ayak tabanının (y) yüksekliği */
export function footDrop(thigh, knee) {
  return LEG.thigh * Math.cos(thigh) + LEG.shin * Math.cos(thigh - knee) + LEG.foot;
}
