// ============================================================================
// IA de combat : patrouille, détection (vue + bruit), alerte, renforts,
// combat à distance avec déplacements latéraux, recherche d'angle de tir via
// le champ de flux (NavGrid de Harbor Skirmish), esquive des projectiles,
// Protego, mêlée télégraphiée, recherche puis retour au poste.
// ============================================================================
'use strict';

class EnemyAI {
  constructor(a, cfg) {
    this.a = a; this.cfg = cfg;
    this.mode = 'patrol'; this.path = cfg.patrol || null; this.pi = 0; this.waitT = Math.random() * 2;
    this.spells = cfg.spells || ['jinx']; this.castCd = 1 + Math.random(); this.range = cfg.range || 12; this.melee = !!cfg.melee;
    this.speed = cfg.speed || 2.6; this.runSpeed = cfg.runSpeed || 4.2; this.sight = cfg.sight || 20; this.fov = cfg.fov || 1.1;
    this.strafeDir = Math.random() < 0.5 ? -1 : 1; this.strafeT = 0; this.lostT = 0; this.lastSeen = new THREE.Vector3(); this.alertT = 0;
    this.dodgeCd = 0; this.shieldChance = cfg.shieldChance || 0; this.dodgeChance = cfg.dodgeChance !== undefined ? cfg.dodgeChance : 0.35; this.shieldHold = 0;
    this.windup = 0; this.flow = { x: 0, y: 0 }; this.repathT = 0; this.reinforced = false; this.volley = 0; this.volleyT = 0;
    this._v = new THREE.Vector3(); this._w = new THREE.Vector3();
  }
  target() {
    const a = this.a, g = a.game;
    if (a.faction === 'ally') { // sous Imperium ou allié : attaque l'ennemi le plus proche
      let best = null, bd = 30; for (const o of g.actors) { if (o === a || !o.hostile) continue; const d = a.distTo(o.pos); if (d < bd) { bd = d; best = o; } } return best;
    }
    // ennemi : vise le joueur, ou un allié (Imperium) plus proche
    let best = g.player.dead ? null : g.playerTarget, bd = a.distTo(g.player.pos);
    for (const o of g.actors) { if (o === a || o.faction !== 'ally' || !o.alive || o.ko) continue; const d = a.distTo(o.pos); if (d < bd * 0.7) { bd = d; best = o; } }
    return best;
  }
  canSee(t) {
    const a = this.a, g = a.game; if (!t) return false;
    if (t.isPlayer && (g.buffs.invisible > 0 || g.player.smoke && a.distTo(t.pos) > 6)) return false;
    const d = a.distTo(t.pos); const range = this.sight * (t.isPlayer && g.player.crouch ? 0.55 : 1);
    if (d > range) return false;
    if (this.mode !== 'combat' && this.mode !== 'search') { const want = Math.atan2(t.pos.x - a.pos.x, t.pos.z - a.pos.z); if (Math.abs(angleDiff(a.facing, want)) > this.fov && d > 3) return false; }
    const eye = this._v.set(a.pos.x, a.pos.y + a.height * 0.9, a.pos.z), tp = this._w.set(t.pos.x, t.pos.y + 1.4, t.pos.z);
    return g.world.col.lineOfSight(eye, tp);
  }
  hear(x, z, radius) { const a = this.a; if (this.mode === 'combat') return; const d = Math.hypot(x - a.pos.x, z - a.pos.z); if (d < radius) { this.mode = 'search'; this.lastSeen.set(x, a.pos.y, z); this.lostT = 0; this.alertT = 0.8; } }
  alert(t) {
    const a = this.a, g = a.game;
    if (this.mode !== 'combat') { this.alertT = 0.6; g.onEnemyAlert(a); if (!this.reinforced && this.cfg.reinforce !== false) { this.reinforced = true; g.callReinforcements(a); } }
    this.mode = 'combat'; this.lostT = 0;
  }
  update(dt) {
    const a = this.a, g = a.game; this.castCd -= dt; this.dodgeCd -= dt; this.alertT = Math.max(0, this.alertT - dt); this.strafeT -= dt; this.repathT -= dt;
    const t = this.target(); const sees = this.canSee(t);
    if (sees) { this.lastSeen.copy(t.pos); if (a.faction === 'enemy' || this.mode !== 'combat') this.alert(t); this.lostT = 0; }
    a.aiming = false;
    if (this.mode === 'patrol') {
      if (this.path && this.path.length > 1) {
        const p = this.path[this.pi];
        if (this.waitT > 0) { this.waitT -= dt; a.stop(dt); a.facing = dampAngle(a.facing, a.facing + Math.sin(g.time * 0.7) * 0.5, 1, dt); }
        else { if (a.moveToward(p.x, p.z, this.speed * 0.6, dt)) { this.pi = (this.pi + 1) % this.path.length; this.waitT = 1.5 + Math.random() * 2.5; } a.faceTo(p, dt, 5); }
      } else { a.moveToward(a.home.x, a.home.z, this.speed * 0.6, dt); if (a.distTo(a.home) < 0.5) a.facing = dampAngle(a.facing, a.homeFacing, 2, dt); }
      a.animState = 'idle';
      return;
    }
    if (this.mode === 'search') {
      const done = a.moveToward(this.lastSeen.x, this.lastSeen.z, this.speed, dt); a.faceTo(this.lastSeen, dt, 6);
      this.lostT += dt; if (done) a.facing += dt * 1.2;
      if (this.lostT > 7) { this.mode = 'return'; g.onEnemyCalm(a); }
      return;
    }
    if (this.mode === 'return') {
      if (a.moveToward(a.home.x, a.home.z, this.speed * 0.8, dt)) { this.mode = 'patrol'; }
      a.faceTo(a.home, dt, 5); return;
    }
    // ---------------- combat ----------------
    if (!t || (!sees && (this.lostT += dt) > 8)) { this.mode = t ? 'search' : 'return'; this.lostT = 0; return; }
    const tp = t.pos; const d = a.distTo(tp);
    a.faceTo(tp, dt, 9); a.aiming = !this.melee && !a.disarm;
    // esquive / bouclier face aux projectiles entrants
    if (this.dodgeCd <= 0) {
      for (const p of g.spells.pool) {
        if (!p.active || p.caster === a || (p.caster && p.caster.faction === a.faction)) continue;
        const rel = this._v.copy(a.pos).sub(p.pos); const dist = rel.length(); if (dist > 9) continue;
        const v = p.vel; const closing = (rel.x * v.x + rel.z * v.z) / (dist * v.length() + 1e-4); if (closing < 0.95) continue;
        if (this.shieldChance > 0 && !a.disarm && Math.random() < this.shieldChance && !p.def.unblockable) { this.shieldHold = 0.7; }
        else if (Math.random() < this.dodgeChance) { const side = Math.random() < 0.5 ? -1 : 1; const rx = Math.cos(a.facing) * side, rz = -Math.sin(a.facing) * side; a.vel.x = rx * 8; a.vel.z = rz * 8; a.vel.y = 2; a.model.dodgeSide = side; a.model.play('dodge', 0.45); }
        this.dodgeCd = 1.2; break;
      }
    }
    if (this.shieldHold > 0) { this.shieldHold -= dt; a.shieldUp = true; a.stop(dt); return; }
    if (this.alertT > 0) { a.stop(dt); return; }
    if (this.melee) return this.meleeUpdate(dt, t, d, sees);
    // garder la distance préférée, se déplacer latéralement, chercher la ligne de tir
    const pref = this.range * 0.7;
    let mx = 0, mz = 0; const dx = (tp.x - a.pos.x) / (d || 1), dz = (tp.z - a.pos.z) / (d || 1);
    if (!sees) {
      const nav = g.navFor(a); if (nav && nav.inside(a.pos.x, a.pos.z)) { if (this.repathT <= 0) { nav.compute(tp.x, tp.z); this.repathT = 0.6; } nav.flowDir(a.pos.x, a.pos.z, this.flow); mx = this.flow.x; mz = this.flow.y; } else { mx = dx; mz = dz; }
      a.moveToward(a.pos.x + mx, a.pos.z + mz, this.runSpeed, dt); return;
    }
    if (d > this.range) { mx = dx; mz = dz; } else if (d < pref * 0.6) { mx = -dx; mz = -dz; }
    if (this.strafeT <= 0 || a.hitWall) { this.strafeDir = -this.strafeDir; this.strafeT = 1.2 + Math.random() * 2; }
    mx += -dz * this.strafeDir * 0.8; mz += dx * this.strafeDir * 0.8;
    const ml = Math.hypot(mx, mz) || 1;
    a.moveToward(a.pos.x + mx / ml, a.pos.z + mz / ml, this.speed, dt);
    // tir
    if (this.castCd <= 0 && !a.disarm && d < this.range * 1.3) {
      const sp = this.spells[Math.floor(Math.random() * this.spells.length)];
      g.npcCast(a, sp, t);
      this.volley = (this.cfg.volley || 1) - 1; this.volleyT = 0.35;
      this.castCd = (this.cfg.castRate || 2.2) * (0.7 + Math.random() * 0.6);
    }
    if (this.volley > 0) { this.volleyT -= dt; if (this.volleyT <= 0) { this.volley--; this.volleyT = 0.35; g.npcCast(a, this.spells[0], t); } }
  }
  meleeUpdate(dt, t, d, sees) {
    const a = this.a, g = a.game;
    if (this.windup > 0) {
      this.windup -= dt; a.stop(dt); a.model.play('castBig', 0.7);
      if (this.windup <= 0) {
        const dd = a.distTo(t.pos); const want = Math.atan2(t.pos.x - a.pos.x, t.pos.z - a.pos.z);
        if (dd < 2.6 && Math.abs(angleDiff(a.facing, want)) < 0.9) { if (t.isPlayer) g.damagePlayer(this.cfg.meleeDmg || 14, a, 'coup'); else g.damageActor(t, this.cfg.meleeDmg || 14, a); }
        g.audio.swing(); this.castCd = 1.4;
      }
      return;
    }
    if (d > 1.9) {
      const nav = g.navFor(a);
      if (!sees && nav && nav.inside(a.pos.x, a.pos.z)) { if (this.repathT <= 0) { nav.compute(t.pos.x, t.pos.z); this.repathT = 0.5; } nav.flowDir(a.pos.x, a.pos.z, this.flow); a.moveToward(a.pos.x + this.flow.x, a.pos.z + this.flow.y, this.runSpeed, dt); }
      else a.moveToward(t.pos.x, t.pos.z, this.runSpeed, dt);
    } else { a.stop(dt); if (this.castCd <= 0) { this.windup = 0.55; g.audio.windup(); } }
    // l'armure lève son bouclier si on lui tire dessus de face
  }
}
