// Şehir: bordürlü adalara çarpışma, kameranın binalara girmemesi, arsalar.
// city.json three.js koordinatlarında: dikdörtgenler [x0, z0, x1, z1].

const CELL = 24;

class RectGrid {
  constructor(rects) {
    this.rects = rects;
    this.cells = new Map();
    rects.forEach((r, i) => {
      for (let gx = Math.floor(r[0] / CELL); gx <= Math.floor(r[2] / CELL); gx++)
        for (let gz = Math.floor(r[1] / CELL); gz <= Math.floor(r[3] / CELL); gz++) {
          const k = gx * 73856 + gz;
          if (!this.cells.has(k)) this.cells.set(k, []);
          this.cells.get(k).push(i);
        }
    });
  }

  near(x, z) {
    return this.cells.get(Math.floor(x / CELL) * 73856 + Math.floor(z / CELL)) || [];
  }

  inside(x, z, pad = 0) {
    for (const i of this.near(x, z)) {
      const r = this.rects[i];
      if (x > r[0] - pad && x < r[2] + pad && z > r[1] - pad && z < r[3] + pad) return r;
    }
    return null;
  }
}

export class City {
  constructor(data) {
    this.data = data;
    this.solids = new RectGrid(data.solids);
    this.walls = new RectGrid(data.walls);
    this.lots = data.lots;
    this.bounds = data.bounds;
  }

  /**
   * r yarıçaplı nokta bordürlü bir alana girdiyse en kısa yoldan dışarı
   * iter. Dönüş: null ya da {x, z, nx, nz} (yeni konum ve dışa normal).
   */
  collide(x, z, r = 0.45) {
    let hit = null;
    for (let pass = 0; pass < 2; pass++) {
      const rect = this.solids.inside(x, z, r);
      if (!rect) break;
      const [x0, z0, x1, z1] = rect;
      // Yuvarlatılmış köşe bölgesi: köşe merkezinden radyal it
      let corner = null;
      const rad = [rect[4] || 0, rect[5] || 0, rect[6] || 0, rect[7] || 0];
      const cs = [[x0, z0, 1, 1], [x1, z0, -1, 1], [x1, z1, -1, -1], [x0, z1, 1, -1]];
      for (let k = 0; k < 4; k++) {
        const rc = rad[k];
        if (rc <= 0) continue;
        const [cx, cz, sx, sz] = cs[k];
        const ox = cx + sx * rc, oz = cz + sz * rc;
        if ((x - ox) * sx < 0 && (z - oz) * sz < 0) { corner = [ox, oz, rc]; break; }
      }
      let nx = 0, nz = 0;
      if (corner) {
        const [ox, oz, rc] = corner;
        const dx = x - ox, dz = z - oz, d = Math.hypot(dx, dz) || 1e-6;
        if (d >= rc + r) break; // köşenin dışındaki boşluk
        nx = dx / d; nz = dz / d;
        x = ox + nx * (rc + r);
        z = oz + nz * (rc + r);
      } else {
        const dl = x - (x0 - r), dr = x1 + r - x, dt = z - (z0 - r), db = z1 + r - z;
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) { x = x0 - r; nx = -1; }
        else if (m === dr) { x = x1 + r; nx = 1; }
        else if (m === dt) { z = z0 - r; nz = -1; }
        else { z = z1 + r; nz = 1; }
      }
      hit = { x, z, nx, nz };
    }
    return hit;
  }

  /** (ax, az)'den (bx, bz)'ye giden kamera, ilk binada durur. */
  clampCamera(ax, az, bx, bz, y) {
    const steps = 12;
    let t = 1;
    for (let i = 1; i <= steps; i++) {
      const k = i / steps;
      const x = ax + (bx - ax) * k, z = az + (bz - az) * k;
      if (this.walls.inside(x, z, 0.6) || (y < 0.6 && this.solids.inside(x, z, 0.2))) { t = (i - 1) / steps; break; }
    }
    return t;
  }

  /** Konum bir arsanın içinde mi (motor yıkama vb. için). */
  lotAt(x, z) {
    for (const L of this.lots) {
      const r = L.rect;
      if (x > r[0] && x < r[2] && z > r[1] && z < r[3]) return L;
    }
    return null;
  }
}
