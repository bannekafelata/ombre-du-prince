// ============================================================================
// Builder : fusionne de nombreuses primitives en quelques maillages (un par
// matériau), avec UV calculés en espace monde pour que pierre, dalles et bois
// gardent une échelle constante. Successeur du GeoBuilder de Harbor Skirmish
// (qui fusionnait des primitives colorées sans UV).
// ============================================================================
'use strict';

const UV_SCALE = { stone: 2.6, dungeon: 2.4, trim: 1.6, floor: 4, floorDungeon: 3.5, floorPolished: 4, wood: 2.2, woodDark: 1.6, iron: 1, gold: 1, silver: 1, brass: 1, copper: 1, marble: 3 };
const _bm = new THREE.Matrix4(), _bq = new THREE.Quaternion(), _be = new THREE.Euler(), _bv = new THREE.Vector3(), _bs = new THREE.Vector3(), _bn = new THREE.Matrix3();

class Builder {
  constructor() { this.parts = {}; }
  static M(x, y, z, rx, ry, rz, sx, sy, sz) {
    _be.set(rx || 0, ry || 0, rz || 0, 'YXZ'); _bq.setFromEuler(_be);
    return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _bq, new THREE.Vector3(sx === undefined ? 1 : sx, sy === undefined ? (sx === undefined ? 1 : sx) : sy, sz === undefined ? (sx === undefined ? 1 : sx) : sz));
  }
  add(geo, matrix, mat, opts) {
    opts = opts || {};
    const key = mat + (opts.noShadow ? '|ns' : '') + (opts.keepUV ? '|uv' : '');
    let p = this.parts[key]; if (!p) p = this.parts[key] = { mat, pos: [], nor: [], uv: [], noShadow: !!opts.noShadow };
    const g = geo.index ? geo.toNonIndexed() : geo;
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    _bn.getNormalMatrix(matrix);
    const sc = opts.uvScale || UV_SCALE[mat] || 2;
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(matrix); n.fromBufferAttribute(N, i).applyMatrix3(_bn).normalize();
      p.pos.push(v.x, v.y, v.z); p.nor.push(n.x, n.y, n.z);
      if (opts.keepUV && U) { p.uv.push(U.getX(i) * (opts.uvRepeatX || 1), U.getY(i) * (opts.uvRepeatY || 1)); }
      else {
        const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
        if (ay >= ax && ay >= az) p.uv.push(v.x / sc, v.z / sc);
        else if (ax >= az) p.uv.push(v.z / sc, v.y / sc);
        else p.uv.push(v.x / sc, v.y / sc);
      }
    }
    if (g !== geo) g.dispose();
  }
  box(mat, x, y, z, w, h, d, ry, opts) { const g = new THREE.BoxGeometry(w, h, d); this.add(g, Builder.M(x, y, z, 0, ry || 0, 0), mat, opts); g.dispose(); }
  boxR(mat, x, y, z, w, h, d, rx, ry, rz, opts) { const g = new THREE.BoxGeometry(w, h, d); this.add(g, Builder.M(x, y, z, rx, ry, rz), mat, opts); g.dispose(); }
  cyl(mat, x, y, z, rt, rb, h, seg, opts) { const g = new THREE.CylinderGeometry(rt, rb, h, seg || 12, 1, !!(opts && opts.open)); this.add(g, Builder.M(x, y, z, opts && opts.rx, opts && opts.ry, opts && opts.rz), mat, opts); g.dispose(); }
  sphere(mat, x, y, z, r, opts) { const g = new THREE.SphereGeometry(r, (opts && opts.seg) || 12, (opts && opts.seg2) || 8); this.add(g, Builder.M(x, y, z, 0, 0, 0, opts && opts.sx, opts && opts.sy, opts && opts.sz), mat, opts); g.dispose(); }
  geo(mat, g, x, y, z, rx, ry, rz, s, opts) { this.add(g, Builder.M(x, y, z, rx, ry, rz, s, s, s), mat, opts); }
  build(group, materials) {
    const meshes = [];
    for (const key in this.parts) {
      const p = this.parts[key]; if (!p.pos.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(p.nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2));
      geo.computeBoundingSphere(); geo.computeBoundingBox();
      let m = materials[p.mat]; if (Array.isArray(m)) m = m[0];
      if (!m) { console.warn('matériau manquant', p.mat); m = materials.stone; }
      const mesh = new THREE.Mesh(geo, m);
      mesh.castShadow = !p.noShadow; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      group.add(mesh); meshes.push(mesh);
    }
    this.parts = {};
    return meshes;
  }
}

// ---- Formes gothiques ----
function pointedArchPts(w, h, n) {
  // arc brisé : deux arcs de cercle de rayon w*0.85 se rejoignant au sommet
  const pts = []; const R = w * 0.85; n = n || 10;
  const cxL = -w / 2 + R, cxR = w / 2 - R;
  const hh = Math.sqrt(Math.max(0, R * R - cxL * cxL)); // hauteur naturelle
  const sy = h / (hh || 1);
  for (let i = 0; i <= n; i++) { const a = Math.PI - i / n * Math.acos(cxL / R); const x = cxL + Math.cos(a) * R; const y = Math.sin(a) * R * sy; pts.push([x, y]); }
  for (let i = n - 1; i >= 0; i--) { const a = i / n * Math.acos(-cxR / R); const x = cxR + Math.cos(a) * R; const y = Math.sin(a) * R * sy; pts.push([-pts[i][0], pts[i][1]]); }
  return pts;
}
// Remplissage d'un mur au-dessus d'une ouverture : rectangle percé d'un arc brisé
function archInfillGeo(w, archH, depth, extraTop) {
  const s = new THREE.Shape(); const top = archH + (extraTop || 0);
  s.moveTo(-w / 2, 0); s.lineTo(-w / 2, top); s.lineTo(w / 2, top); s.lineTo(w / 2, 0);
  const pts = pointedArchPts(w, archH * 0.98, 10);
  for (let i = pts.length - 1; i >= 0; i--) s.lineTo(pts[i][0], pts[i][1]);
  s.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -depth / 2);
  return g;
}
// Moulure en arc (arcade, nervure)
function archRibGeo(w, h, band, depth) {
  const outer = pointedArchPts(w + band * 2, h + band, 12), inner = pointedArchPts(w, h, 12);
  const s = new THREE.Shape();
  s.moveTo(outer[0][0], outer[0][1]); for (const p of outer) s.lineTo(p[0], p[1]);
  for (let i = inner.length - 1; i >= 0; i--) s.lineTo(inner[i][0], inner[i][1]);
  s.lineTo(outer[0][0], outer[0][1]);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -depth / 2); return g;
}
// Voûte en berceau brisé (surface intérieure), le long de Z, portée w, montée h, longueur L
function vaultGeo(w, h, L, segL) {
  const pts = pointedArchPts(w, h, 8); const pos = [], nor = [];
  const nL = Math.max(1, segL || 1);
  for (let k = 0; k < nL; k++) {
    const z0 = -L / 2 + k * L / nL, z1 = z0 + L / nL;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; const nx = ty / l, ny = -tx / l; // normale vers l'intérieur (bas)
      const quad = [[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]];
      for (const q of quad) { pos.push(q[0], q[1], q[2]); nor.push(nx, ny, 0); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  // la normale calculée doit pointer vers le bas/l'intérieur : vérifie et inverse l'ordre si besoin
  return g;
}
function lathe(points, seg) { return new THREE.LatheGeometry(points.map(p => new THREE.Vector2(p[0], p[1])), seg || 16); }
