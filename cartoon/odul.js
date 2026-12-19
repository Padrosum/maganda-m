// Ödül: Başkan Adrian, Altay'ın on kedisini doyuran oyuncuyu altın motor heykelinin meydanında kutlar ve İmpala'yı hediye eder. 14 sn.
// Replikler oyunda (main.js CUT_LINES): 0,4 / 3,6 / 6,6 / 8,6 / 11,2 sn.
import {look, model, bounds, street, sky, bow, confetti, person, pose, beside, mouth, cat, catPose, label, ADRIAN, THREE} from './lib.js';

const L = look({bg: '#bfe0f2', fog: '#efdcc0', fogDensity: 0.018, exposure: 0.95, bloom: [0.3, 0.45, 0.9], focus: 4, blur: 5, seed: 33});
const {camera, scene, mix, smooth, at, ease, paint, tex, line, shade, rnd, box, add} = L;
sky(L, '#78b9e6', '#f6e2c2', {sun: '#fff3cf', clouds: 9});
street(L, {road: 14, side: 4, lamps: false, seed: 5});
const G = 0.165;
// meydan taşı: yolu ve kaldırımları örter
const plaza = tex(1024, 1024, (g, w, h) => {
  const n = 6, t = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = shade((i + j) % 2 ? '#d9c7a6' : '#cdb995', (rnd() - 0.5) * 0.06); g.fillRect(i * t, j * t, t, t); }
  for (let i = 0; i <= n; i++) { line(g, i * t, 0, i * t, h, 5); line(g, 0, i * t, w, i * t, 5); }
  g.strokeStyle = 'rgba(67,41,28,0.5)'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h / 2, w * 0.42, 0, 7); g.stroke();
}, [20, 3.5]);
add(new THREE.PlaneGeometry(80, 14), paint({map: plaza}), [0, G, 0], [-Math.PI / 2, 0, 0], false);

// altın motor heykeli, kaidesiyle
const PX = 0.6, PZ = 8.5;
const stone = paint({color: '#b9a88e'}), stoneDark = paint({color: '#8f7f68'});
box(3.0, 0.5, 3.0, stoneDark, [PX, G + 0.25, PZ], 0.04);
box(2.4, 1.3, 2.4, stone, [PX, G + 1.15, PZ], 0.04);
box(2.7, 0.18, 2.7, stoneDark, [PX, G + 1.86, PZ], 0.03);
const plaque = paint({map: label(L, 'ALTAY', {bg: '#6b5a44', fg: '#f3d27a', size: 150})});
box(1.4, 0.4, 0.03, plaque, [PX, G + 1.15, PZ - 1.21], 0.01);
const gold = paint({color: '#e9b53b', metalness: 0.55, roughness: 0.32, emissive: '#5a3a00', emissiveIntensity: 0.25});
const statue = await model(L, 'r1', {at: [PX, G + 1.95, PZ], yaw: Math.PI / 2 + 0.35, scale: 1.35, paint: () => gold});

// Başkan ve kediler
const baskan = person(L, {...ADRIAN}, [0.9, G, 3.2]);
const furs = [['#f0a24a', '#ffffff'], ['#5b5560', '#e9e4ec'], ['#ffffff', '#f6d7b0'], ['#2b2426', '#ffffff'], ['#d9a066', '#fff3e0'], ['#a8a8b0', '#ffffff']];
const spots = [[0.05, 2.5], [1.75, 2.75], [-0.6, 3.4], [2.4, 3.6], [0.4, 1.95], [-1.3, 2.6]];
const cats = spots.map(([x, z], i) => cat(L, {fur: furs[i][0], patch: furs[i][1], stripes: i % 2 === 0, eyes: 'open'}, [x, G, z], 0.36 + (i % 3) * 0.04));

// İmpala: kurdeleli, sağdan (izleyiciye göre) gelir
const impala = await model(L, 'impala', {at: [-14, G, 4.6], yaw: -Math.PI / 2});
const ib = bounds(impala);
const red = paint({color: '#d61f2c', roughness: 0.5});
const ribbonA = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, ib.max.z - ib.min.z + 0.04), red);
const bandH = ib.max.y - (G + 0.45), ribbonB = new THREE.Mesh(new THREE.BoxGeometry(0.22, bandH, 0.03), red);
const car = new THREE.Group(); scene.add(car);
const roofY = ib.max.y;
ribbonA.position.set(0, roofY + 0.01, 0); car.add(ribbonA);
for (const s of [-1, 1]) { const r = ribbonB.clone(); r.position.set(0, G + 0.45 + bandH / 2, s * ((ib.max.z - ib.min.z) / 2 + 0.01)); car.add(r); }
const gift = bow(L, '#d61f2c', 3.0); scene.remove(gift); gift.position.set(0, roofY + 0.2, 0); car.add(gift);
car.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
const wheels = ['Wheel_FL', 'Wheel_FR', 'Wheel_Rear', 'Wheel_RL', 'Wheel_RR'].map(n => impala.getObjectByName(n)).filter(Boolean);
const CAR_STOP = -3.6;
const carX = t => { const k = smooth(at(t, 8.7, 11.0)); return -14 + (CAR_STOP + 14) * k; };

