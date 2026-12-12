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

  /** Egzoz patlaması: sert gürültü darbesi + alçak "pat" */
  backfire() {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 700 + Math.random() * 500;
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    s.connect(bp).connect(g).connect(this.bus);
    s.start(t, Math.random() * 1.5);
    s.stop(t + 0.12);
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.1);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.7, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(og).connect(this.bus);
    o.start(t);
    o.stop(t + 0.14);
  }

  /** Lastik cıyaklaması (level 0..1) ve kazada metal sürtünmesi (scrape 0..1); her karede */
  skid(level, scrape = 0) {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    if (!this.skidG) {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = 1900;
      f.Q.value = 6;
      this.skidG = ctx.createGain();
      this.skidG.gain.value = 0;
      src.connect(f).connect(this.skidG).connect(this.bus);
      const f2 = ctx.createBiquadFilter();
      f2.type = "highpass";
      f2.frequency.value = 3000;
      this.scrapeG = ctx.createGain();
      this.scrapeG.gain.value = 0;
      src.connect(f2).connect(this.scrapeG).connect(this.bus);
      src.start();
      this.skidF = f;
    }
    this.skidG.gain.setTargetAtTime(level * 0.18, t, 0.05);
    this.skidF.frequency.setTargetAtTime(1600 + level * 700, t, 0.1);
    this.scrapeG.gain.setTargetAtTime(scrape * 0.22, t, 0.05);
  }

  /** Hayvan sesleri: cat (miyav), dog (hav), sheep (mee), duck (vak), pigeon (gurk), wings (kanat çırpma) */
  animal(kind, d = 0) {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const vol = Math.min(1, 9 / (4 + d)) * ({ dog: 0.32, wings: 0.25 }[kind] ?? 0.22);
    if (vol < 0.01) return;
    const out = ctx.createGain();
    out.gain.value = vol;
    out.connect(this.bus);
    const formants = (pairs, q = 8) => pairs.map(([f, a]) => {
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = f;
      bp.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = a * 3;
      bp.connect(g).connect(out);
      return bp;
    });
    const tone = (type, f0, f1, s, dur, peak, dests, f2) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0, s);
      if (f2) {
        o.frequency.linearRampToValueAtTime(f1, s + dur * 0.4);
        o.frequency.linearRampToValueAtTime(f2, s + dur);
      } else o.frequency.exponentialRampToValueAtTime(f1, s + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(peak, s + Math.min(0.05, dur * 0.2));
      g.gain.setValueAtTime(peak, s + dur * 0.7);
      g.gain.linearRampToValueAtTime(0, s + dur);
      o.connect(g);
      for (const x of dests) g.connect(x);
      o.start(s);
      o.stop(s + dur + 0.02);
      return o;
    };
    const noise = (s, dur, f, q, peak) => {
      const n = ctx.createBufferSource();
      n.buffer = this.noise;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = f;
      bp.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(peak, s);
      g.gain.exponentialRampToValueAtTime(0.001, s + dur);
      n.connect(bp).connect(g).connect(out);
      n.start(s, Math.random() * 1.5);
      n.stop(s + dur + 0.02);
    };
    if (kind === "cat") {
      // "mi-yav": ünlü i'den a'ya kayan formantlar, perde yükselip düşer
      const fs = formants([[800, 1], [1900, 0.5], [2900, 0.2]], 6);
      const p = 520 + Math.random() * 140;
      tone("sawtooth", p * 0.8, p * 1.35, t, 0.55, 0.5, fs, p * 0.9);
      fs[0].frequency.setValueAtTime(450, t);
      fs[0].frequency.linearRampToValueAtTime(900, t + 0.3);
    } else if (kind === "dog") {
      for (let i = 0; i < 2; i++) {
        const s = t + i * 0.22;
        const fs = formants([[550, 1], [1300, 0.5]], 4);
        tone("square", 260 + Math.random() * 40, 150, s, 0.13, 0.7, fs);
        noise(s, 0.1, 900, 1.5, 0.5);
      }
    } else if (kind === "sheep") {
      // "mee": titrek (vibrato) e ünlüsü
      const fs = formants([[480, 1], [2000, 0.45], [2700, 0.2]], 7);
      const o = tone("sawtooth", 330 + Math.random() * 60, 300, t, 0.8, 0.5, fs);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 8;
      const lg = ctx.createGain();
      lg.gain.value = 28;
      lfo.connect(lg).connect(o.frequency);
      lfo.start(t);
      lfo.stop(t + 0.85);
    } else if (kind === "duck") {
      for (let i = 0; i < 2; i++) {
        const fs = formants([[1100, 1], [2400, 0.4]], 5);
        tone("square", 300, 240, t + i * 0.2, 0.14, 0.6, fs);
      }
    } else if (kind === "pigeon") {
      const fs = formants([[350, 1]], 3);
      tone("sine", 330, 280, t, 0.28, 0.8, fs);
      tone("sine", 300, 250, t + 0.32, 0.38, 0.7, fs);
    } else if (kind === "wings") {
      for (let i = 0; i < 7; i++) noise(t + i * 0.06 + Math.random() * 0.02, 0.05, 2200, 0.8, 0.6);
    }
  }

  /** Kara Panter hırlaması: alçak, titrek büyük kedi homurtusu */
  panther(d = 0) {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const vol = Math.min(1, 14 / (5 + d)) * 0.28;
    if (vol < 0.01) return;
    const out = ctx.createGain();
    out.gain.value = vol;
    out.connect(this.bus);
    // Derin testere + gırtlak titremesi (FM + AM)
    const dur = 0.65;
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(86 + Math.random() * 12, t);
    o.frequency.exponentialRampToValueAtTime(56, t + dur);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 26;
    const fm = ctx.createGain();
    fm.gain.value = 14;
    lfo.connect(fm).connect(o.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.8, t + 0.08);
    g.gain.setValueAtTime(0.7, t + dur * 0.6);
    g.gain.linearRampToValueAtTime(0, t + dur);
    for (const [f, q, a] of [[240, 3, 1.4], [620, 4, 0.7]]) {
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = f;
      bp.Q.value = q;
      const fg = ctx.createGain();
      fg.gain.value = a;
      o.connect(g).connect(bp).connect(fg).connect(out);
    }
    // Nefesli gürültü katmanı
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    const nbp = ctx.createBiquadFilter();
    nbp.type = "bandpass";
    nbp.frequency.value = 460;
    nbp.Q.value = 1.8;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(0.35, t + 0.08);
    ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(nbp).connect(ng).connect(out);
    o.start(t); lfo.start(t); n.start(t, Math.random());
    o.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02); n.stop(t + dur + 0.02);
  }
}
