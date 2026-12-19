// Ağlama: beş yaya ezilince Başkan Adrian makam odasında Motoriçe'si için ağlar. 16 sn.
// Replikler oyunda (main.js OFFICE_LINES): 0,4 / 3,6 / 7,2 / 10,8 / 13,4 sn.
import {look, person, pose, beside, mouth, label, drawPlus, ADRIAN, THREE, INK} from './lib.js';

const L = look({bg: '#2a2f4a', fog: '#3a3048', fogDensity: 0.02, exposure: 1.0, bloom: [0.3, 0.45, 0.93], focus: 2.6, blur: 6, seed: 41});
const {camera, scene, mix, smooth, at, ease, paint, tex, line, brush, shade, rnd, box, add} = L;

// ---------- oda: ahşap lambri, krem duvar, bordo halı ----------
const wallTex = tex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#e8d9b8'; g.fillRect(0, 0, w, h); brush(g, w, h, '#f1e4c6', 120, 60, 0.35); brush(g, w, h, '#d6c49e', 60, 50, 0.2);
  for (let x = 0; x <= w; x += 128) { g.fillStyle = 'rgba(160,130,90,0.12)'; g.fillRect(x, 0, 40, h); }
}, [3, 1]);
const panel = tex(1024, 512, (g, w, h) => {
  g.fillStyle = '#7a4b2c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) { const x = 20 + i * 250; g.fillStyle = shade('#8a5734', (rnd() - 0.5) * 0.06); g.fillRect(x, 40, 220, h - 80);
    line(g, x, 40, x + 220, 40, 5); line(g, x + 220, 40, x + 220, h - 40, 6); line(g, x + 220, h - 40, x, h - 40, 6); line(g, x, h - 40, x, 40, 5); }
  line(g, 0, 8, w, 8, 8);
}, [3, 1]);
const carpet = tex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#7a1f28'; g.fillRect(0, 0, w, h); brush(g, w, h, '#8c2a33', 100, 50, 0.3);
  g.strokeStyle = '#d9a441'; g.lineWidth = 16; g.strokeRect(60, 60, w - 120, h - 120); g.lineWidth = 6; g.strokeRect(100, 100, w - 200, h - 200);
}, [1, 1]);
const wood = base => tex(512, 512, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 14; k++) { const y = rnd() * h; line(g, 0, y, w, y + (rnd() - 0.5) * 20, 2, 'rgba(67,41,28,0.35)'); }
});
const M = {wall: paint({map: wallTex}), panel: paint({map: panel}), floor: paint({color: '#5e3a26'}), carpet: paint({map: carpet}),
  desk: paint({map: wood('#6e3f22')}), deskTop: paint({map: wood('#5a3119')}), leather: paint({color: '#2b1c1a', roughness: 0.6}),
  brass: paint({color: '#d9a441', metalness: 0.4, roughness: 0.4}), green: paint({color: '#2f6b4a'}), dark: paint({color: '#1d1716'}),
  white: paint({color: '#f2efe8'})};
const RW = 7, RD = 6, RH = 3;
add(new THREE.PlaneGeometry(RW, RD + 4), M.floor, [0, 0, 0], [-Math.PI / 2, 0, 0], false);
add(new THREE.PlaneGeometry(4.2, 3.2), M.carpet, [0, 0.005, 0.4], [-Math.PI / 2, 0, 0], false);
box(RW, RH, 0.2, M.wall, [0, RH / 2, -RD / 2], 0.01);
box(RW, 1.05, 0.06, M.panel, [0, 0.525, -RD / 2 + 0.13], 0.01);
for (const s of [-1, 1]) { box(0.2, RH, RD + 4, M.wall, [s * RW / 2, RH / 2, 0], 0.01); box(0.06, 1.05, RD + 4, M.panel, [s * (RW / 2 - 0.13), 0.525, 0], 0.01); }
box(RW, 0.2, RD + 4, paint({color: '#efe6d2'}), [0, RH, 0], 0.01);
box(RW, 0.12, 0.14, M.desk, [0, RH - 0.12, -RD / 2 + 0.15], 0.01);          // korniş

