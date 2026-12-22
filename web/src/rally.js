// Başkan Adrian Padros & Motoriçe Miting Alanı: sahneyi kuzeybatı parkına
// (Park 0) yerleştirir, kürsüdeki Başkan'ı ve önündeki coşkulu kalabalığı
// canlandırır; yaklaşınca ve kornaya basınca sloganlar attırır.
import * as THREE from "three";
import { speak } from "./voice.js";

const CURB = 0.21; // park çimi + bordür üstü (0.15 + 0.06)
const GOLD = "#f2ae2e";
const PINK = "#ff68a8";

const SPEECH_LINES = [
  "Her şey Motoriçe'm için!",
  "Bu şehrin yolları bizim!",
  "Egzoz sesi özgürlüktür!",
  "Tekel açık, depolar dolu olsun!",
  "Kaskını tak, gazı aç!",
  "Motoriçe ile daha hızlı yarınlara!",
];

const CROWD_LINES = [
  "BAŞKAAAN!",
  "VUTUTUTU!",
  "MOTORİÇE!",
  "HELAL OLSUN!",
  "PADROS! PADROS!",
];

const HONK_SPEECH = [
  "İşte benim motorcu kardeşim!",
  "Bas kornaya, şehir duysun!",
  "Motorlar çalışsın, yollar şenlensin!",
];

const rnd = (a) => a[Math.floor(Math.random() * a.length)];

export class Rally {
  constructor(scene, data, gltf, sfx, bubbles, { shadows = true } = {}) {
    this.sfx = sfx;
    this.bubbles = bubbles;
    this.data = data;
    this.t = 0;
    this.cool = 0;
    this.crowdCool = 0;
    this.cheer = 0;
    this.lineIdx = 0;
    this.obj = null;
    this.crowdUnits = [];
    if (!data || !gltf) return;

    const root = (this.obj = gltf.scene);
    root.position.set(data.p[0], CURB, data.p[1]);
    root.rotation.y = data.yaw || 0;

    root.traverse((o) => {
      if (!o.isMesh) return;
      const inAdrian = o.name.startsWith("Adrian");
      o.castShadow = shadows && inAdrian;
      o.receiveShadow = !inAdrian;
    });

    scene.add(root);
    root.updateMatrixWorld(true);

    this.adrian = root.getObjectByName("Adrian");
    this.head = root.getObjectByName("Adrian_Head");
    this.armL = root.getObjectByName("Adrian_Shoulder_L");
    this.armR = root.getObjectByName("Adrian_Shoulder_R");

    this.base = {
      hy: this.head ? this.head.rotation.y : 0,
      alx: this.armL ? this.armL.rotation.x : 0,
      alz: this.armL ? this.armL.rotation.z : 0,
      arx: this.armR ? this.armR.rotation.x : 0,
      arz: this.armR ? this.armR.rotation.z : 0,
    };

    // Neşeli miting kalabalığı (sahne önü: Three.js +Z yönü)
    this.#spawnCrowd(root);
    // Sahne spot ışığı (gece/alacakaranlıkta pankart ve Başkan'ı aydınlatır)
    const stageLight = new THREE.PointLight(0xffb868, 12, 26, 1.5);
    stageLight.position.set(0, 4.6, -1.8);
    root.add(stageLight);

    const wp = new THREE.Vector3();
    if (this.adrian) this.adrian.getWorldPosition(wp);
    else wp.set(data.p[0], CURB + 1.1, data.p[1] - 3.6);
    this.pos = { x: wp.x, y: wp.y, z: wp.z };
    this.center = { x: data.p[0], z: data.p[1] };
    this.speechPos = { x: wp.x, y: wp.y + 1.85, z: wp.z + 1.0 };
  }

