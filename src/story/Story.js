// ============================================================================
// Mise en scène : quels personnages sont présents, où, avec quel comportement,
// selon le chapitre et la progression. Gère aussi les confrontations, les
// pierres de garde, les sceaux de la tour et les interventions des boss.
// ============================================================================
'use strict';

class AllyBrain {
  constructor(a, cfg) { this.a = a; this.combat = new EnemyAI(a, Object.assign({ reinforce: false }, cfg)); this.combat.mode = 'patrol'; this.follow = cfg.followPlayer; }
  update(dt) {
    const a = this.a, g = a.game;
    let near = null, bd = 18;
    for (const o of g.actors) { if (!o.hostile) continue; const d = a.distTo(o.pos); if (d < bd && Math.abs(o.pos.y - a.pos.y) < 6) { bd = d; near = o; } }
    if (near) { this.combat.mode = 'combat'; this.combat.update(dt); return; }
    this.combat.mode = 'patrol'; a.aiming = false;
    if (this.follow && this.follow()) {
      const t = g.player.pos; const d = a.distTo(t);
      if (Math.abs(t.y - a.pos.y) > 4 && d > 12 || d > 30) { // rattrape le joueur (escaliers, transitions)
        const off = (a.cfg.slot || 1) * 1.2; a.teleport(t.x - Math.sin(g.player.yaw) * -1.5 + off * 0.5, t.y + 0.1, t.z - Math.cos(g.player.yaw) * -1.5 + off * 0.3);
        g.fx.mist(a.pos.x, a.pos.y + 1, a.pos.z, 0x111111, 20, 1); return;
      }
      if (d > 3 + (a.cfg.slot || 0)) { a.moveToward(t.x, t.z, d > 7 ? 5 : 2.8, dt); a.faceTo(t, dt); } else a.stop(dt);
    } else { a.moveToward(a.home.x, a.home.z, 2, dt); if (a.distTo(a.home) < 0.5) a.facing = dampAngle(a.facing, a.homeFacing, 2, dt); }
    a.animState = 'idle';
  }
}

class Story {
  constructor(game) { this.g = game; this.syncT = 0; this.targets = []; this.wards = []; this.seals = []; }
  get F() { return this.g.state.flags; }
  stepIdx(q) { return this.g.quests.isActive(q) ? (this.g.state.quests.step[q] || 0) : (this.g.quests.isDone(q) ? 99 : -1); }
  M(name) { const m = this.g.world.markers[name]; return m ? { x: m.x, y: m.y, z: m.z, ry: m.ry } : null; }

