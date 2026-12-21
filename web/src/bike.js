import { motion } from "./impact.js";
// Adrian Padros, Ablası için canını bile verir.
// Motor: arcade ama fiziğe dayalı sürüş + görsel bağlantı.
//
// Direksiyon girdisi hedef YATIŞ açısını verir; yatış sönümlü bir yayla
// hedefe gider (akıcı), dönüş hızı yatıştan çıkar: ω = g·tan(φ)/v. Düşük
// hızda gidon geometrisine (ω = v·tan(δ)/L) geçilir.
// Ön kaldırma: arka aks çevresinde yunuslama; itiş torku (a·h) ile yerçekimi
// torku (g·b) yarışır. Sürücü geri yüklenince (lift) b kısalır. Denge
// açısını (atan(b/h)) aşan motor devrilir.
// Islak asfalt ve toprak/çim (yol motorunda) en büyük yatışı kısar.
// ATV ve araba (userData.quad): yatış yok; dönüş hıza duyarlı gidon geometrisinden
// (ω = v·tan(δ)/L, δ hızla karesel azalır), araca özgü yanal tutunmayla (phys.grip)
// sınırlı. Dönüş ataleti (phys.yawResp) ağır aracı yavaş tepkili yapar; sınır
// aşılınca ön kayar, hız düşer (understeer). Gövde yaylı yuvarlanır (phys.roll).
// Geri vites: dururken fren basılı tutulunca geri gidilir (motor ayakla,
// ATV vitesle); gaz verince ileri.
// Model hiyerarşisi blender/chopper.py, blender/sport.py ve blender/atv.py'de.
import * as THREE from "three";
import { Spring, clamp, damp } from "./anim.js";

const _sq = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _dq = new THREE.Quaternion();
const _sx = new THREE.Vector3(), _sy = new THREE.Vector3(), _sz = new THREE.Vector3();
/** Kemiği kendi ekleminde, DÜNYA ekseni çevresinde döndür */
function rotWorld(bone, axis, ang) {
  if (!ang) return;
  bone.parent.getWorldQuaternion(_pq);
  _dq.setFromAxisAngle(axis, ang);
  // yerel = ebeveyn⁻¹ · d · ebeveyn · yerel
  bone.quaternion.premultiply(_pq.clone().invert().multiply(_dq).multiply(_pq));
}

const G = 9.81;
const DEG = Math.PI / 180;
const GEAR_TOP = [0.36, 0.52, 0.66, 0.79, 0.9, 1.0]; // vites başına son hız oranı
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const tq = (r) => 0.74 + 0.26 * Math.sin(Math.PI * Math.min(1, Math.max(0, r)) * 0.95);

const _q = new THREE.Quaternion();
const Y = new THREE.Vector3(0, 1, 0);

