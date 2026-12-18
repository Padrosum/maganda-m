// Çizim çağrısı azaltma yardımcıları.
// bakeStatic: hiç kıpırdamayan küçük parçaları (pano, radar direği, tabela)
// malzemeye göre tek ağ hâlinde birleştirir: N parça -> malzeme sayısı kadar çağrı.
// toVertexColors: çok malzemeli iskeletli ağı, malzeme renklerini köşe rengine
// yazarak tek malzemeye indirir (hamam böceği: 5 çağrı -> 1).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Parçaların öznitelik kümesini eşitler (mergeGeometries aynı adları ister) */
function normalize(geos) {
  const names = new Set(geos.flatMap((g) => Object.keys(g.attributes)));
  const common = [...names].filter((n) => geos.every((g) => g.attributes[n]));
  const indexed = geos.some((g) => g.index);
  return geos.map((g) => {
    if (indexed && !g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    for (const n of Object.keys(g.attributes)) if (!common.includes(n)) g.deleteAttribute(n);
    for (const n of Object.keys(g.morphAttributes)) delete g.morphAttributes[n];
    return g;
  });
}

/**
 * root altındaki ağları (keep(mesh) false dönenler) malzemeye göre birleştirir,
 * root'a geri ekler ve eskilerini kaldırır. Gölge: grupta biri atıyorsa birleşik de atar.
 * Dönüş: oluşan ağlar.
 */
export function bakeStatic(root, keep = () => false) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const gone = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || keep(o) || Array.isArray(o.material)) return;
    const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    let b = buckets.get(o.material);
    if (!b) buckets.set(o.material, (b = { geos: [], cast: false, recv: false, order: o.renderOrder }));
    b.geos.push(g);
    b.cast ||= o.castShadow;
    b.recv ||= o.receiveShadow;
    gone.push(o);
  });
  for (const o of gone) o.removeFromParent();
  // boş kalan gruplar
  const empty = [];
  root.traverse((o) => { if (o !== root && !o.isMesh && !o.isLight && o.children.length === 0 && o.type === "Group") empty.push(o); });
  for (const o of empty) o.removeFromParent();
  const out = [];
  for (const [mat, b] of buckets) {
    const geo = mergeGeometries(normalize(b.geos), false);
    if (!geo) continue;
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = b.cast;
    m.receiveShadow = b.recv;
    m.renderOrder = b.order;
    root.add(m);
    out.push(m);
  }
  return out;
}

/**
 * Bir düğümün altındaki, aynı iskeleti paylaşan çok malzemeli SkinnedMesh
 * parçalarını tek ağa indirir; renkler köşe rengine geçer. material verilmezse
 * köşe renkli tek MeshStandardMaterial kurulur.
 */
export function toVertexColors(node, material) {
  const parts = node.children.filter((o) => o.isSkinnedMesh);
  if (parts.length < 2) return parts[0] || null;
  const geos = parts.map((p) => {
    const g = p.geometry.clone();
    const n = g.attributes.position.count;
    const c = p.material.color || new THREE.Color(1, 1, 1);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    // Draco parçaları farklı tamsayı türleri verebilir: hepsini aynı türe çek
    for (const k of ["skinIndex", "skinWeight"]) {
      const a = g.attributes[k];
      if (!a) continue;
      const T = k === "skinIndex" ? Uint16Array : Float32Array;
      const arr = new T(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) arr[i * a.itemSize + j] = a.getComponent(i, j);
      g.setAttribute(k, new THREE.BufferAttribute(arr, a.itemSize));
    }
    for (const k of ["position", "normal"]) {
      const a = g.attributes[k];
      if (a && (a.normalized || !(a.array instanceof Float32Array))) {
        const arr = new Float32Array(a.count * 3);
        for (let i = 0; i < a.count; i++) for (let j = 0; j < 3; j++) arr[i * 3 + j] = a.getComponent(i, j);
        g.setAttribute(k, new THREE.BufferAttribute(arr, 3));
      }
    }
    return g;
  });
  const geo = mergeGeometries(normalize(geos), false);
  const keepMesh = parts[0];
  keepMesh.geometry = geo;
  keepMesh.material = material || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.05 });
  for (const p of parts.slice(1)) p.removeFromParent();
  return keepMesh;
}
