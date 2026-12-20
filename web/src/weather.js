// Adrian Padros, Ablası için canını bile verir.
// Dinamik gece-gündüz döngüsü (şafak, öğle, gün batımı, yıldızlı gece),
// yağmur/fırtına/sis hava durumu, ıslak asfalt yansıması ve motor farı.
import * as THREE from "three";

const SKY_KEYS = [
  // [saat, top, mid, horizon, fog, sunColor, sunInt, hemiSky, hemiGnd, hemiInt, exp, night]
  [0.0,  "#060916", "#0e152d", "#1b2440", "#11182c", "#7aa0dc", 0.55, "#3a4d80", "#141622", 0.42, 1.08, 1.0],
  [5.0,  "#11183a", "#3d3361", "#9b5668", "#4f3b58", "#ff9e78", 0.90, "#6c6da8", "#261d24", 0.54, 1.14, 0.72],
  [6.5,  "#2a4c8c", "#7b8dc2", "#f2a97e", "#b59596", "#ffc896", 1.95, "#a9bee8", "#44362e", 0.78, 1.20, 0.15],
  [12.0, "#1c62b8", "#5ea4e6", "#cbe3f5", "#b6d2e8", "#fff6e5", 3.10, "#cfe6ff", "#5c5548", 0.96, 1.12, 0.0],
  [16.8, "#1e4d96", "#6d88be", "#e8b48c", "#b89b8a", "#ffd19e", 2.75, "#bdd0ed", "#4c3b2e", 0.84, 1.18, 0.0],
  [18.3, "#1d2452", "#7c4f86", "#e0916a", "#a2706c", "#ffb27c", 2.60, "#a0a8e6", "#3a2520", 0.70, 1.25, 0.25],
  [20.0, "#0b1026", "#23254a", "#4f3a56", "#25243b", "#8ea8d8", 0.75, "#4c5c94", "#1b1924", 0.48, 1.12, 0.88],
  [24.0, "#060916", "#0e152d", "#1b2440", "#11182c", "#7aa0dc", 0.55, "#3a4d80", "#141622", 0.42, 1.08, 1.0],
];

const WEATHER_STATES = ["clear", "rain", "storm", "fog"];
const WEATHER_LABELS = { clear: "Açık", rain: "Yağmur", storm: "Fırtına", fog: "Sis" };
const TIME_PRESETS = [
  { name: "Gün Batımı", hour: 18.3 },
  { name: "Gece", hour: 23.0 },
  { name: "Şafak", hour: 5.8 },
  { name: "Öğle", hour: 12.5 },
];

const _cA = new THREE.Color();
const _cB = new THREE.Color();
const _overcastTop = new THREE.Color("#26303d");
const _overcastMid = new THREE.Color("#455161");
const _overcastHor = new THREE.Color("#6b7888");
const _stormFog = new THREE.Color("#2b3442");

function lerpColorHex(out, hexA, hexB, t) {
  _cA.set(hexA);
  _cB.set(hexB);
  return out.copy(_cA).lerp(_cB, t);
}

