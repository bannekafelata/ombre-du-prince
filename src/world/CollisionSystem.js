// ============================================================================
// Collisions : volumes AABB + hachage spatial. Le déplacement du personnage
// reprend l'algorithme de Player.collide() de Harbor Skirmish (marche sur les
// marches, poussée latérale, plafonds), étendu aux étages et au vol en fumée.
// ============================================================================
'use strict';

class CollisionSystem {
  constructor() { this.solids = []; this.cell = 4; this.grid = new Map(); this._stamp = 0; this._q = []; }
  add(minX, maxX, bottom, top, minZ, maxZ, extra) {
    const s = Object.assign({ minX, maxX, minZ, maxZ, bottom, top, enabled: true, smoke: false, kind: 'wall', _m: 0 }, extra || {});
    this.solids.push(s); this._insert(s); return s;
  }
  box(cx, cy, cz, w, h, d, extra) { return this.add(cx - w / 2, cx + w / 2, cy - h / 2, cy + h / 2, cz - d / 2, cz + d / 2, extra); }
  _key(i, j) { return i * 73856093 ^ j * 19349663; }
  _insert(s) {
    const c = this.cell;
    const i0 = Math.floor(s.minX / c), i1 = Math.floor(s.maxX / c), j0 = Math.floor(s.minZ / c), j1 = Math.floor(s.maxZ / c);
    s._cells = [];
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = this._key(i, j); let a = this.grid.get(k); if (!a) { a = []; this.grid.set(k, a); } a.push(s); s._cells.push(k);
    }
  }
  remove(s) { for (const k of s._cells || []) { const a = this.grid.get(k); if (a) { const i = a.indexOf(s); if (i >= 0) a.splice(i, 1); } } const i = this.solids.indexOf(s); if (i >= 0) this.solids.splice(i, 1); }
  move(s, dx, dy, dz) { this.remove(s); s.minX += dx; s.maxX += dx; s.minZ += dz; s.maxZ += dz; s.bottom += dy; s.top += dy; this.solids.push(s); this._insert(s); }
  query(minX, maxX, minZ, maxZ) {
    const c = this.cell, out = this._q; out.length = 0; const st = ++this._stamp;
    const i0 = Math.floor(minX / c), i1 = Math.floor(maxX / c), j0 = Math.floor(minZ / c), j1 = Math.floor(maxZ / c);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const a = this.grid.get(this._key(i, j)); if (!a) continue;
      for (const s of a) { if (s._m !== st) { s._m = st; out.push(s); } }
    }
    return out;
  }
  // Déplacement d'une capsule verticale (pieds en pos) ; renvoie true si au sol.
  moveBody(pos, vel, dt, r, H, opts) {
    const stepH = opts.step || 0.45; const smoke = !!opts.smoke;
    const speed = Math.hypot(vel.x, vel.y, vel.z);
    const sub = Math.max(1, Math.ceil(speed * dt / 0.2));
    const sdt = dt / sub; let grounded = false; let hitWall = false;
    for (let k = 0; k < sub; k++) {
      const prevY = pos.y;
      pos.x += vel.x * sdt; pos.y += vel.y * sdt; pos.z += vel.z * sdt;
      const list = this.query(pos.x - r - 0.1, pos.x + r + 0.1, pos.z - r - 0.1, pos.z + r + 0.1);
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (!s.enabled || (smoke && s.smoke) || s.noBody) continue;
        if (pos.x + r <= s.minX || pos.x - r >= s.maxX || pos.z + r <= s.minZ || pos.z - r >= s.maxZ) continue;
        const top = s.top;
        if (pos.y >= top || pos.y + H <= s.bottom) continue;
        if (prevY >= top - 0.02 || (top - pos.y <= stepH && vel.y <= 0.5 && prevY >= s.bottom - 0.05 && !s.noStep)) {
          pos.y = top; if (vel.y < 0) vel.y = 0; grounded = true; continue;
        }
        if (prevY + H <= s.bottom + 0.05) { pos.y = s.bottom - H - 0.001; if (vel.y > 0) vel.y = 0; continue; }
        const px1 = (s.maxX + r) - pos.x, px2 = pos.x - (s.minX - r), pz1 = (s.maxZ + r) - pos.z, pz2 = pos.z - (s.minZ - r);
        const m = Math.min(px1, px2, pz1, pz2); hitWall = true;
        if (m === px1) { pos.x = s.maxX + r; if (vel.x < 0) vel.x = 0; }
        else if (m === px2) { pos.x = s.minX - r; if (vel.x > 0) vel.x = 0; }
        else if (m === pz1) { pos.z = s.maxZ + r; if (vel.z < 0) vel.z = 0; }
        else { pos.z = s.minZ - r; if (vel.z > 0) vel.z = 0; }
      }
    }
    return { grounded, hitWall };
  }
  // Hauteur du sol sous un point (pour l'accrochage en descente d'escalier)
  supportBelow(x, y, z, r, maxDrop) {
    let best = -Infinity;
    const list = this.query(x - r, x + r, z - r, z + r);
    for (const s of list) {
      if (!s.enabled || s.noBody) continue;
      if (x + r <= s.minX || x - r >= s.maxX || z + r <= s.minZ || z - r >= s.maxZ) continue;
      if (s.top <= y + 0.001 && s.top >= y - maxDrop && s.top > best) best = s.top;
    }
    return best;
  }
  // Rayon contre les volumes. filter(s) facultatif.
  raycast(ox, oy, oz, dx, dy, dz, maxT, filter) {
    const ex = ox + dx * maxT, ez = oz + dz * maxT;
    let list;
    if (maxT < 80) list = this.query(Math.min(ox, ex), Math.max(ox, ex), Math.min(oz, ez), Math.max(oz, ez)).slice();
    else list = this.solids;
    let best = maxT, hit = null;
    for (const s of list) {
      if (!s.enabled) continue; if (filter && !filter(s)) continue;
      const t = rayAABB(ox, oy, oz, dx, dy, dz, s, best);
      if (t < best) { best = t; hit = s; }
    }
    return hit ? { t: best, solid: hit } : null;
  }
  lineOfSight(a, b, filter) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; const L = Math.hypot(dx, dy, dz); if (L < 1e-4) return true;
    const h = this.raycast(a.x, a.y, a.z, dx / L, dy / L, dz / L, L, filter || (s => !s.seeThrough));
    return !h;
  }
}

