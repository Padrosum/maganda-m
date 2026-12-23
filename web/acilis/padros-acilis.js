// Padros Gaming açılışı.  import { padrosAcilis } from './padros-acilis.js';  await padrosAcilis();
// kap: açılışın konacağı öğe (döndürülen oyun kapsayıcısı gibi), boş bırakılırsa sayfa.
// Tarayıcı, kullanıcı sayfaya dokunmadan ses çalmaz: sesli olsun istenirse "Oyna" düğmesinden sonra çağır.
const YER = new URL('.', import.meta.url).href;
export async function padrosAcilis({ ses = true, kap = document.body } = {}) {
  const k = document.createElement('div');
  k.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0e0d0c;display:grid;place-items:center;transition:opacity .25s;touch-action:none;container-type:size';
  k.innerHTML = `<div style="--b:min(17.8cqw,31.6cqh);text-align:center">
    <div data-t style="position:relative;width:var(--b);height:var(--b);margin:auto;opacity:0">
      <img src="${YER}padros.svg" alt="" style="width:100%;height:100%;display:block">
      <i data-n style="top:31.25%"></i><i data-n style="top:48.44%"></i></div>
    <div data-y style="font:calc(var(--b)*.33)/1 PadrosJersey,monospace;color:#f0e4c3;margin-top:calc(var(--b)*.17);opacity:0;white-space:nowrap">Padros Gaming</div></div>`;
  kap.append(k);
  const yazi = new FontFace('PadrosJersey', `url(${YER}Jersey10.ttf)`);
  await Promise.race([yazi.load().then(f => document.fonts.add(f)).catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
  const n = [...k.querySelectorAll('[data-n]')], a = [.42, 1];
  n.forEach(e => e.style.cssText += 'position:absolute;left:79.7%;width:7.8%;height:7.8%;border-radius:20%;background:#0e0d0c;opacity:0');
  const oyna = (e, kare, delay, duration, easing) => e.animate(kare, { delay, duration, easing, fill: 'forwards' });
  oyna(k.querySelector('[data-t]'), [{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, offset: .6 }, { opacity: 1, transform: 'scale(1)' }], 250, 400, 'cubic-bezier(.34,1.56,.64,1)');
  n.forEach((e, i) => oyna(e, [{ opacity: 0, transform: 'translateY(-300%)' }, { opacity: a[i], transform: 'none' }], 650 + i * 160, 160, 'ease-in'));
  const yaziGeldi = oyna(k.querySelector('[data-y]'), [{ opacity: 0 }, { opacity: 1 }], 970, 350, 'linear');
  const s = new Audio(YER + 'acilis.ogg'); s.volume = .5;
  const sesT = ses && setTimeout(() => s.play().catch(() => {}), 250);
  await new Promise(son => {
    const olay = ['keydown', 'pointerdown'];
    const gec = e => {
      if (e?.type === 'keydown') {                       // F5, Ctrl+R gibi tarayıcı tuşları çalışsın
        if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) return;
        e.preventDefault(); e.stopPropagation();
      }
      clearTimeout(t); olay.forEach(o => removeEventListener(o, gec, true)); son(); };
    let t = setTimeout(gec, 6000);                     // kare çizilemezse bile en çok bu kadar
    // sayfa yüklerken takılsa da yazı görünmeden bitmez
    yaziGeldi.finished.then(() => requestAnimationFrame(() => { clearTimeout(t); t = setTimeout(gec, 1200); }));
    olay.forEach(o => addEventListener(o, gec, true));
  });
  clearTimeout(sesT); k.style.opacity = 0; k.style.pointerEvents = 'none';
  setTimeout(() => { s.pause(); k.remove(); }, 260);        // sönerken arkadaki menü başlar
}