function cloudNoise() {
  // Küçük, tekrarlanabilir gürültü dokusu. Ara değerleri GPU süzer.
  const pixels = new Uint8Array(128 * 128);
  let seed = 71;
  for (let i = 0; i < pixels.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    pixels[i] = seed >>> 24;
  }
  const tex = new THREE.DataTexture(pixels, 128, 128, THREE.RedFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Yıldızlı gece + ay + güneş + bulut örtüsü destekli dinamik gökyüzü materyali. */
export function upgradeSkyMaterial(sky) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    uniforms: {
      cloudMap: { value: cloudNoise() },
      top: { value: new THREE.Color("#1d2452") },
      mid: { value: new THREE.Color("#7c4f86") },
      horizon: { value: new THREE.Color("#e0916a") },
      sunDir: { value: new THREE.Vector3(-0.55, 0.16, 0.82).normalize() },
      moonDir: { value: new THREE.Vector3(0.55, 0.35, -0.75).normalize() },
      night: { value: 0.25 },
      overcast: { value: 0.0 },
      flash: { value: 0.0 },
      time: { value: 0.0 },
    },
    vertexShader: `varying vec3 vDir; void main(){
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_Position.z = gl_Position.w;
    }`,
    fragmentShader: `
      uniform sampler2D cloudMap;
      uniform vec3 top, mid, horizon, sunDir, moonDir;
      uniform float night, overcast, flash, time;
      varying vec3 vDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.1, 1.0);
        vec3 c = mix(horizon, mid, smoothstep(0.0, 0.22, h));
        c = mix(c, top, smoothstep(0.22, 0.78, h));

        // Güneş diski ve kızıllığı (bulut örtüsü arttıkça ve gece olunca söner)
        float sunVis = (1.0 - overcast * 0.85) * smoothstep(-0.08, 0.06, sunDir.y);
        float s = max(dot(d, sunDir), 0.0);
        vec3 sunCol = mix(vec3(1.0, 0.56, 0.28), vec3(1.0, 0.96, 0.85), smoothstep(0.05, 0.45, sunDir.y));
        c += sunCol * (pow(s, 750.0) * 4.5 + pow(s, 10.0) * 0.38) * sunVis;

        // Gece yıldızları ve ay
        float starVis = night * (1.0 - overcast * 0.95) * smoothstep(0.04, 0.28, h);
        if (starVis > 0.01) {
          vec3 cell = floor(d * 190.0);
          float r = hash(cell);
          if (r > 0.992) {
            float tw = 0.65 + 0.35 * sin(time * (2.0 + fract(r * 91.0) * 3.0) + r * 60.0);
            c += vec3(0.86, 0.91, 1.0) * ((r - 0.992) / 0.008) * 1.15 * tw * starVis;
          }
          float m = max(dot(d, moonDir), 0.0);
          c += vec3(0.82, 0.88, 1.0) * (pow(m, 1600.0) * 2.6 + pow(m, 24.0) * 0.14) * starVis;
        }

        // Ufukta incelen, rüzgârla kayan katmanlar. Gün batımında kenarlar ısınır.
        vec2 uv = d.xz * vec2(0.016, 0.025) / (max(h, 0.0) + 0.12);
        uv.x += time * 0.00055;
        float n = texture2D(cloudMap, uv).r * 0.54
                + texture2D(cloudMap, uv * 2.4 + 0.3).r * 0.30
                + texture2D(cloudMap, uv * 6.1).r * 0.16;
        float cloud = smoothstep(0.50, 0.74, n + overcast * 0.30) * smoothstep(0.02, 0.17, h);
        vec3 light = mix(sunCol, horizon, night) * (0.32 + 0.55 * sunVis);
        vec3 shade = mix(mid, top, 0.48) * (0.78 - overcast * 0.35);
        vec3 vapor = mix(shade, light, (1.0 - overcast) * (0.95 - 0.65 * n));
        c = mix(c, vapor, cloud * (0.56 + 0.32 * overcast));

        // Şimşek parlaması
        c += vec3(0.75, 0.84, 1.0) * flash * 0.55 * smoothstep(0.0, 0.6, h);

        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  sky.material.dispose();
  sky.material = mat;
  return mat;
}

export class Weather {
  constructor({ scene, sky, sun, hemi, renderer, bloom, city, sfx, mobile = false }) {
    this.scene = scene;
    this.skyMat = upgradeSkyMaterial(sky);
    this.sun = sun;
    this.hemi = hemi;
    this.renderer = renderer;
    this.bloom = bloom;
    this.sfx = sfx;
    this.mobile = mobile;

    // 1 tam gün = 360 sn (~6 dk); klasik PMG gün batımı (18:18) ile başlar
    this.hour = 18.3;
    this.daySpeed = 24 / 360;
    this.autoCycle = true;
    this.autoWeather = true;
    this.presetIdx = 0;

    this.state = "clear";
    this.rain = 0;       // anlık yağmur şiddeti (0..1)
    this.targetRain = 0;
    this.fogAmt = 0;     // ekstra sis (0..1)
    this.targetFog = 0;
    this.wetness = 0;    // ıslak asfalt + lastik kayganlığı (0..1)
    this.night = 0.25;   // 0 gündüz, 1 gece
    this.flash = 0;      // şimşek parlaması
    this.nextWeatherIn = 85;
    this.nextLightningIn = 8;
    this.sunDir = new THREE.Vector3(-0.55, 0.16, 0.82).normalize();
    this.moonDir = new THREE.Vector3(0.55, 0.35, -0.75).normalize();

    // Şehir materyallerini sınıflandır: yol/asfalt (ıslak yansıma) + lamba/pencere (gece parlar)
    this.roadMats = [];
    this.lampMats = [];
    this.windowMats = [];
    if (city) this.registerCity(city);

    // Oyuncunun gece ve yağmur farı
    this.headlight = new THREE.SpotLight("#fff2d6", 0, 64, Math.PI * 0.165, 0.74, 1.38);
    this.headlight.castShadow = false;
    this.headlightTarget = new THREE.Object3D();
    scene.add(this.headlight, this.headlightTarget);
    this.headlight.target = this.headlightTarget;

    // 3B Yağmur çizgi havuzu (sıfır çöp bellek, kamerayı takip eder)
    const count = mobile ? 420 : 880;
    this.rainCount = count;
    this.rainPos = new Float32Array(count * 6);
    this.rainSeeds = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.rainSeeds[i * 3] = (Math.random() - 0.5) * 34;
      this.rainSeeds[i * 3 + 1] = Math.random() * 18;
      this.rainSeeds[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute("position", new THREE.BufferAttribute(this.rainPos, 3));
    // Her damlanın başı parlak, kuyruğu saydam. Sabit bir dağılım
    // kullanarak oyun içi rastgele sayı dizisini değiştirmiyoruz.
    const tint = new Float32Array(count * 8);
    for (let i = 0; i < count; i++) {
      const light = 0.36 + 0.64 * ((i * 73) % 101) / 100;
      tint.set([1, 1, 1, light, 0.62, 0.78, 1, 0.015], i * 8);
    }
    rGeo.setAttribute("color", new THREE.BufferAttribute(tint, 4));
    this.rainMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      color: "#c8dcff",
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    scene.add(this.rainLines);

    this.applyAtmosphere(0);
  }

  registerCity(city) {
    const seen = new Set();
    city.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m || seen.has(m)) continue;
        seen.add(m);
        const name = (m.name || "").toLowerCase();
        // emissiveIntensity üç.js'te varsayılan 1; yalnız gerçekten ışık saçan renk sayılır.
        // Lamp_Street adındaki "street" yol sayılmasın, Signal_Box'taki "sign" lamba sayılmasın.
        const glow = (m.emissive?.r || 0) + (m.emissive?.g || 0) + (m.emissive?.b || 0);
        const emits = glow > 0.02 && (m.emissiveIntensity || 0) > 0;
        if (emits && (/lamp|neon|lantern|bulb/.test(name) || /(^|_)sign(_|$)/.test(name))) {
          this.lampMats.push({ m, e0: m.emissiveIntensity });
        } else if (emits && /win|glass|lit/.test(name)) {
          this.windowMats.push({ m, e0: m.emissiveIntensity });
        } else if (/asphalt|sidewalk|curb|cobble|gravel|wash_pad|road/.test(name)) {
          this.roadMats.push({
            m,
            r0: m.roughness ?? 0.85,
            env0: m.envMapIntensity ?? 1.0,
          });
        }
      }
    });
  }

  /** Renk paleti: gökyüzü/sis/ışık anahtar kareleri (null: doğal) */
  setPalette(keys) {
    this.skyKeys = keys || null;
    this.applyAtmosphere(0);
  }

  setTime(hour) {
    this.hour = ((hour % 24) + 24) % 24;
    this.applyAtmosphere(0);
  }

  cycleTime() {
    this.presetIdx = (this.presetIdx + 1) % TIME_PRESETS.length;
    const p = TIME_PRESETS[this.presetIdx];
    this.hour = p.hour;
    this.applyAtmosphere(0);
    return p.name;
  }

  setWeather(state) {
    if (!WEATHER_LABELS[state]) return;
    this.state = state;
    this.targetRain = state === "storm" ? 1.0 : state === "rain" ? 0.62 : 0.0;
    this.targetFog = state === "fog" ? 1.0 : state === "storm" ? 0.55 : state === "rain" ? 0.28 : 0.0;
    this.nextWeatherIn = 110;
  }

  cycleWeather() {
    const idx = (WEATHER_STATES.indexOf(this.state) + 1) % WEATHER_STATES.length;
    this.setWeather(WEATHER_STATES[idx]);
    return WEATHER_LABELS[this.state];
  }

  get label() {
    const h = Math.floor(this.hour) % 24;
    const m = Math.floor((this.hour - Math.floor(this.hour)) * 60);
    const hh = String(h).padStart(2, "0");
    const mm = String(m).padStart(2, "0");
    return `${hh}:${mm} · ${WEATHER_LABELS[this.state]}`;
  }

  update(dt, bike, camera, active = true) {
    if (this.autoCycle) {
      this.hour = (this.hour + this.daySpeed * dt) % 24;
    }

    if (this.autoWeather && active) {
      this.nextWeatherIn -= dt;
      if (this.nextWeatherIn <= 0) {
        const roll = Math.random();
        if (this.state === "clear") {
          this.setWeather(roll < 0.55 ? "rain" : roll < 0.8 ? "fog" : "storm");
        } else {
          this.setWeather(roll < 0.65 ? "clear" : "rain");
        }
        this.nextWeatherIn = 75 + Math.random() * 65;
      }
    }

    // Hava parametrelerini yumuşakça geçir
    const k = Math.min(1, dt * 0.45);
    this.rain += (this.targetRain - this.rain) * k;
    this.fogAmt += (this.targetFog - this.fogAmt) * k;

    // Islak asfalt: yağmurda hızla ıslanır, durunca yavaşça kurur
    const wetTarget = this.rain > 0.08 ? Math.min(1, this.rain * 1.15) : 0;
    const wetRate = wetTarget > this.wetness ? 0.14 : 0.035;
    this.wetness += (wetTarget - this.wetness) * Math.min(1, dt * wetRate);

    // Fırtınada ara sıra şimşek + uzak gök gürültüsü
    this.flash = Math.max(0, this.flash - dt * 3.8);
    if (this.state === "storm" && this.rain > 0.65 && active) {
      this.nextLightningIn -= dt;
      if (this.nextLightningIn <= 0) {
        this.flash = 1.0;
        this.nextLightningIn = 7 + Math.random() * 14;
        this.sfx?.thunder?.();
      }
    }

    this.applyAtmosphere(dt);
    this.updateRain(dt, bike, camera);
    this.updateHeadlight(bike);
    this.sfx?.rain?.(active ? this.rain : 0);
  }

  applyAtmosphere(dt) {
    // Saat anahtar kareleri arasında interpolasyon
    let i = 0;
    const K = this.skyKeys || SKY_KEYS;
    while (i < K.length - 2 && this.hour > K[i + 1][0]) i++;
    const a = K[i];
    const b = K[i + 1];
    const t = Math.max(0, Math.min(1, (this.hour - a[0]) / Math.max(0.001, b[0] - a[0])));
    const s = t * t * (3 - 2 * t);

    const overcast = Math.min(1, this.rain * 0.85 + this.fogAmt * 0.5);
    this.night = a[11] + (b[11] - a[11]) * s;

    const u = this.skyMat.uniforms;
    lerpColorHex(u.top.value, a[1], b[1], s).lerp(_overcastTop, overcast * 0.72);
    lerpColorHex(u.mid.value, a[2], b[2], s).lerp(_overcastMid, overcast * 0.75);
    lerpColorHex(u.horizon.value, a[3], b[3], s).lerp(_overcastHor, overcast * 0.72);

    // Güneş & Ay yörüngesi (06:00 doğuş, 12:00 tepe, 18:30 batış)
    const ang = ((this.hour - 6.0) / 24.0) * Math.PI * 2;
    const elev = Math.sin(ang);
    const horiz = Math.cos(ang);
    this.sunDir.set(-horiz * 0.72, Math.max(-0.22, elev * 0.85), 0.62).normalize();
    this.moonDir.set(horiz * 0.65, Math.max(0.18, -elev * 0.78), -0.68).normalize();
    u.sunDir.value.copy(this.sunDir);
    u.moonDir.value.copy(this.moonDir);
    u.night.value = this.night;
    u.overcast.value = overcast;
    u.flash.value = this.flash;
    u.time.value += dt;

    // Sis rengi ve yoğunluğu
    lerpColorHex(this.scene.fog.color, a[4], b[4], s);
    if (overcast > 0.01) {
      this.scene.fog.color.lerp(_stormFog, overcast * (0.45 + 0.35 * this.night));
    }
    this.scene.fog.density = 0.00105 + this.fogAmt * 0.0028 + this.rain * 0.0011;

    // Ana ışık (gündüz güneş, gece ay) + şimşek parlaması
    lerpColorHex(this.sun.color, a[5], b[5], s);
    const baseSun = a[6] + (b[6] - a[6]) * s;
    this.sun.intensity = baseSun * (1 - overcast * 0.55) + this.flash * 2.4;

    lerpColorHex(this.hemi.color, a[7], b[7], s);
    lerpColorHex(this.hemi.groundColor, a[8], b[8], s);
    this.hemi.intensity = (a[9] + (b[9] - a[9]) * s) * (1 - overcast * 0.22) + this.flash * 0.65;

    // Alçak güneşte sürücü ve yolun gölgede kalan yüzleri için gök ışığı.
    this.hemi.intensity += 0.32 * (1 - THREE.MathUtils.smoothstep(elev, 0, 0.42)) * (1 - this.night * 0.6);
    this.renderer.toneMappingExposure = a[10] + (b[10] - a[10]) * s;
    if (this.bloom) {
      this.bloom.strength = 0.14 + this.night * 0.14 + this.wetness * 0.08;
    }

    // Islak asfalt yansımaları
    const w = this.wetness;
    for (const item of this.roadMats) {
      if (item.m.userData.roadParams) item.m.userData.roadParams.w = w;
      item.m.roughness = item.r0 * (1 - 0.78 * w) + 0.12 * w;
      item.m.envMapIntensity = item.env0 * (1 + 1.35 * w);
    }

    // Gece sokak lambaları ve bina pencereleri parlasın, öğlen kısılsın
    const lampScale = 0.25 + 1.15 * this.night + 0.35 * overcast;
    for (const item of this.lampMats) item.m.emissiveIntensity = item.e0 * lampScale;
    const winScale = 0.15 + 1.05 * this.night;
    for (const item of this.windowMats) item.m.emissiveIntensity = item.e0 * winScale;
  }

  updateRain(dt, bike, camera) {
    if (this.rain < 0.03) {
      this.rainLines.visible = false;
      return;
    }
    this.rainLines.visible = true;
    this.rainMat.opacity = Math.min(0.62, this.rain * 0.58);

    const cx = camera.position.x;
    const cy = camera.position.y;
    const cz = camera.position.z;
    const fall = (22 + this.rain * 14) * dt;
    const windX = (bike ? -Math.sin(bike.yaw) * bike.speed * 0.18 : 0) + 1.8;
    const windZ = (bike ? -Math.cos(bike.yaw) * bike.speed * 0.18 : 0) + 0.7;
    const streakLen = 0.29 + this.rain * 0.35;

    const pos = this.rainPos;
    const seeds = this.rainSeeds;
    for (let i = 0; i < this.rainCount; i++) {
      const si = i * 3;
      const rate = 0.72 + (i % 13) * 0.04;
      seeds[si + 1] -= fall * rate;
      if (seeds[si + 1] < -3) seeds[si + 1] += 18;
      const x = cx + seeds[si];
      const y = cy + seeds[si + 1] - 4;
      const z = cz + seeds[si + 2];
      const pi = i * 6;
      pos[pi] = x;
      pos[pi + 1] = y;
      pos[pi + 2] = z;
      // Yakındaki damlaların ekranı boydan boya kesmesini önle.
      const span = Math.min(1, (Math.abs(seeds[si]) + Math.abs(seeds[si + 2])) * 0.16) * rate;
      pos[pi + 3] = x - windX * 0.019 * span;
      pos[pi + 4] = y + streakLen * span;
      pos[pi + 5] = z - windZ * 0.019 * span;
    }
    this.rainLines.geometry.attributes.position.needsUpdate = true;
  }

  updateHeadlight(bike) {
    const brake = this.brake ?? 0;
    for (const { m } of this.roadMats) {
      if (!m.userData.roadLight) continue;
      const p = bike?.object.position;
      const tail = bike && !bike.crashed ? (0.045 * this.night + 0.12 * brake) * (0.5 + this.wetness) : 0;
      m.userData.roadLight.set(this.night + this.rain * 0.24, tail);
      m.userData.rearLight.set(p?.x ?? 1e6, p?.z ?? 1e6, Math.sin(bike?.yaw ?? 0), Math.cos(bike?.yaw ?? 0));
    }
    if (!bike) {
      this.headlight.intensity = 0;
      return;
    }
    const power = Math.max(0, this.night - 0.15) * 92 + this.rain * 26;
    this.headlight.intensity = bike.crashed ? power * 0.25 : power;
    if (this.headlight.intensity < 0.2) return;
    const p = bike.object.position;
    const fx = -Math.sin(bike.yaw);
    const fz = -Math.cos(bike.yaw);
    this.headlight.position.set(p.x + fx * 1.0, p.y + 1.05, p.z + fz * 1.0);
    this.headlightTarget.position.set(p.x + fx * 22, p.y - 1.3, p.z + fz * 22);
    this.headlightTarget.updateMatrixWorld();
  }
}
