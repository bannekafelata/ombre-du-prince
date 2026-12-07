// ============================================================================
// Sortilèges : définitions, projectiles en réserve (pooling), impacts,
// bouclier Protego, effets réels sur les cibles et combinaisons.
// ============================================================================
'use strict';

const SPELLS = {
  expelliarmus: { name: 'Expelliarmus', color: 0xff3030, cd: 4, cost: 10, speed: 40, dmg: 10, radius: 0.35, sym: '✶', school: 'defense', key: 'disarm',
    desc: 'Éclair rouge qui désarme temporairement l\'adversaire et interrompt son attaque.' },
  stupefy: { name: 'Stupéfix', color: 0xff7a30, cd: 5, cost: 12, speed: 46, dmg: 14, radius: 0.33, sym: '✷', school: 'defense',
    desc: 'Éclair rapide rouge orangé qui immobilise la cible quelques secondes.' },
  sectumsempra: { name: 'Sectumsempra', color: 0xe8eef8, cd: 8, cost: 25, speed: 42, dmg: 26, radius: 0.3, sym: '⟋', school: 'dark',
    desc: 'Trois lames d\'énergie argentée. Dégâts importants, doublés sur une cible immobilisée.' },
  endoloris: { name: 'Endoloris', color: 0x9a1a5a, cd: 15, cost: 30, speed: 30, dmg: 12, radius: 0.4, sym: '✹', school: 'dark', adultOnly: true,
    desc: 'Énergie instable rouge sombre et violette : neutralise un adversaire adulte pendant plusieurs secondes.' },
  imperium: { name: 'Imperium', color: 0xa883f0, cd: 30, cost: 35, speed: 30, dmg: 0, radius: 0.4, sym: '◎', school: 'dark',
    desc: 'Halo violet et vert pâle : la cible devient temporairement votre alliée (12 s). Les esprits forts résistent.' },
  avada: { name: 'Avada Kedavra', color: 0x22ff66, cd: 45, cost: 60, speed: 58, dmg: 999, radius: 0.4, sym: '☠', school: 'dark', adultOnly: true, unblockable: true,
    desc: 'Éclair vert intense. Sort ultime contre les adversaires adultes compatibles ; certains ennemis majeurs y résistent.' },
  legilimens: { name: 'Légilimancie', color: 0x7b7bff, cd: 15, cost: 20, speed: 70, dmg: 0, radius: 0.5, sym: '◈', school: 'explore',
    desc: 'Révèle des indices, des intentions ou des secrets dans l\'esprit d\'une personne ou la mémoire d\'un objet.' },
  lumos: { name: 'Lumos', color: 0xfff2c0, cd: 0, cost: 0, sym: '☼', school: 'explore', toggle: true,
    desc: 'Lumière à l\'extrémité de la baguette. Révèle les symboles cachés. Touche L.' },
  protego: { name: 'Protego', color: 0x6fa8ff, cd: 0, cost: 0, sym: '⛨', school: 'defense', hold: true,
    desc: 'Bouclier sphérique (clic droit maintenu). Bloque les sorts compatibles ; levé au dernier moment, il renvoie le sort.' },
  smoke: { name: 'Vol de fumée noire', color: 0x222222, cd: 0, cost: 0, sym: '≋', school: 'explore', hold: true,
    desc: 'Transformation en fumée noire : vol rapide, passage entre les barreaux, invulnérable aux projectiles. Touche F.' },
  // sorts réservés aux adversaires
  jinx: { name: 'Maléfice', color: 0x6fb0ff, speed: 26, dmg: 9, radius: 0.32, npc: true },
  stone: { name: 'Éclat de pierre', color: 0xb0a890, speed: 24, dmg: 11, radius: 0.35, npc: true },
  arcane: { name: 'Sortilège ancien', color: 0xffd27a, speed: 34, dmg: 16, radius: 0.42, npc: true },
  dark: { name: 'Maléfice noir', color: 0xc040ff, speed: 34, dmg: 13, radius: 0.35, npc: true },
  fire: { name: 'Fouet de flammes', color: 0xff8a2a, speed: 28, dmg: 18, radius: 0.55, npc: true },
};
const SPELL_ORDER = ['stupefy', 'expelliarmus', 'sectumsempra', 'legilimens', 'endoloris', 'imperium', 'avada', 'lumos', 'protego', 'smoke'];

