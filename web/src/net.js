// Çok oyunculu serbest gezinti: oda kodlu, sunucusuz (WebRTC, PeerJS).
//
// Yıldız düzeni: odayı kuran (ev sahibi) herkesle bağlantı tutar, durumları
// diğerlerine aktarır. Eşleştirme PeerJS'in ücretsiz bulut sunucusunda
// (0.peerjs.com); oyun verisi doğrudan tarayıcılar arasında akar, gerekirse
// PeerJS'in TURN aktarıcısından geçer. Trafik, yayalar, hava her oyuncuda
// yereldir; yalnız oyuncuların motorları paylaşılır. Çarpışma yok (hayalet).
//
// Durum paketi (saniyede 12): [x, y, z, yön, yokuş, yatış, kaldırma, gidon,
// işaretli hız, gaz, yürüyor]. Alınan paketler 120 ms geriden ara değerlenir.
import * as THREE from "three";

const PREFIX = "maganda-motorice-oda-";
const ALPHA = "ABCDEFGHJKLMNPRSTUVYZ23456789"; // karışan harfler (I/O/0/1/Q/W/X) yok
const CODE_LEN = 5;
const SEND_HZ = 12;
const DELAY = 0.12; // ara değerleme gecikmesi (sn)
const MAX_PLAYERS = 8;
const COLORS = ["#3ee08f", "#ffb020", "#ff5fa2", "#46b4ff", "#c38bff", "#ff6b3d", "#e8f04a", "#5ef0e6"];

export const cleanCode = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, CODE_LEN);
export const cleanName = (s) => String(s || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 14);
const newCode = () => Array.from({ length: CODE_LEN }, () => ALPHA[(Math.random() * ALPHA.length) | 0]).join("");
const r2 = (n) => Math.round(n * 100) / 100;
const r3 = (n) => Math.round(n * 1000) / 1000;
const lerpAng = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

let peerLib = null;
function loadPeer() {
  if (window.Peer) return Promise.resolve(window.Peer);
  if (!peerLib) {
    peerLib = new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = "./vendor/peerjs/peerjs.min.js";
      s.onload = () => res(window.Peer);
      s.onerror = () => { peerLib = null; rej(new Error("PeerJS yüklenemedi")); };
      document.head.appendChild(s);
    });
  }
  return peerLib;
}

/** Oyuncunun başındaki isim etiketi */
function nameTag(name, color) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 64;
  const g = c.getContext("2d");
  g.font = "700 34px 'Barlow Condensed', system-ui, sans-serif";
  const w = Math.min(244, g.measureText(name).width + 34);
  g.fillStyle = "rgba(12,12,16,.72)";
  g.beginPath();
  g.roundRect((256 - w) / 2, 8, w, 48, 10);
  g.fill();
  g.fillStyle = color;
  g.fillRect((256 - w) / 2 + 10, 24, 8, 16);
  g.fillStyle = "#f4f4f6";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(name, 128 + 6, 33, 210);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  s.scale.set(2.2, 0.55, 1);
  s.renderOrder = 10;
  return s;
}

/** Uzaktaki bir oyuncu: kendi motoru, isim etiketi, durum tamponu */
class Remote {
  constructor(id, info, net) {
    this.id = id;
    this.net = net;
    this.info = {};
    this.buf = []; // {t, s}
    this.bike = null;
    this.tag = null;
    this.gen = 0;
    this.pos = new THREE.Vector3();
    this.setInfo(info);
  }

  setInfo(info) {
    const prev = this.info;
    this.info = { name: cleanName(info.name) || "Motorcu", bike: String(info.bike || ""), paint: String(info.paint || "orig"), color: info.color };
    if (!this.tag || prev.name !== this.info.name || prev.color !== this.info.color) {
      if (this.tag) { this.net.scene.remove(this.tag); this.tag.material.map.dispose(); this.tag.material.dispose(); }
      this.tag = nameTag(this.info.name, this.info.color);
      this.tag.visible = false;
      this.net.scene.add(this.tag);
    }
    if (prev.bike !== this.info.bike || prev.paint !== this.info.paint) this.#spawn();
  }

