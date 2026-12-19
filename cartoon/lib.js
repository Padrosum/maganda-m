// Motoriçe ara sahneleri için ortak parçalar (Sen Yapardın 2.5D çizgi film görünümü).
// Sahneler 1920x1080 yatay çizilir; oyun üstte ve altta %12'lik siyah bant koyar, önemli şeyler ortada kalmalı.
// Çalıştırma: ../tools/cartoon.sh <sahne> --stills 1,4 | --video
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {makeLook} from '/cartoon/look.js';
import {drawPerson, INK} from '/cartoon/person.js';

export const W = 1920, H = 1080;
export function look(o) { return makeLook(Object.assign({W, H, fov: 34}, o)); }

// ---------- oyunun GLB modelleri, düz boyalı çizgi film malzemesine çevrilmiş ----------
const loader = new GLTFLoader();
const draco = new DRACOLoader(); draco.setDecoderPath('/three/examples/jsm/libs/draco/gltf/'); loader.setDRACOLoader(draco);

function toon(L, m, over) {
  if (over) return over(m) || toon(L, m);
  const p = {color: m.color ? m.color.clone() : new THREE.Color('#888'), map: m.map || null,
             roughness: Math.max(0.6, m.roughness ?? 1), metalness: Math.min(0.12, m.metalness ?? 0)};
  if (m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0.01) {
    p.emissive = m.emissive.clone(); p.emissiveMap = m.emissiveMap || null; p.emissiveIntensity = Math.min(m.emissiveIntensity ?? 1, 2.5);
  }
  if (m.transparent || m.opacity < 1 || m.transmission > 0) { p.transparent = true; p.opacity = Math.min(m.opacity ?? 1, 0.55); }
  const n = L.paint(p); n.name = m.name; return n;
}

// model(L, 'impala', {at, yaw, scale, paint}): yükler, sürücüyü gizler, sahneye koyar
export async function model(L, name, {at = [0, 0, 0], yaw = 0, scale = 1, paint, keepRider = false} = {}) {
  const g = await loader.loadAsync(`/scene/assets/${name}.glb`);
  const root = new THREE.Group(); root.add(g.scene);
  root.traverse(o => {
    if (!keepRider && (o.name === 'Rider' || o.name === 'Rider_Armature')) o.visible = false;
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (!keepRider && mats.some(m => m.name.startsWith('Rider_'))) { o.visible = false; return; }
    const out = mats.map(m => toon(L, m, paint));
    o.material = Array.isArray(o.material) ? out : out[0];
    o.castShadow = true; o.receiveShadow = true;
  });
  root.position.set(...at); root.rotation.y = yaw; root.scale.setScalar(scale);
  L.scene.add(root);
  root.updateMatrixWorld(true);
  return root;
}
export const bounds = o => { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o); };

// ---------- kişiler: kitin çizimine eklenen parçalar ----------
// shades: güneş gözlüğü | tears: 0..1 gözyaşı (zamanla akar, tearT) | talk: 0..1 açık ağız
// helmet: kask rengi (yüzü kapatır) | longHair: omuza inen saç | stripes: reflektör bant rengi (sağlıkçı yeleği)
// badge: göğüste kısa yazı | hanky: sol elde mendil | flag112
const HX = 500, HY = 760, RX = 250, RY = 222, BT = 930, BW = 330, BH = 700;
const eyeY = HY + RY * 0.12, eyeDX = RX * 2 * 0.14;
function bean(cx, top, w, h, n = 120) {
  const cy = top + h / 2, p = 2.7;
  return Array.from({length: n}, (_, i) => {
    const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), narrow = 1 - 0.1 * Math.max(0, -s);
    return [cx + (w / 2) * narrow * Math.sign(c) * Math.abs(c) ** (2 / p), cy + (h / 2) * Math.sign(s) * Math.abs(s) ** (2 / p)];
  });
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function stroke(g, pts, w, col = INK) {
  g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p);
  g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
}

