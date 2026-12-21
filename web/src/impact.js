// Düzlemde rijit gövde darbesi. +Y etrafında dönüş, hızlar m/s, kütleler kg.
const MASS = { hatch: 1080, sedan: 1380, taxi: 1450, suv: 1940, van: 2450 };
const limit = (x, max) => Math.max(-max, Math.min(max, x));
export function motion() {
  return { vx: 0, vz: 0, spin: 0, x: 0, z: 0, angle: 0, brake: 0 };
}

// Şerit grafiğini bozmadan geçici yer değiştirme ve toparlanma.
export function recover(m, dt) {
  m.brake = Math.max(0, m.brake - dt);
  const damp = Math.exp(-5 * dt);
  m.vx = (m.vx - 7 * m.x * dt) * damp;
  m.vz = (m.vz - 7 * m.z * dt) * damp;
  m.spin = (m.spin - 6 * m.angle * dt) * damp;
  m.x += m.vx * dt;
  m.z += m.vz * dt;
  m.angle += m.spin * dt;
}

export function massOf(body) {
  return body.spec ? body.spec.kg + 75 : MASS[body.type];
}

function pushCar(c, ux, uz, spin, close) {
  const m = c.impact;
  const tx = -Math.sin(c.routeYaw), tz = -Math.cos(c.routeYaw);
  const along = Math.max(-c.v, ux * tx + uz * tz);
  c.v += along;
  m.vx = limit(m.vx + ux - along * tx, 12);
  m.vz = limit(m.vz + uz - along * tz, 12);
  m.spin = limit(m.spin + spin, 4);
  if (close > 1) {
    m.brake = Math.max(m.brake, Math.min(1.4, .35 + close * .04));
    c.brake = true;
  }
}

export function resolveImpact(bike, hit) {
  const { nx, nz, npc, ox, oz } = hit;
  const a = bike.impact, b = npc?.impact;
  const player = !!bike.spec;
  const yaw = player ? bike.yaw : bike.routeYaw;
  const speed = player ? bike.speed * bike.dir : bike.v;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const vx = fx * speed + a.vx;
  const vz = fz * speed + a.vz;
  const arm = oz * nx - ox * nz;
  const otherArm = npc ? (hit.pz - npc.z) * nx - (hit.px - npc.x) * nz : 0;
  const close = (hit.car?.[0] ?? 0) * nx + (hit.car?.[1] ?? 0) * nz
    - vx * nx - vz * nz - arm * a.spin + otherArm * (b?.spin ?? 0);
  if (close <= 0) return { close, vx, vz };

  const mass = massOf(bike);
  const inverse = 1 / mass;
  const inertia = !player ? 12 * inverse / (bike.len ** 2 + bike.width ** 2) : bike.car ? 12 / (mass * (bike.wheelbase ** 2 * 2.8 + 4)) : 0;
  const other = npc ? 1 / MASS[npc.type] : 0;
  const otherInertia = npc ? 12 * other / (npc.len ** 2 + npc.width ** 2) : 0;
  const bounce = close > 2 ? .16 : 0;
  const impulse = (1 + bounce) * close /
    (inverse + other + arm ** 2 * inertia + otherArm ** 2 * otherInertia);
  const dx = vx + nx * impulse * inverse, dz = vz + nz * impulse * inverse;
  if (player) {
    // Sürüş yönündeki hız ve enine kayma ayrı sönümlenir.
    bike.speed = Math.max(0, (dx * fx + dz * fz) * bike.dir);
    a.vx = dx - fx * bike.speed * bike.dir;
    a.vz = dz - fz * bike.speed * bike.dir;
    a.spin = limit(a.spin + arm * impulse * inertia, 3.6);
  } else {
    pushCar(bike, dx - vx, dz - vz, arm * impulse * inertia, close);
  }
  if (npc) pushCar(npc, -nx * impulse * other, -nz * impulse * other, -otherArm * impulse * otherInertia, close);
  // Sürücü ayrılırken ilk hızının bir kısmını korur.
  return { close, vx: vx + .55 * (dx - vx), vz: vz + .55 * (dz - vz) };
}
