// ============================================================================
// Personnages 3D originaux : squelette hiérarchique (articulations) habillé de
// géométries procédurales, animations procédurales mélangées (repos, marche,
// course, saut, atterrissage, sort, bouclier, esquive, interaction, potion,
// défaite…) et cape simulée par un tissu de Verlet léger.
// ============================================================================
'use strict';

const CHAR_DEFS = {
  snape: { name: 'Severus Rogue', height: 1.86, skin: 0xd9cfc2, hair: 0x0c0b0b, robe: 0x0b0b0d, coat: 0x111114, accent: 0x15161a, boots: 0x09090a, hairStyle: 'curtain', nose: 'hook', brows: 'severe', buttons: true, cape: true, capeLen: 1.35, capeW: 0.62 },
  dumbledore: { name: 'Albus Dumbledore', height: 1.95, skin: 0xe3c9b0, hair: 0xd8d8d8, robe: 0x35275e, coat: 0x2b2050, accent: 0xb9a45a, boots: 0x2a1d3a, hairStyle: 'sage', beard: 'long', hat: 0x35275e, glasses: 'half', nose: 'long', cape: true, capeLen: 1.45, capeW: 0.6, stars: true },
  harry: { name: 'Harry Potter', height: 1.72, skin: 0xe2bfa0, hair: 0x120d0a, robe: 0x101012, coat: 0x2a2a30, accent: 0x7a1414, boots: 0x18120e, hairStyle: 'messy', glasses: 'round', scarf: [0x7a1414, 0xc9a13a], scar: true },
  hermione: { name: 'Hermione Granger', height: 1.65, skin: 0xe8c3a6, hair: 0x5a3a22, robe: 0x101012, coat: 0x2a2a30, accent: 0x7a1414, boots: 0x18120e, hairStyle: 'bushy', female: true, scarf: [0x7a1414, 0xc9a13a] },
  ron: { name: 'Ron Weasley', height: 1.84, skin: 0xf0cdb4, hair: 0xb2471c, robe: 0x101012, coat: 0x3a2e28, accent: 0x7a1414, boots: 0x18120e, hairStyle: 'short', freckles: true, scarf: [0x7a1414, 0xc9a13a] },
  draco: { name: 'Drago Malefoy', height: 1.76, skin: 0xead8c8, hair: 0xe8e0c8, robe: 0x141416, coat: 0x141416, accent: 0x1d4a36, boots: 0x0c0c0e, hairStyle: 'slick', shortCoat: true, tie: 0x1d4a36 },
  voldemort: { name: 'Lord Voldemort', height: 1.92, skin: 0xc9ccc8, hair: 0xc9ccc8, robe: 0x070708, coat: 0x0c0c0e, accent: 0x0c0c0e, boots: 0x060606, hairStyle: 'bald', nose: 'flat', eyes: 0xff2020, cape: true, capeLen: 1.6, capeW: 0.7, thin: true },
  bellatrix: { name: 'Bellatrix Lestrange', height: 1.72, skin: 0xe6d7cc, hair: 0x0a0909, robe: 0x0d0b0e, coat: 0x1a1216, accent: 0x2a1020, boots: 0x0a0909, hairStyle: 'wild', female: true, corset: true, cape: true, capeLen: 1.2, capeW: 0.5 },
  mcgonagall: { name: 'Minerva McGonagall', height: 1.76, skin: 0xe6cdb8, hair: 0x8c8c8c, robe: 0x1d5c3a, coat: 0x143e28, accent: 0x5a1a1a, boots: 0x101010, hairStyle: 'bun', hat: 0x143e28, glasses: 'square', female: true },
  hagrid: { name: 'Rubeus Hagrid', height: 2.65, skin: 0xd8a888, hair: 0x2a1a12, robe: 0x4a3220, coat: 0x55391f, accent: 0x3a2a18, boots: 0x2a1a10, hairStyle: 'bushy', beard: 'bushy', bulky: true },
  ginny: { name: 'Ginny Weasley', height: 1.64, skin: 0xf0d0b8, hair: 0xa83a14, robe: 0x101012, coat: 0x2a2a30, accent: 0x7a1414, boots: 0x18120e, hairStyle: 'long', female: true, scarf: [0x7a1414, 0xc9a13a] },
  deatheater: { name: 'Mangemort masqué', height: 1.84, skin: 0xb8b8b8, hair: 0x0a0a0a, robe: 0x0a0a0b, coat: 0x0e0e10, accent: 0x0e0e10, boots: 0x080808, hairStyle: 'hood', mask: true, cape: true, capeLen: 1.3, capeW: 0.55 },
  armor: { name: 'Armure enchantée', height: 1.95, armor: true },
  spectre: { name: 'Gardien spectral', height: 1.9, spectre: true, skin: 0x9fc4ff, robe: 0x3a5a9a, coat: 0x3a5a9a, accent: 0x9fc4ff, boots: 0x000000, hairStyle: 'hood' },
};