  #spawnCrowd(root) {
    const colors = [0xe83b52, 0xf2ae2e, 0x2fb5ff, 0x45d477, 0xffffff, 0xff6e2e];
    const bodyGeo = new THREE.BoxGeometry(0.42, 0.72, 0.24);
    const headGeo = new THREE.SphereGeometry(0.15, 8, 6);
    const signGeo = new THREE.BoxGeometry(0.7, 0.42, 0.04);
    const poleGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.35, 6);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xdfb08c, roughness: 0.65 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x33353b, roughness: 0.5 });

    // Sahne önü z = +0.5 .. +9.5 (yerel), x = -7.5 .. +7.5
    let seed = 1337;
    const next = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < 24; i++) {
      const row = Math.floor(i / 8);
      const col = i % 8;
      const lx = -6.8 + col * 1.95 + (next() - 0.5) * 0.75;
      const lz = 0.2 + row * 2.3 + (next() - 0.5) * 0.65;
      const person = new THREE.Group();
      person.position.set(lx, 0.04, lz);
      person.rotation.y = Math.PI + (next() - 0.5) * 0.35; // sahneye (-Z) bakar

      const colHex = colors[i % colors.length];
      const torsoMat = new THREE.MeshStandardMaterial({ color: colHex, roughness: 0.7 });
      const torso = new THREE.Mesh(bodyGeo, torsoMat);
      torso.position.y = 0.85;
      person.add(torso);

      const hd = new THREE.Mesh(headGeo, headMat);
      hd.position.y = 1.4;
      person.add(hd);

      // Her 4 kişiden birinin elinde pankart/flama
      if (i % 4 === 1) {
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(0.28, 1.35, 0.1);
        person.add(pole);
        const sign = new THREE.Mesh(
          signGeo,
          new THREE.MeshStandardMaterial({
            color: colHex,
            emissive: colHex,
            emissiveIntensity: 0.35,
            roughness: 0.5,
          })
        );
        sign.position.set(0.28, 1.92, 0.1);
        person.add(sign);
      }

      root.add(person);
      this.crowdUnits.push({
        group: person,
        baseY: 0.04,
        phase: next() * Math.PI * 2,
        speed: 3.4 + next() * 2.2,
        wx: this.data.p[0] + lx,
        wz: this.data.p[1] + lz,
      });
    }
  }

  #sayLeader(text, d, dur = 3.2) {
    this.bubbles?.say(text, this.speechPos, 0.25, GOLD, dur);
    if (!speak(text, { female: false, d: d * 0.65, role: "adrian" })) this.sfx?.megaphone?.(d);
    setTimeout(() => this.sfx?.rallyCheer(d), 1400); // Başkan konuşur, kalabalık coşar
    this.cheer = 2.8;
  }

  update(dt, actor, honk = false) {
    if (!this.obj) return;
    this.t += dt;
    this.cool = Math.max(0, this.cool - dt);
    this.crowdCool = Math.max(0, this.crowdCool - dt);
    this.cheer = Math.max(0, this.cheer - dt);

    const d = actor ? Math.hypot(actor.x - this.center.x, actor.z - this.center.z) : 1e9;
    this.sfx?.rallyCrowd?.(d, this.cheer > 0 ? 1 : 0);
    if (d > 110) return;

    const hype = this.cheer > 0 ? 1.85 : 1.0;

    // Başkan Adrian kürsü hareketleri
    if (this.head) {
      this.head.rotation.y = this.base.hy + Math.sin(this.t * 1.4) * 0.28;
    }
    if (this.armR) {
      const wave = this.cheer > 0 ? 0.95 + Math.sin(this.t * 7.5) * 0.35 : 0.35 + Math.sin(this.t * 3.1) * 0.22;
      this.armR.rotation.x = this.base.arx - wave;
    }
    if (this.armL) {
      const wave = this.cheer > 0 ? 0.85 + Math.cos(this.t * 7.0) * 0.3 : 0.2 + Math.cos(this.t * 2.4) * 0.14;
      this.armL.rotation.x = this.base.alx - wave;
    }

    // Kalabalık zıplama / tezahürat
    for (const c of this.crowdUnits) {
      const amp = (0.07 + (this.cheer > 0 ? 0.13 : 0.0)) * Math.max(0, Math.sin(this.t * c.speed * hype + c.phase));
      c.group.position.y = c.baseY + amp;
    }

    if (!actor || d > 70) return;

    if (honk && d < 60) {
      this.#sayLeader(rnd(HONK_SPEECH), d, 3.0);
      const u = this.crowdUnits[Math.floor(Math.random() * this.crowdUnits.length)];
      if (u) {
        const line = rnd(CROWD_LINES);
        this.bubbles?.say(line, { x: u.wx, y: CURB + 1.55, z: u.wz }, 0.2, PINK, 2.2);
      }
      this.cool = 4.0;
      this.crowdCool = 2.8;
      return;
    }

    if (this.cool <= 0) {
      const line = SPEECH_LINES[this.lineIdx % SPEECH_LINES.length];
      this.lineIdx++;
      this.#sayLeader(line, d, 3.4);
      this.cool = 6.0;
    }

    if (this.crowdCool <= 0) {
      const u = this.crowdUnits[Math.floor(Math.random() * this.crowdUnits.length)];
      if (u) {
        const line = rnd(CROWD_LINES);
        this.bubbles?.say(line, { x: u.wx, y: CURB + 1.55, z: u.wz }, 0.2, PINK, 2.3);
        speak(line, { female: Math.random() < 0.5, d: d * 0.8 });
      }
      this.crowdCool = 3.8;
    }
  }
}
