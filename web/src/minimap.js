// Küçük harita: şehir bir kez büyük bir tuvale çizilir (yollar, tur rotası,
// boş arsalar); her karede motor merkezde, gidiş yönü yukarı olacak biçimde
// dairesel pencereden gösterilir.

const PX = 1.1; // piksel / metre (arka plan tuvali)
const VIEW = 170; // pencere yarıçapı (m)

export class Minimap {
  constructor(canvas, track, city) {
    this.c = canvas;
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
    g.fillStyle = "rgba(90,180,255,.75)";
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
