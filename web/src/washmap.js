import { pt, rect } from "./orient.js";
// Haritadaki ilgi noktaları: motor yıkama yerleri (mavi damla) ve seyir
// terasları (yeşil dağ). Ortak simgeler, arazi çizimi ve büyük harita.
// Büyük harita açıkken oyun durur; bir noktaya dokununca hedef olur.

export const WASH = "#3fa9ff";
export const VIEW = "#5fcf72";
export const SHOP = "#f2ae2e";
export const TARGET = "#ff8a2a";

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

export function poiIcon(g, p, x, y, r, target = false, text = "") {
  if (p.kind === "wash") washIcon(g, x, y, r, target ? TARGET : WASH, text);
  else if (p.kind === "shop") shopIcon(g, x, y, r, target ? TARGET : SHOP, text);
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
  return list;
}

export function fmtDist(m) {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}

/** Arazi rengi (yükseklik): göl, kıyı, çayır, kaya, kar. */
function terrainColor(h, water) {
  if (h < water) return [24, 52, 72];
  if (h < water + 2) return [70, 66, 50];
  if (h < 60) return [36 + h * 0.2, 58 + h * 0.15, 30];
  if (h < 170) { const t = (h - 60) / 110; return [48 + 30 * t, 70 - 5 * t, 34 + 30 * t]; }
  if (h < 230) return [92, 86, 82];
  return [200, 202, 210];
}

/**
 * Arazi + yollar + teraslar + göl, dünya koordinatından tuvale `m(x,z)`
 * dönüşümüyle; s: piksel/metre.
 */
export function drawCityBase(g, city, track, m, s, { solids = false } = {}) {
  const T = city.data.terrain;
  if (T) {
    const cw = T.dx * s + 0.8, ch = T.dz * s + 0.8;
    for (let j = 0; j < T.n; j++) {
      for (let i = 0; i < T.n; i++) {
        const h = T.h[j * T.n + i];
        const hx = T.h[j * T.n + Math.min(T.n - 1, i + 1)] - h;
        const shade = Math.max(0.6, Math.min(1.3, 1 - hx * 0.012));
        const c = terrainColor(h, T.water);
        g.fillStyle = `rgb(${c[0] * shade | 0},${c[1] * shade | 0},${c[2] * shade | 0})`;
        const [x, y] = m(T.x0 + i * T.dx - T.dx / 2, T.z0 + j * T.dz - T.dz / 2);
        g.fillRect(x, y, cw, ch);
      }
    }
  }
  // Şehir zemini (dış halka dahil)
  const [bx0, bz0, bx1, bz1] = city.bounds;
  const [a0, b0] = m(bx0 - 70, bz0 - 70), [a1, b1] = m(bx1 + 70, bz1 + 70);
  g.fillStyle = "rgba(22,20,28,.92)";
  g.fillRect(a0, b0, a1 - a0, b1 - b0);
  if (solids) {
    g.fillStyle = "rgba(255,255,255,.035)";
    for (const r of city.data.solids) {
      const [a, b] = m(r[0], r[1]), [c, d] = m(r[2], r[3]);
      g.fillRect(a, b, c - a, d - b);
    }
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
  const TK = city.data.tekel;
  if (TK) {
    const [a, b] = m(TK.p[0] - 6, TK.p[1]), [c, d] = m(TK.p[0] + 6, TK.p[1] + 9);
    g.fillStyle = "rgba(242,174,46,.35)";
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

export class BigMap {
  constructor(root, city, track, { onTarget }) {
    this.root = root;
    this.city = city;
    this.track = track;
    this.onTarget = onTarget;
    this.pois = makePois(city);
    this.canvas = root.querySelector("canvas");
    this.list = root.querySelector(".wash-list");
    this.target = null;
    this.bike = { x: 0, z: 0, yaw: 0 };
    this.canvas.addEventListener("pointerdown", (e) => this.#tap(e));
    addEventListener("resize", () => { if (!root.hidden) this.draw(); });
    onShopLogo(() => { if (!root.hidden) this.draw(); });
  }

  open(x, z, yaw) {
    this.bike = { x, z, yaw };
    this.root.hidden = false;
    this.draw();
    this.#renderList();
  }

  close() { this.root.hidden = true; }

  /** Dünya -> tuval: haritanın tamamı (teraslar dahil) sığar, kuzey yukarı. */
  #fit() {
    const c = this.canvas, dpr = Math.min(2, devicePixelRatio || 1);
    const W = c.clientWidth, H = c.clientHeight;
    if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const [x0, z0, x1, z1] = this.city.data.map_bounds || this.city.bounds;
    const s = Math.min(W / (x1 - x0 + 30), H / (z1 - z0 + 30));
    this.k = { s, dpr, W, H, ox: W / 2 - ((x0 + x1) / 2) * s, oz: H / 2 - ((z0 + z1) / 2) * s };
  }

  #p(x, z) { return [this.k.ox + x * this.k.s, this.k.oz + z * this.k.s]; }

  draw() {
    this.#fit();
    const g = this.canvas.getContext("2d"), { s, dpr, W, H } = this.k;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.save();
    g.beginPath();
    g.roundRect(0, 0, W, H, 12);
    g.clip();
    drawCityBase(g, this.city, this.track, (x, z) => this.#p(x, z), s, { solids: true });
    g.restore();
    const { x, z, yaw } = this.bike;
    if (this.target) {
      g.strokeStyle = TARGET;
      g.lineWidth = 2;
      g.setLineDash([3, 4]);
      g.beginPath();
      g.moveTo(...this.#p(x, z));
      g.lineTo(...this.#p(...this.target.center));
      g.stroke();
      g.setLineDash([]);
    }
    const r = Math.max(11, Math.min(17, s * 14));
    for (const P of this.pois) poiIcon(g, P, ...this.#p(...P.center), r, P === this.target, P.short);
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
  }

  #renderList() {
    const { x, z } = this.bike;
    const pois = [...this.pois].sort((a, b) => this.#dist(a, x, z) - this.#dist(b, x, z));
    this.list.innerHTML = "";
    for (const P of pois) {
      const b = document.createElement("button");
      b.className = `wash-item ${P.kind}` + (P === this.target ? " on" : "");
      const dot = P.kind === "wash" ? P.short : P.kind === "shop" ? '<img src="./assets/kara-panter.png" alt="KP">' : "▲";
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

  #tap(e) {
    const rc = rect(this.canvas), q = pt(e);
    const px = q.x - rc.left, py = q.y - rc.top;
    let best = null, bd = 28 * 28;
    for (const P of this.pois) {
      const [a, b] = this.#p(...P.center);
      const d = (a - px) ** 2 + (b - py) ** 2;
      if (d < bd) { bd = d; best = P; }
    }
    if (best) this.setTarget(best === this.target ? null : best);
  }
}
