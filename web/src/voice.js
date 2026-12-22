// Seslendirme: önceden üretilmiş gerçek Türkçe ses klipleri
// (kadın: Asya / EMA Lightning, erkek: tr-TR-AhmetNeural).
// Klipler web/assets/voices/ altında; listede olmayan dinamik metinlerde
// tarayıcının Web Speech API'sine düşer. Aynı anda tek replik çalar;
// önemli replikler (ara sahne, kaza, polis) öncekini keser.
// Adrian Padros, Ablası için canını bile verir.

const BASE_URL = "./assets/voices/";
const MANIFEST_URL = BASE_URL + "manifest.json?v=20261222";

const synth = typeof speechSynthesis !== "undefined" ? speechSynthesis : null;
let ttsVoices = [];
function pickTts() {
  if (!synth) return;
  ttsVoices = synth.getVoices().filter((v) => /^tr(-|_|$)/i.test(v.lang));
}
pickTts();
synth?.addEventListener?.("voiceschanged", pickTts);

let manifest = null;
let manifestLoading = null;
let audioCtx = null;
let currentSrc = null;
let currentEl = null;
let playGen = 0;
let busyUntil = 0;

const bufCache = new Map();
const bufPending = new Map();
const stats = { clips: 0, played: 0, last: null, source: "none" };

function norm(t) {
  return String(t || "").replace(/\s+/g, " ").trim();
}

function loadManifest() {
  if (manifest) return Promise.resolve(manifest);
  if (!manifestLoading) {
    manifestLoading = fetch(MANIFEST_URL)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j && j.clips) {
          manifest = j;
          stats.clips = Object.keys(j.clips).length;
        }
        return manifest;
      })
      .catch(() => null);
  }
  return manifestLoading;
}
// Arka planda hemen başlat (oyun yüklemesini bloklamaz)
if (typeof fetch === "function") loadManifest();

/** EngineSound AudioContext'ini bağla: iOS/Android ve masaüstünde tek ses yolu */
export function attachVoiceContext(ctx) {
  if (ctx) audioCtx = ctx;
}

function resolveClip(text, female, role) {
  const clips = manifest?.clips;
  if (!clips) return null;
  const t = norm(text);
  const g = female ? "f" : "m";
  const other = female ? "m" : "f";
  if (role && clips[`${g}|${role}|${t}`]) return clips[`${g}|${role}|${t}`];
  if (clips[`${g}||${t}`]) return clips[`${g}||${t}`];
  if (role && clips[`${other}|${role}|${t}`]) return clips[`${other}|${role}|${t}`];
  if (clips[`${other}||${t}`]) return clips[`${other}||${t}`];
  return null;
}

function stopCurrent() {
  if (currentSrc) {
    try { currentSrc.stop(); } catch {}
    try { currentSrc.disconnect(); } catch {}
    currentSrc = null;
  }
  if (currentEl) {
    try { currentEl.pause(); currentEl.currentTime = 0; } catch {}
    currentEl = null;
  }
  synth?.cancel();
}

function decodeClip(ctx, file) {
  if (bufCache.has(file)) return Promise.resolve(bufCache.get(file));
  if (bufPending.has(file)) return bufPending.get(file);
  const p = fetch(BASE_URL + file)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((ab) => (ab && ctx.state !== "closed" ? ctx.decodeAudioData(ab) : null))
    .then((buf) => {
      if (buf) bufCache.set(file, buf);
      bufPending.delete(file);
      return buf;
    })
    .catch(() => {
      bufPending.delete(file);
      return null;
    });
  bufPending.set(file, p);
  return p;
}

function playViaElement(file, vol, rate, gen) {
  if (typeof Audio === "undefined") return;
  const el = new Audio(BASE_URL + file);
  el.volume = Math.max(0, Math.min(1, vol));
  el.playbackRate = Math.max(0.65, Math.min(1.6, rate));
  currentEl = el;
  el.onended = () => {
    if (currentEl === el) currentEl = null;
    if (gen === playGen) busyUntil = Math.min(busyUntil, performance.now() + 180);
  };
  el.play().catch(() => {
    if (currentEl === el) currentEl = null;
  });
}

