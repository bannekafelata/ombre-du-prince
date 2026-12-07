// ============================================================================
// Acteurs non jouables : personnages de l'histoire, alliés et adversaires.
// Chaque acteur possède un modèle animé, des points de vie, des états
// (immobilisé, désarmé, neutralisé, sous Imperium…) et une intelligence.
// ============================================================================
'use strict';

const STUDENTS = ['harry', 'hermione', 'ron', 'ginny', 'draco'];

class Actor {
  constructor(game, cfg) {
    this.game = game; this.cfg = cfg; this.id = cfg.id; this.char = cfg.char;
    this.name = cfg.name || CHAR_DEFS[cfg.char].name;
    this.model = new Humanoid(cfg.char, game.world, cfg.look);
    this.model.addTo(game.scene);
    this.pos = new THREE.Vector3(cfg.pos.x, cfg.pos.y, cfg.pos.z); this.vel = new THREE.Vector3(); this.facing = cfg.ry || 0;
    this.home = this.pos.clone(); this.homeFacing = this.facing;
    this.maxHp = cfg.hp || 60; this.hp = this.maxHp; this.alive = true; this.removed = false;
    this.faction = cfg.faction || 'neutral'; this.baseFaction = this.faction;
    this.student = STUDENTS.includes(cfg.char); this.important = !!cfg.important; this.boss = !!cfg.boss;
    this.avadaResist = cfg.avadaResist !== undefined ? cfg.avadaResist : (this.important || this.boss);
    this.imperiusImmune = cfg.imperiusImmune !== undefined ? cfg.imperiusImmune : (this.important || this.boss);
    this.stun = 0; this.disarm = 0; this.incap = 0; this.imperius = 0; this.marked = 0; this.hitFlash = 0; this.ko = false;
    this.shieldUp = false; this.shieldT = 0; this.shieldR = 1.2 * this.model.s; this.hitR = 0.45 * this.model.s; this.hitY = 1.1 * this.model.s;
    this.radius = 0.35 * Math.min(1.4, this.model.s); this.height = 1.8 * this.model.s;
    this.state = 'idle'; this.animState = 'idle'; this.grounded = true; this.speedH = 0;
    this.talkable = cfg.talkable !== false && !!cfg.dialogue; this.dialogue = cfg.dialogue;
    this.lookAtPlayer = cfg.lookAtPlayer !== false; this.xp = cfg.xp || 0; this.zone = cfg.zone;
    this.shield = cfg.canShield ? new ShieldMesh(game.scene, cfg.shieldColor || 0x9fc4ff, this.shieldR) : null;
    this.ai = cfg.ai ? AI.create(this, cfg.ai, cfg) : null;
    this.model.root.position.copy(this.pos); this.model.root.rotation.y = this.facing;
    this._v = new THREE.Vector3(); this.bubble = null; this.flying = !!cfg.flying || cfg.char === 'spectre';
    this.label = cfg.label || this.name;
  }
  get hostile() { return this.faction === 'enemy' && this.alive && !this.ko; }
  get busy() { return this.stun > 0 || this.incap > 0 || !this.alive || this.ko; }
  distTo(p) { return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }
  faceTo(p, dt, k) { const want = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); this.facing = dampAngle(this.facing, want, k || 8, dt); }
  chestPos(out) { return out.set(this.pos.x, this.pos.y + this.hitY + 0.2, this.pos.z); }
  moveToward(tx, tz, speed, dt) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.15) { this.vel.x = damp(this.vel.x, 0, 10, dt); this.vel.z = damp(this.vel.z, 0, 10, dt); return true; }
    const vx = dx / d * speed, vz = dz / d * speed; const k = 1 - Math.exp(-8 * dt);
    this.vel.x += (vx - this.vel.x) * k; this.vel.z += (vz - this.vel.z) * k; return false;
  }
  stop(dt) { this.vel.x = damp(this.vel.x, 0, 10, dt); this.vel.z = damp(this.vel.z, 0, 10, dt); }
  physics(dt) {
    const col = this.game.world.col;
    if (this.flying) { this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; const r = this.radius; const list = col.query(this.pos.x - r, this.pos.x + r, this.pos.z - r, this.pos.z + r); for (const s of list) { if (!s.enabled || s.kind === 'floor' || s.kind === 'step' || s.kind === 'ceiling') continue; if (this.pos.y + 1.8 < s.bottom || this.pos.y > s.top) continue; if (this.pos.x + r <= s.minX || this.pos.x - r >= s.maxX || this.pos.z + r <= s.minZ || this.pos.z - r >= s.maxZ) continue; const px1 = s.maxX + r - this.pos.x, px2 = this.pos.x - (s.minX - r), pz1 = s.maxZ + r - this.pos.z, pz2 = this.pos.z - (s.minZ - r); const m = Math.min(px1, px2, pz1, pz2); if (m === px1) this.pos.x = s.maxX + r; else if (m === px2) this.pos.x = s.minX - r; else if (m === pz1) this.pos.z = s.maxZ + r; else this.pos.z = s.minZ - r; } return; }
    this.vel.y -= 17 * dt; if (this.vel.y < -30) this.vel.y = -30;
    const wasG = this.grounded;
    const res = col.moveBody(this.pos, this.vel, dt, this.radius, Math.min(this.height, 2.2), { step: 0.5 });
    this.grounded = res.grounded;
    if (wasG && !this.grounded && this.vel.y <= 0.5) { const sup = col.supportBelow(this.pos.x, this.pos.y, this.pos.z, this.radius, 0.5); if (sup > -Infinity) { this.pos.y = sup; this.vel.y = 0; this.grounded = true; } }
    this.hitWall = res.hitWall;
    if (this.pos.y < this.home.y - 15) { this.pos.copy(this.home); this.vel.set(0, 0, 0); }
  }
  update(dt) {
    if (this.removed) return;
    const g = this.game;
    this.stun = Math.max(0, this.stun - dt); this.disarm = Math.max(0, this.disarm - dt); this.incap = Math.max(0, this.incap - dt); this.marked = Math.max(0, this.marked - dt); this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.imperius > 0) { this.imperius -= dt; if (this.imperius <= 0) { this.faction = this.baseFaction; g.ui.toast(this.label + ' reprend ses esprits.'); if (this.halo) this.halo.visible = false; } }
    this.shieldUp = false;
    if (this.alive && !this.busy && this.ai) this.ai.update(dt);
    else if (this.busy) this.stop(dt);
    if (this.alive || this.ko) this.physics(dt);
    this.speedH = Math.hypot(this.vel.x, this.vel.z);
    // regard vers le joueur
    const P = g.player; const dpl = this.distTo(P.pos);
    if (this.lookAtPlayer && dpl < 6 && this.alive && !this.busy && this.faction !== 'enemy') {
      const want = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z); const rel = angleDiff(this.facing, want);
      this.model.lookYaw = damp(this.model.lookYaw, clamp(rel, -1, 1), 5, dt);
    } else this.model.lookYaw = damp(this.model.lookYaw, 0, 5, dt);
    // animation
    let st = this.animState;
    if (!this.alive || this.ko) st = this.koState || 'defeat'; else if (this.incap > 0) st = 'kneel'; else if (this.stun > 0) st = 'stunned';
    if (st !== this.model.state) { this.model.state = st; this.model.stateT = 0; }
    this.model.root.position.copy(this.pos); this.model.root.rotation.y = this.facing;
    const far = dpl > 45 || !g.world.visibleZones.has(this.zone || g.world.currentZone);
    this.model.root.visible = !far && !this.hidden; if (this.model.cape) this.model.cape.mesh.visible = this.model.root.visible;
    if (!far) this.model.update(dt, { speed: this.speedH, grounded: this.grounded || this.flying, vy: this.vel.y, state: st, shield: this.shieldUp, aiming: this.aiming, windX: -this.vel.x, windZ: -this.vel.z });
    if (this.shield) this.shield.update(dt, this.shieldUp, this.pos, g.time);
    if (this.halo) { this.halo.position.set(this.pos.x, this.pos.y + this.height + 0.25, this.pos.z); this.halo.rotation.y += dt * 2; }
    // dissolution après défaite (adversaires non nommés)
    if (!this.alive && this.dissolve) {
      this.dissolveT = (this.dissolveT || 0) + dt;
      if (this.dissolveT > 1.2) { const a = 1 - (this.dissolveT - 1.2) / 1.5; this.model.setOpacity(Math.max(0, a)); if (Math.random() < 0.6) g.fx.spark(this.pos.x + (Math.random() - 0.5), this.pos.y + Math.random() * 1.5, this.pos.z + (Math.random() - 0.5), this.dissolveColor || 0x9fb7d0, 1, 1.2, 0.8, 0.12, -0.3); if (a <= 0) this.remove(); }
    }
  }
  setImperius(t) {
    this.imperius = t; this.faction = 'ally';
    if (!this.halo) { this.halo = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.03, 8, 24), new THREE.MeshBasicMaterial({ color: 0xc8a8ff, toneMapped: false, transparent: true, opacity: 0.85 })); this.halo.rotation.x = Math.PI / 2; this.game.scene.add(this.halo); }
    this.halo.visible = true;
  }
  remove() { if (this.removed) return; this.removed = true; this.model.removeFrom(this.game.scene); if (this.shield) this.game.scene.remove(this.shield.mesh); if (this.halo) this.game.scene.remove(this.halo); this.model.dispose(); }
  teleport(x, y, z, ry) { this.pos.set(x, y, z); this.vel.set(0, 0, 0); if (ry !== undefined) this.facing = ry; if (this.model.cape) this.model.cape.init = false; }
}

