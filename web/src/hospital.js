// Adrian Padros, Ablası için canını bile verir.
// Altay Devlet Hastanesi (Blender: blender/hospital.py, yerleşim city.py HOSP_BLOCK).
// Bayılınca 112 seni buraya getirir: kapıdan yürüyerek çıkar, avludaki motoruna binersin.
// Acil saçağının altında park hâlinde iki ambulans durur (ambulance.glb kopyaları).

export class Hospital {
  constructor(scene, data, gltf, city, { shadows = true } = {}) {
    this.data = data;
    this.city = city;
    this.scene = scene;
    this.object = gltf.scene;
    this.object.name = "AltayHastanesi";
    const [x, z] = data.p;
    this.object.position.set(x, city.groundAt(x, z + 12), z);
    this.object.rotation.y = data.yaw || 0;
    this.object.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = shadows;
      o.receiveShadow = true;
    });
    scene.add(this.object);
  }

  /** Acil saçağı altına park hâlinde ambulanslar: ışıkları kısık (sönük tepe lambası) */
  addAmbulances(model) {
    const dim = new Map();
    for (const [x, z] of this.data.ambs || []) {
      const a = model.clone(true);
      a.traverse((o) => {
        if (!o.isMesh) return;
        const swap = (m) => {
          if (m.name !== "Amb_LightRed" && m.name !== "Amb_LightBlue") return m;
          if (!dim.has(m)) {
            const c = m.clone();
            c.emissiveIntensity = 0.15;
            dim.set(m, c);
          }
          return dim.get(m);
        };
        o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
        o.castShadow = this.object.children[0]?.castShadow ?? true;
      });
      a.position.set(x, this.city.groundAt(x, z), z);
      this.scene.add(a);
    }
  }

  /** Canlanma noktaları: motor (yola bakar) ve kapının önü */
  get bike() { return { x: this.data.bike[0], z: this.data.bike[1], yaw: 0 }; }
  get door() { return { x: this.data.door[0], z: this.data.door[1], yaw: 0 }; }
}