const pop = confetti(L, 220, [-6, 1.5, 2], [3, 3.2, 6]);
scene.add(new THREE.HemisphereLight('#fff3df', '#8a8070', 1.1));
const sun = new THREE.DirectionalLight('#ffe2b8', 1.7); sun.position.set(6, 10, -6); sun.target.position.set(0, 0, 4);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -12, right: 12, top: 12, bottom: -12}); sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

const talk = t => mouth(t, [[0.4, 3.4], [3.6, 6.4], [6.6, 8.4], [8.6, 10.9], [11.2, 13.8]]);
const blink = (t, ...ts) => ts.some(b => t > b && t < b + 0.08);
const head = () => [baskan.position.x, 1.4, baskan.position.z];
function catsAct(t, happy = false) {
  cats.forEach((c, i) => { L.face(c); catPose(L, c, {tail: Math.sin(t * (2 + i * 0.3) + i), eyes: happy || (t > 6.6 && i % 2) ? 'happy' : (t % 3.1 + i * 0.4) % 3.1 < 0.1 ? 'shut' : 'open'}); });
}

L.play({
  seconds: 14, fps: 30,
  shots: [
    {from: 0, to: 3.0, zoom: {start: 1, creep: 0.12}, focusOn: head,
     camera(t, k) {                                               // geniş: heykel arkada, Başkan kedilerle el sallar
       camera.position.set(...mix([0.4, 1.4, -2.0], [0.5, 1.38, -1.6], smooth(k))); camera.lookAt(0.8, 1.2, 4);
       L.face(baskan); catsAct(t);
       pose(L, baskan, {talk: talk(t), wave: t < 1.4 ? 30 + 14 * Math.sin(t * 17) : undefined, blink: blink(t, 1.9)});
     }},
    {from: 3.0, to: 6.5, fade: 0, zoom: {start: 1.05, punches: [[3.6, 0.1, 0.5]]}, focusOn: head,
     camera(t, k) {                                               // yakın: kediler bizim canımız (kedilere uzanır)
       camera.position.set(...mix([2.2, 1.25, 0.6], [2.0, 1.22, 0.85], smooth(k))); camera.lookAt(0.95, 1.05, 3.1);
       L.face(baskan); catsAct(t);
       const p = smooth(at(t, 3.7, 4.2));
       pose(L, baskan, {talk: talk(t), reach: t > 3.7 ? beside(L, baskan, 0.25 + 0.25 * p, 1.0 - 0.35 * p, 0.2) : undefined, lean: 4 * p, tilt: 5 * p, blink: blink(t, 5.4)});
     }},
    {from: 6.5, to: 8.6, zoom: {start: 1, punches: [[6.6, 0.15, 0.4]]}, focusOn: () => [0.4, 0.4, 2.2],
     camera(t, k) {                                               // alçak: kediler önde, "Tebrikler!" kollar havada
       camera.position.set(...mix([-0.2, 0.45, -0.4], [-0.1, 0.5, -0.1], smooth(k))); camera.lookAt(0.6, 0.85, 3.2);
       L.face(baskan); catsAct(t, true);
       const up = smooth(at(t, 6.6, 6.9)), y = 1.0 + 0.9 * up;
       pose(L, baskan, {face: 'happy', talk: talk(t) || undefined, reach: beside(L, baskan, 0.42, y), reachL: beside(L, baskan, -0.42, y), bob: -Math.max(0, Math.sin((t - 6.6) * 7)) * 25});
     }},
    {from: 8.6, to: 11.2, fade: 0, zoom: {start: 1, creep: 0.1}, focusOn: () => [carX(8.6 + 2.4 * 0.5), 1, 4.6],
     camera(t, k) {                                               // "küçük bir hediye": Başkan gösterir, İmpala yanaşır
       camera.position.set(...mix([1.3, 1.5, -4.6], [1.0, 1.45, -4.3], smooth(k))); camera.lookAt(-1.2, 1.0, 4.2);
       L.face(baskan); catsAct(t);
       const p = smooth(at(t, 8.7, 9.2));
       pose(L, baskan, {face: t > 10.6 ? 'happy' : 'smirk', talk: talk(t), reach: beside(L, baskan, 0.3 + 0.35 * p, 1.0 + 0.4 * p), blink: blink(t, 10.0)});
     }},
    {from: 11.2, to: 14, zoom: {start: 1, creep: 0.1}, focusOn: () => [CAR_STOP, 1, 4.6],
     camera(t, k) {                                               // İmpala'nın çevresinde dönüş, konfeti
       const a = -0.9 + 0.75 * ease(k), r = 7.4;
       camera.position.set(CAR_STOP + 1.4 + Math.sin(a) * r, 1.7, 4.4 - Math.cos(a) * r); camera.lookAt(CAR_STOP + 1.6, 1.0, 4.2);
       L.face(baskan); catsAct(t, true);
       pose(L, baskan, {face: 'happy', talk: talk(t) || undefined, reachL: beside(L, baskan, -0.45, 1.9), wave: 30 + 14 * Math.sin(t * 17)});
     }},
  ],
  world(t) {
    const x = carX(t); car.position.set(x, 0, 4.6); impala.position.x = x;
    const roll = (x + 14) / 0.34; wheels.forEach(w => { w.rotation.x = roll; });
    car.position.y = 0; gift.rotation.z = Math.sin(t * 3) * 0.04;
    pop(t, 11.2);
    statue.rotation.y = Math.PI / 2 + 0.35;
  },
});
