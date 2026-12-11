// V-twin motor sesi, WebAudio ile sentezlenir (dosya yok).
// Düzensiz ateşleme (V-twin "patates" sesi): iki darbe yakın, sonra boşluk.

export class EngineSound {
  constructor() {
    this.ctx = null;
  }

  start() {
    if (this.ctx) return;
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    // Bir devirlik dalga: 0 ve 315 derecede iki ateşleme darbesi.
    const len = 2048;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const ph = i / len;
      const pulse = (c) => Math.exp(-((ph - c) ** 2) / 0.0025);
      d[i] = pulse(0.12) * 0.9 + pulse(0.12 + 315 / 720) * 0.75 - 0.25 + (Math.random() - 0.5) * 0.08;
    }
    this.src = ctx.createBufferSource();
    this.src.buffer = buf;
    this.src.loop = true;
    this.lp = ctx.createBiquadFilter();
    this.lp.type = "lowpass";
    this.lp.Q.value = 3;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.src.connect(this.lp).connect(this.gain).connect(ctx.destination);
    this.src.start();
    this.baseRate = ctx.sampleRate / len; // 1 devir/sn'lik oynatma hızı
  }

  /** rpm: dakikadaki devir, load: 0..1 gaz */
  update(rpm, load) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Bir dalga = iki devir (dört zamanlı); oynatma hızı devir/2 Hz.
    const cyclesPerSec = rpm / 60 / 2;
    this.src.playbackRate.setTargetAtTime(cyclesPerSec / this.baseRate, t, 0.05);
    this.lp.frequency.setTargetAtTime(500 + load * 1600 + rpm * 0.15, t, 0.08);
    this.gain.gain.setTargetAtTime(0.16 + load * 0.14, t, 0.1);
  }
}
