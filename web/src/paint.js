// Motor boyası: garajda ana boya rengi seçilir, motor başına saklanır (store "paint.<id>").
// Ana boya malzemesi: "<id>_Paint" (spor, scooter, araba), "Paint_*" (ATV, chopper), "cross_Red".
import * as THREE from "three";

export const PAINTS = [
  { key: "orig", name: "Fabrika" },
  { key: "red", name: "Kırmızı", hex: "#d01a22" },
  { key: "black", name: "Gece siyahı", hex: "#121214", rough: 0.32 },
  { key: "white", name: "İnci beyazı", hex: "#ecebe6" },
  { key: "teal", name: "Turkuaz", hex: "#13b5c4" },
  { key: "pink", name: "Pembe", hex: "#ff4fa3" },
  { key: "purple", name: "Mor", hex: "#6a2bd0" },
  { key: "green", name: "Yeşil", hex: "#2fbf4a" },
  { key: "orange", name: "Turuncu", hex: "#ff7a1a" },
  { key: "gold", name: "Altın", hex: "#d4a632", metal: 0.85, rough: 0.22 },
];
export const paintByKey = Object.fromEntries(PAINTS.map((p) => [p.key, p]));

const isMainPaint = (name, id) => {
  const n = (name || "").split(".")[0];
  return n === `${id}_Paint` || /^Paint_/.test(n) || n === "cross_Red";
};

/** Modeldeki ana boyaya rengi uygula; "orig" fabrika rengine döndürür. Kaç malzeme boyandığını döndürür. */
export function applyPaint(model, id, key = "orig") {
  const p = paintByKey[key] || paintByKey.orig;
  const seen = new Set();
  let n = 0;
  model.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || seen.has(m) || !isMainPaint(m.name, id)) continue;
      seen.add(m);
      const u = m.userData;
      if (!u.paint0) u.paint0 = { color: m.color.clone(), metal: m.metalness, rough: m.roughness };
      if (p.hex) {
        m.color.set(p.hex);
        m.metalness = p.metal ?? u.paint0.metal;
        m.roughness = p.rough ?? u.paint0.rough;
      } else {
        m.color.copy(u.paint0.color);
        m.metalness = u.paint0.metal;
        m.roughness = u.paint0.rough;
      }
      n++;
    }
  });
  return n;
}

export const paintHex = (key) => paintByKey[key]?.hex || null;
