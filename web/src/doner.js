// Maviş Döner: dükkânı şehre yerleştirir (Kara Panter Tekel'in karşısı), şişi
// döndürür, Döner Ustası'nı canlandırır (döner keser, müşteriye döner, selam
// verir), dışarıdaki kedi Maviş'in kuyruğunu sallar; yaklaşınca konuşur.
import * as THREE from "three";

const CURB = 0.15;
const BLUE = "#5aa9ff";
const GREET = ["Buyur abi, döner taze!", "Gel abi, yaprak döner yeni kızardı!", "Ayran köpüklü, dürüm sıcak abi!"];
const IDLE_LINES = ["Az soğanlı mı olsun abi?", "Acılı mı acısız mı?", "Maviş'e et vermeyin, diyette!", "Paket servis de var abi, motorun varsa gel!"];
const HONK_LINES = ["Kornaya basma abi, şiş titriyor!", "Gel abi gel, döner bekletmez!"];
const BYE_LINES = ["Afiyet olsun abi!", "Yine bekleriz! Maviş'e selam ver!"];
const INSIDE_LINES = ["Hoş geldin abi, buyur otur!", "Ayranlar dolapta abi, buz gibi!", "Masaya geçin, hemen geliyor!"];
const NO_MONEY_LINES = ["Abi para yetmiyor! Bir paket götür, dürüm benden olsun!", "Hesap defterimiz yok abi, önce bir sipariş taşı!"];
const rnd = (a) => a[Math.floor(Math.random() * a.length)];

