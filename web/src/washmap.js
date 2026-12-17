// Adrian Padros, Ablası için canını bile verir.
import { pt, rect } from "./orient.js";
import { drawCamera, RADARS, CHECKPOINTS } from "./radar.js";
// Haritadaki ilgi noktaları: motor yıkama yerleri (mavi damla) ve seyir
// terasları (yeşil dağ). Ortak simgeler, arazi çizimi ve büyük harita.
// Büyük harita açıkken oyun durur; bir noktaya dokununca hedef olur.

export const WASH = "#3fa9ff";
export const VIEW = "#5fcf72";
export const SHOP = "#f2ae2e";
export const TARGET = "#ff8a2a";
export const OFFROAD = "#c9782e";
export const RALLY = "#e94b82";
export const HOSPITAL = "#1f6fe0";
export const VILLAGE = "#2dd4bf";
export const HILL = "#38bdf8";
export const DONER = "#5b7cfa";
export const STATUE = "#e8b923";
export const BURGER = "#e5383b";
export const CIGKOFTE = "#d9741f";
export const MOSQUE = "#16a37f";
export const TOWN = "#a78bfa";
export const FENER = "#ef4444";
export const BEACH = "#f4c430";

const shopLogo = new Image();
const logoListeners = [];
shopLogo.onload = () => { for (const fn of logoListeners) fn(); };
shopLogo.src = "./assets/kara-panter.png";
export function onShopLogo(fn) {
  if (shopLogo.complete && shopLogo.naturalWidth > 0) fn();
  else logoListeners.push(fn);
}

function badge(g, x, y, r, color) {
  g.fillStyle = color;
  g.strokeStyle = "rgba(10,8,16,.85)";
  g.lineWidth = Math.max(1.5, r * 0.16);
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.stroke();
}

