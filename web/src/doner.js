// Bulvar yemek meydanı dükkânları (Maviş Döner, Kırmızı Hamburger, Urfa Çiğköfte):
// dükkânı şehre yerleştirir, Usta'yı canlandırır (işine döner, müşteriye bakar,
// selam verir), yaklaşınca konuşur. Hepsi blender/shop_kit.py yerleşimini izler.
// FoodShop ortak sınıf; her dükkânın replikleri ve usta hareketi CONFIG'te.
import * as THREE from "three";
import { speak } from "./voice.js";

const CURB = 0.15;
const rnd = (a) => a[Math.floor(Math.random() * a.length)];

/** work: "turn" Usta arkasındaki ocağa döner (turnAngle), "knead" tezgâhta iki eliyle yoğurur.
 *  drinks: içecek ürünleri (yudum sesi), diğerleri cızırtı. */
export const SHOP_CONFIG = {
  doner: {
    color: "#5aa9ff", work: "turn", turnAngle: 2.3, drinks: ["ayran"],
    greet: ["Buyur abi, döner taze!", "Gel abi, yaprak döner yeni kızardı!", "Ayran köpüklü, dürüm sıcak abi!"],
    idle: ["Az soğanlı mı olsun abi?", "Acılı mı acısız mı?", "Maviş'e et vermeyin, diyette!", "Paket servis de var abi, motorun varsa gel!"],
    honk: ["Kornaya basma abi, şiş titriyor!", "Gel abi gel, döner bekletmez!"],
    bye: ["Afiyet olsun abi!", "Yine bekleriz! Maviş'e selam ver!"],
    inside: ["Hoş geldin abi, buyur otur!", "Ayranlar dolapta abi, buz gibi!", "Masaya geçin, hemen geliyor!"],
    broke: ["Abi para yetmiyor! Bir paket götür, dürüm benden olsun!", "Hesap defterimiz yok abi, önce bir sipariş taşı!"],
  },
  burger: {
    color: "#ff5a4e", work: "turn", turnAngle: 2.6, drinks: ["cola", "ayran-kh"],
    greet: ["Kırmızı Hamburger'e hoş geldin kanka!", "Köfteler ızgarada, cheddar eriyor!", "Gel kanka, patates yeni çıktı!"],
    idle: ["Duble mi yapayım kanka?", "Turşu olsun mu, olmasın mı?", "Patatesi büyük boy yapalım mı?", "Motorcuya sos bedava!"],
    honk: ["Korna çalma kanka, köfteyi yakacağım!", "Tamam tamam, menün hazır!"],
    bye: ["Afiyet olsun kanka!", "Kırmızı'yı unutma, yine gel!"],
    inside: ["Buyur kanka, masaya geç!", "Kolalar dolapta, buz gibi!", "Siparişin ızgarada!"],
    broke: ["Kanka bütçe yetmiyor! Bir paket götür, burger benden!", "Önce bir teslimat yap kanka, sonra ye!"],
  },
  cigkofte: {
    color: "#ff9a3c", work: "knead", drinks: ["salgam", "ayran-uc"],
    greet: ["Hoş geldin gardaş! Çiğköfte taze yoğruldu!", "Buyur gardaş, dürüm hazır!", "Urfa'dan geldi isot, gel bi tat!"],
    idle: ["Acılı mı olsun gardaş?", "Nar ekşisi bol mu?", "Şalgamla iç, mideyi rahatlatır!", "Bu isot Urfa isotu, başka yerde bulamazsın!", "Bıyığıma bakma gardaş, yoğurmaya bak!"],
    honk: ["Korna çalma gardaş, köfte dağılır!", "Geliyom gardaş, geliyom!"],
    bye: ["Afiyet olsun gardaş!", "Yolun açık olsun, yine gel!"],
    inside: ["Hoş geldin gardaş, otur hele!", "Şalgam dolapta, acılısı da var!", "Dürümü sarıyom, bekle!"],
    broke: ["Gardaş cebin boş! Bir paket götür, dürüm benden!", "Veresiye yok gardaş, önce bir iş yap!"],
  },
};

