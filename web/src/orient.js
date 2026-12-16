// Telefon dik tutulsa da oyun yatay açılır: dik ekranda bütün arayüz (#app)
// CSS ile 90° döndürülür; kullanıcı telefonu yan çevirince (yön kilidi
// kapalıysa) tarayıcı kendisi döner ve normal yataya geçilir. Dokunma
// koordinatları pt()/rect() ile oyun düzlemine çevrilir.
//
// iPhone'da yön kilidi açıksa tarayıcı telefonun hangi yana çevrildiğini
// söylemez. İki yol var:
//  - Hareket izni (iOS'ta "Sür"e basınca istenir) verilirse yerçekimi
//    yönünden tutuş otomatik bulunur.
//  - İzin yoksa ⟲ düğmesi görüntüyü 180° çevirir; seçim hatırlanır.
//
// Varsayılan (flip=false): oyunun üstü ekranın sağında → telefonun üstü
//   solda (Dynamic Island solda). Ekran: sx = W - gy, sy = gx.
// flip=true: oyunun üstü ekranın solunda → telefonun üstü sağda.
//   Ekran: sx = gy, sy = H - gx.
const coarse = matchMedia("(pointer: coarse)").matches;
const app = document.getElementById("app");
const listeners = [];
const KEY = "pmg.flip";

export const view = { rot: false, flip: localStorage.getItem(KEY) === "1", sensor: false, w: innerWidth, h: innerHeight };
export const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Olayın oyun düzlemindeki konumu */
export function pt(e) {
  if (!view.rot) return { x: e.clientX, y: e.clientY };
  return view.flip ? { x: innerHeight - e.clientY, y: e.clientX } : { x: e.clientY, y: innerWidth - e.clientX };
}

/** Elemanın oyun düzlemindeki dikdörtgeni (left/top/width/height) */
export function rect(el) {
  const r = el.getBoundingClientRect();
  if (!view.rot) return { left: r.left, top: r.top, width: r.width, height: r.height };
  return view.flip ? { left: innerHeight - r.bottom, top: r.left, width: r.height, height: r.width }
    : { left: r.top, top: innerWidth - r.right, width: r.height, height: r.width };
}

/** Eğim direksiyonu için ekranın cihaza göre açısı (90: üst solda, 270: üst sağda) */
export function screenAngle() {
  if (view.rot) return view.flip ? 270 : 90;
  return screen.orientation?.angle ?? window.orientation ?? 90;
}

export function onView(fn) { listeners.push(fn); }

let lastKey = "";
function update() {
  const rot = coarse && innerHeight > innerWidth;
  view.rot = rot;
  view.w = rot ? innerHeight : innerWidth;
  view.h = rot ? innerWidth : innerHeight;
  const b = document.body.classList;
  b.toggle("rot", rot);
  b.toggle("flip", rot && view.flip);
  b.toggle("narrow", view.w <= 700);
  b.toggle("short", view.h <= 460);
  b.toggle("short5", view.h <= 500);
  document.documentElement.style.setProperty("--vw", `${view.w / 100}px`);
  document.documentElement.style.setProperty("--vh", `${view.h / 100}px`);
  // Arayüz ölçeği: 720p yatay ekran = 1. Kısa telefonlarda küçülür (alt sınır telefonda 0,78, masaüstünde 0,7),
  // dokunma hedefleri ise 36 px'in altına inmez.
  const ui = Math.min(1.12, Math.max(coarse ? 0.78 : 0.7, Math.min(view.h / 720, view.w / 1280)));
  const rs = document.documentElement.style;
  rs.setProperty("--ui", ui.toFixed(3));
  rs.setProperty("--tap", `${Math.max(36, Math.round(46 * ui))}px`);
  rs.setProperty("--tap-l", `${Math.max(42, Math.round(58 * ui))}px`);
  rs.setProperty("--sw-size", `${Math.max(26, Math.round(30 * ui))}px`);
  b.toggle("tall", view.h > view.w * 0.9);
  app.style.width = `${view.w}px`;
  app.style.height = `${view.h}px`;
  // Safari adres çubuğu ve dönüş sırasında aynı boyut birkaç kez gelir
  const key = `${view.w}x${view.h}`;
  if (key === lastKey) return;
  lastKey = key;
  for (const fn of listeners) fn(view);
}

export function setFlip(on, remember = true) {
  if (view.flip === on) return;
  view.flip = on;
  if (remember) localStorage.setItem(KEY, on ? "1" : "0");
  document.body.classList.toggle("flip", view.rot && on);
}

// Yerçekiminin cihazın x eksenindeki payı (Euler ZXY): gx = sinγ·cosβ.
// Telefonun üstü solda → sağ kenar yukarıda → gx < 0.
let lean = 0, since = 0;
function onTilt(e) {
  if (e.beta == null || e.gamma == null) return;
  view.sensor = true;
  if (!view.rot) return;
  const r = Math.PI / 180;
  const gx = Math.sin(e.gamma * r) * Math.cos(e.beta * r);
  const want = gx > 0.5 ? 1 : gx < -0.5 ? -1 : 0;
  if (want === 0 || want === lean) { if (want === 0) lean = 0; return; }
  const now = performance.now();
  if (lean !== want * 2) { lean = want * 2; since = now; return; } // bekleyen
  if (now - since > 350) { lean = want; setFlip(want > 0); }
}

/** iOS: hareket sensörü izni (bir dokunuşun içinde çağrılmalı). Diğerlerinde doğrudan dinler. */
let listening = false;
export function askMotion() {
  if (listening) return;
  const DOE = window.DeviceOrientationEvent;
  if (!DOE) return;
  const listen = () => { if (!listening) { listening = true; addEventListener("deviceorientation", onTilt); } };
  if (typeof DOE.requestPermission === "function") {
    DOE.requestPermission().then((s) => { if (s === "granted") listen(); }).catch(() => {});
  } else listen();
}

addEventListener("resize", update);
visualViewport?.addEventListener("resize", update);
addEventListener("orientationchange", () => { setTimeout(update, 120); setTimeout(update, 450); });
update();