export class Bike {
  constructor(gltf, spec) {
    this.spec = spec;
    const P = (this.phys = spec.phys);
    this.object = new THREE.Group(); // konum + yön
    this.leanNode = new THREE.Group(); // yatış
    this.pitchNode = new THREE.Group(); // ön kaldırma (arka aks teması çevresinde)
    this.object.add(this.leanNode);
    this.leanNode.add(this.pitchNode);
    this.model = gltf.scene;
    this.pitchNode.add(this.model);

    const find = (n) => {
      const o = this.model.getObjectByName(n);
      if (!o) throw new Error(`modelde ${n} yok`);
      return o;
    };
    let root = null;
    this.model.traverse((o) => { if (!root && o.userData?.pmg) root = o; });
    const ud = root?.userData || {};
    this.quad = !!ud.quad;
    this.offroad = !!spec.offroad;
    this.scooter = !!spec.scooter;
    if (this.quad) {
      this.knuckles = [find("Knuckle_L"), find("Knuckle_R")];
      this.wheelsF = [find("Wheel_FL"), find("Wheel_FR")];
      this.wheelF = this.wheelsF[0];
    } else {
      this.wheelF = find("Wheel_Front");
      this.wheelsF = [this.wheelF];
    }
    this.wheelR = find("Wheel_Rear");
    this.steerNode = find("Steer");
    this.steerQ0 = this.steerNode.quaternion.clone();
    this.car = !!ud.car; // araba: devrilmez, uzun gövde üç çemberle çarpışır
    this.damage = 0; // araba hasarı %0–100
    this.wrecked = false; // %100: motor stop eder
    this.radius = ud.collide_r ?? (this.quad ? 0.62 : 0.45); // çarpışma yarıçapı
    this.wheelbase = ud.wheelbase ?? 1.4;
    this.rF = ud.wheel_radius_front ?? 0.3;
    this.rR = ud.wheel_radius_rear ?? 0.32;
    this.steerMax = (ud.steer_max_deg ?? 28) * DEG;
    // Ön kaldırma ekseni: arka lastiğin yere değdiği nokta (three: +Z geride)
    this.pitchNode.position.set(0, 0, this.wheelbase / 2);
    this.model.position.set(0, 0, -this.wheelbase / 2);

    this.model.traverse((o) => {
      if (o.isMesh) {
        // Farlar göz almasın
        if (/^Lamp_/.test(o.material.name || "") && !o.material.userData.dimmed) {
          o.material.emissiveIntensity *= 0.45;
          o.material.userData.dimmed = true;
        }
        o.castShadow = !o.material.transparent;
        o.receiveShadow = true;
        o.frustumCulled = !o.isSkinnedMesh;
      }
    });

    this.mixer = new THREE.AnimationMixer(this.model);
    const clips = Object.fromEntries(gltf.animations.map((c) => [c.name, c]));
    const ride = clips.Ride;
    this.mixer.clipAction(ride).play();
    this.layers = {};
    for (const name of ["Steer_L", "Steer_R", "Lean_L", "Lean_R", "Tuck", "FootDown_L", "Wheelie"]) {
      if (!clips[name]) continue;
      const a = this.mixer.clipAction(THREE.AnimationUtils.makeClipAdditive(clips[name].clone(), 0, ride));
      a.setEffectiveWeight(0);
      a.play();
      this.layers[name] = a;
    }

    // İkincil hareket (anim.js): klip katmanlarının üstüne gövde ataleti, başı virajın içine
    // çevirme, yatışta başı ufka göre dik tutma, dururken etrafa bakınma
    this.riderBones = {};
    this.model.getObjectByName("Rider_Armature")?.traverse((o) => {
      if (o.isBone && ["spine", "chest", "neck", "head"].includes(o.name)) this.riderBones[o.name] = o;
    });
    this.sec = {
      pitch: new Spring(1.5, 0.32), look: new Spring(1.1, 0.85), bob: new Spring(2.6, 0.28),
      acc: 0, prevV: 0, t: Math.random() * 10, base: new Map(), on: false,
    };

    this.maxLean = P.maxLean * DEG;
    this.assist = true; // ön kaldırma desteği
    this.gearTop = GEAR_TOP.map((f) => f * P.top);
    // Hava direnci: son viteste devir sınırına yakın itiş = direnç olacak biçimde.
    const topDrive = P.accel * tq(0.97) * (this.gearTop[0] / this.gearTop[5]) ** 0.75;
    this.drag = (topDrive - 0.25) / (P.top * P.top);
    this.reset();
  }

  reset() {
    this.impact = motion();
    this.speed = 0;
    this.yawRate = 0;
    this.steer = 0;
    this.lean = 0;
    this.leanVel = 0;
    this.pitch = 0; // ön kaldırma (rad, + burun yukarı)
    this.pitchVel = 0;
    this.susp = this.suspRate = 0;
    this.verticalSpeed = 0;
    this.groundHeight = null;
    this.airborne = false;
    this.cornerGrip = 1;
    this.footDown = 1;
    this.gearIdx = 0;
    this.gear = 1;
    this.shiftT = 0;
    this.wetness = 0;
    this.rpm = this.phys.idle;
    this.throttle = 0;
    this.accel = 0;
    this.crashed = 0; // >0: devrilme süresi (sn)
    this.wheelie = { time: 0, dist: 0 };
    this.events = [];
    this.thB = this.balanceAngle;
    this.grade = 0;
    this.rough = 0; // yüzey: 0 asfalt, 1 toprak/çim (main.js verir)
    this.reverse = false;
    this.revHold = 0;
    this.latG = 0;
    this.drift = 0; // 0..1 kayma (drift) yoğunluğu
    this.slip = 0; // arka kayma açısı (rad, + sola kayma)
    this.driftHold = 0; // kaymada geçirilen süre (çıkış tutuşu için)
    this.driftBoost = 0; // kaymadan temiz çıkışta kısa itiş (sn)
    this.energyBoost = 0; // Kara Panter Tekel içecek enerjisi (sn)
    this.gripLean = 1; // ıslak/toprakta kullanılabilir yatış payı
    this.scrub = 0; // ATV/araba: tutunma sınırı aşılınca ön tekerin kayma payı (0..1, understeer)
    this.yawTarget = 0;
    this.roll = 0; // araba gövde yuvarlanması (yaylı)
    this.rollVel = 0;
    this.dive = 0; // frende ön dalış / stoppie (rad, + burun aşağı)
  }

  /** İlerleme yönü: geri giderken -1 */
  get dir() {
    return this.reverse ? -1 : 1;
  }

  place(x, z, yaw) {
    this.reset();
    this.object.position.set(x, 0.02, z);
    this.yaw = yaw;
    this.object.rotation.order = "YXZ"; // önce yön, sonra yokuş eğimi (rotation.x)
    this.object.rotation.set(0, yaw, 0);
    this.leanNode.rotation.set(0, 0, 0);
    this.pitchNode.rotation.set(0, 0, 0);
  }

  get balanceAngle() {
    return Math.atan(this.phys.cgB / this.phys.cgH);
  }

