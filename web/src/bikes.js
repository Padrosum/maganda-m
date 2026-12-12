// Adrian Padros, Ablası için canını bile verir.
// Motor kataloğu: görünen bilgiler + sürüş fiziği değerleri.
// Adlar yayın için hafif sansürlü (marka adı değil, esinlenme). Teknik
// bilgiler yaklaşık, oyun
// dengesi için fizik değerleri ayrıca ayarlandı.
//
// phys:
//   top      son hız (m/s)            accel  kalkış ivmesi (m/s², 1. vites)
//   brake    fren (m/s²)              agility yatış yayı (rad/s; yüksek = çevik)
//   maxLean  en büyük yatış (°)        cgB/cgH ağırlık merkezi: arka akstan ileri / yerden (m)
//   redline, idle  devir              engine ses karakteri: vtwin | i4 | v4 | twin | single
// quad: ATV (dört teker, yatmaz; maxLean yalnız otopilotun yanal ivme sınırı)

export const BIKES = [
  {
    id: "zx6r", name: "Z*-6R", kind: "Supersport", color: "#62b51f", cc: 636, hp: 130, kg: 196,
    phys: { top: 72, accel: 9.0, brake: 13, agility: 7.4, maxLean: 50, cgB: 0.66, cgH: 0.62, redline: 16000, idle: 1300, engine: "i4" },
  },
  {
    id: "zx4rr", name: "Z*-4RR", kind: "Supersport", color: "#7fd13b", cc: 399, hp: 77, kg: 189,
    phys: { top: 61, accel: 7.6, brake: 12.5, agility: 8.0, maxLean: 50, cgB: 0.65, cgH: 0.6, redline: 16000, idle: 1500, engine: "i4" },
  },
  {
    id: "mt25", name: "M*-25", kind: "Naked", color: "#3d63e6", cc: 249, hp: 35, kg: 169,
    phys: { top: 46, accel: 5.0, brake: 11.5, agility: 8.6, maxLean: 45, cgB: 0.64, cgH: 0.62, redline: 13000, idle: 1400, engine: "twin" },
  },
  {
    id: "panigale", name: "Pan*gale V4", kind: "Superbike", color: "#e2243c", cc: 1103, hp: 215, kg: 191,
    phys: { top: 83, accel: 10.8, brake: 14, agility: 7.2, maxLean: 52, cgB: 0.68, cgH: 0.63, redline: 15500, idle: 1400, engine: "v4" },
  },
  {
    id: "hayabusa", name: "Hay*busa", kind: "Hyperbike", color: "#d8d4cc", cc: 1340, hp: 187, kg: 264,
    phys: { top: 83, accel: 10.2, brake: 13, agility: 5.6, maxLean: 46, cgB: 0.76, cgH: 0.6, redline: 11000, idle: 1100, engine: "i4" },
  },
  {
    id: "chopper", name: "Chopper", kind: "Cruiser", color: "#d2452e", cc: 1450, hp: 70, kg: 290,
    phys: { top: 47, accel: 6.2, brake: 10, agility: 4.6, maxLean: 34, cgB: 0.8, cgH: 0.6, redline: 5600, idle: 850, engine: "vtwin" },
  },
  {
    id: "atv", name: "ATV 450", kind: "Arazi (ATV)", color: "#d99a0b", cc: 449, hp: 42, kg: 175, quad: true,
    phys: { top: 30, accel: 7.4, brake: 10.5, agility: 6, maxLean: 36, cgB: 0.56, cgH: 0.64, redline: 10500, idle: 1500, engine: "single" },
  },
  // Kilitli araçlar: garajda "sena" kodu açar. İmpala ayrıca 10 kedi besleyince Başkan'dan hediye.
  {
    id: "gs1200", name: "GS 1200", kind: "Macera (Adventure)", color: "#1d4fa0", cc: 1254, hp: 136, kg: 249, code: true,
    phys: { top: 63, accel: 7.8, brake: 12, agility: 6.0, maxLean: 44, cgB: 0.74, cgH: 0.66, redline: 9000, idle: 1000, engine: "twin" },
  },
  {
    id: "impala", name: "İmpala", kind: "Klasik (1960'lar)", color: "#1b3f7a", cc: 5700, hp: 250, kg: 1650, quad: true, car: true, code: true,
    phys: { top: 50, accel: 5.6, brake: 9, agility: 5, maxLean: 30, cgB: 1.5, cgH: 0.55, redline: 5200, idle: 650, engine: "vtwin" },
  },
  {
    id: "cabrio", name: "Cabrio", kind: "Üstü açık", color: "#c41a1a", cc: 3000, hp: 340, kg: 1500, quad: true, car: true, code: true,
    phys: { top: 68, accel: 8.4, brake: 11, agility: 6, maxLean: 30, cgB: 1.25, cgH: 0.5, redline: 7000, idle: 800, engine: "i4" },
  },
];

/** Kilit: "sena" kodu hepsini açar; İmpala kedi ödülüyle de açılır. */
export const CODE = "sena";
export function isLocked(b, store) {
  if (!b.code) return false;
  if (store.get("unlock.sena")) return false;
  return !(b.id === "impala" && store.get("unlock.impala"));
}

/** Garajdaki çubuklar için 0..1 puanlar (katalog içinde göreli). */
export function ratings(b) {
  const p = b.phys;
  const clamp = (x) => Math.max(0.08, Math.min(1, x));
  return {
    "Hız": clamp(p.top / 84),
    "İvme": clamp((p.accel - 4) / 7),
    "Viraj": b.car ? 0.45 : b.quad ? 0.55 : clamp(((p.maxLean - 30) / 22) * 0.55 + ((p.agility - 4) / 4.6) * 0.45),
    "Ön kaldırma": b.quad ? 0.08 : clamp((p.accel * p.cgH) / (9.81 * p.cgB) - 0.15),
  };
}

export const byId = Object.fromEntries(BIKES.map((b) => [b.id, b]));
