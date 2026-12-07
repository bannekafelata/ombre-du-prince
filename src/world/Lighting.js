// ============================================================================
// Éclairage : flammes animées (un seul appel de dessin), réserve de lumières
// dynamiques réaffectées aux chandelles les plus proches, clair de lune avec
// ombres, ciel nocturne, montagnes, lac, poussière en suspension.
// ============================================================================
'use strict';

// ---- Toutes les flammes du château en un seul nuage de points animé ----
class FlameField {
  constructor(max) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.data = new Float32Array(max * 4); // taille, phase, couleur(0=or,1=vert,2=bleu), flottement
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aData', new THREE.BufferAttribute(this.data, 4));
    geo.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { uTime: { value: 0 }, uScale: { value: 600 }, uFog: { value: 0.02 } },
      vertexShader: `attribute vec4 aData; uniform float uTime, uScale; varying float vPh; varying float vCol; varying float vDepth;
        void main(){ vec3 p = position; float bob = aData.w; p.y += bob * sin(uTime*0.9 + aData.y*6.0) * 0.12;
          vPh = aData.y; vCol = aData.z; vec4 mv = modelViewMatrix * vec4(p,1.0); vDepth = -mv.z;
          float fl = 0.85 + 0.15*sin(uTime*13.0 + aData.y*40.0) + 0.08*sin(uTime*7.3 + aData.y*17.0);
          gl_PointSize = aData.x * fl * uScale / max(0.2, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uTime, uFog; varying float vPh; varying float vCol; varying float vDepth;
        void main(){ vec2 c = gl_PointCoord - vec2(0.5); c.y = -c.y;
          float sway = sin(uTime*9.0 + vPh*30.0)*0.06*(c.y+0.5);
          c.x -= sway;
          float body = 1.0 - smoothstep(0.0, 1.0, length(vec2(c.x*2.6, (c.y+0.18)*1.35)));
          float core = 1.0 - smoothstep(0.0, 0.55, length(vec2(c.x*4.0, (c.y+0.28)*2.2)));
          float halo = (1.0 - smoothstep(0.0, 0.5, length(c))) * 0.18;
          vec3 outer = vCol < 0.5 ? vec3(1.0,0.45,0.12) : (vCol < 1.5 ? vec3(0.2,1.0,0.5) : vec3(0.35,0.6,1.0));
          vec3 inner = vCol < 0.5 ? vec3(1.0,0.9,0.6) : (vCol < 1.5 ? vec3(0.8,1.0,0.85) : vec3(0.85,0.95,1.0));
          vec3 col = outer*body*1.6 + inner*core*2.2 + outer*halo;
          float a = clamp(body + core + halo, 0.0, 1.0);
          float fog = exp(-uFog*uFog*vDepth*vDepth*0.5);
          if (a < 0.01) discard; gl_FragColor = vec4(col*fog, a*fog); }`,
    });
    this.points = new THREE.Points(geo, this.mat); this.points.frustumCulled = false; this.geo = geo;
    this.points.renderOrder = 5;
  }
  add(x, y, z, size, color, bob) {
    if (this.n >= this.max) return -1; const i = this.n++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.data[i * 4] = size; this.data[i * 4 + 1] = Math.random(); this.data[i * 4 + 2] = color || 0; this.data[i * 4 + 3] = bob || 0;
    this.geo.setDrawRange(0, this.n); this.geo.attributes.position.needsUpdate = true; this.geo.attributes.aData.needsUpdate = true;
    return i;
  }
  setVisible(i, v) { if (i < 0) return; this.data[i * 4] = Math.abs(this.data[i * 4]) * (v ? 1 : -1) || 0; if (!v) this.data[i * 4] = 0.0001 * 0; this.geo.attributes.aData.needsUpdate = true; }
  hide(i) { if (i < 0) return; this._sz = this._sz || {}; this._sz[i] = this.data[i * 4]; this.data[i * 4] = 0; this.geo.attributes.aData.needsUpdate = true; }
  show(i) { if (i < 0 || !this._sz || this._sz[i] === undefined) return; this.data[i * 4] = this._sz[i]; this.geo.attributes.aData.needsUpdate = true; }
  update(t, h) { this.mat.uniforms.uTime.value = t; this.mat.uniforms.uScale.value = h * 0.9; }
}

