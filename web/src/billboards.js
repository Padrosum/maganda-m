// Adrian Padros, Ablası için canını bile verir.
// Reklam panoları: içerik canvas'ta çizilir (görsel dosya yok).
// Şovelye Kedi "Motoriçe'ye selam olsun", Belediye Başkanı Adrian Padros
// kampanyası, oyunun kendi reklamı. Yıkama arsalarının arkasına ve teraslara.
import * as THREE from "three";
import { bakeStatic } from "./merge.js";

const W = 1024, H = 512;
const FONT = '"Barlow Condensed", "Roboto Condensed", system-ui, sans-serif';

function canvas() {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  return [c, c.getContext("2d")];
}

function fitText(g, text, x, y, maxW, size, weight = 700) {
  let s = size;
  do { g.font = `${weight} ${s}px ${FONT}`; s -= 2; } while (g.measureText(text).width > maxW && s > 10);
  g.fillText(text, x, y);
}

// ---------- Şovelye Kedi ----------
function drawCat(g) {
  g.fillStyle = "#f6e7c8";
  g.fillRect(0, 0, W, H);
  // güneş ışınları
  g.save();
  g.translate(300, 300);
  for (let i = 0; i < 18; i++) {
    g.rotate((Math.PI * 2) / 18);
    g.fillStyle = i % 2 ? "#f2d79a" : "#f6e7c8";
    g.beginPath(); g.moveTo(0, 0); g.lineTo(700, -90); g.lineTo(700, 90); g.fill();
  }
  g.restore();
  const cx = 300, cy = 300;
  // gövde (zırh)
  g.fillStyle = "#9aa3ad";
  g.beginPath(); g.ellipse(cx, cy + 165, 150, 110, 0, Math.PI, 0); g.fill();
  g.fillStyle = "#c33";
  g.beginPath(); g.moveTo(cx - 40, cy + 70); g.lineTo(cx + 40, cy + 70); g.lineTo(cx, cy + 165); g.fill(); // arma
  // kulaklar
  g.fillStyle = "#e08a3c";
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(cx + s * 70, cy - 70); g.lineTo(cx + s * 120, cy - 165); g.lineTo(cx + s * 135, cy - 40); g.fill();
  }
  // kafa
  g.beginPath(); g.ellipse(cx, cy, 130, 115, 0, 0, Math.PI * 2); g.fill();
  // çizgiler
  g.strokeStyle = "#b8662a"; g.lineWidth = 9; g.lineCap = "round";
  for (const s of [-1, 1]) for (const k of [0, 1]) {
    g.beginPath(); g.moveTo(cx + s * (115 - k * 6), cy - 20 + k * 30); g.lineTo(cx + s * 80, cy - 10 + k * 28); g.stroke();
  }
  // ağız çevresi
  g.fillStyle = "#fff4e6";
  g.beginPath(); g.ellipse(cx, cy + 50, 70, 45, 0, 0, Math.PI * 2); g.fill();
  // miğfer (şovalye): yarım kubbe + siperlik
  g.fillStyle = "#b9c2cc";
  g.beginPath(); g.ellipse(cx, cy - 35, 140, 105, 0, Math.PI, 0); g.fill();
  g.fillStyle = "#8d96a0";
  g.fillRect(cx - 145, cy - 45, 290, 26);
  g.fillStyle = "#6f7780";
  for (let i = -3; i <= 3; i++) g.fillRect(cx + i * 34 - 4, cy - 42, 8, 20);
  // sorguç
  g.fillStyle = "#d22";
  g.beginPath(); g.moveTo(cx, cy - 135); g.quadraticCurveTo(cx + 120, cy - 230, cx + 180, cy - 150);
  g.quadraticCurveTo(cx + 90, cy - 175, cx + 15, cy - 120); g.fill();
  // gözler: ciddi şövalye bakışı
  g.fillStyle = "#1b1b1b";
  for (const s of [-1, 1]) {
    g.beginPath(); g.ellipse(cx + s * 48, cy + 5, 20, 24, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(cx + s * 48 + 6, cy - 3, 6, 0, Math.PI * 2); g.fill(); g.fillStyle = "#1b1b1b";
  }
  // burun, bıyık
  g.fillStyle = "#e86a7a";
  g.beginPath(); g.moveTo(cx - 14, cy + 32); g.lineTo(cx + 14, cy + 32); g.lineTo(cx, cy + 46); g.fill();
  g.strokeStyle = "#333"; g.lineWidth = 4;
  for (const s of [-1, 1]) for (const k of [-1, 0, 1]) {
    g.beginPath(); g.moveTo(cx + s * 40, cy + 52 + k * 8); g.lineTo(cx + s * 120, cy + 45 + k * 18); g.stroke();
  }
  // mızrak
  g.strokeStyle = "#7a4a22"; g.lineWidth = 14;
  g.beginPath(); g.moveTo(cx + 150, cy + 210); g.lineTo(cx + 250, cy - 200); g.stroke();
  g.fillStyle = "#c9d0d8";
  g.beginPath(); g.moveTo(cx + 245, cy - 260); g.lineTo(cx + 268, cy - 195); g.lineTo(cx + 232, cy - 200); g.fill();
  // yazı
  g.fillStyle = "#1d1a17";
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  fitText(g, "MOTORİÇE'YE", 590, 175, 400, 104, 800);
  fitText(g, "SELAM OLSUN!", 590, 285, 400, 104, 800);
  g.fillStyle = "#c33";
  fitText(g, "— Şovelye Kedi", 594, 360, 400, 52, 600);
  g.fillStyle = "#1d1a17";
  g.fillRect(594, 400, 380, 6);
  fitText(g, "Maganda Motoriçe", 594, 452, 380, 40, 600);
}