// pencere (sağ, arka duvar): akşam, şehrin ışıkları
const dusk = tex(512, 768, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#26305e'); grd.addColorStop(0.6, '#c0607a'); grd.addColorStop(1, '#f0a868');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1c1a33'; for (let x = 0; x < w;) { const bw = 40 + rnd() * 60, bh = h * (0.25 + rnd() * 0.35); g.fillRect(x, h - bh, bw, bh);
    g.fillStyle = '#ffd27a'; for (let k = 0; k < 6; k++) if (rnd() < 0.6) g.fillRect(x + 6 + rnd() * (bw - 16), h - bh + 10 + rnd() * (bh - 20), 8, 10); g.fillStyle = '#1c1a33'; x += bw + 4; }
});
const winM = new THREE.MeshBasicMaterial({map: dusk, toneMapped: false}); winM.color.setScalar(0.95);
const WX = 2.2;
add(new THREE.PlaneGeometry(1.4, 1.6), winM, [WX, 1.75, -RD / 2 + 0.11], [0, 0, 0], false);
for (const [w, h, x, y] of [[1.56, 0.1, 0, 0.83], [1.56, 0.12, 0, -0.83], [0.1, 1.7, -0.75, 0], [0.1, 1.7, 0.75, 0], [0.06, 1.6, 0, 0], [1.4, 0.06, 0, 0.2]])
  box(w, h, 0.12, M.white, [WX + x, 1.75 + y, -RD / 2 + 0.14], 0.01);
for (const s of [-1, 1]) box(0.45, 2.3, 0.08, paint({color: '#8c1c2a'}), [WX + s * 1.0, 1.65, -RD / 2 + 0.2], 0.04);   // perdeler

// Atatürk portresi (orta) ve Türk bayrağı (sol)
const portrait = tex(600, 800, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#3d4f6e'); grd.addColorStop(1, '#1d2638'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.fillStyle = '#121620'; g.beginPath(); g.moveTo(80, h); g.quadraticCurveTo(110, 470, 300, 450); g.quadraticCurveTo(490, 470, 520, h); g.fill();   // ceket
  g.fillStyle = '#f2efe6'; g.beginPath(); g.moveTo(250, 470); g.lineTo(300, 600); g.lineTo(350, 470); g.fill();                                    // gömlek
  g.fillStyle = '#2a2a33'; g.beginPath(); g.moveTo(290, 490); g.lineTo(310, 490); g.lineTo(318, 600); g.lineTo(300, 640); g.lineTo(282, 600); g.fill();   // kravat
  g.fillStyle = '#e6d6c0'; g.beginPath(); g.ellipse(300, 330, 105, 135, 0, 0, 7); g.fill();                                                      // yüz
  g.fillStyle = '#b8a48c'; g.beginPath(); g.ellipse(340, 350, 70, 120, 0, 0, 7); g.fill();
  g.fillStyle = '#8f8a86'; g.beginPath(); g.ellipse(300, 225, 110, 55, 0, Math.PI, 0); g.fill();                                                 // geriye taranmış saç
  for (const s of [-1, 1]) { line(g, 300 + s * 25, 300, 300 + s * 75, 292 - 6, 9); line(g, 300 + s * 35, 322, 300 + s * 62, 322, 7, '#2c3a5c'); }   // kaşlar, mavi bakış
  line(g, 300, 330, 292, 385, 5, 'rgba(67,41,28,0.6)'); line(g, 272, 410, 328, 408, 5, 'rgba(67,41,28,0.7)');
  g.fillStyle = '#f3e2b8'; g.font = '900 64px "Arial Black", "DejaVu Sans", sans-serif'; g.textAlign = 'center'; g.fillText('ATATÜRK', w / 2, h - 50);
});
box(1.05, 1.35, 0.06, M.brass, [0, 1.9, -RD / 2 + 0.13], 0.02);
add(new THREE.PlaneGeometry(0.93, 1.23), paint({map: portrait}), [0, 1.9, -RD / 2 + 0.17], [0, 0, 0], false);
const flagTex = tex(1500, 1000, (g, w, h) => {
  const s = w / 90000, oy = h / 2;                                   // resmî oranlar (Vikipedi SVG'si, 90000 x 60000)
  g.fillStyle = '#e30a17'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(22500 * s, oy, 15000 * s, 0, 7); g.fill();
  g.fillStyle = '#e30a17'; g.beginPath(); g.arc(26250 * s, oy, 12000 * s, 0, 7); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath();
  for (const [x, y] of [[30000, 0], [46180, 5257], [36180, -8507], [36180, 8506], [46180, -5258]]) g.lineTo(x * s, oy + y * s);
  g.closePath(); g.fill();
});
const FX = -2.25;
add(new THREE.CylinderGeometry(0.025, 0.025, 2.5, 10), M.brass, [FX, 1.25, -RD / 2 + 0.5]);
add(new THREE.SphereGeometry(0.06, 12, 10), M.brass, [FX, 2.53, -RD / 2 + 0.5]);
const flagGeo = new THREE.PlaneGeometry(1.2, 0.8, 24, 4);
{ const p = flagGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 0.6; p.setZ(i, Math.sin(x * 5.5) * 0.06 * x); p.setY(i, p.getY(i) - x * x * 0.18); } flagGeo.computeVertexNormals(); }
add(flagGeo, paint({map: flagTex, side: THREE.DoubleSide}), [FX + 0.62, 2.05, -RD / 2 + 0.5], [0, -0.25, 0], false);
// kitaplık (sol duvar dibinde)
box(1.3, 2.1, 0.4, M.desk, [-2.9, 1.05, -1.6], 0.02, [0, Math.PI / 2, 0]);
for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) box(0.3, 0.32 + rnd() * 0.08, 0.06, paint({color: ['#8c2a33', '#2f4a6b', '#d9a441', '#3d6b4a', '#e8d9b8'][(i + r) % 5]}), [-2.78, 0.42 + r * 0.48, -2.1 + i * 0.15], 0.01, [0, Math.PI / 2, 0]);

