// Otopilot: testte ve ?auto=1 ile motoru pistte sürer.
// Yön: "pure pursuit" (ileri bakış noktasına yay) -> gereken yatış -> girdi.
// Hız: önündeki her virajın izin verdiği hız, fren mesafesiyle geriye taşınır.
const G = 9.81;

export class Autopilot {
  constructor(track) {
    this.track = track;
    this.margin = 0.82; // yatışın ne kadarını kullansın
  }

  /** i noktasında yerel yarıçap (m), 4 nokta = 8 m kiriş. */
  radius(i) {
    const t = this.track;
    const a = t.frame(i), b = t.frame(i + 4);
    const ang = Math.abs(Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz));
    return 8 / Math.max(ang, 1e-4);
  }

  drive(bike, input, dt) {
    const t = this.track;
    const P = bike.phys;
    const p = bike.object.position;
    const v = bike.speed;
    const i = t.idx;

    // --- Yön ---
    const lookPts = Math.round(4 + v * 0.32);
    const q = t.pts[(i + lookPts) % t.n];
    const dx = q[0] - p.x, dz = q[1] - p.z;
    const Ld = Math.max(3, Math.hypot(dx, dz));
    let alpha = Math.atan2(-dx, -dz) - bike.yaw;
    alpha = Math.atan2(Math.sin(alpha), Math.cos(alpha));
    const kappa = (2 * Math.sin(alpha)) / Ld;
    const leanMax = bike.maxLean * Math.max(0.05, Math.min(1, (v - 1.5) / 7.5));
    const sHigh = Math.atan((v * v * kappa) / G) / Math.max(leanMax, 0.05);
    const sLow = Math.atan(kappa * bike.wheelbase) / bike.steerMax;
    const k = Math.max(0, Math.min(1, (v - 2) / 5));
    const steer = Math.max(-1, Math.min(1, sLow * (1 - k) + sHigh * k));
    input.steer += (steer - input.steer) * Math.min(1, 10 * dt);

    // --- Hız ---
    const latMax = G * Math.tan(bike.maxLean * this.margin);
    const brk = P.brake * 0.7;
    let vAllow = P.top;
    for (let d = 0; d < 90 + v * 2.2; d += 2) {
      const r = this.radius(i + Math.round(d / 2));
      const vc = Math.sqrt(latMax * r);
      vAllow = Math.min(vAllow, Math.sqrt(vc * vc + 2 * brk * d));
    }
    input.gas = v < vAllow - 0.5 ? 1 : 0;
    input.brake = v > vAllow + 1.5 ? Math.min(1, (v - vAllow) / 4) : 0;
    input.lift = 0;
  }
}
