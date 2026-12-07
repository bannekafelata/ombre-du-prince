// ============================================================================
// Particules magiques en réserve fixe (pooling) : lueurs additives et fumée
// noire. Dérivé de la classe Particles de Harbor Skirmish (OpenGame).
// ============================================================================
'use strict';

class ParticlePool {
  constructor(scene, max, additive) {
    this.max = max; this.n = 0; this.additive = additive;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.life = new Float32Array(max); this.size = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.maxLife = new Float32Array(max); this.grav = new Float32Array(max); this.grow = new Float32Array(max);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aLife', new THREE.BufferAttribute(this.life, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false,
      uniforms: { uScale: { value: 400 } },
      vertexShader: `attribute vec4 aColor; attribute float aLife, aSize; uniform float uScale; varying vec4 vC; varying float vL;
        void main(){ vC = aColor; vL = aLife; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = aSize * uScale / max(0.1,-mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: additive
        ? `varying vec4 vC; varying float vL; void main(){ vec2 c = gl_PointCoord - 0.5; float d = dot(c,c); if (d > 0.25) discard; float a = (1.0 - d*4.0); a = a*a; gl_FragColor = vec4(vC.rgb * a * min(1.0, vL*2.0) * vC.a, 1.0); }`
        : `varying vec4 vC; varying float vL; void main(){ vec2 c = gl_PointCoord - 0.5; float d = dot(c,c); if (d > 0.25) discard; float a = (1.0 - d*4.0); gl_FragColor = vec4(vC.rgb, a * vC.a * min(1.0, vL*1.5)); }`,
    });
    this.points = new THREE.Points(geo, mat); this.points.frustumCulled = false; this.points.renderOrder = additive ? 8 : 7; this.geo = geo; this.mat = mat;
    scene.add(this.points);
  }
  setScale(h) { this.mat.uniforms.uScale.value = h * 0.6; }
  emit(x, y, z, vx, vy, vz, r, g, b, life, size, grav, alpha, grow) {
    let i; if (this.n < this.max) i = this.n++; else i = Math.floor(Math.random() * this.max);
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.col[i * 4] = r; this.col[i * 4 + 1] = g; this.col[i * 4 + 2] = b; this.col[i * 4 + 3] = alpha === undefined ? 1 : alpha;
    this.life[i] = 1; this.maxLife[i] = life; this.size[i] = size; this.grav[i] = grav || 0; this.grow[i] = grow || 0;
  }
  update(dt) {
    let n = this.n;
    for (let i = 0; i < n; i++) {
      this.life[i] -= dt / this.maxLife[i];
      if (this.life[i] <= 0) {
        n--;
        if (i !== n) {
          for (let k = 0; k < 3; k++) { this.pos[i * 3 + k] = this.pos[n * 3 + k]; this.vel[i * 3 + k] = this.vel[n * 3 + k]; }
          for (let k = 0; k < 4; k++) this.col[i * 4 + k] = this.col[n * 4 + k];
          this.life[i] = this.life[n]; this.maxLife[i] = this.maxLife[n]; this.size[i] = this.size[n]; this.grav[i] = this.grav[n]; this.grow[i] = this.grow[n];
        }
        i--; continue;
      }
      this.vel[i * 3 + 1] -= 9.8 * this.grav[i] * dt;
      const drag = Math.exp(-1.2 * dt); this.vel[i * 3] *= drag; this.vel[i * 3 + 1] *= drag; this.vel[i * 3 + 2] *= drag;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.size[i] += this.grow[i] * dt;
    }
    this.n = n; this.geo.setDrawRange(0, n);
    const a = this.geo.attributes; a.position.needsUpdate = true; a.aColor.needsUpdate = true; a.aLife.needsUpdate = true; a.aSize.needsUpdate = true;
  }
  clear() { this.n = 0; this.geo.setDrawRange(0, 0); }
}

class FX {
  constructor(scene, quality) {
    const m = quality === 'low' ? 0.5 : quality === 'ultra' ? 1.5 : 1;
    this.glow = new ParticlePool(scene, Math.floor(3000 * m), true);
    this.dark = new ParticlePool(scene, Math.floor(2000 * m), false);
    this.rings = []; this.scene = scene; this._c = new THREE.Color();
    for (let i = 0; i < 10; i++) {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      r.visible = false; scene.add(r); this.rings.push({ m: r, t: 0, life: 0.5, size: 2 });
    }
    this.ri = 0;
  }
  setScale(h) { this.glow.setScale(h); this.dark.setScale(h); }
  col(hex) { return this._c.set(hex); }
  spark(x, y, z, hex, count, speed, life, size, grav) {
    const c = this.col(hex);
    for (let k = 0; k < count; k++) {
      const u = Math.random() * 2 - 1, a = Math.random() * TAU, sq = Math.sqrt(1 - u * u); const sp = speed * (0.3 + Math.random() * 0.7);
      this.glow.emit(x, y, z, Math.cos(a) * sq * sp, u * sp, Math.sin(a) * sq * sp, c.r * 2, c.g * 2, c.b * 2, life * (0.5 + Math.random() * 0.7), size * (0.5 + Math.random() * 0.8), grav || 0);
    }
  }
  trail(x, y, z, hex, size, life) { const c = this.col(hex); this.glow.emit(x + (Math.random() - 0.5) * 0.05, y + (Math.random() - 0.5) * 0.05, z + (Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, c.r * 1.6, c.g * 1.6, c.b * 1.6, life || 0.35, size || 0.12, 0); }
  smoke(x, y, z, vx, vy, vz, life, size) { const v = 0.02 + Math.random() * 0.03; this.dark.emit(x, y, z, vx, vy, vz, v, v, v * 1.1, life, size, -0.05, 0.75, size * 0.8); }
  mist(x, y, z, hex, count, spread) { const c = this.col(hex); for (let k = 0; k < count; k++) this.dark.emit(x + (Math.random() - 0.5) * spread, y + Math.random() * spread * 0.5, z + (Math.random() - 0.5) * spread, (Math.random() - 0.5) * 0.4, 0.3 + Math.random() * 0.4, (Math.random() - 0.5) * 0.4, c.r, c.g, c.b, 1.2 + Math.random(), 0.4 + Math.random() * 0.4, -0.02, 0.35, 0.5); }
  ring(x, y, z, hex, size, life, normal) {
    const r = this.rings[this.ri]; this.ri = (this.ri + 1) % this.rings.length;
    r.m.visible = true; r.m.position.set(x, y, z); r.m.material.color.set(hex); r.t = 0; r.life = life || 0.5; r.size = size || 2;
    if (normal) r.m.lookAt(x + normal.x, y + normal.y, z + normal.z); else r.m.rotation.set(-Math.PI / 2, 0, 0);
  }
  update(dt) {
    this.glow.update(dt); this.dark.update(dt);
    for (const r of this.rings) { if (!r.m.visible) continue; r.t += dt; const k = r.t / r.life; r.m.scale.setScalar(0.1 + k * r.size); r.m.material.opacity = (1 - k) * 0.9; if (k >= 1) r.m.visible = false; }
  }
  clear() { this.glow.clear(); this.dark.clear(); for (const r of this.rings) r.m.visible = false; }
}
