// ============================================================================
// Textures procédurales originales (albédo, normal map, rugosité, occlusion).
// Tout est généré au chargement : aucune ressource externe, aucun fichier manquant.
// ============================================================================
'use strict';

const TexGen = {
  size: 512,
  cache: {},

  canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; },

  // Bruit de valeur pavable (wrap) + fbm
  noise(size, cells, seed) {
    const rng = makeRng(seed);
    const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = rng();
    const out = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      const fy = y / size * cells, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
      const y1 = (y0 + 1) % cells;
      for (let x = 0; x < size; x++) {
        const fx = x / size * cells, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx);
        const x1 = (x0 + 1) % cells;
        const a = g[y0 * cells + x0], b = g[y0 * cells + x1], c = g[y1 * cells + x0], d = g[y1 * cells + x1];
        out[y * size + x] = (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
      }
    }
    return out;
  },
  fbm(size, base, oct, seed) {
    const out = new Float32Array(size * size); let amp = 1, tot = 0, cells = base;
    for (let o = 0; o < oct; o++) {
      const n = this.noise(size, cells, seed + o * 101);
      for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
      tot += amp; amp *= 0.5; cells *= 2;
    }
    for (let i = 0; i < out.length; i++) out[i] /= tot;
    return out;
  },
  heightToNormal(h, size, strength) {
    const c = this.canvas(size), ctx = c.getContext('2d'), img = ctx.createImageData(size, size), d = img.data;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const xl = (x - 1 + size) % size, xr = (x + 1) % size, yu = (y - 1 + size) % size, yd = (y + 1) % size;
      const dx = (h[y * size + xr] - h[y * size + xl]) * strength;
      const dy = (h[yd * size + x] - h[yu * size + x]) * strength;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return c;
  },
  grayCanvas(v, size, fn) {
    const c = this.canvas(size), ctx = c.getContext('2d'), img = ctx.createImageData(size, size), d = img.data;
    for (let i = 0; i < size * size; i++) { const g = clamp(fn(v[i], i), 0, 1) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = g; d[i * 4 + 3] = 255; }
    ctx.putImageData(img, 0, 0); return c;
  },
  colorCanvas(size, fn) {
    const c = this.canvas(size), ctx = c.getContext('2d'), img = ctx.createImageData(size, size), d = img.data;
    const col = [0, 0, 0];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = y * size + x; fn(x, y, i, col);
      d[i * 4] = clamp(col[0], 0, 1) * 255; d[i * 4 + 1] = clamp(col[1], 0, 1) * 255; d[i * 4 + 2] = clamp(col[2], 0, 1) * 255; d[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return c;
  },
  tex(canvas, srgb, repeat) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = repeat === false ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    t.anisotropy = TexGen.anisotropy || 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    return t;
  },

  // ---- Maçonnerie (blocs de pierre irréguliers en appareil réglé) ----
  masonry(seed, opts) {
    const S = this.size, rng = makeRng(seed);
    const rows = opts.rows || 6, base = opts.base, mortar = opts.mortar || 0.018;
    const h = new Float32Array(S * S), cid = new Float32Array(S * S), ao = new Float32Array(S * S);
    const n1 = this.fbm(S, 8, 5, seed + 1), n2 = this.fbm(S, 32, 3, seed + 2);
    const rowH = 1 / rows;
    const rowsDef = [];
    for (let r = 0; r < rows; r++) {
      const blocks = []; let x = rng() * 0.3; const cnt = opts.cols || 3;
      const widths = []; let tot = 0; for (let k = 0; k < cnt; k++) { const w = 0.7 + rng() * 0.6; widths.push(w); tot += w; }
      for (let k = 0; k < cnt; k++) { const w = widths[k] / tot; blocks.push({ x0: x, x1: x + w, tone: rng(), bev: 0.5 + rng() * 0.5 }); x += w; }
      rowsDef.push(blocks);
    }
    for (let y = 0; y < S; y++) {
      const v = y / S, r = Math.floor(v / rowH), lv = (v - r * rowH) / rowH;
      const blocks = rowsDef[r];
      for (let x = 0; x < S; x++) {
        const u = x / S; let b = null, lu = 0;
        for (const bl of blocks) { let uu = u; if (uu < bl.x0) uu += 1; if (uu >= bl.x0 && uu < bl.x1) { b = bl; lu = (uu - bl.x0) / (bl.x1 - bl.x0); break; } }
        if (!b) { b = blocks[0]; lu = 0; }
        const i = y * S + x;
        const bw = (b.x1 - b.x0);
        const ex = Math.min(lu, 1 - lu) * bw, ey = Math.min(lv, 1 - lv) * rowH;
        const e = Math.min(ex, ey);
        const nn = n1[i], fine = n2[i];
        let height;
        if (e < mortar + (nn - 0.5) * 0.008) { height = 0.12 + fine * 0.05; cid[i] = -1; }
        else { const bevel = smoothstep(mortar, mortar + 0.03 * b.bev, e); height = 0.45 + bevel * 0.4 + (nn - 0.5) * 0.25 + fine * 0.08; cid[i] = b.tone; }
        h[i] = height;
        ao[i] = smoothstep(0.0, mortar * 2.5, e);
      }
    }
    const nrm = this.heightToNormal(h, S, opts.normalStrength || 6);
    const col = this.colorCanvas(S, (x, y, i, c) => {
      const t = cid[i];
      if (t < 0) { const m = opts.mortarColor; c[0] = m[0] * (0.8 + n2[i] * 0.3); c[1] = m[1] * (0.8 + n2[i] * 0.3); c[2] = m[2] * (0.8 + n2[i] * 0.3); return; }
      const k = 0.72 + t * 0.4 + (n1[i] - 0.5) * 0.35 + (n2[i] - 0.5) * 0.2;
      const shade = 0.55 + 0.45 * ao[i];
      c[0] = base[0] * k * shade; c[1] = base[1] * k * shade; c[2] = base[2] * k * shade;
      if (opts.moss) { const m = smoothstep(0.6, 0.78, n1[i] + (1 - v(y)) * 0.15); c[0] = lerp(c[0], 0.08, m * 0.6); c[1] = lerp(c[1], 0.17, m * 0.6); c[2] = lerp(c[2], 0.1, m * 0.6); }
    });
    function v(y) { return y / S; }
    const rough = this.grayCanvas(h, S, (hv, i) => cid[i] < 0 ? 0.97 : 0.72 + (1 - hv) * 0.25 - (opts.wet ? n1[i] * 0.35 : 0));
    const aoC = this.grayCanvas(ao, S, (a) => 0.35 + a * 0.65);
    return { map: this.tex(col, true), normalMap: this.tex(nrm), roughnessMap: this.tex(rough), aoMap: this.tex(aoC) };
  },

  // ---- Dalles de sol ----
  flagstones(seed, base, opts = {}) {
    const S = this.size, rng = makeRng(seed);
    const h = new Float32Array(S * S), tone = new Float32Array(S * S), ao = new Float32Array(S * S);
    const n1 = this.fbm(S, 6, 5, seed + 3), n2 = this.fbm(S, 40, 3, seed + 4);
    const cols = 4, rows = 4; const cut = [];
    for (let r = 0; r < rows; r++) { const off = (r % 2) * 0.5; cut.push(off + rng() * 0.08); }
    const tones = []; for (let k = 0; k < 64; k++) tones.push(rng());
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const fy = y / S * rows, r = Math.floor(fy), ly = fy - r;
      const fx = (x / S * cols + cut[r]) % cols, c = Math.floor(fx), lx = fx - c;
      const e = Math.min(lx, 1 - lx, ly, 1 - ly) / cols;
      const gap = 0.006 + (n1[i] - 0.5) * 0.004;
      const t = tones[(r * cols + c) % 64];
      if (e < gap) { h[i] = 0.1; tone[i] = -1; }
      else { h[i] = 0.5 + smoothstep(gap, gap + 0.02, e) * 0.3 + (n1[i] - 0.5) * 0.3 + n2[i] * 0.08; tone[i] = t; }
      ao[i] = smoothstep(0, gap * 3, e);
    }
    const nrm = this.heightToNormal(h, S, 5);
    const col = this.colorCanvas(S, (x, y, i, c) => {
      if (tone[i] < 0) { c[0] = base[0] * 0.35; c[1] = base[1] * 0.35; c[2] = base[2] * 0.35; return; }
      const k = (0.75 + tone[i] * 0.35 + (n1[i] - 0.5) * 0.4 + (n2[i] - 0.5) * 0.15) * (0.6 + 0.4 * ao[i]);
      c[0] = base[0] * k; c[1] = base[1] * k; c[2] = base[2] * k;
    });
    const rough = this.grayCanvas(h, S, (hv, i) => tone[i] < 0 ? 1 : clamp(0.55 + n2[i] * 0.3 - (opts.polish || 0), 0.15, 1));
    const aoC = this.grayCanvas(ao, S, (a) => 0.4 + a * 0.6);
    return { map: this.tex(col, true), normalMap: this.tex(nrm), roughnessMap: this.tex(rough), aoMap: this.tex(aoC) };
  },

  // ---- Bois (planches) ----
  wood(seed, base, planks) {
    const S = this.size, rng = makeRng(seed);
    const n1 = this.fbm(S, 4, 4, seed + 5), h = new Float32Array(S * S), tone = new Float32Array(S * S);
    const offs = []; for (let k = 0; k < planks; k++) offs.push({ t: rng(), o: rng() });
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x; const fx = x / S * planks, p = Math.floor(fx), lx = fx - p;
      const pl = offs[p];
      const grain = Math.sin((y / S * 40 + n1[i] * 8 + pl.o * 10) * 1.0 + Math.sin(x / S * 9 + pl.o * 6) * 2) * 0.5 + 0.5;
      const edge = Math.min(lx, 1 - lx);
      h[i] = edge < 0.03 ? 0.1 : 0.5 + grain * 0.15;
      tone[i] = edge < 0.03 ? -1 : (pl.t * 0.3 + grain * 0.35 + n1[i] * 0.3);
    }
    const nrm = this.heightToNormal(h, S, 3);
    const col = this.colorCanvas(S, (x, y, i, c) => {
      const t = tone[i]; if (t < 0) { c[0] = base[0] * 0.3; c[1] = base[1] * 0.3; c[2] = base[2] * 0.3; return; }
      const k = 0.65 + t * 0.6; c[0] = base[0] * k; c[1] = base[1] * k; c[2] = base[2] * k;
    });
    const rough = this.grayCanvas(h, S, (hv, i) => tone[i] < 0 ? 1 : 0.5 + n1[i] * 0.3);
    return { map: this.tex(col, true), normalMap: this.tex(nrm), roughnessMap: this.tex(rough) };
  },

  // ---- Métal / fer forgé ----
  metal(seed, base, roughBase) {
    const S = 256, n1 = this.fbm(S, 8, 5, seed), n2 = this.fbm(S, 64, 2, seed + 9);
    const col = this.colorCanvas(S, (x, y, i, c) => { const k = 0.75 + n1[i] * 0.4 - n2[i] * 0.1; c[0] = base[0] * k; c[1] = base[1] * k; c[2] = base[2] * k; });
    const rough = this.grayCanvas(n1, S, (v, i) => roughBase + (v - 0.5) * 0.3 + n2[i] * 0.1);
    const nrm = this.heightToNormal(n2, S, 1.2);
    return { map: this.tex(col, true), roughnessMap: this.tex(rough), normalMap: this.tex(nrm) };
  },

  // ---- Étoffe (tapisseries, bannières, nappes) ----
  fabric(seed, base, accent, pattern) {
    const S = 256, n = this.fbm(S, 8, 3, seed);
    const col = this.colorCanvas(S, (x, y, i, c) => {
      const weave = ((x + y) % 4 < 2 ? 0.92 : 1.05) * (0.85 + n[i] * 0.25);
      let a = 0;
      if (pattern === 'banner') { const u = x / S, v = y / S; const border = (u < 0.08 || u > 0.92 || v < 0.05) ? 1 : 0; const diamond = Math.abs(u - 0.5) + Math.abs(v - 0.55) < 0.22 && Math.abs(u - 0.5) + Math.abs(v - 0.55) > 0.17 ? 1 : 0; a = Math.max(border, diamond); }
      else if (pattern === 'tapestry') { const u = x / S, v = y / S; const f = Math.sin(u * 30) * Math.sin(v * 30) > 0.6 ? 1 : 0; const br = (u < 0.05 || u > 0.95 || v < 0.04 || v > 0.96) ? 1 : 0; a = Math.max(f * 0.6, br); }
      const cc = a > 0 ? accent : base;
      c[0] = cc[0] * weave; c[1] = cc[1] * weave; c[2] = cc[2] * weave;
    });
    return { map: this.tex(col, true) };
  },

  // ---- Dos de livres pour les étagères ----
  books(seed) {
    const S = this.size, c = this.canvas(S), ctx = c.getContext('2d'), rng = makeRng(seed);
    ctx.fillStyle = '#120c08'; ctx.fillRect(0, 0, S, S);
    const shelves = 4, sh = S / shelves;
    const hues = [[0.32, 0.08, 0.06], [0.1, 0.2, 0.13], [0.12, 0.1, 0.25], [0.35, 0.25, 0.12], [0.2, 0.06, 0.12], [0.08, 0.08, 0.08], [0.28, 0.2, 0.08], [0.1, 0.22, 0.2]];
    for (let s = 0; s < shelves; s++) {
      let x = 2; const y1 = (s + 1) * sh - 6;
      ctx.fillStyle = '#2a1a10'; ctx.fillRect(0, y1, S, 6);
      while (x < S - 4) {
        const w = 6 + rng() * 14, hh = sh * (0.55 + rng() * 0.38); const h0 = hues[Math.floor(rng() * hues.length)];
        const k = 0.6 + rng() * 0.6;
        const grd = ctx.createLinearGradient(x, 0, x + w, 0);
        const cs = (m) => `rgb(${Math.round(h0[0] * k * m * 255)},${Math.round(h0[1] * k * m * 255)},${Math.round(h0[2] * k * m * 255)})`;
        grd.addColorStop(0, cs(0.55)); grd.addColorStop(0.35, cs(1.1)); grd.addColorStop(1, cs(0.5));
        ctx.fillStyle = grd;
        if (rng() < 0.08) { ctx.save(); ctx.translate(x, y1); ctx.rotate(-0.25); ctx.fillRect(0, -hh, w, hh); ctx.restore(); x += w + 8; continue; }
        ctx.fillRect(x, y1 - hh, w, hh);
        ctx.fillStyle = 'rgba(217,164,65,0.55)';
        const bands = 1 + Math.floor(rng() * 3); for (let b = 0; b < bands; b++) ctx.fillRect(x + 1, y1 - hh + 6 + b * 7 + rng() * 3, w - 2, 1.5);
        if (rng() < 0.5) { ctx.fillStyle = 'rgba(213,198,164,0.35)'; ctx.fillRect(x + w * 0.3, y1 - hh * 0.6, w * 0.4, hh * 0.15); }
        x += w + (rng() < 0.1 ? 3 : 0.6);
      }
    }
    const t = this.tex(c, true);
    const n = this.heightToNormal(this.fbm(S, 64, 1, seed), S, 0.6);
    return { map: t, normalMap: this.tex(n) };
  },

  // ---- Vitrail ----
  stainedGlass(seed, hueSet) {
    const S = 256, c = this.canvas(S, S * 2), ctx = c.getContext('2d'), rng = makeRng(seed);
    const W = S, H = S * 2;
    ctx.fillStyle = '#05070a'; ctx.fillRect(0, 0, W, H);
    const pts = []; for (let k = 0; k < 34; k++) pts.push([rng() * W, rng() * H, hueSet[Math.floor(rng() * hueSet.length)]]);
    const img = ctx.getImageData(0, 0, W, H), d = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let b1 = 1e9, b2 = 1e9, bi = 0;
      for (let k = 0; k < pts.length; k++) { const dx = x - pts[k][0], dy = y - pts[k][1]; const dd = dx * dx + dy * dy; if (dd < b1) { b2 = b1; b1 = dd; bi = k; } else if (dd < b2) b2 = dd; }
      const edge = Math.sqrt(b2) - Math.sqrt(b1);
      const i = (y * W + x) * 4; const col = pts[bi][2];
      const lead = edge < 3 ? 0 : 1; const glow = 0.75 + 0.25 * Math.sin(x * 0.11 + y * 0.07);
      d[i] = col[0] * 255 * lead * glow; d[i + 1] = col[1] * 255 * lead * glow; d[i + 2] = col[2] * 255 * lead * glow; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    // centre : motif de serpent stylisé (Serpentard)
    ctx.strokeStyle = 'rgba(0,0,0,1)'; ctx.lineWidth = 5; ctx.beginPath();
    for (let k = 0; k <= 40; k++) { const t = k / 40; const x = W / 2 + Math.sin(t * Math.PI * 3) * W * 0.18; const y = H * 0.2 + t * H * 0.6; if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    ctx.stroke();
    ctx.lineWidth = 8; ctx.strokeRect(4, 4, W - 8, H - 8);
    return this.tex(c, true, false);
  },

  // ---- Tableaux enchantés (portraits originaux peints procéduralement) ----
  portrait(seed) {
    const W = 256, H = 320, c = this.canvas(W, H), ctx = c.getContext('2d'), rng = makeRng(seed);
    const bgH = rng();
    const g = ctx.createRadialGradient(W * 0.5, H * 0.35, 10, W * 0.5, H * 0.5, H * 0.7);
    g.addColorStop(0, `hsl(${bgH * 360},25%,${18 + rng() * 10}%)`); g.addColorStop(1, '#050505');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // buste
    const robe = `hsl(${rng() * 360},${30 + rng() * 30}%,${12 + rng() * 14}%)`;
    ctx.fillStyle = robe; ctx.beginPath(); ctx.moveTo(W * 0.1, H); ctx.quadraticCurveTo(W * 0.15, H * 0.62, W * 0.5, H * 0.58); ctx.quadraticCurveTo(W * 0.85, H * 0.62, W * 0.9, H); ctx.fill();
    // col
    ctx.fillStyle = rng() < 0.5 ? '#d8d0bd' : '#a89060'; ctx.beginPath(); ctx.moveTo(W * 0.38, H * 0.6); ctx.lineTo(W * 0.5, H * 0.7); ctx.lineTo(W * 0.62, H * 0.6); ctx.fill();
    // tête
    const skin = `hsl(${25 + rng() * 10},${30 + rng() * 15}%,${55 + rng() * 15}%)`;
    ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.4, W * 0.13, H * 0.13, 0, 0, TAU); ctx.fill();
    // cheveux / coiffe
    const hair = ['#1a1410', '#5a3a1a', '#c8c0b0', '#7a2a10', '#2a2a2a'][Math.floor(rng() * 5)];
    ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.32, W * 0.15, H * 0.08, 0, Math.PI, TAU); ctx.fill();
    if (rng() < 0.5) { ctx.beginPath(); ctx.moveTo(W * 0.36, H * 0.46); ctx.quadraticCurveTo(W * 0.5, H * 0.66, W * 0.64, H * 0.46); ctx.quadraticCurveTo(W * 0.5, H * 0.55, W * 0.36, H * 0.46); ctx.fill(); }
    if (rng() < 0.4) { ctx.fillStyle = robe; ctx.beginPath(); ctx.moveTo(W * 0.32, H * 0.3); ctx.lineTo(W * 0.5, H * 0.05); ctx.lineTo(W * 0.68, H * 0.3); ctx.fill(); }
    // yeux
    ctx.fillStyle = '#100c08'; ctx.fillRect(W * 0.44, H * 0.39, 6, 3); ctx.fillRect(W * 0.54, H * 0.39, 6, 3);
    // vernis craquelé
    const n = this.fbm(64, 8, 2, seed);
    ctx.globalAlpha = 0.12; for (let k = 0; k < 400; k++) { ctx.fillStyle = rng() < 0.5 ? '#000' : '#d9a441'; ctx.fillRect(rng() * W, rng() * H, 1 + n[k % 4096] * 2, 1); }
    ctx.globalAlpha = 1;
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.7)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    return this.tex(c, true, false);
  },

  // ---- Parchemin (UI et lettres) ----
  parchmentDataURL(w, h, seed) {
    const c = this.canvas(w, h), ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h), d = img.data;
    const n = this.noise(128, 8, seed), n2 = this.noise(128, 32, seed + 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4; const k = ((y % 128) * 128 + (x % 128));
      const e = Math.min(x, w - x, y, h - y) / Math.min(w, h);
      const v = 0.82 + n[k] * 0.18 + n2[k] * 0.06 - (1 - smoothstep(0, 0.12, e)) * 0.35;
      d[i] = 213 * v; d[i + 1] = 198 * v; d[i + 2] = 164 * v * 0.95; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL('image/jpeg', 0.85);
  },
};