  async #spawn() {
    const gen = ++this.gen;
    let b = null;
    try { b = await this.net.makeBike(this.info.bike, this.info.paint); } catch (e) { console.warn("uzak motor", e); }
    if (gen !== this.gen || this.gone || !b) return;
    if (this.bike) this.net.scene.remove(this.bike.object);
    this.bike = b;
    b.object.visible = false;
    this.net.scene.add(b.object);
  }

  push(s, t) {
    if (!Array.isArray(s) || s.length < 11 || !s.every((n) => typeof n === "number" && isFinite(n))) return;
    this.buf.push({ t, s });
    if (this.buf.length > 20) this.buf.shift();
  }

  update(dt, now) {
    const b = this.bike, B = this.buf;
    if (!b || !B.length) return;
    const rt = now - DELAY;
    let s;
    let i = B.length - 1;
    while (i > 0 && B[i - 1].t > rt) i--;
    if (rt >= B[B.length - 1].t) {
      // Paket gecikti: en son durumdan en çok 0,3 sn ileri tahmin et
      const L = B[B.length - 1].s, ex = Math.min(0.3, rt - B[B.length - 1].t);
      s = L.slice();
      s[0] -= Math.sin(L[3]) * L[8] * ex;
      s[2] -= Math.cos(L[3]) * L[8] * ex;
    } else if (i === 0 || rt <= B[0].t) s = B[0].s;
    else {
      const a = B[i - 1], c = B[i], k = (rt - a.t) / Math.max(1e-3, c.t - a.t);
      s = a.s.map((v, j) => (j === 3 || j === 4 || j === 5 ? lerpAng(v, c.s[j], k) : v + (c.s[j] - v) * k));
      s[10] = c.s[10];
    }
    const stale = now - B[B.length - 1].t > 6; // 6 sn sessiz: gizle
    const o = b.object;
    o.visible = !stale;
    this.tag.visible = !stale;
    if (stale) return;
    o.position.set(s[0], s[1], s[2]);
    o.rotation.order = "YXZ";
    o.rotation.set(s[4], s[3], 0);
    this.pos.copy(o.position);
    const walking = s[10] > 0.5;
    for (const n of ["Rider", "Rider_Armature"]) { const r = b.model.getObjectByName(n); if (r) r.visible = !walking; }
    b.pose(dt, { lz: s[5], px: s[6], steer: s[7], v: s[8], throttle: s[9] });
    this.tag.position.set(s[0], s[1] + (walking ? 1.4 : 2.05), s[2]);
  }

  dispose() {
    this.gone = true;
    this.gen++;
    if (this.bike) this.net.scene.remove(this.bike.object);
    if (this.tag) { this.net.scene.remove(this.tag); this.tag.material.map.dispose(); this.tag.material.dispose(); }
  }
}

/**
 * Oda yönetimi. main.js'ten:
 *  scene, makeBike(id, paint) → Promise<Bike>, me() → {name, bike, paint},
 *  local() → {bike, walking} ya da null (garajda), onChange() (durum/liste
 *  değişti), onToast(başlık, alt), onHorn(konum).
 * Gönderim kare hızından bağımsız zamanlayıcıyla (düşük FPS'te de 12 Hz).
 */
export class Net {
  constructor({ scene, makeBike, me, local = () => null, onChange = () => {}, onToast = () => {}, onHorn = () => {} }) {
    Object.assign(this, { scene, makeBike, me, local, onChange, onToast, onHorn });
    this.timer = 0;
    this.peer = null;
    this.role = "off"; // off | connecting | host | guest
    this.code = "";
    this.status = "";
    this.conns = new Map(); // ev sahibi: peerId → {conn, info}
    this.hostConn = null; // misafir: ev sahibine bağlantı
    this.remotes = new Map(); // peerId → Remote
    this.myId = "";
    this.myColor = COLORS[0];
    this.lastInfo = "";
  }

  get active() { return this.role === "host" || this.role === "guest"; }
  get count() { return this.active ? this.remotes.size + 1 : 0; }

  /** Oyuncu listesi (ben dahil) */
  roster() {
    const me = { id: this.myId, ...this.#myInfo(), color: this.myColor, me: true };
    return [me, ...[...this.remotes.values()].map((r) => ({ id: r.id, ...r.info }))];
  }

  /** Küçük harita için diğer oyuncular */
  blips() {
    const out = [];
    for (const r of this.remotes.values()) if (r.bike?.object.visible) out.push({ x: r.pos.x, z: r.pos.z, color: r.info.color });
    return out;
  }

  #myInfo() {
    const m = this.me();
    return { name: cleanName(m.name) || "Motorcu", bike: m.bike, paint: m.paint };
  }

  #set(role, status) {
    this.role = role;
    this.status = status;
    clearInterval(this.timer);
    this.timer = this.active ? setInterval(() => this.#tick(), 1000 / SEND_HZ) : 0;
    this.lastInfo = "";
    this.onChange();
  }