class Humanoid {
  constructor(defKey, W, opts) {
    this.key = defKey; this.def = Object.assign({}, CHAR_DEFS[defKey], opts || {}); this.def.key = defKey; this.W = W;
    const d = this.def; this.s = d.height / 1.86;
    this.root = new THREE.Group(); this.root.name = 'char:' + defKey;
    this.mats = []; this.state = 'idle'; this.stateT = 0; this.once = null; this.onceT = 0; this.onceDur = 0;
    this.phase = 0; this.speed = 0; this.grounded = true; this.vy = 0; this.facing = 0; this.lookYaw = 0; this.lookPitch = 0; this.aimPitch = 0;
    this.landT = 0; this.opacity = 1; this.defeatT = 0; this.breath = Math.random() * 10; this.gestT = 0;
    this._build();
    if (d.cape) this.cape = new Cape(this, d.capeLen * this.s, d.capeW * this.s, d.robe);
  }
  mat(color, o) {
    const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, metalness: 0 }, o || {}));
    if (o && o.transparent) { m.userData.wasT = true; m.userData.baseOp = o.opacity; }
    this.mats.push(m); return m;
  }
  _build() {
    const d = this.def, s = this.s;
    const M = (g, m, p, parent, rot) => { const mesh = new THREE.Mesh(g, m); if (p) mesh.position.set(p[0], p[1], p[2]); if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh; };
    const G = (p, parent) => { const g = new THREE.Group(); g.position.set(p[0], p[1], p[2]); parent.add(g); return g; };
    let skinM, hairM, robeM, coatM, accM, bootM;
    if (d.armor) { const iron = this.W.mats.iron.clone(); this.mats.push(iron); skinM = hairM = robeM = coatM = accM = bootM = iron; this.goldM = this.W.mats.gold.clone(); this.mats.push(this.goldM); }
    else if (d.spectre) { const sp = this.mat(d.robe, { transparent: true, opacity: 0.55, emissive: 0x2a4a8a, emissiveIntensity: 1.2, depthWrite: false }); skinM = hairM = robeM = coatM = accM = bootM = sp; }
    else {
      skinM = this.mat(d.skin, { roughness: 0.6 }); hairM = this.mat(d.hair, { roughness: 0.55 }); robeM = this.mat(d.robe, { roughness: 0.92, side: THREE.DoubleSide });
      coatM = this.mat(d.coat, { roughness: 0.8 }); accM = this.mat(d.accent, { roughness: 0.7 }); bootM = this.mat(d.boots, { roughness: 0.5, metalness: 0.1 });
      if (d.stars) { robeM.map = Humanoid.starTexture(); robeM.color.set(0xffffff); robeM.needsUpdate = true; }
    }
    this.skinM = skinM; this.robeM = robeM;
    const bulk = d.bulky ? 1.35 : d.thin ? 0.9 : d.female ? 0.9 : 1;
    // squelette
    const pelvis = this.pelvis = G([0, 0.95 * s, 0], this.root);
    const spine = this.spine = G([0, 0.12 * s, 0], pelvis);
    const chest = this.chest = G([0, 0.26 * s, 0], spine);
    const neck = this.neck = G([0, 0.2 * s, 0], chest);
    const head = this.head = G([0, 0.08 * s, 0], neck);
    this.arms = []; this.legs = [];
    for (const side of [-1, 1]) {
      const sh = G([side * 0.2 * s * bulk, 0.12 * s, 0], chest);
      const el = G([0, -0.29 * s, 0], sh); const hd = G([0, -0.27 * s, 0], el);
      this.arms.push({ sh, el, hd, side });
      const th = G([side * 0.1 * s * bulk, -0.03 * s, 0], pelvis); const kn = G([0, -0.45 * s, 0], th); const ft = G([0, -0.45 * s, 0], kn);
      this.legs.push({ th, kn, ft, side });
    }
    // ---- corps ----
    if (d.armor) {
      M(new THREE.CylinderGeometry(0.2 * s, 0.17 * s, 0.5 * s, 10), coatM, [0, 0.16 * s, 0], spine);
      M(new THREE.SphereGeometry(0.22 * s, 10, 8, 0, TAU, 0, Math.PI / 2), coatM, [0, 0.08 * s, 0], chest);
      M(new THREE.CylinderGeometry(0.23 * s, 0.27 * s, 0.3 * s, 10), coatM, [0, -0.06 * s, 0], pelvis);
      M(new THREE.CylinderGeometry(0.12 * s, 0.13 * s, 0.26 * s, 10), coatM, [0, 0.12 * s, 0], head);
      M(new THREE.ConeGeometry(0.13 * s, 0.16 * s, 10), this.goldM, [0, 0.33 * s, 0], head);
      M(new THREE.BoxGeometry(0.18 * s, 0.025 * s, 0.03 * s), this.W.mats.black, [0, 0.14 * s, 0.12 * s], head);
      this.eyeGlow = M(new THREE.BoxGeometry(0.14 * s, 0.012 * s, 0.01 * s), new THREE.MeshBasicMaterial({ color: 0x8fb7ff, toneMapped: false }), [0, 0.14 * s, 0.135 * s], head);
      for (const a of this.arms) { M(new THREE.SphereGeometry(0.1 * s, 8, 6), coatM, [0, 0, 0], a.sh); M(new THREE.CylinderGeometry(0.06 * s, 0.05 * s, 0.28 * s, 8), coatM, [0, -0.14 * s, 0], a.sh); M(new THREE.CylinderGeometry(0.05 * s, 0.045 * s, 0.26 * s, 8), coatM, [0, -0.13 * s, 0], a.el); M(new THREE.BoxGeometry(0.08 * s, 0.1 * s, 0.06 * s), coatM, [0, -0.05 * s, 0], a.hd); }
      for (const l of this.legs) { M(new THREE.CylinderGeometry(0.075 * s, 0.065 * s, 0.44 * s, 8), coatM, [0, -0.22 * s, 0], l.th); M(new THREE.CylinderGeometry(0.065 * s, 0.055 * s, 0.44 * s, 8), coatM, [0, -0.22 * s, 0], l.kn); M(new THREE.BoxGeometry(0.12 * s, 0.08 * s, 0.24 * s), coatM, [0, -0.02 * s, 0.05 * s], l.ft); }
      // hallebarde
      const hal = G([0, -0.06 * s, 0], this.arms[1].hd); this.weapon = hal;
      M(new THREE.CylinderGeometry(0.02 * s, 0.02 * s, 2.0 * s, 6), this.W.mats.woodDark, [0, 0, 0], hal, [Math.PI / 2, 0, 0]);
      M(new THREE.BoxGeometry(0.03 * s, 0.22 * s, 0.2 * s), coatM, [0, 0.08 * s, 0.9 * s], hal);
      M(new THREE.ConeGeometry(0.03 * s, 0.22 * s, 4), this.goldM, [0, 0, 1.1 * s], hal, [Math.PI / 2, 0, 0]);
      this.wandTipLocal = new THREE.Vector3(0, 0, 1.15 * s); this.wandParent = hal;
      return;
    }
    // torse (redingote / robe)
    const torsoProf = d.corset ? [[0.0, -0.02], [0.17, -0.02], [0.13, 0.12], [0.16, 0.3], [0.17, 0.38], [0.1, 0.48], [0.05, 0.5]] : [[0.0, -0.02], [0.18, -0.02], [0.19, 0.15], [0.21, 0.32], [0.2, 0.42], [0.12, 0.5], [0.06, 0.52]];
    const tg = lathe(torsoProf.map(p => [p[0] * s * bulk, p[1] * s]), 14); tg.scale(1, 1, 0.72);
    M(tg, coatM, [0, -0.04 * s, 0], spine);
    // jupe de robe / pans de manteau
    const len = d.shortCoat ? 0.42 : d.spectre ? 1.0 : 0.86;
    const hem = d.shortCoat ? 0.24 : d.female ? 0.3 : 0.34;
    const skirtProf = []; for (let i = 0; i <= 8; i++) { const t = i / 8; skirtProf.push([(0.2 + (hem - 0.2) * Math.pow(t, 0.8)) * s * bulk, -t * len * s]); }
    const sg = lathe(skirtProf.reverse(), 18); sg.scale(1, 1, 0.82);
    this.skirt = M(sg, robeM, [0, 0.04 * s, 0], pelvis);
    if (d.spectre) { this.skirt.material = robeM; }
    // ceinture / boutons
    if (d.buttons) { for (let i = 0; i < 14; i++) M(new THREE.SphereGeometry(0.009 * s, 6, 4), this.W.mats.black, [0, (0.02 + i * 0.03) * s, 0.145 * s - (i > 9 ? (i - 9) * 0.008 * s : 0)], spine); M(new THREE.BoxGeometry(0.2 * s, 0.06 * s, 0.03 * s), this.mat(0xe8e8e8), [0, 0.47 * s, 0.07 * s], spine); }
    if (d.tie) { M(new THREE.BoxGeometry(0.04 * s, 0.22 * s, 0.01 * s), this.mat(d.tie), [0, 0.32 * s, 0.14 * s], spine); M(new THREE.BoxGeometry(0.16 * s, 0.05 * s, 0.03 * s), this.mat(0xe0e0e0), [0, 0.45 * s, 0.1 * s], spine); }
    if (d.scarf) { const sc = this.mat(d.scarf[0]); sc.map = Humanoid.stripeTexture(d.scarf[0], d.scarf[1]); sc.color.set(0xffffff); const t = new THREE.TorusGeometry(0.1 * s, 0.035 * s, 6, 14); M(t, sc, [0, 0.02 * s, 0], neck, [Math.PI / 2, 0, 0]); M(new THREE.BoxGeometry(0.07 * s, 0.32 * s, 0.03 * s), sc, [0.05 * s, -0.16 * s, 0.13 * s], neck, [0.1, 0, 0.05]); }
    if (d.corset) { M(new THREE.CylinderGeometry(0.14 * s, 0.16 * s, 0.22 * s, 12, 1, true), accM, [0, 0.1 * s, 0], spine); }
    // bras (manches évasées pour les robes)
    for (const a of this.arms) {
      M(new THREE.SphereGeometry(0.075 * s * bulk, 8, 6), coatM, [0, 0, 0], a.sh);
      M(new THREE.CylinderGeometry(0.062 * s * bulk, 0.058 * s * bulk, 0.3 * s, 8), coatM, [0, -0.15 * s, 0], a.sh);
      const cuff = d.shortCoat ? 0.055 : 0.085;
      M(new THREE.CylinderGeometry(0.056 * s * bulk, cuff * s * bulk, 0.27 * s, 8, 1, true), d.shortCoat ? coatM : robeM, [0, -0.135 * s, 0], a.el);
      M(new THREE.SphereGeometry(0.042 * s * bulk, 8, 6), skinM, [0, -0.04 * s, 0], a.hd, null).scale.set(0.9, 1.25, 0.65);
    }
    // jambes (bottes visibles sous la robe)
    for (const l of this.legs) {
      M(new THREE.CylinderGeometry(0.075 * s * bulk, 0.06 * s * bulk, 0.44 * s, 8), d.shortCoat ? coatM : this.mat(0x111111), [0, -0.22 * s, 0], l.th);
      M(new THREE.CylinderGeometry(0.06 * s * bulk, 0.05 * s * bulk, 0.44 * s, 8), bootM, [0, -0.22 * s, 0], l.kn);
      M(new THREE.BoxGeometry(0.1 * s * bulk, 0.08 * s, 0.24 * s), bootM, [0, -0.02 * s, 0.05 * s], l.ft);
    }
    // tête
    const hd = M(new THREE.SphereGeometry(0.105 * s, 16, 12), skinM, [0, 0.11 * s, 0], head); hd.scale.set(0.9 * (d.bulky ? 1.1 : 1), 1.1, 0.98);
    M(new THREE.SphereGeometry(0.075 * s, 12, 8), skinM, [0, 0.05 * s, 0.025 * s], head).scale.set(1, 0.9, 1.05); // mâchoire
    M(new THREE.CylinderGeometry(0.05 * s, 0.055 * s, 0.1 * s, 10), skinM, [0, -0.02 * s, 0], head);
    for (const e of [-1, 1]) M(new THREE.SphereGeometry(0.022 * s, 6, 6), skinM, [e * 0.095 * s, 0.11 * s, -0.005 * s], head).scale.set(0.5, 1.2, 0.9);
    if (d.spectre) {
      const em = new THREE.MeshBasicMaterial({ color: 0xcfe2ff, toneMapped: false }); for (const e of [-1, 1]) M(new THREE.SphereGeometry(0.014 * s, 6, 4), em, [e * 0.035 * s, 0.13 * s, 0.095 * s], head);
    } else {
      const eyeM = d.eyes ? new THREE.MeshBasicMaterial({ color: d.eyes, toneMapped: false }) : this.mat(0x0a0806, { roughness: 0.2 });
      for (const e of [-1, 1]) {
        M(new THREE.SphereGeometry(0.014 * s, 8, 6), this.mat(0xe8e4dc, { roughness: 0.3 }), [e * 0.035 * s, 0.125 * s, 0.088 * s], head).scale.set(1.2, 0.8, 0.6);
        M(new THREE.SphereGeometry(0.009 * s, 6, 4), eyeM, [e * 0.035 * s, 0.125 * s, 0.096 * s], head);
        const bw = d.brows === 'severe' ? -e * 0.28 : -e * 0.08;
        M(new THREE.BoxGeometry(0.04 * s, 0.009 * s, 0.012 * s), hairM === skinM ? skinM : hairM, [e * 0.036 * s, 0.148 * s, 0.093 * s], head, [0, 0, bw]);
      }
      // nez
      if (d.nose === 'flat') { for (const e of [-1, 1]) M(new THREE.BoxGeometry(0.006 * s, 0.018 * s, 0.006 * s), this.W.mats.black, [e * 0.008 * s, 0.1 * s, 0.104 * s], head); }
      else { const nl = d.nose === 'hook' ? 0.06 : d.nose === 'long' ? 0.055 : 0.04; const ng = new THREE.ConeGeometry(0.015 * s, nl * s, 6); M(ng, skinM, [0, 0.1 * s, 0.103 * s], head, [Math.PI / 2 + (d.nose === 'hook' ? 0.5 : 0.35), 0, 0]); }
      M(new THREE.BoxGeometry(0.04 * s, 0.006 * s, 0.01 * s), this.mat(0x6a3a34), [0, 0.06 * s, 0.098 * s], head); // bouche
      if (d.freckles) { const fm = this.mat(0xb06a40); for (let k = 0; k < 6; k++) M(new THREE.SphereGeometry(0.004 * s, 4, 3), fm, [(k % 3 - 1) * 0.02 * s + (k > 2 ? 0.02 * s : -0.02 * s), 0.1 * s, 0.095 * s], head); }
      if (d.scar) M(new THREE.BoxGeometry(0.003 * s, 0.022 * s, 0.004 * s), this.mat(0x9a3a3a), [0.012 * s, 0.17 * s, 0.098 * s], head, [0, 0, 0.5]);
    }
    // cheveux
    this._hair(head, hairM, skinM);
    if (d.beard) {
      if (d.beard === 'long') { M(new THREE.ConeGeometry(0.09 * s, 0.55 * s, 10), hairM, [0, -0.2 * s, 0.07 * s], head, [Math.PI + 0.18, 0, 0]); M(new THREE.SphereGeometry(0.08 * s, 10, 8), hairM, [0, 0.04 * s, 0.06 * s], head).scale.set(1.1, 0.8, 0.8); }
      else { for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI - Math.PI / 2; M(new THREE.SphereGeometry(0.05 * s, 8, 6), hairM, [Math.sin(a) * 0.07 * s, (0.02 - Math.cos(a) * 0.06) * s - (k % 3) * 0.02 * s, (0.05 + Math.cos(a) * 0.03) * s], head); } }
    }
    if (d.hat) { const hm = this.mat(d.hat); M(new THREE.ConeGeometry(0.12 * s, 0.42 * s, 14), hm, [0, 0.42 * s, -0.01 * s], head, [-0.12, 0, 0.05]); M(new THREE.CylinderGeometry(0.22 * s, 0.22 * s, 0.012 * s, 18), hm, [0, 0.21 * s, 0], head); }
    if (d.glasses) {
      const gm = this.W.mats.gold; const r = d.glasses === 'round' ? 0.022 : 0.02;
      for (const e of [-1, 1]) { const t = new THREE.TorusGeometry(r * s, 0.003 * s, 4, 12); const m = M(t, gm, [e * 0.036 * s, d.glasses === 'half' ? 0.115 * s : 0.125 * s, 0.103 * s], head); if (d.glasses === 'half') m.scale.y = 0.55; if (d.glasses === 'square') m.scale.set(1.15, 0.8, 1); }
    }
    if (d.mask) { M(new THREE.SphereGeometry(0.1 * s, 12, 8, 0, Math.PI, 0, Math.PI), this.W.mats.silver, [0, 0.11 * s, 0.015 * s], head, [0, 0, 0]).scale.set(0.95, 1.15, 0.95); }
    // baguette (main droite)
    const wandM = this.W.mats.woodDark;
    const wand = G([0, -0.06 * s, 0.012 * s], this.arms[1].hd);
    const wl = d.key === 'hagrid' ? 0.42 : 0.34;
    if (!d.spectre) { M(new THREE.CylinderGeometry(0.006 * s, 0.011 * s, wl * s, 6), wandM, [0, -wl * 0.45 * s, 0], wand); M(new THREE.CylinderGeometry(0.013 * s, 0.013 * s, 0.07 * s, 6), wandM, [0, 0.02 * s, 0], wand); }
    this.wand = wand; this.wandParent = wand; this.wandTipLocal = new THREE.Vector3(0, -wl * 0.95 * s, 0);
  }
  _hair(head, hairM, skinM) {
    const d = this.def, s = this.s;
    const M = (g, m, p, rot, sc) => { const mesh = new THREE.Mesh(g, m); mesh.position.set(p[0] * s, p[1] * s, p[2] * s); if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]); if (sc) mesh.scale.set(sc[0], sc[1], sc[2]); mesh.castShadow = true; head.add(mesh); return mesh; };
    const cap = (sc) => M(new THREE.SphereGeometry(0.112 * s, 14, 10, 0, TAU, 0, Math.PI * 0.55), hairM, [0, 0.13, -0.008], [-0.15, 0, 0], sc || [0.95, 1.05, 1.02]);
    switch (d.hairStyle) {
      case 'curtain': cap([0.98, 1.05, 1.05]);
        M(new THREE.CylinderGeometry(0.108 * s, 0.13 * s, 0.32 * s, 16, 1, true, -Math.PI * 0.75, Math.PI * 1.5), hairM, [0, -0.0, -0.005], [0, Math.PI, 0]);
        hairM.side = THREE.DoubleSide; break;
      case 'long': cap(); M(new THREE.CylinderGeometry(0.108 * s, 0.14 * s, 0.42 * s, 16, 1, true, -Math.PI * 0.72, Math.PI * 1.44), hairM, [0, -0.05, -0.01], [0, Math.PI, 0]); hairM.side = THREE.DoubleSide; break;
      case 'messy': cap([1.02, 1.1, 1.06]); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; M(new THREE.ConeGeometry(0.025 * s, 0.07 * s, 5), hairM, [Math.cos(a) * 0.07, 0.2 + (k % 2) * 0.01, Math.sin(a) * 0.07], [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9]); } break;
      case 'bushy': cap([1.15, 1.12, 1.15]); for (let k = 0; k < 22; k++) { const a = k / 22 * TAU * 1.0; const yy = 0.05 + (k % 4) * 0.05; if (Math.cos(a) > 0.6 && yy < 0.15) continue; M(new THREE.SphereGeometry(0.055 * s, 8, 6), hairM, [Math.sin(a) * 0.11, yy, Math.cos(a) * 0.1 - 0.02], null, [1, 1.2, 1]); } break;
      case 'short': cap([1.0, 1.04, 1.03]); break;
      case 'slick': cap([0.96, 1.0, 1.02]); M(new THREE.SphereGeometry(0.1 * s, 12, 8), hairM, [0, 0.16, -0.03], null, [0.95, 0.55, 1.08]); break;
      case 'wild': cap([1.1, 1.1, 1.1]); for (let k = 0; k < 30; k++) { const a = (k / 30) * Math.PI * 1.4 + Math.PI * 0.8; const yy = 0.15 - (k % 6) * 0.07; M(new THREE.SphereGeometry(0.05 * s, 7, 5), hairM, [Math.sin(a) * (0.12 + (k % 3) * 0.02), yy, Math.cos(a) * 0.1 - 0.03], null, [1, 1.4, 1]); } break;
      case 'bun': cap([0.97, 1.0, 1.0]); M(new THREE.SphereGeometry(0.05 * s, 10, 8), hairM, [0, 0.12, -0.12]); break;
      case 'sage': cap([1.0, 1.0, 1.04]); M(new THREE.CylinderGeometry(0.108 * s, 0.15 * s, 0.6 * s, 16, 1, true, -Math.PI * 0.6, Math.PI * 1.2), hairM, [0, -0.15, -0.01], [0, Math.PI, 0]); hairM.side = THREE.DoubleSide; break;
      case 'hood': { const hm = this.robeM; M(new THREE.SphereGeometry(0.14 * s, 14, 10, 0, TAU, 0, Math.PI * 0.62), hm, [0, 0.1, -0.02], [-0.35, 0, 0], [1, 1.15, 1.1]); break; }
      case 'bald': break;
    }
  }
  static starTexture() {
    if (Humanoid._st) return Humanoid._st;
    const c = TexGen.canvas(256), g = c.getContext('2d'); g.fillStyle = '#35275e'; g.fillRect(0, 0, 256, 256);
    const rng = makeRng(8); g.fillStyle = '#c9b86a'; for (let i = 0; i < 40; i++) { const x = rng() * 256, y = rng() * 256, r = 2 + rng() * 4; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; const rr = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }
    Humanoid._st = TexGen.tex(c, true); Humanoid._st.repeat.set(3, 3); return Humanoid._st;
  }
  static stripeTexture(a, b) {
    const c = TexGen.canvas(64), g = c.getContext('2d'); const ca = '#' + new THREE.Color(a).getHexString(), cb = '#' + new THREE.Color(b).getHexString();
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? cb : ca; g.fillRect(0, i * 8, 64, 8); }
    return TexGen.tex(c, true);
  }
  addTo(scene) { scene.add(this.root); if (this.cape) scene.add(this.cape.mesh); }
  removeFrom(scene) { scene.remove(this.root); if (this.cape) scene.remove(this.cape.mesh); }
  setVisible(v) { this.root.visible = v; if (this.cape) this.cape.mesh.visible = v; }
  setOpacity(a) {
    if (Math.abs(a - this.opacity) < 0.001) return; this.opacity = a;
    for (const m of this.mats) { m.transparent = a < 0.999 || m.userData.wasT; m.opacity = a * (m.userData.baseOp || 1); m.depthWrite = a > 0.5; }
    if (this.cape) { this.cape.mat.transparent = a < 0.999; this.cape.mat.opacity = a; }
  }
  play(name, dur) { this.once = name; this.onceT = 0; this.onceDur = dur || 0.5; }
  wandTip(out) { this.wandParent.updateWorldMatrix(true, false); return out.copy(this.wandTipLocal).applyMatrix4(this.wandParent.matrixWorld); }
  headPos(out) { this.head.updateWorldMatrix(true, false); return out.set(0, 0.12 * this.s, 0).applyMatrix4(this.head.matrixWorld); }
  // ---- animation procédurale ----
  update(dt, o) {
    const d = this.def, s = this.s;
    this.stateT += dt; this.breath += dt;
    if (this.once) { this.onceT += dt; if (this.onceT >= this.onceDur) this.once = null; }
    const sp = o.speed || 0; const runK = clamp((sp - 3.2) / 3, 0, 1); const walkK = clamp(sp / 2.2, 0, 1);
    this.phase += dt * (sp > 0.1 ? (3.5 + sp * 1.05) / s : 0);
    const p = this.phase; const st = o.state || 'idle';
    // poses cibles
    const T = { pel: [0, 0, 0], pelY: 0, spine: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], arms: [[0, 0, 0.08, 0], [0, 0, -0.08, 0]], legs: [[0, 0], [0, 0]], rootX: 0, rootZ: 0, rootY: 0 };
    const breathe = Math.sin(this.breath * 1.6) * 0.02;
    T.chest[0] = breathe * 0.5; T.arms[0][2] = 0.1; T.arms[1][2] = -0.1;
    if (st === 'defeat' || st === 'stunned' || st === 'kneel' || st === 'float') {
      if (st === 'defeat') { const k = clamp(this.stateT / 0.9, 0, 1); T.pelY = -0.5 * s * k; T.legs[0] = [-1.4 * k, 2.0 * k]; T.legs[1] = [-1.2 * k, 1.9 * k]; T.spine[0] = 0.5 * k; T.rootX = -0.9 * smoothstep(0.6, 1.4, this.stateT); T.arms[0] = [-0.3, 0, 0.5, -0.3]; T.arms[1] = [-0.3, 0, -0.5, -0.3]; T.head[0] = 0.3 * k; }
      else if (st === 'stunned') { T.arms[0] = [0.05, 0, 0.05, 0]; T.arms[1] = [0.05, 0, -0.05, 0]; T.head[0] = -0.2; T.rootX = Math.sin(this.stateT * 2) * 0.03; T.pelY = Math.sin(this.stateT * 3) * 0.02 * s; }
      else if (st === 'kneel') { T.pelY = -0.42 * s; T.legs[0] = [-1.5, 1.9]; T.legs[1] = [0.2, 1.8]; T.spine[0] = 0.25; T.head[0] = 0.35; T.arms[0] = [-0.2, 0, 0.2, -0.4]; T.arms[1] = [-0.2, 0, -0.2, -0.4]; }
      else { T.pelY = 0.25 * s + Math.sin(this.stateT * 2) * 0.05 * s; T.legs[0] = [0.15, 0.3]; T.legs[1] = [0.1, 0.4]; T.arms[0] = [-0.3, 0, 0.6, -0.2]; T.arms[1] = [-0.3, 0, -0.6, -0.2]; }
    } else if (!o.grounded && !d.spectre) {
      const up = (o.vy || 0) > 0; T.legs[0] = [up ? -0.7 : -0.3, up ? 1.1 : 0.5]; T.legs[1] = [up ? -0.2 : 0.1, up ? 0.5 : 0.3];
      T.arms[0] = [-0.4, 0, 0.6, -0.3]; T.arms[1] = [-0.4, 0, -0.6, -0.3]; T.spine[0] = 0.1;
    } else {
      // marche / course
      const sw = Math.sin(p), sw2 = Math.sin(p + Math.PI);
      const A = lerp(0.45, 0.85, runK) * walkK;
      T.legs[0] = [sw * A, Math.max(0, -Math.cos(p)) * (0.6 + runK * 0.8) * walkK + 0.05];
      T.legs[1] = [sw2 * A, Math.max(0, -Math.cos(p + Math.PI)) * (0.6 + runK * 0.8) * walkK + 0.05];
      T.arms[0][0] = -sw * A * 0.7; T.arms[1][0] = -sw2 * A * 0.7; T.arms[0][3] = -0.15 - runK * 0.9; T.arms[1][3] = -0.15 - runK * 0.9;
      T.pelY = -Math.abs(Math.cos(p)) * 0.035 * s * walkK - runK * 0.03 * s;
      T.spine[0] = 0.04 * walkK + runK * 0.2; T.pel[1] = sw * 0.08 * walkK; T.chest[1] = -sw * 0.1 * walkK;
      if (this.landT > 0) { this.landT -= dt; const k = this.landT / 0.25; T.pelY -= 0.12 * s * k; T.legs[0][0] -= 0.4 * k; T.legs[0][1] += 0.8 * k; T.legs[1][0] -= 0.4 * k; T.legs[1][1] += 0.8 * k; }
      if (o.crouch) { T.pelY -= 0.3 * s; T.legs[0][0] -= 0.7; T.legs[0][1] += 1.2; T.legs[1][0] -= 0.7; T.legs[1][1] += 1.2; T.spine[0] += 0.3; }
      if (sp < 0.2) {
        if (st === 'talk') { this.gestT += dt; const g = Math.sin(this.gestT * 2.3); T.arms[1] = [-0.5 - g * 0.2, 0.2, -0.3, -0.9]; T.arms[0] = [-0.2 + g * 0.1, 0, 0.2, -0.4]; T.head[1] = Math.sin(this.gestT * 0.9) * 0.1; }
        else if (st === 'brew') { const a = this.stateT * 3.2; T.arms[1] = [-0.9 + Math.sin(a) * 0.15, Math.cos(a) * 0.25, -0.2, -0.9]; T.arms[0] = [-0.3, 0, 0.3, -0.6]; T.spine[0] = 0.25; T.head[0] = 0.35; }
        else if (st === 'guard') { T.arms[1] = [-1.1, 0, -0.1, -0.5]; T.arms[0] = [-0.3, 0, 0.3, -0.5]; }
        else if (st === 'arms') { T.arms[0] = [-0.4, 0.6, 0.2, -1.9]; T.arms[1] = [-0.4, -0.6, -0.2, -1.9]; }
      }
    }
    // actions ponctuelles (superposées)
    if (this.once) {
      const k = this.onceT / this.onceDur; const env = Math.sin(clamp(k, 0, 1) * Math.PI);
      const aim = clamp(this.aimPitch, -0.8, 0.8);
      if (this.once === 'cast') { const thrust = k < 0.35 ? k / 0.35 : 1 - (k - 0.35) / 0.65 * 0.6; T.arms[1] = [lerp(T.arms[1][0], -1.45 - aim, thrust), 0.05, -0.12, lerp(-0.1, -0.05, thrust)]; T.chest[1] = -0.25 * env; T.spine[0] -= 0.05 * env; }
      else if (this.once === 'castBig') { T.arms[1] = [-2.4 * env - (1 - env) * 1.4, 0.2, -0.3, -0.4]; T.arms[0] = [-0.8 * env, 0, 0.4, -0.6]; T.chest[1] = -0.3 * env; T.spine[0] -= 0.15 * env; }
      else if (this.once === 'interact') { T.arms[1] = [-1.0 * env, 0, -0.1, -0.5 * env]; T.spine[0] += 0.25 * env; }
      else if (this.once === 'hit') { T.spine[0] -= 0.4 * env; T.head[0] -= 0.3 * env; T.arms[0][2] += 0.6 * env; T.arms[1][2] -= 0.6 * env; T.rootX = -0.1 * env; }
      else if (this.once === 'dodge') { const side = this.dodgeSide || 1; T.rootZ = -0.45 * side * env; T.pelY -= 0.35 * s * env; T.legs[0][1] += 1.0 * env; T.legs[1][1] += 1.0 * env; T.spine[0] += 0.5 * env; }
      else if (this.once === 'shieldUp') { T.arms[1] = [-1.4, 0.4, -0.3, -0.7]; T.arms[0] = [-1.2, -0.2, 0.4, -0.6]; }
    }
    if (o.shield) { T.arms[1] = [-1.35 - clamp(this.aimPitch, -0.6, 0.6), 0.35, -0.2, -0.5]; T.arms[0] = [-1.0, -0.3, 0.45, -0.9]; T.spine[0] = Math.max(T.spine[0], 0.08); }
    if (o.aiming && !this.once && !o.shield && st !== 'defeat') { T.arms[1] = [-1.2 - clamp(this.aimPitch, -0.7, 0.7), 0.1, -0.12, -0.2]; }
    // regard
    T.head[1] += clamp(this.lookYaw, -0.9, 0.9); T.head[0] += clamp(-this.lookPitch, -0.5, 0.5) * 0.6; T.neck[1] = clamp(this.lookYaw, -0.9, 0.9) * 0.3;
    // application lissée
    const k = 1 - Math.exp(-14 * dt);
    const ap = (obj, r) => { obj.rotation.x += (r[0] - obj.rotation.x) * k; obj.rotation.y += (r[1] - obj.rotation.y) * k; obj.rotation.z += (r[2] - obj.rotation.z) * k; };
    ap(this.pelvis, T.pel); ap(this.spine, T.spine); ap(this.chest, T.chest); ap(this.neck, T.neck); ap(this.head, T.head);
    this.pelvis.position.y += ((0.95 * s + T.pelY) - this.pelvis.position.y) * k;
    for (let i = 0; i < 2; i++) {
      const a = this.arms[i], t = T.arms[i]; ap(a.sh, [t[0], t[1], t[2]]); a.el.rotation.x += (t[3] - a.el.rotation.x) * k;
      const l = this.legs[i], tl = T.legs[i]; l.th.rotation.x += (tl[0] - l.th.rotation.x) * k; l.kn.rotation.x += (tl[1] - l.kn.rotation.x) * k; l.ft.rotation.x += (-(tl[0] + tl[1]) * 0.6 - l.ft.rotation.x) * k;
    }
    // jupe : léger balancement inverse
    if (this.skirt) { this.skirt.rotation.x += ((-T.legs[0][0] - T.legs[1][0]) * 0.1 + walkK * 0.08 + runK * 0.12 - this.skirt.rotation.x) * k; }
    this.root.rotation.x += (T.rootX - this.root.rotation.x) * k; this.root.rotation.z += (T.rootZ - this.root.rotation.z) * k;
    if (d.spectre) this.pelvis.position.y = 0.95 * s + 0.25 * s + Math.sin(this.breath * 1.3) * 0.08 * s;
    if (this.eyeGlow) this.eyeGlow.material.color.setHSL(0.6, 0.8, 0.6 + 0.2 * Math.sin(this.breath * 4));
    this.root.updateMatrixWorld(true);
    if (this.cape) this.cape.update(dt, o.windX || 0, o.windZ || 0);
  }
  dispose() { for (const m of this.mats) m.dispose(); this.root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); if (this.cape) this.cape.dispose(); }
}