export class FoodShop {
  constructor(scene, data, gltf, sfx, bubbles, { shadows = true, kind = "doner" } = {}) {
    this.kind = kind;
    this.cfg = SHOP_CONFIG[kind];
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
      if (o.material && (o.material.opacity < 1 || /_Glass$/.test(o.material.name || ""))) {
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

  #say(text, d, dur = 3.0, force = false) {
    this.bubbles?.say(text, this.inside ? this.pos : this.bubblePos, 1.95, this.cfg.color, dur);
    if (!speak(text, { female: false, d, force, role: this.kind })) this.sfx?.chatter?.(d);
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
    const knead = this.cfg.work === "knead";
    const wantTurn = !knead && this.slice > 0 && this.wave <= 0 ? 1 : 0;
    this.turn += (wantTurn - this.turn) * Math.min(1, dt * 4);
    if (this.usta) {
      this.usta.rotation.y = this.base.ur + this.turn * (this.cfg.turnAngle || 2.3);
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
      const work = knead ? (this.slice > 0 && this.wave <= 0 ? 1 : 0) : this.turn;
      const cut = this.slice > 0 ? Math.sin(this.t * (knead ? 7 : 9)) * 0.35 * work : 0;
      const lift = k * 0.85 + work * (knead ? 0.25 : 0.4);
      const sway = k * Math.sin(this.t * 11) * 0.22;
      this.armR.rotation.x += (this.base.arx + lift + cut - this.armR.rotation.x) * Math.min(1, dt * 10);
      this.armR.rotation.z += (this.base.arz + sway - this.armR.rotation.z) * Math.min(1, dt * 10);
    }
    if (this.armL) {
      // yoğururken iki el sırayla bastırır
      const kn = knead && this.slice > 0 && this.wave <= 0 ? 0.25 + Math.sin(this.t * 7 + Math.PI) * 0.35 : 0;
      this.armL.rotation.x = this.base.alx + this.turn * 0.5 + kn + Math.sin(this.t * 3) * 0.05;
    }
    if (knead && this.usta) this.usta.position.y = this.base.uy - (this.slice > 0 ? Math.abs(Math.sin(this.t * 7)) * 0.02 : 0);

    if (!who) return;
    const { lx, lz } = this.#local(who);
    const inside = Math.abs(lx) < 5.6 && lz > 0.35 && lz < 8.3;
    if (inside && !this.inside && this.cool <= 3) {
      this.inside = true;
      this.#say(rnd(this.cfg.inside), d, 3.2);
      this.cool = 6;
    }
    this.inside = inside;
    if (inside) return;
    const nowNear = d < 22;
    if (honk && d < 30 && this.cool <= 0.5) {
      this.#say(rnd(this.cfg.honk), d);
      this.cool = 4.5;
      this.near = nowNear;
      return;
    }
    if (nowNear && !this.near) {
      this.near = true;
      if (this.cool <= 0) {
        this.#say(this.greetIdx < this.cfg.greet.length ? this.cfg.greet[this.greetIdx++] : rnd(this.cfg.greet), d);
        this.cool = 6.5;
      }
    } else if (nowNear && this.cool <= 0) {
      this.#say(rnd(this.cfg.idle), d);
      this.cool = 10;
    } else if (!nowNear && this.near && d > 25) {
      this.near = false;
      if (d < 44) {
        this.#say(rnd(this.cfg.bye), d, 3.2);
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
      this.#say(rnd(this.cfg.broke), 4, 3.4, true);
      return { denied: true, item };
    }
    this.buyCool = 0.35;
    this.cool = 4.5;
    this.wave = 2.4;
    this.slice = 0;
    if (item.drink || this.cfg.drinks.includes(item.id)) this.sfx?.sip?.();
    else this.sfx?.sizzle?.();
    this.#say(item.line, 4, 3.4, true);
    return item;
  }

  sayMission(line) {
    if (!this.obj) return;
    this.#say(line, 5, 3.6);
    this.cool = 4;
  }
}

/** Maviş Döner (geriye uyumluluk) */
export class Doner extends FoodShop {
  constructor(scene, data, gltf, sfx, bubbles, opts = {}) {
    super(scene, data, gltf, sfx, bubbles, { ...opts, kind: "doner" });
  }
}
