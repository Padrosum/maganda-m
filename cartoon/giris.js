// Giriş: Adrian Padros, ablasına (Motoriçe'sine) aldığı fiyonklu kırmızı scooter'ın yanında. 13 sn.
// Replikler oyunda (main.js GIRIS_LINES): 0,4 sn "Ablam sonunda bu kırmızı motora sahip oldu." 7,6 sn "Onu kutluyorum, Hayırlı uğurlu olsun!"
import {look, model, street, sky, bow, confetti, person, pose, beside, mouth, ADRIAN, THREE} from './lib.js';

const L = look({bg: '#bfe0f2', fog: '#e8dcc8', fogDensity: 0.022, exposure: 0.95, bloom: [0.25, 0.4, 0.92], focus: 3, blur: 5, seed: 21});
const {camera, scene, mix, smooth, at, ease} = L;
sky(L, '#7fc0ea', '#f3e6cf', {sun: '#fff6d8', clouds: 10});
street(L, {seed: 3});

const X0 = 5, Z0 = 4.7, G = 0.16;                                  // kaldırım üstü
const scooter = await model(L, 'makam', {at: [X0, G, Z0], yaw: Math.PI / 2});
const seat = [X0 + 0.39, G + 0.86, Z0];
const ribbon = bow(L, '#ffd23a', 1.25); ribbon.position.set(seat[0], seat[1] + 0.1, seat[2]);
// selenin üstünden geçen kurdele
const band = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.62), L.paint({color: '#ffd23a', roughness: 0.55}));
band.position.set(seat[0], seat[1] + 0.01, seat[2]); scene.add(band);

const adrian = person(L, {...ADRIAN}, [X0 + 1.35, G, Z0 - 0.25]);
const sparkle = L.dust(40, [X0 - 1, G + 0.4, Z0 - 0.6], [X0 + 1.2, G + 1.6, Z0 + 0.6], '#fff2b0', 0.05, 0.9);
const pop = confetti(L, 160, [X0 - 2, 1.2, Z0 - 2.2], [X0 + 3, 2.6, Z0 + 0.6]);

scene.add(new THREE.HemisphereLight('#fff3df', '#8a8a7a', 1.15));
const sun = new THREE.DirectionalLight('#ffe7c2', 1.6); sun.position.set(X0 - 6, 9, Z0 - 7); sun.target.position.set(X0, 0, Z0);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = sun.shadow.camera.bottom = -8; sun.shadow.camera.right = sun.shadow.camera.top = 8; sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

const talk = t => mouth(t, [[0.4, 3.3], [7.6, 10.6]]);
const blink = (t, ...ts) => ts.some(b => t > b && t < b + 0.08);
const head = () => [adrian.position.x, 1.35, adrian.position.z];

// Kadraj: oyun üstte ve altta %12 siyah bant koyar; baş ekran yüksekliğinin %30-45'inde kalmalı.
L.play({
  seconds: 13, fps: 30,
  shots: [
    {from: 0, to: 2.5, zoom: {start: 1, punches: [[0.1, 0.1, 0.8]]}, focusOn: () => [X0 + 0.7, 1, Z0],
     camera(t, k) {                                               // orta plan: Adrian sağ eliyle scooter'ı gösterir
       camera.position.set(...mix([X0 + 0.2, 1.3, Z0 - 3.9], [X0 + 0.35, 1.3, Z0 - 3.6], smooth(k))); camera.lookAt(X0 + 0.6, 0.92, Z0);
       L.face(adrian);
       const p = smooth(at(t, 0.3, 0.8));
       pose(L, adrian, {talk: talk(t), reach: beside(L, adrian, 0.35 + 0.25 * p, 0.75 + 0.3 * p, 0.1), lean: 3 * p, blink: blink(t, 1.6)});
     }},
    {from: 2.5, to: 4.7, fade: 0, zoom: {start: 1, punches: [[2.6, 0.1, 0.5]]}, focusOn: head,
     camera(t, k) {                                               // yakın: gururlu Adrian
       camera.position.set(...mix([X0 + 2.0, 1.25, Z0 - 3.0], [X0 + 1.9, 1.25, Z0 - 2.75], smooth(k))); camera.lookAt(X0 + 1.1, 1.17, Z0 - 0.2);
       L.face(adrian);
       const done = t > 3.35;
       pose(L, adrian, {face: done ? 'happy' : 'smirk', talk: done ? undefined : talk(t), tilt: -4 + 6 * smooth(at(t, 2.5, 3.2)), lean: 2, blink: blink(t, 3.3)});
     }},
    {from: 4.7, to: 7.5, zoom: {start: 1, creep: 0.2}, focusOn: () => [X0, 0.8, Z0],
     camera(t, k) {                                               // kahraman çekimi: alçaktan scooter ve fiyonk, yavaş dönüş
       const a = 0.25 - 0.55 * smooth(k);
       camera.position.set(X0 + 0.35 + Math.sin(a) * 3.6, 0.6 + 0.15 * k, Z0 - Math.cos(a) * 3.6); camera.lookAt(X0 + 0.35, 0.8, Z0);
       L.face(adrian);
       pose(L, adrian, {face: 'happy', lean: -2 + 2 * Math.sin(t * 2)});
     }},
    {from: 7.5, to: 10.4, fade: 0, zoom: {start: 1.05, punches: [[9.0, 0.12, 0.4]]}, focusOn: head,
     camera(t, k) {                                               // yakın: "Onu kutluyorum..."
       camera.position.set(...mix([X0 + 0.4, 1.25, Z0 - 3.0], [X0 + 0.5, 1.25, Z0 - 2.8], smooth(k))); camera.lookAt(X0 + 0.95, 1.12, Z0 - 0.2);
       L.face(adrian);
       const cheer = t > 9.0;
       pose(L, adrian, {face: cheer ? 'happy' : 'smirk', talk: talk(t), wave: cheer ? 30 + 14 * Math.sin(t * 17) : undefined, tilt: 3 * Math.sin(t * 3), blink: blink(t, 8.4)});
     }},
    {from: 10.4, to: 13, zoom: {start: 1.05, creep: -0.15}, focusOn: () => [X0 + 0.7, 1, Z0],
     camera(t, k) {                                               // geri çekil: konfeti, iki kol havada
       camera.position.set(...mix([X0 + 0.2, 1.35, Z0 - 4.2], [X0 + 0.1, 1.5, Z0 - 5.2], ease(k))); camera.lookAt(X0 + 0.6, 0.95, Z0);
       L.face(adrian);
       const up = smooth(at(t, 10.4, 10.9)), jump = Math.max(0, Math.sin((t - 10.4) * 7)) * 30, y = 1.0 + 0.95 * up;
       pose(L, adrian, {face: 'happy', talk: talk(t) || undefined, bob: -jump, reach: beside(L, adrian, 0.42, y), reachL: beside(L, adrian, -0.42, y)});
     }},
  ],
  world(t) {
    sparkle.visible = t > 4.6 && t < 7.6; sparkle.rotation.y = t * 0.2; sparkle.position.y = Math.sin(t * 2) * 0.05;
    pop(t, 9.0);
    ribbon.rotation.z = Math.sin(t * 3) * 0.04;
  },
});