  update(dt, input) {
    const P = this.phys;
    this.events.length = 0;
    if (this.crashed > 0) return this.#crashStep(dt);
    if (this.reverse) return this.#reverseStep(dt, input);
    // Dururken fren basılı (gaz yok) 0,45 sn: geri vites
    if (this.speed < 0.3 && input.brake > 0.5 && input.gas < 0.1 && !input.noReverse) {
      this.revHold += dt;
      if (this.revHold > 0.45) {
        this.reverse = true;
        this.speed = 0;
        this.events.push("reverse");
        return this.#reverseStep(dt, input);
      }
    } else this.revHold = 0;

    // ---------------- Boylamsal ----------------
    const v = this.speed;
    const gas = input.gas, brake = input.brake;
    if (this.energyBoost > 0) this.energyBoost = Math.max(0, this.energyBoost - dt);
    const boostTop = this.energyBoost > 0 ? 1.14 : 1;
    const boostDrive = this.energyBoost > 0 ? 1.28 : 1;
    let g = this.gearIdx;
    if (this.shiftT > 0) this.shiftT -= dt;
    // Otomatik vites
    let r = v / (this.gearTop[g] * boostTop);
    if (r > 0.97 && g < 5 && gas > 0.2 && this.shiftT <= 0) {
      g++;
      this.shiftT = 0.14;
      this.events.push("shift");
    } else if (g > 0 && v < this.gearTop[g - 1] * boostTop * 0.62) {
      g--;
      this.events.push("downshift");
    }
    this.gearIdx = g;
    this.gear = g + 1;
    r = v / (this.gearTop[g] * boostTop);

    let drive = 0;
    if (this.shiftT <= 0 && r < 1.0) drive = gas * P.accel * boostDrive * tq(r) * (this.gearTop[0] / this.gearTop[g]) ** 0.75;
    // Ön havadayken yalnız arka fren: yarısı kadar etkili; ıslak asfaltta fren mesafesi biraz uzar
    // Lastiğin boyuna ve yanal kuvvetleri aynı tutunma sınırını paylaşır.
    const loose = this.rough * (this.offroad || (this.quad && !this.car) ? .10 : .32);
    const traction = this.airborne ? 0 : (1 - .21 * this.wetness) * (1 - loose);
    const lateral = Math.min(.85, Math.abs(this.yawRate * v) / (G * (P.grip ?? 1.1)));
    const available = traction * Math.sqrt(1 - lateral * lateral);
    drive = Math.min(drive, P.accel * available);
    const brakeA = brake * P.brake * available * (this.pitch > .05 ? .5 : 1);
    const load = Math.min(.94, Math.abs(drive - brakeA) / Math.max(1, P.brake * traction));
    this.cornerGrip = Math.sqrt(1 - load * load);

    // ---------------- Ön kaldırma (yunuslama) ----------------
    // Torklar arka aks çevresinde, kütle başına (m²/s²).
    const lift = input.lift ?? 0;
    const h = P.cgH;
    const b = P.cgB * (1 - 0.12 * lift); // sürücü geri yüklenir
    const thB = Math.atan(b / h); // denge açısı
    const c = Math.cos(this.pitch), sn = Math.sin(this.pitch);
    const hT = b * sn + h * c;
    const bT = b * c - h * sn;
    const aEq = hT > 0.05 ? (G * bT) / hT : 0; // havada tutan itiş
    // Gidonu çekip debriyajı bırakma: yalnız kalkışta, gazla birlikte
    const pop = gas > 0.3 ? 4.2 * lift * Math.max(0, 1 - this.pitch / 0.35) : 0;
    let aPitch = drive;
    if (this.assist && (lift > 0.1 || this.pitch > 0)) {
      // Ön kaldırma desteği: gücü keserek motoru seçilen açıda tutar,
      // kaldırma bırakılınca yumuşakça indirir.
      const hold = lift > 0.1 ? (thB - 0.2) * (0.55 + 0.45 * lift) : 0;
      aPitch = Math.max(0, Math.min(drive, aEq + 16 * (hold - this.pitch) - 5 * this.pitchVel));
    } else if (lift < 0.1 && this.pitch <= 0) {
      aPitch = Math.min(drive, 0.9 * aEq); // fabrika ön kaldırma kontrolü
    }
    drive = aPitch;
    const inertia = (b * b + h * h) * 1.15;
    let alpha = (aPitch * hT + pop - G * bT - brakeA * 0.6 * hT) / inertia;
    if (this.pitch <= 0 && alpha < 0) alpha = 0;
    this.pitchVel += alpha * dt;
    this.pitchVel *= 1 - Math.min(1, 1.2 * dt);
    this.pitch += this.pitchVel * dt;
    if (this.pitch <= 0) {
      if (this.pitchVel < -1.4) this.events.push("land");
      this.pitch = 0;
      this.pitchVel = Math.max(0, this.pitchVel);
    }
    this.thB = thB;
    if (this.pitch > thB + 0.1) return this.#crash("loop");
    const air = this.pitch > 0.06;
    if (air) {
      this.wheelie.time += dt;
      this.wheelie.dist += this.speed * dt;
    } else if (this.wheelie.time > 0) {
      if (this.wheelie.time > 0.4) this.events.push({ wheelie: { ...this.wheelie } });
      this.wheelie = { time: 0, dist: 0 };
    }

    const engineBrake = gas < 0.05 && v > 1 ? 0.5 + 1.4 * Math.min(1, r) : 0;
    // Toprak ve çimde motor zorlanır (balon lastikli ATV ve dişli lastikli Cross pek etkilenmez)
    const roughR = this.rough * (this.quad || this.offroad ? 0.25 + 0.001 * v * v : 0.8 + 0.006 * v * v);
    // Kayma (Shift) belirgin hız yer: lastik yanlamasına sürtünür, hızla ve kayma açısıyla artar
    // (25 m/s'de ~6 m/s², saniyede ~20 km/s kayıp; gaz açık olsa da motor kayarken yavaşlar)
    const driftDrag = this.drift * (3.0 + 0.06 * v + 4.5 * Math.abs(this.slip)) + this.scrub * (1.2 + 0.09 * v);
    const exitBoost = this.driftBoost > 0 && gas > 0.4 ? 2.4 : 0;
    if (this.driftBoost > 0) this.driftBoost = Math.max(0, this.driftBoost - dt);
    const resist = this.drag * v * v + (v > 0.1 ? 0.25 : 0) + engineBrake + roughR + driftDrag;
    // yokuş: yerçekiminin yol boyu payı (grade = eğim, + yokuş yukarı)
    this.accel = this.airborne ? -this.drag * v * v : drive + exitBoost - resist - brakeA - G * this.grade;
    this.speed = Math.max(0, v + this.accel * dt);
    if (this.speed < 0.05 && gas < 0.05) this.speed = 0;

    // Devir: debriyaj kayması kalkışta ve driftte devri yukarıda tutar
    const idle = P.idle, red = P.redline;
    let rpm = idle + (red - idle) * Math.min(1.02, r + this.drift * gas * 0.14);
    if (g === 0 && r < 0.35) rpm = Math.max(rpm, idle + gas * (red - idle) * 0.42);
    if (r >= 1.0 && gas > 0.2) rpm = red * (0.97 + 0.03 * Math.random()); // devir kesici
    this.rpm += (rpm - this.rpm) * Math.min(1, 12 * dt);
    this.throttle += (gas - this.throttle) * Math.min(1, 8 * dt);

    // ---------------- Yatış ve dönüş (+ ani viraj kayması / drift) ----------------
    const vs = this.speed;
    const wet = this.wetness || 0;
    const wantDrift = (input.drift ?? 0) > 0.5 && vs > (5.5 - 1.2 * wet) && !air && (Math.abs(input.steer) > 0.08 || this.drift > 0.25);
    const prevDrift = this.drift;
    this.drift += ((wantDrift ? 1 : 0) - this.drift) * Math.min(1, (wantDrift ? 7 : 6) * dt);
    if (wantDrift) {
      this.driftHold += dt;
    } else {
      if (prevDrift > 0.4 && this.driftHold > 0.35 && gas > 0.4 && vs > 8) {
        this.driftBoost = 0.28;
        this.events.push("driftExit");
        if (this.driftHold >= 0.45) this.events.push({ drift: { time: this.driftHold, speed: vs } });
      }
      this.driftHold = 0;
    }

    if (this.quad) {
      this.#quadTurn(dt, input, vs, air);
      this.#move(dt);
      this.#visuals(dt, input);
      return;
    }
    const leanAuth = smooth(1.5, 9, vs);
    const driftLean = 1 + 0.14 * this.drift;
    // Islak asfaltta ve toprak/çimde (yol motoru) lastik daha az yatışa izin verir
    const gripLean = (1 - 0.16 * wet) * (1 - this.rough * (this.offroad ? 0.04 : 0.22));
    this.gripLean = gripLean;
    let target = input.steer * this.maxLean * gripLean * leanAuth * driftLean;
    if (air) target *= 0.35;
    const w = P.agility * (1 + 0.35 * this.drift) * (1 - 0.25 * smooth(30, 80, vs)); // driftte daha çevik
    const leanAcc = w * w * (target - this.lean) - 2 * 0.92 * w * this.leanVel;
    this.leanVel += leanAcc * dt;
    this.lean += this.leanVel * dt;

    const v1 = Math.max(vs, 0.5);
    const yawLean = (G * Math.tan(this.lean)) / v1;
    const yawKin = (vs * Math.tan(input.steer * this.steerMax)) / this.wheelbase;
    let yawRate = THREE.MathUtils.lerp(yawKin, yawLean, smooth(2, 7, vs));
    // Kaymada arka teker tutuşu bırakır: daha dar viraj yarıçapı ve anlık dönüş
    if (this.drift > 0.01) {
      const steerKick = input.steer * 0.95 * this.drift * smooth(5, 16, vs);
      yawRate = yawRate * (1 + 0.52 * this.drift) + steerKick;
    }
    if (air) yawRate *= 0.4;
    const yawCap = 2.4 + 1.05 * this.drift;
    yawRate = Math.max(-yawCap, Math.min(yawCap, yawRate));
    yawRate *= this.airborne ? 0 : this.cornerGrip;
    this.yawRate = yawRate;
    this.yaw += yawRate * dt;

    // Görsel arka kayma açısı: burun viraj içine, arka dışa savrulur (ıslak yolda daha akıcı)
    const slipTarget = this.drift > 0.02
      ? Math.sign(yawRate || input.steer) * (0.20 + 0.24 * Math.min(1, Math.abs(input.steer))) * (1 + 0.18 * wet) * this.drift * smooth(5, 14, vs)
      : 0;
    this.slip += (slipTarget - this.slip) * Math.min(1, (this.drift > 0.05 ? 8 : 7.5) * dt);

    // Gidon görseli: driftte hafif ters direksiyon (counter-steer)
    const dHigh = Math.atan((yawRate * this.wheelbase) / v1) - this.leanVel * 0.05 - this.slip * 0.6;
    const dLow = input.steer * this.steerMax;
    const dVis = THREE.MathUtils.lerp(dLow, dHigh, smooth(1, 6, vs));
    this.steer += (Math.max(-this.steerMax, Math.min(this.steerMax, dVis)) - this.steer) * Math.min(1, 12 * dt);

    // Süspansiyon: gazda arka çöker (burun kalkar), frende ön dalar
    const suspT = Math.max(-0.05, Math.min(0.03, this.accel * 0.0035));
    this.#suspend(suspT, dt);

    this.#move(dt);
    this.#visuals(dt, input);
  }