export function drawPlus(o) {
  const c = drawPerson(o), g = c.getContext('2d');
  const lean = (o.lean || 0) * Math.PI / 180, tilt = (o.tilt || 0) * Math.PI / 180, bob = o.bob || 0;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.translate(200, 100); g.translate(500, 1965); g.rotate(lean); g.translate(-500, -1965); g.translate(0, bob);
  // gövde: reflektörlü yelek bantları, göğüs yazısı
  if (o.stripes) {
    g.save(); const b = bean(HX, BT, BW, BH); g.beginPath(); g.moveTo(...b[0]); for (const q of b) g.lineTo(...q); g.closePath(); g.clip();
    for (const y of [BT + 330, BT + 500]) {
      g.fillStyle = o.stripes; g.fillRect(HX - BW, y, BW * 2, 46);
      g.fillStyle = 'rgba(235,240,245,0.9)'; g.fillRect(HX - BW, y + 17, BW * 2, 11);
      stroke(g, [[HX - BW, y], [HX + BW, y]], 5); stroke(g, [[HX - BW, y + 46], [HX + BW, y + 46]], 5);
    }
    g.restore();
  }
  if (o.badge) {
    g.font = '900 70px "Arial Black", "DejaVu Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 9; g.strokeStyle = INK; g.strokeText(o.badge, HX - 70, BT + 190); g.fillStyle = o.badgeColour || '#ffffff'; g.fillText(o.badge, HX - 70, BT + 190);
  }
  if (o.hanky) {                                         // beyaz mendil, sol el (kolun ucu) civarında
    const [x, y] = o.hanky;
    g.beginPath(); g.moveTo(x - 60, y - 40); g.quadraticCurveTo(x + 10, y - 80, x + 60, y - 30); g.lineTo(x + 40, y + 60); g.quadraticCurveTo(x - 10, y + 30, x - 55, y + 55); g.closePath();
    g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 8; g.strokeStyle = INK; g.stroke();
  }
  // baş: boyun ekseninde eğik
  g.translate(HX, BT + 15); g.rotate(tilt); g.translate(-HX, -(BT + 15));
  if (o.longHair) {
    for (const s of [-1, 1]) {
      const x0 = HX + s * (RX - 6);
      g.beginPath(); g.moveTo(x0 - s * 30, HY - RY * 0.55); g.quadraticCurveTo(x0 + s * 80, HY + 40, x0 + s * 60, HY + RY + 210);
      g.quadraticCurveTo(x0 + s * 10, HY + RY + 240, x0 - s * 40, HY + RY + 150); g.quadraticCurveTo(x0 - s * 10, HY + 60, x0 - s * 60, HY - RY * 0.2); g.closePath();
      g.fillStyle = o.hair || '#3a2418'; g.fill(); g.lineWidth = 9; g.strokeStyle = INK; g.stroke();
    }
  }
  if (o.talk != null) {                                  // ağzı sil, açık ağız çiz
    const my = HY + RY * 0.5;
    g.fillStyle = '#ecebf0'; g.beginPath(); g.ellipse(HX + 4, my, RX * 0.34, RY * 0.2, 0, 0, 7); g.fill();
    const k = Math.max(0, Math.min(1, o.talk));
    if (k < 0.08) stroke(g, [[HX - RX * 0.16, my - 4], [HX, my + 10], [HX + RX * 0.18, my - 8]], 16);
    else {
      g.beginPath(); g.ellipse(HX + 4, my + 4, RX * (0.15 + 0.04 * k), RY * (0.04 + 0.15 * k), 0, 0, 7);
      g.fillStyle = '#6a2b26'; g.fill(); g.lineWidth = 12; g.strokeStyle = INK; g.stroke();
      g.save(); g.clip(); g.fillStyle = '#d9636b'; g.beginPath(); g.ellipse(HX + 4, my + RY * (0.04 + 0.15 * k), RX * 0.11, RY * 0.07, 0, 0, 7); g.fill(); g.restore();
    }
  }
  if (o.tears) {
    const k = o.tears, t = o.tearT || 0;
    for (const s of [-1, 1]) {
      const x = HX + s * eyeDX + s * 10, y0 = eyeY + 30, y1 = y0 + 40 + 190 * k;
      g.globalAlpha = 0.85; stroke(g, [[x, y0], [x + s * 8, (y0 + y1) / 2], [x + s * 4, y1]], 20, '#8fd0ff'); g.globalAlpha = 1;
      for (let i = 0; i < 2; i++) {
        const ph = (t * 1.3 + i * 0.5 + (s > 0 ? 0.25 : 0)) % 1, dy = y0 + ph * (y1 - y0 + 120);
        g.beginPath(); g.moveTo(x + s * 4, dy - 30); g.quadraticCurveTo(x + s * 4 + 22, dy + 8, x + s * 4, dy + 18); g.quadraticCurveTo(x + s * 4 - 22, dy + 8, x + s * 4, dy - 30);
        g.fillStyle = '#a9dcff'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#3d6f99'; g.stroke();
      }
    }
  }
  if (o.shades && !o.helmet) {
    for (const s of [-1, 1]) {
      const x = HX + s * eyeDX;
      rr(g, x - 62, eyeY - 40, 124, 82, 30); g.fillStyle = '#18141c'; g.fill(); g.lineWidth = 11; g.strokeStyle = INK; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(x - 26, eyeY - 18, 22, 9, -0.4, 0, 7); g.fill();
    }
    stroke(g, [[HX - eyeDX + 60, eyeY - 18], [HX, eyeY - 28], [HX + eyeDX - 60, eyeY - 18]], 12);
    stroke(g, [[HX - eyeDX - 62, eyeY - 22], [HX - RX + 6, eyeY - 30]], 11); stroke(g, [[HX + eyeDX + 62, eyeY - 22], [HX + RX - 6, eyeY - 30]], 11);
  }
  if (o.helmet) {
    g.beginPath(); g.ellipse(HX, HY - 20, RX * 1.13, RY * 1.22, 0, 0, 7); g.fillStyle = o.helmet; g.fill(); g.lineWidth = 16; g.strokeStyle = INK; g.stroke();
    g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.ellipse(HX - RX * 0.45, HY - RY * 0.6, RX * 0.35, RY * 0.22, -0.5, 0, 7); g.fill(); g.restore();
    rr(g, HX - RX * 0.86, eyeY - 70, RX * 1.72, 135, 60); g.fillStyle = '#2a3442'; g.fill(); g.lineWidth = 12; g.strokeStyle = INK; g.stroke();
    g.fillStyle = 'rgba(190,220,255,0.35)'; g.beginPath(); g.ellipse(HX - RX * 0.4, eyeY - 30, 60, 14, -0.2, 0, 7); g.fill();
    if (o.collarBrace) { rr(g, HX - RX * 0.75, HY + RY * 0.95, RX * 1.5, 90, 30); g.fillStyle = '#f08a24'; g.fill(); g.lineWidth = 10; g.strokeStyle = INK; g.stroke(); }
  }
  g.restore();
  return c;
}