export class Doner {
  constructor(scene, data, gltf, sfx, bubbles, { shadows = true } = {}) {
    this.sfx = sfx;
    this.bubbles = bubbles;
    this.data = data;
    this.t = 0;
    this.cool = 0;
    this.wave = 0;
    this.slice = 0; // kesme hareketi (sn)
    this.sliceCool = 3;
    this.headYaw = 0;
    this.turn = 0; // Usta'nın şişe dönüşü (0 müşteri, 1 şiş)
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
      const actor = o.name.startsWith("Usta") || o.name.startsWith("Mavis");
      o.castShadow = shadows && actor;
      o.receiveShadow = !actor;
      if (o.material?.name?.startsWith("Doner_Glass")) {
        o.material.transparent = true;
        o.material.depthWrite = false;
      }
    });
    scene.add(root);
    root.updateMatrixWorld(true);

    this.usta = root.getObjectByName("Usta");
    this.head = root.getObjectByName("Usta_Head");
    this.armR = root.getObjectByName("Usta_ArmR");
    this.armL = root.getObjectByName("Usta_ArmL");
    this.spit = root.getObjectByName("Doner_Spit");
    this.catTail = root.getObjectByName("Mavis_Tail");
    this.base = {
      uy: this.usta ? this.usta.position.y : 0,
      ur: this.usta ? this.usta.rotation.y : 0,
      hy: this.head ? this.head.rotation.y : 0,
      arx: this.armR ? this.armR.rotation.x : 0,
      arz: this.armR ? this.armR.rotation.z : 0,
      alx: this.armL ? this.armL.rotation.x : 0,
      tz: this.catTail ? this.catTail.rotation.z : 0,
    };
    const wp = new THREE.Vector3();
    if (this.usta) this.usta.getWorldPosition(wp);
    else wp.set(data.p[0], CURB, data.p[1]);
    this.pos = { x: wp.x, y: wp.y, z: wp.z };
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    this.front = { x: data.p[0] + fx * 2.5, z: data.p[1] + fz * 2.5 };
    this.bubblePos = { x: wp.x + fx * 6.4, y: wp.y, z: wp.z + fz * 6.4 };
  }

  #say(text, d, dur = 3.0) {
    this.bubbles?.say(text, this.inside ? this.pos : this.bubblePos, 1.95, BLUE, dur);
    this.sfx?.chatter?.(d);
    this.wave = 2.4;
  }

  /** Dükkân yerel çerçevesi: lx cephe boyunca, lz içeri (+) */
  #local(who) {
    const dx = who.x - this.obj.position.x, dz = who.z - this.obj.position.z;
    const c = Math.cos(this.yaw), sn = Math.sin(this.yaw);
    return { lx: dx * c - dz * sn, lz: dx * sn + dz * c, d: Math.hypot(dx, dz) };
  }

  update(dt, who, honk = false) {
    if (!this.obj) return;
    this.t += dt;
    this.cool = Math.max(0, this.cool - dt);
    this.buyCool = Math.max(0, this.buyCool - dt);
    this.wave = Math.max(0, this.wave - dt);
    const d = who ? Math.hypot(who.x - this.pos.x, who.z - this.pos.z) : 1e9;
    if (d > 110) return;

    // Şiş hep döner; kedi kuyruğu tembel tembel sallanır
    if (this.spit) this.spit.rotation.y += dt * 0.9;
    if (this.catTail) this.catTail.rotation.z = this.base.tz + Math.sin(this.t * 1.3) * 0.35;

    // Usta: ara ara şişe dönüp döner keser, müşteri yaklaşınca ona döner
    const customer = who && d < 18;
    this.sliceCool -= dt;
    if (this.sliceCool <= 0 && this.slice <= 0 && this.wave <= 0) {
      this.slice = 2.6;
      this.sliceCool = customer ? 7 : 4;
    }
    this.slice = Math.max(0, this.slice - dt);
    const wantTurn = this.slice > 0 && this.wave <= 0 ? 1 : 0;
    this.turn += (wantTurn - this.turn) * Math.min(1, dt * 4);
    if (this.usta) {
      this.usta.rotation.y = this.base.ur + this.turn * 2.3;
      this.usta.position.y = this.base.uy + Math.sin(this.t * 2.0) * 0.012;
    }
    let targetYaw = 0;
    if (customer && this.turn < 0.5) {
      const worldYaw = Math.atan2(-(who.x - this.pos.x), -(who.z - this.pos.z));
      let rel = worldYaw - this.yaw;
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      targetYaw = Math.max(-0.8, Math.min(0.8, rel));
    }
    this.headYaw += (targetYaw - this.headYaw) * Math.min(1, dt * 5);
    if (this.head) this.head.rotation.y = this.base.hy + this.headYaw;
    if (this.armR) {
      const k = Math.min(1, this.wave * 1.5);
      const cut = this.slice > 0 ? Math.sin(this.t * 9) * 0.35 * this.turn : 0;
      const lift = k * 0.85 + this.turn * 0.4;
      const sway = k * Math.sin(this.t * 11) * 0.22;
      this.armR.rotation.x += (this.base.arx + lift + cut - this.armR.rotation.x) * Math.min(1, dt * 10);
      this.armR.rotation.z += (this.base.arz + sway - this.armR.rotation.z) * Math.min(1, dt * 10);
    }
    if (this.armL) this.armL.rotation.x = this.base.alx + this.turn * 0.5 + Math.sin(this.t * 3) * 0.05;

    if (!who) return;
    const { lx, lz } = this.#local(who);
    const inside = Math.abs(lx) < 5.6 && lz > 0.35 && lz < 8.3;
    if (inside && !this.inside && this.cool <= 3) {
      this.inside = true;
      this.#say(rnd(INSIDE_LINES), d, 3.2);
      this.cool = 6;
    }
    this.inside = inside;
    if (inside) return;
    const nowNear = d < 22;
    if (honk && d < 30 && this.cool <= 0.5) {
      this.#say(rnd(HONK_LINES), d);
      this.cool = 4.5;
      this.near = nowNear;
      return;
    }
    if (nowNear && !this.near) {
      this.near = true;
      if (this.cool <= 0) {
        this.#say(this.greetIdx < GREET.length ? GREET[this.greetIdx++] : rnd(GREET), d);
        this.cool = 6.5;
      }
    } else if (nowNear && this.cool <= 0) {
      this.#say(rnd(IDLE_LINES), d);
      this.cool = 10;
    } else if (!nowNear && this.near && d > 25) {
      this.near = false;
      if (d < 44) {
        this.#say(rnd(BYE_LINES), d, 3.2);
        this.cool = 5;
      }
    }
  }

  /** İçeride yürürken ya da kapı önünde dururken alışveriş yapılır */
  canShop(who) {
    if (!this.obj || !who) return false;
    const { lx, lz } = this.#local(who);
    if (Math.abs(lx) < 5.6 && lz > 0.35 && lz < 8.3) return true;
    const fd = Math.hypot(who.x - this.front.x, who.z - this.front.z);
    return fd < 12 && (who.speed ?? 0) < 1.5;
  }

  buy(item, wallet = Infinity) {
    if (!this.obj || this.buyCool > 0) return null;
    if (wallet < item.price) {
      this.buyCool = 0.6;
      this.cool = 3.5;
      this.sfx?.nope?.();
      this.#say(rnd(NO_MONEY_LINES), 5, 3.4);
      return { denied: true, item };
    }
    this.buyCool = 0.35;
    this.cool = 4.5;
    this.wave = 2.4;
    this.slice = 0;
    if (item.id === "ayran") this.sfx?.sip?.();
    else this.sfx?.sizzle?.();
    this.#say(item.line, 5, 3.4);
    return item;
  }

  sayMission(line) {
    if (!this.obj) return;
    this.#say(line, 5, 3.6);
    this.cool = 4;
  }
}