  /** ATV / araba dönüşü: gidon geometrisi, araca özgü yanal tutunma (phys.grip, g),
   *  dönüş ataleti (phys.yawResp, 1/s), sınır aşılınca understeer (ön kayar, hız düşer),
   *  yaylı gövde yuvarlanması (phys.roll) ve el freni kayması. */
  #quadTurn(dt, input, vs, air) {
    const P = this.phys;
    const wet = this.wetness || 0;
    const steerMul = 1 + 0.42 * this.drift;
    // Hıza duyarlı direksiyon: hızlandıkça teker açısı karesel azalır; tam direksiyon yüksek hızda
    // tutunma sınırını biraz aşar (understeer hissi), yarım direksiyon sınırın içinde kalır
    const kv = vs / (8 + 6 * this.drift);
    const dEff = (input.steer * this.steerMax * steerMul) / (1 + kv * kv);
    let want = (vs * Math.tan(dEff)) / this.wheelbase;
    if (this.drift > 0.01) want += input.steer * 0.85 * this.drift * smooth(5, 16, vs);
    // Tutunma: araca özgü; ıslakta ve toprakta azalır (ATV toprağa alışkın), frenlerken ön yük artar
    const grip = (P.grip ?? 0.78) * (1 - 0.18 * wet) * (1 - this.rough * (this.offroad || (this.quad && !this.car) ? 0.05 : 0.2))
      * (1 + 0.06 * Math.min(1, input.brake));
    const latMax = (grip + 0.55 * this.drift) * G * this.cornerGrip;
    let target = want;
    let excess = 0;
    if (vs > 0.5) {
      const cap = latMax / vs;
      if (Math.abs(want) > cap) excess = Math.min(1, (Math.abs(want) - cap) / cap);
      target = Math.max(-cap, Math.min(cap, want));
    }
    // Understeer: ön kayarken burun biraz dışa açılır, lastik hızı yer
    this.scrub += ((this.drift > 0.3 ? 0 : excess) - this.scrub) * Math.min(1, 8 * dt);
    if (air) target *= 0.4;
    // Dönüş ataleti: ağır araç yavaş tepki verir, el freninde arka hemen savrulur
    const resp = (P.yawResp ?? 9) * (1 + 0.8 * this.drift) * (1 + 0.6 * smooth(4, 0, vs));
    this.yawRate += (target - this.yawRate) * Math.min(1, resp * dt);
    if (!this.airborne) this.yaw += this.yawRate * dt;
    const yawRate = this.yawRate;
    const slipScale = this.car ? 1.25 : 1.05;
    const slipTarget = this.drift > 0.02
      ? Math.sign(yawRate || input.steer) * (0.24 + 0.28 * Math.min(1, Math.abs(input.steer))) * slipScale * this.drift * smooth(5, 14, vs)
      : 0;
    this.slip += (slipTarget - this.slip) * Math.min(1, (this.drift > 0.05 ? 8 : 7) * dt);
    const lat = (vs * yawRate) / G; // yanal ivme (g)
    this.latG += (lat - this.latG) * Math.min(1, 6 * dt);
    // Gövde yuvarlanması: yay + sönüm (İmpala yumuşak ve salınımlı, Cabrio sıkı)
    const rollK = P.roll ?? 0.08, rw = this.car ? 7 : 10, rz = this.car ? 0.45 : 0.7;
    const rollAcc = rw * rw * (-this.latG * rollK - this.roll) - 2 * rz * rw * this.rollVel;
    this.rollVel += rollAcc * dt;
    this.roll += this.rollVel * dt;
    this.lean = this.roll;
    this.leanVel = 0;
    const dVis = input.steer * this.steerMax - this.slip * 0.55;
    this.steer += (Math.max(-this.steerMax, Math.min(this.steerMax, dVis)) - this.steer) * Math.min(1, 12 * dt);
    // Süspansiyon: gazda arka çöker, frende burun dalar (araba daha belirgin)
    const sk = this.car ? 0.0045 : 0.003;
    const suspT = Math.max(this.car ? -0.055 : -0.04, Math.min(0.03, this.accel * sk));
    this.#suspend(suspT, dt);
  }

  /** Geri: fren geri götürür, gaz durdurur; durunca gazla ileri vitese geçer */
  #reverseStep(dt, input) {
    const P = this.phys;
    const vmax = this.quad ? 4.5 : 2.0;
    const push = input.brake * (this.quad ? 3.2 : 1.6);
    let a = (this.speed < vmax ? push : 0) - input.gas * P.brake * 0.6 - (this.speed > 0.05 ? 0.8 : 0);
    // ileri yön yokuş yukarıysa (grade > 0) geri giderken yokuş aşağıdır: hızlanır
    if (this.speed > 0.05 || input.brake > 0.5) a += G * this.grade;
    if (this.airborne) a = 0;
    this.accel = -a;
    this.#suspend(-a * .003, dt);
    this.speed = Math.max(0, Math.min(vmax * 1.6, this.speed + a * dt));
    if (input.gas > 0.2 && this.speed < 0.15) {
      this.reverse = false;
      this.speed = 0;
      this.revHold = 0;
    }
    if (this.speed < 0.05 && input.brake < 0.1) this.speed = 0;
    const steer = input.steer * this.steerMax;
    this.yawRate = (-this.speed * Math.tan(steer)) / this.wheelbase;
    if (!this.airborne) this.yaw += this.yawRate * dt;
    this.steer += (steer - this.steer) * Math.min(1, 12 * dt);
    this.lean -= this.lean * Math.min(1, 6 * dt);
    this.roll = this.lean;
    this.rollVel = 0;
    this.leanVel = 0;
    this.latG = 0;
    this.scrub = 0;
    this.pitch = Math.max(0, this.pitch - dt);
    this.pitchVel = 0;
    this.gearIdx = 0;
    this.gear = 1;
    const rpmT = this.phys.idle * (1.1 + input.brake * (this.quad ? 0.9 : 0.1));
    this.rpm += (rpmT - this.rpm) * Math.min(1, 8 * dt);
    this.throttle += ((this.quad ? input.brake * 0.4 : 0) - this.throttle) * Math.min(1, 8 * dt);
    this.#move(dt);
    this.#visuals(dt, input);
    return this;
  }

  /** Çok oyunculu: ağdan gelen durumu fiziksiz çiz. v işaretli hız (geri < 0); lz/px gerçek yatış/yunuslama. */
  pose(dt, { v, steer, throttle, lz, px }) {
    this.reverse = v < -0.05;
    this.speed = Math.abs(v);
    this.steer = steer;
    this.throttle = throttle;
    this.lean = lz;
    this.pitch = Math.max(0, px);
    this.#visuals(dt, null);
    this.leanNode.rotation.z = lz;
    this.pitchNode.rotation.x = px;
  }

  #suspend(target, dt) {
    const w = this.car ? 10 : 15;
    this.suspRate += (w * w * (target - this.susp) - 1.35 * w * this.suspRate) * dt;
    this.susp = Math.max(-.10, Math.min(.08, this.susp + this.suspRate * dt));
  }

  // Tepe ve tümsek çıkışında zemin alçalırsa düşey momentum korunur.
  followHeight(height, dt) {
    const p = this.object.position;
    if (this.groundHeight === null || !dt || this.crashed) {
      this.verticalSpeed = 0;
      this.airborne = false;
      p.y = height;
    } else {
      const next = p.y + this.verticalSpeed * dt - .5 * G * dt * dt;
      if (next > height + (this.airborne ? 0 : .012) && this.speed > 1) {
        p.y = next;
        this.verticalSpeed -= G * dt;
        this.airborne = true;
      } else {
        if (this.airborne) {
          this.suspRate -= Math.min(.95, Math.max(0, -this.verticalSpeed) * .24);
          this.verticalSpeed = 0;
        }
        const slopeSpeed = Math.max(-6, Math.min(8, (height - this.groundHeight) / dt));
        // Lastik ve süspansiyon kısa darbelerin büyük kısmını emer.
        const rise = this.verticalSpeed + (slopeSpeed - this.verticalSpeed) * (1 - Math.exp(-18 * dt));
        this.verticalSpeed = Math.max(-6, Math.min(4, this.speed * .18, rise));
        this.airborne = false;
        p.y = height;
      }
    }
    this.groundHeight = height;
  }

  #move(dt) {
    const o = this.object;
    const v = this.speed * this.dir;
    const m = this.impact;
    this.yaw += m.spin * dt;
    o.position.x += m.vx * dt;
    o.position.z += m.vz * dt;
    const damping = Math.exp(-dt * (this.crashed ? 2.2 : 3.6) * (1 - .35 * this.wetness));
    m.vx *= damping;
    m.vz *= damping;
    m.spin *= damping;
    o.rotation.y = this.yaw + this.slip;
    o.position.x += -Math.sin(this.yaw) * v * dt;
    o.position.z += -Math.cos(this.yaw) * v * dt;
  }

  #visuals(dt, input) {
    // Dururken hafif sola yaslanır (sol ayak yerde)
    const stop = this.quad ? 0 : this.reverse ? 1 : Math.max(0, 1 - this.speed / 2.5);
    this.leanNode.rotation.z = this.lean * (1 - stop) + 5 * DEG * stop;
    this.pitchNode.rotation.x = this.pitch;
    this.model.rotation.x = this.pitch > 0.02 ? 0 : this.susp;
    const sv = this.speed * this.dir;
    const spinR = sv / this.rR + (this.pitch > 0.02 ? this.throttle * 4 : 0);
    for (const w of this.wheelsF) w.rotation.x -= (sv / this.rF) * dt;
    this.wheelR.rotation.x -= spinR * dt;
    this.steerNode.quaternion.copy(this.steerQ0).multiply(_q.setFromAxisAngle(Y, this.steer));
    if (this.quad) for (const k of this.knuckles) k.rotation.y = this.steer * 0.9;

    const s = this.steer / this.steerMax;
    // ATV: sürücü yanal ivmeye göre içe yaslanır; motor: yatış oranı
    const l = this.quad ? Math.max(-1, Math.min(1, this.latG * 1.3)) : this.lean / this.maxLean;
    const footT = this.quad ? 0 : this.reverse || this.speed < 0.8 ? 1 : 0;
    this.footDown += (footT - this.footDown) * Math.min(1, 5 * dt);
    const w = this.layers, ride = 1 - this.footDown;
    w.Steer_L?.setEffectiveWeight(Math.max(0, s) * (1 - Math.abs(l)));
    w.Steer_R?.setEffectiveWeight(Math.max(0, -s) * (1 - Math.abs(l)));
    w.Lean_L?.setEffectiveWeight(Math.max(0, l) * ride);
    w.Lean_R?.setEffectiveWeight(Math.max(0, -l) * ride);
    const wh = Math.min(1, this.pitch / 0.35);
    w.Tuck?.setEffectiveWeight(this.throttle * Math.min(1, this.speed / 25) * ride * (1 - wh));
    w.FootDown_L?.setEffectiveWeight(this.footDown);
    w.Wheelie?.setEffectiveWeight(wh);
    this.#secRestore();
    this.mixer.update(dt * (0.6 + Math.min(1, this.speed / 30)));
    this.#secondary(dt, s);
  }

  /** Önceki karenin ikincil eklerini geri al (klipte anahtarı olmayan kemikte birikmesin) */
  #secRestore() {
    if (!this.sec.on) return;
    for (const [b, q] of this.sec.base) b.quaternion.copy(q);
    this.sec.on = false;
  }

  /** Sürücünün ikincil hareketi: yaylarla atalet, bakış ve denge */
  #secondary(dt, steerFrac) {
    const B = this.riderBones, S = this.sec;
    if (!B.spine || dt <= 0) return;
    S.t += dt;
    const sv = this.speed * this.dir;
    // ivme (yumuşatılmış): frende gövde öne, gazda geri gider, yay sallanarak oturur
    const a = (sv - S.prevV) / dt;
    S.prevV = sv;
    S.acc = damp(S.acc, clamp(a, -14, 14), 9, dt);
    const k = this.car ? 0.45 : 1;
    const pitch = S.pitch.step(clamp(-S.acc * 0.022, -0.16, 0.24) * k, dt);
    // süspansiyon/yunuslama sarsıntısı göğüse gecikmeli gelir
    const bob = S.bob.step(this.susp * 2.2 + this.pitch * 0.4, dt) - (this.susp * 2.2 + this.pitch * 0.4);
    // bakış: virajın içine; dururken (ayak yerde) yavaşça etrafa bakınır
    const moving = 1 - this.footDown;
    const around = Math.sin(S.t * 0.45) * 0.5 + Math.sin(S.t * 1.13) * 0.15;
    const lookT = clamp(this.yawRate * 0.32 + steerFrac * 0.12, -0.55, 0.55) * moving + around * this.footDown;
    const look = S.look.step(lookT, dt);
    for (const name of ["spine", "chest", "neck", "head"]) if (B[name]) S.base.set(B[name], B[name].quaternion.clone());
    S.on = true;
    this.leanNode.getWorldQuaternion(_sq);
    _sx.set(1, 0, 0).applyQuaternion(_sq);
    _sy.set(0, 1, 0).applyQuaternion(_sq);
    _sz.set(0, 0, -1).applyQuaternion(_sq);
    // öne +: üst gövde -Z'ye; X ekseni çevresinde eksi açı
    rotWorld(B.spine, _sx, -(pitch * 0.55 + bob * 0.3));
    if (B.chest) rotWorld(B.chest, _sx, -(pitch * 0.45 + bob * 0.5));
    // baş gözleri ufukta tutar: gövde eğimini ve yatışın bir kısmını telafi eder
    if (B.head) {
      rotWorld(B.head, _sx, pitch * 0.75 + bob * 0.6);
      rotWorld(B.head, _sz, -this.lean * 0.3 * (this.quad ? 0 : 1));
      rotWorld(B.head, _sy, look * 0.75);
    }
    if (B.neck) rotWorld(B.neck, _sy, look * 0.25);
  }

  /** Dış çarpma (bordür, araç): motor yere yatar, kayarak durur. */
  crash(reason) {
    if (this.crashed > 0) return;
    this.#crash(reason);
    this.speed *= 0.35;
    this.yawRate = 0;
  }

  #crash(reason) {
    this.crashed = 1e-3;
    this.reverse = false;
    this.crashReason = reason;
    this.events.push("crash");
    return this;
  }

  /** Devrilme: motor arkaya/yana yatar, kayarak durur. */
  #crashStep(dt) {
    this.crashed += dt;
    this.speed *= Math.exp(-2.2 * dt);
    if (this.crashReason === "loop") {
      this.pitchVel += 6 * dt;
      this.pitch = Math.min(1.75, this.pitch + this.pitchVel * dt);
    }
    this.lean += ((this.lean >= 0 ? 1 : -1) * 80 * DEG - this.lean) * Math.min(1, 4 * dt);
    this.#move(dt);
    this.leanNode.rotation.z = this.lean;
    this.pitchNode.rotation.x = this.pitch;
    this.#secRestore();
    this.mixer.update(0);
    return this;
  }

  /** Araba hasarı: çarpma noktasının çevresindeki sac içeri göçer.
   *  hit: dünya koordinatında temas noktası, n: içeri doğru birim yön (dünya), depth: m */
  dent(hit, n, depth) {
    this.model.updateMatrixWorld(true);
    this.model.traverse((o) => {
      if (!o.isMesh || !o.geometry?.attributes.position) return;
      const nm = o.name.split(/[._]/)[0];
      if (nm !== "Body") return;
      const g = o.geometry, P = g.attributes.position;
      if (!g.userData.orig) { g.userData.orig = P.array.slice(); g.userData.origN = g.attributes.normal?.array.slice(); } // onarım için ilk hâl
      const inv = o.matrixWorld.clone().invert();
      const lh = hit.clone().applyMatrix4(inv);
      const ln = n.clone().transformDirection(inv);
      const R = 0.8;
      for (let i = 0; i < P.count; i++) {
        const dx = P.getX(i) - lh.x, dy = P.getY(i) - lh.y, dz = P.getZ(i) - lh.z;
        const d = Math.hypot(dx, dy, dz);
        if (d > R) continue;
        const k = (1 - d / R) ** 2 * depth * (0.8 + Math.random() * 0.4);
        P.setXYZ(i, P.getX(i) + ln.x * k, P.getY(i) + ln.y * k, P.getZ(i) + ln.z * k);
      }
      P.needsUpdate = true;
      g.computeVertexNormals();
    });
  }

  /** Göçükleri düzelt (onarım, yeni sürüş) */
  repair() {
    this.damage = 0;
    this.wrecked = false;
    this.model.traverse((o) => {
      const g = o.geometry;
      if (!o.isMesh || !g?.userData.orig) return;
      g.attributes.position.array.set(g.userData.orig);
      g.attributes.position.needsUpdate = true;
      if (g.userData.origN) { g.attributes.normal.array.set(g.userData.origN); g.attributes.normal.needsUpdate = true; }
    });
  }

  /** Bariyer teması: duvara dik hız kaybolur, motor duvar boyunca kayar. */
  hitWall(tx, tz) {
    const trackYaw = Math.atan2(-tx, -tz);
    let d = trackYaw - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) > Math.PI / 2) d -= Math.sign(d) * Math.PI;
    const impact = Math.abs(Math.sin(d));
    this.speed *= Math.max(0.3, 1 - impact * 1.4);
    this.yaw += d * 0.85;
    this.yawRate *= 0.3;
    this.leanVel *= 0.4;
    this.drift *= 0.3;
    this.slip *= 0.3;
    this.events.push("hit");
  }
}