// bir yerin, kameradan bakınca kişinin kâğıdında düştüğü nokta (kitteki onCanvas ile aynı)
function onCanvas(L, m, place) {
  m.updateMatrixWorld(true);
  const eye = m.worldToLocal(L.camera.position.clone()), p = m.worldToLocal(new THREE.Vector3(...place));
  p.lerp(eye, p.z / (p.z - eye.z));
  const {width, height} = m.geometry.parameters;
  return [(p.x / width + 0.5) * 1400, (0.5 - p.y / height) * 2100];
}
// pose(L, kişi, {...}): L.act gibi, ama eklerle birlikte
export function pose(L, m, p = {}) {
  const set = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined));
  for (const arm of ['reach', 'reachL']) if (set[arm]) set[arm] = onCanvas(L, m, set[arm]);
  if (set.hankyAt) { set.hanky = onCanvas(L, m, set.hankyAt); delete set.hankyAt; }
  L.redraw(m, c => drawPlus({...m.userData.looks, ...set, into: c}));
}
// beside(L, kişi, sağa, yükseklik, öne): kişinin yanında, izleyiciye göre sağa (+) / sola (-) metre, öne (kameraya doğru) metre
export function beside(L, m, dx, y, dz = 0) {
  const c = L.camera.position, r = new THREE.Vector3(c.z - m.position.z, 0, m.position.x - c.x).normalize();
  const f = new THREE.Vector3(c.x - m.position.x, 0, c.z - m.position.z).normalize();
  return [m.position.x + r.x * dx + f.x * dz, y, m.position.z + r.z * dx + f.z * dz];
}
export function person(L, looks, at, height = 1.74, glow = 0.26) {
  const m = L.person(drawPlus(looks), at, height, glow);
  m.userData.looks = looks; return m;
}