function label(g, x, y, r, text) {
  if (!text) return;
  g.font = `600 ${Math.round(r * 0.9)}px "Barlow Condensed", system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "top";
  g.lineWidth = 3;
  g.strokeStyle = "rgba(10,8,16,.85)";
  g.fillStyle = "#fff";
  g.strokeText(text, x, y + r + 3);
  g.fillText(text, x, y + r + 3);
}

/** Yuvarlak rozet içinde su damlası. */
export function washIcon(g, x, y, r, color = WASH, text = "") {
  badge(g, x, y, r, color);
  const d = r * 0.62;
  g.save();
  g.translate(x, y);
  g.fillStyle = "#fff";
  g.beginPath();
  g.moveTo(0, -d);
  g.bezierCurveTo(d * 0.35, -d * 0.35, d * 0.7, d * 0.05, d * 0.7, d * 0.3);
  g.arc(0, d * 0.3, d * 0.7, 0, Math.PI);
  g.bezierCurveTo(-d * 0.7, d * 0.05, -d * 0.35, -d * 0.35, 0, -d);
  g.fill();
  g.restore();
  label(g, x, y, r, text);
}

/** Yuvarlak rozet içinde iki tepeli dağ. */
export function viewIcon(g, x, y, r, color = VIEW, text = "") {
  badge(g, x, y, r, color);
  const d = r * 0.62;
  g.save();
  g.translate(x, y);
  g.fillStyle = "#fff";
  g.beginPath();
  g.moveTo(-d, d * 0.55);
  g.lineTo(-d * 0.3, -d * 0.55);
  g.lineTo(0.05 * d, 0.0);
  g.lineTo(d * 0.35, -d * 0.3);
  g.lineTo(d, d * 0.55);
  g.closePath();
  g.fill();
  g.restore();
  label(g, x, y, r, text);
}

/** Kara Panter Tekel rozeti: logo hazırsa PNG, değilse yedek simge. */
export function shopIcon(g, x, y, r, color = SHOP, text = "") {
  badge(g, x, y, r, color);
  if (shopLogo.complete && shopLogo.naturalWidth > 0) {
    const d = r * 0.9;
    g.save();
    g.beginPath();
    g.arc(x, y, d, 0, Math.PI * 2);
    g.clip();
    g.drawImage(shopLogo, x - d, y - d, d * 2, d * 2);
    g.restore();
  } else {
    g.save();
    g.translate(x, y);
    g.fillStyle = "#111";
    g.beginPath();
    g.arc(0, r * 0.06, r * 0.56, 0, Math.PI * 2);
    g.arc(-r * 0.34, -r * 0.34, r * 0.2, 0, Math.PI * 2);
    g.arc(r * 0.34, -r * 0.34, r * 0.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#32e832";
    g.beginPath();
    g.arc(-r * 0.2, 0, r * 0.1, 0, Math.PI * 2);
    g.arc(r * 0.2, 0, r * 0.1, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  label(g, x, y, r, text);
}

/** Yuvarlak rozet içinde tırnaklı lastik (açık arazi). */
export function offroadIcon(g, x, y, r, color = OFFROAD, text = "") {
  badge(g, x, y, r, color);
  g.save();
  g.translate(x, y);
  g.fillStyle = "#fff";
  const R = r * 0.58;
  for (let k = 0; k < 10; k++) { // tırnaklar
    g.save();
    g.rotate((k / 10) * Math.PI * 2);
    g.fillRect(-R * 0.16, -R * 1.08, R * 0.32, R * 0.3);
    g.restore();
  }
  g.beginPath();
  g.arc(0, 0, R * 0.86, 0, Math.PI * 2);
  g.arc(0, 0, R * 0.42, 0, Math.PI * 2, true);
  g.fill();
  g.restore();
  label(g, x, y, r, text);
}

/** Yuvarlak rozet içinde megafon/yıldız (miting alanı). */
export function rallyIcon(g, x, y, r, color = RALLY, text = "") {
  badge(g, x, y, r, color);
  g.save();
  g.translate(x, y);
  g.fillStyle = "#fff";
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r * 0.56 : r * 0.24;
    if (i === 0) g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  g.closePath();
  g.fill();
  g.restore();
  label(g, x, y, r, text);
}

/** Yuvarlak rozet içinde beyaz "H" (Altay Devlet Hastanesi). */
export function hospitalIcon(g, x, y, r, color = HOSPITAL, text = "") {
  badge(g, x, y, r, color);
  g.save();
  g.translate(x, y);
  g.fillStyle = "#fff";
  const w = r * 0.16, h = r * 0.9, s = r * 0.62;
  g.fillRect(-s / 2 - w / 2, -h / 2, w, h);
  g.fillRect(s / 2 - w / 2, -h / 2, w, h);
  g.fillRect(-s / 2, -w / 2, s, w);
  g.restore();
  label(g, x, y, r, text);
}

/** Yuvarlak rozet içinde köy evi (köy meydanı). */
export function villageIcon(g, x, y, r, color = VILLAGE, text = "") {
  badge(g, x, y, r, color);
  const d = r * 0.56;
  g.save();
  g.translate(x, y);
  g.fillStyle = "#fff";
  g.beginPath();
  g.moveTo(0, -d);
  g.lineTo(d, -d * 0.1);
  g.lineTo(d * 0.72, -d * 0.1);
  g.lineTo(d * 0.72, d * 0.75);
  g.lineTo(-d * 0.72, d * 0.75);
  g.lineTo(-d * 0.72, -d * 0.1);
  g.lineTo(-d, -d * 0.1);
  g.closePath();
  g.fill();
  g.restore();
  label(g, x, y, r, text);
}

/** Yuvarlak rozet içinde kubbe ve minare (cami). */
export function mosqueIcon(g, x, y, r, color = MOSQUE, text = "") {
  badge(g, x, y, r, color);
  const d = r * 0.6;
  g.save();
  g.translate(x, y);
  g.fillStyle = "#fff";
  g.beginPath();
  g.arc(-d * 0.15, d * 0.25, d * 0.55, Math.PI, 0); // kubbe
  g.fill();
  g.fillRect(-d * 0.75, d * 0.25, d * 1.2, d * 0.5); // harim
  g.fillRect(d * 0.55, -d * 0.55, d * 0.22, d * 1.3); // minare
  g.beginPath();
  g.moveTo(d * 0.5, -d * 0.55); g.lineTo(d * 0.66, -d * 0.95); g.lineTo(d * 0.82, -d * 0.55);
  g.fill();
  g.restore();
  label(g, x, y, r, text);
}

/** Yuvarlak rozet içinde saat kulesi ve iki ev (kasaba). */
export function townIcon(g, x, y, r, color = TOWN, text = "") {
  badge(g, x, y, r, color);
  const d = r * 0.6;
  g.save();
  g.translate(x, y);
  g.fillStyle = "#fff";
  g.fillRect(-d * 0.2, -d * 0.55, d * 0.4, d * 1.3); // kule
  g.beginPath(); g.moveTo(-d * 0.28, -d * 0.55); g.lineTo(0, -d * 0.95); g.lineTo(d * 0.28, -d * 0.55); g.fill();
  for (const sx of [-1, 1]) {
    g.beginPath();
    g.moveTo(sx * d * 0.32, d * 0.75); g.lineTo(sx * d * 0.32, d * 0.05); g.lineTo(sx * d * 0.62, -d * 0.2);
    g.lineTo(sx * d * 0.92, d * 0.05); g.lineTo(sx * d * 0.92, d * 0.75); g.closePath(); g.fill();
  }
  g.fillStyle = color;
  g.beginPath(); g.arc(0, -d * 0.2, d * 0.12, 0, Math.PI * 2); g.fill(); // saat
  g.restore();
  label(g, x, y, r, text);
}

/** Yuvarlak rozet içinde deniz feneri. */
export function fenerIcon(g, x, y, r, color = FENER, text = "") {
  badge(g, x, y, r, color);
  const d = r * 0.6;
  g.save();
  g.translate(x, y);
  g.fillStyle = "#fff";
  g.beginPath(); g.moveTo(-d * 0.35, d * 0.8); g.lineTo(-d * 0.18, -d * 0.4); g.lineTo(d * 0.18, -d * 0.4); g.lineTo(d * 0.35, d * 0.8); g.fill();
  g.fillRect(-d * 0.28, -d * 0.7, d * 0.56, d * 0.25);
  g.beginPath(); g.moveTo(d * 0.3, -d * 0.6); g.lineTo(d, -d * 0.85); g.lineTo(d, -d * 0.35); g.fill(); // ışık
  g.restore();
  label(g, x, y, r, text);
}

/** Yuvarlak rozet içinde plaj şemsiyesi. */
export function beachIcon(g, x, y, r, color = BEACH, text = "") {
  badge(g, x, y, r, color);
  const d = r * 0.6;
  g.save();
  g.translate(x, y);
  g.fillStyle = "#3a2a05";
  g.beginPath(); g.arc(0, -d * 0.05, d * 0.85, Math.PI, 0); g.closePath(); g.fill();
  g.fillRect(-d * 0.06, -d * 0.05, d * 0.12, d * 0.85);
  g.fillRect(-d * 0.7, d * 0.7, d * 1.4, d * 0.14);
  g.restore();
  label(g, x, y, r, text);
}

/** Yuvarlak rozet içinde yarış bayrağı (Tepe Tırmanışı). */
export function hillIcon(g, x, y, r, color = HILL, text = "") {
  badge(g, x, y, r, color);
  const d = r * 0.56;
  g.save();
  g.translate(x, y);
  g.fillStyle = "#fff";
  g.fillRect(-d * 0.55, -d * 0.75, Math.max(1.5, r * 0.14), d * 1.5);
  g.beginPath();
  g.moveTo(-d * 0.4, -d * 0.72);
  g.lineTo(d * 0.72, -d * 0.35);
  g.lineTo(-d * 0.4, d * 0.05);
  g.closePath();
  g.fill();
  g.restore();
  label(g, x, y, r, text);
}

/** Yuvarlak rozet içinde döner şişi (Maviş Döner). */
export function donerIcon(g, x, y, r, color = DONER, text = "") {
  badge(g, x, y, r, color);
  const d = r * 0.62;
  g.save();
  g.translate(x, y);
  g.fillStyle = "#fff";
  g.fillRect(-r * 0.05, -d, r * 0.1, d * 2); // şiş
  g.fillStyle = "#7a3a12";
  g.beginPath();
  g.moveTo(-d * 0.62, d * 0.55);
  g.lineTo(d * 0.62, d * 0.55);
  g.lineTo(d * 0.36, -d * 0.62);
  g.lineTo(-d * 0.36, -d * 0.62);
  g.closePath();
  g.fill();
  g.strokeStyle = "#f3d9a4";
  g.lineWidth = Math.max(1, r * 0.08);
  for (const k of [-0.25, 0.1]) { g.beginPath(); g.moveTo(-d * 0.5, d * k); g.lineTo(d * 0.5, d * k); g.stroke(); }
  g.restore();
  label(g, x, y, r, text);
}

/** Yuvarlak rozet içinde hamburger (Kırmızı Hamburger). */
export function burgerIcon(g, x, y, r, color = BURGER, text = "") {
  badge(g, x, y, r, color);
  const d = r * 0.6;
  g.save();
  g.translate(x, y);
  g.fillStyle = "#f2a541"; // üst ekmek
  g.beginPath();
  g.ellipse(0, -d * 0.22, d * 0.8, d * 0.48, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = "#6fcf3f"; // marul
  g.fillRect(-d * 0.82, -d * 0.24, d * 1.64, d * 0.16);
  g.fillStyle = "#5a2a12"; // köfte
  g.fillRect(-d * 0.78, -d * 0.06, d * 1.56, d * 0.3);
  g.fillStyle = "#f2a541"; // alt ekmek
  g.fillRect(-d * 0.75, d * 0.3, d * 1.5, d * 0.26);
  g.fillStyle = "#fff6d8";
  for (const k of [-0.4, 0, 0.4]) g.fillRect(d * k - 1, -d * 0.48, 2, 2);
  g.restore();
  label(g, x, y, r, text);
}

/** Yuvarlak rozet içinde sarılmış dürüm (Urfa Çiğköfte). */
export function cigkofteIcon(g, x, y, r, color = CIGKOFTE, text = "") {
  badge(g, x, y, r, color);
  const d = r * 0.62;
  g.save();
  g.translate(x, y);
  g.rotate(-0.6);
  g.fillStyle = "#f3dfb4"; // lavaş
  g.fillRect(-d * 0.85, -d * 0.26, d * 1.5, d * 0.52);
  g.fillStyle = "#7a1d0e"; // çiğköfte ucu
  g.beginPath();
  g.ellipse(d * 0.68, 0, d * 0.2, d * 0.26, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#58c23a"; // marul
  g.beginPath();
  g.ellipse(d * 0.82, -d * 0.12, d * 0.14, d * 0.18, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  label(g, x, y, r, text);
}

/** Yuvarlak rozet içinde kaideli altın motor (şehir meydanı heykeli). */
export function statueIcon(g, x, y, r, color = STATUE, text = "") {
  badge(g, x, y, r, color);
  const d = r * 0.6;
  g.save();
  g.translate(x, y);
  g.fillStyle = "#2a1d05";
  g.fillRect(-d * 0.7, d * 0.45, d * 1.4, d * 0.35); // kaide
  g.beginPath();
  g.arc(-d * 0.42, d * 0.12, d * 0.26, 0, Math.PI * 2);
  g.arc(d * 0.42, d * 0.12, d * 0.26, 0, Math.PI * 2);
  g.fill();
  g.fillRect(-d * 0.45, -d * 0.3, d * 0.9, d * 0.22); // gövde
  g.fillRect(d * 0.15, -d * 0.62, d * 0.12, d * 0.4); // gidon
  g.restore();
  label(g, x, y, r, text);
}

export function poiIcon(g, p, x, y, r, target = false, text = "") {
  if (p.kind === "wash") washIcon(g, x, y, r, target ? TARGET : WASH, text);
  else if (p.kind === "offroad") offroadIcon(g, x, y, r, target ? TARGET : OFFROAD, text);
  else if (p.kind === "shop") shopIcon(g, x, y, r, target ? TARGET : SHOP, text);
  else if (p.kind === "doner") donerIcon(g, x, y, r, target ? TARGET : DONER, text);
  else if (p.kind === "burger") burgerIcon(g, x, y, r, target ? TARGET : BURGER, text);
  else if (p.kind === "cigkofte") cigkofteIcon(g, x, y, r, target ? TARGET : CIGKOFTE, text);
  else if (p.kind === "statue") statueIcon(g, x, y, r, target ? TARGET : STATUE, text);
  else if (p.kind === "rally") rallyIcon(g, x, y, r, target ? TARGET : RALLY, text);
  else if (p.kind === "hospital") hospitalIcon(g, x, y, r, target ? TARGET : HOSPITAL, text);
  else if (p.kind === "village") villageIcon(g, x, y, r, target ? TARGET : VILLAGE, text);
  else if (p.kind === "hill") hillIcon(g, x, y, r, target ? TARGET : HILL, text);
  else if (p.kind === "mosque") mosqueIcon(g, x, y, r, target ? TARGET : MOSQUE, text);
  else if (p.kind === "kasaba") townIcon(g, x, y, r, target ? TARGET : TOWN, text);
  else if (p.kind === "fener") fenerIcon(g, x, y, r, target ? TARGET : FENER, text);
  else if (p.kind === "beach") beachIcon(g, x, y, r, target ? TARGET : BEACH, text);
  else viewIcon(g, x, y, r, target ? TARGET : VIEW, text);
}

export const washName = (lot) => `Yıkama ${lot.id + 1}`;

/** Arsalar, teraslar ve Kara Panter Tekel tek listede. */
export function makePois(city) {
  const list = [
    ...city.lots.map((L) => ({ kind: "wash", id: L.id, name: washName(L), sub: "Motor yıkama", short: String(L.id + 1),
      center: L.center, rect: L.rect, src: L })),
    ...(city.data.views || []).map((v) => ({ kind: "view", id: v.id, name: v.name, sub: "Seyir terası",
      short: "", center: v.center, rect: v.rect, y: v.y || 0, src: v })),
  ];
  const T = city.data.tekel;
  if (T) list.push({ kind: "shop", id: 0, name: "Kara Panter Tekel", sub: "Tekel bayii · 7/24",
    short: "KP", center: [T.p[0], T.p[1]], rect: T.rect, src: T });
  const DN = city.data.doner;
  if (DN) list.push({ kind: "doner", id: 0, name: "Maviş Döner", sub: "Döner · ayran · görevler",
    short: "", center: [DN.p[0], DN.p[1]], rect: DN.rect, src: DN });
  const KH = city.data.burger;
  if (KH) list.push({ kind: "burger", id: 0, name: "Kırmızı Hamburger", sub: "Burger · patates · görevler",
    short: "", center: [KH.p[0], KH.p[1]], rect: KH.rect, src: KH });
  const UC = city.data.cigkofte;
  if (UC) list.push({ kind: "cigkofte", id: 0, name: "Urfa Çiğköfte", sub: "Dürüm · şalgam · görevler",
    short: "", center: [UC.p[0], UC.p[1]], rect: UC.rect, src: UC });
  // Körfez şubeleri (aynı dükkânlar, id 1)
  const KS = city.data.korfezShops || {};
  for (const [k, kind, name, sub, short] of [["tekel", "shop", "Kara Panter Tekel", "Tekel bayii · Körfez şubesi", "KP"],
    ["doner", "doner", "Maviş Döner", "Döner · Körfez şubesi", ""], ["burger", "burger", "Kırmızı Hamburger", "Burger · Körfez şubesi", ""],
    ["cigkofte", "cigkofte", "Urfa Çiğköfte", "Dürüm · Körfez şubesi", ""]]) {
    const S = KS[k];
    if (S) list.push({ kind, id: 1, name, sub, short, center: [S.p[0], S.p[1]], rect: S.rect, src: S, town: "Körfez" });
  }
  const GS = city.data.gold_statue;
  if (GS) list.push({ kind: "statue", id: 0, name: "Altın Motor Heykeli", sub: "Şehir meydanı · Başkan'ın sürprizi",
    short: "", center: [GS.p[0], GS.p[1]], rect: [GS.p[0] - 14, GS.p[1] - 14, GS.p[0] + 14, GS.p[1] + 14], y: GS.y || 0, src: GS });
  const R = city.data.rally;
  if (R) list.push({ kind: "rally", id: 0, name: "Miting Alanı", sub: "Başkan Adrian konuşuyor",
    short: "MA", center: [R.p[0], R.p[1]], rect: R.rect, src: R });
  const HS = city.data.hospital;
  if (HS) list.push({ kind: "hospital", id: 0, name: "Altay Devlet Hastanesi", sub: "Acil servis · 7/24 · 112",
    short: "", center: [HS.p[0], HS.p[1] + 22], rect: HS.rect, src: HS });
  (city.data.villages || []).forEach((v, i) => {
    list.push({
      kind: "village", id: i, name: `${v.name} Köyü`, sub: "Köy meydanı", short: v.name.slice(0, 2).toUpperCase(),
      center: [v.c[0], v.c[1]], rect: [v.c[0] - v.r, v.c[1] - v.r, v.c[0] + v.r, v.c[1] + v.r], y: v.y || 0, src: v,
    });
  });
  // Kasabalar, şehir camileri, Körfez plajı ve deniz feneri
  (city.data.towns || []).forEach((t, i) => list.push({
    kind: "kasaba", id: i, name: `${t.name}`, sub: `${t.sub} · çarşı, saat kulesi, cami`, short: t.name.slice(0, 2).toUpperCase(),
    center: [t.c[0], t.c[1]], rect: [t.c[0] - t.r, t.c[1] - t.r, t.c[0] + t.r, t.c[1] + t.r], y: t.y || 0, src: t,
  }));
  for (const [M, i, sub] of [[city.data.mosque, 0, "Altay · dört minareli külliye"], [city.data.korfezMosque, 1, "Körfez · sahil külliyesi"]]) {
    if (M) list.push({ kind: "mosque", id: i, name: M.name, sub, short: "", center: [M.p[0], M.p[1]], rect: M.rect, src: M, town: i ? "Körfez" : undefined });
  }
  const BC = city.data.beach;
  if (BC) {
    const bz = (BC.z0 + BC.z1) / 2;
    list.push({ kind: "beach", id: 0, name: "Körfez Plajı", sub: "Şemsiyeler · iskele · tekneler", short: "",
      center: [BC.shore - 8, bz], rect: [BC.shore - 20, BC.z0, BC.shore + 30, BC.z1], src: BC, town: "Körfez" });
    const L = BC.lighthouse;
    list.push({ kind: "fener", id: 0, name: "Körfez Feneri", sub: "Koyun kuzey burnu", short: "",
      center: [L[0], L[1]], rect: [L[0] - 10, L[1] - 10, L[0] + 10, L[1] + 10], y: L[2] - 22, src: BC, town: "Körfez" });
  }
  const tepe = (city.data.ribbons || []).find((r) => r.name === "Tepe Yolu") || city.data.ribbons?.[2];
  if (tepe?.pts?.[0]) {
    const tp = tepe.pts[0];
    list.push({
      kind: "hill", id: 0, name: "Tepe Tırmanışı", sub: "Zaman yarışı başlangıcı", short: "TT",
      center: [tp[0], tp[1]], rect: [tp[0] - 12, tp[1] - 12, tp[0] + 12, tp[1] + 12], y: tp[2] || 0, src: tp,
    });
  }
  (city.ground?.offroad || []).forEach((r, i) => {
    const cx = (r[0] + r[2]) / 2 - 60, cz = r[1] + 45;
    list.push({ kind: "offroad", id: i, name: "Açık Arazi", sub: "Yol dışı serbest · ATV'ye uygun", short: "",
      center: [cx, cz], rect: r, y: city.ground.terrainAt(cx, cz), src: r });
  });
  return list;
}

export function fmtDist(m) {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}

/** Hipsometrik renk (yükseklik, m): kumsal, ova, yayla, kaya, kar */
const HYPSO = [[-1, [214, 196, 150]], [1.2, [196, 190, 140]], [4, [116, 150, 84]], [30, [92, 136, 72]], [70, [122, 140, 82]],
  [120, [150, 132, 92]], [180, [134, 118, 104]], [240, [168, 162, 158]], [320, [214, 214, 218]]];
function hypso(h) {
  if (h <= HYPSO[0][0]) return HYPSO[0][1];
  for (let k = 1; k < HYPSO.length; k++) {
    const [h1, c1] = HYPSO[k];
    if (h < h1) {
      const [h0, c0] = HYPSO[k - 1], t = (h - h0) / (h1 - h0);
      return [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t];
    }
  }
  return HYPSO[HYPSO.length - 1][1];
}

/**
 * Padrosia'nın kabartma görüntüsü (bir kez üretilir, büyük harita ve küçük harita
 * ortak kullanır): deniz derinliği, kıyı köpüğü, kara suları sınırı (kıyıdan 180 m),
 * yükseklik renkleri, kuzeybatıdan gölgelendirme ve 25 m eş yükselti çizgileri.
 * Dönüş {img, box: [x0, z0, x1, z1]} (three koordinatları).
 */
export function islandBase(city, mpp = 2.5) {
  if (city._isle && city._isle.mpp <= mpp) return city._isle;
  const G = city.ground, W = G?.water ?? -2.6;
  const mb = city.data.map_bounds || city.bounds;
  const box = [mb[0] - 200, mb[1] - 200, mb[2] + 200, mb[3] + 200];
  const nx = Math.ceil((box[2] - box[0]) / mpp), nz = Math.ceil((box[3] - box[1]) / mpp);
  const H = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) {
    const z = box[1] + (j + 0.5) * mpp;
    for (let i = 0; i < nx; i++) H[j * nx + i] = G ? G.terrainAt(box[0] + (i + 0.5) * mpp, z) : 0;
  }
  // kıyıya uzaklık (denizde, m): iki geçişli yaklaşık mesafe dönüşümü
  const D = new Float32Array(nx * nz), BIG = 1e9, dg = mpp * Math.SQRT2;
  for (let k = 0; k < nx * nz; k++) D[k] = H[k] > W ? 0 : BIG;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    if (!D[k]) continue;
    let d = D[k];
    if (i > 0) d = Math.min(d, D[k - 1] + mpp);
    if (j > 0) { d = Math.min(d, D[k - nx] + mpp); if (i > 0) d = Math.min(d, D[k - nx - 1] + dg); if (i < nx - 1) d = Math.min(d, D[k - nx + 1] + dg); }
    D[k] = d;
  }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
    const k = j * nx + i;
    if (!D[k]) continue;
    let d = D[k];
    if (i < nx - 1) d = Math.min(d, D[k + 1] + mpp);
    if (j < nz - 1) { d = Math.min(d, D[k + nx] + mpp); if (i < nx - 1) d = Math.min(d, D[k + nx + 1] + dg); if (i > 0) d = Math.min(d, D[k + nx - 1] + dg); }
    D[k] = d;
  }
  // gölgelendirme ve renk için yumuşatılmış yükseklik (uzak arazi ağının basamakları görünmesin)
  const S = blur2(H, nx, nz, Math.max(2, Math.round(12 / mpp)));
  const cv = document.createElement("canvas");
  cv.width = nx; cv.height = nz;
  const g = cv.getContext("2d");
  const im = g.createImageData(nx, nz), px = im.data;
  const at = (i, j) => H[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))];
  const sm = (i, j) => S[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, h = H[k], o = k * 4;
    let c;
    if (h <= W) {
      // deniz: kıyıda turkuaz, açıkta lacivert; kıyı köpüğü ve kara suları çizgisi
      const d = D[k], t = Math.min(1, d / 420), dep = Math.min(1, (W - h) / 14);
      c = [24 + (8 - 24) * t - 10 * dep, 120 + (52 - 120) * t - 20 * dep, 140 + (96 - 140) * t - 10 * dep];
      if (d < 7) { const f = 1 - d / 7; c = [c[0] + (232 - c[0]) * f * 0.8, c[1] + (244 - c[1]) * f * 0.8, c[2] + (246 - c[2]) * f * 0.8]; }
      const ring = Math.abs(d - 180);
      if (ring < 2.2 && ((i + j) >> 2) % 3 !== 0) c = [200, 226, 240];
      // ince dalga deseni (açık deniz)
      if (d > 40 && (((i * 3 + ((j * 7) >> 1)) % 37) === 0) && (j % 6 === 0)) c = [c[0] + 26, c[1] + 34, c[2] + 40];
    } else {
      const hs = Math.max(h - 3, S[k]);
      c = hypso(hs);
      const gx = sm(i + 1, j) - sm(i - 1, j), gz = sm(i, j + 1) - sm(i, j - 1);
      const sh = Math.max(0.55, Math.min(1.3, 1 - (gx + gz) * (0.9 / mpp) * 0.16));
      c = [c[0] * sh, c[1] * sh, c[2] * sh];
      const band = Math.floor(hs / 25);
      if (hs > 8 && (Math.floor(sm(i + 1, j) / 25) !== band || Math.floor(sm(i, j + 1) / 25) !== band)) c = [c[0] * 0.84, c[1] * 0.84, c[2] * 0.82];
      // kıyı çizgisi
      if (at(i + 1, j) <= W || at(i - 1, j) <= W || at(i, j + 1) <= W || at(i, j - 1) <= W) c = [70, 64, 48];
    }
    px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  city._isle = { img: cv, box: [box[0], box[1], box[0] + nx * mpp, box[1] + nz * mpp], mpp };
  return city._isle;
}

/** İki geçişli kutu bulanıklığı (yaklaşık Gauss), r piksel */
function blur2(A, nx, nz, r) {
  let a = Float32Array.from(A), b = new Float32Array(A.length);
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < nz; j++) {
      const o = j * nx;
      let acc = 0;
      for (let i = -r; i <= r; i++) acc += a[o + Math.max(0, Math.min(nx - 1, i))];
      for (let i = 0; i < nx; i++) {
        b[o + i] = acc / (2 * r + 1);
        acc += a[o + Math.min(nx - 1, i + r + 1)] - a[o + Math.max(0, i - r)];
      }
    }
    for (let i = 0; i < nx; i++) {
      let acc = 0;
      for (let j = -r; j <= r; j++) acc += b[Math.max(0, Math.min(nz - 1, j)) * nx + i];
      for (let j = 0; j < nz; j++) {
        a[j * nx + i] = acc / (2 * r + 1);
        acc += b[Math.min(nz - 1, j + r + 1) * nx + i] - b[Math.max(0, j - r) * nx + i];
      }
    }
  }
  return a;
}

/** Radar (hız kamerası): sarı rozet, siyah kamera */
export function radarIcon(g, x, y, r) {
  badge(g, x, y, r, "#f2c230");
  drawCamera(g, x, y, r * 1.25, "#16181c");
}
/** Polis noktası: lacivert rozet, kırmızı-mavi tepe lambası */
export function copIcon(g, x, y, r) {
  badge(g, x, y, r, "#14306e");
  g.fillStyle = "#ff2b3a";
  g.beginPath(); g.roundRect(x - r * 0.55, y - r * 0.28, r * 0.52, r * 0.42, r * 0.12); g.fill();
  g.fillStyle = "#3d8bff";
  g.beginPath(); g.roundRect(x + 0.03 * r, y - r * 0.28, r * 0.52, r * 0.42, r * 0.12); g.fill();
  g.fillStyle = "#fff";
  g.fillRect(x - r * 0.6, y + r * 0.22, r * 1.2, r * 0.16);
}

/**
 * Arazi + yollar + teraslar + göl, dünya koordinatından tuvale `m(x,z)`
 * dönüşümüyle; s: piksel/metre.
 */
export function drawCityBase(g, city, track, m, s, { solids = false, buildings = true, trees = false } = {}) {
  // Ada kabartması (deniz, kıyı, dağlar)
  const isle = islandBase(city, mobileMap ? 4 : 2.5);
  {
    const [a, b] = m(isle.box[0], isle.box[1]), [c, d] = m(isle.box[2], isle.box[3]);
    g.imageSmoothingEnabled = true;
    g.drawImage(isle.img, a, b, c - a, d - b);
  }
  // Açık arazi: taralı, kahverengi çerçeve
  for (const r of city.ground?.offroad || []) {
    const [a, b] = m(r[0], r[1]), [c, d] = m(r[2], r[3]);
    g.save();
    g.beginPath();
    g.rect(a, b, c - a, d - b);
    g.clip();
    g.fillStyle = "rgba(201,120,46,.12)";
    g.fillRect(a, b, c - a, d - b);
    g.strokeStyle = "rgba(201,120,46,.35)";
    g.lineWidth = 1.2;
    g.beginPath();
    for (let k = -(d - b); k < c - a; k += 9) { g.moveTo(a + k, d); g.lineTo(a + k + (d - b), b); }
    g.stroke();
    g.restore();
    g.strokeStyle = "rgba(230,150,70,.85)";
    g.setLineDash([7, 4]);
    g.lineWidth = 1.6;
    g.strokeRect(a, b, c - a, d - b);
    g.setLineDash([]);
  }
  // Şehir zemini (dış halka dahil): Altay ve Körfez
  for (const f of cityRects(city)) {
    const [a0, b0] = m(f[0], f[1]), [a1, b1] = m(f[2], f[3]);
    g.fillStyle = "rgba(34,31,42,.94)";
    g.beginPath();
    g.roundRect(a0, b0, a1 - a0, b1 - b0, Math.max(2, 14 * s));
    g.fill();
  }
  if (solids) {
    g.fillStyle = "rgba(255,255,255,.05)";
    for (const r of city.data.solids) {
      const [a, b] = m(r[0], r[1]), [c, d] = m(r[2], r[3]);
      g.fillRect(a, b, c - a, d - b);
    }
  }
  for (const r of city.data.parks || []) {
    const [a, b] = m(r[0], r[1]), [c, d] = m(r[2], r[3]);
    g.fillStyle = "rgba(78,140,60,.55)";
    g.fillRect(a, b, c - a, d - b);
  }
  g.lineCap = "square";
  const road = (a, b, hw, col) => {
    g.strokeStyle = col;
    g.lineWidth = Math.max(2, hw * 2 * s);
    g.beginPath();
    g.moveTo(...m(...a));
    g.lineTo(...m(...b));
    g.stroke();
  };
  for (const r of city.data.roads) road(r.a, r.b, r.hw, r.boulevard ? "rgba(226,218,210,.62)" : "rgba(200,192,186,.42)");
  // Dış yollar (kordon, tepe yolu, iskele, toprak yol) ve meydanlar
  const SC = { asphalt: "rgba(200,192,186,.42)", bridge: "rgba(200,192,186,.5)", cobble: "rgba(214,186,140,.5)",
    dirt: "rgba(170,130,85,.5)", wood: "rgba(190,140,90,.6)" };
  for (const r of city.data.ribbons || []) {
    g.lineWidth = Math.max(2, r.hw * 2 * s);
    g.lineCap = "round";
    for (let i = 0; i < r.pts.length - 1; i++) {
      g.strokeStyle = SC[r.surf[i]] || SC.asphalt;
      g.beginPath();
      g.moveTo(...m(r.pts[i][0], r.pts[i][1]));
      g.lineTo(...m(r.pts[i + 1][0], r.pts[i + 1][1]));
      g.stroke();
    }
    g.lineCap = "square";
  }
  for (const p of city.data.pads || []) {
    const [cx, cy] = m(p.c[0], p.c[1]);
    g.fillStyle = p.kind === "pasture" ? "rgba(120,170,80,.45)" : "rgba(200,192,186,.45)";
    g.beginPath();
    g.arc(cx, cy, Math.max(3, p.r * s), 0, Math.PI * 2);
    g.fill();
  }
  for (const v of city.data.views || []) {
    road(v.road.a, v.road.b, 5, "rgba(200,192,186,.42)");
    const [a, b] = m(v.rect[0], v.rect[1]), [c, d] = m(v.rect[2], v.rect[3]);
    g.fillStyle = "rgba(95,207,114,.28)";
    g.fillRect(a, b, c - a, d - b);
  }
  for (const L of city.lots) {
    const [a, b] = m(L.rect[0], L.rect[1]), [c, d] = m(L.rect[2], L.rect[3]);
    g.fillStyle = "rgba(63,169,255,.25)";
    g.fillRect(a, b, c - a, d - b);
  }
  if (buildings) {
    // Binalar: gölge + çatı (şehirde ve tepe mahallesinde)
    const off = Math.max(1, s * 1.6);
    g.fillStyle = "rgba(0,0,0,.35)";
    for (const r of city.data.walls) {
      const [a, b] = m(r[0], r[1]), [c, d] = m(r[2], r[3]);
      g.fillRect(a + off, b + off, c - a, d - b);
    }
    g.fillStyle = "rgba(92,86,104,.95)";
    for (const r of city.data.walls) {
      const [a, b] = m(r[0], r[1]), [c, d] = m(r[2], r[3]);
      g.fillRect(a, b, c - a, d - b);
    }
    if (s > 1.2) {
      g.strokeStyle = "rgba(160,150,175,.5)";
      g.lineWidth = 1;
      for (const r of city.data.walls) {
        const [a, b] = m(r[0], r[1]), [c, d] = m(r[2], r[3]);
        g.strokeRect(a + 0.5, b + 0.5, c - a - 1, d - b - 1);
      }
    }
  }
  if (trees) {
    g.fillStyle = "rgba(70,130,55,.85)";
    for (const t of city.data.trees || []) {
      const [x, y] = m(t[0], t[1]);
      g.beginPath();
      g.arc(x, y, Math.max(1.2, 1.6 * s), 0, Math.PI * 2);
      g.fill();
    }
  }
  const TK = city.data.tekel;
  if (TK) {
    const [a, b] = m(TK.p[0] - 6, TK.p[1]), [c, d] = m(TK.p[0] + 6, TK.p[1] + 9);
    g.fillStyle = "rgba(242,174,46,.35)";
    g.fillRect(a, b, c - a, d - b);
  }
  const DK = city.data.doner;
  if (DK) {
    const [a, b] = m(DK.p[0] - 6, DK.p[1] - 9), [c, d] = m(DK.p[0] + 6, DK.p[1]);
    g.fillStyle = "rgba(91,124,250,.4)";
    g.fillRect(Math.min(a, c), Math.min(b, d), Math.abs(c - a), Math.abs(d - b));
  }
  for (const [k, col] of [["burger", "rgba(229,56,59,.4)"], ["cigkofte", "rgba(217,116,31,.4)"]]) {
    const S = city.data[k];
    if (!S) continue;
    const back = Math.abs(S.yaw || 0) > 1.5 ? -9 : 9; // güneye bakan dükkân haritada yukarı uzanır
    const [a, b] = m(S.p[0] - 6, S.p[1]), [c, d] = m(S.p[0] + 6, S.p[1] + back);
    g.fillStyle = col;
    g.fillRect(Math.min(a, c), Math.min(b, d), Math.abs(c - a), Math.abs(d - b));
  }
  const HS = city.data.hospital;
  if (HS) {
    const [a, b] = m(HS.rect[0] + 4, HS.rect[1] + 4), [c, d] = m(HS.rect[2] - 4, HS.rect[3] - 4);
    g.fillStyle = "rgba(31,111,224,.3)";
    g.fillRect(a, b, c - a, d - b);
  }
  const RL = city.data.rally;
  if (RL) {
    const [a, b] = m(RL.rect[0], RL.rect[1]), [c, d] = m(RL.rect[2], RL.rect[3]);
    g.fillStyle = "rgba(233,75,130,.32)";
    g.fillRect(a, b, c - a, d - b);
  }
  // Tur rotası
  g.beginPath();
  track.pts.forEach((p, i) => (i ? g.lineTo(...m(p[0], p[1])) : g.moveTo(...m(p[0], p[1]))));
  g.closePath();
  g.strokeStyle = "rgba(255,160,70,.6)";
  g.lineWidth = 2;
  g.setLineDash([6, 5]);
  g.stroke();
  g.setLineDash([]);
}

/** Şehirlerin düz zeminleri (dış halka dahil), three koordinatı */
export function cityRects(city) {
  const [bx0, bz0, bx1, bz1] = city.bounds;
  return [[bx0 - 70, bz0 - 70, bx1 + 70, bz1 + 70], ...(city.data.flats || [])];
}
const mobileMap = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

/** Büyük haritadaki liste süzgeçleri */
const FILTERS = [
  { id: "all", name: "Tümü", kinds: [] },
  { id: "shops", name: "Dükkân", kinds: ["shop", "doner", "burger", "cigkofte"] },
  { id: "wash", name: "Yıkama", kinds: ["wash"] },
  { id: "view", name: "Manzara", kinds: ["view", "statue", "hill", "hospital", "mosque", "fener", "beach"] },
  { id: "out", name: "Kasaba & Köy", kinds: ["kasaba", "village", "offroad", "rally"] },
];

export class BigMap {
  constructor(root, city, track, { onTarget, nav = null }) {
    this.root = root;
    this.city = city;
    this.track = track;
    this.onTarget = onTarget;
    this.nav = nav;
    this.pois = makePois(city);
    this.canvas = root.querySelector("canvas");
    this.list = root.querySelector(".wash-list");
    this.chips = root.querySelector(".map-filter");
    this.filter = "all";
    if (this.chips) {
      this.chips.innerHTML = FILTERS.map((f) => `<button type="button" data-f="${f.id}">${f.name} <i></i></button>`).join("");
      this.chips.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        this.filter = b.dataset.f;
        this.#renderList();
      });
    }
    this.target = null;
    this.bike = { x: 0, z: 0, yaw: 0 };
    this.zoom = 1; // 1 = haritanın tamamı
    this.center = null; // dünya [x, z]; null = harita ortası
    this.ptrs = new Map();
    this.labels = this.#areaLabels();
    const c = this.canvas;
    c.addEventListener("pointerdown", (e) => this.#down(e));
    c.addEventListener("pointermove", (e) => this.#move(e));
    c.addEventListener("pointerup", (e) => this.#up(e));
    c.addEventListener("pointercancel", (e) => this.ptrs.delete(e.pointerId));
    c.addEventListener("wheel", (e) => {
      e.preventDefault();
      const rc = rect(c), q = pt(e);
      this.#zoomAt(Math.exp(-e.deltaY * 0.0016), q.x - rc.left, q.y - rc.top);
    }, { passive: false });
    root.querySelector(".map-zoom-in")?.addEventListener("click", () => this.#zoomAt(1.6));
    root.querySelector(".map-zoom-out")?.addEventListener("click", () => this.#zoomAt(1 / 1.6));
    root.querySelector(".map-me")?.addEventListener("click", () => {
      this.zoom = Math.max(this.zoom, 4);
      this.center = [this.bike.x, this.bike.z];
      this.draw();
    });
    root.querySelector(".map-all")?.addEventListener("click", () => { this.zoom = 1; this.center = null; this.draw(); });
    addEventListener("resize", () => { if (!root.hidden) this.draw(); });
    onShopLogo(() => { if (!root.hidden) this.draw(); });
  }

  open(x, z, yaw) {
    this.bike = { x, z, yaw };
    if (!this.opened) { this.opened = true; this.zoom = 2.6; this.center = [x, z]; } // ilk açılış: bulunduğun şehir
    this.root.hidden = false;
    this.draw();
    this.#renderList();
  }

  close() { this.root.hidden = true; }

  zoomBy(f) { this.#zoomAt(f); }

  /** Bölge adları: şehir, göl, mahalle, meydanlar, açık arazi */
  #areaLabels() {
    const d = this.city.data, out = [];
    const [bx0, bz0, bx1, bz1] = this.city.bounds;
    out.push({ t: "ALTAY", x: (bx0 + bx1) / 2, z: bz0 - 70, city: true, sub: "Başkent" });
    if (d.lake) out.push({ t: "Altay Gölü", x: d.lake.c[0], z: d.lake.c[1], water: true });
    if (d.korfez) {
      const f = d.korfez.flat;
      out.push({ t: d.korfez.name.toLocaleUpperCase("tr"), x: (f[0] + f[2]) / 2, z: f[1], city: true, sub: "Sahil şehri" });
      out.push({ t: "Körfez Yolu", x: (this.city.bounds[2] + f[0]) / 2, z: (d.korfez.link.b[1] + 40) });
      out.push({ t: "Körfez Koyu", x: f[2] + 170, z: (f[1] + f[3]) / 2, water: true, sea: true });
    }
    const mb = d.map_bounds;
    if (mb) {
      out.push({ t: "P A D R O S İ A   D E N İ Z İ", x: (mb[0] + mb[2]) / 2, z: mb[1] + 120, water: true, sea: true });
      out.push({ t: "Batı Açıkları", x: mb[0] + 110, z: (mb[1] + mb[3]) / 2, water: true, sea: true });
      out.push({ t: "Güney Açıkları", x: (mb[0] + mb[2]) / 2 - 200, z: mb[3] - 90, water: true, sea: true });
    }
    for (const p of d.pads || []) if (p.kind !== "town") out.push({ t: p.name, x: p.c[0], z: p.c[1] - p.r - 8 });
    for (const t of d.towns || []) out.push({ t: t.name.toLocaleUpperCase("tr"), x: t.plat[0], z: t.plat[1] - t.plat[2] - 18, town: true, sub: t.sub });
    if (d.beach) {
      const L = d.beach.lighthouse;
      out.push({ t: "Körfez Feneri", x: L[0], z: L[1] - 26 });
      out.push({ t: "Körfez Plajı", x: d.beach.shore + 18, z: (d.beach.z0 + d.beach.z1) / 2 + 60 });
    }
    for (const r of this.city.ground?.offroad || []) out.push({ t: "AÇIK ARAZİ", x: (r[0] + r[2]) / 2 - 150, z: (r[1] + r[3]) / 2 + 20, off: true });
    // Tepe mahallesi: şehir dışındaki binaların ortası
    const fl = d.flat || [-1e9, -1e9, 1e9, 1e9];
    const vil = d.villages || [];
    const inK = (w) => (d.flats || []).some((g) => w[0] >= g[0] && w[2] <= g[2] && w[1] >= g[1] && w[3] <= g[3]);
    const hs = d.walls.filter((w) => (w[0] < fl[0] || w[2] > fl[2] || w[1] < fl[1] || w[3] > fl[3]) && !inK(w)
      && vil.every((v) => Math.hypot((w[0] + w[2]) / 2 - v.c[0], (w[1] + w[3]) / 2 - v.c[1]) > 70)
      && (d.towns || []).every((t) => Math.hypot((w[0] + w[2]) / 2 - t.plat[0], (w[1] + w[3]) / 2 - t.plat[1]) > t.plat[2] + 40)
      && (!d.beach || Math.hypot((w[0] + w[2]) / 2 - d.beach.lighthouse[0], (w[1] + w[3]) / 2 - d.beach.lighthouse[1]) > 30));
    if (hs.length > 4) {
      const cx = hs.reduce((a, w) => a + w[0] + w[2], 0) / (2 * hs.length), cz = hs.reduce((a, w) => a + w[1] + w[3], 0) / (2 * hs.length);
      out.push({ t: "Tepe Mahallesi", x: cx + 30, z: cz });
    }
    return out;
  }

  /** Dünya -> tuval: zoom 1'de harita sığar, kuzey yukarı. */
  #fit() {
    const c = this.canvas, dpr = Math.min(2, devicePixelRatio || 1);
    const W = c.clientWidth, H = c.clientHeight;
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const [x0, z0, x1, z1] = this.city.data.map_bounds || this.city.bounds;
    const s0 = Math.min(W / (x1 - x0 + 30), H / (z1 - z0 + 30));
    this.zoom = Math.max(1, Math.min(26, this.zoom));
    const s = s0 * this.zoom;
    let [cx, cz] = this.center || [(x0 + x1) / 2, (z0 + z1) / 2];
    // harita dışına kaçmasın
    const hw = W / 2 / s, hh = H / 2 / s;
    cx = hw * 2 >= x1 - x0 ? (x0 + x1) / 2 : Math.max(x0 + hw, Math.min(x1 - hw, cx));
    cz = hh * 2 >= z1 - z0 ? (z0 + z1) / 2 : Math.max(z0 + hh, Math.min(z1 - hh, cz));
    if (this.center) this.center = [cx, cz];
    this.k = { s, dpr, W, H, ox: W / 2 - cx * s, oz: H / 2 - cz * s };
  }

  #p(x, z) { return [this.k.ox + x * this.k.s, this.k.oz + z * this.k.s]; }
  #w(px, py) { return [(px - this.k.ox) / this.k.s, (py - this.k.oz) / this.k.s]; }

  /** Ekran noktası (px, py) yerinde kalarak yakınlaş */
  #zoomAt(f, px, py) {
    if (!this.k) this.#fit();
    px ??= this.k.W / 2;
    py ??= this.k.H / 2;
    const [wx, wz] = this.#w(px, py);
    const z1 = Math.max(1, Math.min(26, this.zoom * f));
    const s1 = (this.k.s / this.zoom) * z1;
    this.zoom = z1;
    this.center = [wx - (px - this.k.W / 2) / s1, wz - (py - this.k.H / 2) / s1];
    this.#queue();
  }

  #queue() {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); });
  }

  #local(e) {
    const rc = rect(this.canvas), q = pt(e);
    return [q.x - rc.left, q.y - rc.top];
  }

  #down(e) {
    this.canvas.setPointerCapture?.(e.pointerId);
    const [x, y] = this.#local(e);
    this.ptrs.set(e.pointerId, { x, y, x0: x, y0: y });
    this.moved = this.ptrs.size > 1 ? true : false;
    if (this.ptrs.size === 2) {
      const [a, b] = [...this.ptrs.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: this.zoom };
    }
  }

  #move(e) {
    const P = this.ptrs.get(e.pointerId);
    if (!P) return;
    const [x, y] = this.#local(e);
    const dx = x - P.x, dy = y - P.y;
    P.x = x; P.y = y;
    if (Math.hypot(x - P.x0, y - P.y0) > 6) this.moved = true;
    if (this.ptrs.size === 2 && this.pinch) {
      const [a, b] = [...this.ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      this.#zoomAt((this.pinch.zoom * d) / this.pinch.d / this.zoom, (a.x + b.x) / 2, (a.y + b.y) / 2);
      return;
    }
    if (!this.moved || this.ptrs.size !== 1) return;
    const [cx, cz] = this.center || this.#w(this.k.W / 2, this.k.H / 2);
    this.center = [cx - dx / this.k.s, cz - dy / this.k.s];
    this.#queue();
  }

  #up(e) {
    const P = this.ptrs.get(e.pointerId);
    this.ptrs.delete(e.pointerId);
    if (this.ptrs.size < 2) this.pinch = null;
    if (P && !this.moved && this.ptrs.size === 0) this.#tap(P.x, P.y);
  }

  draw() {
    this.#fit();
    const g = this.canvas.getContext("2d"), { s, dpr, W, H } = this.k;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.save();
    g.beginPath();
    g.roundRect(0, 0, W, H, 12);
    g.clip();
    g.fillStyle = "#08304a";
    g.fillRect(0, 0, W, H);
    drawCityBase(g, this.city, this.track, (x, z) => this.#p(x, z), s, { solids: true, trees: s > 1.6 });
    this.#drawBorders(g);
    this.#drawLabels(g);
    // Radarlar ve polis noktaları
    const ri = Math.max(8, Math.min(13, s * 10));
    for (const C of CHECKPOINTS) copIcon(g, ...this.#p(C.c[0] - C.d[1] * C.side * 14, C.c[1] + C.d[0] * C.side * 14), ri);
    for (const R of RADARS) radarIcon(g, ...this.#p(R.c[0], R.c[1]), ri);
    g.restore();
    const { x, z, yaw } = this.bike;
    if (this.target) {
      const route = this.nav ? this.nav.route(x, z, this.target.center[0], this.target.center[1], yaw) : null;
      const pts = route?.pts?.length >= 2 ? route.pts : [[x, z], this.target.center];
      g.save();
      g.lineCap = "round";
      g.lineJoin = "round";
      g.strokeStyle = "rgba(10,8,16,.75)";
      g.lineWidth = 6;
      g.beginPath();
      pts.forEach(([px, pz], i) => (i === 0 ? g.moveTo(...this.#p(px, pz)) : g.lineTo(...this.#p(px, pz))));
      g.stroke();
      g.strokeStyle = TARGET;
      g.lineWidth = 3;
      g.beginPath();
      pts.forEach(([px, pz], i) => (i === 0 ? g.moveTo(...this.#p(px, pz)) : g.lineTo(...this.#p(px, pz))));
      g.stroke();
      g.restore();
    }
    const r = Math.max(10, Math.min(18, s * 14));
    for (const P of this.pois) {
      if (P.kind === "wash" && s < 0.55 && P !== this.target) continue; // uzakta yıkama kalabalığı gizli
      poiIcon(g, P, ...this.#p(...P.center), r, P === this.target, s < 0.55 ? "" : P.short);
    }
    // Motor
    const [bx, bz] = this.#p(x, z);
    g.save();
    g.translate(bx, bz);
    g.rotate(-yaw);
    g.fillStyle = "#fff";
    g.strokeStyle = "rgba(10,8,16,.9)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -11);
    g.lineTo(7, 8);
    g.lineTo(0, 4);
    g.lineTo(-7, 8);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
    this.#drawScale(g);
    this.#drawTitle(g);
    this.#drawLegend(g);
  }

  /** Şehir sınırları (kesikli, köşeleri yuvarlak) */
  #drawBorders(g) {
    const { s } = this.k;
    g.save();
    g.lineWidth = Math.max(1.5, Math.min(3, s * 2.2));
    g.setLineDash([10, 6]);
    g.strokeStyle = "rgba(255,206,96,.85)";
    for (const f of cityRects(this.city)) {
      const [a0, b0] = this.#p(f[0] - 6, f[1] - 6), [a1, b1] = this.#p(f[2] + 6, f[3] + 6);
      g.beginPath();
      g.roundRect(a0, b0, a1 - a0, b1 - b0, Math.max(3, 18 * s));
      g.stroke();
    }
    g.restore();
  }

  /** Başlık kartuşu: PADROSİA */
  #drawTitle(g) {
    const { W } = this.k, x = 16, y = 14, w = Math.min(250, W * 0.42);
    g.save();
    g.fillStyle = "rgba(8,14,26,.72)";
    g.strokeStyle = "rgba(255,206,96,.55)";
    g.lineWidth = 1.2;
    g.beginPath(); g.roundRect(x, y, w, 62, 10); g.fill(); g.stroke();
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    g.fillStyle = "#ffd27a";
    g.font = '800 30px "Barlow Condensed", system-ui, sans-serif';
    g.letterSpacing = "4px";
    g.fillText("PADROSİA", x + 14, y + 34);
    g.letterSpacing = "0px";
    g.fillStyle = "rgba(255,255,255,.75)";
    g.font = '600 13px "Barlow Condensed", system-ui, sans-serif';
    g.fillText("Ada ülkesi · Altay · Körfez", x + 15, y + 52);
    g.restore();
  }

  /** Lejant: sınırlar, radar, polis noktası */
  #drawLegend(g) {
    const { W, H } = this.k;
    const rows = [["radar", "Radar (hız kamerası)"], ["cop", "Polis noktası"], ["city", "Şehir sınırı"], ["sea", "Kara suları"]];
    const w = 150, h = 14 + rows.length * 20, x = W - w - 12, y = H - h - 12;
    g.save();
    g.fillStyle = "rgba(8,14,26,.72)";
    g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill();
    g.font = '600 13px "Barlow Condensed", system-ui, sans-serif';
    g.textAlign = "left";
    g.textBaseline = "middle";
    rows.forEach(([k, t], i) => {
      const cy = y + 17 + i * 20, cx = x + 16;
      if (k === "radar") radarIcon(g, cx, cy, 8);
      else if (k === "cop") copIcon(g, cx, cy, 8);
      else {
        g.strokeStyle = k === "city" ? "rgba(255,206,96,.9)" : "rgba(200,226,240,.9)";
        g.lineWidth = 2;
        g.setLineDash(k === "city" ? [6, 4] : [3, 3]);
        g.beginPath(); g.moveTo(cx - 9, cy); g.lineTo(cx + 9, cy); g.stroke();
        g.setLineDash([]);
      }
      g.fillStyle = "rgba(255,255,255,.88)";
      g.fillText(t, x + 32, cy + 1);
    });
    g.restore();
  }

  #drawLabels(g) {
    const { s } = this.k;
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const L of this.labels) {
      if (L.sea && s > 1.4) continue;
      if (!L.city && !L.water && !L.town && s < 0.42) continue; // uzaktan yalnız şehir, kasaba ve deniz adları
      if (L.town) {
        const [x, y] = this.#p(L.x, L.z);
        const size = Math.round(Math.min(20, Math.max(13, s * 16)));
        g.font = `800 ${size}px "Barlow Condensed", system-ui, sans-serif`;
        g.letterSpacing = "2px";
        g.lineWidth = 3.5;
        g.strokeStyle = "rgba(10,8,16,.8)";
        g.fillStyle = "#e3d7ff";
        g.strokeText(L.t, x, y);
        g.fillText(L.t, x, y);
        g.letterSpacing = "0px";
        if (s > 0.3) {
          g.font = '600 11px "Barlow Condensed", system-ui, sans-serif';
          g.lineWidth = 3;
          g.fillStyle = "rgba(255,255,255,.75)";
          g.strokeText(L.sub, x, y + size * 0.8);
          g.fillText(L.sub, x, y + size * 0.8);
        }
        continue;
      }
      const [x, y] = this.#p(L.x, L.z);
      if (L.city) {
        // şehir adı: sınırın üst kenarında künye
        const size = Math.round(Math.min(30, Math.max(17, s * 26)));
        g.font = `800 ${size}px "Barlow Condensed", system-ui, sans-serif`;
        g.letterSpacing = "3px";
        const tw = g.measureText(L.t).width;
        g.letterSpacing = "0px";
        const bw = tw + 26, bh = size + 16, by = y - bh - 4;
        g.fillStyle = "rgba(8,14,26,.8)";
        g.strokeStyle = "rgba(255,206,96,.85)";
        g.lineWidth = 1.5;
        g.beginPath(); g.roundRect(x - bw / 2, by, bw, bh, 6); g.fill(); g.stroke();
        g.fillStyle = "#ffd27a";
        g.letterSpacing = "3px";
        g.fillText(L.t, x + 1.5, by + bh / 2 - 3);
        g.letterSpacing = "0px";
        g.font = '600 11px "Barlow Condensed", system-ui, sans-serif';
        g.fillStyle = "rgba(255,255,255,.7)";
        g.fillText(L.sub || "", x, by + bh - 6);
        continue;
      }
      const size = L.sea ? Math.round(Math.min(20, Math.max(13, s * 30))) : Math.round(Math.min(22, Math.max(13, s * 9)));
      g.font = `${L.sea ? "italic 600" : 600} ${size}px "Barlow Condensed", system-ui, sans-serif`;
      g.lineWidth = 3;
      g.strokeStyle = L.water ? "rgba(4,24,40,.55)" : "rgba(10,8,16,.7)";
      g.fillStyle = L.water ? "#bfe6fa" : L.off ? "#f0b070" : "rgba(255,255,255,.9)";
      g.strokeText(L.t, x, y);
      g.fillText(L.t, x, y);
    }
  }

  /** Ölçek çubuğu ve kuzey oku */
  #drawScale(g) {
    const { s, H, W } = this.k;
    const nice = [10, 20, 50, 100, 200, 500, 1000];
    const m = nice.find((v) => v * s > 70) || 1000;
    const L = m * s, x = 16, y = H - 18;
    g.strokeStyle = "rgba(10,8,16,.8)";
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + L, y); g.stroke();
    g.strokeStyle = "#fff";
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x, y); g.lineTo(x + L, y); g.lineTo(x + L, y - 5); g.stroke();
    g.font = '600 15px "Barlow Condensed", system-ui, sans-serif';
    g.textAlign = "left";
    g.textBaseline = "bottom";
    g.fillStyle = "#fff";
    g.fillText(m >= 1000 ? `${m / 1000} km` : `${m} m`, x + L + 6, y + 4);
    // pusula gülü (sağ üst, düğmelerin solunda)
    const nx = W - 92, ny = 46, R = 24;
    g.save();
    g.fillStyle = "rgba(8,14,26,.7)";
    g.beginPath(); g.arc(nx, ny, R + 9, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(255,206,96,.6)";
    g.lineWidth = 1;
    g.beginPath(); g.arc(nx, ny, R + 5, 0, Math.PI * 2); g.stroke();
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4, L = k % 2 ? R * 0.55 : R, w = k % 2 ? 3.5 : 5.5;
      const cx = Math.sin(a), cy = -Math.cos(a), px = -cy, py = cx;
      g.fillStyle = k === 0 ? "#ff5a2a" : k % 2 ? "rgba(255,255,255,.55)" : "rgba(255,255,255,.9)";
      g.beginPath();
      g.moveTo(nx + cx * L, ny + cy * L);
      g.lineTo(nx + px * w, ny + py * w);
      g.lineTo(nx - px * w, ny - py * w);
      g.closePath();
      g.fill();
    }
    g.fillStyle = "#fff";
    g.font = '800 12px "Barlow Condensed", system-ui, sans-serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("K", nx, ny - R - 2);
    g.restore();
  }

  #renderList() {
    const { x, z } = this.bike;
    const F = FILTERS.find((f) => f.id === this.filter) || FILTERS[0];
    const pois = this.pois.filter((p) => F.kinds.includes(p.kind) || F.id === "all")
      .sort((a, b) => this.#dist(a, x, z) - this.#dist(b, x, z));
    this.list.innerHTML = "";
    if (this.chips) {
      for (const c of this.chips.children) {
        c.classList.toggle("on", c.dataset.f === F.id);
        const n = c.dataset.f === "all" ? this.pois.length : this.pois.filter((p) => FILTERS.find((f) => f.id === c.dataset.f).kinds.includes(p.kind)).length;
        c.querySelector("i").textContent = n;
      }
    }
    for (const P of pois) {
      const b = document.createElement("button");
      b.className = `wash-item ${P.kind}` + (P === this.target ? " on" : "");
      const dot = P.kind === "wash" || P.kind === "village" || P.kind === "hill" || P.kind === "kasaba" ? P.short : P.kind === "mosque" ? "🕌" : P.kind === "fener" ? "✦" : P.kind === "beach" ? "⛱" : P.kind === "shop" ? '<img src="./assets/kara-panter.png" alt="KP">' : P.kind === "doner" ? "🌯" : P.kind === "burger" ? "🍔" : P.kind === "cigkofte" ? "🥙" : P.kind === "statue" ? "★" : P.kind === "offroad" ? "◎" : P.kind === "hospital" ? "H" : "▲";
      b.innerHTML = `<span class="dot">${dot}</span><span class="nm">${P.name}<small>${P.sub}</small></span><span class="ds">${fmtDist(this.#dist(P, x, z))}</span>`;
      b.addEventListener("click", () => this.setTarget(P === this.target ? null : P));
      this.list.append(b);
    }
  }

  #dist(P, x, z) { return Math.hypot(P.center[0] - x, P.center[1] - z); }

  nearest(x, z, kind = "wash") {
    return this.pois.filter((p) => p.kind === kind)
      .reduce((a, b) => (this.#dist(a, x, z) <= this.#dist(b, x, z) ? a : b));
  }

  setTarget(P) {
    this.target = P;
    this.onTarget(P);
    if (!this.root.hidden) { this.draw(); this.#renderList(); }
  }

  #tap(px, py) {
    let best = null, bd = 28 * 28;
    for (const P of this.pois) {
      const [a, b] = this.#p(...P.center);
      const d = (a - px) ** 2 + (b - py) ** 2;
      if (d < bd) { bd = d; best = P; }
    }
    if (best) this.setTarget(best === this.target ? null : best);
  }

}
