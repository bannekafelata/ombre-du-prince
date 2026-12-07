// ============================================================================
// Severus Rogue, personnage jouable. Physique à pas fixe et collisions issues
// du Player de Harbor Skirmish (marches, poussée latérale, plafonds), avec
// course, saut, esquive, accroupissement et forme de fumée noire (vol).
// ============================================================================
'use strict';

const PL = { radius: 0.34, height: 1.8, crouchH: 1.2, smokeH: 0.9, eye: 1.68, crouchEye: 1.15, walk: 3.0, run: 6.2, crouchSpeed: 1.6, jumpV: 5.4, gravity: 17, groundAccel: 12, airAccel: 6, step: 0.48, dodgeSpeed: 9.5, dodgeCd: 0.8, smokeSpeed: 9.5 };

class Player {
  constructor(game) {
    this.game = game;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.facing = 0; this.grounded = false; this.coyote = 0;
    this.crouch = false; this.dodgeT = 0; this.dodgeCd = 0; this.iframes = 0; this.smoke = false; this.smokeK = 0; this.smokeCd = 0;
    this.landT = 0; this.bobT = 0; this.safePos = new THREE.Vector3(); this.safeT = 0; this.hurtT = 0; this.dead = false;
    this.ctrlT = 0; this.ctrlHeld = false; this.castLock = 0; this.shield = false; this.fallStart = 0;
    this.model = new Humanoid('snape', game.world); this.model.addTo(game.scene);
    this._v = new THREE.Vector3(); this.speedH = 0; this.lastStep = 0; this.moveIntent = false;
  }
  get height() { return this.smoke ? PL.smokeH : this.crouch ? PL.crouchH : PL.height; }
  get eyeH() { return this.smoke ? 0.6 : this.crouch ? PL.crouchEye : PL.eye; }
  place(x, y, z, yaw) { this.pos.set(x, y + 0.05, z); this.vel.set(0, 0, 0); this.yaw = yaw || 0; this.facing = this.yaw + Math.PI; this.safePos.copy(this.pos); this.model.root.position.copy(this.pos); this.model.root.rotation.y = this.facing; if (this.model.cape) this.model.cape.init = false; }
  lookDir(out) { const cp = Math.cos(this.pitch); return out.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp); }
  eyePos(out) { return out.set(this.pos.x, this.pos.y + this.eyeH, this.pos.z); }
  update(dt, allowInput) {
    const I = Input, g = this.game, S = g.state;
    // regard
    if (allowInput) {
      const sens = 0.0022 * (g.settings.sensitivity || 1);
      this.yaw -= I.mouseDX * sens; this.pitch -= I.mouseDY * sens;
    }
    I.mouseDX = 0; I.mouseDY = 0;
    this.pitch = clamp(this.pitch, -1.35, 1.35);
    if (g.lockTarget && g.lockTarget.alive) {
      const t = g.lockTarget.pos; const dx = t.x - this.pos.x, dz = t.z - this.pos.z;
      const want = Math.atan2(-dx, -dz); this.yaw = dampAngle(this.yaw, want, 6, dt);
      const dy = (t.y + 1.3) - (this.pos.y + this.eyeH); this.pitch = damp(this.pitch, Math.atan2(dy, Math.hypot(dx, dz)), 6, dt);
    }
    // intention de déplacement
    let fx = 0, fz = 0;
    if (allowInput) {
      if (I.down('forward')) fz += 1; if (I.down('back')) fz -= 1; if (I.down('right')) fx += 1; if (I.down('left')) fx -= 1;
    }
    const wl = Math.hypot(fx, fz); if (wl > 1) { fx /= wl; fz /= wl; }
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const wx = fx * cy - fz * sy, wz = -fx * sy - fz * cy;
    const moving = wl > 0.05; this.moveIntent = moving;
    // Ctrl : appui bref en mouvement = esquive ; maintien = accroupi
    this.dodgeCd = Math.max(0, this.dodgeCd - dt); this.iframes = Math.max(0, this.iframes - dt); this.hurtT = Math.max(0, this.hurtT - dt); this.castLock = Math.max(0, this.castLock - dt);
    const ctrl = allowInput && I.down('dodge');
    if (ctrl && !this.ctrlHeld) { this.ctrlHeld = true; this.ctrlT = 0; if (moving && this.grounded && this.dodgeCd <= 0 && !this.smoke) this.startDodge(wx, wz, fx); }
    if (ctrl) this.ctrlT += dt; else this.ctrlHeld = false;
    const wantCrouch = ctrl && this.ctrlT > 0.18 && this.dodgeT <= 0 && !this.smoke;
    if (wantCrouch !== this.crouch) { if (!wantCrouch) { if (this.canStand()) this.crouch = false; } else this.crouch = true; }
    // vol en fumée
    if (allowInput && I.pressed('smoke')) g.toggleSmoke();
    if (this.smoke) {
      S.mana -= (g.smokeCost()) * dt;
      if (S.mana <= 0) { S.mana = 0; g.toggleSmoke(true); g.ui.toast('Énergie magique épuisée : vous reprenez forme humaine.'); }
    }
    this.smokeK = damp(this.smokeK, this.smoke ? 1 : 0, 6, dt);
    // vitesse cible
    const runHeld = allowInput && I.down('run');
    const potionSpeed = g.buffs.speed > 0 ? 1.35 : 1;
    let target = (this.crouch ? PL.crouchSpeed : runHeld ? PL.run : PL.walk) * potionSpeed;
    if (this.shield) target = Math.min(target, PL.walk * 0.6);
    if (this.smoke) {
      // vol : 3D dans la direction du regard
      const up = (allowInput && I.down('jump') ? 1 : 0) - (allowInput && I.down('dodge') ? 1 : 0);
      const lp = Math.sin(this.pitch) * fz;
      const tx = wx * PL.smokeSpeed * (runHeld ? 1.5 : 1), tz = wz * PL.smokeSpeed * (runHeld ? 1.5 : 1), ty = (lp + up) * PL.smokeSpeed * 0.8;
      const k = 1 - Math.exp(-5 * dt);
      this.vel.x += (tx - this.vel.x) * k; this.vel.z += (tz - this.vel.z) * k; this.vel.y += (ty - this.vel.y) * k;
    } else if (this.dodgeT > 0) {
      this.dodgeT -= dt; this.vel.y -= PL.gravity * dt;
    } else if (this.grounded) {
      const k = 1 - Math.exp(-PL.groundAccel * dt);
      this.vel.x += (wx * target - this.vel.x) * k; this.vel.z += (wz * target - this.vel.z) * k;
      this.vel.y = Math.min(this.vel.y, 0) - PL.gravity * dt;
    } else {
      this.vel.x += wx * PL.airAccel * dt; this.vel.z += wz * PL.airAccel * dt;
      const hs = Math.hypot(this.vel.x, this.vel.z), cap = Math.max(target, 3); if (hs > cap) { this.vel.x *= cap / hs; this.vel.z *= cap / hs; }
      this.vel.y -= PL.gravity * dt;
    }
    if (this.vel.y < -35) this.vel.y = -35;
    // saut
    if (allowInput && I.pressed('jump') && !this.smoke) {
      if ((this.grounded || this.coyote > 0) && !this.crouch) { this.vel.y = PL.jumpV; this.grounded = false; this.coyote = 0; this.jumped = true; g.audio.jump(); this.model.landT = 0; }
    }
    // intégration + collisions
    const wasGrounded = this.grounded;
    const res = g.world.col.moveBody(this.pos, this.vel, dt, PL.radius, this.height, { step: PL.step, smoke: this.smoke });
    let groundedNow = res.grounded;
    if (wasGrounded && !groundedNow && this.vel.y <= 0.5 && !this.jumped && !this.smoke) {
      const sup = g.world.col.supportBelow(this.pos.x, this.pos.y, this.pos.z, PL.radius, PL.step);
      if (sup > -Infinity) { this.pos.y = sup; this.vel.y = 0; groundedNow = true; }
    }
    this.jumped = false;
    if (this.smoke) groundedNow = false;
    if (!wasGrounded && groundedNow) {
      const fall = this.fallStart - this.pos.y; this.model.landT = 0.25; g.audio.land(clamp(fall / 4, 0.2, 1));
      if (fall > 7) g.damagePlayer(Math.min(40, (fall - 7) * 6), null, 'chute');
    }
    if (wasGrounded && !groundedNow) this.fallStart = this.pos.y;
    if (!groundedNow && !wasGrounded && this.vel.y > 0) this.fallStart = Math.max(this.fallStart, this.pos.y);
    this.grounded = groundedNow;
    if (this.grounded) { this.coyote = 0.12; this.safeT += dt; if (this.safeT > 0.5) { this.safePos.copy(this.pos); this.safeT = 0; } } else this.coyote = Math.max(0, this.coyote - dt);
    // chute dans le vide
    const zn = g.world.zones[g.world.currentZone];
    const floorY = zn && zn.floorY !== undefined ? zn.floorY : 0;
    if (this.pos.y < floorY - 12 || this.pos.y < -40) { g.onFell(); }
    this.speedH = Math.hypot(this.vel.x, this.vel.z);
    // pas
    if (this.grounded && this.speedH > 0.8 && !this.smoke) { this.bobT += dt * this.speedH * 1.9; if (Math.floor(this.bobT / Math.PI) !== this.lastStep) { this.lastStep = Math.floor(this.bobT / Math.PI); g.audio.step(this.speedH > 4 ? 1 : 0.6, this.crouch); g.noise(this.crouch ? 2 : this.speedH > 4 ? 9 : 5); } }
    // orientation du modèle
    const combat = g.aiming || this.shield || this.castLock > 0 || (g.lockTarget && g.lockTarget.alive);
    if (combat || g.camera.mode === 'fp') this.facing = dampAngle(this.facing, this.yaw + Math.PI, 14, dt);
    else if (this.speedH > 0.3 && moving) this.facing = dampAngle(this.facing, Math.atan2(this.vel.x, this.vel.z), 10, dt);
    const m = this.model; m.root.position.copy(this.pos); m.root.rotation.y = this.facing;
    m.aimPitch = this.pitch;
    const localSpeed = this.dodgeT > 0 ? 0 : this.speedH;
    m.update(dt, { speed: localSpeed, grounded: this.grounded || this.smoke, vy: this.vel.y, state: this.dead ? 'defeat' : (this.brewing ? 'brew' : 'idle'), crouch: this.crouch, shield: this.shield, aiming: combat && !this.shield, windX: -this.vel.x, windZ: -this.vel.z });
    // visibilité du modèle : fumée / première personne
    const fp = g.camera.mode === 'fp' && !g.cinematic;
    m.setVisible(!fp && this.smokeK < 0.95);
    m.setOpacity(1 - clamp(this.smokeK * 1.4, 0, 1));
    if (this.smokeK > 0.05) {
      const n = Math.ceil(this.smokeK * 6);
      for (let i = 0; i < n; i++) g.fx.smoke(this.pos.x + (Math.random() - 0.5) * 0.6, this.pos.y + 0.2 + Math.random() * 1.2 * (1 - this.smokeK * 0.5), this.pos.z + (Math.random() - 0.5) * 0.6, -this.vel.x * 0.2, 0.3 + Math.random() * 0.5, -this.vel.z * 0.2, 0.5 + Math.random() * 0.6, 0.45 + this.smokeK * 0.3);
    }
  }
  startDodge(wx, wz, fx) {
    const l = Math.hypot(wx, wz) || 1; this.vel.x = wx / l * PL.dodgeSpeed; this.vel.z = wz / l * PL.dodgeSpeed; this.vel.y = 1.5;
    this.dodgeT = 0.32; this.dodgeCd = PL.dodgeCd; this.iframes = 0.38; this.grounded = false;
    this.model.dodgeSide = fx >= 0 ? 1 : -1; this.model.play('dodge', 0.45); this.game.audio.dodge();
    this.game.emit('dodge');
  }
  canStand() {
    const list = this.game.world.col.query(this.pos.x - PL.radius, this.pos.x + PL.radius, this.pos.z - PL.radius, this.pos.z + PL.radius);
    for (const s of list) { if (!s.enabled || s.noBody) continue; if (this.pos.x + PL.radius <= s.minX || this.pos.x - PL.radius >= s.maxX || this.pos.z + PL.radius <= s.minZ || this.pos.z - PL.radius >= s.maxZ) continue; if (s.bottom > this.pos.y + 0.1 && s.bottom < this.pos.y + PL.height) return false; }
    return true;
  }
}