// ---------- makam masası ve koltuk ----------
const DZ = -1.2;
box(2.3, 0.08, 1.05, M.deskTop, [0, 0.72, DZ], 0.02);
box(2.2, 0.68, 0.06, M.desk, [0, 0.36, DZ + 0.48], 0.01);           // ön panel: Başkan'ın bacaklarını saklar
for (const s of [-1, 1]) box(0.5, 0.68, 0.95, M.desk, [s * 0.85, 0.36, DZ], 0.01);
box(0.7, 0.16, 0.03, paint({map: label(L, 'BAŞKAN', {bg: '#1d1716', fg: '#e8c36a', size: 150, border: false})}), [0, 0.6, DZ + 0.52], 0.01);
box(0.9, 1.5, 0.18, M.leather, [0, 1.05, DZ - 0.75], 0.08);          // koltuk sırtı
add(new THREE.CylinderGeometry(0.08, 0.1, 0.03, 16), M.green, [-0.75, 0.775, DZ - 0.1]);   // masa lambası
add(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 8), M.brass, [-0.75, 0.94, DZ - 0.1]);
add(new THREE.CylinderGeometry(0.06, 0.16, 0.14, 20, 1, true), paint({color: '#2f6b4a', side: THREE.DoubleSide}), [-0.75, 1.12, DZ - 0.05]);
const bulb = new THREE.MeshBasicMaterial({color: '#ffe2a8', toneMapped: false}); bulb.color.multiplyScalar(1.6);
add(new THREE.SphereGeometry(0.04, 10, 8), bulb, [-0.75, 1.08, DZ - 0.05], [0, 0, 0], false);
box(0.5, 0.02, 0.35, M.green, [0.15, 0.77, DZ + 0.15], 0.005);        // deri sümen
box(0.2, 0.08, 0.14, M.dark, [0.75, 0.8, DZ - 0.05], 0.02);           // telefon
add(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 12), M.brass, [0.55, 0.82, DZ - 0.2]);
for (let i = 0; i < 4; i++) box(0.21, 0.015, 0.29, M.white, [0.32 + i * 0.01, 0.77 + i * 0.015, DZ + 0.05], 0.002, [0, 0.1 * i, 0]);   // evrak
// mendil kutusu
box(0.22, 0.1, 0.12, paint({color: '#9fc4d9'}), [0.75, 0.81, DZ + 0.25], 0.01);
add(new THREE.SphereGeometry(0.05, 10, 8).scale(1, 0.8, 0.6), M.white, [0.75, 0.88, DZ + 0.25]);