// Bibliothèque de matériaux PBR partagés.
const Materials = {
  all: {},
  async build(quality, onProgress) {
    TexGen.size = quality === 'ultra' ? 1024 : quality === 'low' ? 256 : 512;
    const M = this.all;
    const steps = [];
    const add = (name, fn) => steps.push([name, fn]);
    add('Pierre du château', () => {
      const t = TexGen.masonry(11, { rows: 7, cols: 3, base: [0.40, 0.385, 0.36], mortarColor: [0.18, 0.17, 0.16], normalStrength: 7 });
      M.stone = new THREE.MeshStandardMaterial({ ...t, roughness: 1, metalness: 0, color: 0xffffff });
    });
    add('Pierre des cachots', () => {
      const t = TexGen.masonry(23, { rows: 6, cols: 2, base: [0.27, 0.30, 0.28], mortarColor: [0.08, 0.1, 0.09], moss: true, wet: true, normalStrength: 8 });
      M.dungeon = new THREE.MeshStandardMaterial({ ...t, roughness: 1, metalness: 0 });
    });
    add('Pierre claire sculptée', () => {
      const t = TexGen.masonry(37, { rows: 4, cols: 2, base: [0.52, 0.50, 0.46], mortarColor: [0.3, 0.28, 0.26], mortar: 0.01, normalStrength: 4 });
      M.trim = new THREE.MeshStandardMaterial({ ...t, roughness: 1, metalness: 0 });
    });
    add('Dalles', () => {
      const t = TexGen.flagstones(41, [0.33, 0.31, 0.29]);
      M.floor = new THREE.MeshStandardMaterial({ ...t, roughness: 1, metalness: 0 });
      const t2 = TexGen.flagstones(43, [0.2, 0.22, 0.21]);
      M.floorDungeon = new THREE.MeshStandardMaterial({ ...t2, roughness: 1, metalness: 0 });
      const t3 = TexGen.flagstones(47, [0.32, 0.30, 0.28], { polish: 0.35 });
      M.floorPolished = new THREE.MeshStandardMaterial({ ...t3, roughness: 0.8, metalness: 0.05 });
    });
    add('Bois ancien', () => {
      const t = TexGen.wood(51, [0.30, 0.18, 0.10], 6);
      M.wood = new THREE.MeshStandardMaterial({ ...t, roughness: 1, metalness: 0 });
      const t2 = TexGen.wood(53, [0.14, 0.085, 0.05], 4);
      M.woodDark = new THREE.MeshStandardMaterial({ ...t2, roughness: 1, metalness: 0 });
    });
    add('Métaux', () => {
      M.iron = new THREE.MeshStandardMaterial({ ...TexGen.metal(61, [0.18, 0.18, 0.19], 0.55), metalness: 0.9, roughness: 1 });
      M.gold = new THREE.MeshStandardMaterial({ ...TexGen.metal(63, [0.85, 0.62, 0.25], 0.35), metalness: 1, roughness: 1 });
      M.silver = new THREE.MeshStandardMaterial({ ...TexGen.metal(65, [0.66, 0.68, 0.71], 0.3), metalness: 1, roughness: 1 });
      M.brass = new THREE.MeshStandardMaterial({ ...TexGen.metal(67, [0.55, 0.42, 0.2], 0.4), metalness: 1, roughness: 1 });
      M.copper = new THREE.MeshStandardMaterial({ ...TexGen.metal(69, [0.5, 0.25, 0.15], 0.45), metalness: 1, roughness: 1 });
    });
    add('Étoffes et tapisseries', () => {
      const f = (seed, b, a, p) => new THREE.MeshStandardMaterial({ ...TexGen.fabric(seed, b, a, p), roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
      M.bannerGreen = f(71, [0.086, 0.24, 0.2], [0.66, 0.68, 0.7], 'banner');
      M.bannerRed = f(72, [0.42, 0.07, 0.06], [0.85, 0.64, 0.25], 'banner');
      M.bannerBlue = f(73, [0.08, 0.12, 0.3], [0.6, 0.45, 0.25], 'banner');
      M.bannerYellow = f(74, [0.55, 0.42, 0.08], [0.1, 0.1, 0.1], 'banner');
      M.tapestry = f(75, [0.24, 0.12, 0.08], [0.5, 0.38, 0.2], 'tapestry');
      M.tapestryGreen = f(76, [0.06, 0.16, 0.12], [0.45, 0.4, 0.25], 'tapestry');
      M.cloth = f(77, [0.25, 0.22, 0.18], [0.25, 0.22, 0.18], '');
      M.rug = f(78, [0.2, 0.05, 0.05], [0.45, 0.3, 0.12], 'tapestry');
    });
    add('Livres anciens', () => {
      const t = TexGen.books(81);
      M.books = new THREE.MeshStandardMaterial({ ...t, roughness: 0.9 });
      const t2 = TexGen.books(83);
      M.books2 = new THREE.MeshStandardMaterial({ ...t2, roughness: 0.9 });
    });
    add('Vitraux', () => {
      const sets = [
        [[0.1, 0.5, 0.3], [0.05, 0.3, 0.2], [0.6, 0.6, 0.65], [0.15, 0.25, 0.5], [0.7, 0.55, 0.2]],
        [[0.5, 0.1, 0.1], [0.7, 0.55, 0.2], [0.1, 0.2, 0.5], [0.2, 0.5, 0.3], [0.5, 0.4, 0.6]],
      ];
      M.glass = sets.map((s, i) => new THREE.MeshStandardMaterial({ map: TexGen.stainedGlass(91 + i, s), emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0.0, roughness: 0.3, transparent: true, opacity: 0.92, side: THREE.DoubleSide }));
      for (const g of M.glass) { g.emissiveMap = g.map; g.emissiveIntensity = 0.9; g.emissive.set(0x8aa0c0); }
    });
    add('Tableaux enchantés', () => {
      M.portraits = []; for (let i = 0; i < 12; i++) M.portraits.push(TexGen.portrait(101 + i * 7));
    });
    add('Matériaux divers', () => {
      M.wax = new THREE.MeshStandardMaterial({ color: 0xE8DCC0, roughness: 0.6, emissive: 0x3a2a10, emissiveIntensity: 0.4 });
      M.flame = new THREE.MeshBasicMaterial({ color: 0xFFC46B, toneMapped: false });
      M.flameGreen = new THREE.MeshBasicMaterial({ color: 0x6BFFA8, toneMapped: false });
      M.glow = new THREE.MeshBasicMaterial({ color: 0xFFDDAA, toneMapped: false });
      M.black = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.9 });
      M.marble = new THREE.MeshStandardMaterial({ color: 0x8e8a84, roughness: 0.35, metalness: 0, map: M.trim.map, normalMap: M.trim.normalMap });
      M.potionGlass = new THREE.MeshStandardMaterial({ color: 0x7FB89A, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.6, emissive: 0x0d3020, emissiveIntensity: 0.8 });
      M.potionGlass2 = new THREE.MeshStandardMaterial({ color: 0xA05AC8, roughness: 0.1, transparent: true, opacity: 0.6, emissive: 0x301040, emissiveIntensity: 0.8 });
      M.potionGlass3 = new THREE.MeshStandardMaterial({ color: 0xC89A3A, roughness: 0.1, transparent: true, opacity: 0.6, emissive: 0x302008, emissiveIntensity: 0.8 });
      M.parchment = new THREE.MeshStandardMaterial({ color: 0xD5C6A4, roughness: 0.95 });
      M.water = new THREE.MeshStandardMaterial({ color: 0x0b2a22, roughness: 0.05, metalness: 0.2, emissive: 0x062015, emissiveIntensity: 0.6 });
      M.rune = new THREE.MeshBasicMaterial({ color: 0x8FE3B5, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
      M.ward = new THREE.MeshBasicMaterial({ color: 0x8FB7FF, transparent: true, opacity: 0.65, toneMapped: false });
      M.cobweb = new THREE.MeshBasicMaterial({ color: 0xb0b0b0, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
      M.lightShaft = new THREE.MeshBasicMaterial({ color: 0x637D9D, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    });
    for (let i = 0; i < steps.length; i++) {
      onProgress && onProgress(i / steps.length, steps[i][0]);
      await nextFrame();
      steps[i][1]();
    }
    onProgress && onProgress(1, 'Matériaux prêts');
    return M;
  },
};