  async #open(id) {
    const Peer = await loadPeer();
    return new Promise((res, rej) => {
      const p = id ? new Peer(id, { debug: 0 }) : new Peer({ debug: 0 });
      const fail = (e) => { p.off("open", ok); try { p.destroy(); } catch {} rej(e); };
      const ok = (pid) => { p.off("error", fail); res(p); void pid; };
      p.once("open", ok);
      p.once("error", fail);
    });
  }

  /** Oda kur; kod çakışırsa yenisini dener */
  async host() {
    if (this.role !== "off") return;
    this.#set("connecting", "Oda kuruluyor…");
    for (let tries = 0; tries < 4; tries++) {
      const code = newCode();
      try {
        this.peer = await this.#open(PREFIX + code);
      } catch (e) {
        if (e?.type === "unavailable-id") continue;
        this.#set("off", this.#errText(e));
        return;
      }
      this.code = code;
      this.myId = this.peer.id;
      this.myColor = COLORS[0];
      this.peer.on("connection", (c) => this.#accept(c));
      this.#watchPeer();
      this.#set("host", "Oda hazır. Kodu arkadaşlarına ver.");
      return;
    }
    this.#set("off", "Oda kodu bulunamadı, tekrar dene.");
  }

  /** Koda katıl */
  async join(raw) {
    const code = cleanCode(raw);
    if (code.length !== CODE_LEN) { this.status = `Oda kodu ${CODE_LEN} karakter olmalı.`; this.onChange(); return; }
    if (this.role !== "off") return;
    this.#set("connecting", "Odaya bağlanılıyor…");
    try {
      this.peer = await this.#open(null);
    } catch (e) {
      this.#set("off", this.#errText(e));
      return;
    }
    this.myId = this.peer.id;
    this.code = code;
    this.#watchPeer();
    const c = this.peer.connect(PREFIX + code, { reliable: true, serialization: "json" });
    this.hostConn = c;
    const timer = setTimeout(() => {
      if (this.role === "connecting") { this.leave(); this.status = "Bağlanılamadı: oda yok ya da ağ izin vermiyor."; this.onChange(); }
    }, 15000);
    c.on("open", () => {
      clearTimeout(timer);
      c.send({ t: "hello", info: this.#myInfo() });
    });
    c.on("data", (m) => this.#fromHost(m));
    c.on("close", () => {
      clearTimeout(timer);
      if (this.role === "guest") this.onToast("Oda kapandı", "Ev sahibi ayrıldı");
      if (this.role !== "off") this.leave(this.role === "guest" ? "Oda kapandı." : undefined);
    });
    c.on("error", () => {});
  }

  #watchPeer() {
    this.peer.on("error", (e) => {
      if (e?.type === "peer-unavailable" && this.role === "connecting") {
        this.leave("Bu kodla bir oda yok.");
      } else if (e?.type === "network" || e?.type === "server-error" || e?.type === "socket-error") {
        // eşleştirme sunucusu koptu; açık bağlantılar sürer, yeni katılım için yeniden bağlan
        if (this.peer && !this.peer.destroyed) setTimeout(() => { try { this.peer?.reconnect(); } catch {} }, 2000);
      }
    });
    this.peer.on("disconnected", () => {
      if (this.peer && !this.peer.destroyed) setTimeout(() => { try { this.peer?.reconnect(); } catch {} }, 1500);
    });
  }

  #errText(e) {
    const t = e?.type || "";
    if (t === "browser-incompatible") return "Tarayıcın WebRTC desteklemiyor.";
    if (t === "network" || t === "server-error" || t === "socket-error") return "Eşleştirme sunucusuna ulaşılamadı. İnternetini kontrol et.";
    if (t === "ssl-unavailable" || !window.isSecureContext) return "Çok oyunculu için siteyi https:// ile aç.";
    return "Bağlantı kurulamadı" + (e?.message ? `: ${e.message}` : ".");
  }

  leave(status = "") {
    const was = this.role;
    if (was === "host") for (const { conn } of this.conns.values()) { try { conn.send({ t: "bye" }); } catch {} }
    for (const r of this.remotes.values()) r.dispose();
    this.remotes.clear();
    this.conns.clear();
    try { this.hostConn?.close(); } catch {}
    this.hostConn = null;
    try { this.peer?.destroy(); } catch {}
    this.peer = null;
    this.code = "";
    this.#set("off", status);
  }

  // ---------- ev sahibi ----------
  #accept(c) {
    c.on("data", (m) => this.#fromGuest(c, m));
    c.on("close", () => this.#drop(c.peer));
    c.on("error", () => {});
  }

  #drop(id) {
    if (!this.conns.has(id)) return;
    const name = this.remotes.get(id)?.info.name;
    this.conns.delete(id);
    this.remotes.get(id)?.dispose();
    this.remotes.delete(id);
    this.#broadcast({ t: "leave", id });
    if (name) this.onToast(`${name} ayrıldı`, `Odada ${this.count} kişi`);
    this.onChange();
  }

  #broadcast(m, except = null) {
    for (const [id, { conn }] of this.conns) if (id !== except && conn.open) { try { conn.send(m); } catch {} }
  }

  #fromGuest(c, m) {
    if (!m || typeof m !== "object") return;
    const id = c.peer;
    if (m.t === "hello") {
      if (this.conns.has(id)) return;
      if (this.conns.size + 1 >= MAX_PLAYERS) { try { c.send({ t: "full" }); } catch {} setTimeout(() => c.close(), 300); return; }
      const used = new Set([this.myColor, ...[...this.remotes.values()].map((r) => r.info.color)]);
      const color = COLORS.find((k) => !used.has(k)) || COLORS[this.conns.size % COLORS.length];
      const info = { ...m.info, color };
      this.conns.set(id, { conn: c });
      const r = new Remote(id, info, this);
      this.remotes.set(id, r);
      c.send({ t: "welcome", you: id, color, code: this.code, players: this.roster().filter((p) => p.id !== id).map(({ me, ...p }) => p) });
      this.#broadcast({ t: "join", id, info: r.info }, id);
      this.onToast(`${r.info.name} katıldı`, `Odada ${this.count} kişi`);
      this.onChange();
      return;
    }
    const r = this.remotes.get(id);
    if (!r) return;
    if (m.t === "s") {
      r.push(m.s, performance.now() / 1000);
      this.#broadcast({ t: "s", id, s: m.s }, id);
    } else if (m.t === "info") {
      r.setInfo({ ...m.info, color: r.info.color });
      this.#broadcast({ t: "info", id, info: r.info }, id);
      this.onChange();
    } else if (m.t === "horn") {
      this.onHorn(r.pos);
      this.#broadcast({ t: "horn", id }, id);
    }
  }

  // ---------- misafir ----------
  #fromHost(m) {
    if (!m || typeof m !== "object") return;
    const now = performance.now() / 1000;
    if (m.t === "welcome") {
      this.myId = m.you;
      this.myColor = m.color;
      for (const p of m.players || []) this.remotes.set(p.id, new Remote(p.id, p, this));
      this.#set("guest", "Odaya katıldın.");
      this.onToast("Odaya katıldın", `Odada ${this.count} kişi`);
    } else if (m.t === "full") {
      this.leave("Oda dolu (en çok 8 kişi).");
    } else if (m.t === "bye") {
      this.onToast("Oda kapandı", "Ev sahibi ayrıldı");
      this.leave("Oda kapandı.");
    } else if (m.t === "join") {
      if (m.id === this.myId || this.remotes.has(m.id)) return;
      const r = new Remote(m.id, m.info, this);
      this.remotes.set(m.id, r);
      this.onToast(`${r.info.name} katıldı`, `Odada ${this.count} kişi`);
      this.onChange();
    } else if (m.t === "leave") {
      const r = this.remotes.get(m.id);
      if (!r) return;
      r.dispose();
      this.remotes.delete(m.id);
      this.onToast(`${r.info.name} ayrıldı`, `Odada ${this.count} kişi`);
      this.onChange();
    } else if (m.t === "s") {
      this.remotes.get(m.id)?.push(m.s, now);
    } else if (m.t === "info") {
      this.remotes.get(m.id)?.setInfo(m.info);
      this.onChange();
    } else if (m.t === "horn") {
      const r = this.remotes.get(m.id);
      if (r) this.onHorn(r.pos);
    }
  }

  // ---------- her kare: uzak oyuncuları ara değerle ----------
  update(dt) {
    if (!this.active) return;
    const now = performance.now() / 1000;
    for (const r of this.remotes.values()) r.update(dt, now);
  }

  // ---------- 12 Hz: kendi durumunu gönder ----------
  #tick() {
    const L = this.local();
    if (!L?.bike) return; // garajda gönderme; ötekilerde 6 sn sonra gizlenir
    const { bike, walking } = L;
    // Motor ya da boya değişti: herkese bildir
    const info = this.#myInfo(), key = JSON.stringify(info);
    if (key !== this.lastInfo) {
      this.lastInfo = key;
      this.#send({ t: "info", info: { ...info, color: this.myColor } });
      this.onChange();
    }
    const o = bike.object;
    const s = [r2(o.position.x), r3(o.position.y), r2(o.position.z), r3(o.rotation.y), r3(o.rotation.x),
      r3(bike.leanNode.rotation.z), r3(bike.pitchNode.rotation.x), r3(bike.steer), r2(bike.speed * bike.dir), r2(bike.throttle), walking ? 1 : 0];
    this.#send({ t: "s", s });
  }

  horn() { this.#send({ t: "horn" }); }

  #send(m) {
    if (this.role === "guest") { if (this.hostConn?.open) try { this.hostConn.send(m); } catch {} }
    else if (this.role === "host") this.#broadcast(m.t === "info" ? { t: "info", id: this.myId, info: m.info } : { ...m, id: this.myId });
  }

  /** Paylaşılabilir bağlantı */
  link() {
    const u = new URL(location.href);
    u.search = "";
    u.hash = "";
    u.searchParams.set("oda", this.code);
    return u.toString();
  }
}