// ---------- Başkan (oturuyor: kesik figür masanın arkasından yükselir) ve çerçeve ----------
const SEAT = -0.12;
const baskan = person(L, {...ADRIAN, face: 'tired'}, [0, SEAT, DZ - 0.38], 2.25, 0.14);
const photo = tex(700, 560, (g, w, h) => {
  const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#ffd6e2'); grd.addColorStop(1, '#ffe9c8'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ff8fb0'; for (const [x, y, r] of [[90, 90, 30], [610, 110, 24], [560, 60, 16]]) { g.beginPath(); g.moveTo(x, y + r * 0.9); g.bezierCurveTo(x - r * 1.6, y - r * 0.4, x - r * 0.4, y - r * 1.4, x, y - r * 0.35); g.bezierCurveTo(x + r * 0.4, y - r * 1.4, x + r * 1.6, y - r * 0.4, x, y + r * 0.9); g.fill(); }
  // kırmızı scooter, sağda
  g.lineWidth = 8; g.strokeStyle = INK;
  for (const x of [400, 600]) { g.beginPath(); g.arc(x, 455, 42, 0, 7); g.fillStyle = '#2b2426'; g.fill(); g.stroke(); g.beginPath(); g.arc(x, 455, 16, 0, 7); g.fillStyle = '#cfcfd6'; g.fill(); }
  g.beginPath(); g.moveTo(380, 440); g.quadraticCurveTo(390, 330, 500, 350); g.lineTo(560, 430); g.lineTo(640, 430); g.quadraticCurveTo(650, 360, 600, 330); g.lineTo(590, 250);
  g.lineTo(560, 250); g.lineTo(570, 330); g.lineTo(520, 400); g.lineTo(440, 400); g.closePath(); g.fillStyle = '#d61f2c'; g.fill(); g.stroke();
  g.beginPath(); g.ellipse(445, 345, 60, 16, -0.05, 0, 7); g.fillStyle = '#d9c39a'; g.fill(); g.stroke();
  line(g, 560, 245, 620, 235, 10);
  // Motoriçe (abla): uzun saç, mutlu
  const p = drawPlus({seed: 9, hair: '#5a2e1a', top: '#e85d8a', topShade: '#c4416b', apron: null, flour: false, buttons: false, zip: false, hat: false, face: 'happy', holding: 'none', longHair: true, wave: 40});
  g.drawImage(p, 0, 0, 1400, 2100, 60, 70, 330, 495);
  g.fillStyle = '#ffffff'; g.fillRect(0, h - 70, w, 70); g.fillStyle = '#7a1f28'; g.font = '900 52px "Arial Rounded MT Bold", "Arial Black", "DejaVu Sans", sans-serif'; g.textAlign = 'center'; g.fillText("Motoriçe'm ♥", w / 2, h - 22);
});
const frame = new THREE.Group(); scene.add(frame);
const fw = 0.42, fh = 0.34;
const fbox = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.06, fh + 0.06, 0.025), M.brass); frame.add(fbox);
const fpic = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), paint({map: photo})); fpic.position.z = 0.014; frame.add(fpic);
const leg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.01), M.brass); leg.position.set(0, -0.08, -0.07); leg.rotation.x = -0.5; frame.add(leg);
frame.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

// ---------- ışık: sıcak lamba, akşam penceresi ----------
scene.add(new THREE.HemisphereLight('#ffe3c4', '#3a2430', 1.0));
const key = new THREE.PointLight('#ffd59a', 2.2, 5, 1.8); key.position.set(-0.9, 1.25, DZ + 0.9); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; scene.add(key);
const ceil = new THREE.PointLight('#ffe7c4', 7, 9, 1.6); ceil.position.set(0, 2.7, 0.6); ceil.castShadow = true; ceil.shadow.mapSize.set(1024, 1024); scene.add(ceil);
const winL = new THREE.PointLight('#ff9a7a', 2.5, 6, 1.8); winL.position.set(WX, 1.8, -RD / 2 + 0.8); scene.add(winL);
const dust = L.dust(50, [-1.5, 0.8, -2.6], [2.5, 2.6, 0.5], '#ffe2b0', 0.02, 0.5);

const talk = t => mouth(t, [[0.4, 3.3], [3.6, 6.8], [7.2, 10.4], [10.8, 13.0], [13.4, 15.6]], 13);
const blink = (t, ...ts) => ts.some(b => t > b && t < b + 0.08);
const head = () => [0, SEAT + 1.39, DZ - 0.38];
const sob = (t, a = 10) => Math.abs(Math.sin(t * 11)) * a;           // hıçkırık: omuzlar sarsılır
// çerçeve: masada yatık (önce), sonra ellerde yüze doğru
const FRAME_DESK = [0.12, 0.79, DZ + 0.1], FRAME_HAND = [0.0, 1.0, DZ - 0.02];
function placeFrame(t) {
  const up = smooth(at(t, 3.5, 4.2)), down = smooth(at(t, 10.3, 10.9));
  const k = up * (1 - down);
  frame.position.set(...mix(FRAME_DESK, FRAME_HAND, k));
  frame.lookAt(camera.position.x, frame.position.y + (1 - k) * 2.5, camera.position.z);
  frame.rotateX(-(1 - k) * 1.2);
  return k;
}

