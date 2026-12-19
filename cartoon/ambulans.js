// Ambulans: akşam sokağı, devrik ZX-6R, kasklı motorcu yerde. 112 gelir, Elif ve Mert sedyeyle yaralıyı alır, ambulans uzaklaşır. 17 sn.
// Replikler oyunda (main.js AMB_LINES): 0,4 / 4,2 / 7,2 / 9,4 / 11,6 / 14,2 sn.
import {look, model, bounds, street, sky, person, pose, beside, mouth, THREE} from './lib.js';

const L = look({bg: '#1b2140', fog: '#2a2c4a', fogDensity: 0.03, exposure: 1.2, bloom: [0.55, 0.5, 0.82], focus: 4, blur: 5, seed: 57});
const {camera, scene, mix, smooth, at, ease, paint, add, box} = L;
sky(L, '#141a3a', '#d27a6a', {clouds: 4});
const st = street(L, {evening: true, seed: 8, lamps: (x, z) => !(z > 0 && Math.abs(x - 1) < 1)});

// ---------- kaza: yatan motor ve motorcu ----------
const bike = await model(L, 'zx6r', {at: [-2.2, 0, 2.3], yaw: 0.9});
bike.rotateZ(1.42); bike.updateMatrixWorld(true);
{ const b = bounds(bike); bike.position.y -= b.min.y - 0.02; }
const debris = paint({color: '#3aa640'}); for (const [x, z, r] of [[-1.2, 1.7, 0.3], [-0.8, 2.6, 1.2], [-1.6, 3.0, 2]]) box(0.16, 0.03, 0.1, debris, [x, 0.015, z], 0.01, [0, r, 0]);
const RIDER = {seed: 12, hair: '#1b1414', top: '#1f6b34', topShade: '#14482a', apron: null, flour: false, buttons: false, zip: true, hat: false, face: 'tired', holding: 'none', helmet: '#2a8a3e'};
const rider = person(L, RIDER, [0.4, 0, 1.6], 1.74, 0.3);
const ELIF = {seed: 21, hair: '#3a2014', top: '#24376b', topShade: '#18264d', apron: null, flour: false, buttons: false, zip: true, hat: false, face: 'smirk', holding: 'none', longHair: true, stripes: '#d8f23a', badge: '112', badgeColour: '#ff5a4a'};
const MERT = {...ELIF, seed: 22, hair: '#1b1414', longHair: false, face: 'angry'};
const elif = person(L, ELIF, [6.5, 0, -0.2], 1.74, 0.34), mert = person(L, MERT, [6.0, 0, -3.0], 1.8, 0.34);

// ---------- ambulans ----------
const amb = await model(L, 'ambulance', {at: [-40, 0, -1.6], yaw: -Math.PI / 2});
const flashR = [], flashB = [], heads = [];
amb.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) {
  if (m.name === 'Amb_LightRed') { m.emissive = new THREE.Color('#ff2a1a'); flashR.push(m); }
  if (m.name === 'Amb_LightBlue') { m.emissive = new THREE.Color('#2a5cff'); flashB.push(m); }
  if (m.name === 'Amb_Head') { m.emissive = new THREE.Color('#fff2d0'); m.emissiveIntensity = 1.5; heads.push(m); }
} });
{ const s = amb.getObjectByName('Stretcher'); if (s) s.visible = false; }
const doorL = amb.getObjectByName('Door_RL'), doorR = amb.getObjectByName('Door_RR');
const wheels = ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'].map(n => amb.getObjectByName(n)).filter(Boolean);
const lr = new THREE.PointLight('#ff2a1a', 0, 14, 2), lb = new THREE.PointLight('#2a5cff', 0, 14, 2);
lr.position.set(-0.5, 3.1, -1.6); lb.position.set(0.5, 3.1, -1.6); amb.add(lr, lb);
const STOP = 5.0;
const ambX = t => t < 4.6 ? -40 + (STOP + 40) * (1 - Math.pow(1 - at(t, 0, 4.6), 2.2)) : t < 14.3 ? STOP : STOP + 40 * Math.pow(at(t, 14.3, 17.5), 1.8);

