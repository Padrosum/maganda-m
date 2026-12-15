// Şehir yol ağı üzerinde A* navigasyon rota bulucu ve anlık yön rehberi.

function dist2(ax, az, bx, bz) {
  return (bx - ax) ** 2 + (bz - az) ** 2;
}

function projectSeg(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az;
  const len2 = vx * vx + vz * vz;
  if (len2 < 1e-6) return { t: 0, x: ax, z: az, d: Math.hypot(px - ax, pz - az) };
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / len2));
  const x = ax + vx * t, z = az + vz * t;
  return { t, x, z, d: Math.hypot(px - x, pz - z) };
}

export class Navigator {
  constructor(city) {
    const data = city.data || city;
    const rawSegs = [];
    const addSeg = (a, b) => {
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.5) rawSegs.push([[a[0], a[1]], [b[0], b[1]]]);
    };

    for (const r of data.roads || []) addSeg(r.a, r.b);
    for (const v of data.views || []) {
      if (v.road) addSeg(v.road.a, v.road.b);
      if (v.road && v.center && Math.hypot(v.center[0] - v.road.b[0], v.center[1] - v.road.b[1]) > 1) {
        addSeg(v.road.b, v.center);
      }
    }
    for (const rb of data.ribbons || []) {
      const pts = rb.pts || [];
      if (pts.length < 2) continue;
      let prev = pts[0];
      for (let i = 1; i < pts.length; i++) {
        const cur = pts[i];
        if (i === pts.length - 1 || Math.hypot(cur[0] - prev[0], cur[1] - prev[1]) >= 18) {
          addSeg(prev, cur);
          prev = cur;
        }
      }
    }

    // Düğüm noktalarını birleştir (1.2 m tolerans) ve iç T-kavşaklarını böl
    const nodes = [];
    const mergeNode = (x, z) => {
      for (let i = 0; i < nodes.length; i++) {
        if (dist2(nodes[i][0], nodes[i][1], x, z) <= 1.44) return i;
      }
      nodes.push([x, z]);
      return nodes.length - 1;
    };

    let edges = rawSegs.map(([a, b]) => [mergeNode(a[0], a[1]), mergeNode(b[0], b[1])]);

    // Her düğümün yakınındaki yol parçalarını T-kavşakta böl
    for (let v = 0; v < nodes.length; v++) {
      const [vx, vz] = nodes[v];
      const next = [];
      for (const [u, w] of edges) {
        if (u === v || w === v) { next.push([u, w]); continue; }
        const p = projectSeg(vx, vz, nodes[u][0], nodes[u][1], nodes[w][0], nodes[w][1]);
        if (p.d <= 1.6 && p.t > 0.02 && p.t < 0.98) {
          next.push([u, v], [v, w]);
        } else {
          next.push([u, w]);
        }
      }
      edges = next;
    }

