// XZ düzleminde yönlü kutular. Boyutlara tampon ve aynalar dahil.
import { massOf, resolveImpact } from "./impact.js";

function box(body, pos, yaw, width, length) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { body, pos, c, s, w: width / 2, l: length / 2, mass: massOf(body) };
}

export function hull(body) {
  if (body.spec) {
    const length = body.car ? (body.spec.id === "impala" ? 5.76 : 4.64) : body.wheelbase + .78;
    return box(body, body.object.position, body.yaw + body.slip, body.radius * 2, length);
  }
  return box(body, body, body.yaw, body.width + .30, body.len + .18);
}

function extent(a, x, z) {
  return a.w * Math.abs(x * a.c - z * a.s) + a.l * Math.abs(x * a.s + z * a.c);
}

// Ayırıcı eksen testi: en az ötelenmeyle ayrılacak yüz ve temas merkezi.
export function contact(a, b) {
  const dx = a.pos.x - b.pos.x, dz = a.pos.z - b.pos.z;
  if (dx * dx + dz * dz > 42) return null;
  let depth = Infinity, nx, nz;
  for (const axis of [a, b]) {
    for (let i = 0; i < 2; i++) {
      const x = i ? axis.s : axis.c, z = i ? axis.c : -axis.s;
      const d = dx * x + dz * z;
      const overlap = extent(a, x, z) + extent(b, x, z) - Math.abs(d);
      if (overlap <= 0) return null;
      if (overlap < depth) {
        depth = overlap;
        nx = d < 0 ? -x : x;
        nz = d < 0 ? -z : z;
      }
    }
  }
  const ta = extent(a, -nz, nx), tb = extent(b, -nz, nx);
  const t = -dx * nz + dz * nx;
  const mid = (Math.max(-ta, -tb - t) + Math.min(ta, tb - t)) / 2;
  const normal = depth / 2 - extent(a, nx, nz);
  const ox = nx * normal - nz * mid, oz = nz * normal + nx * mid;
  return { depth, nx, nz, ox, oz, px: a.pos.x + ox, pz: a.pos.z + oz };
}

function shift(a, dx, dz) {
  a.pos.x += dx;
  a.pos.z += dz;
  // Şerit sürücüsü sonraki karede düzeltmeyi geri almasın.
  if (!a.body.spec) {
    a.body.impact.x += dx;
    a.body.impact.z += dz;
  }
}

export function solveContacts(cars, bike = null) {
  const boxes = cars.map(hull);
  if (bike) boxes.push(hull(bike));
  let strongest = null;
  // Bir düzeltme yan araçta yeni temas yaratabilir. Sıkışık kuyrukları tekrar çöz.
  for (let pass = 0; pass < 48; pass++) {
    let changed = false;
    boxes.sort((a, b) => a.pos.x - b.pos.x);
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const left = boxes[i], right = boxes[j];
        if (right.pos.x - left.pos.x > 6.5) break;
        const a = right.body === bike ? right : left;
        const b = a === left ? right : left;
        const hit = contact(a, b);
        if (!hit) continue;
        changed = true;
        const c = b.body;
        hit.npc = c;
        hit.car = [c.impact.vx - Math.sin(c.routeYaw) * c.v, c.impact.vz - Math.cos(c.routeYaw) * c.v];
        const result = resolveImpact(a.body, hit);
        if (a.body === bike && (!strongest || result.close > strongest.result.close)) {
          strongest = { hit, result };
        }
        const share = b.mass / (a.mass + b.mass);
        const d = hit.depth + .008;
        shift(a, hit.nx * d * share, hit.nz * d * share);
        shift(b, -hit.nx * d * (1 - share), -hit.nz * d * (1 - share));
      }
    }
    if (!changed) break;
  }
  return strongest;
}
