// Ses efektleri: hepsi WebAudio ile sentezlenir (dosya yok).
// Yıkama köpüğü/suyu, araç kornası, maganda arabalarının bası, "Lülülü".
// Motor sesinden ayrı bir veri yolunda çalar; yıkamada motor susunca bunlar sürer.

export class Sfx {
  constructor(engine) {
    this.engine = engine; // EngineSound: aynı AudioContext
    this.ready = false;
  }

  #init() {
    if (this.ready) return !!this.ctx;
    const ctx = this.engine.ctx;
    if (!ctx) return false;
    this.ctx = ctx;
    this.bus = ctx.createGain();
    this.bus.gain.value = 0.8;
    this.bus.connect(ctx.destination);
    this.noise = this.engine.noiseBuf;
    // Yıkama: sürekli gürültü, iki filtre yolu (köpük tıslaması, su şırıltısı)
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    this.foamF = ctx.createBiquadFilter();
    this.foamF.type = "bandpass";
    this.foamF.frequency.value = 3800;
    this.foamF.Q.value = 0.8;
    this.foamG = ctx.createGain();
    this.foamG.gain.value = 0;
    // köpük kabarcıkları: genliği hızlı titreten LFO
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 17;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 0.35;
    const foamAM = ctx.createGain();
    foamAM.gain.value = 0.65;
    lfo.connect(lfoG).connect(foamAM.gain);
    lfo.start();
    src.connect(this.foamF).connect(foamAM).connect(this.foamG).connect(this.bus);
    this.waterLP = ctx.createBiquadFilter();
    this.waterLP.type = "lowpass";
    this.waterLP.frequency.value = 2400;
    const waterHP = ctx.createBiquadFilter();
    waterHP.type = "highpass";
    waterHP.frequency.value = 260;
    this.waterG = ctx.createGain();
    this.waterG.gain.value = 0;
    src.connect(waterHP).connect(this.waterLP).connect(this.waterG).connect(this.bus);
    src.start();
    // Maganda bası: dörtlük vuruş + alt bas, uzaklığa göre kısılır
    this.bassG = ctx.createGain();
    this.bassG.gain.value = 0;
    const bassLP = ctx.createBiquadFilter();
    bassLP.type = "lowpass";
    bassLP.frequency.value = 160;
    this.bassG.connect(bassLP).connect(this.bus);
    this.nextBeat = 0;
    this.beat = 0;
    this.ready = true;
    return true;
  }

  /** Yıkama sesi: tool "foam" | "water", on: sıkılıyor mu, hit: isabet (0..1) */
  wash(tool, on, hit = 0) {
    if (!this.#init()) return;
    const t = this.ctx.currentTime;
    const f = on && tool === "foam" ? 0.22 : 0;
    const w = on && tool === "water" ? 0.3 + hit * 0.15 : 0;
    this.foamG.gain.setTargetAtTime(f, t, 0.05);
    this.waterG.gain.setTargetAtTime(w, t, 0.05);
    // isabet ederken su daha "dolu" (alçak) çıkar
    this.waterLP.frequency.setTargetAtTime(hit > 0 ? 1500 : 2600, t, 0.1);
  }

  /** Korna: d metre uzaktan; maganda: daha uzun ve çift */
  horn(d = 0, { maganda = false, player = false } = {}) {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const vol = Math.min(1, 12 / (6 + d)) * (player ? 0.32 : 0.22);
    if (vol < 0.01) return;
    const pulses = maganda ? [[0, 0.16], [0.22, 0.5]] : player ? [[0, 0.45]] : [[0, 0.3]];
    const base = player ? 420 : 380 + Math.random() * 90;
    for (const [s0, dur] of pulses) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t + s0);
      g.gain.linearRampToValueAtTime(vol, t + s0 + 0.015);
      g.gain.setValueAtTime(vol, t + s0 + dur - 0.03);
      g.gain.linearRampToValueAtTime(0, t + s0 + dur);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1800;
      g.connect(lp).connect(this.bus);
      for (const k of [1, 1.26]) {
        const o = ctx.createOscillator();
        o.type = "square";
        o.frequency.value = base * k;
        o.connect(g);
        o.start(t + s0);
        o.stop(t + s0 + dur + 0.02);
      }
    }
  }

  /** En yakın maganda arabasına uzaklık (m; Infinity = yok); her karede çağrılır */
  bass(d) {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const vol = d < 70 ? Math.min(0.5, 10 / (d + 8)) : 0;
    this.bassG.gain.setTargetAtTime(vol, t, 0.2);
    if (vol <= 0.005) return;
    // 128 vuruş/dk: kick + "wub" bas, önden birkaç vuruş planla
    const spb = 60 / 128;
    if (this.nextBeat < t) this.nextBeat = t + 0.05;
    while (this.nextBeat < t + 0.3) {
      const b = this.nextBeat;
      const k = ctx.createOscillator();
      const kg = ctx.createGain();
      k.frequency.setValueAtTime(110, b);
      k.frequency.exponentialRampToValueAtTime(40, b + 0.12);
      kg.gain.setValueAtTime(1, b);
      kg.gain.exponentialRampToValueAtTime(0.001, b + 0.25);
      k.connect(kg).connect(this.bassG);
      k.start(b);
      k.stop(b + 0.3);
      if (this.beat % 2 === 1) {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = [55, 55, 65.4, 49][(this.beat >> 1) % 4];
        const og = ctx.createGain();
        og.gain.setValueAtTime(0.5, b);
        og.gain.exponentialRampToValueAtTime(0.001, b + spb * 0.9);
        o.connect(og).connect(this.bassG);
        o.start(b);
        o.stop(b + spb);
      }
      this.beat++;
      this.nextBeat += spb;
    }
  }

  /** "Lülülü": yuvarlak "ü" ünlüsüne yakın formantlarla üç hece, cıvıl cıvıl */
  lululu(d = 0) {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const vol = Math.min(1, 10 / (4 + d)) * 0.3;
    if (vol < 0.01) return;
    const out = ctx.createGain();
    out.gain.value = vol;
    out.connect(this.bus);
    // "ü": F1 ~ 300 Hz, F2 ~ 1650 Hz, F3 ~ 2200 Hz
    const fs = [[300, 1], [1650, 0.55], [2250, 0.25]].map(([f, a]) => {
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = f;
      bp.Q.value = 9;
      const g = ctx.createGain();
      g.gain.value = a * 3;
      bp.connect(g).connect(out);
      return bp;
    });
    const n = 3 + (Math.random() < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const s = t + i * 0.17;
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      const p = 520 + i * 40 + Math.random() * 30;
      o.frequency.setValueAtTime(p * 0.92, s);
      o.frequency.linearRampToValueAtTime(p * 1.08, s + 0.07);
      o.frequency.linearRampToValueAtTime(p, s + 0.14);
      const g = ctx.createGain();
      // "l" başlangıcı: yumuşak giriş, sonra ünlü
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(0.6, s + 0.035);
      g.gain.setValueAtTime(0.6, s + 0.1);
      g.gain.linearRampToValueAtTime(0, s + 0.15);
      o.connect(g);
      for (const bp of fs) g.connect(bp);
      o.start(s);
      o.stop(s + 0.16);
    }
  }

  /** Kısa insan sesi yerine "mırıltı": konuşma balonuna eşlik eden hece dizisi */
  chatter(d = 0, high = false) {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const vol = Math.min(1, 8 / (4 + d)) * 0.12;
    if (vol < 0.01) return;
    const out = ctx.createGain();
    out.gain.value = vol;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = high ? 1100 : 700;
    bp.Q.value = 2;
    out.connect(this.bus);
    bp.connect(out);
    for (let i = 0; i < 5; i++) {
      const s = t + i * 0.09;
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = (high ? 240 : 130) * (0.9 + Math.random() * 0.3);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(1, s + 0.02);
      g.gain.linearRampToValueAtTime(0, s + 0.08);
      o.connect(g).connect(bp);
      o.start(s);
      o.stop(s + 0.09);
    }
  }
}
