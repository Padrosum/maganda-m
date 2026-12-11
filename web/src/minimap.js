// Küçük harita: pist bir kez çizilir, her karede yalnız motorun noktası.

export class Minimap {
  constructor(canvas, track) {
    this.c = canvas;
    this.ctx = canvas.getContext("2d");
    const xs = track.pts.map((p) => p[0]), zs = track.pts.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const pad = 10, W = canvas.width, H = canvas.height;
    const s = Math.min((W - 2 * pad) / (maxX - minX), (H - 2 * pad) / (maxZ - minZ));
    const ox = (W - (maxX - minX) * s) / 2, oz = (H - (maxZ - minZ) * s) / 2;
    this.map = (x, z) => [ox + (x - minX) * s, oz + (z - minZ) * s];
    this.bg = document.createElement("canvas");
    this.bg.width = W;
    this.bg.height = H;
    const g = this.bg.getContext("2d");
    g.lineJoin = "round";
    g.beginPath();
    track.pts.forEach((p, k) => {
      const [x, y] = this.map(p[0], p[1]);
      k ? g.lineTo(x, y) : g.moveTo(x, y);
    });
    g.closePath();
    g.strokeStyle = "rgba(10,8,14,.55)";
    g.lineWidth = 7;
    g.stroke();
    g.strokeStyle = "rgba(244,236,228,.85)";
    g.lineWidth = 2.5;
    g.stroke();
    const [sx, sy] = this.map(track.pts[0][0], track.pts[0][1]);
    g.fillStyle = "#fff";
    g.fillRect(sx - 1.5, sy - 5, 3, 10);
  }

  draw(x, z, yaw) {
    const g = this.ctx;
    g.clearRect(0, 0, this.c.width, this.c.height);
    g.drawImage(this.bg, 0, 0);
    const [px, py] = this.map(x, z);
    g.save();
    g.translate(px, py);
    g.rotate(-yaw);
    g.fillStyle = "#ff6a2a";
    g.beginPath();
    g.moveTo(0, -6);
    g.lineTo(4.5, 5);
    g.lineTo(-4.5, 5);
    g.closePath();
    g.fill();
    g.restore();
  }
}
