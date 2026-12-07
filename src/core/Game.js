// ============================================================================
// Game : boucle principale, modes (menu, jeu, dialogue, cinématique, interface,
// pause, défaite), combat, sorts, potions, progression, réputation, zones,
// interactions et sauvegardes. Reprend la structure de boucle de Harbor
// Skirmish (pas de temps borné, rendu, suivi des performances).
// ============================================================================
'use strict';

class Game {
  constructor(canvas) {
    this.canvas = canvas; this.mode = 'loading'; this.time = 0; this.cinematic = false;
    this.settings = SaveManager.loadSettings();
    this.actors = []; this.pickups = []; this.ingSpots = []; this.navCache = {}; this.tempDead = {};
    this.buffs = { invisible: 0, speed: 0, resist: 0, felix: 0, regen: 0, poly: 0 };
    this.cd = {}; this.lockTarget = null; this.aiming = false; this.lumosOn = false; this.legiFxT = 0; this.combatT = 0; this.shieldT = 0; this.hudT = 0; this.autoT = 0;
    this.bossActor = null; this._v = new THREE.Vector3(); this._w = new THREE.Vector3(); this._o = new THREE.Vector3();
    this.state = newState();
  }
  // ------------------------------------------------------------------ démarrage
  async boot(onProgress) {
    const S = this.settings; const prog = (a, b) => (k, label) => onProgress(a + (b - a) * k, label);
    Input.init(this.canvas); Input.layout = S.layout || 'azerty'; if (S.bindings) Input.bindings = Object.assign(JSON.parse(JSON.stringify(DEFAULT_BINDINGS)), S.bindings); Input.invertY = !!S.invertY;
    this.renderer = new GameRenderer(this.canvas, S.quality);
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2(0x080a0c, QUALITY[S.quality].fogDensity || 0.02);
    onProgress(0.02, 'Préparation des matériaux');
    this.mats = await Materials.build(S.quality, prog(0.02, 0.45));
    this.world = new World(this.scene, this.mats, S.quality);
    await Castle.build(this.world, prog(0.45, 0.85));
    onProgress(0.87, 'Lumières et ciel nocturne');
    this.hemi = new THREE.HemisphereLight(0x8aa0c0, 0x1a1612, 1.1); this.scene.add(this.hemi);
    const moon = this.moon = new THREE.DirectionalLight(0x9fb4d8, 0.8); moon.castShadow = QUALITY[S.quality].shadows; moon.shadow.mapSize.set(QUALITY[S.quality].shadowMap, QUALITY[S.quality].shadowMap);
    const sc = moon.shadow.camera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.far = 220; moon.shadow.bias = -0.0005; this.scene.add(moon); this.scene.add(moon.target);
    this.sky = new NightSky(this.scene);
    this.dust = new Dust(this.scene, QUALITY[S.quality].dust || 600);
    this.lumos = new THREE.PointLight(0xfff0c8, 0, 16, 1.6); this.scene.add(this.lumos);
    this.lumosSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: SpellSystem.glowTexture(), color: 0xfff2c0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); this.lumosSprite.scale.setScalar(0.35); this.lumosSprite.visible = false; this.scene.add(this.lumosSprite);
    this.darkMark = Cinematics.makeDarkMark(); this.darkMark.visible = false; this.scene.add(this.darkMark);
    onProgress(0.9, 'Personnages et magie');
    this.fx = new FX(this.scene, S.quality);
    this.player = new Player(this); this.camera = new CameraController(this); this.camera.baseFov = S.fov || 72; this.scene.add(this.camera.cam);
    const P = this.player; this.playerTarget = { isPlayer: true, pos: P.pos, get shieldUp() { return P.shield; }, shieldR: 1.25, hitR: 0.42, hitY: 1.1, get alive() { return !P.dead; }, faction: 'player', name: 'Severus Rogue', height: 1.8 };
    this.spells = new SpellSystem(this);
    this.inv = new Inventory(this); this.quests = new QuestManager(this); this.dialogue = new DialogueManager(this);
    this.story = new Story(this); this.cine = new Cinematics(this); this.audio = new AudioManager(this); this.save = new SaveManager(this);
    this.ui = new UI(this);
    Secrets.setup(this); this.story.setup();
    onProgress(0.95, 'Compilation des shaders');
    this.player.place(-26.2, 0, 1.2, -Math.PI / 2);
    this.world.showAll(); this.renderer.renderer.compile(this.scene, this.camera.cam);
    this.applySettings();
    addEventListener('resize', () => this.onResize());
    Input.onLockChange = (l) => { if (!l && this.mode === 'play' && !this._noPauseOnUnlock) this.pause(); this._noPauseOnUnlock = false; };
    Input.onCanvasClick = () => { if (this.mode === 'play' && !Input.locked) Input.requestLock(); };
    onProgress(1, 'Prêt');
    this.toMenu();
    this.last = performance.now(); requestAnimationFrame(t => this.frame(t));
  }
  applySettings() {
    const S = this.settings; Input.invertY = !!S.invertY; Input.layout = S.layout;
    this.camera.baseFov = S.fov || 72; this.audio.setVolumes(S); this.renderer.setEffects({});
  }
  setQuality(q) {
    this.settings.quality = q; this.renderer.setQuality(q); const Q = QUALITY[q];
    this.moon.castShadow = Q.shadows; this.moon.shadow.map && this.moon.shadow.map.dispose(); this.moon.shadow.map = null; this.moon.shadow.mapSize.set(Q.shadowMap, Q.shadowMap);
    this.world.lights.setCount(q === 'ultra' ? 14 : q === 'low' ? 5 : 9); this.scene.fog.density = Q.fogDensity || 0.02; this.fx.setQuality && this.fx.setQuality(q);
    this.scene.traverse(o => { if (o.material && o.material.needsUpdate !== undefined) o.material.needsUpdate = true; });
  }
  onResize() { this.renderer.resize(); this.camera.cam.aspect = innerWidth / innerHeight; this.camera.cam.updateProjectionMatrix(); if (this.cine.cam) { this.cine.cam.aspect = innerWidth / innerHeight; this.cine.cam.updateProjectionMatrix(); } }
  // ------------------------------------------------------------------ parties
  toMenu() {
    this.mode = 'menu'; this.clearActors(); Input.releaseLock(); this.cinematic = false;
    this.world.updateVisibility('greathall'); this.world.currentZone = null; this.world.updateVisibility('greathall');
    this.player.model.setVisible(false); this.ui.showMenu(); this.audio.music('menu');
  }
  clearActors() { for (const a of this.actors) a.remove(); this.actors = []; this.spells && this.spells.clear(); this.bossActor = null; this.lockTarget = null; this.ui && this.ui.bossBar(null); }
  newGame() {
    this.state = newState(); this.resetWorldState(); this.ui.hideMenu();
    this.player.place(-26.2, 0, 1.2, -Math.PI / 2); this.player.dead = false; this.camera.mode = 'tp';
    this.quests.start('m1_wake', true); this.enterPlay();
    this.cine.play('intro', () => { this.ui.chapterCard(1); this.quests.S.tracked = 'm1_wake'; });
  }
  continueGame(slot) {
    const data = this.save.read(slot || 'auto') || this.save.read('manual'); if (!data) { this.ui.toast('Aucune sauvegarde trouvée.'); return false; }
    this.ui.hideMenu(); this.loadState(data); this.enterPlay(); this.ui.toast('Partie chargée : ' + (data.label || ''), 3); return true;
  }
  loadState(data) {
    const st = Object.assign(newState(), JSON.parse(JSON.stringify(data.state)));
    this.state = st; this.resetWorldState(); Secrets.restore(this); this.story.wards.forEach(w => { if (st.flags['ward_' + w.id]) this.story.breakWard(w, true); });
    for (const s of this.story.seals) if (st.flags.astroOpen) { s.lit = true; s.mesh.material.opacity = 1; }
    const p = st.pos || { x: -26.2, y: 0, z: 1.2, yaw: -Math.PI / 2 };
    this.player.place(p.x, p.y, p.z, p.yaw); this.player.dead = false; this.camera.mode = st.cameraMode || 'tp';
    for (const it of this.pickups) { it.taken = !!st.flags['took_' + it.id]; it.g.visible = !it.taken; }
    this.story.sync();
  }
  resetWorldState() {
    this.clearActors(); this.cd = {}; for (const k in this.buffs) this.buffs[k] = 0; this.lumosOn = false; this.player.smoke = false; this.player.shield = false; this.fx.clear();
    Secrets.rorPass = { side: 0, count: 0 };
    for (const s of this.ingSpots) { s.ready = true; s.g.visible = true; }
    this.world.currentZone = null;
  }
  enterPlay() { this.mode = 'play'; this.ui.showHUD(true); this.audio.music('explore'); this._noPauseOnUnlock = false; Input.requestLock(); this.player.model.setVisible(true); }
  setMode(m) { if (m === 'dialogue') { this.mode = 'dialogue'; Input.releaseLock(); this._noPauseOnUnlock = true; } else if (m === 'play') { this.mode = 'play'; this.ui.showHUD(true); this._noPauseOnUnlock = false; Input.requestLock(); } else this.mode = m; }
  pause() { if (this.mode !== 'play') return; this.pausedAt = this.time; Input.pressedActions.delete('pause'); this.mode = 'paused'; this._noPauseOnUnlock = true; Input.releaseLock(); this.ui.openPanel('pause'); this.audio.duck(true); }
  resume() { this.ui.closePanel(); this.mode = 'play'; this.audio.duck(false); Input.requestLock(); }
  openUI(name) { if (this.mode !== 'play') return; this.mode = 'ui'; this._noPauseOnUnlock = true; Input.releaseLock(); this.player.shield = false; this.ui.openPanel(name); this.audio.ui(); }
  closeUI() { this.ui.closePanel(); if (this.mode === 'ui' || this.mode === 'paused') { this.mode = 'play'; this.audio.duck(false); Input.requestLock(); } }
  setChapter(n) {
    if (this.state.chapter === n && this._chapSet) return; this._chapSet = true;
    const changed = this.state.chapter !== n; this.state.chapter = n;
    for (const a of this.actors.slice()) if (a.cfg.dynamic) { a.remove(); this.actors.splice(this.actors.indexOf(a), 1); }
    if (changed && this.mode !== 'menu') setTimeout(() => this.ui.chapterCard(n), 600);
    this.story.sync();
  }
  // ------------------------------------------------------------------ boucle
  frame(t) {
    requestAnimationFrame(tt => this.frame(tt));
    let dt = (t - this.last) / 1000; this.last = t; if (!(dt > 0)) dt = 0.016; dt = Math.min(dt, 0.05);
    try { this.update(dt); } catch (e) { console.error(e); window.__errors = (window.__errors || []).concat(String(e && e.stack || e)); }
    Input.endFrame();
  }
  update(dt) {
    const m = this.mode; this.time += dt;
    if (m === 'menu') { if (Input.pressed('pause') && this.ui.panel) this.ui.closePanel(); this.cine.menuCamera(dt); this.renderWorld(dt, this.cine.cam, true); return; }
    if (m === 'loading') return;
    const simulate = m === 'play' || m === 'dialogue' || m === 'cinematic';
    if (m === 'play') this.handleInput(dt);
    else if (m === 'dialogue') this.dialogueInput();
    else if (m === 'ui' || m === 'paused') { if (Input.pressed('pause') && !(m === 'paused' && this.time - (this.pausedAt || 0) < 0.35)) { if (m === 'paused' && this.ui.panel !== 'pause') this.ui.openPanel('pause'); else if (this.ui.panel === 'pause') this.resume(); else this.closeUI(); } else this.ui.panelKeys(); }
    else if (m === 'cinematic') this.cine.input(dt);
    else if (m === 'dead') {}
    if (simulate) {
      this.state.playTime += dt;
      if (m === 'play' || m === 'dialogue') this.player.update(dt, m === 'play');
      else this.player.update(dt, false);
      for (const a of this.actors) a.update(dt);
      for (let i = this.actors.length - 1; i >= 0; i--) if (this.actors[i].removed) { if (this.lockTarget === this.actors[i]) this.lockTarget = null; this.actors.splice(i, 1); }
      this.spells.update(dt); this.fx.update(dt);
      this.updateStats(dt); this.updateZone(); this.updateLumos(dt); this.updateBuffs(dt);
      this.story.update(dt); Secrets.updateRoR(this);
      for (const s of this.ingSpots) if (!s.ready) { s.t -= dt; if (s.t <= 0) { s.ready = true; s.g.visible = true; } }
      for (const it of this.pickups) if (!it.taken) { it.g.rotation.y += dt * 1.5; it.g.position.y += Math.sin(this.time * 2 + it.g.position.x) * 0.0015; if (it.lumos) { const d = it.g.position.distanceTo(this.player.pos); it.revealed = this.lumosOn && d < 8; it.mesh.material.opacity = it.revealed ? 1 : 0.0; it.sp.material.opacity = it.revealed ? 0.8 : 0.0; } it.g.visible = !it.taken && (!it.cond || it.cond()); }
      this.autoT -= dt; if (this.autoT <= 0) { this.autoT = 0.5; this.autoCheck(); this.quests.poll(); }
      this.cd = this.cd || {}; const cdk = this.buffs.felix > 0 ? 1.6 : 1; for (const k in this.cd) this.cd[k] = Math.max(0, this.cd[k] - dt * cdk);
    }
    if (this.legiFxT > 0) { this.legiFxT -= dt; this.renderer.setEffects({ uLegi: clamp(this.legiFxT / 2, 0, 1) }); }
    this.renderer.setEffects({ uSmoke: this.player.smokeK, uHurt: clamp(this.player.hurtT * 2, 0, 1) * 0.8 + (this.state.hp < this.state.maxHp * 0.25 ? 0.25 + 0.1 * Math.sin(this.time * 5) : 0) });
    if (m !== 'cinematic') this.camera.update(dt);
    this.hudT -= dt; if (this.hudT <= 0) { this.hudT = 0.1; this.ui.updateHUD(); }
    this.ui.updateFast(dt);
    this.renderWorld(dt, this.cinematic ? this.cine.cam : this.camera.cam, false);
    this.audio.update(dt);
  }
  renderWorld(dt, cam, menu) {
    const W = this.world, p = cam.position;
    W.update(dt, this.time, p, this.renderer.height); this.sky.update(this.time, p); this.dust.update(this.time, p, this.renderer.height);
    this.fx.setScale(this.renderer.height); if (menu) this.fx.update(dt);
    this.moon.position.set(p.x - 45, p.y + 42, p.z - 78); this.moon.target.position.set(p.x, p.y, p.z);
    if (this.darkMark.visible) { this.darkMark.lookAt(p); this.darkMark.material && (this.darkMark.material.opacity = 0.85 + 0.15 * Math.sin(this.time * 2)); }
    this.renderer.render(this.scene, cam, this.time);
    this.renderer.trackFrame(dt);
  }
  // ------------------------------------------------------------------ entrées
  handleInput(dt) {
    const I = Input, S = this.state, P = this.player;
    if (I.pressed('pause')) { this.pause(); return; }
    if (I.pressed('map')) return this.openUI('map');
    if (I.pressed('inventory')) return this.openUI('inventory');
    if (I.pressed('journal')) return this.openUI('journal');
    if (I.pressed('grimoire')) return this.openUI('grimoire');
    if (I.pressed('skills')) return this.openUI('skills');
    if (I.pressed('camera')) this.camera.toggle();
    if (I.pressed('lumos')) this.toggleLumos();
    if (I.pressed('potion')) this.drinkPotion('heal');
    if (I.pressed('interact')) this.interact();
    if (I.hotbarPressed >= 0) { S.sel = I.hotbarPressed; const sp = S.hotbar[S.sel]; if (sp) this.ui.toast(SPELLS[sp].name, 0.8); else this.ui.toast('Emplacement vide : assignez un sort dans le grimoire (Tab).', 2); }
    if (I.wheel) { const filled = S.hotbar.map((s, i) => s ? i : -1).filter(i => i >= 0); if (filled.length) { let k = filled.indexOf(S.sel); k = (k + (I.wheel > 0 ? 1 : -1) + filled.length) % filled.length; if (k < 0) k = 0; S.sel = filled[k]; } }
    if (I.lockPressed || I.pressed('lock')) this.toggleLock();
    if (this.lockTarget && (!this.lockTarget.hostile || this.lockTarget.distTo(P.pos) > 35)) this.lockTarget = null;
    // Protego
    const wantShield = I.shield && this.hasSpell('protego') && !P.smoke && S.mana > 1;
    if (wantShield && !P.shield) { this.shieldT = 0; this.audio.shield(true); }
    if (!wantShield && P.shield) this.audio.shield(false);
    P.shield = wantShield; if (P.shield) { this.shieldT += dt; S.mana = Math.max(0, S.mana - 7 * (this.skill('def1') ? 0.7 : 1) * dt); }
    // lancer
    if (I.firePressed && !P.shield) { const sp = S.hotbar[S.sel]; if (sp) this.castSpell(sp); }
    this.aiming = P.castLock > 0 || !!this.lockTarget;
  }
  dialogueInput() {
    const I = Input; if (!this.dialogue.active) { this.setMode('play'); return; }
    if (I.pressed('interact') || I.pressed('jump')) this.dialogue.advance();
    if (I.hotbarPressed >= 0) this.dialogue.choose(I.hotbarPressed);
    if (I.pressed('lumos')) this.dialogue.legilimens();
  }
  // ------------------------------------------------------------------ sorts
  hasSpell(id) { return this.state.spells.includes(id); }
  unlockSpell(id, silent) {
    const S = this.state; if (S.spells.includes(id)) return; S.spells.push(id);
    const def = SPELLS[id]; if (!def.toggle && !def.hold && id !== 'protego') { const i = S.hotbar.indexOf(null); if (i >= 0) S.hotbar[i] = id; }
    if (id === 'smoke' && S.hotbar.indexOf('smoke') < 0) { const i = S.hotbar.indexOf(null); if (i >= 0) S.hotbar[i] = 'smoke'; }
    if (!silent) this.ui.toast('Nouveau sort : ' + def.name + ' — ' + def.desc, 5);
    this.audio.levelUp();
  }
  spellCost(id) { let c = SPELLS[id].cost || 0; if (id === 'avada' && this.skill('dark4')) c -= 15; if (id === 'legilimens' && this.skill('exp2')) c -= 6; return c; }
  spellCd(id) { let c = SPELLS[id].cd || 0; if (id === 'avada' && this.skill('dark4')) c -= 10; if (id === 'legilimens' && this.skill('exp2')) c -= 5; return c; }
  trySpendSpell(id, quiet) {
    const S = this.state; if ((this.cd[id] || 0) > 0) { if (!quiet) this.ui.toast(SPELLS[id].name + ' se recharge (' + Math.ceil(this.cd[id]) + ' s).', 1.2); this.audio.locked(); return false; }
    const cost = this.spellCost(id); if (S.mana < cost) { this.ui.toast('Énergie magique insuffisante.', 1.2); this.audio.locked(); return false; }
    S.mana -= cost; this.cd[id] = this.spellCd(id); return true;
  }
  aimPoint(out) {
    const cam = this.camera.cam; const o = cam.getWorldPosition(this._o); const d = cam.getWorldDirection(this._v);
    if (this.lockTarget && this.lockTarget.alive) return this.lockTarget.chestPos(out);
    let best = 120, hitA = null;
    for (const a of this.actors) { if (!a.alive || a.ko || a.removed || !a.model.root.visible) continue; const t = raySphere(o.x, o.y, o.z, d.x, d.y, d.z, a.pos.x, a.pos.y + a.hitY, a.pos.z, a.hitR + 0.35); if (t > 0.5 && t < best) { best = t; hitA = a; } }
    const w = this.world.col.raycast(o.x, o.y, o.z, d.x, d.y, d.z, best, s => s.kind !== 'grate' && s.kind !== 'rail' && !s.seeThrough);
    if (w && w.t < best) { best = w.t; hitA = null; }
    this.aimActor = hitA;
    return out.copy(o).addScaledVector(d, Math.max(best, 2));
  }
  castSpell(id) {
    const S = this.state, P = this.player, def = SPELLS[id];
    if (id === 'lumos') return this.toggleLumos();
    if (id === 'smoke') return this.toggleSmoke();
    if (id === 'protego') { this.ui.toast('Protego : maintenez le clic droit.', 1.5); return; }
    if (P.smoke) { this.ui.toast('Impossible de lancer un sort sous forme de fumée.', 1.2); return; }
    if (P.castLock > 0.25) return;
    if (!this.trySpendSpell(id)) return;
    S.spellUses = S.spellUses || {}; S.spellUses[id] = (S.spellUses[id] || 0) + 1; const mastery = 1 + 0.05 * (Math.min(5, 1 + Math.floor((S.spellUses[id] - 1) / 15)) - 1);
    const origin = this.camera.wandTip(new THREE.Vector3()); const aim = this.aimPoint(new THREE.Vector3());
    const dir = aim.clone().sub(origin).normalize();
    const opts = { dmgMul: mastery }; if (this.lockTarget && (id === 'stupefy' || id === 'expelliarmus' || id === 'legilimens')) opts.homing = this.lockTarget;
    if (id === 'sectumsempra') {
      const right = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      for (const k of [-1, 0, 1]) { const d2 = dir.clone().addScaledVector(right, k * 0.045); d2.y += k * 0.01; this.spells.fire(id, this.playerTarget, origin, d2.normalize(), { dmgMul: mastery * (this.skill('dark1') ? 1.25 : 1) }); }
    } else this.spells.fire(id, this.playerTarget, origin, dir, opts);
    P.castLock = 0.6; P.model.play(id === 'avada' || id === 'endoloris' || id === 'imperium' ? 'castBig' : 'cast', 0.5); this.camera.kick(id === 'avada' ? 1 : 0.5); if (id === 'avada') this.camera.addShake(0.3);
    this.fx.spark(origin.x, origin.y, origin.z, def.color, 10, 1.5, 0.3, 0.08);
    this.audio.cast(id); S.stats.spells++; this.emit('cast', id); this.noise(6);
  }
  toggleLumos() {
    if (!this.hasSpell('lumos')) return; if (!this.state.flags.hasWand) { this.ui.toast('Il vous faut votre baguette.', 1.5); return; }
    this.lumosOn = !this.lumosOn; this.audio.lumos(this.lumosOn); this.emit('cast', 'lumos');
    if (this.lumosOn) this.ui.toast('Lumos', 0.8); else this.ui.toast('Nox', 0.8);
  }
  smokeCost() { return 9 * (this.skill('exp1') ? 0.65 : 1); }
  toggleSmoke(forceOff) {
    const P = this.player;
    if (!P.smoke && forceOff) return;
    if (!P.smoke) {
      if (!this.hasSpell('smoke')) { this.ui.toast('Vous ne maîtrisez pas encore le vol de fumée noire.', 1.5); return; }
      if (this.state.mana < 12) { this.ui.toast('Énergie magique insuffisante.', 1.2); return; }
      P.smoke = true; P.shield = false; P.crouch = false; this.audio.whoosh(); this.emit('cast', 'smoke');
      for (let i = 0; i < 4; i++) this.fx.mist(P.pos.x, P.pos.y + 0.4 + i * 0.4, P.pos.z, 0x050505, 10, 0.9);
    } else {
      if (!P.canStand()) { if (!forceOff) this.ui.toast('Pas assez de place pour reprendre forme humaine.', 1.5); return; }
      P.smoke = false; this.audio.whoosh(); P.vel.y = Math.min(P.vel.y, 0);
    }
  }
  updateLumos(dt) {
    const L = this.lumos, P = this.player;
    if (this.lumosOn && !P.smoke) { const tip = this.camera.wandTip(this._w); const ld = P.lookDir(this._v); L.position.set(tip.x + ld.x * 0.7, tip.y + 0.35, tip.z + ld.z * 0.7); L.intensity = damp(L.intensity, 14, 8, dt); this.lumosSprite.visible = true; this.lumosSprite.position.copy(this.camera.wandTip(this._w)); } else { L.intensity = damp(L.intensity, 0, 10, dt); this.lumosSprite.visible = false; }
    for (const r of this.world.runes) { const d = r.pos.distanceTo(P.pos); const want = (this.lumosOn && d < 7 && !this.state.flags.runeOpen) ? 1 : 0; r.mesh.material.opacity = damp(r.mesh.material.opacity, want, 3, dt); r.mesh.visible = r.mesh.material.opacity > 0.01; }
  }
  // ------------------------------------------------------------------ combat
  actorsForSpells(p) {
    const c = p.caster, out = this._afs || (this._afs = []); out.length = 0;
    const casterFaction = c ? (c.isPlayer ? 'ally' : c.faction) : 'enemy';
    for (const a of this.actors) {
      if (a === c || !a.alive || a.ko || a.removed) continue;
      if (casterFaction === 'ally' && a.faction === 'ally') continue;
      if (casterFaction === 'enemy' && a.faction !== 'ally') continue;
      if (Math.abs(a.pos.x - p.pos.x) > 6 || Math.abs(a.pos.z - p.pos.z) > 6) continue;
      out.push(a);
    }
    if (casterFaction === 'enemy' && !this.player.dead && !this.player.smoke && this.player.iframes <= 0) out.push(this.playerTarget);
    return out;
  }
  spellTargetHit(p, seg, maxT) { return this.story.spellTargetHit(p, seg, maxT); }
  onSpellTarget(t, p) { this.story.onSpellTarget(t, p); }
  onSpellHitWorld(p, at, solid) { if (p.spell === 'avada' || p.spell === 'sectumsempra') this.camera.addShake(0.1); }
  onShieldHit(a, p) {
    const def = p.def;
    if (a.isPlayer) {
      const win = this.skill('def2') ? 0.45 : 0.25; const S = this.state;
      if (this.shieldT <= win && p.caster && !p.reflected) {
        const origin = this.player.model.wandTip(new THREE.Vector3()); const tgt = p.caster.chestPos ? p.caster.chestPos(new THREE.Vector3()) : p.caster.pos.clone();
        this.spells.fire(p.spell, this.playerTarget, origin, tgt.sub(origin).normalize(), { reflected: true, dmgMul: 1.5, homing: p.caster });
        this.fx.ring(p.pos.x, p.pos.y, p.pos.z, 0xffffff, 2.2, 0.4); this.audio.reflect(); this.ui.toast('Renvoi parfait !', 1); this.emit('reflect'); S.stats.reflects++; this.addXP(10);
      } else { S.stats.blocks = (S.stats.blocks || 0) + 1; S.mana = Math.max(0, S.mana - (def.dmg || 8) * 0.6); this.fx.ring(p.pos.x, p.pos.y, p.pos.z, 0x6fa8ff, 1.6, 0.3); this.audio.block(); this.camera.addShake(0.15); if (S.mana <= 0) { this.player.shield = false; this.ui.toast('Protego brisé : énergie épuisée.', 1.5); } }
      this.spells.kill(p); return;
    }
    this.fx.ring(p.pos.x, p.pos.y, p.pos.z, a.cfg.shieldColor || 0x9fc4ff, 1.6, 0.3); if (a.shield) a.shield.flash = 1; this.audio.block(p.pos); this.spells.kill(p);
    if (a.boss && Math.random() < 0.25 && p.caster && p.caster.isPlayer && !p.reflected) { const o = a.chestPos(new THREE.Vector3()); this.spells.fire('arcane', a, o, this.player.pos.clone().setY(this.player.pos.y + 1.2).sub(o).normalize()); }
  }
  applySpell(a, p) {
    const sp = p.spell, def = p.def, c = p.caster;
    if (a.isPlayer) {
      if (sp === 'stupefy') { this.player.castLock = 1; } if (sp === 'expelliarmus') { this.player.castLock = 1.2; }
      return this.damagePlayer((def.dmg || 8) * p.dmgMul, c, sp);
    }
    if (!c || !c.isPlayer) { // alliés ou ennemis entre eux
      const dmg = (def.dmg || 10) * p.dmgMul; if (sp === 'stupefy') a.stun = Math.max(a.stun, a.boss ? 0.6 : 2);
      return this.damageActor(a, dmg, c);
    }
    const hostile = a.faction === 'enemy';
    if (!hostile) {
      if (sp === 'legilimens') return this.legiActor(a);
      if (['avada', 'endoloris', 'sectumsempra', 'imperium'].includes(sp)) { this.ui.toast('Rogue retient son sort : ' + a.name + ' n’est pas un adversaire.', 2); return; }
      a.stun = Math.max(a.stun, 2); a.model.play('hit', 0.4); if (!this.state.flags.freeRoam) { this.addRep({ suspicion: a.important || a.student ? 6 : 3 }); this.ui.toast('Attaquer ' + a.name + ' éveille les soupçons.', 2); } return;
    }
    // adversaires
    if ((sp === 'avada' || sp === 'endoloris') && a.student) { this.ui.toast('Pas sur un élève. Le sort se dissipe.', 2); this.state.mana = Math.min(this.state.maxMana, this.state.mana + this.spellCost(sp)); return; }
    const now = this.time, prev = a.lastHit; let mul = p.dmgMul * (a.marked > 0 ? 1.25 : 1); let combo = null;
    if (prev && now - prev.t < 4) {
      if (prev.spell === 'stupefy' && sp === 'sectumsempra') combo = 'Lame figée';
      else if (prev.spell === 'expelliarmus' && sp === 'stupefy') combo = 'Désarmement éclair';
      else if (prev.spell === 'legilimens' && ['stupefy', 'sectumsempra', 'endoloris', 'expelliarmus'].includes(sp)) combo = 'Esprit ouvert';
    }
    a.lastHit = { spell: sp, t: now };
    if (combo && !(sp === 'sectumsempra' && prev.spell === 'sectumsempra')) { if (!a._comboT || now - a._comboT > 1) { a._comboT = now; this.state.stats.combos++; this.emit('combo', combo); this.ui.toast('Enchaînement : ' + combo + ' !', 1.5); this.addXP(15); mul *= 1.3; } }
    switch (sp) {
      case 'stupefy': a.stun = Math.max(a.stun, a.boss ? 0.8 : combo ? 5 : 3); this.ai_interrupt(a); break;
      case 'expelliarmus': a.disarm = Math.max(a.disarm, a.boss ? 1.5 : 4); this.ai_interrupt(a); this.fx.spark(a.pos.x, a.pos.y + 1.2, a.pos.z, 0xffffff, 12, 3, 0.5, 0.06); break;
      case 'sectumsempra': if (a.stun > 0 || a.incap > 0) mul *= 2; break;
      case 'endoloris': a.incap = Math.max(a.incap, (a.boss ? 1.5 : 5) * (this.skill('dark2') ? 1.5 : 1)); this.ai_interrupt(a); break;
      case 'imperium':
        if (a.imperiusImmune) { this.ui.toast(a.name + ' résiste à l’Imperium.', 2); return; }
        a.setImperius(this.skill('dark3') ? 18 : 12); this.ui.toast(a.label + ' est sous votre contrôle.', 2); if (a.ai && a.ai.mode !== undefined) a.ai.mode = 'combat'; if (this.lockTarget === a) this.lockTarget = null; return;
      case 'legilimens': return this.legiActor(a);
      case 'avada':
        if (a.avadaResist) { this.ui.toast(a.name + ' résiste au sortilège !', 2); return this.damageActor(a, a.maxHp * 0.18, c); }
        return this.damageActor(a, a.hp + 1, c);
    }
    this.damageActor(a, (def.dmg || 10) * mul, c);
  }
  ai_interrupt(a) { if (a.ai && a.ai.windup > 0) a.ai.windup = 0; if (a.ai && a.ai.special > 0) a.ai.special = 0; }
  legiActor(a) {
    a.marked = 8; this.fx.ring(a.pos.x, a.pos.y + 1.8, a.pos.z, 0x7b7bff, 1.2, 0.6); this.legiFxT = 1; this.audio.legilimens();
    const T = { armor: 'Aucun esprit : seulement l’ordre gravé par Dumbledore. « Garder. Repousser. Ne pas blesser les élèves. »', spectre: 'Un écho froid, très ancien : « Nul ne touche aux livres interdits. »', hagrid: '« Pourvu que Crockdur ait mangé… et que Rogue ne fasse rien de stupide. »', mcgonagall: '« Je dois tenir. Les élèves d’abord. »', dumbledore: 'Un mur lisse et froid. Il sourit : il savait que vous essaieriez.', bellatrix: '« Montre-moi ta vraie nature, traître. Montre-la-moi ! »', hermione: '« Stupéfix d’abord, puis Protego. Comme on l’a répété. Ne pas avoir peur. »', ron: '« Pas les araignées, pas les araignées… c’est juste Rogue. Juste Rogue ! »', ginny: '« Chauve-Furie, puis on court. Harry compte sur nous. »', harry: '« Il ne touchera pas à Dumbledore. Pas tant que je suis là. »', deatheater: '« Le Maître récompense les fidèles. Et punit les autres. »', draco: '« Je ne veux pas… je ne veux pas être là. »' };
    this.ui.toast('Légilimancie — ' + a.name + ' : ' + (T[a.char] || '…') + ' (cible marquée : +25 % de dégâts)', 5); this.emit('legilimens', a.char); this.addXP(5);
  }
  damageActor(a, dmg, src) {
    if (!a.alive || a.ko) return;
    a.hp -= dmg; a.hitFlash = 0.2; if (dmg > 5) a.model.play('hit', 0.35);
    if (src && src.isPlayer) { this.combatT = 6; if (a.ai && a.ai.alert && a.faction === 'enemy') a.ai.alert(this.playerTarget); this.ui.hitMarker(a.hp <= 0); }
    if (a.hp <= 0) this.defeatActor(a, src);
  }
  defeatActor(a, src) {
    const F = this.state.flags; a.hp = 0; a.shieldUp = false; a.stun = 0; a.incap = 0;
    if (this.lockTarget === a) this.lockTarget = null;
    if (a.boss || a.student || a.important) {
      a.ko = true; a.faction = 'neutral'; a.baseFaction = 'neutral'; a.talkable = !!a.cfg.talkKO; if (!a.cfg.dynamic) F['ko_' + a.id] = true;
      if (a.ai && !(a.ai instanceof NpcBrain)) a.ai = new NpcBrain(a, a.cfg);
      if (this.bossActor === a) { this.bossActor = null; this.ui.bossBar(null); }
      this.fx.spark(a.pos.x, a.pos.y + 1, a.pos.z, 0xd9a441, 30, 2, 0.8, 0.1);
      this.ui.toast(a.student ? a.name + ' est neutralisé(e), sans blessure.' : a.name + ' est vaincu(e).', 2.5);
      this.story.onDefeat(a);
    } else {
      a.alive = false; if (a.cfg.noPersist || a.cfg.dynamic) this.tempDead[a.id] = this.time + 90; else F['dead_' + a.id] = true;
      this.fx.spark(a.pos.x, a.pos.y + 1, a.pos.z, a.dissolveColor || 0x9fb7d0, 40, 3, 1, 0.12);
    }
    this.state.stats.defeated++; if (a.cfg.xp) this.addXP(a.cfg.xp);
    this.audio.defeat(a.pos);
    this.emit('defeat', a.char, a); if (a.student) this.emit('defeat', 'student', a);
  }
  damagePlayer(amount, src, kind) {
    const P = this.player, S = this.state; if (P.dead || this.cinematic || P.iframes > 0 && kind !== 'chute') return;
    if (this.buffs.resist > 0) amount *= 0.5;
    S.hp -= amount; P.hurtT = 0.5; this.camera.addShake(Math.min(0.6, amount / 30)); this.audio.hurt(); P.model.play('hit', 0.3);
    if (src && src.pos) { const d = Math.atan2(src.pos.x - P.pos.x, src.pos.z - P.pos.z); this.ui.damageDir(d - (P.yaw + Math.PI)); }
    if (kind && kind !== 'chute' && kind !== 'esprit') this.combatT = 6;
    if (S.hp <= 0) { S.hp = 0; this.playerDie(); }
  }
  playerDie() {
    const P = this.player; P.dead = true; P.smoke = false; P.shield = false; this.mode = 'dead'; Input.releaseLock(); this._noPauseOnUnlock = true; this.lumosOn = false;
    this.audio.music('defeat'); setTimeout(() => this.ui.showDefeat(), 1200);
  }
  retry(fromSave) {
    this.ui.hideDefeat();
    if (fromSave && this.save.read('auto')) { this.loadState(this.save.read('auto')); }
    else { const P = this.player, S = this.state; P.dead = false; S.hp = S.maxHp; S.mana = S.maxMana; P.place(P.safePos.x, P.safePos.y, P.safePos.z, P.yaw); for (const a of this.actors) if (a.boss && !a.ko) { a.hp = a.maxHp; } }
    this.player.dead = false; this.state.hp = this.state.maxHp; this.enterPlay();
  }
  onFell() { const P = this.player; P.place(P.safePos.x, P.safePos.y, P.safePos.z, P.yaw); this.damagePlayer(10, null, 'chute'); this.ui.toast('Vous reprenez pied.', 1.2); }
  noise(r) { const k = this.skill('exp3') ? 0.5 : 1; for (const a of this.actors) if (a.faction === 'enemy' && a.ai && a.ai.hear && !a.busy) a.ai.hear(this.player.pos.x, this.player.pos.z, r * k); }
  onEnemyAlert(a) { if (a.faction !== 'enemy') return; this.combatT = 6; this.audio.alert(a.pos); if (!this.state.flags.freeRoam) this.addRep({ hostility: 1 }); }
  onEnemyCalm(a) {}
  callReinforcements(a) {
    let n = 0; for (const o of this.actors) { if (o === a || o.faction !== 'enemy' || !o.ai || !o.ai.alert || o.ai.mode === 'combat') continue; if (o.distTo(a.pos) < 24 && Math.abs(o.pos.y - a.pos.y) < 4) { o.ai.mode = 'search'; o.ai.lastSeen.copy(this.player.pos); o.ai.lostT = 0; n++; } }
    if (n) this.ui.toast(a.label + ' donne l’alerte : ' + n + ' renfort' + (n > 1 ? 's arrivent.' : ' arrive.'), 2);
  }
  navFor(a) {
    const z = this.world.zoneAt(a.pos.x, a.pos.y + 0.5, a.pos.z); if (!z || !z.bounds) return null;
    let n = this.navCache[z.id]; if (!n) { const b = z.bounds; n = this.navCache[z.id] = new NavGrid(this.world.col, b.x0, b.z0, b.x1, b.z1, z.floorY || 0, 0.6); }
    return n;
  }
  npcCast(a, spell, target) {
    const o = a.model.wandTip(new THREE.Vector3()); const tp = target.isPlayer ? this._w.set(target.pos.x, target.pos.y + 1.15, target.pos.z) : target.chestPos(this._w);
    const def = SPELLS[spell]; const d = o.distanceTo(tp); const lead = d / def.speed;
    if (target.isPlayer) { tp.x += this.player.vel.x * lead * 0.6; tp.z += this.player.vel.z * lead * 0.6; }
    const spread = a.boss ? 0.02 : 0.05; const dir = tp.clone().sub(o).normalize(); dir.x += (Math.random() - 0.5) * spread; dir.y += (Math.random() - 0.5) * spread; dir.z += (Math.random() - 0.5) * spread;
    this.spells.fire(spell, a, o, dir.normalize(), { dmgMul: a.boss ? 1 : 0.9 }); a.model.play('cast', 0.45); this.audio.cast(spell, a.pos);
  }
  onBossPhase(a, phase) { this.story.onBossPhase(a, phase); this.audio.setCombat(1 + phase * 0.2); }
  bossBlink(a) {
    const P = this.player.pos; this.fx.mist(a.pos.x, a.pos.y + 1, a.pos.z, 0xffffff, 30, 1.4); this.fx.spark(a.pos.x, a.pos.y + 1, a.pos.z, 0xffd27a, 30, 3, 0.6, 0.1);
    for (let k = 0; k < 10; k++) { const ang = Math.random() * TAU, r = 7 + Math.random() * 3; const x = P.x + Math.cos(ang) * r, z = P.z + Math.sin(ang) * r; const sup = this.world.col.supportBelow(x, a.pos.y + 1.5, z, 0.4, 3); if (sup > -Infinity && Math.abs(sup - a.pos.y) < 1.5 && this.world.col.lineOfSight(this._v.set(x, sup + 1.5, z), this._w.set(P.x, P.y + 1.5, P.z))) { a.teleport(x, sup + 0.05, z); break; } }
    this.audio.whoosh(a.pos); this.fx.spark(a.pos.x, a.pos.y + 1, a.pos.z, 0xffd27a, 30, 3, 0.6, 0.1);
  }
  bossSummon(a, n) {
    for (let i = 0; i < n; i++) {
      const ang = a.facing + (i - (n - 1) / 2) * 0.9; const x = a.pos.x + Math.sin(ang) * 2.5, z = a.pos.z + Math.cos(ang) * 2.5;
      const id = 'summon' + Math.floor(this.time * 100) + '_' + i;
      const s = this.story.spawn({ id, char: 'armor', at: { x, y: a.pos.y, z, ry: a.facing }, faction: 'enemy', ai: 'enemy', hp: 45, melee: true, xp: 15, dissolve: true, dissolveColor: 0xd9a441, dynamic: true, dodgeChance: 0, speed: 2, runSpeed: 3.8, meleeDmg: 10 });
      s.ai.mode = 'combat'; this.fx.spark(x, a.pos.y + 1, z, 0xd9a441, 30, 2.5, 0.7, 0.1);
    }
    this.audio.grind(1);
  }
  bossWarn(a, kind) { if (kind === 'wave') { this.ui.toast('Onde de choc ! Éloignez-vous ou levez Protego.', 1.4); this.fx.ring(a.pos.x, a.pos.y + 0.1, a.pos.z, 0xffd27a, 7.5, 1.1, new THREE.Vector3(0, 1, 0)); this.audio.windup(a.pos); } }
  bossWave(a, radius, dmg) {
    this.fx.ring(a.pos.x, a.pos.y + 0.5, a.pos.z, 0xffffff, radius, 0.5, new THREE.Vector3(0, 1, 0)); this.fx.spark(a.pos.x, a.pos.y + 0.5, a.pos.z, 0xffd27a, 80, 8, 0.6, 0.12); this.camera.addShake(0.6); this.audio.impact('arcane', a.pos);
    const P = this.player; const d = a.distTo(P.pos);
    if (d < radius && Math.abs(P.pos.y - a.pos.y) < 3) {
      if (P.shield) { this.state.mana = Math.max(0, this.state.mana - 15); this.audio.block(); }
      else { this.damagePlayer(dmg, a, 'onde'); const k = 9 / Math.max(1, d); P.vel.x += (P.pos.x - a.pos.x) * k; P.vel.z += (P.pos.z - a.pos.z) * k; P.vel.y = 4; P.grounded = false; }
    }
  }
  toggleLock() {
    if (this.lockTarget) { this.lockTarget = null; return; }
    const P = this.player; const fwd = P.lookDir(this._v); let best = null, bs = -1;
    for (const a of this.actors) { if (!a.hostile || !a.model.root.visible) continue; const dx = a.pos.x - P.pos.x, dz = a.pos.z - P.pos.z, d = Math.hypot(dx, dz); if (d > 30) continue; const dot = (dx * fwd.x + dz * fwd.z) / (d * Math.hypot(fwd.x, fwd.z) + 1e-4); const sc = dot - d / 60; if (dot > 0.5 && sc > bs) { bs = sc; best = a; } }
    this.lockTarget = best; if (!best) this.ui.toast('Aucune cible à verrouiller.', 1);
  }
  // ------------------------------------------------------------------ interactions
  findInteract() {
    const P = this.player, W = this.world; const p = this._v.set(P.pos.x, P.pos.y + 1.2, P.pos.z); const fwd = P.lookDir(this._w);
    let best = null, bs = 1e9;
    for (const it of W.interactables) {
      if (!it.enabled()) continue; const dx = it.pos.x - p.x, dy = it.pos.y - p.y, dz = it.pos.z - p.z; const d = Math.hypot(dx, dz);
      if (d > it.r || Math.abs(dy) > 2.2) continue; const pr = it.prompt(); if (!pr) continue;
      const facing = (dx * fwd.x + dz * fwd.z) / (d + 1e-4); const sc = d - facing * 0.8; if (sc < bs) { bs = sc; best = { it, prompt: pr }; }
    }
    for (const a of this.actors) {
      if (!a.talkable || a.hostile || a.removed || (!a.alive)) continue; if (a.ko && !a.cfg.talkKO) continue;
      const dlg = this.dlgFor(a); if (!dlg) continue;
      const d = a.distTo(P.pos); if (d > 2.8 || Math.abs(a.pos.y - P.pos.y) > 2) continue; const sc = d - 0.5; if (sc < bs) { bs = sc; best = { actor: a, prompt: 'Parler à ' + a.name }; }
    }
    return best;
  }
  dlgFor(a) { const d = a.cfg.dialogue; return typeof d === 'function' ? d(this) : d; }
  interact() {
    const b = this.findInteract(); if (!b) return;
    if (b.actor) { const id = this.dlgFor(b.actor); this.dialogue.start(id, b.actor); return; }
    b.it.use(this); this.audio.click();
  }
  // ------------------------------------------------------------------ potions
  drinkPotion(id) {
    const S = this.state; if (!this.inv.has(id)) { this.ui.toast('Vous n’avez plus de ' + RECIPES[id].name.toLowerCase() + '.', 1.5); this.audio.locked(); return false; }
    if (id === 'heal' && S.hp >= S.maxHp) { this.ui.toast('Vous êtes en pleine santé.', 1); return false; }
    this.inv.remove(id); S.stats.potions++;
    switch (id) {
      case 'heal': S.hp = Math.min(S.maxHp, S.hp + 60 * (this.skill('pot2') ? 1.5 : 1)); break;
      case 'regen': S.mana = S.maxMana; this.buffs.regen = 30; break;
      case 'invis': this.buffs.invisible = 25; for (const a of this.actors) if (a.ai && a.ai.mode === 'combat' && a.faction === 'enemy') { a.ai.mode = 'search'; a.ai.lostT = 3; } break;
      case 'speed': this.buffs.speed = 30; break;
      case 'resist': this.buffs.resist = 40; break;
      case 'felix': this.buffs.felix = 60; break;
      case 'poly': this.buffs.poly = 90; break;
    }
    this.audio.drink(); this.ui.toast(RECIPES[id].name + ' : ' + RECIPES[id].desc, 2.5); this.emit('drink', id);
    const P = this.player; this.fx.spark(P.pos.x, P.pos.y + 1.4, P.pos.z, new THREE.Color(RECIPES[id].color).getHex(), 20, 1.2, 0.8, 0.08, -0.5);
    return true;
  }
  updateBuffs(dt) {
    for (const k in this.buffs) if (this.buffs[k] > 0) { this.buffs[k] = Math.max(0, this.buffs[k] - dt); if (this.buffs[k] === 0) this.ui.toast((BUFF_LABELS[k] || [k])[0] + ' : effet terminé.', 1.5); }
    this.player.model.setOpacity && this.buffs.invisible > 0 && this.player.model.setOpacity(0.25);
  }
  // ------------------------------------------------------------------ progression
  skill(id) { return !!this.state.skills[id]; }
  learnSkill(id) {
    const S = this.state; if (S.skills[id] || S.skillPoints < 1) return false;
    for (const k in SKILLS) { const L = SKILLS[k].list; const i = L.findIndex(s => s.id === id); if (i > 0 && !S.skills[L[i - 1].id]) { this.ui.toast('Apprenez d’abord « ' + L[i - 1].name + ' ».', 2); return false; } }
    S.skills[id] = true; S.skillPoints--; if (id === 'def3') { S.maxHp += 25; S.hp += 25; } if (id === 'exp4') { S.maxMana += 25; S.mana += 25; } if (id === 'def4') PL.dodgeCd = 0.48;
    this.audio.levelUp(); return true;
  }
  addXP(n) {
    const S = this.state; if (this.buffs.felix > 0) n = Math.round(n * 1.2); S.xp += n; this.ui.xpPop(n);
    while (S.xp >= xpNeed(S.level)) { S.xp -= xpNeed(S.level); S.level++; S.skillPoints++; S.maxHp += 10; S.maxMana += 8; S.hp = S.maxHp; S.mana = S.maxMana; this.ui.levelUp(S.level); this.audio.levelUp(); }
  }
  addRep(o) {
    const R = this.state.rep; for (const k in o) { let v = o[k]; if (k === 'suspicion' && v > 0 && this.buffs.poly > 0) { this.ui.toast('Sous Polynectar, personne ne vous soupçonne.', 1.5); continue; } R[k] = clamp((R[k] || 0) + v, 0, 100); if (v) this.ui.repPop(k, v); }
  }
  discoverSecret(id, label) {
    const S = this.state; if (S.secrets[id]) return; S.secrets[id] = label; this.addXP(50); this.ui.secretBanner(label); this.audio.secret(); this.emit('secret', id);
  }
  updateStats(dt) {
    const S = this.state, P = this.player;
    this.combatT = Math.max(0, this.combatT - dt);
    const inCombat = this.combatT > 0 || this.actors.some(a => a.hostile && a.ai && a.ai.mode === 'combat' && a.distTo(P.pos) < 30);
    this.audio.setCombat(inCombat ? (this.bossActor ? 1.4 : 1) : 0);
    if (!P.shield && !P.smoke) { let r = 6 * (this.skill('pot3') ? 1.3 : 1) * (this.buffs.regen > 0 ? 2 : 1); S.mana = Math.min(S.maxMana, S.mana + r * dt); }
    if (!inCombat && S.hp < S.maxHp && !P.dead) S.hp = Math.min(S.maxHp, S.hp + 1.5 * dt);
    if (this.state.flags.freeRoam) { for (const a of this.actors) if (a.ko && a.student) {} }
  }
  updateZone() {
    const P = this.player, W = this.world; const z = W.zoneAt(P.pos.x, P.pos.y + 0.5, P.pos.z);
    if (z && z.id !== W.currentZone) {
      W.updateVisibility(z.id); const S = this.state;
      if (!S.discovered[z.id]) { S.discovered[z.id] = true; if (z.id !== 'quarters') { this.ui.zoneBanner(z.name, z.secret); this.addXP(15); } }
      this.emit('zone', z.id); this.audio.zone(z.id);
    }
  }
  // vérifie les étapes déjà remplies (ordre libre d'exploration)
  autoCheck() {
    const F = this.state.flags; const map = { 'interact:wand': F.hasWand, 'interact:letter': F.letterRead, 'interact:secretShelf': F.shelfOpen, 'interact:runeMap': F.runeMap, 'interact:princeBook': F.princeBook, 'interact:snakeStatue': F.statueOpen, 'reveal:runeDoor': F.runeOpen, 'cast:lumos': this.lumosOn, 'secret:fireplace': F.fireOpen }; map['zone:' + this.world.currentZone] = true;
    for (const qid of this.state.quests.active.slice()) { const st = this.quests.step(qid); if (!st || !st.ev) continue; if (st.ev === 'flag' && F[st.id]) this.quests.onEvent('flag', st.id); else if (map[st.ev + ':' + st.id]) this.quests.onEvent(st.ev, st.id); }
    if (this.state.flags.freeRoam && !this.quests.isActive('free_roam') && !this.quests.isDone('free_roam') && this.state.quests.done.includes('m5_tower')) this.quests.start('free_roam', true);
    if (this.state.chapter >= 2 && !this.quests.isActive('ch_combo') && !this.quests.isDone('ch_combo')) { this.quests.start('ch_combo', true); this.quests.start('ch_parry', true); this.quests.start('pz_portrait', true); this.quests.start('pz_fire', true); }
  }
  emit(type, id, data) {
    this.story.onEvent(type, id, data);
    this.quests.onEvent(type, id, data);
  }
}
