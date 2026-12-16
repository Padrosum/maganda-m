// Şehrin renk filtresi: "Miami" (turkuaz gök, sıcak gün batımı, pastel cepheler, neon; pembe ölçülü)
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
  g = mix( vec3( l ), g, 1.1 + 0.2 * ( 1.0 - sat ) );
  // bölünmüş ton: gölgeler turkuaz-mavi, orta tonlar hafif turkuaz, ışıklar sıcak şeftali (pembe değil)
  float sh = 1.0 - smoothstep( 0.0, 0.42, l );
  float hi = smoothstep( 0.45, 1.0, l );
  float md = 1.0 - sh - hi;
  g += vec3( -0.012, 0.018, 0.05 ) * sh;
  g += vec3( -0.014, 0.014, 0.014 ) * md;
  g += vec3( 0.032, 0.014, -0.012 ) * hi;
  // hafif S eğrisi ve hafifçe kaldırılmış, mavimsi siyahlar
  g = clamp( g, 0.0, 1.0 );
  g = mix( g, g * g * ( 3.0 - 2.0 * g ), 0.22 );
  g = g * 0.98 + vec3( 0.004, 0.008, 0.016 );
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
  [0.0,  "#080b26", "#141a42", "#2c2456", "#141838", "#9aa8ff", 0.55, "#47549a", "#14141f", 0.46, 1.12, 1.0],
  [5.0,  "#151a4a", "#4a4a8c", "#ff9c8a", "#5a4a6c", "#ffa898", 0.92, "#8079c0", "#2a1e28", 0.56, 1.16, 0.72],
  [6.5,  "#2a66c0", "#7cc0ec", "#ffc6a8", "#c2b0b4", "#ffd6b0", 1.95, "#b9dcff", "#4b3a3a", 0.80, 1.22, 0.15],
  [12.0, "#0b80da", "#34c8f2", "#c6f6ff", "#c0eaf2", "#fff4e2", 3.10, "#c8f4ff", "#6b5c4d", 0.98, 1.14, 0.0],
  [16.8, "#1566c0", "#5cb8e6", "#ffcaa6", "#d6bcae", "#ffd8a8", 2.75, "#c9e0f8", "#5a4438", 0.86, 1.20, 0.0],
  [18.3, "#243272", "#6c5aa2", "#ff8a58", "#b08078", "#ff9a6c", 2.60, "#a8b0e8", "#4a2c2a", 0.72, 1.26, 0.25],
  [20.0, "#0f1238", "#262a62", "#6c3a6e", "#262848", "#a2a0ea", 0.75, "#5258aa", "#1a1626", 0.50, 1.14, 0.88],
  [24.0, "#080b26", "#141a42", "#2c2456", "#141838", "#9aa8ff", 0.55, "#47549a", "#14141f", 0.46, 1.12, 1.0],
];

// Cephe renk çarpanları (doğrusal, 1'i aşabilir: koyu tuğlayı pastele kaldırmak için yeşil/mavi
// kanalları yükseltir): tuğla şeftali-terakota, sıva limon-krem, beton nane, cam turkuaz
const FACADE_TINT = {
  Facade_Brick: [1.02, 1.42, 1.3],
  Facade_Plaster: [1.08, 1.06, 0.9],
  Facade_Concrete: [0.82, 1.14, 1.08],
  Facade_Glass: [0.8, 1.12, 1.22],
};
const NEON_BOOST = 1.3;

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