class SpellSystem {
  constructor(game) {
    this.game = game; this.scene = game.scene; this.pool = [];
    const glowTex = SpellSystem.glowTexture();
    for (let i = 0; i < 48; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      sp.visible = false; sp.renderOrder = 9; this.scene.add(sp);
      this.pool.push({ sprite: sp, active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), prev: new THREE.Vector3() });
    }
    this.lights = []; for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xffffff, 0, 8, 2); this.scene.add(l); this.lights.push(l); }
    this._v = new THREE.Vector3(); this._w = new THREE.Vector3();
  }
  static glowTexture() {
    if (SpellSystem._g) return SpellSystem._g;
    const c = TexGen.canvas(64), g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.8)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.15)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); SpellSystem._g = new THREE.CanvasTexture(c); return SpellSystem._g;
  }
  fire(spellId, caster, origin, dir, opts) {
    const def = SPELLS[spellId]; const p = this.pool.find(q => !q.active); if (!p) return null;
    opts = opts || {};
    p.active = true; p.spell = spellId; p.def = def; p.caster = caster; p.t = 0; p.life = 2.6; p.reflected = !!opts.reflected;
    p.dmgMul = opts.dmgMul || 1; p.pos.copy(origin); p.prev.copy(origin); p.vel.copy(dir).normalize().multiplyScalar(def.speed * (opts.speedMul || 1));
    p.sprite.visible = true; p.sprite.material.color.set(def.color); p.sprite.scale.setScalar(spellId === 'avada' ? 0.9 : spellId === 'sectumsempra' ? 0.45 : 0.6); p.sprite.position.copy(origin);
    p.homing = opts.homing || null;
    return p;
  }
  update(dt) {
    const g = this.game; const col = g.world.col; const activeLights = [];
    for (const p of this.pool) {
      if (!p.active) continue;
      p.t += dt; if (p.t > p.life) { this.kill(p); continue; }
      if (p.homing && p.homing.alive) { const tp = this._w.set(p.homing.pos.x, p.homing.pos.y + 1.2, p.homing.pos.z).sub(p.pos).normalize().multiplyScalar(p.vel.length()); p.vel.lerp(tp, Math.min(1, dt * 2.5)); }
      p.prev.copy(p.pos); p.pos.addScaledVector(p.vel, dt);
      const def = p.def; const c = def.color;
      // traînée
      const steps = 3; for (let k = 0; k < steps; k++) { const t = k / steps; g.fx.trail(lerp(p.prev.x, p.pos.x, t), lerp(p.prev.y, p.pos.y, t), lerp(p.prev.z, p.pos.z, t), c, p.spell === 'avada' ? 0.22 : 0.13, p.spell === 'avada' ? 0.5 : 0.3); }
      if (p.spell === 'endoloris' || p.spell === 'dark') { g.fx.spark(p.pos.x, p.pos.y, p.pos.z, p.spell === 'endoloris' ? 0x6a1a8a : 0x40104a, 1, 1.5, 0.4, 0.15); }
      if (p.spell === 'imperium') g.fx.trail(p.pos.x, p.pos.y, p.pos.z, 0xb8f0c8, 0.1, 0.4);
      p.sprite.position.copy(p.pos); p.sprite.material.rotation += dt * 6;
      activeLights.push(p);
      // collisions : boucliers, acteurs, murs
      const seg = this._v.copy(p.pos).sub(p.prev); const L = seg.length(); if (L < 1e-5) continue; seg.divideScalar(L);
      let bestT = L + 1e-3, hitActor = null, hitShield = null;
      for (const a of g.actorsForSpells(p)) {
        if (a.shieldUp && !def.unblockable) {
          const t = raySphere(p.prev.x, p.prev.y, p.prev.z, seg.x, seg.y, seg.z, a.pos.x, a.pos.y + 1.1, a.pos.z, a.shieldR || 1.25);
          if (t < bestT) { bestT = t; hitShield = a; hitActor = null; continue; }
        }
        const t = raySphere(p.prev.x, p.prev.y, p.prev.z, seg.x, seg.y, seg.z, a.pos.x, a.pos.y + (a.hitY || 1.1), a.pos.z, (a.hitR || 0.55) + def.radius);
        if (t < bestT) { bestT = t; hitActor = a; hitShield = null; }
      }
      const wall = col.raycast(p.prev.x, p.prev.y, p.prev.z, seg.x, seg.y, seg.z, Math.min(bestT, L), s => s.kind !== 'grate' && s.kind !== 'rail');
      // sceaux / runes cibles de sorts (énigmes)
      const tgt = g.spellTargetHit(p, seg, Math.min(bestT, L));
      if (tgt) { g.onSpellTarget(tgt, p); this.impact(p, tgt.pos, null); continue; }
      if (wall && wall.t < bestT) { const hp = this._w.copy(p.prev).addScaledVector(seg, wall.t); this.impact(p, hp, null); g.onSpellHitWorld(p, hp, wall.solid); continue; }
      if (hitShield) { g.onShieldHit(hitShield, p); continue; }
      if (hitActor) { const hp = this._w.copy(p.prev).addScaledVector(seg, bestT); this.impact(p, hp, hitActor); g.applySpell(hitActor, p); continue; }
    }
    // les 3 lumières suivent les projectiles les plus récents
    activeLights.sort((a, b) => a.t - b.t);
    for (let i = 0; i < this.lights.length; i++) { const l = this.lights[i], p = activeLights[i]; if (p) { l.visible = true; l.position.copy(p.pos); l.color.set(p.def.color); l.intensity = p.spell === 'avada' ? 60 : 25; l.distance = 9; } else { l.visible = false; l.intensity = 0; } }
  }
  impact(p, at, actor) {
    const g = this.game, c = p.def.color;
    g.fx.spark(at.x, at.y, at.z, c, p.spell === 'avada' ? 60 : 24, p.spell === 'avada' ? 7 : 4.5, 0.6, 0.16, 0.3);
    g.fx.ring(at.x, at.y, at.z, c, p.spell === 'avada' ? 3 : 1.4, 0.4, p.vel.clone().normalize());
    g.audio.impact(p.spell, at);
    this.kill(p);
  }
  kill(p) { p.active = false; p.sprite.visible = false; }
  clear() { for (const p of this.pool) this.kill(p); }
}