// ---------- sedye: beyaz şilte, turuncu kemerler, tekerlekli ayak ----------
const stretcher = new THREE.Group(); scene.add(stretcher);
const sm = {mat: paint({color: '#f2f2ee'}), frame: paint({color: '#b9bcc4', metalness: 0.1}), belt: paint({color: '#f08a24'}), wheel: paint({color: '#222'})};
const part = (geo, m, p) => { const o = new THREE.Mesh(geo, m); o.position.set(...p); o.castShadow = o.receiveShadow = true; stretcher.add(o); return o; };
part(new THREE.BoxGeometry(1.95, 0.12, 0.58), sm.mat, [0, 0.78, 0]);
part(new THREE.BoxGeometry(2.0, 0.05, 0.62), sm.frame, [0, 0.7, 0]);
for (const x of [-0.45, 0.35]) part(new THREE.BoxGeometry(0.1, 0.13, 0.6), sm.belt, [x, 0.79, 0]);
for (const sx of [-0.75, 0.75]) for (const sz of [-0.24, 0.24]) { part(new THREE.BoxGeometry(0.04, 0.6, 0.04), sm.frame, [sx, 0.38, sz]); part(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14), sm.wheel, [sx, 0.06, sz]).rotation.x = Math.PI / 2; }
// sedye yolu: içeride -> kapının önü -> yaralının yanı -> geri
const IN = [STOP - 1.4, 0, -1.6], DOOR = [STOP - 4.2, 0, -1.6], BY = [0.4, 0, 0.75];
function track(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, pa] = keys[i - 1], [b, pb] = keys[i]; return mix(pa, pb, smooth(at(t, a, b))); }
  return keys[keys.length - 1][1];
}
const stretcherAt = t => track(t, [[7.5, IN], [8.3, DOOR], [9.3, BY], [11.7, BY], [12.6, DOOR], [13.3, IN]]);
const elifAt = t => track(t, [[4.9, [STOP + 1.2, 0, -0.25]], [6.6, [DOOR[0] - 0.6, 0, -0.2]], [7.5, [DOOR[0] - 0.6, 0, -0.2]], [8.3, [DOOR[0] - 1.1, 0, -0.9]], [9.3, [BY[0] - 1.2, 0, 0.55]], [11.7, [BY[0] - 1.2, 0, 0.55]], [12.6, [DOOR[0] - 1.1, 0, -0.9]], [13.3, [DOOR[0] - 0.7, 0, -0.3]]]);
const mertAt = t => track(t, [[4.9, [STOP + 2.0, 0, -0.3]], [6.0, [1.2, 0, 2.4]], [11.7, [1.2, 0, 2.4]], [12.6, [DOOR[0] + 0.2, 0, -0.1]], [13.3, [DOOR[0] + 0.6, 0, -0.2]]]);
const lifted = t => smooth(at(t, 10.9, 11.4));

// ---------- ışık: akşam, sokak lambaları, çakarlar ----------
scene.add(new THREE.HemisphereLight('#7f8fd8', '#2a1b2e', 1.3));
const moon = new THREE.DirectionalLight('#9fb0ff', 0.9); moon.position.set(-6, 9, 8); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
Object.assign(moon.shadow.camera, {left: -14, right: 14, top: 14, bottom: -14}); scene.add(moon);
for (const p of st.lamps.filter(([x]) => Math.abs(x) < 22)) { const l = new THREE.PointLight('#ffc98f', 9, 13, 1.8); l.position.set(...p); scene.add(l); }

const talkM = t => mouth(t, [[4.2, 6.9], [9.4, 11.5], [14.2, 16.4]]);
const talkE = t => mouth(t, [[0.4, 3.9], [7.2, 9.3], [11.6, 14.0]]);
const walkPose = (moving, t) => moving ? {walk: t * 9.5, bob: -Math.abs(Math.sin(t * 9.5)) * 16} : {};
let prevE = null, prevM = null;
function crew(t) {
  const inCab = t < 4.85 || t > 13.6;
  elif.visible = mert.visible = !inCab;
  const e = elifAt(t), m = mertAt(t), kneel = t > 6.1 && t < 11.6;
  const em = prevE && Math.hypot(e[0] - prevE[0], e[2] - prevE[2]) > 0.004, mm = prevM && Math.hypot(m[0] - prevM[0], m[2] - prevM[2]) > 0.004;
  prevE = e; prevM = m;
  elif.position.set(e[0], 1.74 * 2100 / 2000 / 2, e[2]);
  mert.position.set(m[0], 1.8 * 2100 / 2000 / 2 - (kneel ? 0.42 : 0), m[2]);
  L.face(elif); L.face(mert);
  const s = stretcher.position;
  const pushE = t > 7.5 && t < 13.3 ? [s.x + (e[0] < s.x ? -0.95 : 0.95), 0.86, s.z] : undefined;
  const liftE = t > 10.0 && t < 11.6 ? [rider.position.x - 0.3, 0.5 + 0.4 * lifted(t), rider.position.z] : undefined;
  pose(L, elif, {...walkPose(em, t), talk: talkE(t), face: 'smirk', reach: liftE || pushE, reachL: liftE ? [rider.position.x - 0.6, 0.5 + 0.4 * lifted(t), rider.position.z] : undefined});
  const touch = kneel ? [rider.position.x + 0.15, rider.position.y + 0.15, rider.position.z] : undefined;
  pose(L, mert, {...walkPose(mm, t), talk: talkM(t), face: t > 9.4 && t < 11.5 ? 'angry' : 'smirk', reach: touch, reachL: t > 10.0 && t < 11.6 ? [rider.position.x + 0.5, rider.position.y + 0.1, rider.position.z] : undefined, lean: kneel ? -8 : 0});
}
function riderPose(t) {
  const k = lifted(t), s = stretcher.position;
  const onS = t > 11.4;
  const p = onS ? [s.x, 0.86 + 0.2, s.z] : mix([0.4, 0.2, 1.6], [BY[0], 0.86 + 0.2, BY[2]], k);
  rider.position.set(...p);
  rider.visible = !(t > 13.25);
  rider.lookAt(camera.position); rider.rotateZ(Math.PI / 2 - 0.05); rider.userData.turned = true;
  pose(L, rider, {face: 'tired', collarBrace: t > 9.0, blink: true});
}