// Başkan Adrian: lacivert takım, beyaz gömlek, kırmızı kravat, siyah saç, güneş gözlüğü
export const ADRIAN = {seed: 4, hair: '#1b1414', top: '#1f2a48', topShade: '#141b33', apron: null, flour: false, buttons: false,
  zip: false, tie: '#c4202a', collar: '#f4f1ea', hat: false, face: 'smirk', holding: 'none', shades: true};

// konuşma: satırların [başla, bitir] aralığında ağız açılıp kapanır
export function mouth(t, spans, speed = 15) {
  for (const [a, b] of spans) if (t >= a && t < b) return Math.max(0, Math.sin((t - a) * speed) * 0.55 + Math.sin((t - a) * speed * 0.53 + 1) * 0.45);
  return 0;
}

// ---------- yazı dokusu ----------
export function label(L, text, {w = 1024, h = 256, bg = '#2f4a3a', fg = '#f3e2b8', size = 120, border = true} = {}) {
  return L.tex(w, h, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); L.brush(g, W, H, '#ffffff', 30, 60, 0.06);
    g.fillStyle = fg; g.font = `900 ${size}px "Arial Rounded MT Bold", "Nunito", "Arial Black", "DejaVu Sans", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + 6);
    if (border) { L.line(g, 10, 10, W - 10, 10, 10); L.line(g, W - 10, 10, W - 10, H - 10, 12); L.line(g, W - 10, H - 10, 10, H - 10, 12); L.line(g, 10, H - 10, 10, 10, 9); }
  });
}

// ---------- Altay sokağı: asfalt, kaldırımlar, cepheler, lambalar, ağaçlar ----------
// Yol X boyunca uzanır (z = 0 orta), kaldırımlar z = ±(road/2 + side/2). evening: akşam ışıkları
export function street(L, {road = 7, side = 3, len = 80, evening = false, facades = true, lamps = true, seed = 1} = {}) {
  const {THREE, tex, line, brush, shade, paint, add, box, rnd} = L;
  const asphalt = tex(1024, 1024, (g, w, h) => {
    g.fillStyle = evening ? '#4a4a58' : '#6d6e78'; g.fillRect(0, 0, w, h);
    brush(g, w, h, evening ? '#565667' : '#7c7d88', 160, 50, 0.35); brush(g, w, h, '#3c3c48', 80, 30, 0.2);
    for (let i = 0; i < 6; i++) line(g, rnd() * w, rnd() * h, rnd() * w, rnd() * h, 2, 'rgba(40,30,30,0.35)');   // çatlaklar
  }, [len / 8, road / 8]);
  add(new THREE.PlaneGeometry(len, road), paint({map: asphalt}), [0, 0, 0], [-Math.PI / 2, 0, 0], false);
  const dash = paint({color: '#f2efe2'});
  for (let x = -len / 2; x < len / 2; x += 4) add(new THREE.PlaneGeometry(2, 0.14), dash, [x + 1, 0.004, 0], [-Math.PI / 2, 0, 0], false);
  const pave = tex(1024, 1024, (g, w, h) => {
    const n = 8, t = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = shade(evening ? '#8f8a8a' : '#c9bfae', (rnd() - 0.5) * 0.08); g.fillRect(i * t, j * t, t, t); }
    for (let i = 0; i <= n; i++) { line(g, i * t, 0, i * t, h, 4); line(g, 0, i * t, w, i * t, 4); }
  }, [len / 4, side / 4 * 2]);
  const curb = paint({color: evening ? '#9a9496' : '#d8d2c6'});
  for (const s of [-1, 1]) {
    const z = s * (road / 2 + side / 2);
    box(len, 0.16, side, paint({map: pave}), [0, 0.08, z], 0.01);
    box(len, 0.18, 0.22, curb, [0, 0.09, s * (road / 2 + 0.11)], 0.03);
  }
  const out = {lamps: [], z: road / 2 + side};
  // cepheler: arka sırada renkli apartman blokları, pencereler
  if (facades) {
    const cols = ['#e9c99a', '#d98f6b', '#b8c9a8', '#e6d9bd', '#c9a5b8', '#9fb7c9', '#e8b46a'];
    const winTex = (base, lit) => tex(512, 1024, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h); brush(g, w, h, shade(base, 0.08), 40, 50, 0.3);
      for (let r = 0; r < 6; r++) for (let k = 0; k < 3; k++) {
        const x = 50 + k * 150, y = 60 + r * 160, on = lit && rnd() < 0.55;
        g.fillStyle = on ? '#ffd98a' : (evening ? '#2d3550' : '#7fa4c4'); g.fillRect(x, y, 110, 110);
        if (!on && !evening) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 10, y + 10, 30, 80); }
        line(g, x, y, x + 110, y, 5); line(g, x + 110, y, x + 110, y + 110, 6); line(g, x + 110, y + 110, x, y + 110, 6); line(g, x, y + 110, x, y, 5); line(g, x + 55, y, x + 55, y + 110, 4);
        g.fillStyle = shade(base, -0.15); g.fillRect(x - 8, y + 110, 126, 12);
      }
    });
    for (const s of [-1, 1]) for (let x = -len / 2; x < len / 2;) {
      const wdt = 6 + Math.floor(rnd() * 4), ht = 10 + Math.floor(rnd() * 3) * 3, c = cols[Math.floor(rnd() * cols.length)];
      const m = paint({map: winTex(c, evening)}); m.map.repeat.set(wdt / 6, ht / 12);
      if (evening) { m.emissive = new THREE.Color('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = 0.12; }
      box(wdt - 0.15, ht, 6, m, [x + wdt / 2, ht / 2, s * (road / 2 + side + 3)], 0.05);
      box(wdt - 0.05, 0.3, 6.3, paint({color: shade(c, -0.2)}), [x + wdt / 2, ht + 0.15, s * (road / 2 + side + 3)], 0.04);
      x += wdt;
    }
  }
  // sokak lambaları ve ağaçlar kaldırımın yol tarafında
  const pole = paint({color: '#3d4a48'}), glass = new THREE.MeshBasicMaterial({color: evening ? '#ffe2a8' : '#f4f0e0', toneMapped: false});
  if (evening) glass.color.multiplyScalar(1.6);
  if (lamps) for (let x = -len / 2 + 6; x < len / 2; x += 14) for (const s of [-1, 1]) {
    const z = s * (road / 2 + 0.6), xx = x + (s > 0 ? 7 : 0);
    if (typeof lamps === 'function' && !lamps(xx, z)) continue;
    add(new THREE.CylinderGeometry(0.07, 0.09, 5, 10), pole, [xx, 2.5, z]);
    box(0.9, 0.08, 0.1, pole, [xx, 4.95, z - s * 0.4], 0.02, [0, Math.PI / 2, 0]);
    add(new THREE.SphereGeometry(0.17, 14, 10), glass, [xx, 4.85, z - s * 0.8], [0, 0, 0], false);
    out.lamps.push([xx, 4.75, z - s * 0.8]);
  }
  const trunk = paint({color: '#6b4a32'}), leaf = [paint({color: '#5f8f4a'}), paint({color: '#4f7d3f'}), paint({color: '#6e9c52'})];
  for (let x = -len / 2 + 13; x < len / 2; x += 14) for (const s of [-1, 1]) {
    const z = s * (road / 2 + side - 0.8), xx = x + (s > 0 ? 7 : 0);
    add(new THREE.CylinderGeometry(0.1, 0.14, 2.2, 8), trunk, [xx, 1.1, z]);
    for (let i = 0; i < 3; i++) add(new THREE.SphereGeometry(0.9 - i * 0.15, 14, 10), leaf[i % 3], [xx + (rnd() - 0.5) * 0.6, 2.5 + i * 0.5, z + (rnd() - 0.5) * 0.6]);
  }
  return out;
}

// gökyüzü: kameranın arkasında büyük boyalı küre
export function sky(L, top, bottom, {sun = null, clouds = 8} = {}) {
  const t = L.tex(1024, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, top); grd.addColorStop(0.55, bottom); grd.addColorStop(1, bottom);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    if (sun) { g.fillStyle = sun; g.beginPath(); g.arc(w * 0.72, h * 0.32, 26, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < clouds; i++) { const x = L.rnd() * w, y = h * (0.12 + L.rnd() * 0.3); for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + k * 22, y + (k % 2) * 6, 34, 14, 0, 0, 7); g.fill(); } }
  });
  t.wrapS = THREE.RepeatWrapping; t.repeat.set(2, 1);
  const m = new THREE.MeshBasicMaterial({map: t, side: THREE.BackSide, fog: false, depthWrite: false});
  const s = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 16), m); s.renderOrder = -1; L.scene.add(s); s.layers.set(L.AIR);
  return s;
}

// fiyonk: iki ilmek, düğüm ve iki kuyruk
export function bow(L, colour = '#ffd23a', s = 1) {
  const {THREE, paint} = L, g = new THREE.Group(), m = paint({color: colour, roughness: 0.55});
  for (const k of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.11 * s, 0.035 * s, 10, 24), m);
    loop.scale.set(1.2, 0.8, 0.55); loop.position.set(k * 0.12 * s, 0.05 * s, 0); loop.rotation.z = k * 0.35; g.add(loop);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06 * s, 0.22 * s, 0.015 * s), m);
    tail.position.set(k * 0.07 * s, -0.08 * s, 0.02 * s); tail.rotation.z = k * 0.45; g.add(tail);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.05 * s, 12, 10), m); knot.position.y = 0.04 * s; g.add(knot);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  L.scene.add(g); return g;
}

// konfeti: AIR katmanında renkli küçük kartlar
export function confetti(L, n, from, to) {
  const {THREE} = L, cols = ['#ff4d4d', '#ffd23a', '#4dc3ff', '#7ee07e', '#ff8ad8', '#ffffff'], parts = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.08), new THREE.MeshBasicMaterial({color: cols[i % cols.length], side: THREE.DoubleSide, toneMapped: false}));
    m.layers.set(L.AIR); L.scene.add(m);
    parts.push({m, x: from[0] + L.rnd() * (to[0] - from[0]), z: from[2] + L.rnd() * (to[2] - from[2]), y0: from[1] + L.rnd() * (to[1] - from[1]), ph: L.rnd() * 6.28, sp: 0.6 + L.rnd() * 0.6});
  }
  return (t, t0) => {
    for (const p of parts) {
      const k = t - t0, on = k >= 0;
      p.m.visible = on; if (!on) continue;
      p.m.position.set(p.x + Math.sin(k * 2 + p.ph) * 0.3, p.y0 + 2.2 - k * p.sp * 1.2 + Math.max(0, 1.2 - k * 3) * 0, p.z + Math.cos(k * 1.7 + p.ph) * 0.3);
      p.m.rotation.set(k * 4 + p.ph, k * 3 + p.ph, k * 2);
    }
  };
}
// ---------- kedi: oturan çizgi film kedisi, kâğıt kesik (person gibi kameraya döner) ----------
// drawCat({fur, patch, eyes: 'open'|'happy'|'shut', tail: -1..1, into})  tuval 700x700, ayaklar alt kenarda
export function drawCat(o = {}) {
  const c = o.into || document.createElement('canvas'); c.width = 700; c.height = 700;
  const g = c.getContext('2d'); g.clearRect(0, 0, 700, 700);
  const fur = o.fur || '#f0a24a', patch = o.patch || '#ffffff', ink = INK, lw = 12;
  const shape = (draw, fill) => { g.beginPath(); draw(); g.fillStyle = fill; g.fill(); g.lineWidth = lw; g.strokeStyle = ink; g.lineJoin = 'round'; g.stroke(); };
  const tl = o.tail || 0;                                           // kuyruk: sağdan yukarı kıvrılır
  g.beginPath(); g.moveTo(470, 640); g.bezierCurveTo(620, 620, 640 + tl * 40, 470, 560 + tl * 70, 360);
  g.lineWidth = 58; g.strokeStyle = ink; g.lineCap = 'round'; g.stroke(); g.lineWidth = 36; g.strokeStyle = fur; g.stroke();
  shape(() => g.ellipse(350, 520, 170, 170, 0, 0, 7), fur);         // gövde
  shape(() => g.ellipse(350, 560, 90, 120, 0, 0, 7), patch);        // göğüs
  for (const x of [290, 410]) shape(() => g.ellipse(x, 668, 52, 26, 0, 0, 7), patch);   // patiler
  for (const s of [-1, 1]) shape(() => { g.moveTo(350 + s * 150, 230); g.lineTo(350 + s * 165, 70); g.lineTo(350 + s * 55, 165); g.closePath(); }, fur);   // kulaklar
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(350 + s * 135, 205); g.lineTo(350 + s * 150, 110); g.lineTo(350 + s * 85, 170); g.closePath(); g.fillStyle = '#f2a0a8'; g.fill(); }
  shape(() => g.ellipse(350, 270, 175, 140, 0, 0, 7), fur);         // baş
  if (o.stripes !== false) for (const dx of [-40, 0, 40]) { g.beginPath(); g.moveTo(350 + dx, 140); g.lineTo(350 + dx * 0.8, 190); g.lineWidth = 14; g.strokeStyle = 'rgba(120,60,20,0.55)'; g.stroke(); }
  shape(() => g.ellipse(350, 330, 75, 50, 0, 0, 7), patch);         // ağız çevresi
  const ey = 260;
  for (const s of [-1, 1]) {
    const x = 350 + s * 70;
    if (o.eyes === 'happy') { g.beginPath(); g.arc(x, ey + 12, 26, Math.PI * 1.1, Math.PI * 1.9); g.lineWidth = 13; g.strokeStyle = ink; g.stroke(); }
    else if (o.eyes === 'shut') { g.beginPath(); g.moveTo(x - 24, ey + 6); g.lineTo(x + 24, ey + 6); g.lineWidth = 12; g.strokeStyle = ink; g.stroke(); }
    else { g.beginPath(); g.ellipse(x, ey, 30, 38, 0, 0, 7); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 10; g.strokeStyle = ink; g.stroke();
           g.beginPath(); g.ellipse(x + 4, ey + 6, 16, 26, 0, 0, 7); g.fillStyle = ink; g.fill(); g.beginPath(); g.arc(x - 4, ey - 8, 7, 0, 7); g.fillStyle = '#fff'; g.fill(); }
  }
  g.beginPath(); g.moveTo(335, 312); g.lineTo(365, 312); g.lineTo(350, 330); g.closePath(); g.fillStyle = '#e46a7c'; g.fill(); g.lineWidth = 7; g.strokeStyle = ink; g.stroke();
  g.beginPath(); g.moveTo(350, 330); g.quadraticCurveTo(330, 360, 312, 345); g.moveTo(350, 330); g.quadraticCurveTo(370, 360, 388, 345); g.lineWidth = 8; g.stroke();
  for (const s of [-1, 1]) for (const dy of [-12, 10]) { g.beginPath(); g.moveTo(350 + s * 85, 330 + dy * 0.5); g.lineTo(350 + s * 190, 318 + dy); g.lineWidth = 5; g.strokeStyle = ink; g.stroke(); }
  return c;
}
// cat(L, görünüş, [x, y, z], boy metre)
export function cat(L, looks, at, tall = 0.42) {
  const m = L.person(drawCat(looks), at, tall * 2000 / 700, 0.3);
  m.userData.cat = looks; return m;
}
export function catPose(L, m, p) { L.redraw(m, c => drawCat({...m.userData.cat, ...p, into: c})); }
export {THREE, INK};
