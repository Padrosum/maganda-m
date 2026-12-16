// Hız kamerası: bulvarda iki yanda direk, üstünde radar kutusu ve "70" tabelası.
// Motor kamera çizgisini (x = X) bulvar içinde geçince hız ölçülür; sınırı aşan
// flaşa yakalanır: ceza kesilir ama "maganda puanı" da kazanılır.
import * as THREE from "three";

export const RADAR = { x: -78, z: -20, hw: 9.4, limit: 70 };

function limitSign(limit) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#d0141c"; g.lineWidth = 14;
  g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "#111"; g.font = "bold 58px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(String(limit), 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Radar {
  constructor(scene, ground, { shadows = true } = {}) {
    this.group = new THREE.Group();
    this.group.name = "Radar";
    const pole = new THREE.MeshStandardMaterial({ color: "#8a8f96", metalness: 0.7, roughness: 0.35 });
    const housing = new THREE.MeshStandardMaterial({ color: "#f2c230", roughness: 0.45 });
    const dark = new THREE.MeshStandardMaterial({ color: "#16181c", roughness: 0.3, metalness: 0.4 });
    this.flashMat = new THREE.MeshStandardMaterial({ color: "#dfe8ff", emissive: "#ffffff", emissiveIntensity: 0, roughness: 0.2 });
    const sign = new THREE.MeshBasicMaterial({ map: limitSign(RADAR.limit), transparent: true, side: THREE.DoubleSide });
    this.lights = [];
    // iki yan: kuzey (z -) ve güney (z +), kutu yola bakar
    for (const side of [-1, 1]) {
      const x = RADAR.x, z = RADAR.z + side * (RADAR.hw + 1.4);
      const y0 = ground(x, z);
      const g = new THREE.Group();
      g.position.set(x, y0, z);
      g.rotation.y = side < 0 ? 0 : Math.PI; // kutunun önü yola (+z / -z)
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.4, 10), pole);
      p.position.y = 2.2;
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.55), housing);
      box.position.set(0, 4.1, 0.18);
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.7), dark);
      hood.position.set(0, 4.38, 0.22);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 16), dark);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(-0.13, 4.1, 0.47);
      const flash = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.04), this.flashMat);
      flash.position.set(0.15, 4.12, 0.47);
      const s = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28), sign);
      s.position.set(0, 3.2, 0.1);
      const l = new THREE.PointLight("#e8f0ff", 0, 28, 1.6);
      l.position.set(0.15, 4.1, 0.9);
      this.lights.push(l);
      for (const m of [p, box, hood, lens]) m.castShadow = shadows;
      g.add(p, box, hood, lens, flash, s, l);
      this.group.add(g);
    }
    scene.add(this.group);
    this.prevX = null;
    this.flash = 0;
    this.cool = 0;
  }

  /** Bu kare kamera çizgisi geçildiyse ölçülen hızı (km/s) döndürür, yoksa null */
  update(dt, bike) {
    this.cool = Math.max(0, this.cool - dt);
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt);
      const k = this.flash > 0.12 ? 1 : this.flash / 0.12;
      this.flashMat.emissiveIntensity = 8 * k;
      for (const l of this.lights) l.intensity = 60 * k;
    }
    if (!bike) { this.prevX = null; return null; }
    const p = bike.object.position;
    const crossed = this.prevX !== null && (this.prevX - RADAR.x) * (p.x - RADAR.x) <= 0 && this.prevX !== p.x;
    this.prevX = p.x;
    if (!crossed || this.cool > 0 || Math.abs(p.z - RADAR.z) > RADAR.hw + 0.5) return null;
    this.cool = 2.5;
    return Math.round(bike.speed * 3.6);
  }

  /** Flaş patlat */
  shoot() {
    this.flash = 0.35;
  }
}

/** Ceza ve maganda puanı: sınırın ne kadar üstünde */
export function ticket(kmh, limit = RADAR.limit) {
  const over = kmh - limit;
  if (over <= 0) return null;
  const fine = Math.min(300, 25 + Math.round((over * 1.5) / 5) * 5);
  const pts = 1 + Math.floor(over / 30);
  return { over, fine, pts };
}