// ---------------- Cape : tissu de Verlet léger ----------------
class Cape {
  constructor(ch, len, width, color) {
    this.ch = ch; this.nx = 7; this.ny = 9; this.len = len; this.w = width;
    const N = this.nx * this.ny; this.p = new Float32Array(N * 3); this.o = new Float32Array(N * 3);
    this.rest = len / (this.ny - 1); this.restX = width / (this.nx - 1);
    this.mat = new THREE.MeshStandardMaterial({ color, roughness: 0.92, side: THREE.DoubleSide });
    if (ch.def.key === 'dumbledore' || ch.key === 'dumbledore') { this.mat.map = Humanoid.starTexture(); this.mat.color.set(0xffffff); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const uv = [], idx = [];
    for (let j = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++) uv.push(i / (this.nx - 1), 1 - j / (this.ny - 1));
    for (let j = 0; j < this.ny - 1; j++) for (let i = 0; i < this.nx - 1; i++) { const a = j * this.nx + i, b = a + 1, c = a + this.nx, d = c + 1; idx.push(a, c, b, b, c, d); }
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    this.geo = geo; this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    this.init = false; this._v = new THREE.Vector3(); this._m = new THREE.Matrix4();
  }
  anchor(i, out) {
    // point d'attache sur les épaules (repère du torse)
    const ch = this.ch, s = ch.s; const t = i / (this.nx - 1);
    const x = (t - 0.5) * this.w * 0.9; const z = -0.11 * s - Math.cos((t - 0.5) * Math.PI) * 0.03 * s;
    return out.set(x, 0.42 * s, z).applyMatrix4(ch.spine.matrixWorld);
  }
  reset() {
    const v = this._v; this.ch.root.updateMatrixWorld(true);
    for (let j = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++) {
      this.anchor(i, v); const k = (j * this.nx + i) * 3; const back = this._back();
      this.p[k] = v.x + back.x * 0.02 * j; this.p[k + 1] = v.y - j * this.rest; this.p[k + 2] = v.z + back.z * 0.02 * j;
      this.o[k] = this.p[k]; this.o[k + 1] = this.p[k + 1]; this.o[k + 2] = this.p[k + 2];
    }
    this.init = true;
  }
  _back() { const f = this.ch.root.rotation.y; return { x: -Math.sin(f), z: -Math.cos(f) }; }
  update(dt, wx, wz) {
    if (!this.init) this.reset();
    dt = Math.min(dt, 1 / 30);
    const P = this.p, O = this.o, nx = this.nx, ny = this.ny; const v = this._v;
    const g = -9.8 * dt * dt; const damp = 0.985;
    const back = this._back();
    // vent relatif = -vitesse du personnage
    const ax = wx * dt * dt * 2.2, az = wz * dt * dt * 2.2;
    for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = (j * nx + i) * 3;
      const x = P[k], y = P[k + 1], z = P[k + 2];
      P[k] += (x - O[k]) * damp + ax; P[k + 1] += (y - O[k + 1]) * damp + g; P[k + 2] += (z - O[k + 2]) * damp + az;
      O[k] = x; O[k + 1] = y; O[k + 2] = z;
    }
    for (let i = 0; i < nx; i++) { this.anchor(i, v); const k = i * 3; P[k] = v.x; P[k + 1] = v.y; P[k + 2] = v.z; O[k] = v.x; O[k + 1] = v.y; O[k + 2] = v.z; }
    const sat = (a, b, rest) => {
      const ka = a * 3, kb = b * 3; const dx = P[kb] - P[ka], dy = P[kb + 1] - P[ka + 1], dz = P[kb + 2] - P[ka + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; const diff = (d - rest) / d * 0.5;
      const pinA = a < nx; if (pinA) { P[kb] -= dx * diff * 2; P[kb + 1] -= dy * diff * 2; P[kb + 2] -= dz * diff * 2; }
      else { P[ka] += dx * diff; P[ka + 1] += dy * diff; P[ka + 2] += dz * diff; P[kb] -= dx * diff; P[kb + 1] -= dy * diff; P[kb + 2] -= dz * diff; }
    };
    const ch = this.ch; ch.pelvis.getWorldPosition(v); const bx = v.x, bz = v.z, by = v.y;
    const R = 0.27 * ch.s * (ch.def.bulky ? 1.35 : 1);
    for (let it = 0; it < 3; it++) {
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const a = j * nx + i;
        if (i < nx - 1) sat(a, a + 1, this.restX);
        if (j < ny - 1) sat(a, a + nx, this.rest);
      }
      // collision avec le corps (cylindre) et maintien derrière
      for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) {
        const k = (j * nx + i) * 3; let dx = P[k] - bx, dz = P[k + 2] - bz; const dist = Math.hypot(dx, dz);
        const rr = R + j * 0.012 * ch.s;
        if (dist < rr) { const f = rr / (dist || 1e-4); P[k] = bx + dx * f; P[k + 2] = bz + dz * f; dx = P[k] - bx; dz = P[k + 2] - bz; }
        const front = dx * -back.x + dz * -back.z; if (front > -0.02 && P[k + 1] < by + 0.5) { P[k] += back.x * (front + 0.03) * 0.5; P[k + 2] += back.z * (front + 0.03) * 0.5; }
        const floor = ch.root.position.y + 0.04; if (P[k + 1] < floor) P[k + 1] = floor;
      }
    }
    const pa = this.geo.attributes.position; pa.array.set(P); pa.needsUpdate = true; this.geo.computeVertexNormals(); this.geo.computeBoundingSphere();
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}
