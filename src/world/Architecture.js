// ============================================================================
// Architecture gothique : salles, murs percés d'arcs brisés, voûtes nervurées,
// pilastres, fenêtres à vitraux, escaliers droits et en colimaçon, portes.
// ============================================================================
'use strict';

const WALL_T = 0.6;

const Arch = {
  begin(W, def) {
    const zone = W.addZone(def);
    return { W, zone: def.id, group: zone.group, b: new Builder(), z: zone };
  },
  end(c) { c.b.build(c.group, c.W.mats); },

  // ---------------- Salle rectangulaire ----------------
  room(c, d) {
    const { W, b } = c; const T = WALL_T;
    const y = d.y, H = d.h; const wallMat = d.wall || 'stone', floorMat = d.floor || 'floor';
    const ceil = d.ceil || 'beams';
    const spanX = d.x1 - d.x0, spanZ = d.z1 - d.z0;
    const vaultAxis = d.vaultAxis || (spanX >= spanZ ? 'x' : 'z');
    const vaultSpan = vaultAxis === 'x' ? spanZ : spanX;
    const rise = ceil === 'vault' ? Math.min(vaultSpan * 0.55, d.rise || 6) : 0;
    c.z.bounds = { x0: d.x0, x1: d.x1, z0: d.z0, z1: d.z1, y0: y - 0.5, y1: y + H + rise + 0.5 };
    c.z.floorY = y;
    // sol
    if (!d.noFloor) {
      const rects = d.floorRects || [[d.x0 - T, d.x1 + T, d.z0 - T, d.z1 + T]];
      for (const r of rects) { b.box(floorMat, (r[0] + r[1]) / 2, y - 0.2, (r[2] + r[3]) / 2, r[1] - r[0], 0.4, r[3] - r[2]); W.col.add(r[0], r[1], y - 1.2, y, r[2], r[3], { kind: 'floor' }); }
    }
    // murs
    const ops = d.openings || [];
    const sides = ['n', 's', 'w', 'e'];
    for (const s of sides) {
      if (d.noWalls && d.noWalls.includes(s)) continue;
      const endWall = ceil === 'vault' && ((vaultAxis === 'x' && (s === 'w' || s === 'e')) || (vaultAxis === 'z' && (s === 'n' || s === 's')));
      this.wall(c, d, s, ops.filter(o => o.side === s), y, y + H + (endWall ? rise + 0.3 : 0) + (d.wallExtra || 0), wallMat);
    }
    // plafond
    if (ceil === 'vault') {
      const L = vaultAxis === 'x' ? spanX : spanZ;
      const g = vaultGeo(vaultSpan + 0.02, rise, L + 0.02, Math.ceil(L / 3));
      if (vaultAxis === 'x') b.geo(d.vaultMat || wallMat, g, (d.x0 + d.x1) / 2, y + H, (d.z0 + d.z1) / 2, 0, Math.PI / 2, 0, 1);
      else b.geo(d.vaultMat || wallMat, g, (d.x0 + d.x1) / 2, y + H, (d.z0 + d.z1) / 2, 0, 0, 0, 1);
      g.dispose();
      // nervures
      const ribStep = d.ribStep || 4.5; const n = Math.max(1, Math.round(L / ribStep));
      for (let i = 0; i <= n; i++) {
        const t = i / n; const along = vaultAxis === 'x' ? lerp(d.x0, d.x1, t) : lerp(d.z0, d.z1, t);
        const rg = archRibGeo(vaultSpan - 0.3, rise - 0.15, 0.22, 0.3);
        if (vaultAxis === 'x') b.geo('trim', rg, along, y + H, (d.z0 + d.z1) / 2, 0, Math.PI / 2, 0, 1);
        else b.geo('trim', rg, (d.x0 + d.x1) / 2, y + H, along, 0, 0, 0, 1);
        rg.dispose();
      }
      // arête faîtière
      if (vaultAxis === 'x') b.box('trim', (d.x0 + d.x1) / 2, y + H + rise - 0.05, (d.z0 + d.z1) / 2, spanX, 0.18, 0.25, 0, { noShadow: true });
      else b.box('trim', (d.x0 + d.x1) / 2, y + H + rise - 0.05, (d.z0 + d.z1) / 2, 0.25, 0.18, spanZ, 0, { noShadow: true });
      W.col.add(d.x0 - T, d.x1 + T, y + H + rise * 0.75, y + H + rise + 1, d.z0 - T, d.z1 + T, { kind: 'ceiling', noStep: true });
    } else if (ceil === 'beams' || ceil === 'flat') {
      b.box(d.ceilMat || (ceil === 'flat' ? wallMat : 'woodDark'), (d.x0 + d.x1) / 2, y + H + 0.2, (d.z0 + d.z1) / 2, spanX + 2 * T, 0.4, spanZ + 2 * T, 0, { noShadow: false });
      if (ceil === 'beams') {
        const along = spanX >= spanZ ? 'x' : 'z'; const L = along === 'x' ? spanX : spanZ; const n = Math.floor(L / 2.6);
        for (let i = 1; i < n; i++) {
          const t = i / n;
          if (along === 'x') b.box('woodDark', lerp(d.x0, d.x1, t), y + H - 0.2, (d.z0 + d.z1) / 2, 0.32, 0.42, spanZ);
          else b.box('woodDark', (d.x0 + d.x1) / 2, y + H - 0.2, lerp(d.z0, d.z1, t), spanX, 0.42, 0.32);
        }
        if (along === 'x') for (const zz of [d.z0 + 0.25, d.z1 - 0.25]) b.box('woodDark', (d.x0 + d.x1) / 2, y + H - 0.35, zz, spanX, 0.3, 0.3);
        else for (const xx of [d.x0 + 0.25, d.x1 - 0.25]) b.box('woodDark', xx, y + H - 0.35, (d.z0 + d.z1) / 2, 0.3, 0.3, spanZ);
      }
      W.col.add(d.x0 - T, d.x1 + T, y + H, y + H + 1, d.z0 - T, d.z1 + T, { kind: 'ceiling', noStep: true });
    } else if (ceil === 'sky') {
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(spanX + 2 * T, spanZ + 2 * T), W.mats.skyCeiling); pl.rotation.x = Math.PI / 2; pl.position.set((d.x0 + d.x1) / 2, y + H, (d.z0 + d.z1) / 2); c.group.add(pl);
      W.col.add(d.x0 - T, d.x1 + T, y + H, y + H + 1, d.z0 - T, d.z1 + T, { kind: 'ceiling', noStep: true });
      // corniche
      for (const s of sides) this.cornice(c, d, s, y + H - 0.3);
    }
    // pilastres + corniche + plinthe
    if (d.pilasters !== false) this.pilasters(c, d, ops, y, H);
  },
  wall(c, d, side, ops, y, top, mat) {
    const { W, b } = c; const T = WALL_T;
    const alongX = side === 'n' || side === 's';
    const a0 = alongX ? d.x0 - T : d.z0, a1 = alongX ? d.x1 + T : d.z1;
    const fixed = side === 'n' ? d.z0 - T / 2 : side === 's' ? d.z1 + T / 2 : side === 'w' ? d.x0 - T / 2 : d.x1 + T / 2;
    const inward = side === 'n' ? 1 : side === 's' ? -1 : side === 'w' ? 1 : -1;
    const piece = (p0, p1, yb, yt, solid, m) => {
      if (p1 - p0 < 0.01 || yt - yb < 0.01) return;
      const mid = (p0 + p1) / 2, len = p1 - p0, hh = yt - yb;
      if (alongX) b.box(m || mat, mid, (yb + yt) / 2, fixed, len, hh, T);
      else b.box(m || mat, fixed, (yb + yt) / 2, mid, T, hh, len);
      if (solid !== false) {
        if (alongX) W.col.add(p0, p1, yb, yt, fixed - T / 2, fixed + T / 2, Object.assign({ kind: 'wall' }, solid || {}));
        else W.col.add(fixed - T / 2, fixed + T / 2, yb, yt, p0, p1, Object.assign({ kind: 'wall' }, solid || {}));
      }
    };
    ops = ops.slice().sort((p, q) => p.at - q.at);
    let cur = a0;
    for (const o of ops) {
      const o0 = o.at - o.w / 2, o1 = o.at + o.w / 2; const ob = y + (o.bottom || 0);
      const archH = o.arch === false ? 0 : Math.min(o.w * 0.55, o.h * 0.5);
      const otop = ob + o.h;
      piece(cur, o0, y, top);
      if (o.bottom) piece(o0, o1, y, ob);
      piece(o0, o1, otop, top, { kind: 'lintel' });
      if (archH > 0) {
        const g = archInfillGeo(o.w, archH, T);
        if (alongX) b.geo(mat, g, o.at, otop - archH, fixed, 0, 0, 0, 1); else b.geo(mat, g, fixed, otop - archH, o.at, 0, Math.PI / 2, 0, 1);
        g.dispose();
        if (alongX) W.col.add(o0, o1, otop - archH * 0.5, otop, fixed - T / 2, fixed + T / 2, { kind: 'lintel' });
        else W.col.add(fixed - T / 2, fixed + T / 2, otop - archH * 0.5, otop, o0, o1, { kind: 'lintel' });
        // moulure d'arc + jambages
        const rg = archRibGeo(o.w, archH, 0.16, T + 0.14);
        if (alongX) b.geo('trim', rg, o.at, otop - archH, fixed, 0, 0, 0, 1); else b.geo('trim', rg, fixed, otop - archH, o.at, 0, Math.PI / 2, 0, 1);
        rg.dispose();
      }
      for (const s of [-1, 1]) {
        const jp = o.at + s * (o.w / 2 + 0.08); const jh = o.h - archH;
        if (alongX) b.box('trim', jp, ob + jh / 2, fixed, 0.16, jh, T + 0.14); else b.box('trim', fixed, ob + jh / 2, jp, T + 0.14, jh, 0.16);
      }
      if (o.kind === 'window') {
        // vitrail + rebord
        const gm = c.W.mats.glass[(o.glass || 0) % c.W.mats.glass.length];
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), gm); pane.renderOrder = 2;
        if (alongX) pane.position.set(o.at, ob + o.h / 2, fixed); else { pane.position.set(fixed, ob + o.h / 2, o.at); pane.rotation.y = Math.PI / 2; }
        c.group.add(pane);
        if (alongX) b.box('trim', o.at, ob - 0.05, fixed + inward * 0.1, o.w + 0.3, 0.12, T + 0.25); else b.box('trim', fixed + inward * 0.1, ob - 0.05, o.at, T + 0.25, 0.12, o.w + 0.3);
        // meneaux
        if (o.w > 1.6) { if (alongX) b.box('trim', o.at, ob + (o.h - archH) / 2, fixed, 0.1, o.h - archH, 0.2); else b.box('trim', fixed, ob + (o.h - archH) / 2, o.at, 0.2, o.h - archH, 0.1); }
        if (alongX) W.col.add(o0, o1, ob, otop, fixed - T / 2, fixed + T / 2, { kind: 'window', seeThrough: true }); else W.col.add(fixed - T / 2, fixed + T / 2, ob, otop, o0, o1, { kind: 'window', seeThrough: true });
        if (o.shaft !== false) {
          const ry = alongX ? 0 : Math.PI / 2; const len = o.h * 1.6;
          const sx = alongX ? o.at : fixed + inward * len * 0.35, sz = alongX ? fixed + inward * len * 0.35 : o.at;
          Props.lightShaft(c, sx, ob + o.h / 2 - len * 0.25, sz, o.w * 0.9, len, ry, inward * (alongX ? 0.75 : -0.75));
        }
      }
      cur = o1;
    }
    piece(cur, a1, y, top);
  },
  cornice(c, d, side, yy) {
    const b = c.b; const alongX = side === 'n' || side === 's';
    const fixed = side === 'n' ? d.z0 + 0.1 : side === 's' ? d.z1 - 0.1 : side === 'w' ? d.x0 + 0.1 : d.x1 - 0.1;
    if (alongX) b.box('trim', (d.x0 + d.x1) / 2, yy, fixed, d.x1 - d.x0, 0.3, 0.25, 0, { noShadow: true });
    else b.box('trim', fixed, yy, (d.z0 + d.z1) / 2, 0.25, 0.3, d.z1 - d.z0, 0, { noShadow: true });
  },
  pilasters(c, d, ops, y, H) {
    const { b, W } = c; const step = d.pilasterStep || 4.5;
    for (const side of ['n', 's', 'w', 'e']) {
      if (d.noWalls && d.noWalls.includes(side)) continue;
      const alongX = side === 'n' || side === 's';
      const a0 = alongX ? d.x0 : d.z0, a1 = alongX ? d.x1 : d.z1; const L = a1 - a0; const n = Math.max(1, Math.round(L / step));
      const fixed = side === 'n' ? d.z0 + 0.12 : side === 's' ? d.z1 - 0.12 : side === 'w' ? d.x0 + 0.12 : d.x1 - 0.12;
      const sideOps = ops.filter(o => o.side === side);
      for (let i = 0; i <= n; i++) {
        const a = lerp(a0, a1, i / n); const pa = i === 0 ? a + 0.3 : i === n ? a - 0.3 : a;
        if (sideOps.some(o => Math.abs(o.at - pa) < o.w / 2 + 0.6)) continue;
        if (alongX) { b.box('trim', pa, y + H / 2, fixed, 0.55, H, 0.26); W.col.add(pa - 0.28, pa + 0.28, y, y + H, fixed - 0.13, fixed + 0.13, { kind: 'wall' }); }
        else { b.box('trim', fixed, y + H / 2, pa, 0.26, H, 0.55); W.col.add(fixed - 0.13, fixed + 0.13, y, y + H, pa - 0.28, pa + 0.28, { kind: 'wall' }); }
      }
      // plinthe
      if (alongX) b.box('trim', (a0 + a1) / 2, y + 0.15, fixed - (side === 'n' ? 0.07 : -0.07), L, 0.3, 0.12, 0, { noShadow: true });
      else b.box('trim', fixed - (side === 'w' ? 0.07 : -0.07), y + 0.15, (a0 + a1) / 2, 0.12, 0.3, L, 0, { noShadow: true });
      if (d.ceil !== 'sky') { if (alongX) b.box('trim', (a0 + a1) / 2, y + H - 0.15, fixed, L, 0.3, 0.3, 0, { noShadow: true }); else b.box('trim', fixed, y + H - 0.15, (a0 + a1) / 2, 0.3, 0.3, L, 0, { noShadow: true }); }
    }
  },

  // ---------------- Escalier droit (marches pleines) ----------------
  stairs(c, x0, x1, z0, z1, y0, y1, dir, mat, opts) {
    // dir : 'n' (monte vers -z), 's' (+z), 'e' (+x), 'w' (-x)
    const { b, W } = c; mat = mat || 'trim'; const rise = y1 - y0; const n = Math.max(1, Math.round(rise / 0.25)); const h = rise / n;
    const alongZ = dir === 'n' || dir === 's'; const L = alongZ ? (z1 - z0) : (x1 - x0); const dd = L / n;
    const solids = [];
    for (let i = 0; i < n; i++) {
      const top = y0 + (i + 1) * h; const base = opts && opts.thin ? top - 0.3 : y0 - 0.01;
      let sx0, sx1, sz0, sz1;
      if (dir === 'n') { sz1 = z1 - i * dd; sz0 = sz1 - dd; sx0 = x0; sx1 = x1; }
      else if (dir === 's') { sz0 = z0 + i * dd; sz1 = sz0 + dd; sx0 = x0; sx1 = x1; }
      else if (dir === 'e') { sx0 = x0 + i * dd; sx1 = sx0 + dd; sz0 = z0; sz1 = z1; }
      else { sx1 = x1 - i * dd; sx0 = sx1 - dd; sz0 = z0; sz1 = z1; }
      if (!(opts && opts.noVisual)) b.box(mat, (sx0 + sx1) / 2, (base + top) / 2, (sz0 + sz1) / 2, sx1 - sx0, top - base, sz1 - sz0);
      if (!(opts && opts.noVisual)) { // nez de marche
        const nz = dir === 'n' ? sz1 : dir === 's' ? sz0 : null, nx = dir === 'e' ? sx0 : dir === 'w' ? sx1 : null;
        if (nz !== null) b.box('trim', (sx0 + sx1) / 2, top - 0.03, nz, sx1 - sx0, 0.06, 0.06, 0, { noShadow: true });
        if (nx !== null) b.box('trim', nx, top - 0.03, (sz0 + sz1) / 2, 0.06, 0.06, sz1 - sz0, 0, { noShadow: true });
      }
      solids.push(W.col.add(sx0, sx1, base, top, sz0, sz1, { kind: 'step' }));
    }
    return solids;
  },
  // ---------------- Colimaçon ----------------
  spiral(c, cx, cz, rIn, rOut, y0, count, rise, a0, da, mat) {
    const { b, W } = c; mat = mat || 'trim'; const steps = [];
    const midR = (rIn + rOut) / 2, w = rOut - rIn;
    for (let i = 0; i < count; i++) {
      const a = a0 + i * da; const top = y0 + (i + 1) * rise;
      const ca = Math.cos(a), sa = Math.sin(a);
      const arcW = rOut * Math.abs(da) * 1.15;
      // visuel : marche rayonnante (largeur croissante vers l'extérieur approximée par 2 blocs)
      b.boxR(mat, cx + ca * midR, top - 0.14, cz + sa * midR, w, 0.28, arcW * 0.75, 0, -a, 0);
      b.boxR(mat, cx + ca * (rOut - w * 0.22), top - 0.14, cz + sa * (rOut - w * 0.22), w * 0.44, 0.28, arcW, 0, -a, 0);
      b.boxR('trim', cx + ca * midR, top - 0.4, cz + sa * midR, w, 0.25, arcW * 0.5, 0, -a, 0, { noShadow: true });
      // collisions : 3 petits volumes le long du rayon
      for (let k = 0; k < 3; k++) {
        const r = rIn + (k + 0.5) * w / 3; const px = cx + ca * r, pz = cz + sa * r; const hw = Math.max(0.3, r * Math.abs(da) * 0.62);
        steps.push(W.col.add(px - hw, px + hw, top - 0.32, top, pz - hw, pz + hw, { kind: 'step' }));
      }
    }
    // noyau central
    const H = count * rise + 0.6;
    b.cyl('trim', cx, y0 + H / 2, cz, rIn, rIn, H, 14);
    W.col.add(cx - rIn * 0.9, cx + rIn * 0.9, y0 - 1, y0 + H, cz - rIn * 0.9, cz + rIn * 0.9, { kind: 'column' });
    return steps;
  },
  // ---------------- Mur circulaire (tour) ----------------
  ringWall(c, cx, cz, r, y0, y1, gaps, mat, segs) {
    const { b, W } = c; segs = segs || 32; const T = WALL_T; mat = mat || 'stone';
    for (let i = 0; i < segs; i++) {
      const a = (i + 0.5) / segs * TAU; const da = TAU / segs;
      let gap = null; for (const g of gaps || []) { if (Math.abs(angleDiff(a, g.a)) < g.half) { gap = g; break; } }
      const rr = r + T / 2; const len = 2 * rr * Math.sin(da / 2) + 0.05;
      const px = cx + Math.cos(a) * rr, pz = cz + Math.sin(a) * rr;
      const p1x = cx + Math.cos(a - da / 2) * rr, p1z = cz + Math.sin(a - da / 2) * rr, p2x = cx + Math.cos(a + da / 2) * rr, p2z = cz + Math.sin(a + da / 2) * rr;
      const aabb = (yb, yt, extra) => W.col.add(Math.min(p1x, p2x) - T / 2, Math.max(p1x, p2x) + T / 2, yb, yt, Math.min(p1z, p2z) - T / 2, Math.max(p1z, p2z) + T / 2, Object.assign({ kind: 'wall' }, extra || {}));
      if (!gap) { b.boxR(mat, px, (y0 + y1) / 2, pz, T, y1 - y0, len, 0, -a, 0); aabb(y0, y1); }
      else {
        const gb = gap.bottom || y0, gt = gap.top;
        if (gb > y0) { b.boxR(mat, px, (y0 + gb) / 2, pz, T, gb - y0, len, 0, -a, 0); aabb(y0, gb); }
        if (gt < y1) { b.boxR(mat, px, (gt + y1) / 2, pz, T, y1 - gt, len, 0, -a, 0); aabb(gt, y1); }
        if (gap.window) { const gm = W.mats.glass[1]; const pane = new THREE.Mesh(new THREE.PlaneGeometry(len, gt - gb), gm); pane.position.set(px, (gb + gt) / 2, pz); pane.rotation.y = -a + Math.PI / 2; c.group.add(pane); aabb(gb, gt, { kind: 'window', seeThrough: true }); }
      }
    }
  },

  // ---------------- Porte à vantail (pivot animé) ----------------
  door(c, x, y, z, w, h, ry, opts) {
    opts = opts || {};
    const W = c.W; const pivot = new THREE.Group(); pivot.position.set(x - Math.cos(ry) * w / 2, y, z + Math.sin(ry) * w / 2); pivot.rotation.y = ry;
    const leaf = new THREE.Group(); pivot.add(leaf);
    const archH = Math.min(w * 0.55, h * 0.5);
    const mk = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; leaf.add(m); return m; };
    if (opts.bars) {
      for (let i = 0; i <= Math.floor(w / 0.18); i++) mk(new THREE.CylinderGeometry(0.025, 0.025, h - archH * 0.4, 6), W.mats.iron, 0.09 + i * 0.18, (h - archH * 0.4) / 2, 0);
      for (const yy of [0.3, h * 0.5, h - archH * 0.5]) mk(new THREE.BoxGeometry(w, 0.06, 0.05), W.mats.iron, w / 2, yy, 0);
    } else {
      const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(w, 0); s.lineTo(w, h - archH);
      const pts = pointedArchPts(w, archH, 8); for (let i = pts.length - 1; i >= 0; i--) s.lineTo(pts[i][0] + w / 2, pts[i][1] + h - archH);
      s.lineTo(0, 0);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }); g.translate(0, 0, -0.06);
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5);
      mk(g, opts.mat || W.mats.wood, 0, 0, 0);
      for (const yy of [0.5, h * 0.45, h - archH - 0.1]) { mk(new THREE.BoxGeometry(w * 0.96, 0.08, 0.16), W.mats.iron, w / 2, yy, 0); }
      for (let k = 0; k < 6; k++) mk(new THREE.SphereGeometry(0.03, 6, 4), W.mats.iron, 0.2 + k * (w - 0.4) / 5, h * 0.45, 0.09);
      mk(new THREE.TorusGeometry(0.09, 0.015, 6, 12), W.mats.iron, w - 0.25, h * 0.42, 0.1);
    }
    c.group.add(pivot);
    const cs = Math.cos(ry), sn = Math.sin(ry);
    const solid = W.col.add(x - Math.abs(cs) * w / 2 - Math.abs(sn) * 0.15, x + Math.abs(cs) * w / 2 + Math.abs(sn) * 0.15, y, y + h, z - Math.abs(sn) * w / 2 - Math.abs(cs) * 0.15, z + Math.abs(sn) * w / 2 + Math.abs(cs) * 0.15, { kind: 'door', smoke: !!opts.bars, seeThrough: !!opts.bars });
    const d = { id: opts.id, pivot, leaf, solid, open: false, locked: !!opts.locked, lockMsg: opts.lockMsg || 'La porte est verrouillée.', ry, openAngle: opts.openAngle || -1.7, zone: c.zone };
    d.setOpen = (v, game, instant) => {
      if (d.open === v) return; d.open = v; solid.enabled = !v;
      const from = pivot.rotation.y, to = ry + (v ? d.openAngle : 0);
      if (instant) pivot.rotation.y = to; else W.animate(1.1, (t) => { pivot.rotation.y = lerp(from, to, t); });
      if (game && game.audio) game.audio.door(v);
    };
    W.doors.push(d);
    if (!opts.noInteract) {
      W.addInteract({ id: 'door:' + (opts.id || W.doors.length), pos: new THREE.Vector3(x, y + 1.2, z), r: 2.2, zone: c.zone,
        prompt: () => d.open ? 'Fermer la porte' : (d.locked ? 'Porte verrouillée' : 'Ouvrir la porte'),
        use: (game) => { if (d.locked) { game.ui.toast(typeof d.lockMsg === 'function' ? d.lockMsg() : d.lockMsg); game.audio && game.audio.locked(); return; } d.setOpen(!d.open, game); },
        enabled: () => !opts.hidden || d.revealed });
    }
    if (opts.id) W.named[opts.id] = d;
    return d;
  },
};