// ---------------- Personnage non combattant (PNJ) ----------------
const AI = {
  create(actor, kind, cfg) {
    if (kind === 'npc') return new NpcBrain(actor, cfg);
    if (kind === 'enemy') return new EnemyAI(actor, cfg);
    if (kind === 'boss') return new BossAI(actor, cfg);
    return new NpcBrain(actor, cfg);
  },
};

class NpcBrain {
  constructor(a, cfg) { this.a = a; this.path = cfg.patrol || null; this.pi = 0; this.waitT = 1 + Math.random() * 3; this.mode = cfg.mode || 'idle'; this.follow = cfg.follow || null; this.speed = cfg.speed || 1.4; }
  update(dt) {
    const a = this.a, g = a.game;
    if (a.faction === 'enemy' && a.combatAI) { a.combatAI.update(dt); return; }
    if (this.mode === 'follow' && this.follow) {
      const t = this.follow === 'player' ? g.player.pos : this.follow.pos;
      const d = a.distTo(t);
      if (d > 3) { a.moveToward(t.x, t.z, d > 7 ? 4.5 : 2.4, dt); a.faceTo({ x: t.x, z: t.z }, dt); } else a.stop(dt);
      a.animState = 'idle'; return;
    }
    if (this.mode === 'goto' && this.target) {
      const done = a.moveToward(this.target.x, this.target.z, this.speed, dt); a.faceTo(this.target, dt);
      if (done) { this.mode = 'idle'; if (this.target.ry !== undefined) a.facing = this.target.ry; if (this.onArrive) { const f = this.onArrive; this.onArrive = null; f(); } }
      a.animState = 'idle'; return;
    }
    if (this.path && this.path.length > 1 && !a.talking) {
      const t = this.path[this.pi];
      if (this.waitT > 0) { this.waitT -= dt; a.stop(dt); }
      else { const done = a.moveToward(t.x, t.z, this.speed, dt); a.faceTo(t, dt, 5); if (done) { this.pi = (this.pi + 1) % this.path.length; this.waitT = 2 + Math.random() * 4; } }
    } else {
      a.stop(dt);
      if (a.talking) a.faceTo(g.player.pos, dt, 6); else a.facing = dampAngle(a.facing, a.homeFacing, 2, dt);
    }
    a.animState = a.talking ? 'talk' : (a.cfg.idleAnim || 'idle');
  }
  goTo(x, z, ry, speed, onArrive) { this.mode = 'goto'; this.target = { x, z, ry }; this.speed = speed || this.speed; this.onArrive = onArrive; }
}