L.play({
  seconds: 17, fps: 30,
  shots: [
    {from: 0, to: 3.7, zoom: {start: 1, creep: 0.2}, focusOn: () => [amb.position.x, 1.5, -1.6],
     camera(t, k) {                                               // alçak: yatan motorcunun arkasından yaklaşan ambulans
       camera.position.set(3.3, 0.5, 3.3); camera.lookAt(-6, 0.95, 0.2);
       riderPose(t); crew(t);
     }},
    {from: 3.7, to: 7.3, fade: 0, zoom: {start: 1, creep: 0.12}, focusOn: () => [1.5, 0.8, 1.5],
     camera(t, k) {                                               // geniş: ambulans durur, ekip iner, Mert yaralının başında
       camera.position.set(...mix([3.4, 1.6, 8.6], [3.2, 1.55, 8.0], smooth(k))); camera.lookAt(2.4, 0.9, 0);
       riderPose(t); crew(t);
     }},
    {from: 7.3, to: 9.5, fade: 0, zoom: {start: 1, creep: 0.12}, focusOn: () => stretcher.position.toArray(),
     camera(t, k) {                                               // arka kapılar açılır, sedye çıkar
       camera.position.set(...mix([-3.4, 1.45, -3.6], [-3.1, 1.45, -3.2], smooth(k))); camera.lookAt(1.4, 0.9, -0.4);
       riderPose(t); crew(t);
     }},
    {from: 9.5, to: 11.7, fade: 0, zoom: {start: 1, punches: [[10.9, 0.12, 0.4]]}, focusOn: () => rider.position.toArray(),
     camera(t, k) {                                               // yukarıdan: "Bir, iki, üç!" yaralı sedyeye
       camera.position.set(...mix([2.3, 4.4, 5.3], [2.2, 4.5, 5.1], smooth(k))); camera.lookAt(0.3, 0.4, 1.25);
       riderPose(t); crew(t);
     }},
    {from: 11.7, to: 14.3, fade: 0.25, zoom: {start: 1, creep: 0.1}, focusOn: () => stretcher.position.toArray(),
     camera(t, k) {                                               // sedye ambulansa, kapılar kapanır
       camera.position.set(...mix([-2.2, 1.6, 5.2], [-2.6, 1.6, 5.0], smooth(k))); camera.lookAt(1.6, 0.9, -1.2);
       riderPose(t); crew(t);
     }},
    {from: 14.3, to: 17, zoom: {start: 1, creep: 0.1}, focusOn: () => [-2.2, 0.4, 2.3],
     camera(t, k) {                                               // devrik motor önde, ambulans uzaklaşır
       camera.position.set(...mix([-4.8, 0.7, 4.6], [-4.9, 0.75, 4.8], smooth(k))); camera.lookAt(6, 1.0, -0.6);
       riderPose(t); crew(t);
     }},
  ],
  world(t) {
    const x = ambX(t); amb.position.x = x;
    wheels.forEach(w => { w.rotation.x = -(x + 40) / 0.37; });
    const ph = (t * 2.2) % 1, r = ph < 0.5 && ((ph * 8) | 0) % 2 === 0, b = ph >= 0.5 && (((ph - 0.5) * 8) | 0) % 2 === 0;
    flashR.forEach(m => { m.emissiveIntensity = r ? 6 : 0.3; }); flashB.forEach(m => { m.emissiveIntensity = b ? 6 : 0.3; });
    lr.intensity = r ? 18 : 0; lb.intensity = b ? 18 : 0;
    const open = smooth(at(t, 7.0, 7.6)) * (1 - smooth(at(t, 13.2, 13.8)));
    if (doorL) doorL.rotation.y = -1.75 * open; if (doorR) doorR.rotation.y = 1.75 * open;
    stretcher.position.set(...stretcherAt(t));
    stretcher.visible = t > 7.45 && t < 13.35;
  },
});
