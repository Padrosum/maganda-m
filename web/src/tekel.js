// Kara Panter Tekel bayii: dükkânı şehre yerleştirir, camın arkasındaki
// satıcı Kara Panter'i canlandırır (nefes, kuyruk, tespih, baş takibi, el
// sallama), yaklaşınca / kornada / ayrılırken konuşturur ve hırlatır.
import * as THREE from "three";
import { speak } from "./voice.js";

const CURB = 0.15;
const GOLD = "#f2ae2e";
const GREET = ["Hoş geldin abi!", "Buz gibi bira var!", "Kara Panter Tekel, 7/24 açık abi!", "Gel abi gel, çekirdek taze!"];
const IDLE_LINES = ["Buz gibi bira var!", "Tekelimiz 7/24 açık abi!", "Soğuk bir şey verelim mi abi?"];
const HONK_LINES = ["Hoş geldin abi, kornaya basma gel!", "Buz gibi bira var, çek kenara!"];
const BYE_LINES = ["İçtiysen sürme abi!", "İyi yolculuklar abi, içtiysen sürme!"];
const INSIDE_LINES = ["Hoş geldin abi, içeri buyur!", "Bak abi, dondurma da var!", "Kuruyemiş taze abi, ada reyonunda!", "Maçı izliyoruz abi, otur bir çay iç!"];
const NO_MONEY_LINES = [
  "Veresiye defteri kapandı yeğen! Kurye çık, para kazan!",
  "Cüzdan boş abi! İki paket taşı gel, hemen dolduralım!",
];
const rnd = (a) => a[Math.floor(Math.random() * a.length)];

export class Tekel {
  constructor(scene, data, gltf, sfx, bubbles, { shadows = true } = {}) {
    this.sfx = sfx;
    this.bubbles = bubbles;
    this.data = data;
    this.t = 0;
    this.cool = 0;
    this.wave = 0;
    this.headYaw = 0;
    this.near = false;
    this.inside = false;
    this.greetIdx = 0;
    this.buyCool = 0;
    this.obj = null;
    if (!data || !gltf) return;

    const root = (this.obj = gltf.scene);
    root.position.set(data.p[0], CURB, data.p[1]);
    root.rotation.y = data.yaw || 0;
    this.yaw = data.yaw || 0;

    root.traverse((o) => {
      if (!o.isMesh) return;
      const inPanter = o.name.startsWith("Panter");
      o.castShadow = shadows && inPanter;
      o.receiveShadow = !inPanter;
      const mt = o.material;
      if (mt?.name?.startsWith("Tekel_Glass")) {
        mt.transparent = true;
        mt.depthWrite = false;
      }
    });

    scene.add(root);
    root.updateMatrixWorld(true);

    this.panter = root.getObjectByName("Panter");
    this.head = root.getObjectByName("Panter_Head");
    this.armR = root.getObjectByName("Panter_ArmR");
    this.armL = root.getObjectByName("Panter_ArmL");
    this.tail = root.getObjectByName("Panter_Tail");

    this.base = {
      py: this.panter ? this.panter.position.y : 0,
      hy: this.head ? this.head.rotation.y : 0,
      arx: this.armR ? this.armR.rotation.x : 0,
      arz: this.armR ? this.armR.rotation.z : 0,
      alx: this.armL ? this.armL.rotation.x : 0,
      ty: this.tail ? this.tail.rotation.y : 0,
      tz: this.tail ? this.tail.rotation.z : 0,
    };

    const wp = new THREE.Vector3();
    if (this.panter) this.panter.getWorldPosition(wp);
    else wp.set(data.p[0], CURB, data.p[1]);
    this.pos = { x: wp.x, y: wp.y, z: wp.z };
    // Konuşma balonu vitrin camı/tente arkasında kalmasın: panter hizasında cephe önüne çıkar
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    this.bubblePos = { x: wp.x + fx * 4.4, y: wp.y, z: wp.z + fz * 4.4 };
  }

