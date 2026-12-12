// Telefon dik tutulsa da oyun yatay açılır: dik ekranda bütün arayüz (#app)
// CSS ile 90° döndürülür; kullanıcı telefonu yan çevirince normal yataya
// geçilir. Dokunma koordinatları pt()/rect() ile oyun düzlemine çevrilir.
//
// Dönüş: oyunun üst kenarı ekranın sağına gelir (telefonun üstü sola,
// Android "landscape-primary" ile aynı tutuş). Oyun noktası (gx, gy) ile
// ekran noktası (sx, sy) arasında: sx = W - gy, sy = gx  (W = ekran genişliği).
const coarse = matchMedia("(pointer: coarse)").matches;
const app = document.getElementById("app");
const listeners = [];

export const view = { rot: false, w: innerWidth, h: innerHeight };

/** Olayın oyun düzlemindeki konumu */
export function pt(e) {
  return view.rot ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY };
}

/** Elemanın oyun düzlemindeki dikdörtgeni (left/top/width/height) */
export function rect(el) {
  const r = el.getBoundingClientRect();
  return view.rot ? { left: r.top, top: innerWidth - r.right, width: r.height, height: r.width }
    : { left: r.left, top: r.top, width: r.width, height: r.height };
}

export function onView(fn) { listeners.push(fn); }

function update() {
  const rot = coarse && innerHeight > innerWidth;
  view.rot = rot;
  view.w = rot ? innerHeight : innerWidth;
  view.h = rot ? innerWidth : innerHeight;
  const b = document.body.classList;
  b.toggle("rot", rot);
  b.toggle("narrow", view.w <= 700);
  b.toggle("short", view.h <= 460);
  b.toggle("short5", view.h <= 500);
  document.documentElement.style.setProperty("--vw", `${view.w / 100}px`);
  document.documentElement.style.setProperty("--vh", `${view.h / 100}px`);
  app.style.width = `${view.w}px`;
  app.style.height = `${view.h}px`;
  for (const fn of listeners) fn(view);
}
addEventListener("resize", update);
addEventListener("orientationchange", () => setTimeout(update, 120));
update();
