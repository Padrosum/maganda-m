// Girdi: dokunmatik (sol yarıda sürükle = direksiyon, GAZ/FREN düğmeleri)
// ve klavye (oklar / WASD, boşluk = fren). Çıkış: steer [-1 sağ .. +1 sol], gas, brake [0..1].

export class Input {
  constructor() {
    this.steer = 0;
    this.gas = 0;
    this.brake = 0;
    this.keys = new Set();
    this.touchSteer = null; // { id, x0 }
    this.touchSteerValue = 0;
    this.gasHeld = false;
    this.brakeHeld = false;
    this.firstGesture = null;

    addEventListener("keydown", (e) => { this.keys.add(e.code); this.#gesture(); });
    addEventListener("keyup", (e) => this.keys.delete(e.code));

    const zone = document.getElementById("steer-zone");
    const knob = document.getElementById("steer-knob");
    const RANGE = 70; // px: tam direksiyon
    zone.addEventListener("pointerdown", (e) => {
      this.#gesture();
      try { zone.setPointerCapture(e.pointerId); } catch {}
      const r = zone.getBoundingClientRect();
      this.touchSteer = { id: e.pointerId, x0: e.clientX };
      zone.classList.add("active");
      knob.style.left = `${e.clientX - r.left - 46}px`;
      knob.style.top = `${e.clientY - r.top - 46}px`;
    });
    zone.addEventListener("pointermove", (e) => {
      if (!this.touchSteer || e.pointerId !== this.touchSteer.id) return;
      const dx = e.clientX - this.touchSteer.x0;
      this.touchSteerValue = Math.max(-1, Math.min(1, -dx / RANGE));
      knob.style.transform = `translateX(${Math.max(-RANGE, Math.min(RANGE, dx))}px)`;
    });
    const end = (e) => {
      if (!this.touchSteer || e.pointerId !== this.touchSteer.id) return;
      this.touchSteer = null;
      this.touchSteerValue = 0;
      zone.classList.remove("active");
      knob.style.transform = "";
    };
    zone.addEventListener("pointerup", end);
    zone.addEventListener("pointercancel", end);

    const hold = (id, prop) => {
      const el = document.getElementById(id);
      const on = (e) => {
        this.#gesture();
        try { el.setPointerCapture(e.pointerId); } catch {}
        this[prop] = true;
        el.classList.add("on");
      };
      const off = () => { this[prop] = false; el.classList.remove("on"); };
      el.addEventListener("pointerdown", on);
      el.addEventListener("pointerup", off);
      el.addEventListener("pointercancel", off);
      el.addEventListener("contextmenu", (e) => e.preventDefault());
    };
    hold("gas", "gasHeld");
    hold("brake", "brakeHeld");
  }

  #gesture() {
    if (this.firstGesture) { this.firstGesture(); this.firstGesture = null; }
  }

  /** Telefon eğimiyle direksiyon (iOS'ta izin ister; dokunuş içinde çağrılmalı). */
  async enableTilt() {
    const DOE = window.DeviceOrientationEvent;
    if (!DOE) return false;
    if (typeof DOE.requestPermission === "function") {
      try {
        if ((await DOE.requestPermission()) !== "granted") return false;
      } catch {
        return false;
      }
    }
    this.tilt = { beta0: null, value: 0 };
    addEventListener("deviceorientation", (e) => {
      if (!this.tilt || e.beta == null) return;
      // Yatay tutuşta direksiyon dönüşü beta'yı değiştirir; yön ekran açısına bağlı.
      const ang = screen.orientation?.angle ?? window.orientation ?? 90;
      const sign = ang === 270 || ang === -90 ? 1 : -1;
      if (this.tilt.beta0 === null) this.tilt.beta0 = e.beta;
      const d = e.beta - this.tilt.beta0;
      this.tilt.value = Math.max(-1, Math.min(1, (sign * d) / 22));
    });
    return true;
  }

  recenterTilt() {
    if (this.tilt) this.tilt.beta0 = null;
  }

  update(dt) {
    const k = this.keys;
    const left = k.has("ArrowLeft") || k.has("KeyA");
    const right = k.has("ArrowRight") || k.has("KeyD");
    const kbSteer = (left ? 1 : 0) - (right ? 1 : 0);
    // Klavye direksiyonu yumuşak gelir/gider; dokunmatik doğrudan.
    const target = this.touchSteer ? this.touchSteerValue : kbSteer || (this.tilt ? this.tilt.value : 0);
    const rate = this.touchSteer ? 14 : 5;
    this.steer += (target - this.steer) * Math.min(1, rate * dt);
    this.gas = (this.gasHeld || k.has("ArrowUp") || k.has("KeyW")) ? 1 : 0;
    this.brake = (this.brakeHeld || k.has("ArrowDown") || k.has("KeyS") || k.has("Space")) ? 1 : 0;
  }
}