// ---- Réserve de lumières : N PointLight réaffectées aux sources les plus proches ----
class LightPool {
  constructor(scene, count) {
    this.anchors = []; this.lights = []; this.scene = scene; this.gain = 14;
    for (let i = 0; i < count; i++) { const l = new THREE.PointLight(0xffaa55, 0, 10, 2); l.castShadow = false; scene.add(l); this.lights.push(l); }
  }
  setCount(count) {
    while (this.lights.length > count) { const l = this.lights.pop(); this.scene.remove(l); l.dispose && l.dispose(); }
    while (this.lights.length < count) { const l = new THREE.PointLight(0xffaa55, 0, 10, 2); this.scene.add(l); this.lights.push(l); }
  }
  addAnchor(x, y, z, color, intensity, range, zone, flicker) {
    const a = { x, y, z, color: new THREE.Color(color), intensity, range, zone, flicker: flicker === undefined ? 1 : flicker, phase: Math.random() * 100, on: true, d: 0 };
    this.anchors.push(a); return a;
  }
  update(t, cam, visibleZones) {
    const cx = cam.x, cy = cam.y, cz = cam.z; const cand = [];
    for (const a of this.anchors) {
      if (!a.on || (a.zone && !visibleZones.has(a.zone))) continue;
      a.d = (a.x - cx) ** 2 + (a.y - cy) ** 2 * 2 + (a.z - cz) ** 2 - a.intensity * 8;
      cand.push(a);
    }
    cand.sort((p, q) => p.d - q.d);
    for (let i = 0; i < this.lights.length; i++) {
      const l = this.lights[i], a = cand[i];
      if (!a) { l.intensity = 0; l.visible = false; continue; }
      l.visible = true; l.position.set(a.x, a.y, a.z); l.color.copy(a.color); l.distance = a.range;
      const f = a.flicker ? (0.82 + 0.1 * Math.sin(t * 11 + a.phase) + 0.06 * Math.sin(t * 23.7 + a.phase * 3) + 0.04 * Math.sin(t * 5.1 + a.phase)) : 1;
      // fondu en bord de liste pour éviter les « pops »
      const fade = i >= this.lights.length - 2 ? 0.6 : 1;
      l.intensity = a.intensity * f * fade * this.gain;
    }
  }
}

