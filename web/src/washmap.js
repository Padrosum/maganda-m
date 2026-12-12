// Motor yıkama noktaları (şimdilik boş arsalar): ortak simge, adlar, büyük
// harita. Büyük harita açıkken oyun durur; bir noktaya dokununca hedef olur,
// küçük harita ve dünyadaki işaret hedefi gösterir.

export const WASH = "#3fa9ff";
export const TARGET = "#ff8a2a";

/** Yuvarlak rozet içinde su damlası. (x, y) merkez, r yarıçap (piksel). */
export function washIcon(g, x, y, r, color = WASH, label = "") {
  g.save();
  g.translate(x, y);
  g.fillStyle = color;
  g.strokeStyle = "rgba(10,8,16,.85)";
  g.lineWidth = Math.max(1.5, r * 0.16);
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  // Damla
  const d = r * 0.62;
  g.fillStyle = "#fff";
  g.beginPath();
  g.moveTo(0, -d);
  g.bezierCurveTo(d * 0.35, -d * 0.35, d * 0.7, d * 0.05, d * 0.7, d * 0.3);
  g.arc(0, d * 0.3, d * 0.7, 0, Math.PI);
  g.bezierCurveTo(-d * 0.7, d * 0.05, -d * 0.35, -d * 0.35, 0, -d);
  g.fill();
  if (label) {
    g.font = `600 ${Math.round(r * 0.9)}px "Barlow Condensed", system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "top";
    g.lineWidth = 3;
    g.strokeText(label, 0, r + 3);
    g.fillText(label, 0, r + 3);
  }
  g.restore();
}

export const washName = (lot) => `Yıkama ${lot.id + 1}`;

export function fmtDist(m) {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}

export class BigMap {
  constructor(root, city, track, { onTarget }) {
    this.root = root;
    this.city = city;
    this.track = track;
    this.onTarget = onTarget;
    this.canvas = root.querySelector("canvas");
    this.list = root.querySelector(".wash-list");
    this.target = null;
    this.bike = { x: 0, z: 0, yaw: 0 };
    this.canvas.addEventListener("pointerdown", (e) => this.#tap(e));
    addEventListener("resize", () => { if (!root.hidden) this.draw(); });
  }

  open(x, z, yaw) {
    this.bike = { x, z, yaw };
    this.root.hidden = false;
    this.draw();
    this.#renderList();
  }

  close() { this.root.hidden = true; }

  /** Dünya -> tuval dönüşümü: bütün şehir sığar, kuzey yukarı. */
  #fit() {
    const c = this.canvas, dpr = Math.min(2, devicePixelRatio || 1);
    const W = c.clientWidth, H = c.clientHeight;
    if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const [x0, z0, x1, z1] = this.city.bounds;
    const s = Math.min(W / (x1 - x0 + 30), H / (z1 - z0 + 30));
    this.k = { s, dpr, ox: W / 2 - ((x0 + x1) / 2) * s, oz: H / 2 - ((z0 + z1) / 2) * s };
  }

  #p(x, z) { return [this.k.ox + x * this.k.s, this.k.oz + z * this.k.s]; }

  draw() {
    this.#fit();
    const g = this.canvas.getContext("2d"), { s, dpr } = this.k;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    // Adalar (bordürlü bloklar) koyu, yollar açık
    g.fillStyle = "rgba(255,255,255,.035)";
    for (const r of this.city.data.solids) {
      const [a, b] = this.#p(r[0], r[1]), [c, d] = this.#p(r[2], r[3]);
      g.fillRect(a, b, c - a, d - b);
    }
    g.lineCap = "square";
    for (const r of this.city.data.roads) {
      g.strokeStyle = r.boulevard ? "rgba(226,218,210,.62)" : "rgba(200,192,186,.42)";
      g.lineWidth = Math.max(2, r.hw * 2 * s);
      g.beginPath();
      g.moveTo(...this.#p(...r.a));
      g.lineTo(...this.#p(...r.b));
      g.stroke();
    }
    // Tur rotası
    g.beginPath();
    this.track.pts.forEach((p, i) => (i ? g.lineTo(...this.#p(p[0], p[1])) : g.moveTo(...this.#p(p[0], p[1]))));
    g.closePath();
    g.strokeStyle = "rgba(255,160,70,.55)";
    g.lineWidth = 2;
    g.setLineDash([6, 5]);
    g.stroke();
    g.setLineDash([]);
    // Hedefe düz çizgi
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
    // Yıkama noktaları
    const r = Math.max(11, Math.min(17, s * 14));
    for (const L of this.city.lots) {
      const [a, b] = this.#p(L.rect[0], L.rect[1]), [c, d] = this.#p(L.rect[2], L.rect[3]);
      g.fillStyle = "rgba(63,169,255,.22)";
      g.fillRect(a, b, c - a, d - b);
      washIcon(g, ...this.#p(...L.center), r, L === this.target ? TARGET : WASH, String(L.id + 1));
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
  }

  #renderList() {
    const { x, z } = this.bike;
    const lots = [...this.city.lots].sort((a, b) => this.#dist(a, x, z) - this.#dist(b, x, z));
    this.list.innerHTML = "";
    for (const L of lots) {
      const b = document.createElement("button");
      b.className = "wash-item" + (L === this.target ? " on" : "");
      b.innerHTML = `<span class="dot">${L.id + 1}</span><span class="nm">${washName(L)}<small>Boş arsa, yıkama yakında</small></span><span class="ds">${fmtDist(this.#dist(L, x, z))}</span>`;
      b.addEventListener("click", () => this.setTarget(L === this.target ? null : L));
      this.list.append(b);
    }
  }

  #dist(L, x, z) { return Math.hypot(L.center[0] - x, L.center[1] - z); }

  nearest(x, z) {
    return this.city.lots.reduce((a, b) => (this.#dist(a, x, z) <= this.#dist(b, x, z) ? a : b));
  }

  setTarget(L) {
    this.target = L;
    this.onTarget(L);
    if (!this.root.hidden) { this.draw(); this.#renderList(); }
  }

  #tap(e) {
    const rc = this.canvas.getBoundingClientRect();
    const px = e.clientX - rc.left, py = e.clientY - rc.top;
    let best = null, bd = 28 * 28;
    for (const L of this.city.lots) {
      const [a, b] = this.#p(...L.center);
      const d = (a - px) ** 2 + (b - py) ** 2;
      if (d < bd) { bd = d; best = L; }
    }
    if (best) this.setTarget(best === this.target ? null : best);
  }
}