// ---------- Belediye Başkanı Adrian Padros ----------
const SLOGANS = [
  ["HER SOKAĞA", "MOTOR YIKAMA!"],
  ["TRAFİKTE MAGANDA YOK,", "PADROS VAR!"],
  ["GAZI KÖKLE,", "ŞEHRİ YÖNET!"],
];
function drawMayor(g, v) {
  g.fillStyle = "#13294b";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#ffd23f";
  g.fillRect(0, H - 92, W, 92);
  g.beginPath(); g.moveTo(0, H - 92); g.lineTo(W, H - 150); g.lineTo(W, H - 92); g.fill();
  // portre (yassı, karikatür)
  const cx = 230, cy = 270;
  g.fillStyle = "#26354f";
  g.beginPath(); g.ellipse(cx, cy + 250, 190, 190, 0, Math.PI, 0); g.fill(); // ceket
  g.fillStyle = "#fff";
  g.beginPath(); g.moveTo(cx - 55, cy + 70); g.lineTo(cx + 55, cy + 70); g.lineTo(cx, cy + 190); g.fill(); // gömlek
  g.fillStyle = "#c62828";
  g.beginPath(); g.moveTo(cx - 14, cy + 80); g.lineTo(cx + 14, cy + 80); g.lineTo(cx + 22, cy + 175); g.lineTo(cx, cy + 195); g.lineTo(cx - 22, cy + 175); g.fill(); // kravat
  g.fillStyle = "#d9a37a";
  g.fillRect(cx - 30, cy + 40, 60, 40); // boyun
  g.beginPath(); g.ellipse(cx, cy - 10, 88, 105, 0, 0, Math.PI * 2); g.fill(); // yüz
  g.fillStyle = "#2a1c14";
  g.beginPath(); g.ellipse(cx, cy - 85, 95, 50, 0, Math.PI, 0); g.fill(); // saç
  g.fillRect(cx - 95, cy - 90, 22, 60);
  g.fillRect(cx + 73, cy - 90, 22, 60);
  // güneş gözlüğü
  g.fillStyle = "#0d0d0d";
  g.beginPath(); g.roundRect(cx - 78, cy - 35, 66, 38, 10); g.fill();
  g.beginPath(); g.roundRect(cx + 12, cy - 35, 66, 38, 10); g.fill();
  g.fillRect(cx - 14, cy - 25, 28, 7);
  // bıyık ve gülümseme
  g.fillStyle = "#2a1c14";
  g.beginPath(); g.ellipse(cx, cy + 32, 42, 13, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#8a4b35"; g.lineWidth = 6; g.lineCap = "round";
  g.beginPath(); g.arc(cx, cy + 40, 30, 0.2, Math.PI - 0.2); g.stroke();
  // yazılar
  g.textAlign = "left";
  g.fillStyle = "#ffd23f";
  fitText(g, "BELEDİYE BAŞKANI", 470, 105, 520, 54, 600);
  g.fillStyle = "#fff";
  fitText(g, "ADRIAN PADROS", 466, 200, 530, 112, 800);
  const [a, b] = SLOGANS[v % SLOGANS.length];
  g.fillStyle = "#dfe7f5";
  fitText(g, a, 470, 280, 520, 58, 600);
  fitText(g, b, 470, 340, 520, 58, 700);
  g.fillStyle = "#13294b";
  g.textAlign = "left";
  fitText(g, "Başkan Padros ile hız kesmeden!", 470, H - 30, 530, 46, 700);
}

// ---------- Oyunun kendi reklamı ----------
function drawAd(g) {
  g.fillStyle = "#111";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#ffd400";
  g.save();
  g.transform(1, 0, -0.18, 1, 0, 0);
  g.fillRect(120, 70, 860, 220);
  g.restore();
  g.fillStyle = "#111";
  g.textAlign = "center";
  fitText(g, "MAGANDA", W / 2 + 10, 250, 760, 210, 800);
  g.fillStyle = "#fff";
  fitText(g, "Motoriçe", W / 2, 370, 600, 96, 600);
  g.fillStyle = "#ffd400";
  fitText(g, "Motorunu yıkat, terasa çık, kornaya bas.", W / 2, 455, 860, 46, 600);
}

// ---------- Çay ocağı tabelası ----------
function drawTea(g) {
  g.fillStyle = "#7a1410";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#f2d16b";
  g.lineWidth = 16;
  g.strokeRect(20, 20, W - 40, H - 40);
  // ince belli çay bardağı
  const cx = 190, cy = 270;
  g.fillStyle = "#b5321f";
  g.beginPath(); g.ellipse(cx, cy + 140, 110, 22, 0, 0, Math.PI * 2); g.fill(); // tabak
  g.fillStyle = "rgba(255,240,220,.9)";
  g.beginPath();
  g.moveTo(cx - 60, cy - 120); g.quadraticCurveTo(cx - 20, cy, cx - 50, cy + 120);
  g.lineTo(cx + 50, cy + 120); g.quadraticCurveTo(cx + 20, cy, cx + 60, cy - 120); g.fill();
  g.fillStyle = "#c2410c";
  g.beginPath();
  g.moveTo(cx - 52, cy - 80); g.quadraticCurveTo(cx - 18, cy, cx - 46, cy + 112);
  g.lineTo(cx + 46, cy + 112); g.quadraticCurveTo(cx + 18, cy, cx + 52, cy - 80); g.fill();
  g.fillStyle = "#f2d16b";
  g.textAlign = "left";
  fitText(g, "ÇAY OCAĞI", 340, 250, 640, 150, 800);
  g.fillStyle = "#fff";
  fitText(g, "Demli çay 10 ₺ · Manzara bedava", 344, 350, 620, 54, 600);
}

/** Terasların çay ocaklarına tabela: pos [x, z], yaw panonun baktığı yön */
export function teaSigns(scene, views) {
  const [c, g] = canvas();
  drawTea(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  document.fonts?.ready.then(() => { drawTea(g); t.needsUpdate = true; });
  const mat = new THREE.MeshStandardMaterial({ map: t, emissive: "#fff", emissiveMap: t, emissiveIntensity: 0.35, roughness: 0.6 });
  const geo = new THREE.PlaneGeometry(3.2, 1.6);
  for (const v of views) {
    if (!v.kiosk) continue;
    const m = new THREE.Mesh(geo, mat);
    // ön yüz: kdir varsa kulübenin baktığı yön, yoksa manzara yönü
    const fx = v.kdir ? v.kdir[0] : -Math.sin(v.yaw), fz = v.kdir ? v.kdir[1] : -Math.cos(v.yaw);
    m.position.set(v.kiosk[0] + fx * 1.3, (v.y || 0) + 3.55, v.kiosk[1] + fz * 1.3);
    m.rotation.y = Math.atan2(fx, fz);
    scene.add(m);
  }
}

/** Pirinç plaket dokusu: üst satır, ad, alt satır */
function plaqueTex(top, name, sub) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d");
  const draw = () => {
    g.fillStyle = "#6b4a22";
    g.fillRect(0, 0, 512, 256);
    g.strokeStyle = "#e6c27a";
    g.lineWidth = 10;
    g.strokeRect(14, 14, 484, 228);
    g.fillStyle = "#f3d58e";
    g.textAlign = "center";
    g.font = `600 40px "Barlow Condensed", system-ui, sans-serif`;
    g.fillText(top, 256, 74);
    fitText(g, name, 256, 150, 440, 74, 700);
    g.font = `500 34px "Barlow Condensed", system-ui, sans-serif`;
    g.fillText(sub, 256, 206);
  };
  draw();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  document.fonts?.ready.then(() => { draw(); t.needsUpdate = true; });
  return t;
}

/** Tepe Meydanı'ndaki ortak kaideye iki yüzlü plaketler: Başkan ve Kraliçem */
export function statuePlaques(scene, pads) {
  const items = [
    { x: 0.95, map: plaqueTex("BAŞKAN", "ADRIAN PADROS", "Motoriçe'ye selam olsun") },
    { x: -0.95, map: plaqueTex("", "KRALİÇEM", "Motoriçe'nin heykeli") },
  ];
  const geo = new THREE.PlaneGeometry(1.6, 0.8);
  for (const it of items) {
    const mat = new THREE.MeshStandardMaterial({ map: it.map, roughness: 0.4, metalness: 0.6 });
    for (const p of pads) {
      if (!p.island) continue;
      for (const side of [1, -1]) {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(p.c[0] + it.x, p.y + 1.9, p.c[1] + side * 1.115);
        m.rotation.y = side > 0 ? 0 : Math.PI;
        scene.add(m);
      }
    }
  }
}

/** İki direkli tabela; draw(g) 512×256 tuvale çizer. spots: {x, y, z, yaw} */
export function roadSign(scene, spots, draw, { post = "#3b2715", w = 3.0, h = 1.5, glow = 0 } = {}) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d");
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  document.fonts?.ready.then(() => { draw(g); t.needsUpdate = true; });
  const board = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, emissive: "#fff", emissiveMap: t, emissiveIntensity: glow });
  const wood = new THREE.MeshStandardMaterial({ color: post, roughness: 0.9 });
  const postG = new THREE.CylinderGeometry(0.07, 0.08, 2 + h * 0.8 + h / 2, 8);
  const plane = new THREE.PlaneGeometry(w, h);
  const back = new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.06);
  const by = 2 + h * 0.8 - h / 2 + h / 2;
  for (const s of spots) {
    const grp = new THREE.Group();
    grp.position.set(s.x, s.y, s.z);
    grp.rotation.y = s.yaw;
    for (const sx of [-w * 0.43, w * 0.43]) {
      const m = new THREE.Mesh(postG, wood);
      m.position.set(sx, (2 + h * 0.8 + h / 2) / 2, 0);
      grp.add(m);
    }
    const b = new THREE.Mesh(back, wood);
    b.position.set(0, by, -0.035);
    grp.add(b);
    const f = new THREE.Mesh(plane, board);
    f.position.set(0, by, 0.001);
    grp.add(f);
    scene.add(grp);
  }
}

