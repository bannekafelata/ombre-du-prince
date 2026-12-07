// ============================================================================
// Accessoires du château : chandelles, lustres, torchères, bibliothèques,
// chaudrons, armures, gargouilles, statues de serpents, tableaux, etc.
// Toute la géométrie est originale, construite à partir de primitives.
// ============================================================================
'use strict';

const Props = {
  // ---------- Lumières ----------
  candle(c, x, y, z, h, opts) {
    h = h || 0.22; const r = (opts && opts.r) || 0.035;
    c.b.cyl('wax', x, y + h / 2, z, r, r * 1.08, h, 8, { noShadow: true });
    c.b.cyl('wax', x, y + h + 0.012, z, r * 0.7, r, 0.025, 8, { noShadow: true });
    return c.W.flames.add(x, y + h + 0.07, z, 0.1, (opts && opts.color) || 0, 0);
  },
  candelabra(c, x, y, z, light) {
    const b = c.b;
    b.cyl('iron', x, y + 0.03, z, 0.14, 0.18, 0.06, 10);
    b.cyl('iron', x, y + 0.6, z, 0.025, 0.03, 1.2, 6);
    b.box('iron', x, y + 1.18, z, 0.5, 0.03, 0.04);
    this.candle(c, x - 0.24, y + 1.2, z, 0.2); this.candle(c, x + 0.24, y + 1.2, z, 0.2); this.candle(c, x, y + 1.2, z, 0.26);
    if (light !== false) c.W.lights.addAnchor(x, y + 1.6, z, 0xffa04a, 3.2, 9, c.zone);
  },
  wallTorch(c, x, y, z, ry, color) {
    const b = c.b; const dx = Math.sin(ry), dz = Math.cos(ry);
    b.box('iron', x - dx * 0.05, y, z - dz * 0.05, 0.12, 0.3, 0.12, ry);
    b.boxR('iron', x + dx * 0.12, y + 0.12, z + dz * 0.12, 0.05, 0.36, 0.05, 0.6 * dz, 0, -0.6 * dx);
    b.cyl('iron', x + dx * 0.22, y + 0.32, z + dz * 0.22, 0.09, 0.05, 0.16, 8);
    b.cyl('woodDark', x + dx * 0.22, y + 0.42, z + dz * 0.22, 0.05, 0.05, 0.12, 6, { noShadow: true });
    const col = color === 'green' ? 1 : 0;
    c.W.flames.add(x + dx * 0.22, y + 0.62, z + dz * 0.22, 0.42, col, 0);
    c.W.lights.addAnchor(x + dx * 0.5, y + 0.7, z + dz * 0.5, col ? 0x3fd98a : 0xff9038, col ? 3.6 : 5.0, col ? 9 : 11, c.zone);
  },
  chandelier(c, x, y, z, r, n, chainTop) {
    const b = c.b;
    const ring = new THREE.TorusGeometry(r, 0.05, 6, 28); b.geo('iron', ring, x, y, z, Math.PI / 2, 0, 0, 1); ring.dispose();
    const ring2 = new THREE.TorusGeometry(r * 0.55, 0.04, 6, 20); b.geo('iron', ring2, x, y + 0.4, z, Math.PI / 2, 0, 0, 1); ring2.dispose();
    b.cyl('iron', x, y + 0.2, z, 0.06, 0.12, 0.7, 8);
    if (chainTop) b.cyl('iron', x, (y + chainTop) / 2, z, 0.02, 0.02, chainTop - y, 4, { noShadow: true });
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU; const cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r;
      b.boxR('iron', x + Math.cos(a) * r * 0.5, y + 0.05, z + Math.sin(a) * r * 0.5, r, 0.03, 0.03, 0, -a, 0);
      b.cyl('iron', cx, y + 0.04, cz, 0.06, 0.04, 0.05, 8);
      this.candle(c, cx, y + 0.06, cz, 0.18);
    }
    for (let i = 0; i < Math.ceil(n / 2); i++) { const a = (i + 0.5) / Math.ceil(n / 2) * TAU; this.candle(c, x + Math.cos(a) * r * 0.55, y + 0.42, z + Math.sin(a) * r * 0.55, 0.16); }
    c.W.lights.addAnchor(x, y - 0.4, z, 0xffae5a, 7, 16, c.zone);
  },
  // Chandelles flottantes : InstancedMesh + flottement dans le shader
  floatingCandles(c, x0, x1, z0, z1, y0, y1, count, seed) {
    const rng = makeRng(seed || 5);
    const geo = new THREE.CylinderGeometry(0.04, 0.045, 0.32, 8); geo.translate(0, 0.16, 0);
    const mat = c.W.mats.wax.clone();
    const W = c.W;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = W.timeUniform;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float ph = instanceMatrix[3].x*1.7 + instanceMatrix[3].z*2.3; transformed.y += sin(uTime*0.9 + ph*6.0)*0.12;');
    };
    const mesh = new THREE.InstancedMesh(geo, mat, count); const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const x = lerp(x0, x1, rng()), z = lerp(z0, z1, rng()), y = lerp(y0, y1, rng());
      m.makeTranslation(x, y, z); mesh.setMatrixAt(i, m);
      // même phase que le shader : la flamme suit la chandelle
      const ph = x * 1.7 + z * 2.3;
      W.flames.add(x, y + 0.38, z, 0.13, 0, 1); W.flames.data[(W.flames.n - 1) * 4 + 1] = (ph * 6) / 6; // phase cohérente
    }
    W.flames.geo.attributes.aData.needsUpdate = true;
    mesh.castShadow = false; mesh.receiveShadow = false; c.group.add(mesh);
    for (let k = 0; k < 4; k++) W.lights.addAnchor(lerp(x0, x1, (k + 0.5) / 4), (y0 + y1) / 2, (z0 + z1) / 2, 0xffb060, 6, 18, c.zone);
    return mesh;
  },
  // ---------- Mobilier ----------
  table(c, x, y, z, w, d, ry, mat) {
    const b = c.b; mat = mat || 'wood'; const h = 0.78;
    b.box(mat, x, y + h - 0.04, z, w, 0.08, d, ry);
    const cs = Math.cos(ry || 0), sn = Math.sin(ry || 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const lx = sx * (w / 2 - 0.12), lz = sz * (d / 2 - 0.12);
      b.box(mat, x + lx * cs + lz * sn, y + (h - 0.08) / 2, z - lx * sn + lz * cs, 0.1, h - 0.08, 0.1, ry);
    }
    if (w > 3) { for (const sz of [-1, 1]) { const lz = sz * (d / 2 - 0.12); b.box(mat, x + lz * sn, y + (h - 0.08) / 2, z + lz * cs, 0.1, h - 0.08, 0.1, ry); } }
    c.W.col.box(x, y + h / 2, z, Math.abs(cs) * w + Math.abs(sn) * d, h, Math.abs(sn) * w + Math.abs(cs) * d, { kind: 'furniture', seeThrough: true });
  },
  bench(c, x, y, z, w, ry) {
    const b = c.b; b.box('woodDark', x, y + 0.44, z, w, 0.06, 0.36, ry);
    const cs = Math.cos(ry || 0), sn = Math.sin(ry || 0);
    for (const s of [-1, 0, 1]) { const lx = s * (w / 2 - 0.2); b.box('woodDark', x + lx * cs, y + 0.21, z - lx * sn, 0.08, 0.42, 0.3, ry); }
    c.W.col.box(x, y + 0.24, z, Math.abs(cs) * w + Math.abs(sn) * 0.36, 0.48, Math.abs(sn) * w + Math.abs(cs) * 0.36, { kind: 'furniture', seeThrough: true });
  },
  chair(c, x, y, z, ry, mat) {
    const b = c.b; mat = mat || 'woodDark';
    b.box(mat, x, y + 0.46, z, 0.5, 0.06, 0.5, ry);
    const dx = -Math.sin(ry) * 0.22, dz = -Math.cos(ry) * 0.22;
    b.box(mat, x + dx, y + 0.95, z + dz, 0.5, 0.9, 0.06, ry);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const lx = sx * 0.2, lz = sz * 0.2; const cs = Math.cos(ry), sn = Math.sin(ry); b.box(mat, x + lx * cs + lz * sn, y + 0.22, z - lx * sn + lz * cs, 0.05, 0.44, 0.05, ry); }
  },
  bookshelf(c, x, y, z, w, h, ry, d, books2) {
    const b = c.b; d = d || 0.45;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const P = (lx, ly, lz) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
    let p = P(0, h / 2, -d / 2 + 0.03); b.box('woodDark', p[0], p[1], p[2], w, h, 0.06, ry);
    p = P(-w / 2 + 0.04, h / 2, 0); b.box('woodDark', p[0], p[1], p[2], 0.08, h, d, ry);
    p = P(w / 2 - 0.04, h / 2, 0); b.box('woodDark', p[0], p[1], p[2], 0.08, h, d, ry);
    p = P(0, h - 0.04, 0); b.box('woodDark', p[0], p[1], p[2], w + 0.12, 0.1, d + 0.06, ry);
    p = P(0, 0.06, 0); b.box('woodDark', p[0], p[1], p[2], w, 0.12, d, ry);
    const shelves = Math.max(2, Math.round(h / 0.55));
    for (let k = 1; k < shelves; k++) { p = P(0, k * h / shelves, 0.02); b.box('woodDark', p[0], p[1], p[2], w - 0.1, 0.035, d - 0.04, ry, { noShadow: true }); }
    // façade de livres (texture), légèrement en retrait
    const g = new THREE.PlaneGeometry(w - 0.14, h - 0.2);
    p = P(0, h / 2 + 0.02, -d / 2 + 0.2);
    b.add(g, Builder.M(p[0], p[1], p[2], 0, ry, 0), books2 ? 'books2' : 'books', { keepUV: true, uvRepeatX: w / 1.6, uvRepeatY: h / 2.2, noShadow: true });
    g.dispose();
    if (!c.noCol) c.W.col.box(x, y + h / 2, z, Math.abs(cs) * w + Math.abs(sn) * d, h, Math.abs(sn) * w + Math.abs(cs) * d, { kind: 'furniture' });
  },
  vialShelf(c, x, y, z, w, ry, rng) {
    const b = c.b; const cs = Math.cos(ry), sn = Math.sin(ry);
    for (let k = 0; k < 3; k++) {
      const yy = y + 0.9 + k * 0.5;
      b.box('woodDark', x, yy, z, Math.abs(cs) * w + Math.abs(sn) * 0.3, 0.04, Math.abs(sn) * w + Math.abs(cs) * 0.3);
      const n = Math.floor(w / 0.16);
      for (let i = 0; i < n; i++) {
        if (rng() < 0.25) continue;
        const lx = -w / 2 + 0.1 + i * (w - 0.2) / n; const px = x + lx * cs, pz = z - lx * sn;
        const hh = 0.12 + rng() * 0.16; const mats = ['potionGlass', 'potionGlass2', 'potionGlass3'];
        const mt = mats[Math.floor(rng() * 3)];
        if (rng() < 0.5) { b.cyl(mt, px, yy + 0.02 + hh / 2, pz, 0.035, 0.045, hh, 8, { noShadow: true }); b.cyl('cork', px, yy + 0.04 + hh, pz, 0.018, 0.02, 0.04, 6, { noShadow: true }); }
        else { b.sphere(mt, px, yy + 0.08, pz, 0.065, { seg: 8, seg2: 6, noShadow: true }); b.cyl(mt, px, yy + 0.17, pz, 0.018, 0.022, 0.08, 6, { noShadow: true }); }
      }
    }
    b.box('woodDark', x - sn * 0.14, y + 1.4, z - cs * 0.14, Math.abs(cs) * w + Math.abs(sn) * 0.04, 1.2, Math.abs(sn) * w + Math.abs(cs) * 0.04);
    for (const s of [-1, 1]) { const lx = s * w / 2; b.box('woodDark', x + lx * cs, y + 1.0, z - lx * sn, 0.06, 2.0, 0.3, ry); }
    c.W.col.box(x, y + 1, z, Math.abs(cs) * w + Math.abs(sn) * 0.35, 2, Math.abs(sn) * w + Math.abs(cs) * 0.35, { kind: 'furniture' });
  },
  cauldron(c, x, y, z, s, liquid) {
    const b = c.b; s = s || 1;
    const prof = [[0, 0.05], [0.3, 0.06], [0.42, 0.18], [0.46, 0.35], [0.42, 0.55], [0.36, 0.62], [0.4, 0.64], [0.38, 0.66], [0.33, 0.6]].map(p => [p[0] * s, p[1] * s]);
    b.geo('iron', lathe(prof, 20), x, y, z, 0, 0, 0, 1);
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; b.cyl('iron', x + Math.cos(a) * 0.3 * s, y + 0.06 * s, z + Math.sin(a) * 0.3 * s, 0.04 * s, 0.03 * s, 0.15 * s, 6); }
    // liquide animé
    const W = c.W;
    const lm = new THREE.ShaderMaterial({ uniforms: { uTime: W.timeUniform, uCol: { value: new THREE.Color(liquid || 0x2fbf6a) } }, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform float uTime; uniform vec3 uCol; varying vec2 vUv; void main(){ vec2 p = vUv-0.5; float r = length(p); float sw = sin(r*30.0 - uTime*3.0)*0.5+0.5; float bub = step(0.97, fract(sin(dot(floor((p+uTime*0.02)*18.0), vec2(12.9,78.2)))*43758.5)); vec3 c = uCol*(0.55+0.35*sw) + vec3(0.7,1.0,0.8)*bub*0.6; gl_FragColor = vec4(c*1.4, 1.0); }' });
    const liq = new THREE.Mesh(new THREE.CircleGeometry(0.35 * s, 24), lm); liq.rotation.x = -Math.PI / 2; liq.position.set(x, y + 0.55 * s, z); c.group.add(liq);
    W.lights.addAnchor(x, y + 1.0 * s, z, liquid || 0x2fbf6a, 1.6, 5, c.zone);
    // braises dessous
    W.flames.add(x, y + 0.08, z, 0.28 * s, 0, 0);
    c.W.col.box(x, y + 0.33 * s, z, 0.9 * s, 0.66 * s, 0.9 * s, { kind: 'furniture', seeThrough: true });
    W.cauldrons.push({ x, y: y + 0.6 * s, z, mesh: liq, mat: lm });
    return liq;
  },
  desk(c, x, y, z, ry) {
    const b = c.b; const cs = Math.cos(ry), sn = Math.sin(ry);
    const w = 2.0, d = 0.95;
    b.box('woodDark', x, y + 0.76, z, w, 0.08, d, ry);
    for (const s of [-1, 1]) { const lx = s * (w / 2 - 0.25); b.box('woodDark', x + lx * cs, y + 0.36, z - lx * sn, 0.5, 0.72, d - 0.05, ry); }
    // objets : encrier, plume, parchemins, livres
    b.cyl('black', x + 0.5 * cs, y + 0.84, z - 0.5 * sn, 0.04, 0.05, 0.08, 8, { noShadow: true });
    b.box('parchment', x - 0.1 * cs, y + 0.805, z + 0.1 * sn, 0.4, 0.01, 0.3, ry + 0.2, { noShadow: true });
    b.box('parchment', x + 0.15 * cs, y + 0.812, z - 0.15 * sn, 0.35, 0.01, 0.28, ry - 0.3, { noShadow: true });
    b.box('bookRed', x - 0.7 * cs, y + 0.86, z + 0.7 * sn, 0.3, 0.12, 0.22, ry + 0.1);
    b.box('bookGreen', x - 0.7 * cs, y + 0.95, z + 0.7 * sn, 0.28, 0.08, 0.2, ry - 0.1);
    c.W.col.box(x, y + 0.4, z, Math.abs(cs) * w + Math.abs(sn) * d, 0.8, Math.abs(sn) * w + Math.abs(cs) * d, { kind: 'furniture', seeThrough: true });
  },
  fireplace(c, x, y, z, ry, w, opts) {
    const b = c.b; w = w || 2.6; const cs = Math.cos(ry), sn = Math.sin(ry);
    const P = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
    let p;
    for (const s of [-1, 1]) { p = P(s * (w / 2 + 0.2), 0.35); b.box('trim', p[0], y + 1.1, p[1], 0.45, 2.2, 0.9, ry); }
    p = P(0, 0.4); b.box('trim', p[0], y + 2.35, p[1], w + 1.0, 0.35, 1.0, ry);
    p = P(0, 0.45); b.box('trim', p[0], y + 2.6, p[1], w + 1.3, 0.15, 1.1, ry);
    p = P(0, 0.2); b.box('stone', p[0], y + 3.8, p[1], w + 0.6, 2.4, 0.6, ry);
    p = P(0, -0.05); b.box('dungeon', p[0], y + 1.1, p[1], w, 2.2, 0.12, ry, { noShadow: true });
    p = P(0, 0.5); b.box('trim', p[0], y + 0.06, p[1], w + 1.2, 0.12, 1.2, ry);
    // bûches + feu
    p = P(0, 0.35); b.boxR('woodDark', p[0], y + 0.2, p[1], w * 0.6, 0.16, 0.16, 0, ry + 0.2, 0); b.boxR('woodDark', p[0], y + 0.3, p[1], w * 0.5, 0.14, 0.14, 0, ry - 0.25, 0);
    const flames = [];
    if (!(opts && opts.noFire)) {
      for (let k = 0; k < 5; k++) { const q = P((k - 2) * w * 0.13, 0.35 + (k % 2) * 0.1); flames.push(c.W.flames.add(q[0], y + 0.55 + (k % 2) * 0.1, q[1], 0.75 - Math.abs(k - 2) * 0.12, 0, 0)); }
      p = P(0, 1.2); const a = c.W.lights.addAnchor(p[0], y + 0.9, p[1], 0xff7a2a, 9, 14, c.zone); flames.anchor = a;
    }
    p = P(0, 0.35); c.W.col.box(p[0], y + 1.2, p[1], Math.abs(cs) * (w + 1.2) + Math.abs(sn) * 0.9, 2.4, Math.abs(sn) * (w + 1.2) + Math.abs(cs) * 0.9, { kind: 'furniture' });
    return flames;
  },
  armor(c, x, y, z, ry, opts) {
    // armure médiévale décorative (sur socle)
    const b = c.b; const g = Props.armorGroup(c.W.mats, opts); g.position.set(x, y + 0.25, z); g.rotation.y = ry;
    g.updateMatrixWorld(true);
    g.traverse(o => { if (o.isMesh) { const k = o.material === c.W.mats.gold ? 'gold' : 'iron'; b.add(o.geometry, o.matrixWorld, k); } });
    b.box('trim', x, y + 0.12, z, 0.9, 0.25, 0.9);
    c.W.col.box(x, y + 1.1, z, 0.8, 2.2, 0.8, { kind: 'furniture' });
  },
  armorGroup(M, opts) {
    const g = new THREE.Group(); const iron = M.iron, gold = M.gold;
    const add = (geo, mat, x, y, z, rx, ry, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); m.castShadow = true; g.add(m); return m; };
    add(new THREE.CylinderGeometry(0.2, 0.17, 0.55, 10), iron, 0, 1.3, 0);
    add(new THREE.SphereGeometry(0.22, 10, 8, 0, TAU, 0, Math.PI / 2), iron, 0, 1.55, 0);
    add(new THREE.CylinderGeometry(0.13, 0.15, 0.28, 10), iron, 0, 1.9, 0);
    add(new THREE.ConeGeometry(0.14, 0.18, 10), iron, 0, 2.12, 0);
    add(new THREE.BoxGeometry(0.2, 0.025, 0.02), M.black, 0, 1.93, 0.14);
    for (const s of [-1, 1]) {
      add(new THREE.SphereGeometry(0.11, 8, 6), iron, s * 0.27, 1.62, 0);
      add(new THREE.CylinderGeometry(0.06, 0.05, 0.55, 8), iron, s * 0.3, 1.3, 0);
      add(new THREE.CylinderGeometry(0.075, 0.06, 0.8, 8), iron, s * 0.11, 0.45, 0);
      add(new THREE.BoxGeometry(0.12, 0.08, 0.22), iron, s * 0.11, 0.04, 0.04);
    }
    add(new THREE.CylinderGeometry(0.22, 0.26, 0.25, 10), iron, 0, 0.95, 0);
    if (!opts || opts.halberd !== false) {
      add(new THREE.CylinderGeometry(0.02, 0.02, 2.3, 6), M.woodDark || iron, 0.36, 1.1, 0.08);
      add(new THREE.BoxGeometry(0.03, 0.25, 0.2), iron, 0.36, 2.1, 0.14);
      add(new THREE.ConeGeometry(0.03, 0.22, 4), gold, 0.36, 2.35, 0.08);
    }
    return g;
  },
  gargoyle(c, x, y, z, ry, s) {
    const b = c.b; s = s || 1; const cs = Math.cos(ry), sn = Math.sin(ry);
    const P = (lx, ly, lz) => [x + (lx * cs + lz * sn) * s, y + ly * s, z + (-lx * sn + lz * cs) * s];
    let p = P(0, 0.3, 0); b.box('trim', p[0], p[1], p[2], 1.0 * s, 0.6 * s, 1.0 * s, ry);
    p = P(0, 1.0, -0.05); b.sphere('trim', p[0], p[1], p[2], 0.42 * s, { sx: 1, sy: 1.15, sz: 0.9 });
    p = P(0, 1.55, 0.15); b.sphere('trim', p[0], p[1], p[2], 0.25 * s, { sx: 1.1, sy: 0.9, sz: 1.2 });
    p = P(0, 1.5, 0.42); b.geo('trim', new THREE.ConeGeometry(0.1 * s, 0.25 * s, 6), p[0], p[1], p[2], Math.PI / 2, ry, 0, 1);
    for (const sd of [-1, 1]) {
      p = P(sd * 0.18, 1.78, 0.1); b.geo('trim', new THREE.ConeGeometry(0.05 * s, 0.3 * s, 5), p[0], p[1], p[2], -0.4, ry, sd * 0.4, 1);
      p = P(sd * 0.5, 1.35, -0.25); b.boxR('trim', p[0], p[1], p[2], 0.08 * s, 0.9 * s, 0.6 * s, 0.3, ry, sd * 0.5);
      p = P(sd * 0.25, 0.7, 0.3); b.box('trim', p[0], p[1], p[2], 0.18 * s, 0.4 * s, 0.25 * s, ry);
    }
  },
  snakeStatue(c, x, y, z, ry, s) {
    const b = c.b; s = s || 1;
    b.box('trim', x, y + 0.35 * s, z, 1.1 * s, 0.7 * s, 1.1 * s, ry);
    const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; const a = t * TAU * 2.2; const r = (0.42 - t * 0.25) * s; pts.push(new THREE.Vector3(Math.cos(a) * r, (0.75 + t * 1.6) * s, Math.sin(a) * r)); }
    pts.push(new THREE.Vector3(0.1 * s, 2.55 * s, 0.25 * s));
    const curve = new THREE.CatmullRomCurve3(pts); const tube = new THREE.TubeGeometry(curve, 80, 0.11 * s, 8, false);
    b.geo('silverDark', tube, x, y, z, 0, ry, 0, 1); tube.dispose();
    const head = new THREE.SphereGeometry(0.17 * s, 10, 8); head.scale(1, 0.7, 1.6);
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const hx = 0.12 * s, hz = 0.32 * s;
    b.geo('silverDark', head, x + hx * cs + hz * sn, y + 2.6 * s, z - hx * sn + hz * cs, 0, ry, 0, 1); head.dispose();
    c.W.flames.add(x + (hx * cs + (hz + 0.12 * s) * sn) - 0.05, y + 2.66 * s, z + (-hx * sn + (hz + 0.12 * s) * cs), 0.05, 1, 0);
    c.W.flames.add(x + (hx * cs + (hz + 0.12 * s) * sn) + 0.05, y + 2.66 * s, z + (-hx * sn + (hz + 0.12 * s) * cs), 0.05, 1, 0);
  },
  column(c, x, y, z, h, r, mat) {
    const b = c.b; mat = mat || 'trim';
    b.box(mat, x, y + 0.15, z, r * 2.6, 0.3, r * 2.6);
    b.cyl(mat, x, y + 0.42, z, r * 1.15, r * 1.25, 0.24, 14);
    b.cyl(mat, x, y + h / 2, z, r, r * 1.05, h - 0.9, 14);
    b.cyl(mat, x, y + h - 0.35, z, r * 1.35, r, 0.3, 14);
    b.box(mat, x, y + h - 0.1, z, r * 2.8, 0.2, r * 2.8);
    // cannelures
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; b.box(mat, x + Math.cos(a) * r * 0.98, y + h / 2, z + Math.sin(a) * r * 0.98, 0.06, h - 1.2, 0.06, -a); }
    c.W.col.box(x, y + h / 2, z, r * 2.2, h, r * 2.2, { kind: 'column' });
  },
  banner(c, x, y, z, ry, mat, w, h) {
    const b = c.b; w = w || 1.4; h = h || 3.5;
    const g = new THREE.PlaneGeometry(w, h, 1, 6); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const yy = p.getY(i); if (yy < -h / 2 + 0.01 && Math.abs(p.getX(i)) < 0.01) p.setY(i, yy - 0.4); p.setZ(i, Math.sin(yy * 2) * 0.03); }
    // pointe en bas
    g.computeVertexNormals();
    b.add(g, Builder.M(x, y - h / 2, z, 0, ry, 0), mat, { keepUV: true, noShadow: true }); g.dispose();
    const cs = Math.cos(ry), sn = Math.sin(ry);
    b.cyl('gold', x, y + 0.05, z, 0.03, 0.03, w + 0.3, 6, { rz: Math.PI / 2, ry: ry, noShadow: true });
  },
  portrait(c, x, y, z, ry, idx, w, h) {
    const b = c.b; w = w || 1.1; h = h || 1.4;
    const cs = Math.cos(ry), sn = Math.sin(ry);
    // cadre doré mouluré
    for (const [lx, ly, ww, hh] of [[0, h / 2 + 0.06, w + 0.24, 0.12], [0, -h / 2 - 0.06, w + 0.24, 0.12], [-w / 2 - 0.06, 0, 0.12, h], [w / 2 + 0.06, 0, 0.12, h]]) {
      b.box('gold', x + lx * cs, y + ly, z - lx * sn, Math.abs(cs) * ww + Math.abs(sn) * 0.08, hh, Math.abs(sn) * ww + Math.abs(cs) * 0.08);
    }
    const tex = c.W.mats.portraits[idx % c.W.mats.portraits.length];
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.06 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x + sn * 0.03, y, z + cs * 0.03); m.rotation.y = ry; c.group.add(m);
    c.W.portraits.push({ mesh: m, mat, base: Math.random() * 10 });
    return m;
  },
  rug(c, x, y, z, w, d, ry, mat) { c.b.box(mat || 'rug', x, y + 0.012, z, w, 0.02, d, ry, { noShadow: true }); },
  crate(c, x, y, z, s, ry) { c.b.box('wood', x, y + s / 2, z, s, s, s, ry); c.b.box('woodDark', x, y + s / 2, z, s * 1.02, s * 0.12, s * 1.02, ry); },
  barrel(c, x, y, z, s) { c.b.geo('wood', lathe([[0, 0], [0.3 * s, 0], [0.36 * s, 0.45 * s], [0.3 * s, 0.9 * s], [0, 0.9 * s]], 12), x, y, z, 0, 0, 0, 1); c.b.cyl('iron', x, y + 0.2 * s, z, 0.335 * s, 0.32 * s, 0.05, 12, { open: true }); c.b.cyl('iron', x, y + 0.7 * s, z, 0.32 * s, 0.335 * s, 0.05, 12, { open: true }); },
  cobweb(c, x, y, z, ry, s) { const g = new THREE.BufferGeometry(); s = s || 0.8; g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, s, 0, 0, 0, -s, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2)); c.b.add(g, Builder.M(x, y, z, 0, ry, 0), 'cobweb', { noShadow: true }); },
  hourglass(c, x, y, z, color) {
    const b = c.b; b.box('trim', x, y + 0.3, z, 0.9, 0.6, 0.9); b.box('trim', x, y + 4.0, z, 0.9, 0.3, 0.9);
    b.cyl('glassClear', x, y + 2.15, z, 0.35, 0.35, 3.3, 14, { open: true, noShadow: true });
    const gm = 'gem_' + color; b.cyl(gm, x, y + 1.0, z, 0.33, 0.33, 0.9 + Math.random() * 0.8, 12, { noShadow: true });
    for (const a of [0, 1, 2, 3]) b.cyl('gold', x + Math.cos(a * Math.PI / 2 + 0.78) * 0.4, y + 2.15, z + Math.sin(a * Math.PI / 2 + 0.78) * 0.4, 0.03, 0.03, 3.5, 6);
    c.W.col.box(x, y + 2, z, 0.9, 4, 0.9, { kind: 'furniture' });
  },
  pile(c, x, y, z, rng, scale) {
    // tas d'objets oubliés (Salle sur Demande)
    const b = c.b; let h = 0; scale = scale || 1;
    const n = 6 + Math.floor(rng() * 8);
    for (let i = 0; i < n; i++) {
      const s = (0.4 + rng() * 0.7) * scale; const ox = (rng() - 0.5) * 1.6 * scale, oz = (rng() - 0.5) * 1.6 * scale;
      const t = rng(); const ry = rng() * TAU; const yy = y + h * (0.6 + rng() * 0.3);
      if (t < 0.3) Props.crate(c, x + ox, yy, z + oz, s, ry);
      else if (t < 0.45) b.boxR('woodDark', x + ox, yy + s * 0.3, z + oz, s * 1.4, s * 0.6, s * 0.8, rng() * 0.4, ry, rng() * 0.3);
      else if (t < 0.6) { b.box(rng() < 0.5 ? 'bookRed' : 'bookGreen', x + ox, yy + 0.06, z + oz, 0.3, 0.12, 0.22, ry); b.box('bookBlue', x + ox, yy + 0.16, z + oz, 0.28, 0.08, 0.2, ry + 0.4); }
      else if (t < 0.7) Props.chair(c, x + ox, yy, z + oz, ry);
      else if (t < 0.8) b.sphere(rng() < 0.5 ? 'brass' : 'copper', x + ox, yy + s * 0.3, z + oz, s * 0.3, { seg: 10 });
      else if (t < 0.9) Props.barrel(c, x + ox, yy, z + oz, s);
      else b.boxR('cloth', x + ox, yy + s * 0.2, z + oz, s * 1.5, 0.05, s * 1.2, rng() * 0.5, ry, rng() * 0.5);
      h += s * 0.55;
    }
    c.W.col.box(x, y + Math.min(h, 3) / 2, z, 1.8 * scale, Math.min(h, 3), 1.8 * scale, { kind: 'furniture' });
    return h;
  },
  lightShaft(c, x, y, z, w, h, ry, tiltX) {
    // faisceau lunaire : boîte additive allongée
    const g = new THREE.BoxGeometry(w, h, 0.05); const m = new THREE.Mesh(g, c.W.mats.lightShaft);
    m.position.set(x, y, z); m.rotation.set(tiltX || 0.6, ry, 0, 'YXZ'); m.renderOrder = 6; c.group.add(m);
    const m2 = m.clone(); m2.scale.set(0.6, 1, 1); m2.rotation.y += 0.2; c.group.add(m2);
    c.W.shafts.push(m, m2);
  },
  telescope(c, x, y, z, ry) {
    const b = c.b; for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; b.boxR('brass', x + Math.cos(a) * 0.25, y + 0.55, z + Math.sin(a) * 0.25, 0.04, 1.15, 0.04, Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); }
    const cs = Math.cos(ry), sn = Math.sin(ry);
    b.cyl('brass', x + sn * 0.2, y + 1.3, z + cs * 0.2, 0.06, 0.1, 1.4, 10, { rx: Math.PI / 2 - 0.5, ry: ry });
  },
  armillary(c, x, y, z, s) {
    const b = c.b; s = s || 1; b.cyl('brass', x, y + 0.5 * s, z, 0.05 * s, 0.15 * s, 1.0 * s, 8);
    for (let k = 0; k < 4; k++) { const t = new THREE.TorusGeometry(0.55 * s, 0.02 * s, 6, 32); b.geo('brass', t, x, y + 1.45 * s, z, k * 0.6, k * 0.9, 0, 1); t.dispose(); }
    b.sphere('gold', x, y + 1.45 * s, z, 0.12 * s);
  },
  pensieve(c, x, y, z) {
    const b = c.b;
    b.geo('trim', lathe([[0, 0], [0.4, 0], [0.25, 0.2], [0.18, 0.8], [0.45, 0.95], [0.62, 1.1], [0.6, 1.15], [0.5, 1.05], [0, 1.0]], 20), x, y, z, 0, 0, 0, 1);
    const W = c.W;
    const lm = new THREE.ShaderMaterial({ uniforms: { uTime: W.timeUniform }, toneMapped: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform float uTime; varying vec2 vUv; void main(){ vec2 p = vUv-0.5; float a = atan(p.y,p.x); float r = length(p); float sw = sin(a*3.0 + r*20.0 - uTime*1.5)*0.5+0.5; vec3 c = mix(vec3(0.5,0.55,0.65), vec3(0.95,0.97,1.0), sw); gl_FragColor = vec4(c*1.3, 1.0); }' });
    const liq = new THREE.Mesh(new THREE.CircleGeometry(0.52, 24), lm); liq.rotation.x = -Math.PI / 2; liq.position.set(x, y + 1.07, z); c.group.add(liq);
    W.lights.addAnchor(x, y + 1.6, z, 0xbfd0ff, 2.5, 6, c.zone, 0);
    c.W.col.box(x, y + 0.55, z, 1.2, 1.1, 1.2, { kind: 'furniture', seeThrough: true });
  },
};