L.play({
  seconds: 16, fps: 30,
  shots: [
    {from: 0, to: 3.4, zoom: {start: 1, creep: 0.18}, focusOn: head,
     camera(t, k) {                                               // geniş: oda, portre, bayrak; Başkan başı önde hıçkırır
       camera.position.set(...mix([0.4, 1.45, 3.3], [0.35, 1.42, 2.9], smooth(k))); camera.lookAt(0, 1.32, -2);
       L.face(baskan); placeFrame(t);
       pose(L, baskan, {face: 'tired', talk: talk(t), tilt: 12, bob: sob(t), tears: 0.6, tearT: t, hankyAt: undefined});
     }},
    {from: 3.4, to: 7.1, fade: 0, zoom: {start: 1.05, punches: [[3.6, 0.1, 0.5]]}, focusOn: head,
     camera(t, k) {                                               // yakın: başını kaldırır, çerçeveyi tutup bakar
       camera.position.set(...mix([0.7, 1.38, 0.85], [0.6, 1.36, 0.65], smooth(k))); camera.lookAt(0.0, 1.17, DZ - 0.3);
       L.face(baskan); const f = placeFrame(t);
       const w = frame.position;
       pose(L, baskan, {face: 'tired', talk: talk(t), tilt: 12 - 16 * smooth(at(t, 3.4, 4.0)), bob: sob(t, 5),
         tears: 0.6 + 0.4 * k, tearT: t, reach: f > 0.2 ? [w.x + 0.26, w.y, w.z] : undefined, reachL: f > 0.2 ? [w.x - 0.26, w.y, w.z] : undefined, blink: blink(t, 5.9)});
     }},
    {from: 7.1, to: 9.5, fade: 0.3, zoom: {start: 1, creep: 0.25}, focusOn: () => frame.position.toArray(),
     camera(t, k) {                                               // ek çekim: çerçeve, "Motoriçe'm"
       placeFrame(t);
       const f = frame.position;
       camera.position.set(f.x + 0.05, f.y + 0.06, f.z + 0.95 - 0.1 * k); camera.lookAt(f.x, f.y + 0.01, f.z);
       L.face(baskan);
       pose(L, baskan, {face: 'tired', talk: talk(t), tears: 1, tearT: t, reach: [f.x + 0.26, f.y, f.z], reachL: [f.x - 0.26, f.y, f.z]});
     }},
    {from: 9.5, to: 12.6, fade: 0, zoom: {start: 1.1, creep: 0.12}, focusOn: head,
     camera(t, k) {                                               // yakın: mendil, "Yavaş sür evladım..."
       camera.position.set(...mix([-0.6, 1.37, 0.6], [-0.55, 1.36, 0.4], smooth(k))); camera.lookAt(0.0, 1.15, DZ - 0.3);
       L.face(baskan); const f = placeFrame(t);
       const h = beside(L, baskan, -0.12, SEAT + 1.33, 0.1);
       pose(L, baskan, {face: 'tired', talk: talk(t), tilt: -3 + 4 * Math.sin(t * 2), bob: sob(t, 6), tears: 1, tearT: t,
         reachL: h, hankyAt: h, reach: f > 0.2 ? [frame.position.x + 0.26, frame.position.y, frame.position.z] : undefined, blink: blink(t, 11.7)});
     }},
    {from: 12.6, to: 16, zoom: {start: 1.1, creep: -0.2}, focusOn: head,
     camera(t, k) {                                               // geri çekilme: başını kaldırır, kararlı: "Altay'ın yayaları kimsesiz değil!"
       camera.position.set(...mix([0.2, 1.4, 1.0], [0.35, 1.5, 3.3], ease(k))); camera.lookAt(0, 1.22 + 0.1 * k, -2);
       L.face(baskan); placeFrame(t);
       const firm = t > 13.3, fist = smooth(at(t, 13.9, 14.2));
       pose(L, baskan, {face: firm ? 'angry' : 'tired', talk: talk(t), tilt: firm ? 0 : 10, bob: firm ? 0 : sob(t, 8), tears: firm ? 0.7 : 1, tearT: t,
         reach: fist > 0 ? beside(L, baskan, 0.35, SEAT + 1.2 + 0.4 * fist, 0.1) : undefined});
     }},
  ],
  world(t) { dust.rotation.y = t * 0.03; dust.position.y = Math.sin(t * 0.7) * 0.05; },
});