/** Şehir merkezindeki altın motor heykelinin kaidesine iki yüzlü plaket */
export function goldPlaques(scene, G) {
  if (!G) return;
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const g = c.getContext("2d");
  const draw = () => {
    g.fillStyle = "#2a2116";
    g.fillRect(0, 0, 1024, 256);
    g.strokeStyle = "#f0c75e";
    g.lineWidth = 12;
    g.strokeRect(16, 16, 992, 224);
    g.fillStyle = "#f6d77c";
    g.textAlign = "center";
    fitText(g, "Bu oyun hayatımdaki en iyi dostum,", 512, 112, 900, 66, 700);
    fitText(g, "ablam için yapıldı", 512, 196, 900, 66, 700);
  };
  draw();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  document.fonts?.ready.then(() => { draw(); t.needsUpdate = true; });
  const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.5, emissive: "#fff", emissiveMap: t, emissiveIntensity: 0.08 });
  const [w, d, h] = G.size;
  const geo = new THREE.PlaneGeometry(w * 0.86, w * 0.86 / 4);
  for (const side of [1, -1]) {
    const m = new THREE.Mesh(geo, mat);
    // kaide yerelinde ±Y (Blender) = three'de dönmüş ±Z yüzü
    const ox = Math.sin(G.yaw) * 0, oz = d / 2 + 0.012;
    const lx = 0, lz = side * oz;
    m.position.set(G.p[0] + lx * Math.cos(G.yaw) + lz * Math.sin(G.yaw) + ox, G.y - h / 2 - 0.12,
      G.p[1] - lx * Math.sin(G.yaw) + lz * Math.cos(G.yaw));
    m.rotation.y = G.yaw + (side > 0 ? 0 : Math.PI);
    scene.add(m);
  }
}