  #say(text, d, dur = 3.0) {
    this.bubbles?.say(text, this.bubblePos, 1.95, GOLD, dur);
    if (!speak(text, { female: false, d, role: "tekel" })) this.sfx?.panther(d);
    this.wave = 2.6;
  }

  /** bike: {x, z, speed} | null, honk: bu karede korna çalındı mı */
  update(dt, bike, honk = false) {
    if (!this.obj) return;
    this.t += dt;
    this.cool = Math.max(0, this.cool - dt);
    this.buyCool = Math.max(0, this.buyCool - dt);
    this.wave = Math.max(0, this.wave - dt);

    const d = bike ? Math.hypot(bike.x - this.pos.x, bike.z - this.pos.z) : 1e9;
    if (d > 95) return;

    // Nefes, kuyruk ve tespih sallama (sol el)
    if (this.panter) this.panter.position.y = this.base.py + Math.sin(this.t * 2.1) * 0.015;
    if (this.tail) {
      this.tail.rotation.y = this.base.ty + Math.sin(this.t * 2.7) * 0.28;
      this.tail.rotation.z = this.base.tz + Math.sin(this.t * 1.6) * 0.08;
    }
    if (this.armL) this.armL.rotation.x = this.base.alx + Math.sin(this.t * 4.4) * 0.14;

    // Baş takibi: müşteri yakındayken ona bakar
    let targetYaw = 0;
    if (bike && d < 30) {
      const worldYaw = Math.atan2(-(bike.x - this.pos.x), -(bike.z - this.pos.z));
      let rel = worldYaw - this.yaw;
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      targetYaw = Math.max(-0.85, Math.min(0.85, rel));
    }
    this.headYaw += (targetYaw - this.headYaw) * Math.min(1, dt * 5);
    if (this.head) this.head.rotation.y = this.base.hy + this.headYaw;

    // Sağ kol: selam verirken kalkar ve sallanır
    if (this.armR) {
      const k = Math.min(1, this.wave * 1.5);
      const lift = k * 0.85;
      const sway = k * Math.sin(this.t * 11) * 0.22;
      this.armR.rotation.x += (this.base.arx + lift - this.armR.rotation.x) * Math.min(1, dt * 10);
      this.armR.rotation.z += (this.base.arz + sway - this.armR.rotation.z) * Math.min(1, dt * 10);
    }

    if (!bike) return;

    // dükkânın içinde mi (yürürken girilir)
    const dx = bike.x - this.obj.position.x, dz = bike.z - this.obj.position.z;
    const c = Math.cos(this.yaw), sn = Math.sin(this.yaw);
    const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
    const inside = Math.abs(lx) < 5.6 && lz > 0.35 && lz < 8.3;
    if (inside && !this.inside && this.cool <= 3) {
      const line = this.greetIn ? rnd(INSIDE_LINES) : INSIDE_LINES[0];
      this.bubbles?.say(line, this.pos, 1.95, GOLD, 3.2);
      if (!speak(line, { female: false, d, role: "tekel" })) this.sfx?.panther(d);
      this.wave = 2.6;
      this.greetIn = true;
      this.cool = 6;
    }
    this.inside = inside;
    if (inside) return;

    const nowNear = d < 21;
    if (honk && d < 28 && this.cool <= 0.5) {
      this.#say(rnd(HONK_LINES), d);
      this.cool = 4.5;
      this.near = nowNear;
      return;
    }
    if (nowNear && !this.near) {
      this.near = true;
      if (this.cool <= 0) {
        const line = this.greetIdx < 2 ? GREET[this.greetIdx++] : rnd(GREET);
        this.#say(line, d);
        this.cool = 6.5;
      }
    } else if (nowNear && this.cool <= 0) {
      this.#say(rnd(IDLE_LINES), d);
      this.cool = 9.0;
    } else if (!nowNear && this.near && d > 24) {
      this.near = false;
      if (d < 44) {
        this.#say(rnd(BYE_LINES), d, 3.2);
        this.cool = 5.0;
      }
    }
  }

  /** Tezgâh / dükkân etkileşimi: içeride yürürken ya da kapı önünde dururken */
  canShop(who) {
    if (!this.obj || !who) return false;
    const dx = who.x - this.obj.position.x, dz = who.z - this.obj.position.z;
    const c = Math.cos(this.yaw), sn = Math.sin(this.yaw);
    const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
    if (Math.abs(lx) < 5.6 && lz > 0.35 && lz < 8.3) return true;
    return Math.hypot(dx, dz) < 12.5 && (who.speed ?? 0) < 1.5;
  }

  /** Menüden ürün satın al (bakiye yeterliyse). item: shops.js TEKEL_MENU öğesi */
  buy(item, wallet = Infinity) {
    if (!this.obj || this.buyCool > 0 || !item) return null;
    if (wallet < item.price) {
      this.buyCool = 0.6;
      this.cool = 3.5;
      this.sfx?.nope?.();
      const line = rnd(NO_MONEY_LINES);
      this.bubbles?.say(line, this.inside ? this.pos : this.bubblePos, 1.95, GOLD, 3.4);
      speak(line, { female: false, d: 3, force: true, role: "tekel" });
      return { denied: true, item };
    }
    this.buyCool = 0.35;
    this.wave = 2.4;
    this.cool = 4.5;
    this.sfx?.sip?.();
    this.bubbles?.say(item.line, this.inside ? this.pos : this.bubblePos, 1.95, GOLD, 3.4);
    speak(item.line, { female: false, d: 3, force: true, role: "tekel" });
    return item;
  }

  /** Kurye paketi verince Panter'in repliği */
  sayMission(line) {
    if (!this.obj) return;
    this.wave = 2.2;
    this.cool = 4.0;
    this.bubbles?.say(line, this.inside ? this.pos : this.bubblePos, 1.95, GOLD, 3.6);
  }
}
