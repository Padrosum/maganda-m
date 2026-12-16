// Adrian Padros, Ablası için canını bile verir.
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
    // Yağmur ambiansı: sürekli yumuşak bant geçiren gürültü
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = this.noise;
    rainSrc.loop = true;
    this.rainLP = ctx.createBiquadFilter();
    this.rainLP.type = "lowpass";
    this.rainLP.frequency.value = 1850;
    const rainHP = ctx.createBiquadFilter();
    rainHP.type = "highpass";
    rainHP.frequency.value = 420;
    this.rainG = ctx.createGain();
    this.rainG.gain.value = 0;
    rainSrc.connect(rainHP).connect(this.rainLP).connect(this.rainG).connect(this.bus);
    rainSrc.start();
    // Miting kalabalığı: sürekli uğultu (bant geçiren gürültü + yavaş dalgalanma), uzaklığa göre
    const crowdSrc = ctx.createBufferSource();
    crowdSrc.buffer = this.noise;
    crowdSrc.loop = true;
    const crowdBP = ctx.createBiquadFilter();
    crowdBP.type = "bandpass";
    crowdBP.frequency.value = 720;
    crowdBP.Q.value = 0.9;
    const crowdAM = ctx.createGain();
    crowdAM.gain.value = 0.7;
    const crowdLfo = ctx.createOscillator();
    crowdLfo.frequency.value = 0.9;
    const crowdLfoG = ctx.createGain();
    crowdLfoG.gain.value = 0.3;
    crowdLfo.connect(crowdLfoG).connect(crowdAM.gain);
    crowdLfo.start();
    this.crowdG = ctx.createGain();
    this.crowdG.gain.value = 0;
    crowdSrc.connect(crowdBP).connect(crowdAM).connect(this.crowdG).connect(this.bus);
    crowdSrc.start();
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

  /** 112 sireni: iki ton arasında yükselip alçalan "wail". d = uzaklık (m; Infinity = sus),
   *  rate > 1 hızlı "yelp" (yaklaşırken). Her karede çağrılır. */
  siren(d, rate = 1) {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const vol = d < 260 ? Math.min(0.28, 9 / (d + 14)) : 0;
    if (!this.sirenG) {
      if (vol <= 0.002) return;
      this.sirenG = ctx.createGain();
      this.sirenG.gain.value = 0;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 2600;
      this.sirenG.connect(lp).connect(this.bus);
      this.sirenO = ctx.createOscillator();
      this.sirenO.type = "sawtooth";
      this.sirenO.frequency.value = 700;
      const o2 = ctx.createOscillator();
      o2.type = "square";
      const g2 = ctx.createGain();
      g2.gain.value = 0.35;
      o2.frequency.value = 700;
      this.sirenO2 = o2;
      this.sirenO.connect(this.sirenG);
      o2.connect(g2).connect(this.sirenG);
      this.sirenO.start();
      o2.start();
      this.sirenPh = 0;
      this.sirenT = t;
    }
    this.sirenG.gain.setTargetAtTime(vol, t, 0.15);
    if (vol <= 0.002) return;
    const dt = Math.min(0.1, t - this.sirenT);
    this.sirenT = t;
    this.sirenPh += dt * (rate > 1 ? 3.2 : 0.42);
    const s = 0.5 - 0.5 * Math.cos(this.sirenPh * 2 * Math.PI);
    const f = 640 + s * 760;
    this.sirenO.frequency.setTargetAtTime(f, t, 0.03);
    this.sirenO2.frequency.setTargetAtTime(f * 1.005, t, 0.03);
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
    const vol = Math.min(1, 9 / (4 + d)) * ({ dog: 0.32, wings: 0.25, rooster: 0.3, purr: 0.3 }[kind] ?? 0.22);
    const v = Math.random(); // aynı tür, farklı ses: her seferinde başka bir çeşit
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
      // "mi-yav": ünlü i'den a'ya kayan formantlar, perde yükselip düşer.
      // Çeşitler: kısa yavru miyavı, uzun miyav, iki heceli "miyav miyav"
      const n = v < 0.3 ? 2 : 1, kitten = v > 0.75;
      for (let i = 0; i < n; i++) {
        const s = t + i * 0.42;
        const fs = formants([[800, 1], [1900, 0.5], [2900, 0.2]], 6);
        const p = (kitten ? 780 : 520) + Math.random() * 140;
        const dur = kitten ? 0.3 : n > 1 ? 0.34 : 0.55 + Math.random() * 0.35;
        tone("sawtooth", p * 0.8, p * 1.35, s, dur, 0.5, fs, p * 0.9);
        fs[0].frequency.setValueAtTime(450, s);
        fs[0].frequency.linearRampToValueAtTime(900, s + dur * 0.55);
      }
    } else if (kind === "hiss") {
      // tıslama: geniş bant gürültü, ardından kısa "pıh"
      noise(t, 0.5, 4200, 0.6, 0.9);
      noise(t + 0.52, 0.08, 1400, 1.2, 0.8);
    } else if (kind === "purr") {
      // mırlama: 26 Hz'de titreyen alçak gürültü
      const n = ctx.createBufferSource();
      n.buffer = this.noise;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 220;
      const am = ctx.createGain();
      am.gain.value = 0;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 24 + Math.random() * 4;
      const lg = ctx.createGain();
      lg.gain.value = 1.2;
      lfo.connect(lg).connect(am.gain);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(1.6, t + 0.2);
      env.gain.setValueAtTime(1.6, t + 1.4);
      env.gain.linearRampToValueAtTime(0, t + 1.8);
      n.connect(lp).connect(am).connect(env).connect(out);
      n.start(t, Math.random());
      lfo.start(t);
      n.stop(t + 1.85);
      lfo.stop(t + 1.85);
    } else if (kind === "dog") {
      if (v < 0.25) {
        // uluma: uzun, yükselip inen
        const fs = formants([[700, 1], [1200, 0.4]], 5);
        tone("sawtooth", 420, 560, t, 1.3, 0.5, fs, 380);
      } else if (v < 0.45) {
        // hırlama + tek havlama
        noise(t, 0.6, 180, 2, 0.9);
        const fs = formants([[550, 1], [1300, 0.5]], 4);
        tone("square", 240, 140, t + 0.62, 0.15, 0.7, fs);
      } else {
        const n = 2 + (v > 0.8 ? 1 : 0);
        for (let i = 0; i < n; i++) {
          const s = t + i * 0.22;
          const fs = formants([[550, 1], [1300, 0.5]], 4);
          tone("square", 260 + Math.random() * 40, 150, s, 0.13, 0.7, fs);
          noise(s, 0.1, 900, 1.5, 0.5);
        }
      }
    } else if (kind === "hen") {
      // gıt gıt gıdaak: kısa tıkırtılar, sonra uzun yüksek hece
      const fs = formants([[1300, 1], [2600, 0.4]], 6);
      const n = 2 + Math.floor(v * 3);
      for (let i = 0; i < n; i++) tone("square", 620, 520, t + i * 0.14, 0.07, 0.5, fs);
      tone("sawtooth", 700, 980, t + n * 0.14 + 0.05, 0.4, 0.5, fs, 760);
    } else if (kind === "rooster") {
      // ü-ürü-üüü: dört hece, sonuncusu uzun
      const fs = formants([[900, 1], [2200, 0.5]], 6);
      const notes = [[500, 0.18], [640, 0.16], [700, 0.18], [760, 0.85]];
      let s = t;
      for (const [f, dur] of notes) { tone("sawtooth", f, f * 0.92, s, dur, 0.55, fs, f * 1.05); s += dur + 0.03; }
    } else if (kind === "goat") {
      // keçi: koyundan tiz ve hızlı titreşen "meehehe"
      const fs = formants([[600, 1], [2200, 0.5]], 7);
      const o = tone("sawtooth", 520 + Math.random() * 80, 460, t, 0.7, 0.5, fs);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 14;
      const lg = ctx.createGain();
      lg.gain.value = 60;
      lfo.connect(lg).connect(o.frequency);
      lfo.start(t);
      lfo.stop(t + 0.75);
    } else if (kind === "sheep") {
      // "mee": titrek (vibrato) e ünlüsü
      const fs = formants([[480, 1], [2000, 0.45], [2700, 0.2]], 7);
      const lamb = v > 0.7; // kuzu: daha tiz, kısa
      const o = tone("sawtooth", (lamb ? 470 : 330) + Math.random() * 60, lamb ? 430 : 300, t, lamb ? 0.5 : 0.8, 0.5, fs);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 8;
      const lg = ctx.createGain();
      lg.gain.value = 28;
      lfo.connect(lg).connect(o.frequency);
      lfo.start(t);
      lfo.stop(t + 0.85);
    } else if (kind === "duck") {
      const n = v < 0.3 ? 1 : v < 0.8 ? 2 : 4;
      for (let i = 0; i < n; i++) {
        const fs = formants([[1100, 1], [2400, 0.4]], 5);
        tone("square", 300 + (i % 2) * 20, 240, t + i * (n > 2 ? 0.13 : 0.2), 0.12, 0.6, fs);
      }
    } else if (kind === "pigeon") {
      const fs = formants([[350, 1]], 3);
      tone("sine", 330, 280, t, 0.28, 0.8, fs);
      tone("sine", 300, 250, t + 0.32, 0.38, 0.7, fs);
    } else if (kind === "wings") {
      for (let i = 0; i < 7; i++) noise(t + i * 0.06 + Math.random() * 0.02, 0.05, 2200, 0.8, 0.6);
    }
  }

  /** Araba kazası: sac ezilmesi (alçak gürültü), metal çınlaması, cam kırılması */
  carCrash(strength = 1) {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.value = Math.min(1, 0.35 + strength * 0.4);
    out.connect(this.bus);
    const burst = (s, dur, type, f, q, peak) => {
      const n = ctx.createBufferSource();
      n.buffer = this.noise;
      const bf = ctx.createBiquadFilter();
      bf.type = type;
      bf.frequency.value = f;
      bf.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(peak, s);
      g.gain.exponentialRampToValueAtTime(0.001, s + dur);
      n.connect(bf).connect(g).connect(out);
      n.start(s, Math.random() * 1.5);
      n.stop(s + dur + 0.02);
    };
    burst(t, 0.45, "lowpass", 260, 0.7, 1.4); // gümm
    burst(t + 0.02, 0.3, "bandpass", 900, 1.2, 0.9); // sac
    for (const f of [430, 610, 1170]) { // metal çınlaması
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = f * (0.95 + Math.random() * 0.1);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.12, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      o.connect(g).connect(out);
      o.start(t + 0.02);
      o.stop(t + 0.95);
    }
    if (strength > 0.6) for (let i = 0; i < 9; i++) burst(t + 0.05 + Math.random() * 0.35, 0.08, "highpass", 5000 + Math.random() * 3000, 1, 0.5); // cam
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

  /** Yağmur hışırtısı: intensity 0..1 */
  rain(intensity = 0) {
    if (!this.ready && intensity < 0.03) return;
    if (!this.#init()) return;
    const t = this.ctx.currentTime;
    const g = Math.max(0, Math.min(1, intensity)) * 0.16;
    this.rainG.gain.setTargetAtTime(g, t, 0.25);
    this.rainLP.frequency.setTargetAtTime(1250 + intensity * 1450, t, 0.3);
  }

  /** Uzak gök gürültüsü: fırtınada şimşek sonrası derin gürleme */
  thunder() {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime + 0.25 + Math.random() * 0.6;
    const dur = 2.6 + Math.random() * 1.4;
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    n.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(160, t);
    lp.frequency.exponentialRampToValueAtTime(48, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.42, t + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(lp).connect(g).connect(this.bus);
    n.start(t, Math.random());
    n.stop(t + dur + 0.05);
  }

  /** Miting kalabalığı coşkusu ve megafon/alkış tepkisi */
  /** Miting uğultusu: d metre uzaklık, hype 0..1 (tezahürat anı) */
  rallyCrowd(d = 1e9, hype = 0) {
    if (!this.ready && d > 140) return;
    if (!this.#init()) return;
    const t = this.ctx.currentTime;
    const g = d > 140 ? 0 : Math.min(1, 30 / (6 + d)) * (0.2 + 0.16 * hype);
    this.crowdG.gain.setTargetAtTime(g, t, 0.35);
  }

  /** Başkan'ın hoparlörden konuşması: megafon tınılı hece dizisi + yankı */
  megaphone(d = 0) {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const vol = Math.min(1, 40 / (10 + d)) * 0.3;
    if (vol < 0.01) return;
    const dur = 1.5;
    const out = ctx.createGain();
    out.gain.value = vol;
    out.connect(this.bus);
    const echo = ctx.createDelay(0.5);
    echo.delayTime.value = 0.19;
    const fb = ctx.createGain();
    fb.gain.value = 0.38;
    echo.connect(fb).connect(echo);
    echo.connect(out);
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    for (let i = 0; i <= 8; i++) o.frequency.setValueAtTime(150 + Math.random() * 70, t + (i * dur) / 8);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1300;
    bp.Q.value = 2.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    for (let i = 0; i < 9; i++) {
      const st = t + i * 0.16 + Math.random() * 0.03;
      g.gain.linearRampToValueAtTime(0.9, st + 0.03);
      g.gain.linearRampToValueAtTime(0.15, st + 0.13);
    }
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(bp).connect(g);
    g.connect(out);
    g.connect(echo);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  rallyCheer(d = 0) {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const vol = Math.min(1, 40 / (10 + d)) * 0.42;
    if (vol < 0.01) return;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.001, t);
    out.gain.linearRampToValueAtTime(vol, t + 0.08);
    out.gain.setValueAtTime(vol, t + 0.9);
    out.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
    out.connect(this.bus);

    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(850, t);
    bp.frequency.linearRampToValueAtTime(1400, t + 0.35);
    bp.Q.value = 1.6;
    n.connect(bp).connect(out);
    n.start(t, Math.random());
    n.stop(t + 1.85);
    // alkış: hızlı, düzensiz tık tık (yüksek geçiren gürültü patlamaları)
    const c = ctx.createBufferSource();
    c.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 2600;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0, t);
    for (let k = 0; k < 26; k++) {
      const st = t + 0.05 + k * 0.06 + Math.random() * 0.03;
      cg.gain.setValueAtTime(0.9, st);
      cg.gain.exponentialRampToValueAtTime(0.05, st + 0.035);
    }
    c.connect(hp).connect(cg).connect(out);
    c.start(t, Math.random());
    c.stop(t + 1.8);
    // ıslık
    const w = ctx.createOscillator(), wg = ctx.createGain();
    w.type = "sine";
    w.frequency.setValueAtTime(1900, t + 0.2);
    w.frequency.linearRampToValueAtTime(2600, t + 0.45);
    w.frequency.linearRampToValueAtTime(2100, t + 0.7);
    wg.gain.setValueAtTime(0, t + 0.2);
    wg.gain.linearRampToValueAtTime(0.12, t + 0.25);
    wg.gain.linearRampToValueAtTime(0, t + 0.72);
    w.connect(wg).connect(out);
    w.start(t + 0.2);
    w.stop(t + 0.75);
  }

  /** Tekel alışverişi: kapak açılma + ferah yudum + kasa çanı */
  sip() {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    // Şişe kapağı "pıt"
    const pop = ctx.createOscillator(), pg = ctx.createGain();
    pop.type = "sine";
    pop.frequency.setValueAtTime(620, t);
    pop.frequency.exponentialRampToValueAtTime(1450, t + 0.045);
    pg.gain.setValueAtTime(0.001, t);
    pg.gain.linearRampToValueAtTime(0.22, t + 0.008);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    pop.connect(pg).connect(this.bus);
    pop.start(t); pop.stop(t + 0.08);
    // Kasa/çay bardağı çınlaması
    for (const [dt, f] of [[0.09, 988], [0.17, 1319]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "triangle";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.001, t + dt);
      g.gain.linearRampToValueAtTime(0.14, t + dt + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.24);
      o.connect(g).connect(this.bus);
      o.start(t + dt); o.stop(t + dt + 0.26);
    }
  }

  /** Maviş Döner: tezgâhta lavaş/döner cızırtısı + kasa çanı */
  sizzle() {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.7);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (Math.random() < 0.08 ? 1 : 0.35);
    const n = ctx.createBufferSource();
    n.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 4200;
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.68);
    n.connect(bp).connect(g).connect(this.bus);
    n.start(t);
    n.stop(t + 0.7);
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = "triangle";
    o.frequency.value = 1175;
    og.gain.setValueAtTime(0.001, t + 0.5);
    og.gain.linearRampToValueAtTime(0.12, t + 0.51);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
    o.connect(og).connect(this.bus);
    o.start(t + 0.5);
    o.stop(t + 0.82);
  }

  /** Kurye / Tepe Tırmanışı görevi: başlangıç veya başarı akoru */
  mission(done = false) {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const notes = done ? [523.25, 659.25, 783.99, 1046.5] : [440, 587.33];
    notes.forEach((f, i) => {
      const st = t + i * 0.075, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = done ? "triangle" : "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(done ? 0.16 : 0.14, st + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, st + (done ? 0.36 : 0.2));
      o.connect(g).connect(this.bus);
      o.start(st); o.stop(st + (done ? 0.38 : 0.22));
    });
  }

  /** Para yetersiz / reddedilme uyarısı */
  nope() {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    for (const [dt, f] of [[0, 220], [0.09, 175]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sawtooth";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.001, t + dt);
      g.gain.linearRampToValueAtTime(0.09, t + dt + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.12);
      o.connect(g).connect(this.bus);
      o.start(t + dt); o.stop(t + dt + 0.14);
    }
  }

  /** EDS hız kamerası deklanşör + flaş tınısı */
  cameraFlash() {
    if (!this.#init()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    // Kısa deklanşör tıkı (filtreli gürültü)
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass"; hp.frequency.value = 2400;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, t);
    ng.gain.linearRampToValueAtTime(0.26, t + 0.004);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    n.connect(hp).connect(ng).connect(this.bus);
    n.start(t, Math.random()); n.stop(t + 0.05);
    // İnce yüksek flaş onayı
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(1480, t + 0.03);
    o.frequency.exponentialRampToValueAtTime(1960, t + 0.14);
    og.gain.setValueAtTime(0.001, t + 0.03);
    og.gain.linearRampToValueAtTime(0.11, t + 0.045);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(og).connect(this.bus);
    o.start(t + 0.03); o.stop(t + 0.24);
  }
}