/** Açık arazi tabelası: ahşap pano */
export function offroadSigns(scene, spots) {
  roadSign(scene, spots, (g) => {
    g.fillStyle = "#5a3a1c";
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = "rgba(0,0,0,.18)";
    for (let y = 0; y < 256; y += 32) g.fillRect(0, y, 512, 3); // tahta araları
    g.strokeStyle = "#f2b705";
    g.lineWidth = 8;
    g.strokeRect(12, 12, 488, 232);
    g.fillStyle = "#f2b705";
    g.textAlign = "center";
    fitText(g, "AÇIK ARAZİ", 256, 112, 440, 96, 800);
    g.fillStyle = "#fff3d6";
    g.font = `600 34px ${FONT}`;
    g.fillText("Yol dışı serbest · ATV'ye uygun", 256, 172);
    g.font = `500 26px ${FONT}`;
    g.fillText("Ağaçlara ve evlere dikkat", 256, 214);
  });
}

/** Yerleşim giriş tabelası (Türkiye usulü): mavi zemin, beyaz yazı */
export function townSigns(scene, spots, name, sub) {
  roadSign(scene, spots, (g) => {
    g.fillStyle = "#1f4fa0";
    g.fillRect(0, 0, 512, 256);
    g.strokeStyle = "#fff";
    g.lineWidth = 8;
    g.strokeRect(12, 12, 488, 232);
    g.fillStyle = "#fff";
    g.textAlign = "center";
    fitText(g, name, 256, 136, 440, 110, 800);
    g.font = `600 34px ${FONT}`;
    g.fillText(sub, 256, 204);
  }, { post: "#8a8f96", w: 2.6, h: 1.3, glow: 0.12 });
}

