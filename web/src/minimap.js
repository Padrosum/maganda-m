// Küçük harita: şehir bir kez büyük bir tuvale çizilir (yollar, tur rotası,
// boş arsalar); her karede motor merkezde, gidiş yönü yukarı olacak biçimde
// dairesel pencereden gösterilir.

import { washIcon, fmtDist, WASH, TARGET } from "./washmap.js";

const PX = 1.1; // piksel / metre (arka plan tuvali)
const VIEW = 170; // pencere yarıçapı (m)

export class Minimap {
  constructor(canvas, track, city) {
    this.c = canvas;
    this.lots = city.lots;
    this.target = null;
    this.ctx = canvas.getContext("2d");
    const [x0, z0, x1, z1] = city.bounds;
    this.x0 = x0 - 40;
    this.z0 = z0 - 40;
    const W = Math.ceil((x1 - x0 + 80) * PX), H = Math.ceil((z1 - z0 + 80) * PX);
    this.bg = document.createElement("canvas");
    this.bg.width = W;
    this.bg.height = H;
    const g = this.bg.getContext("2d");
    const m = (x, z) => [(x - this.x0) * PX, (z - this.z0) * PX];
    g.fillStyle = "rgba(14,12,20,.78)";
    g.fillRect(0, 0, W, H);
    g.lineCap = "square";
    for (const r of city.data.roads) {
      g.strokeStyle = r.boulevard ? "rgba(214,206,200,.55)" : "rgba(190,182,178,.38)";
      g.lineWidth = r.hw * 2 * PX;
      g.beginPath();
      g.moveTo(...m(...r.a));
      g.lineTo(...m(...r.b));
      g.stroke();
    }
    // Boş arsalar (ileride motor yıkama)
    g.fillStyle = "rgba(63,169,255,.35)";
    for (const L of city.lots) {
      const [a, b] = m(L.rect[0], L.rect[1]), [c, d] = m(L.rect[2], L.rect[3]);
      g.fillRect(a, b, c - a, d - b);
    }
    // Tur rotası
    g.lineJoin = "round";
    g.beginPath();
    track.pts.forEach((p, k) => (k ? g.lineTo(...m(p[0], p[1])) : g.moveTo(...m(p[0], p[1]))));
    g.closePath();
    g.strokeStyle = "rgba(255,160,70,.9)";
    g.lineWidth = 2.2;
    g.stroke();
    const [sx, sy] = m(track.pts[0][0], track.pts[0][1]);
    g.fillStyle = "#fff";
    g.fillRect(sx - 1.5, sy - 6, 3, 12);
  }

  draw(x, z, yaw) {
    const g = this.ctx, W = this.c.width, H = this.c.height;
    const R = Math.min(W, H) / 2;
    const s = R / VIEW / PX; // tuval pikseli -> ekran pikseli
    g.clearRect(0, 0, W, H);
    g.save();
    g.beginPath();
    g.arc(W / 2, H / 2, R - 1, 0, Math.PI * 2);
    g.clip();
    g.translate(W / 2, H / 2);
    g.rotate(yaw); // gidiş yönü yukarı
    g.scale(s, s);
    g.drawImage(this.bg, -(x - this.x0) * PX, -(z - this.z0) * PX);
    g.restore();
    // Yıkama noktaları: simgeler dik kalsın diye dönüşüm elle
    const cs = Math.cos(yaw), sn = Math.sin(yaw), k = R / VIEW;
    const toScr = (wx, wz) => {
      const dx = wx - x, dz = wz - z;
      return [W / 2 + (dx * cs - dz * sn) * k, H / 2 + (dx * sn + dz * cs) * k];
    };
    for (const L of this.lots) {
      const [sx, sy] = toScr(L.center[0], L.center[1]);
      if (Math.hypot(sx - W / 2, sy - H / 2) < R - 9) washIcon(g, sx, sy, 8, L === this.target ? TARGET : WASH);
    }
    // Hedef: görünmüyorsa kenarda yön oku, altta mesafe
    if (this.target) {
      const [tx, ty] = toScr(this.target.center[0], this.target.center[1]);
      const d = Math.hypot(this.target.center[0] - x, this.target.center[1] - z);
      const a = Math.atan2(ty - H / 2, tx - W / 2);
      if (Math.hypot(tx - W / 2, ty - H / 2) >= R - 9) {
        g.save();
        g.translate(W / 2 + Math.cos(a) * (R - 11), H / 2 + Math.sin(a) * (R - 11));
        g.rotate(a);
        g.fillStyle = TARGET;
        g.strokeStyle = "rgba(10,8,16,.85)";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(9, 0);
        g.lineTo(-6, 7);
        g.lineTo(-6, -7);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }
      g.font = '600 17px "Barlow Condensed", system-ui, sans-serif';
      g.textAlign = "center";
      g.lineWidth = 3;
      g.strokeStyle = "rgba(10,8,16,.85)";
      g.fillStyle = TARGET;
      g.strokeText(fmtDist(d), W / 2, H - 14);
      g.fillText(fmtDist(d), W / 2, H - 14);
    }
    g.strokeStyle = "rgba(255,255,255,.25)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(W / 2, H / 2, R - 1, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#ff6a2a";
    g.beginPath();
    g.moveTo(W / 2, H / 2 - 7);
    g.lineTo(W / 2 + 5, H / 2 + 5);
    g.lineTo(W / 2 - 5, H / 2 + 5);
    g.closePath();
    g.fill();
  }
}
