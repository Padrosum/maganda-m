// Otopilot: başlık ekranında motoru pistte sürer, testte turları sınar.
// İleriye bakış noktasına yönelir; önündeki virajın yarıçapına göre hız tutar.

export class Autopilot {
  constructor(track) {
    this.track = track;
  }

  /** i'den ileri `ahead` nokta boyunca en dar yarıçap (m). */
  minRadius(i, ahead) {
    const t = this.track;
    let minR = Infinity;
    for (let k = 0; k < ahead; k += 2) {
      const a = t.frame(i + k), b = t.frame(i + k + 4);
      const ang = Math.abs(Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz));
      const r = 8 / Math.max(ang, 1e-4); // 4 nokta = 8 m
      if (r < minR) minR = r;
    }
    return minR;
  }

  drive(bike, input, dt) {
    const t = this.track;
    const p = bike.object.position;
    const i = t.idx;
    const look = Math.round(5 + bike.speed * 0.45); // nokta (2 m)
    const q = t.pts[(i + look) % t.n];
    const want = Math.atan2(-(q[0] - p.x), -(q[1] - p.z));
    let err = want - bike.yaw;
    err = Math.atan2(Math.sin(err), Math.cos(err));
    const steer = Math.max(-1, Math.min(1, err * 2.2 + 0.0));
    input.steer += (steer - input.steer) * Math.min(1, 8 * dt);

    const r = this.minRadius(i, 40 + Math.round(bike.speed));
    const vMax = Math.min(44, Math.sqrt(7.5 * r)); // yanal ivme ~7,5 m/s²
    input.gas = bike.speed < vMax - 1 ? 1 : 0;
    input.brake = bike.speed > vMax + 2 ? 1 : 0;
  }
}