// ---------- Panolar ----------
// Sıra: Motoriçe kedisi ve Başkan Padros ağırlıkta, reklam seyrek
const KINDS = [
  (g) => drawCat(g), (g) => drawMayor(g, 0), (g) => drawCat(g), (g) => drawMayor(g, 1),
  (g) => drawAd(g), (g) => drawCat(g), (g) => drawMayor(g, 2),
];

export class Billboards {
  /** spots: [{x, z, yaw}] (yaw: panonun baktığı yön, three.js) */
  constructor(scene, renderer, spots) {
    this.group = new THREE.Group();
    this.group.name = "Billboards";
    scene.add(this.group);
    const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const tex = KINDS.map((draw) => {
      const [c, g] = canvas();
      draw(g);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = aniso;
      return t;
    });
    // yazı tipi geç yüklenirse yeniden çiz
    document.fonts?.ready.then(() => KINDS.forEach((draw, i) => { draw(tex[i].image.getContext("2d")); tex[i].needsUpdate = true; }));
    const mats = tex.map((map) => new THREE.MeshStandardMaterial({
      map, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.32, roughness: 0.55,
    }));
    const frame = new THREE.MeshStandardMaterial({ color: "#2b2d31", roughness: 0.6, metalness: 0.5 });
    const PW = 7.2, PH = 3.6, Y0 = 2.8;
    const panel = new THREE.PlaneGeometry(PW, PH);
    const back = new THREE.BoxGeometry(PW + 0.3, PH + 0.3, 0.18);
    const pole = new THREE.CylinderGeometry(0.11, 0.13, Y0 + PH / 2, 8);
    spots.forEach((s, i) => {
      const b = new THREE.Group();
      b.position.set(s.x, s.y || 0, s.z);
      b.rotation.y = s.yaw;
      if (s.s) b.scale.setScalar(s.s);
      const m = new THREE.Mesh(panel, mats[(s.kind ?? i) % mats.length]);
      m.position.set(0, Y0 + PH / 2, 0.1);
      const bk = new THREE.Mesh(back, frame);
      bk.position.set(0, Y0 + PH / 2, 0);
      bk.castShadow = true;
      b.add(m, bk);
      for (const px of [-PW / 3, PW / 3]) {
        const p = new THREE.Mesh(pole, frame);
        p.position.set(px, (Y0 + PH / 2) / 2, -0.15);
        p.castShadow = true;
        b.add(p);
      }
      this.group.add(b);
    });
    // ~70 pano x 4 parça ayrı çizilirdi: malzemeye göre birleşir (çerçeve + her ilan türü bir çağrı)
    bakeStatic(this.group);
    this.group.updateMatrixWorld(true);
    this.group.traverse((o) => { o.matrixAutoUpdate = false; });
  }
}