// ---------------- Bouclier (Protego) ----------------
class ShieldMesh {
  constructor(scene, color, radius) {
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
      uniforms: { uCol: { value: new THREE.Color(color || 0x6fa8ff) }, uA: { value: 0 }, uTime: { value: 0 }, uFlash: { value: 0 } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz); vP = position; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'uniform vec3 uCol; uniform float uA, uTime, uFlash; varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.5); float hex = 0.5+0.5*sin(vP.x*18.0+uTime*2.0)*sin(vP.y*18.0-uTime*1.5)*sin(vP.z*18.0); vec3 c = uCol*(f*1.6 + 0.12 + hex*0.15*f) + vec3(1.0)*uFlash*f; gl_FragColor = vec4(c*uA, 1.0); }',
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(radius || 1.25, 28, 18), this.mat); this.mesh.visible = false; this.mesh.renderOrder = 9; scene.add(this.mesh);
    this.a = 0; this.flash = 0;
  }
  update(dt, on, pos, t) {
    this.a = damp(this.a, on ? 1 : 0, 12, dt); this.flash = Math.max(0, this.flash - dt * 4);
    this.mesh.visible = this.a > 0.02; this.mesh.position.set(pos.x, pos.y + 1.1, pos.z);
    this.mat.uniforms.uA.value = this.a; this.mat.uniforms.uTime.value = t; this.mat.uniforms.uFlash.value = this.flash;
  }
}
