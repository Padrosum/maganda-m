// Chopper: arcade sürüş fiziği + görsel bağlantı (tekerlek, gidon, yatış,
// sürücü animasyon katmanları). Model hiyerarşisi blender/chopper.py'de.
import * as THREE from "three";

const G = 9.81;
const MAX_SPEED = 46; // m/s (~165 km/s)
const ACCEL = 7.5; // m/s² (düşük hızda), hızla azalır
const BRAKE = 14;
const DRAG = 0.0042; // hava (v²)
const ROLL = 0.35; // yuvarlanma
const STEER_MAX = THREE.MathUtils.degToRad(30);
const LEAN_MAX = THREE.MathUtils.degToRad(42);

const _q = new THREE.Quaternion();
const Y = new THREE.Vector3(0, 1, 0);

export class Bike {
  constructor(gltf) {
    this.object = new THREE.Group(); // konum + yön (yaw)
    this.leanNode = new THREE.Group(); // yatış (ileri eksen etrafında)
    this.object.add(this.leanNode);
    this.model = gltf.scene;
    this.leanNode.add(this.model);

    const find = (n) => {
      const o = this.model.getObjectByName(n);
      if (!o) throw new Error(`modelde ${n} yok`);
      return o;
    };
    this.wheelF = find("Wheel_Front");
    this.wheelR = find("Wheel_Rear");
    this.steerNode = find("Steer");
    this.steerQ0 = this.steerNode.quaternion.clone();
    const root = find("PMG_Chopper");
    const ud = root.userData || {};
    this.wheelbase = ud.wheelbase ?? 1.9;
    this.rF = ud.wheel_radius_front ?? 0.36;
    this.rR = ud.wheel_radius_rear ?? 0.33;

    this.model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.frustumCulled = !o.isSkinnedMesh; // iskeletli ağın sınırları pozla değişir
      }
    });

    // Sürücü animasyonları: Ride tabandır, diğerleri eklemeli katman.
    this.mixer = new THREE.AnimationMixer(this.model);
    const clips = Object.fromEntries(gltf.animations.map((c) => [c.name, c]));
    const ride = clips.Ride;
    this.layers = {};
    const base = this.mixer.clipAction(ride);
    base.play();
    for (const name of ["Steer_L", "Steer_R", "Lean_L", "Lean_R", "Tuck", "FootDown_L"]) {
      if (!clips[name]) continue;
      const add = THREE.AnimationUtils.makeClipAdditive(clips[name].clone(), 0, ride);
      const a = this.mixer.clipAction(add);
      a.setEffectiveWeight(0);
      a.play();
      this.layers[name] = a;
    }

    this.speed = 0;
    this.yaw = 0;
    this.steer = 0; // rad, + sol
    this.lean = 0; // rad, + sol
    this.footDown = 1;
    this.rpm = 900;
    this.throttle = 0;
  }

  place(x, z, yaw) {
    this.object.position.set(x, 0.02, z);
    this.yaw = yaw;
    this.speed = 0;
    this.object.rotation.set(0, yaw, 0);
  }

  update(dt, input) {
    // --- Boylamsal ---
    const v = this.speed;
    const accel = input.gas * ACCEL * (1 - v / MAX_SPEED) * (v < 3 ? 1.3 : 1);
    const brake = input.brake * BRAKE * Math.sign(v || 1);
    const resist = DRAG * v * v + ROLL;
    this.speed = Math.max(0, v + (accel - brake - resist * Math.sign(v)) * dt);
    if (this.speed < 0.05 && !input.gas) this.speed = 0;

    // --- Direksiyon: hız arttıkça gidon açısı azalır (kararlılık) ---
    const sens = 1 / (1 + this.speed * 0.11);
    const targetSteer = input.steer * STEER_MAX * sens;
    this.steer += (targetSteer - this.steer) * Math.min(1, 10 * dt);
    const yawRate = (this.speed * Math.tan(this.steer)) / this.wheelbase;
    this.yaw += yawRate * dt;

    // --- Yatış: merkezcil ivmeye göre (atan(v·ω/g)) ---
    const targetLean = Math.max(-LEAN_MAX, Math.min(LEAN_MAX, Math.atan((this.speed * yawRate) / G)));
    // Dururken hafif sola yaslanır (yan ayak/ayak yere).
    const stopFactor = Math.max(0, 1 - this.speed / 2.5);
    const rest = THREE.MathUtils.degToRad(5) * stopFactor;
    this.lean += (targetLean * (1 - stopFactor) + rest - this.lean) * Math.min(1, 6 * dt);

    // --- Konum ---
    const o = this.object;
    o.rotation.y = this.yaw;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw); // ileri (-Z dönmüş)
    o.position.x += fx * this.speed * dt;
    o.position.z += fz * this.speed * dt;

    // --- Görsel ---
    this.leanNode.rotation.z = this.lean;
    this.wheelF.rotation.x -= (this.speed / this.rF) * dt;
    this.wheelR.rotation.x -= (this.speed / this.rR) * dt;
    this.steerNode.quaternion.copy(this.steerQ0).multiply(_q.setFromAxisAngle(Y, this.steer));

    // Motor devri: basit vites tablosu
    const gears = [0, 9, 16, 24, 32, 40, 99];
    let g = 1;
    while (g < gears.length - 1 && this.speed > gears[g]) g++;
    const lo = gears[g - 1], hi = gears[g];
    const ratio = (this.speed - lo) / (hi - lo);
    const targetRpm = this.speed < 0.5 ? 900 + input.gas * 1800 : 1600 + ratio * 3400;
    this.rpm += (targetRpm - this.rpm) * Math.min(1, 8 * dt);
    this.throttle += (input.gas - this.throttle) * Math.min(1, 6 * dt);

    // --- Sürücü katmanları ---
    const s = this.steer / STEER_MAX; // -1..1
    const l = this.lean / LEAN_MAX;
    this.footDown += ((this.speed < 0.8 ? 1 : 0) - this.footDown) * Math.min(1, 5 * dt);
    const w = this.layers;
    w.Steer_L?.setEffectiveWeight(Math.max(0, s));
    w.Steer_R?.setEffectiveWeight(Math.max(0, -s));
    w.Lean_L?.setEffectiveWeight(Math.max(0, l) * (1 - this.footDown));
    w.Lean_R?.setEffectiveWeight(Math.max(0, -l) * (1 - this.footDown));
    w.Tuck?.setEffectiveWeight(this.throttle * Math.min(1, this.speed / 25) * (1 - this.footDown));
    w.FootDown_L?.setEffectiveWeight(this.footDown);
    this.mixer.update(dt * (0.6 + Math.min(1, this.speed / 30)));
  }

  /** Bariyere çarpma: hızı keser, yönü piste doğru çevirir. */
  hitWall(tx, tz) {
    this.speed *= 0.55;
    const trackYaw = Math.atan2(-tx, -tz);
    let d = trackYaw - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * 0.5;
  }
}