/** Şehir verisinden pano yerleri: arsaların arka kenarı + teraslar */
export function billboardSpots(city) {
  const spots = [];
  let k = 0;
  for (const L of city.lots) {
    const [x0, z0, x1, z1] = L.rect;
    const cx = L.center[0], cz = L.center[1];
    let nx = L.entry[0] - cx, nz = L.entry[1] - cz;
    const n = Math.hypot(nx, nz) || 1;
    nx /= n; nz /= n;
    // girişe bakan kenarın karşısı: arsanın derinliği boyunca geri
    const depth = Math.abs(nx) > Math.abs(nz) ? (x1 - x0) / 2 : (z1 - z0) / 2;
    const off = Math.abs(depth) - 1.2;
    // yan tarafa kaydır: tente ve makineyi kapatmasın
    const sx = -nz, sz = nx;
    spots.push({ x: cx - nx * off + sx * 5, z: cz - nz * off + sz * 5, yaw: Math.atan2(nx, nz), kind: k++ });
  }
  for (const v of city.views || []) {
    const [x0, z0, x1, z1] = v.rect;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    // terasın bir yan kenarı, plazaya bakar
    const dx = Math.sin(v.yaw), dz = Math.cos(v.yaw); // manzara yönü (yaklaşık)
    const sx = -dz, sz = dx;
    const half = Math.abs(sx) > Math.abs(sz) ? (x1 - x0) / 2 : (z1 - z0) / 2;
    spots.push({ x: cx + sx * (Math.abs(half) - 1.5), z: cz + sz * (Math.abs(half) - 1.5), yaw: Math.atan2(-sx, -sz), kind: k++ });
  }
  // Dış yollar, tepe meydanı ve çatılar (city.py seçer)
  for (const b of city.boards || []) spots.push({ x: b.p[0], z: b.p[1], y: b.y, yaw: b.yaw, s: b.s, kind: k++ });
  return spots;
}

/**
 * Türk bayrağı: kanun ölçüleriyle (G = en; boy 1,5 G; dış ay Ø G/2, merkezi
 * gönderden G/2; iç ay Ø 0,4 G, merkezi 1/16 G ileride; yıldız Ø G/4, iç ay
 * dairesinden 1/3 G uzakta, bir ucu göndere bakar). Rüzgârda dalgalanır.
 * Tepe Meydanı'nın gönderine asılır. Dönüş: update(t).
 */
export function turkFlag(scene, pads) {
  const c = document.createElement("canvas");
  const G = 512;
  c.width = G * 1.5;
  c.height = G;
  const g = c.getContext("2d");
  g.fillStyle = "#e30a17";
  g.fillRect(0, 0, c.width, c.height);
  const cy = G / 2;
  g.fillStyle = "#fff";
  g.beginPath();
  g.arc(G / 2, cy, G / 4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#e30a17";
  g.beginPath();
  g.arc(G / 2 + G / 16, cy, G / 5, 0, Math.PI * 2);
  g.fill();
  // yıldız: çevrel çember Ø G/4, sol kenarı iç ay dairesinin solundan 1/3 G
  const sx = G / 2 + G / 16 - G / 5 + G / 3 + G / 8, R = G / 8, r = R * 0.382;
  g.fillStyle = "#fff";
  g.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = Math.PI + (k * Math.PI) / 5; // ilk uç göndere (sola) bakar
    const rr = k % 2 ? r : R;
    g.lineTo(sx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const W = 2.7, H = 1.8;
  const geo = new THREE.PlaneGeometry(W, H, 18, 8);
  geo.translate(W / 2, 0, 0); // gönder kenarı x = 0
  const base = geo.attributes.position.array.slice();
  const mat = new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.85 });
  const flags = [];
  for (const p of pads) {
    if (!p.island) continue;
    const m = new THREE.Mesh(geo, mat);
    // gönder: city.py'de göbeğin güneydoğu köşesi (Blender c + (ri-1, -(ri-1)))
    m.position.set(p.c[0] + p.island - 1 + 0.06, p.y + 8.55, p.c[1] + p.island - 1);
    m.castShadow = true;
    scene.add(m);
    flags.push(m);
  }
  return (time) => {
    if (!flags.length) return;
    const P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = base[i * 3], y = base[i * 3 + 1];
      const k = x / W; // gönderden uzaklaştıkça daha çok dalgalanır
      P.array[i * 3 + 2] = Math.sin(x * 2.6 - time * 6.5 + y * 0.6) * 0.16 * k + Math.sin(x * 5.1 - time * 9) * 0.04 * k;
      P.array[i * 3 + 1] = y - k * k * 0.12;
    }
    P.needsUpdate = true;
    geo.computeVertexNormals();
  };
}
