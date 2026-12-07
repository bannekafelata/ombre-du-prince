// ============================================================================
// World : conteneur de la scène 3D, des zones (chargées/affichées
// progressivement), des collisions, des objets interactifs et des marqueurs.
// ============================================================================
'use strict';

class World {
  constructor(scene, mats, quality) {
    this.scene = scene; this.mats = mats; this.quality = quality;
    this.col = new CollisionSystem();
    this.flames = new FlameField(2600); scene.add(this.flames.points);
    this.lights = new LightPool(scene, quality === 'ultra' ? 14 : quality === 'low' ? 5 : 9);
    this.timeUniform = { value: 0 };
    this.zones = {}; this.zoneList = [];
    this.portraits = []; this.cauldrons = []; this.shafts = []; this.interactables = []; this.doors = []; this.movers = []; this.runes = []; this.wards = [];
    this.markers = {}; this.named = {}; this.navs = {};
    this.visibleZones = new Set(); this.currentZone = null;
    this.extraMaterials();
  }
  extraMaterials() {
    const M = this.mats;
    const std = (c, r, m, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m || 0 }, extra || {}));
    M.cork = std(0x7a5a3a, 0.9);
    M.silverDark = std(0x6b7079, 0.35, 0.85, { map: M.silver.map, roughnessMap: M.silver.roughnessMap });
    M.bookRed = std(0x5a1410, 0.8); M.bookGreen = std(0x14382a, 0.8); M.bookBlue = std(0x16224a, 0.8);
    M.glassClear = std(0xaabbcc, 0.05, 0, { transparent: true, opacity: 0.18, depthWrite: false });
    M.gem_green = std(0x1f9a5a, 0.2, 0.1, { emissive: 0x0d4a28, emissiveIntensity: 1.2 });
    M.gem_red = std(0xb01818, 0.2, 0.1, { emissive: 0x500808, emissiveIntensity: 1.2 });
    M.gem_blue = std(0x2040c0, 0.2, 0.1, { emissive: 0x0a1650, emissiveIntensity: 1.2 });
    M.gem_yellow = std(0xd0a020, 0.2, 0.1, { emissive: 0x504008, emissiveIntensity: 1.2 });
    M.slate = std(0x1a1d22, 0.8, 0.1);
    M.skyCeiling = new THREE.ShaderMaterial({
      uniforms: { uTime: this.timeUniform }, toneMapped: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform float uTime; varying vec3 vW;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        void main(){ vec2 p = vW.xz*0.6; vec3 col = vec3(0.012,0.018,0.035);
          vec2 cell = floor(p*3.0); float s = h(cell); vec2 fp = fract(p*3.0)-0.5;
          col += vec3(0.9,0.92,1.0) * step(0.93, s) * smoothstep(0.18,0.0,length(fp)) * (0.5+0.5*sin(uTime*1.5+s*80.0)) * 1.4;
          float cl = n(p*0.15 + vec2(uTime*0.03, uTime*0.01)) * n(p*0.4 - vec2(uTime*0.02,0.0));
          col = mix(col, vec3(0.07,0.08,0.11), smoothstep(0.2,0.5,cl)*0.7);
          float mw = n(p*0.25+3.0); col += vec3(0.03,0.04,0.07)*smoothstep(0.5,0.8,mw);
          gl_FragColor = vec4(col,1.0); }`,
    });
  }
  addZone(def) {
    const z = Object.assign({ neighbors: [], discovered: false, group: new THREE.Group(), level: 0 }, def);
    z.group.name = 'zone:' + z.id; this.scene.add(z.group);
    this.zones[z.id] = z; this.zoneList.push(z); return z;
  }
  link(a, b) { const za = this.zones[a], zb = this.zones[b]; if (!za.neighbors.includes(b)) za.neighbors.push(b); if (!zb.neighbors.includes(a)) zb.neighbors.push(a); }
  marker(name, x, y, z, ry) { this.markers[name] = { x, y, z, ry: ry || 0 }; return this.markers[name]; }
  zoneAt(x, y, z) {
    let best = null;
    for (const zn of this.zoneList) {
      const b = zn.bounds; if (!b) continue;
      if (x >= b.x0 - 0.7 && x <= b.x1 + 0.7 && z >= b.z0 - 0.7 && z <= b.z1 + 0.7 && y >= b.y0 - 1 && y <= b.y1) {
        // préfère la zone la plus « intérieure »
        const inner = x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;
        if (!best || (inner && !best.inner)) best = { zn, inner };
      }
    }
    return best ? best.zn : null;
  }
  addInteract(def) { const it = Object.assign({ r: 1.8, enabled: () => true, zone: null }, def); if (!it.pos.isVector3) it.pos = new THREE.Vector3(it.pos.x, it.pos.y, it.pos.z); this.interactables.push(it); return it; }
  updateVisibility(zoneId) {
    if (!zoneId || zoneId === this.currentZone) return false;
    this.currentZone = zoneId;
    const vis = new Set([zoneId]);
    const z0 = this.zones[zoneId];
    for (const n of z0.neighbors) { vis.add(n); for (const n2 of this.zones[n].neighbors) vis.add(n2); }
    if (z0.seeAll) for (const zz of this.zoneList) vis.add(zz.id);
    for (const zn of this.zoneList) { zn.group.visible = vis.has(zn.id) || !!zn.alwaysVisible; if (zn.alwaysVisible) vis.add(zn.id); }
    this.visibleZones = vis;
    return true;
  }
  showAll() { for (const zn of this.zoneList) zn.group.visible = true; this.visibleZones = new Set(this.zoneList.map(z => z.id)); this.currentZone = null; }
  update(dt, t, camPos, viewH) {
    this.timeUniform.value = t;
    this.flames.update(t, viewH);
    this.lights.update(t, camPos, this.visibleZones);
    for (const p of this.portraits) { p.mat.emissiveIntensity = 0.05 + 0.03 * Math.sin(t * 0.7 + p.base); p.mesh.material.map.offset.x = Math.sin(t * 0.31 + p.base) * 0.004; }
    for (let i = this.movers.length - 1; i >= 0; i--) { const m = this.movers[i]; m.t = Math.min(1, m.t + dt / m.dur); m.fn(smoothstep(0, 1, m.t)); if (m.t >= 1) { this.movers.splice(i, 1); m.done && m.done(); } }
    for (const s of this.shafts) s.material.opacity = 0.055 + 0.015 * Math.sin(t * 0.3);
  }
  animate(dur, fn, done) { this.movers.push({ t: 0, dur, fn, done }); }
}