  setup() {
    const g = this.g, W = g.world;
    // s'agenouiller devant le Maître (il parle depuis l'autre côté du gouffre)
    W.addInteract({ id: 'kneel', pos: new THREE.Vector3(46, -5, 31.5), r: 2.6, zone: 'lair', prompt: () => this.stepIdx('m3_deatheaters') === 5 ? 'S’incliner devant le Seigneur des Ténèbres' : null,
      use: () => { const v = this.actor('voldemort'); g.dialogue.start('voldemort', v || null); } });
    // chaudrons : préparation des potions
    W.cauldrons.forEach((c, i) => W.addInteract({ id: 'cauldron' + i, pos: new THREE.Vector3(c.x, c.y + 0.4, c.z), r: 2.0, prompt: () => 'Préparer une potion au chaudron', use: () => g.openUI('cauldron') }));
    // pierres de garde
    const wardDefs = [['ward1', 'Grande Salle'], ['ward2', 'Grand escalier'], ['ward3', 'Bureau du directeur']];
    for (const [id, label] of wardDefs) {
      const m = W.markers[id]; const grp = new THREE.Group(); grp.position.set(m.x, m.y, m.z);
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 1.9, 6), W.mats.marble || W.mats.stone); stone.position.y = 0.95; stone.castShadow = true; grp.add(stone);
      const rune = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 8, 32), new THREE.MeshBasicMaterial({ color: 0x9fc4ff, transparent: true, opacity: 0.9, toneMapped: false })); rune.position.y = 1.0; rune.rotation.x = Math.PI / 2; grp.add(rune);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: SpellSystem.glowTexture(), color: 0x9fc4ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.7 })); glow.scale.setScalar(2.2); glow.position.y = 1.1; grp.add(glow);
      g.scene.add(grp);
      const solid = W.col.add(m.x - 0.45, m.x + 0.45, m.y, m.y + 1.9, m.z - 0.45, m.z + 0.45, { kind: 'furniture' });
      const w = { kind: 'ward', id, label, grp, rune, glow, stone, solid, pos: new THREE.Vector3(m.x, m.y + 1.0, m.z), r: 0.75, hp: 80, maxHp: 80, broken: !!this.F['ward_' + id] };
      if (w.broken) this.breakWard(w, true);
      this.wards.push(w); this.targets.push(w);
    }
    // sceaux de la tour
    for (const s of W.named.seals) { const t = Object.assign(s, { kind: 'seal', r: 0.35 }); this.seals.push(t); this.targets.push(t); }
  }
  wardActive(w) { return !w.broken && this.g.quests.isActive('m4_betrayal'); }
  breakWard(w, instant) {
    w.broken = true; this.F['ward_' + w.id] = true; w.rune.visible = false; w.glow.visible = false;
    w.stone.material = this.g.world.mats.dungeon || w.stone.material; w.stone.scale.set(1, 0.45, 1); w.stone.position.y = 0.42; w.stone.rotation.z = 0.12;
    w.solid.top = w.solid.bottom + 0.85;
    if (instant) return;
    const g = this.g; g.fx.spark(w.pos.x, w.pos.y, w.pos.z, 0x9fc4ff, 120, 6, 1.2, 0.18, 0.4); g.fx.ring(w.pos.x, w.pos.y, w.pos.z, 0x9fc4ff, 6, 0.8); g.camera.addShake(0.8); g.audio.grind(1.2); g.audio.impact('avada', w.pos);
    const n = this.wards.filter(x => x.broken).length;
    g.ui.toast(n < 3 ? 'La pierre de garde « ' + w.label + ' » se brise. (' + n + '/3)' : 'La dernière pierre se brise. Les protections de Poudlard s’effondrent !', 5);
    g.emit('ward', w.id); g.addXP(60);
    if (n >= 3) { g.renderer.setEffects({ uLegi: 0.6 }); g.legiFxT = 2; }
  }
  // ----- cibles de sorts (pierres de garde, sceaux) -----
  spellTargetHit(p, seg, maxT) {
    for (const t of this.targets) {
      if (t.kind === 'ward' && !this.wardActive(t)) continue;
      if (t.kind === 'seal' && (t.lit || !this.g.quests.isActive('m5_tower') && !this.g.state.flags.freeRoam)) continue;
      const tt = raySphere(p.prev.x, p.prev.y, p.prev.z, seg.x, seg.y, seg.z, t.pos.x, t.pos.y, t.pos.z, t.r + p.def.radius);
      if (tt <= maxT) return t;
    }
    return null;
  }
  onSpellTarget(t, p) {
    const g = this.g; if (p.caster !== g.playerTarget) return;
    if (t.kind === 'ward') {
      const dmg = p.spell === 'avada' ? 80 : p.spell === 'sectumsempra' ? 30 : p.def.dmg || 0;
      if (!dmg) { g.ui.toast('La pierre absorbe le sort sans effet.', 2); return; }
      t.hp -= dmg; t.rune.material.color.setHSL(0.6, 0.6, 0.4 + t.hp / t.maxHp * 0.3); g.camera.addShake(0.2);
      if (t.hp <= 0) this.breakWard(t);
    } else if (t.kind === 'seal') {
      if (p.spell === t.spell) this.lightSeal(t); else { g.ui.toast('Le sceau rejette ' + p.def.name + '.', 2); g.audio.locked(); }
    }
  }
  lightSeal(s) {
    const g = this.g; if (s.lit) return; s.lit = true; s.mesh.material.opacity = 1; g.fx.spark(s.pos.x, s.pos.y, s.pos.z, s.mesh.material.color.getHex(), 40, 2.5, 0.8, 0.12); g.audio.click();
    const n = this.seals.filter(x => x.lit).length; g.ui.toast('Sceau allumé (' + n + '/3)', 2);
    if (n >= 3) { this.F.astroOpen = true; const d = g.world.named.astroDoor; d.locked = false; d.setOpen(true, g); g.discoverSecret('seals', 'La serrure aux trois sceaux'); g.emit('flag', 'astroOpen'); }
  }
  // ----- distribution des personnages -----
  cast() {
    const g = this.g, S = g.state, F = this.F, ch = S.chapter, M = n => this.M(n), out = [];
    const add = (c) => { if (F['dead_' + c.id]) return; out.push(c); };
    const talkSeen = k => F['talk_' + k];
    const free = ch >= 6;
    // --- chapitre 1 : armures des cachots ---
    if (g.quests.isActive('m1_dungeons') && this.stepIdx('m1_dungeons') === 0) {
      add({ id: 'armor1', char: 'armor', at: { x: 14, y: 0, z: 0, ry: -Math.PI / 2 }, faction: 'enemy', ai: 'enemy', hp: 70, melee: true, patrol: [{ x: 9, z: 0 }, { x: 19, z: 0.5 }], xp: 40, dissolve: true, dissolveColor: 0xd9a441, speed: 1.8, runSpeed: 3.6, sight: 14, dodgeChance: 0, meleeDmg: 13, zone: 'corridor' });
      add({ id: 'armor2', char: 'armor', at: { x: 38, y: 0, z: 0, ry: Math.PI / 2 }, faction: 'enemy', ai: 'enemy', hp: 70, melee: true, patrol: [{ x: 34, z: 0.5 }, { x: 47, z: -0.5 }], xp: 40, dissolve: true, dissolveColor: 0xd9a441, speed: 1.8, runSpeed: 3.6, sight: 14, dodgeChance: 0, meleeDmg: 13, zone: 'corridor' });
      add({ id: 'armor3', char: 'armor', at: { x: 54, y: 0, z: 0, ry: Math.PI / 2 }, faction: 'enemy', ai: 'enemy', hp: 60, spells: ['stone'], range: 13, patrol: [{ x: 51, z: 0 }, { x: 58, z: 0 }], xp: 40, dissolve: true, dissolveColor: 0xd9a441, speed: 1.8, sight: 16, dodgeChance: 0.1, castRate: 2.6, zone: 'corridor' });
    }
    // --- Réserve : gardiens spectraux ---
    if (F.dialsSolved && ch <= 5) {
      add({ id: 'rspec1', char: 'spectre', at: { x: 124, y: 16, z: -46, ry: Math.PI / 2 }, faction: 'enemy', ai: 'enemy', hp: 55, spells: ['dark'], xp: 50, dissolve: true, patrol: [{ x: 123, z: -48 }, { x: 127, z: -38 }], speed: 2.4, dodgeChance: 0.5, zone: 'library', flying: true });
      add({ id: 'rspec2', char: 'spectre', at: { x: 126, y: 16, z: -30, ry: Math.PI / 2 }, faction: 'enemy', ai: 'enemy', hp: 55, spells: ['dark'], xp: 50, dissolve: true, patrol: [{ x: 125, z: -26 }, { x: 125, z: -36 }], speed: 2.4, dodgeChance: 0.5, zone: 'library', flying: true });
    }
    // --- Hagrid ---
    if (ch === 2 || ch === 3) add({ id: 'hagrid', char: 'hagrid', at: M('hagrid_post'), ai: 'npc', zone: 'entrance', dialogue: g2 => g2.quests.isActive('sq_lantern') && this.stepIdx('sq_lantern') === 1 ? 'hagrid_lantern' : !talkSeen('hagrid') ? 'hagrid2' : 'idle' });
    if (ch === 4 || ch === 5) add({ id: 'hagrid4', char: 'hagrid', at: M('hagrid_post'), ai: 'npc', zone: 'entrance', hp: 240, boss: true, bossType: 'hagrid', xp: 200, confront: () => this.stepIdx('m4_betrayal') === 0, confrontDlg: 'hagrid4', koState: 'defeat', dialogue: null, meleeDmg: 20 });
    if (free) add({ id: 'hagridF', char: 'hagrid', at: M('hagrid_post'), ai: 'npc', zone: 'entrance', dialogue: 'idle' });
    // --- McGonagall ---
    if (ch === 2 || ch === 3) add({ id: 'mcg', char: 'mcgonagall', at: M('mcgonagall_post'), ai: 'npc', zone: 'grandstair', patrol: [{ x: 84, z: -43.5 }, { x: 80, z: -44.5 }], speed: 1.1, dialogue: () => !talkSeen('mcgonagall') ? 'mcg2' : 'idle' });
    if (ch === 4 || ch === 5) add({ id: 'mcg4', char: 'mcgonagall', at: M('mcgonagall_post'), ai: 'npc', zone: 'grandstair', hp: 300, boss: true, bossType: 'mcgonagall', canShield: true, shieldColor: 0x7fd0a0, xp: 250, confront: () => this.stepIdx('m4_betrayal') === 2, confrontDlg: 'mcg4', koState: 'kneel', talkKO: true, dialogue: () => 'mcg_defeated' });
    if (free) add({ id: 'mcgF', char: 'mcgonagall', at: M('mcgonagall_post'), ai: 'npc', zone: 'grandstair', dialogue: 'idle' });
    // --- Dumbledore ---
    if (ch === 2) add({ id: 'dumb2', char: 'dumbledore', at: M('dais'), ai: 'npc', zone: 'greathall', dialogue: () => !talkSeen('dumbledore') ? 'dumbledore2' : 'idle', important: true, idleAnim: 'arms' });
    if (ch === 5 && this.stepIdx('m5_tower') >= 2 && !F.dumbDown) add({ id: 'dumb5', char: 'dumbledore', at: M('dumbledore_top'), ai: 'npc', zone: 'astroTower', hp: 650, boss: true, bossType: 'dumbledore', canShield: true, shieldColor: 0xffd27a, xp: 500, confront: () => this.stepIdx('m5_tower') === 4, confrontDlg: 'dumbledore5', koState: 'kneel', dialogue: null });
    // --- élèves ---
    const studentHome = { harry: { at: { x: 85, y: 8, z: -36, ry: Math.PI }, zone: 'grandstair', patrol: [{ x: 80, z: -36 }, { x: 90, z: -37 }] }, hermione: { at: M('hermione_post'), zone: 'library' }, ron: { at: { x: 24, y: 8, z: -47, ry: 0 }, zone: 'greathall' }, ginny: { at: { x: 26, y: 8, z: -38.5, ry: Math.PI }, zone: 'greathall' } };
    const studentDlg = { harry: () => !talkSeen('harry') ? 'harry2' : 'idle', hermione: () => !talkSeen('hermione') ? 'hermione2' : 'idle',
      ron: () => g.quests.isActive('sq_ron') && this.stepIdx('sq_ron') === 1 ? 'ron_quill' : !talkSeen('ron') ? 'ron2' : 'idle',
      ginny: () => g.quests.isActive('sq_ginny') && this.stepIdx('sq_ginny') === 1 ? 'ginny_notebook' : !talkSeen('ginny') ? 'ginny2' : 'idle' };
    for (const k of ['harry', 'hermione', 'ron', 'ginny']) {
      const h = studentHome[k];
      if (ch >= 2 && ch <= 4) add({ id: k, char: k, at: h.at, ai: 'npc', zone: h.zone, patrol: h.patrol, speed: 1.2, dialogue: studentDlg[k] });
      if (free) add({ id: k + 'F', char: k, at: h.at, ai: 'npc', zone: h.zone, dialogue: 'idle' });
    }
    if (ch === 5) {
      const pos = { hermione: { x: 106, y: 16, z: -40, ry: -Math.PI / 2 }, ron: { x: 110, y: 16, z: -30, ry: -Math.PI / 2 }, ginny: { x: 112, y: 16, z: -47, ry: -Math.PI / 2 } };
      for (const k in pos) add({ id: k + '5', char: k, at: pos[k], faction: 'enemy', ai: 'enemy', zone: 'library', hp: 55, spells: ['jinx'], canShield: true, shieldChance: 0.25, dodgeChance: 0.45, castRate: 2.5, range: 14, xp: 60, koState: 'defeat', reinforce: true });
    }
    // --- Drago ---
    if (ch >= 2 && ch <= 5) add({ id: 'draco', char: 'draco', at: M('draco_post'), ai: 'npc', zone: 'c7', dialogue: () => (g.quests.isActive('m2_hall') && this.stepIdx('m2_hall') === 2) ? 'draco2' : (g.quests.isActive('m5_tower') && this.stepIdx('m5_tower') === 0) ? 'draco5' : 'idle', idleAnim: 'arms' });
    if (free) add({ id: 'dracoF', char: 'draco', at: M('draco_post'), ai: 'npc', zone: 'c7', dialogue: 'idle' });
    // --- Bellatrix ---
    if (ch === 3 && !F.bellaGone) add({ id: 'bella', char: 'bellatrix', at: { x: 65.5, y: 16, z: -67, ry: Math.PI / 2 }, ai: 'npc', zone: 'ror', hp: 220, boss: true, bossType: 'bellatrix', canShield: true, shieldColor: 0xc040ff, xp: 150, koState: 'kneel', important: true,
      dialogue: () => this.stepIdx('m3_deatheaters') === 0 ? 'bella1' : this.stepIdx('m3_deatheaters') === 2 ? 'bella2' : null, talkKO: true });
    // --- Voldemort ---
    if (g.quests.isActive('m3_deatheaters')) add({ id: 'voldemort', char: 'voldemort', at: M('lair_voldemort'), ai: 'npc', zone: 'lair', important: true, idleAnim: 'arms', dialogue: () => this.stepIdx('m3_deatheaters') === 5 ? 'voldemort' : this.stepIdx('m3_deatheaters') === 7 ? 'altar' : null, avadaResist: true, imperiusImmune: true });
    // --- spectres du repaire (défi) ---
    if (g.quests.isActive('ch_lair')) for (let i = 0; i < 3; i++) add({ id: 'lspec' + i, char: 'spectre', at: { x: 40 + i * 5, y: -6, z: 44 + (i % 2) * 2, ry: Math.PI }, faction: 'enemy', ai: 'enemy', zone: 'lair', hp: 70, spells: ['dark'], xp: 70, dissolve: true, dodgeChance: 0.5, castRate: 2, range: 15, flying: true });
    // --- Mangemorts alliés ---
    if (ch === 5) for (let i = 0; i < 2; i++) add({ id: 'de' + i, char: 'deatheater', at: { x: 84.5 + i * 2, y: 16, z: -58 - i, ry: Math.PI }, faction: 'ally', ai: 'ally', zone: 'c7', hp: 120, spells: ['dark'], canShield: true, shieldChance: 0.3, slot: i + 1, followPlayer: () => this.F.alliesFollow, dialogue: 'idle', lookAtPlayer: true });
    if (free) for (let i = 0; i < 2; i++) add({ id: 'deF' + i, char: 'deatheater', at: { x: 58 + i * 8, y: 8, z: -40, ry: 0 }, faction: 'ally', ai: 'npc', zone: 'entrance', dialogue: 'idle' });
    // --- exploration libre : armures d'entraînement dans les cachots ---
    if (free) for (let i = 0; i < 2; i++) out.push({ id: 'fArmor' + i, char: 'armor', at: { x: 20 + i * 18, y: 0, z: 0, ry: 0 }, faction: 'enemy', ai: 'enemy', hp: 80, melee: i === 0, spells: ['stone'], patrol: [{ x: 14 + i * 18, z: 0 }, { x: 26 + i * 18, z: 0 }], xp: 30, dissolve: true, dissolveColor: 0xd9a441, dodgeChance: 0.1, zone: 'corridor', noPersist: true });
    return out;
  }
  sync() {
    const g = this.g; const want = this.cast(); const ids = new Set(want.map(c => c.id));
    for (const a of g.actors.slice()) { if (a.cfg.dynamic) continue; if (!ids.has(a.id)) { a.remove(); g.actors.splice(g.actors.indexOf(a), 1); if (g.bossActor === a) g.bossActor = null; } }
    for (const c of want) { if (g.actors.find(a => a.id === c.id)) continue; if (g.tempDead[c.id] > g.time) continue; this.spawn(c); }
  }
  spawn(c) {
    const g = this.g; const p = c.at || { x: 0, y: 0, z: 0 };
    const cfg = Object.assign({}, c, { pos: { x: p.x, y: p.y + 0.05, z: p.z }, ry: p.ry !== undefined ? p.ry : 0 });
    const ai = cfg.ai; if (ai === 'ally') cfg.ai = null;
    const a = new Actor(g, cfg);
    if (ai === 'ally') a.ai = new AllyBrain(a, cfg);
    a.talkable = !!c.dialogue; a.koState = c.koState;
    if (this.F['ko_' + c.id]) { a.ko = true; a.hp = 0; a.faction = 'neutral'; a.talkable = !!c.talkKO; if (a.ai && !(a.ai instanceof NpcBrain)) a.ai = new NpcBrain(a, cfg); }
    if (c.dissolve) a.dissolve = true; if (c.dissolveColor) a.dissolveColor = c.dissolveColor;
    g.actors.push(a); return a;
  }
  actor(id) { return this.g.actors.find(a => a.id === id || a.char === id); }
  // un personnage devient adversaire (après sa réplique)
  hostile(char) {
    const g = this.g; const a = this.g.actors.find(x => x.char === char && !x.ko && x.cfg.boss); if (!a) return;
    a.faction = 'enemy'; a.baseFaction = 'enemy'; a.talkable = false; a.ai = AI.create(a, 'boss', a.cfg);
    if (!a.shield && a.cfg.canShield) a.shield = new ShieldMesh(g.scene, a.cfg.shieldColor || 0x9fc4ff, a.shieldR);
    g.bossActor = a; g.audio.setCombat(1); g.ui.bossBar(a);
  }
  bellaDuel() { this.hostile('bellatrix'); this.g.ui.toast('Duel d’entraînement : Bellatrix ne vous épargnera pas pour autant.', 4); }
  leave(char) {
    const g = this.g; const a = this.actor(char); if (!a) return;
    for (let i = 0; i < 6; i++) g.fx.mist(a.pos.x, a.pos.y + 0.3 + i * 0.3, a.pos.z, 0x0a0a0a, 12, 1.2);
    g.audio.whoosh(); a.remove(); g.actors.splice(g.actors.indexOf(a), 1); if (g.bossActor === a) g.bossActor = null;
  }
  voldemortGifts() {
    const g = this.g; for (const s of ['endoloris', 'imperium', 'avada', 'smoke']) g.unlockSpell(s, true);
    g.cine.play('smoke', () => g.ui.toast('Nouveaux pouvoirs : Endoloris, Imperium, Avada Kedavra et Vol de fumée noire (F). Assignez-les dans le grimoire (Tab).', 7));
  }
  // un adversaire nommé est vaincu
  onDefeat(a) {
    const g = this.g, F = this.F;
    if (a.char === 'hagrid') { F.hagridDown = true; g.ui.subtitle('Hagrid', 'Vous… vous auriez pas dû…', 3); }
    if (a.char === 'mcgonagall') { a.talkable = true; g.ui.toast('McGonagall est à terre. Elle connaît le mot de passe de la gargouille.', 4); }
    if (a.char === 'bellatrix') { setTimeout(() => { a.ko = false; a.hp = a.maxHp; a.faction = 'neutral'; a.baseFaction = 'neutral'; a.ai = new NpcBrain(a, a.cfg); a.talkable = true; F['ko_' + a.id] = false; g.ui.bossBar(null); g.bossActor = null; }, 2200); }
    if (a.char === 'dumbledore') { F.dumbDown = true; }
  }
  onBossPhase(a, phase) {
    const g = this.g;
    if (a.char === 'dumbledore' && phase === 2 && !this.F.bellaHelp) {
      this.F.bellaHelp = true; const b = this.spawn({ id: 'bella5', char: 'bellatrix', at: { x: a.pos.x + 6, y: 40, z: a.pos.z + 8 }, faction: 'ally', ai: 'ally', hp: 200, spells: ['dark'], canShield: true, dynamic: true, important: true, avadaResist: true });
      g.fx.mist(b.pos.x, b.pos.y + 1, b.pos.z, 0x000000, 60, 2); g.ui.subtitle('Bellatrix Lestrange', 'Le vieil homme est à nous, Severus ! Ne le laisse pas respirer !', 4); g.audio.say('Bellatrix Lestrange', 'Le vieil homme est à nous, Severus !');
    }
    if (a.char === 'dumbledore' && phase === 3 && !this.F.harryHelp) {
      this.F.harryHelp = true; const h = this.spawn({ id: 'harry5', char: 'harry', at: { x: a.pos.x - 4, y: 40, z: a.pos.z + 5 }, faction: 'enemy', ai: 'enemy', hp: 60, spells: ['jinx'], canShield: true, shieldChance: 0.3, dodgeChance: 0.5, dynamic: true, koState: 'defeat', xp: 80 });
      g.fx.spark(h.pos.x, h.pos.y + 1, h.pos.z, 0xc0d8ff, 50, 3, 1, 0.12); g.ui.subtitle('Harry Potter', 'Professeur ! Je suis là ! Rogue, vous n’irez pas plus loin !', 4); g.audio.say('Harry Potter', 'Rogue, vous n’irez pas plus loin !');
    }
    if (a.char === 'dumbledore') g.ui.toast(phase === 2 ? 'Dumbledore appelle les armures du château.' : 'Dumbledore libère toute sa puissance.', 3);
    if (a.char === 'mcgonagall' && phase === 2) g.ui.subtitle('Minerva McGonagall', 'Armures du château, à moi !', 3);
  }
  onEvent(type, id) {
    const g = this.g;
    if (type === 'talk' && id) this.F['talk_' + id] = true;
    if (type === 'interact' && id === 'altar' && !this._altar) { this._altar = true; setTimeout(() => { this._altar = false; }, 500); }
    if (type === 'interact' && id === 'pensieve') { g.renderer.setEffects({ uLegi: 1 }); g.legiFxT = 3; setTimeout(() => g.dialogue.start('pensieve', null), 400); }
    if (type === 'interact' && id === 'secretShelf') g.cine.play('secret');
    if (type === 'zone' && id === 'lair' && this.stepIdx('m3_deatheaters') === 4 && !this.F.cineVold) { this.F.cineVold = true; g.cine.play('voldemort'); }
    if (type === 'flag' && id === 'astroTop' && !this.F.cineTower) { this.F.cineTower = true; g.cine.play('tower'); }
  }
  update(dt) {
    const g = this.g, P = g.player, F = this.F;
    this.syncT -= dt; if (this.syncT <= 0) { this.syncT = 0.5; this.sync(); }
    // confrontations : la réplique se déclenche à l'approche
    if (g.mode === 'play' && !g.cinematic) for (const a of g.actors) {
      const c = a.cfg; if (!c.confront || a.ko || a.faction === 'enemy' || F['conf_' + a.id + '_' + g.state.chapter]) continue;
      if (!c.confront()) continue;
      if (a.distTo(P.pos) < 9 && Math.abs(a.pos.y - P.pos.y) < 3) { F['conf_' + a.id + '_' + g.state.chapter] = true; g.dialogue.start(c.confrontDlg, a); break; }
    }
    // si une confrontation a été interrompue (chargement), rendre l'adversaire hostile directement
    for (const a of g.actors) { const c = a.cfg; if (c.confront && !a.ko && a.faction !== 'enemy' && F['conf_' + a.id + '_' + g.state.chapter] && g.mode === 'play' && !g.dialogue.active) this.hostile(a.char); }
    // gouffre du repaire franchi
    if (g.quests.isActive('m3_deatheaters') && this.stepIdx('m3_deatheaters') === 6 && g.world.currentZone === 'lair' && P.pos.z > 40 && P.grounded && !P.smoke) { g.emit('flag', 'chasmCrossed'); }
    // sommet de la tour
    if (g.quests.isActive('m5_tower') && this.stepIdx('m5_tower') === 3 && P.pos.y > 39 && g.world.currentZone === 'astroTower') { F.astroTop = true; g.emit('flag', 'astroTop'); }
    // Lumos allume le premier sceau quand on le regarde de près
    if (g.lumosOn && g.quests.isActive('m5_tower')) { const s = this.seals[0]; if (s && !s.lit) { const d = P.pos.distanceTo(s.pos); if (d < 5) this.lightSeal(s); } }
    // animation des pierres de garde
    for (const w of this.wards) { if (w.broken) continue; const on = this.wardActive(w); w.rune.rotation.z += dt * (on ? 1.5 : 0.3); w.rune.position.y = 1.0 + Math.sin(g.time * 1.3) * 0.08; w.glow.material.opacity = on ? 0.5 + 0.2 * Math.sin(g.time * 3) : 0.15; }
  }
}