// ---- Ciel nocturne, lune, montagnes, lac ----
class NightSky {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    const skyGeo = new THREE.SphereGeometry(900, 48, 24);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, toneMapped: false, fog: false,
      uniforms: { uTime: { value: 0 }, uMoonDir: { value: new THREE.Vector3(-0.45, 0.42, -0.78).normalize() } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }`,
      fragmentShader: `uniform float uTime; uniform vec3 uMoonDir; varying vec3 vDir;
        float h(vec3 p){ p = fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        float n3(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
          return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        void main(){ vec3 d = normalize(vDir); float y = d.y;
          vec3 col = mix(vec3(0.035,0.05,0.075), vec3(0.008,0.012,0.025), smoothstep(0.0,0.6,y));
          col += vec3(0.04,0.06,0.09) * exp(-abs(y)*9.0);
          // étoiles
          vec3 sp = d*260.0; vec3 ci = floor(sp); float s = h(ci); vec3 fp = fract(sp)-0.5;
          float star = step(0.985, s) * smoothstep(0.32, 0.0, length(fp)) * (0.6+0.4*sin(uTime*2.0+s*90.0));
          col += vec3(0.85,0.9,1.0) * star * smoothstep(-0.02,0.15,y) * 1.6;
          // voie lactée diffuse
          float mw = n3(d*6.0)*n3(d*13.0); col += vec3(0.05,0.06,0.09)*smoothstep(0.25,0.6,mw)*smoothstep(0.0,0.3,y);
          // lune
          float md = dot(d, normalize(uMoonDir));
          float disc = smoothstep(0.99955, 0.99975, md);
          float crater = n3(d*400.0)*0.25;
          col = mix(col, vec3(0.92,0.94,1.0)*(1.0-crater), disc);
          col += vec3(0.3,0.38,0.5) * pow(max(md,0.0), 400.0) * 0.8 + vec3(0.15,0.2,0.3)*pow(max(md,0.0), 30.0)*0.25;
          // nuages
          float cl = n3(d*vec3(3.0,8.0,3.0) + vec3(uTime*0.01,0.0,0.0));
          col = mix(col, vec3(0.06,0.07,0.09), smoothstep(0.55,0.85,cl)*0.6*smoothstep(0.0,0.4,y));
          gl_FragColor = vec4(col, 1.0); }`,
    });
    this.sky = new THREE.Mesh(skyGeo, this.skyMat); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.group.add(this.sky);
    // montagnes lointaines (anneau procédural)
    const rng = makeRng(77); const seg = 360; const pos = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * TAU; const ri = 520, ro = 700;
      const h1 = 30 + Math.abs(Math.sin(a * 3.1) * 70 + Math.sin(a * 7.7 + 1) * 35) + Math.abs(Math.sin(a * 23.3)) * 22 + Math.sin(a * 41.7) * 8 + rng() * 14;
      pos.push(Math.cos(a) * ri + 60, -30, Math.sin(a) * ri - 60, Math.cos(a) * (ri + 40) + 60, h1, Math.sin(a) * (ri + 40) - 60, Math.cos(a) * ro + 60, -30, Math.sin(a) * ro - 60);
      if (i < seg) { const b = i * 3; idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5); }
    }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); mg.setIndex(idx); mg.computeVertexNormals();
    this.mount = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ color: 0x0c1016, roughness: 1, side: THREE.DoubleSide }));
    this.group.add(this.mount);
    // lac
    this.lakeMat = new THREE.ShaderMaterial({
      transparent: false, fog: false,
      uniforms: { uTime: { value: 0 }, uMoonDir: this.skyMat.uniforms.uMoonDir },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform float uTime; uniform vec3 uMoonDir; varying vec3 vW;
        void main(){ vec3 v = normalize(cameraPosition - vW);
          float w = sin(vW.x*0.08+uTime*0.6)*0.5+sin(vW.z*0.11-uTime*0.4)*0.5 + sin((vW.x+vW.z)*0.3+uTime)*0.25;
          vec3 n = normalize(vec3(w*0.04, 1.0, cos(vW.x*0.05+uTime*0.3)*0.04));
          vec3 r = reflect(-v, n); float m = pow(max(dot(r, normalize(uMoonDir)),0.0), 180.0);
          float fres = pow(1.0-max(dot(v,n),0.0), 4.0);
          vec3 col = vec3(0.01,0.018,0.03) + vec3(0.04,0.06,0.09)*fres + vec3(0.7,0.8,1.0)*m*1.5;
          gl_FragColor = vec4(col,1.0); }`,
    });
    const lake = new THREE.Mesh(new THREE.CircleGeometry(520, 64), this.lakeMat); lake.rotation.x = -Math.PI / 2; lake.position.set(60, -12, -60); this.group.add(lake);
  }
  update(t, camPos) { this.skyMat.uniforms.uTime.value = t; this.lakeMat.uniforms.uTime.value = t; this.sky.position.copy(camPos); }
}

// ---- Poussière dans l'air (autour de la caméra) ----
class Dust {
  constructor(scene, count) {
    this.count = count; this.pos = new Float32Array(count * 3); this.seed = new Float32Array(count);
    for (let i = 0; i < count; i++) { this.pos[i * 3] = (Math.random() - 0.5) * 24; this.pos[i * 3 + 1] = Math.random() * 10; this.pos[i * 3 + 2] = (Math.random() - 0.5) * 24; this.seed[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(this.seed, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uScale: { value: 500 }, uTint: { value: new THREE.Color(0.85, 0.75, 0.55) } },
      vertexShader: `attribute float aSeed; uniform float uTime, uScale; uniform vec3 uCenter; varying float vA;
        void main(){ vec3 p = position; p.x += sin(uTime*0.13 + aSeed*40.0)*1.5; p.y += sin(uTime*0.07+aSeed*20.0)*0.6 - uTime*0.05*aSeed; p.z += cos(uTime*0.11+aSeed*30.0)*1.5;
          vec3 rel = mod(p - uCenter + vec3(12.0,5.0,12.0), vec3(24.0,10.0,24.0)) - vec3(12.0,5.0,12.0);
          vec3 w = uCenter + rel; vec4 mv = viewMatrix * vec4(w,1.0);
          vA = smoothstep(12.0, 3.0, length(rel)) * (0.35 + 0.65*fract(aSeed*7.0));
          gl_PointSize = (0.025 + aSeed*0.02) * uScale / max(0.3,-mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uTint; varying float vA; void main(){ vec2 c = gl_PointCoord-0.5; float d = dot(c,c); if (d>0.25) discard; gl_FragColor = vec4(uTint, vA*0.35*(1.0-d*4.0)); }`,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; scene.add(this.points);
  }
  update(t, center, h) { this.mat.uniforms.uTime.value = t; this.mat.uniforms.uCenter.value.copy(center); this.mat.uniforms.uScale.value = h * 0.7; }
}
