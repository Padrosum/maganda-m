// Padrosia denizi ve göl: city.glb'deki tek su düzleminin (Lake_Water) yerine
// geçen gölgelendirici. Kıyıdan açığa derinlik rengi (turkuaz sığlık -> lacivert
// açık deniz), dört yönlü hareketli dalga normalleri, gökyüzü yansıması (Fresnel),
// güneş parıltısı ve kıyıya vuran köpük şeritleri. Derinlik, arazi yüksekliğinden
// bir kez örneklenen 8 bit dokudan okunur (karada 0, 20 m ve ötesi 1).
import * as THREE from "three";

const DEPTH_MAX = 20;

/** Arazi yüksekliğinden derinlik dokusu: box [x0, z0, x1, z1] (three) */
function depthTexture(ground, water, box, n) {
  const [x0, z0, x1, z1] = box;
  const data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) {
    const z = z0 + ((z1 - z0) * (j + 0.5)) / n;
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * (i + 0.5)) / n;
      const d = Math.max(0, Math.min(1, (water - ground.terrainAt(x, z)) / DEPTH_MAX));
      const k = (j * n + i) * 4;
      data[k] = Math.round(d * 255);
      data[k + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
}

export class Sea {
  /**
   * mesh: city.glb su düzlemi; ground: city.js Ground (terrainAt); water: su yüksekliği;
   * box: derinlik dokusunun kapsadığı alan (adanın tamamı + kara suları)
   */
  constructor(mesh, ground, { water = -2.6, box, mobile = false } = {}) {
    this.mesh = mesh;
    const n = mobile ? 384 : 768;
    this.uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 },
      uDepth: { value: null },
      uBox: { value: new THREE.Vector4(...box) },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunCol: { value: new THREE.Color(1, 0.95, 0.85) },
      uTop: { value: new THREE.Color("#2a4f8a") },
      uHor: { value: new THREE.Color("#b9d2e6") },
      uLight: { value: 1 },
      uNight: { value: 0 },
      uDetail: { value: mobile ? 0 : 1 },
    }]);
    this.uniforms.uDepth.value = depthTexture(ground, water, box, n);
    this.material = new THREE.ShaderMaterial({
      name: "Sea",
      uniforms: this.uniforms,
      fog: true,
      transparent: true,
      vertexShader: /* glsl */ `
        #include <common>
        #include <fog_pars_vertex>
        varying vec3 vWP;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWP = wp.xyz;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        #include <common>
        #include <fog_pars_fragment>
        uniform float uTime, uLight, uNight, uDetail;
        uniform sampler2D uDepth;
        uniform vec4 uBox;
        uniform vec3 uSunDir, uSunCol, uTop, uHor;
        varying vec3 vWP;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
        }
        // yönlü dalga: eğim (dx, dz) katkısı
        vec2 wave(vec2 p, vec2 dir, float k, float sp, float a) {
          float ph = dot(p, dir) * k + uTime * sp;
          return dir * (a * k * cos(ph));
        }

        void main() {
          vec2 p = vWP.xz;
          vec2 uv = (p - uBox.xy) / (uBox.zw - uBox.xy);
          float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
          float depth = mix(${DEPTH_MAX.toFixed(1)}, texture2D(uDepth, clamp(uv, 0.0, 1.0)).r * ${DEPTH_MAX.toFixed(1)}, inside);
          if (depth < 0.02) discard; // kara

          float dist = length(cameraPosition - vWP);
          float fade = 1.0 - smoothstep(60.0, 900.0, dist); // uzakta ince dalga titremesin
          vec2 g = wave(p, normalize(vec2(1.0, 0.35)), 0.085, 1.25, 0.55)
                 + wave(p, normalize(vec2(-0.4, 1.0)), 0.13, 1.6, 0.32)
                 + wave(p, normalize(vec2(0.8, -0.7)), 0.21, 2.1, 0.18);
          g += (wave(p, normalize(vec2(-1.0, -0.2)), 0.47, 3.1, 0.07) + wave(p, normalize(vec2(0.2, 1.0)), 0.83, 4.0, 0.035)) * fade;
          if (uDetail > 0.5) {
            float e = 0.6, t = uTime * 0.6;
            float n0 = vnoise(p * 0.9 + vec2(t, -t * 0.7));
            g += vec2(vnoise(p * 0.9 + vec2(e, 0) + vec2(t, -t * 0.7)) - n0, vnoise(p * 0.9 + vec2(0, e) + vec2(t, -t * 0.7)) - n0) * 0.35 * fade;
          }
          // sığlıkta dalgalar kıyıya doğru diklenir, çok sığda durulur; uzakta yatışır (titreşim olmasın)
          g *= mix(0.45, 1.0, smoothstep(0.3, 4.0, depth)) * mix(1.0, 0.35, smoothstep(150.0, 1400.0, dist));
          vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
          vec3 V = normalize(cameraPosition - vWP);
          vec3 L = normalize(uSunDir);

          float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
          vec3 R = reflect(-V, N);
          vec3 sky = mix(uHor, uTop, smoothstep(-0.02, 0.32, R.y)) * 0.82;

          // derinlik rengi: kumlu sığlık -> turkuaz -> lacivert
          vec3 shallow = vec3(0.16, 0.58, 0.58), mid = vec3(0.04, 0.33, 0.45), deep = vec3(0.015, 0.11, 0.22);
          vec3 body = mix(shallow, mid, smoothstep(0.4, 4.0, depth));
          body = mix(body, deep, smoothstep(4.0, 16.0, depth));
          float diff = max(dot(N, L), 0.0) * 0.5 + 0.5;
          body *= uLight * (0.5 + 0.6 * diff);
          // güneşe karşı dalga tepelerinden geçen ışık (yeşilimsi parlaklık)
          float sss = pow(max(dot(V, -L), 0.0), 4.0) * max(g.x + g.y, 0.0) * 1.5;
          body += vec3(0.05, 0.25, 0.2) * sss * uLight;

          vec3 col = mix(body, sky * (0.55 + 0.45 * uLight), fres * 0.7);
          float spec = pow(max(dot(R, L), 0.0), 380.0) * 6.0 + pow(max(dot(R, L), 0.0), 40.0) * 0.18;
          col += uSunCol * spec * step(0.0, L.y) * (1.0 - uNight);

          // kıyı köpüğü: kıyıya koşan şeritler + gürültü
          float shore = 1.0 - smoothstep(0.0, 1.6, depth);
          float band = sin(depth * 6.5 - uTime * 1.7) * 0.5 + 0.5;
          float fn = vnoise(p * 0.55 + vec2(uTime * 0.25, uTime * 0.1)) * 0.6 + vnoise(p * 1.7 - uTime * 0.3) * 0.4;
          float foam = shore * smoothstep(0.5, 0.85, fn * 0.7 + band * 0.4 + shore * 0.3);
          foam += (1.0 - smoothstep(0.0, 0.18, depth)) * 0.65; // su kenarı
          // açıkta dalga tepelerinde seyrek beyaz köpük
          foam += smoothstep(0.93, 1.0, vnoise(p * 0.08 + uTime * 0.04) * 0.55 + length(g) * 0.8) * 0.22 * fade * smoothstep(5.0, 12.0, depth);
          col = mix(col, vec3(0.93, 0.96, 0.97) * (0.35 + 0.65 * uLight), clamp(foam, 0.0, 1.0) * 0.9);

          float alpha = mix(0.55, 1.0, smoothstep(0.05, 2.2, depth));
          gl_FragColor = vec4(col, max(alpha, clamp(foam, 0.0, 1.0)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    mesh.material = this.material;
    mesh.receiveShadow = false;
    mesh.renderOrder = 1;
  }

  /** Her kare: zaman ve gökyüzü / güneş renkleri (weather.js ile uyumlu) */
  update(t, { sunDir, top, horizon, sunColor, sunInt = 3, night = 0 }) {
    const u = this.uniforms;
    u.uTime.value = t;
    if (sunDir) u.uSunDir.value.copy(sunDir);
    if (top) u.uTop.value.copy(top);
    if (horizon) u.uHor.value.copy(horizon);
    if (sunColor) u.uSunCol.value.copy(sunColor);
    u.uNight.value = night;
    u.uLight.value = Math.max(0.12, Math.min(1.15, 0.25 + sunInt * 0.25)) * (1 - 0.55 * night);
  }
}