    // Komşuluk listesi
    this.nodes = nodes;
    this.edges = [];
    this.adj = nodes.map(() => []);
    const seen = new Set();
    for (const [u, w] of edges) {
      if (u === w) continue;
      const key = u < w ? `${u}:${w}` : `${w}:${u}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const cost = Math.hypot(nodes[w][0] - nodes[u][0], nodes[w][1] - nodes[u][1]);
      this.edges.push([u, w]);
      this.adj[u].push({ to: w, cost });
      this.adj[w].push({ to: u, cost });
    }
  }

  #nearestEdge(x, z) {
    let best = null, bd = Infinity;
    for (const [u, w] of this.edges) {
      const a = this.nodes[u], b = this.nodes[w];
      const p = projectSeg(x, z, a[0], a[1], b[0], b[1]);
      if (p.d < bd) { bd = p.d; best = { u, w, x: p.x, z: p.z, d: p.d }; }
    }
    return best;
  }

  /** (sx, sz) -> (tx, tz) arası yol ağı rotası ve yön bilgisi */
  route(sx, sz, tx, tz, yaw = 0) {
    const direct = Math.hypot(tx - sx, tz - sz);
    let pts = [[sx, sz], [tx, tz]];
    const e0 = direct > 28 ? this.#nearestEdge(sx, sz) : null;
    const e1 = direct > 28 ? this.#nearestEdge(tx, tz) : null;

    if (e0 && e1 && e0.d < 110 && e1.d < 110) {
      const n = this.nodes.length;
      const startId = n, goalId = n + 1;
      const posOf = (id) => (id === startId ? [e0.x, e0.z] : id === goalId ? [e1.x, e1.z] : this.nodes[id]);
      const extraStart = [
        { to: e0.u, cost: Math.hypot(this.nodes[e0.u][0] - e0.x, this.nodes[e0.u][1] - e0.z) },
        { to: e0.w, cost: Math.hypot(this.nodes[e0.w][0] - e0.x, this.nodes[e0.w][1] - e0.z) },
      ];
      if ((e0.u === e1.u && e0.w === e1.w) || (e0.u === e1.w && e0.w === e1.u)) {
        extraStart.push({ to: goalId, cost: Math.hypot(e1.x - e0.x, e1.z - e0.z) });
      }
      const gScore = new Map([[startId, 0]]);
      const fScore = new Map([[startId, Math.hypot(e1.x - e0.x, e1.z - e0.z)]]);
      const prev = new Map();
      const open = [startId];
      const closed = new Set();

      while (open.length) {
        let bi = 0, bf = fScore.get(open[0]) ?? Infinity;
        for (let i = 1; i < open.length; i++) {
          const f = fScore.get(open[i]) ?? Infinity;
          if (f < bf) { bf = f; bi = i; }
        }
        const cur = open.splice(bi, 1)[0];
        if (cur === goalId) {
          const path = [];
          let c = cur;
          while (c !== undefined) { path.push(posOf(c)); c = prev.get(c); }
          path.reverse();
          pts = [[sx, sz]];
          for (const p of path) {
            const last = pts[pts.length - 1];
            if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 4) pts.push(p);
          }
          const last = pts[pts.length - 1];
          if (Math.hypot(tx - last[0], tz - last[1]) > 4) pts.push([tx, tz]);
          else pts[pts.length - 1] = [tx, tz];
          break;
        }
        closed.add(cur);

        const neighbors = cur === startId ? extraStart : [...this.adj[cur]];
        if (cur === e1.u || cur === e1.w) {
          const [px, pz] = posOf(cur);
          neighbors.push({ to: goalId, cost: Math.hypot(e1.x - px, e1.z - pz) });
        }
        for (const nb of neighbors) {
          if (closed.has(nb.to)) continue;
          const tg = (gScore.get(cur) ?? Infinity) + nb.cost;
          if (tg < (gScore.get(nb.to) ?? Infinity)) {
            prev.set(nb.to, cur);
            gScore.set(nb.to, tg);
            const [nx, nz] = posOf(nb.to);
            fScore.set(nb.to, tg + Math.hypot(e1.x - nx, e1.z - nz));
            if (!open.includes(nb.to)) open.push(nb.to);
          }
        }
      }
    }

    // Toplam mesafe ve sıradaki yön noktası (en az 18m önde)
    let dist = 0;
    let wp = pts[pts.length - 1];
    let picked = false;
    for (let i = 1; i < pts.length; i++) {
      dist += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (!picked && (dist >= 18 || i === pts.length - 1)) {
        wp = pts[i];
        picked = true;
      }
    }

    const dx = wp[0] - sx, dz = wp[1] - sz;
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const rightDot = dx * cs - dz * sn;
    const fwdDot = dx * (-sn) + dz * (-cs);
    const relAngle = Math.atan2(rightDot, fwdDot); // 0 = düz, + sağ, - sol
    const ad = Math.abs(relAngle);
    let hint = "Düz devam";
    if (dist < 22) hint = "Hedefe vardın";
    else if (ad > 2.35) hint = "U dönüşü";
    else if (ad > 1.05) hint = relAngle > 0 ? "Sağa dön" : "Sola dön";
    else if (ad > 0.35) hint = relAngle > 0 ? "Hafif sağa" : "Hafif sola";

    return { pts, dist, wp, relAngle, hint };
  }
}
