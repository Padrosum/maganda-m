// Adrian Padros, Ablası için canını bile verir.
// Yürüme: F (ya da "İn") ile motordan inip şehirde serbest gez; E motorun
// yanında tekrar bindirir. Shift / çubuğu sonuna kadar itmek koşturur.
// Yıkama: sürücü motordan iner, birinci şahıs (FPS) yürür, köpük ve su
// sıkar. Masaüstü: WASD yürü, fare bak (tıklayınca imleç kilitlenir), sol tık
// sık, Q ya da 1/2 araç değiştir, E motora bin. Dokunmatik: solda yürüme
// çubuğu, sağ yarıda sürükleyerek bak, Sık / araç / Bin düğmeleri.
import * as THREE from "three";
import { pt } from "./orient.js";

const EYE = 1.62;
const SPEED = 3.0, RUN = 6.5, MOUNT_R = 3.0;
const RANGE = 4.2;
const TOOLS = { foam: { name: "Köpük", color: "#f3f6fa" }, water: { name: "Su", color: "#9fd4ff" } };

function dotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.5, "rgba(255,255,255,.7)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Walk {
  constructor({ scene, camera, canvas, mobile, onExit, onClean, sfx, city }) {
    this.sfx = sfx;
    this.city = city;
    this.free = false;
    this.scene = scene;
    this.camera = camera;
    this.canvas = canvas;
    this.mobile = mobile;
    this.onExit = onExit;
    this.onClean = onClean;
    this.active = false;
    this.tool = "foam";
    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = -0.25;
    this.keys = new Set();
    this.spraying = false;
    this.move = { x: 0, y: 0 };
    this.ray = new THREE.Raycaster();
    this.ray.far = RANGE;
    this.#wand();
    this.#particles();
    this.#ui();
    this.#events();
  }

  // ---------- Görsel ----------
  #wand() {
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: "#b9bec6", metalness: 0.9, roughness: 0.3 });
    const grip = new THREE.MeshStandardMaterial({ color: "#1d4fa8", roughness: 0.5 });
    const black = new THREE.MeshStandardMaterial({ color: "#151515", roughness: 0.6 });
    const cyl = (r, l, m) => { const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 12), m); me.rotation.x = Math.PI / 2; return me; };
    const body = cyl(0.03, 0.22, grip); body.position.set(0, 0, 0.02);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.045), black);
    handle.position.set(0, -0.08, 0.07); handle.rotation.x = -0.35;
    const lance = cyl(0.009, 0.62, metal); lance.position.set(0, 0, -0.4);
    const nozzle = cyl(0.016, 0.06, black); nozzle.position.set(0, 0, -0.72);
    this.foamCan = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.16, 14),
      new THREE.MeshStandardMaterial({ color: "#e8eef6", roughness: 0.3, transparent: true, opacity: 0.85 }));
    this.foamCan.position.set(0, 0.07, -0.68);
    g.add(body, handle, lance, nozzle, this.foamCan);
    g.position.set(0.2, -0.2, -0.32);
    g.rotation.set(0.04, 0.06, 0);
    g.traverse((o) => { if (o.isMesh) o.renderOrder = 10; });
    g.visible = false;
    this.wandGroup = g;
    this.tip = new THREE.Object3D();
    this.tip.position.set(0, 0, -0.76);
    g.add(this.tip);
    this.camera.add(g);
  }

  #particles() {
    const N = 700;
    this.N = N;
    this.pp = new Float32Array(N * 3);
    this.pv = new Float32Array(N * 3);
    this.pl = new Float32Array(N); // kalan ömür
    this.pk = new Uint8Array(N); // 0 köpük, 1 su
    this.pa = new Float32Array(N); // yaş
    this.pc = new Float32Array(N * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.pp, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("color", new THREE.BufferAttribute(this.pc, 3).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.07, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true,
    }));
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.scene.add(this.points);
    this.pi = 0;
  }

  #ui() {
    const $ = (id) => document.getElementById(id);
    this.el = $("walk");
    this.elTool = $("walk-tool");
    this.elDirt = $("walk-dirt");
    this.elHint = $("walk-hint");
    this.elStick = $("walk-stick");
    this.elKnob = $("walk-knob");
    this.elExit = $("walk-exit");
  }

  #events() {
    const $ = (id) => document.getElementById(id);
    addEventListener("keydown", (e) => {
      if (!this.active) return;
      this.keys.add(e.code);
      if (this.free) {
        if (e.code === "KeyE" || e.code === "KeyF") { e.stopImmediatePropagation(); if (!e.repeat) this.tryExit(); }
        return;
      }
      if (e.code === "KeyQ") this.setTool(this.tool === "foam" ? "water" : "foam");
      if (e.code === "Digit1") this.setTool("foam");
      if (e.code === "Digit2") this.setTool("water");
      if (e.code === "KeyE") { e.stopImmediatePropagation(); if (!e.repeat) this.tryExit(); }
    });
    addEventListener("keyup", (e) => this.keys.delete(e.code));
    addEventListener("blur", () => { this.keys.clear(); this.spraying = false; });
    // Fare: kilit + bakış + sıkma
    this.canvas.addEventListener("pointerdown", (e) => {
      if (!this.active || e.pointerType === "touch") return;
      if (document.pointerLockElement !== this.canvas) this.canvas.requestPointerLock?.();
      if (e.button === 0 && !this.free) this.spraying = true;
    });
    addEventListener("pointerup", (e) => { if (e.pointerType !== "touch" && e.button === 0) this.spraying = false; });
    addEventListener("mousemove", (e) => {
      if (!this.active || document.pointerLockElement !== this.canvas) return;
      this.look(e.movementX * 0.0024, e.movementY * 0.0024);
    });
    addEventListener("wheel", (e) => { if (this.active && !this.free) this.setTool(this.tool === "foam" ? "water" : "foam"); }, { passive: true });

    // Dokunmatik: yürüme çubuğu
    const stick = $("walk-stick");
    let sid = null, sx = 0, sy = 0;
    stick.addEventListener("pointerdown", (e) => {
      sid = e.pointerId; ({ x: sx, y: sy } = pt(e));
      try { stick.setPointerCapture(e.pointerId); } catch {}
    });
    stick.addEventListener("pointermove", (e) => {
      if (e.pointerId !== sid) return;
      const q = pt(e);
      let dx = q.x - sx, dy = q.y - sy;
      const l = Math.hypot(dx, dy), R = 50;
      if (l > R) { dx *= R / l; dy *= R / l; }
      this.move.x = dx / R;
      this.move.y = -dy / R;
      this.elKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    });
    const end = (e) => {
      if (e.pointerId !== sid) return;
      sid = null; this.move.x = this.move.y = 0;
      this.elKnob.style.transform = "";
    };
    stick.addEventListener("pointerup", end);
    stick.addEventListener("pointercancel", end);
    // Dokunmatik: bakış (sağ yarı)
    const lookZone = $("walk-look");
    let lid = null, lx = 0, ly = 0;
    lookZone.addEventListener("pointerdown", (e) => {
      lid = e.pointerId; ({ x: lx, y: ly } = pt(e));
      try { lookZone.setPointerCapture(e.pointerId); } catch {}
    });
    lookZone.addEventListener("pointermove", (e) => {
      if (e.pointerId !== lid) return;
      const q = pt(e);
      this.look((q.x - lx) * 0.006, (q.y - ly) * 0.006);
      lx = q.x; ly = q.y;
    });
    const lend = (e) => { if (e.pointerId === lid) lid = null; };
    lookZone.addEventListener("pointerup", lend);
    lookZone.addEventListener("pointercancel", lend);
    // Düğmeler
    const spray = $("walk-spray");
    spray.addEventListener("pointerdown", (e) => { this.spraying = true; try { spray.setPointerCapture(e.pointerId); } catch {} });
    spray.addEventListener("pointerup", () => (this.spraying = false));
    spray.addEventListener("pointercancel", () => (this.spraying = false));
    $("walk-toolbtn").addEventListener("click", () => this.setTool(this.tool === "foam" ? "water" : "foam"));
    $("walk-exit").addEventListener("click", () => this.tryExit());
  }

  look(dx, dy) {
    this.yaw -= dx;
    this.pitch = Math.max(-1.35, Math.min(1.2, this.pitch - dy));
  }

  setTool(t) {
    this.tool = t;
    this.foamCan.visible = t === "foam";
    this.elTool.textContent = TOOLS[t].name;
    this.el.dataset.tool = t;
  }

  // ---------- Giriş / çıkış ----------
  /** lot: arsa (null: serbest yürüyüş), bike: Bike, dirt: Dirt */
  enter(lot, bike, dirt) {
    this.lot = lot;
    this.free = !lot;
    this.gy = undefined;
    this.el.dataset.free = this.free ? "1" : "";
    this.bike = bike;
    this.dirt = dirt;
    bike.object.updateMatrixWorld(true); // motor park hâlinde: ışın testi için güncel olsun
    this.active = true;
    dirt.recompute();
    this.cleanShown = dirt.clean >= 0.9;
    // Motorun soluna, ona bakarak
    const p = bike.object.position;
    const rx = Math.cos(bike.yaw), rz = -Math.sin(bike.yaw); // motorun sağı
    this.pos.set(p.x - rx * 1.9, 0, p.z - rz * 1.9);
    this.yaw = Math.atan2(-(p.x - this.pos.x), -(p.z - this.pos.z));
    this.pitch = -0.32;
    this.setTool("foam");
    this.wandGroup.visible = !this.free;
    this.points.visible = !this.free;
    this.el.hidden = false;
    this.elExit.textContent = "";
    this.elExit.append("Motora bin ");
    if (!this.mobile) this.elExit.append(Object.assign(document.createElement("kbd"), { textContent: "E" }));
    if (this.free) {
      // motorun yanında, motorun baktığı yöne bakarak
      this.yaw = bike.yaw;
      this.pitch = -0.05;
      this.elHint.textContent = this.mobile
        ? "Solda yürü (sonuna kadar it: koş), sağda bak · motorun yanında Bin"
        : "WASD yürü · Shift koş · fare bak · motorun yanında E bin";
    } else this.elHint.textContent = this.mobile
      ? "Önce köpükle, sonra suyla durula"
      : "WASD yürü · fare bak · sol tık sık · Q köpük/su · E motora bin";
    this.camera.fov = 72;
    this.camera.updateProjectionMatrix();
  }

  tryExit() {
    if (!this.active) return;
    const p = this.bike.object.position;
    if (this.free) {
      const d = Math.hypot(this.pos.x - p.x, this.pos.z - p.z);
      if (d > MOUNT_R) { this.flash(`Motor ${Math.round(d)} m uzakta, yanına git`); return; }
    }
    this.leave();
    this.onExit();
  }

  leave() {
    this.active = false;
    this.sfx?.wash(this.tool, false);
    this.spraying = false;
    this.keys.clear();
    this.wandGroup.visible = false;
    this.points.visible = false;
    this.pl.fill(0);
    this.el.hidden = true;
    if (document.pointerLockElement) document.exitPointerLock?.();
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();
  }

  flash(t) {
    this.elHint.textContent = t;
    this.elHint.classList.add("flash");
    clearTimeout(this.ft);
    this.ft = setTimeout(() => this.elHint.classList.remove("flash"), 900);
  }

  // ---------- Kare ----------
  update(dt) {
    if (!this.active) return;
    // Yürüme
    let mx = this.move.x, my = this.move.y;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) my += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) my -= 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) mx -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) mx += 1;
    const l = Math.hypot(mx, my);
    if (l > 1) { mx /= l; my /= l; }
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const run = this.free && (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || Math.hypot(this.move.x, this.move.y) > 0.92);
    const sp = run ? RUN : SPEED;
    this.pos.x += (fx * my + -fz * mx) * sp * dt;
    this.pos.z += (fz * my + fx * mx) * sp * dt;
    if (this.free) {
      // binalar, ağaçlar, eşyalar; şehir dışında yol kenarı
      const c = this.city.collideBike(this.pos.x, this.pos.z, 0.3);
      if (c) { this.pos.x = c.x; this.pos.z = c.z; }
    } else {
      // Arsadan (yola doğru 3 m pay) çıkma
      const r = this.lot.rect;
      this.pos.x = Math.max(r[0] - 3, Math.min(r[2] + 3, this.pos.x));
      this.pos.z = Math.max(r[1] - 3, Math.min(r[3] + 3, this.pos.z));
    }
    this.#pushOut(); // motorun ve makinenin içine girme
    // Kamera
    const gy = this.city ? this.city.groundAt(this.pos.x, this.pos.z) : 0;
    this.gy = this.gy === undefined || Math.abs(gy - this.gy) > 2 ? gy : this.gy + (gy - this.gy) * Math.min(1, dt * 12);
    const bob = l > 0.1 ? Math.sin(performance.now() / (run ? 95 : 140)) * (run ? 0.045 : 0.025) : 0;
    this.camera.position.set(this.pos.x, this.gy + EYE + bob, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, "YXZ");
    this.camera.updateMatrixWorld();
    if (this.free) {
      // motorun yanındayken "Bin" düğmesi parlar
      const b = this.bike.object.position;
      this.elExit.classList.toggle("near", Math.hypot(this.pos.x - b.x, this.pos.z - b.z) <= MOUNT_R);
      return;
    }
    // Sıkma
    if (this.spraying) this.#spray(dt);
    this.sfx?.wash(this.tool, this.spraying, this.spraying && (this.lastHit ?? RANGE) < RANGE ? 1 : 0);
    this.#stepParticles(dt);
    this.dirt.dry(dt);
    this.uiT = (this.uiT || 0) + dt;
    if (this.uiT > 0.25) {
      this.uiT = 0;
      this.dirt.recompute();
      const clean = Math.min(100, Math.round(this.dirt.clean * 100 / 0.9));
      this.elDirt.textContent = `Temizlik %${clean}` + (this.dirt.foam > 0.02 ? " · köpüğü durula" : "");
      if (!this.cleanShown && this.dirt.clean >= 0.9) {
        this.cleanShown = true;
        this.onClean();
      }
    }
  }

  #pushOut() {
    const b = this.bike.object.position, yaw = this.bike.yaw;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const dx = this.pos.x - b.x, dz = this.pos.z - b.z;
    const lz = dx * fx + dz * fz, lx = dx * -fz + dz * fx;
    const hl = 1.2, hw = 0.75;
    if (Math.abs(lz) < hl && Math.abs(lx) < hw) {
      const pl = hl - Math.abs(lz), pw = hw - Math.abs(lx);
      if (pw < pl) { const s = Math.sign(lx) || 1; this.pos.x += -fz * s * pw; this.pos.z += fx * s * pw; }
      else { const s = Math.sign(lz) || 1; this.pos.x += fx * s * pl; this.pos.z += fz * s * pl; }
    }
    const m = this.lot?.machine;
    if (m) {
      const ex = this.pos.x - m[0], ez = this.pos.z - m[1], d = Math.hypot(ex, ez);
      if (d < 0.9) { this.pos.x = m[0] + (ex / (d || 1)) * 0.9; this.pos.z = m[1] + (ez / (d || 1)) * 0.9; }
    }
  }

  #spray(dt) {
    const cam = this.camera;
    const tip = new THREE.Vector3();
    this.tip.getWorldPosition(tip);
    const dir = new THREE.Vector3();
    cam.getWorldDirection(dir);
    // Parçacık: uçtan bakış yönüne, biraz saçılarak
    const n = this.tool === "foam" ? 7 : 12;
    const sp = this.tool === "foam" ? 7 : 11;
    for (let k = 0; k < n; k++) {
      const i = this.pi = (this.pi + 1) % this.N;
      const j = i * 3;
      this.pp[j] = tip.x; this.pp[j + 1] = tip.y; this.pp[j + 2] = tip.z;
      const s = this.tool === "foam" ? 0.12 : 0.05;
      this.pv[j] = (dir.x + (Math.random() - 0.5) * s) * sp;
      this.pv[j + 1] = (dir.y + (Math.random() - 0.5) * s) * sp;
      this.pv[j + 2] = (dir.z + (Math.random() - 0.5) * s) * sp;
      this.pl[i] = 0.35 + Math.random() * 0.15;
      this.pa[i] = 0;
      this.pk[i] = this.tool === "foam" ? 0 : 1;
      const c = this.tool === "foam" ? [0.95, 0.97, 1] : [0.62, 0.8, 0.95];
      this.pc[j] = c[0]; this.pc[j + 1] = c[1]; this.pc[j + 2] = c[2];
    }
    // Etki: ekran ortasından (hafif saçılımla) motoru tara
    this.ray.set(cam.getWorldPosition(new THREE.Vector3()), dir);
    const meshes = this.dirt.meshes();
    for (let k = 0; k < 2; k++) {
      const d = dir.clone();
      d.x += (Math.random() - 0.5) * 0.05;
      d.y += (Math.random() - 0.5) * 0.05;
      d.z += (Math.random() - 0.5) * 0.05;
      this.ray.set(this.ray.ray.origin, d.normalize());
      const hit = this.ray.intersectObjects(meshes, false)[0];
      if (hit) {
        this.dirt.apply(hit.point, this.tool, dt * 0.5, 0.32);
        if (this.tool === "water") {
          // akan su: isabetin altını da hafifçe durular
          const q = hit.point.clone();
          q.y -= 0.28; this.dirt.apply(q, "water", dt * 0.25, 0.3);
          q.y -= 0.28; this.dirt.apply(q, "water", dt * 0.15, 0.3);
        }
        this.lastHit = hit.distance;
      } else this.lastHit = RANGE;
    }
  }

  #stepParticles(dt) {
    const g = 9.81;
    for (let i = 0; i < this.N; i++) {
      if (this.pl[i] <= 0) continue;
      this.pl[i] -= dt;
      this.pa[i] += dt;
      const j = i * 3;
      this.pv[j + 1] -= g * dt * (this.pk[i] ? 1 : 0.4);
      this.pp[j] += this.pv[j] * dt;
      this.pp[j + 1] += this.pv[j + 1] * dt;
      this.pp[j + 2] += this.pv[j + 2] * dt;
      // motora çarpan parçacık söner (yaklaşık: isabet uzaklığı)
      const reach = this.pa[i] * (this.pk[i] ? 11 : 7) + 0.75;
      if (this.pl[i] <= 0 || this.pp[j + 1] < 0.02 || reach > (this.lastHit ?? RANGE) + 0.2) { this.pl[i] = 0; this.pp[j + 1] = -50; }
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}
