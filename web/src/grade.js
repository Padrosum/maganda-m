// Şehrin renk filtresi: "Miami" (canlı neon pembe, turkuaz, mor gün batımı, pastel cepheler)
// ya da "Doğal". Filtre iki katmanda çalışır ve son işlem geçişi istemez, böylece
// telefonda da (son işlemsiz çizim) aynı görünür:
//  1) Ton eşleme: three'nin CustomToneMapping kancası ACES'ten sonra renk derecelendirmesi
//     yapar (doygunluk, gölgede mor-turkuaz, ışıkta sıcak pembe, hafif S eğrisi).
//     Her malzemenin kendi parça gölgelendiricisinde (ya da son işlemde OutputPass'ta) çalışır.
//  2) Sahne paleti: gökyüzü/sis/ışık anahtar kareleri (weather.js) ve cephe/neon malzeme renkleri.
import * as THREE from "three";

export const GRADES = {
  miami: { name: "Miami", tone: THREE.CustomToneMapping },
  natural: { name: "Doğal", tone: THREE.ACESFilmicToneMapping },
};

// ACES'ten sonra algısal (gama) uzayda derecelendirme. Değerler sabit: program önbelleği şişmesin.
const MIAMI_TONE = /* glsl */ `
vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping( color );
  vec3 g = pow( max( c, vec3( 0.0 ) ), vec3( 1.0 / 2.2 ) );
  float l = dot( g, vec3( 0.2126, 0.7152, 0.0722 ) );
  // canlılık: az doygun renkleri daha çok it, ten ve gökyüzü patlamasın
  float sat = max( g.r, max( g.g, g.b ) ) - min( g.r, min( g.g, g.b ) );
  g = mix( vec3( l ), g, 1.14 + 0.26 * ( 1.0 - sat ) );
  // bölünmüş ton: gölgeler mor-çivit, orta tonlar turkuaza yakın, ışıklar sıcak pembe-şeftali
  float sh = 1.0 - smoothstep( 0.0, 0.42, l );
  float hi = smoothstep( 0.45, 1.0, l );
  float md = 1.0 - sh - hi;
  g += vec3( 0.045, -0.02, 0.085 ) * sh;
  g += vec3( -0.018, 0.016, 0.022 ) * md;
  g += vec3( 0.05, -0.006, 0.012 ) * hi;
  // hafif S eğrisi ve kaldırılmış siyahlar (gece göğü mor kalsın, simsiyah değil)
  g = clamp( g, 0.0, 1.0 );
  g = mix( g, g * g * ( 3.0 - 2.0 * g ), 0.22 );
  g = g * 0.975 + vec3( 0.012, 0.004, 0.022 );
  return pow( clamp( g, 0.0, 1.0 ), vec3( 2.2 ) );
}`;

let installed = false;
/** ShaderChunk'taki boş CustomToneMapping'i Miami derecelendirmesiyle değiştir (ilk çizimden önce). */
export function installGrade() {
  if (installed) return;
  installed = true;
  const chunk = THREE.ShaderChunk.tonemapping_pars_fragment;
  const stub = "vec3 CustomToneMapping( vec3 color ) { return color; }";
  if (!chunk.includes(stub)) {
    console.warn("grade: CustomToneMapping kancası bulunamadı");
    return;
  }
  THREE.ShaderChunk.tonemapping_pars_fragment = chunk.replace(stub, MIAMI_TONE);
}

// Miami gökyüzü anahtar kareleri (weather.js SKY_KEYS biçimi):
// [saat, top, mid, horizon, fog, sunColor, sunInt, hemiSky, hemiGnd, hemiInt, exp, night]
export const SKY_MIAMI = [
  [0.0,  "#0b0624", "#1d0c40", "#4c1454", "#21103a", "#9aa4ff", 0.55, "#5b3f9e", "#1a0f26", 0.46, 1.12, 1.0],
  [5.0,  "#1a1448", "#5b3a88", "#ff7c9e", "#6c3e70", "#ff9cb2", 0.92, "#8c6ec4", "#2a1a2c", 0.56, 1.16, 0.72],
  [6.5,  "#2a62bd", "#7cbcec", "#ffb6aa", "#c9a3ba", "#ffd2b2", 1.95, "#b9dbff", "#4b3742", 0.80, 1.22, 0.15],
  [12.0, "#0b7fda", "#34c6f2", "#c4f5ff", "#bfe8f2", "#fff2de", 3.10, "#c8f3ff", "#6b5a4d", 0.98, 1.14, 0.0],
  [16.8, "#1563bc", "#5cb4e4", "#ffc2aa", "#dab2b4", "#ffd6aa", 2.75, "#c9def7", "#5a4039", 0.86, 1.20, 0.0],
  [18.3, "#2b1663", "#a63e90", "#ff7a58", "#c3627c", "#ff8c72", 2.60, "#c28ce8", "#4b2231", 0.72, 1.28, 0.25],
  [20.0, "#130a35", "#3c1a5e", "#a42c7a", "#3c1e4c", "#a28eea", 0.75, "#6b4db2", "#20142a", 0.50, 1.15, 0.88],
  [24.0, "#0b0624", "#1d0c40", "#4c1454", "#21103a", "#9aa4ff", 0.55, "#5b3f9e", "#1a0f26", 0.46, 1.12, 1.0],
];

// Cephe renk çarpanları (doğrusal, 1'i aşabilir: koyu tuğlayı pastele kaldırmak için yeşil/mavi
// kanalları yükseltir): tuğla somon pembe, sıva pastel pembe-lila, beton nane, cam turkuaz
const FACADE_TINT = {
  Facade_Brick: [1.05, 1.55, 1.7],
  Facade_Plaster: [1.12, 0.92, 1.18],
  Facade_Concrete: [0.82, 1.14, 1.08],
  Facade_Glass: [0.8, 1.12, 1.22],
};
const NEON_BOOST = 1.45;

/**
 * Şehir malzemelerine paleti uygula. Özgün renkler malzemenin userData'sında saklanır,
 * böylece Doğal'a dönülünce geri gelir.
 */
export function applyCityPalette(city, grade, { rebase = false } = {}) {
  const miami = grade === "miami";
  const seen = new Set();
  city.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || seen.has(m)) continue;
      seen.add(m);
      const base = (m.name || "").split(".")[0];
      const tint = FACADE_TINT[base];
      if (tint && m.color) {
        // rebase: ayrıntılı dokular malzemeyi yeniden kurdu (renk beyaza döndü), yeni taban budur
        if (!m.userData.color0 || rebase) m.userData.color0 = m.color.clone();
        m.color.copy(m.userData.color0);
        if (miami) m.color.multiply(new THREE.Color().setRGB(...tint));
      }
      if (/^Neon_/.test(base) && m.emissive) {
        if (m.userData.neon0 === undefined) m.userData.neon0 = m.emissive.clone();
        m.emissive.copy(m.userData.neon0);
        if (miami) m.emissive.multiplyScalar(NEON_BOOST);
      }
    }
  });
}
