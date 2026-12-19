// Küçük harita: şehir ve çevresi (arazi, göl, seyir yolları) bir kez büyük
// bir tuvale çizilir; her karede motor merkezde, gidiş yönü yukarı olacak
// biçimde dairesel pencereden gösterilir. Yıkama ve seyir noktaları simge.

import { poiIcon, makePois, fmtDist, drawCityBase, TARGET, radarIcon, copIcon } from "./washmap.js";
import { RADARS } from "./radar.js";

// piksel / metre (arka plan tuvali): ada büyük, telefonda tuval belleği sınırlı
const PX = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches ? 0.75 : 0.95;
const VIEW = 170; // pencere yarıçapı (m)

export class Minimap {
  constructor(canvas, track, city) {
    this.c = canvas;
    this.pois = makePois(city);
    this.target = null;
    this.ctx = canvas.getContext("2d");
    const [x0, z0, x1, z1] = city.data.map_bounds || city.bounds;
    this.x0 = x0 - 200;
    this.z0 = z0 - 200;
    const W = Math.ceil((x1 - x0 + 400) * PX), H = Math.ceil((z1 - z0 + 400) * PX);
    this.bg = document.createElement("canvas");
    this.bg.width = W;
    this.bg.height = H;
    const g = this.bg.getContext("2d");
    g.fillStyle = "#08304a";
    g.fillRect(0, 0, W, H);
    drawCityBase(g, city, track, (x, z) => [(x - this.x0) * PX, (z - this.z0) * PX], PX);
  }

  draw(x, z, yaw, route = null, blips = null, cops = null, mates = null) {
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
    // Yıkama noktaları ve aktif navigasyon rotası
    const cs = Math.cos(yaw), sn = Math.sin(yaw), k = R / VIEW;
    const toScr = (wx, wz) => {
      const dx = wx - x, dz = wz - z;
      return [W / 2 + (dx * cs - dz * sn) * k, H / 2 + (dx * sn + dz * cs) * k];
    };
    if (this.target && route?.pts?.length >= 2) {
      g.save();
      g.beginPath();
      g.arc(W / 2, H / 2, R - 2, 0, Math.PI * 2);
      g.clip();
      g.lineCap = "round";
      g.lineJoin = "round";
      g.strokeStyle = "rgba(10,8,16,.75)";
      g.lineWidth = 5;
      g.beginPath();
      route.pts.forEach(([wx, wz], i) => (i === 0 ? g.moveTo(...toScr(wx, wz)) : g.lineTo(...toScr(wx, wz))));
      g.stroke();
      g.strokeStyle = TARGET;
      g.lineWidth = 2.6;
      g.beginPath();
      route.pts.forEach(([wx, wz], i) => (i === 0 ? g.moveTo(...toScr(wx, wz)) : g.lineTo(...toScr(wx, wz))));
      g.stroke();
      g.restore();
    }
    for (const P of this.pois) {
      const [sx, sy] = toScr(P.center[0], P.center[1]);
      if (Math.hypot(sx - W / 2, sy - H / 2) < R - 9) poiIcon(g, P, sx, sy, 8, P === this.target);
    }
    // Radarlar ve polis noktaları
    for (const R_ of RADARS) {
      const [sx, sy] = toScr(R_.c[0], R_.c[1]);
      if (Math.hypot(sx - W / 2, sy - H / 2) < R - 9) radarIcon(g, sx, sy, 7);
    }
    for (const k of cops || []) {
      const [sx, sy] = toScr(k.x, k.z);
      if (Math.hypot(sx - W / 2, sy - H / 2) < R - 9) copIcon(g, sx, sy, 7);
    }
    // Polis ekipleri: kırmızı-mavi yanıp sönen nokta (pencere dışındaysa kenarda)
    for (const b of blips || []) {
      let [sx, sy] = toScr(b.x, b.z);
      const d = Math.hypot(sx - W / 2, sy - H / 2), lim = R - 7;
      if (d > lim) { sx = W / 2 + ((sx - W / 2) * lim) / d; sy = H / 2 + ((sy - H / 2) * lim) / d; }
      g.fillStyle = b.on ? "#ff2b3a" : "#2f7bff";
      g.strokeStyle = "#fff";
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(sx, sy, 4.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    // Çok oyunculu: odadaki diğer oyuncular kendi renginde (pencere dışındaysa kenarda)
    for (const b of mates || []) {
      let [sx, sy] = toScr(b.x, b.z);
      const d = Math.hypot(sx - W / 2, sy - H / 2), lim = R - 7;
      if (d > lim) { sx = W / 2 + ((sx - W / 2) * lim) / d; sy = H / 2 + ((sy - H / 2) * lim) / d; }
      g.fillStyle = b.color;
      g.strokeStyle = "rgba(10,8,16,.9)";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(sx, sy, 5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    // Hedef: görünmüyorsa kenarda yön oku (rotadaki bir sonraki dönüşe bakar), altta yol mesafesi
    if (this.target) {
      const [tx, ty] = toScr(this.target.center[0], this.target.center[1]);
      const aim = route?.wp || this.target.center;
      const [ax, ay] = toScr(aim[0], aim[1]);
      const d = route?.dist ?? Math.hypot(this.target.center[0] - x, this.target.center[1] - z);
      const a = Math.atan2(ay - H / 2, ax - W / 2);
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