// Rayon / AABB (méthode des dalles), repris de Harbor Skirmish.
function rayAABB(ox, oy, oz, dx, dy, dz, s, maxT) {
  let tmin = 0, tmax = maxT;
  const inv = (o, d, lo, hi) => {
    if (Math.abs(d) < 1e-9) { return !(o < lo || o > hi); }
    let t1 = (lo - o) / d, t2 = (hi - o) / d;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2;
    return tmin <= tmax;
  };
  if (!inv(ox, dx, s.minX, s.maxX)) return Infinity;
  if (!inv(oy, dy, s.bottom, s.top)) return Infinity;
  if (!inv(oz, dz, s.minZ, s.maxZ)) return Infinity;
  return tmin;
}
function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const lx = cx - ox, ly = cy - oy, lz = cz - oz;
  const tca = lx * dx + ly * dy + lz * dz;
  const d2 = lx * lx + ly * ly + lz * lz - tca * tca;
  if (d2 > r * r) return Infinity;
  const thc = Math.sqrt(r * r - d2); const t0 = tca - thc;
  if (t0 < 0) return tca + thc < 0 ? Infinity : 0;
  return t0;
}

// ---------------- Navigation par champ de flux (NavGrid de Harbor Skirmish) ----------------
// Adapté : une grille par salle (bornes + hauteur de sol) au lieu d'une île unique.
class NavGrid {
  constructor(col, x0, z0, x1, z1, floorY, cell) {
    this.x0 = x0; this.z0 = z0; this.cell = cell; this.floorY = floorY;
    this.nx = Math.ceil((x1 - x0) / cell); this.nz = Math.ceil((z1 - z0) / cell);
    this.blocked = new Uint8Array(this.nx * this.nz); this.dist = new Int16Array(this.nx * this.nz); this.queue = new Int32Array(this.nx * this.nz);
    this.rebuild(col);
  }
  rebuild(col) {
    const margin = 0.4;
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) {
      const x = this.x0 + (i + 0.5) * this.cell, z = this.z0 + (j + 0.5) * this.cell;
      let b = 0;
      const list = col.query(x - margin, x + margin, z - margin, z + margin);
      for (const s of list) {
        if (!s.enabled || s.noBody) continue;
        if (s.bottom > this.floorY + 1.6 || s.top < this.floorY + 0.5) continue;
        if (x > s.minX - margin && x < s.maxX + margin && z > s.minZ - margin && z < s.maxZ + margin) { b = 1; break; }
      }
      // sol présent ?
      if (!b) { const sup = col.supportBelow(x, this.floorY + 0.5, z, 0.05, 1.5); if (sup === -Infinity) b = 1; }
      this.blocked[j * this.nx + i] = b;
    }
  }
  inside(x, z) { return x >= this.x0 && z >= this.z0 && x < this.x0 + this.nx * this.cell && z < this.z0 + this.nz * this.cell; }
  cellOf(x, z) { const i = clamp(Math.floor((x - this.x0) / this.cell), 0, this.nx - 1), j = clamp(Math.floor((z - this.z0) / this.cell), 0, this.nz - 1); return j * this.nx + i; }
  isBlocked(x, z) { return this.blocked[this.cellOf(x, z)] === 1; }
  nearestFree(c) {
    if (!this.blocked[c]) return c;
    const i0 = c % this.nx, j0 = Math.floor(c / this.nx);
    for (let r = 1; r < 12; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
      const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) continue;
      if (!this.blocked[j * this.nx + i]) return j * this.nx + i;
    }
    return c;
  }
  compute(px, pz) {
    const start = this.nearestFree(this.cellOf(px, pz));
    if (start === this.lastCell) return; this.lastCell = start;
    const nx = this.nx, dist = this.dist, q = this.queue; dist.fill(32000);
    let head = 0, tail = 0; q[tail++] = start; dist[start] = 0;
    while (head < tail) {
      const c = q[head++]; const i = c % nx, j = (c - i) / nx, dc = dist[c];
      if (i > 0) { const k = c - 1; if (!this.blocked[k] && dist[k] > dc + 2) { dist[k] = dc + 2; q[tail++] = k; } }
      if (i < nx - 1) { const k = c + 1; if (!this.blocked[k] && dist[k] > dc + 2) { dist[k] = dc + 2; q[tail++] = k; } }
      if (j > 0) { const k = c - nx; if (!this.blocked[k] && dist[k] > dc + 2) { dist[k] = dc + 2; q[tail++] = k; } }
      if (j < this.nz - 1) { const k = c + nx; if (!this.blocked[k] && dist[k] > dc + 2) { dist[k] = dc + 2; q[tail++] = k; } }
    }
  }
  flowDir(x, z, out) {
    const c = this.cellOf(x, z), nx = this.nx, i0 = c % nx, j0 = Math.floor(c / nx);
    let best = this.dist[c], bi = i0, bj = j0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= nx || j >= this.nz) continue;
      const k = j * nx + i; if (this.blocked[k]) continue;
      if (di && dj && (this.blocked[j0 * nx + i] || this.blocked[j * nx + i0])) continue;
      const dd = this.dist[k] + (di && dj ? 1 : 0);
      if (dd < best) { best = dd; bi = i; bj = j; }
    }
    if (bi === i0 && bj === j0) { out.x = 0; out.y = 0; return false; }
    const tx = this.x0 + (bi + 0.5) * this.cell, tz = this.z0 + (bj + 0.5) * this.cell;
    const dx = tx - x, dz = tz - z, l = Math.hypot(dx, dz) || 1; out.x = dx / l; out.y = dz / l;
    return true;
  }
  randomFree(rng) { for (let k = 0; k < 40; k++) { const c = Math.floor(rng() * this.blocked.length); if (!this.blocked[c]) { const i = c % this.nx, j = Math.floor(c / this.nx); return { x: this.x0 + (i + 0.5) * this.cell, z: this.z0 + (j + 0.5) * this.cell }; } } return null; }
}