function playClip(file, text, { vol, rate, female, role }) {
  const gen = ++playGen;
  const estMs = Math.max(1200, Math.min(7500, 750 + text.length * 62));
  busyUntil = performance.now() + estMs;
  stats.played++;
  stats.source = female ? "asya-ema" : "male-ahmet";
  stats.last = { file, text, female, role: role || "", vol: +vol.toFixed(2) };

  const ctx = audioCtx;
  if (ctx && ctx.state !== "closed") {
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const startBuf = (buf) => {
      if (!buf || gen !== playGen || document.hidden || ctx.state === "closed") return;
      if (ctx.state === "suspended") {
        // Kullanıcı etkileşimi henüz AudioContext'i açmadıysa <audio> dene
        playViaElement(file, vol, rate, gen);
        return;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = Math.max(0.65, Math.min(1.6, rate));
      const gain = ctx.createGain();
      gain.gain.value = Math.max(0, Math.min(1.15, vol));
      src.connect(gain).connect(ctx.destination);
      currentSrc = src;
      busyUntil = performance.now() + (buf.duration / src.playbackRate.value) * 1000 + 220;
      src.onended = () => {
        if (currentSrc === src) currentSrc = null;
      };
      try { src.start(); } catch {}
    };
    const cached = bufCache.get(file);
    if (cached) startBuf(cached);
    else decodeClip(ctx, file).then(startBuf);
    return true;
  }

  playViaElement(file, vol, rate, gen);
  return true;
}

function speakFallback(text, { female, vol, rate, pitch }) {
  if (!synth || !ttsVoices.length) return false;
  const u = new SpeechSynthesisUtterance(text);
  const fem = ttsVoices.find((v) => /female|kadın|filiz|yelda|seda|emel|zeynep/i.test(v.name));
  const male = ttsVoices.find((v) => /male|erkek|tolga|ahmet|cem/i.test(v.name) && !/female/i.test(v.name));
  u.voice = (female ? fem : male) || ttsVoices[0];
  u.lang = u.voice.lang;
  u.rate = rate;
  u.pitch = pitch ?? (female ? 1.2 : u.voice === male ? 1 : 0.65);
  u.volume = Math.max(0, Math.min(1, vol));
  synth.speak(u);
  busyUntil = performance.now() + 900 + text.length * 55;
  stats.played++;
  stats.source = "webspeech";
  stats.last = { file: null, text, female, role: "", vol: +vol.toFixed(2) };
  return true;
}

/**
 * text: söylenecek söz.
 * female: kadın sesi (Asya / EMA) mi yoksa erkek sesi mi.
 * d: dinleyiciye uzaklık (m), uzakta kısılır.
 * force: o anki repliği keser.
 * role: karakter profili ("elder", "adrian", "police", "tekel", "doner", "burger", "cigkofte", "roach").
 * Dönüş: seslendirme başlatıldıysa true.
 */
export function speak(text, { female = true, d = 0, force = false, rate = 1.0, pitch, role = "" } = {}) {
  if (!text || document.hidden) return false;
  const now = performance.now();
  const busy = !!currentSrc || !!currentEl || !!synth?.speaking || now < busyUntil;
  if (!force && busy) return false;
  const vol = Math.min(1, 10 / (4 + d));
  if (vol < 0.08) return false;

  const file = resolveClip(text, female, role);
  if (file) {
    if (force) stopCurrent();
    return playClip(file, text, { vol, rate, female, role });
  }

  // Manifest henüz yüklenmediyse kritik (force) replikleri manifest gelince dene
  if (!manifest && force) {
    const gen = ++playGen;
    stopCurrent();
    loadManifest().then(() => {
      if (gen !== playGen || document.hidden) return;
      const f = resolveClip(text, female, role);
      if (f) playClip(f, text, { vol, rate, female, role });
      else speakFallback(text, { female, vol, rate, pitch });
    });
    return true;
  }

  if (force) stopCurrent();
  return speakFallback(text, { female, vol, rate, pitch });
}

export function hush() {
  playGen++;
  busyUntil = 0;
  stopCurrent();
}

export const canSpeak = () => !!(manifest && stats.clips > 0) || (!!synth && ttsVoices.length > 0);
export const voiceStats = () => ({ ...stats, ready: !!manifest, cached: bufCache.size });
