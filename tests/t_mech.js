// Mécaniques : claviers AZERTY/QWERTY, collisions, caméras, sorts, potions, passages secrets, pause, sauvegarde, redimensionnement.
const helpers = require('./helpers');
module.exports = async (T) => {
  const wait = ms => T.sleep(ms);
  const key = async (code, key) => { await T.ev((c, k) => window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: k })), code, key); await wait(150); await T.ev((c, k) => window.dispatchEvent(new KeyboardEvent('keyup', { code: c, key: k })), code, key); await wait(150); };
  const R = {}; const ok = (name, cond, info) => { R[name] = cond ? 'OK' : 'ÉCHEC'; T.log((cond ? 'OK    ' : 'ÉCHEC ') + name + (info !== undefined ? '  — ' + info : '')); };
  await T.ev(() => { __game.newGame(); }); await wait(400); await helpers(T); await T.ev(() => H.skipCine());
  // marche simulée à pas fixe (physique réelle du jeu) avec des touches physiques
  await T.ev(() => { H.walk = (codes, yaw, secs) => { const g = __game, P = g.player; P.yaw = yaw; codes.forEach(c => Input.codes.add(c)); for (let i = 0; i < secs * 60; i++) { P.update(1 / 60, true); g.updateZone(); } codes.forEach(c => Input.codes.delete(c)); for (let i = 0; i < 30; i++) P.update(1 / 60, false); return { x: +P.pos.x.toFixed(2), y: +P.pos.y.toFixed(2), z: +P.pos.z.toFixed(2), zone: g.world.currentZone }; }; });
  // 1. claviers
  let a = await T.ev(() => { H.tp(30, 0, 0, 0); return H.walk(['KeyW'], -Math.PI / 2, 1); }); ok('AZERTY Z (code KeyW) avance', a.x > 31.5, JSON.stringify(a));
  a = await T.ev(() => { H.tp(30, 0, 0, 0); return H.walk(['KeyA'], -Math.PI / 2, 1); }); ok('AZERTY Q (code KeyA) va à gauche', a.z < -0.5 || a.z > 0.5, JSON.stringify(a));
  a = await T.ev(() => { H.tp(30, 0, 0, 0); return H.walk(['KeyS'], -Math.PI / 2, 1); }); ok('S recule', a.x < 28.5, JSON.stringify(a));
  a = await T.ev(() => { H.tp(30, 0, 0, 0); return H.walk(['ArrowUp'], -Math.PI / 2, 1); }); ok('Flèche haut avance', a.x > 31.5, JSON.stringify(a));
  await key('Semicolon', 'm'); ok('AZERTY M (code Semicolon, touche m) ouvre la carte', await T.ev(() => __game.ui.panel === 'map')); await T.shot('map'); await key('Escape', 'Escape');
  await key('KeyM', 'm'); ok('QWERTY M ouvre la carte', await T.ev(() => __game.ui.panel === 'map')); await key('KeyM', 'm'); ok('M referme la carte', await T.ev(() => __game.mode === 'play'));
  for (const [c, k, p] of [['KeyI', 'i', 'inventory'], ['KeyJ', 'j', 'journal'], ['Tab', 'Tab', 'grimoire'], ['KeyK', 'k', 'skills']]) { await key(c, k); ok('Touche ' + k + ' ouvre ' + p, await T.ev((p) => __game.ui.panel === p, p)); await T.shot(p); await key('Escape', 'Escape'); }
  ok('Retour au jeu après Échap', await T.ev(() => __game.mode === 'play'));
  // 2. collisions
  a = await T.ev(() => { H.tp(30, 0, 0, 0); return H.walk(['KeyW'], Math.PI, 3); }); ok('Mur nord du couloir bloque (z<2)', a.z < 1.8, JSON.stringify(a));
  a = await T.ev(() => { H.tp(-26.2, 0, 1.2, 0); return H.walk(['KeyW', 'ShiftLeft'], Math.PI / 2, 4); }); ok('Mur ouest des appartements bloque', a.x > -30.2, JSON.stringify(a));
  a = await T.ev(() => { const s = __game.world.named.secretShelf; H.tp(-25, 0, -4.2, 0); __game.state.flags.shelfOpen = false; s.solid.enabled = true; return H.walk(['KeyW'], 0, 2); }); ok('Bibliothèque fermée bloque le passage', a.z > -5.6, JSON.stringify(a));
  a = await T.ev(() => { Secrets.openShelf(__game, true); H.tp(-25, 0, -4.2, 0); return H.walk(['KeyW'], 0, 3); }); ok('Bibliothèque ouverte : on entre dans le passage', a.zone === 'passage', JSON.stringify(a));
  // escalier : montée réelle des cachots au hall
  a = await T.ev(() => { H.tp(63.2, 0, 0.5, Math.PI); return H.walk(['KeyW'], Math.PI, 0); });
  a = await T.ev(() => { H.tp(63.2, 0, 0.8, 0); return H.walk(['KeyW'], 0, 8); }); ok('Escalier des cachots gravi', a.y > 4, JSON.stringify(a));
  // 3. caméra
  await T.ev(() => { __game.player.vel.set(0, 0, 0); }); await wait(600); const before = await T.ev(() => __game.player.pos.toArray().map(v => v.toFixed(1)).join(','));
  await key('KeyV', 'v'); ok('V : première personne', await T.ev(() => __game.camera.mode === 'fp')); await wait(300); await T.shot('fp');
  ok('Position inchangée au changement de caméra', before === await T.ev(() => __game.player.pos.toArray().map(v => v.toFixed(1)).join(',')), before);
  await key('KeyV', 'v'); ok('V : troisième personne', await T.ev(() => __game.camera.mode === 'tp'));
  // 4. sorts sur une armure d'entraînement
  await T.ev(() => { const g = __game; for (const s of ['legilimens', 'sectumsempra', 'endoloris', 'imperium', 'avada', 'smoke']) g.unlockSpell(s, true); g.state.maxMana = 999; });
  const spawn = (id, ex) => T.ev((id, ex) => { const g = __game; const old = H.actor(id); if (old) { old.remove(); g.actors.splice(g.actors.indexOf(old), 1); } const a = g.story.spawn(Object.assign({ id, char: 'armor', at: { x: 30, y: 0, z: 0, ry: Math.PI / 2 }, faction: 'enemy', ai: 'enemy', hp: 200, melee: true, dynamic: true, dodgeChance: 0, zone: 'corridor' }, ex || {})); a.ai.mode = 'patrol'; H.tp(22, 0, 0, -Math.PI / 2); g.lockTarget = a; return a.id; }, id, ex);
  const cast = (sp) => T.ev((sp) => { const g = __game; g.state.mana = 999; g.cd[sp] = 0; g.player.castLock = 0; g.castSpell(sp); }, sp);
  const st = (id) => T.ev((id) => { const a = H.actor(id); return a ? { hp: +a.hp.toFixed(1), stun: +a.stun.toFixed(1), disarm: +a.disarm.toFixed(1), incap: +a.incap.toFixed(1), faction: a.faction, alive: a.alive, marked: +a.marked.toFixed(1), imp: +a.imperius.toFixed(1) } : null; }, id);
  const fireWait = async (sp, id, cond, ms) => { await cast(sp); for (let i = 0; i < (ms || 3000) / 100; i++) { await wait(100); const s = await st(id); if (cond(s)) return s; } return await st(id); };
  await spawn('tA'); let s = await fireWait('stupefy', 'tA', s => s.stun > 0); ok('Stupéfix immobilise', s.stun > 0 && s.hp < 200, JSON.stringify(s));
  await spawn('tA'); s = await fireWait('expelliarmus', 'tA', s => s.disarm > 0); ok('Expelliarmus désarme', s.disarm > 0, JSON.stringify(s));
  await spawn('tA'); await cast('stupefy'); await wait(1500); const h0 = (await st('tA')).hp; s = await fireWait('sectumsempra', 'tA', s => s.hp < h0 - 20); ok('Sectumsempra (3 lames, ×2 sur cible immobilisée)', s.hp < h0 - 20, 'avant ' + h0 + ' après ' + JSON.stringify(s));
  ok('Enchaînement détecté', await T.ev(() => __game.state.stats.combos > 0), await T.ev(() => __game.state.stats.combos));
  await spawn('tA'); s = await fireWait('endoloris', 'tA', s => s.incap > 0); ok('Endoloris neutralise un adulte', s.incap > 0, JSON.stringify(s));
  await spawn('tA'); s = await fireWait('imperium', 'tA', s => s.faction === 'ally'); ok('Imperium : la cible devient alliée', s.faction === 'ally', JSON.stringify(s)); await T.shot('imperium');
  await spawn('tA'); s = await fireWait('legilimens', 'tA', s => s.marked > 0); ok('Légilimancie marque la cible', s.marked > 0, JSON.stringify(s));
  await spawn('tA'); s = await fireWait('avada', 'tA', s => !s || !s.alive); ok('Avada Kedavra vainc une armure (non graphique)', !s || !s.alive, JSON.stringify(s));
  ok('Recharge Avada 45 s', await T.ev(() => __game.cd.avada > 40), await T.ev(() => __game.cd.avada.toFixed(1)));
  await spawn('tS', { char: 'ron', hp: 50, koState: 'defeat' }); s = await fireWait('avada', 'tS', s => false, 2500); ok('Avada sans effet sur un élève', s && s.alive && s.hp === 50, JSON.stringify(s));
  await spawn('tB', { char: 'dumbledore', hp: 600, boss: true, important: true }); s = await fireWait('avada', 'tB', s => s.hp < 600, 2500); ok('Boss résiste à Avada (dégâts partiels)', s && s.alive && s.hp < 600 && s.hp > 300, JSON.stringify(s));
  await T.ev(() => { for (const a of __game.actors.slice()) { a.remove(); } __game.actors.length = 0; __game.lockTarget = null; });
  // Protego : vraie entrée (clic droit maintenu = Input.shield), simulation à pas fixe
  const shieldSim = (raiseAt) => T.ev((raiseAt) => { const g = __game, P = g.player; H.tp(30, 0, 0, Math.PI / 2); P.iframes = 0; g.state.hp = g.state.maxHp; g.state.mana = 100;
    const e = g.story.spawn({ id: 'caster', char: 'deatheater', at: { x: 20, y: 0, z: 0, ry: -Math.PI / 2 }, faction: 'enemy', ai: 'npc', hp: 100, dynamic: true });
    const o = e.model.wandTip(new THREE.Vector3()); g.spells.fire('jinx', e, o, new THREE.Vector3(30, 1.1, 0).sub(o).normalize());
    const b0 = g.state.stats.blocks || 0, r0 = g.state.stats.reflects || 0; let t = 0;
    for (let i = 0; i < 90; i++) { t += 1 / 60; Input.shield = t >= raiseAt; g.handleInput(1 / 60); g.spells.update(1 / 60); g.fx.update(1 / 60); }
    Input.shield = false; g.handleInput(1 / 60); e.remove(); g.actors.splice(g.actors.indexOf(e), 1);
    return { hp: g.state.hp, max: g.state.maxHp, blocks: (g.state.stats.blocks || 0) - b0, reflects: (g.state.stats.reflects || 0) - r0 }; }, raiseAt);
  s = await shieldSim(0); ok('Protego levé tôt : sort bloqué, PV intacts', s.blocks === 1 && s.hp === s.max, JSON.stringify(s));
  s = await shieldSim(0.26); ok('Protego levé au dernier moment : renvoi parfait', s.reflects === 1 && s.hp === s.max, JSON.stringify(s));
  // dégâts sans bouclier
  await T.ev(() => { const g = __game; H.tp(30, 0, 0, Math.PI / 2); g.player.iframes = 0; const e = g.story.spawn({ id: 'caster2', char: 'deatheater', at: { x: 22, y: 0, z: 0, ry: -Math.PI / 2 }, faction: 'enemy', ai: 'npc', hp: 100, dynamic: true }); const o = e.model.wandTip(new THREE.Vector3()); g.spells.fire('jinx', e, o, new THREE.Vector3(30, 1.1, 0).sub(o).normalize()); });
  await wait(1500); ok('Sort ennemi blesse sans bouclier', await T.ev(() => __game.state.hp < __game.state.maxHp), await T.ev(() => __game.state.hp.toFixed(0)));
  await T.ev(() => { for (const a of __game.actors.slice()) a.remove(); __game.actors.length = 0; });
  // fumée noire : passage entre les barreaux de la cellule scellée
  a = await T.ev(() => { const g = __game; H.tp(22, 0, -1.6, Math.PI); g.state.mana = 999; return H.walk(['KeyW'], 0, 2); }); ok('Grille de la cellule bloque à pied', a.z > -3.3, JSON.stringify(a));
  a = await T.ev(() => { const g = __game; H.tp(22, 0, -1.6, 0); g.toggleSmoke(); const r = H.walk(['KeyW'], 0, 2); return Object.assign(r, { smoke: g.player.smoke }); }); ok('Fumée noire traverse les barreaux', a.z < -3.5, JSON.stringify(a));
  a = await T.ev(() => { const g = __game; g.toggleSmoke(); return { smoke: g.player.smoke, prompt: (g.findInteract() || {}).prompt }; }); ok('Reprise de forme humaine', a.smoke === false, JSON.stringify(a));
  // 5. potions
  for (const p of ['heal', 'regen', 'invis', 'speed', 'resist', 'felix', 'poly']) { const r = await T.ev((p) => { const g = __game; g.inv.add(p, 1); g.state.hp = 50; const ok = g.drinkPotion(p); return { ok, hp: g.state.hp, buffs: JSON.stringify(g.buffs) }; }, p); ok('Potion ' + p, r.ok, JSON.stringify(r)); }
  // brassage raté
  s = await T.ev(() => { const g = __game; g.inv.add('lune', 1); g.inv.add('argent', 1); g.inv.add('ortie', 1); return g.inv.brew('regen', ['lune', 'argent', 'ortie']); }); ok('Mauvais ingrédients : préparation ratée', !s.ok, s.msg);
  // 6. passages secrets
  const sec = await T.ev(() => { const g = __game, F = g.state.flags, out = {};
    out.runes = (() => { H.tp(30, 0, 0.2, 0); g.lumosOn = true; g.updateLumos(1); g.updateLumos(1); g.updateLumos(1); const r = H.use('runeDoor'); return r; })();
    F.statuePass = true; out.statue = H.use('snakeStatue');
    out.fire = H.use('ghFire'); out.slide = H.use('slideShelf');
    F.gargoylePass = true; out.garg = H.use('gargoyle');
    return out; });
  await wait(3500); T.log('secrets', JSON.stringify(sec));
  a = await T.ev(() => { H.tp(30, 0, 1.0, 0); return H.walk(['KeyW'], Math.PI, 3); }); ok('Porte des runes mène à la salle des runes', a.zone === 'runeRoom', JSON.stringify(a));
  a = await T.ev(() => { H.tp(45, 0, 2.5, 0); return H.walk(['KeyW'], Math.PI, 0.1); });
  a = await T.ev(() => { H.tp(45, 0, 0, 0); return H.walk(['KeyW'], Math.PI, 4); }); ok('Statue du serpent : tunnel vers le repaire', a.zone === 'lairTunnel' || a.zone === 'lair', JSON.stringify(a));
  a = await T.ev(() => { H.tp(12.6, 8.6, -48.5, 0); return H.walk(['KeyW'], Math.PI / 2, 3); }); ok('Cheminée : passage vers la niche', a.zone === 'niche', JSON.stringify(a));
  a = await T.ev(() => { H.tp(85.5, 16, -76, 0); return H.walk(['KeyW'], 0, 4); }); ok('Gargouille : escalier vers le bureau', a.zone === 'gargoyle' || a.zone === 'office', JSON.stringify(a));
  a = await T.ev(() => { H.tp(126.1, 16, -52.3, 0); return H.walk(['KeyW'], -Math.PI / 2, 2); }); ok('Étagère coulissante : passage vers l’escalier caché', a.x > 127.9, JSON.stringify(a));
  a = await T.ev(() => { H.tp(128.9, 16, -52.6, 0); return H.walk(['KeyW'], Math.PI, 6); }); ok('Escalier caché mène à la mezzanine', a.y > 20, JSON.stringify(a));
  // tableau à énigme
  await T.ev(() => { H.tp(85.2, 24, -28.5, 0); __game.dialogue.start('riddle', null); __game.dialogue.advance(); __game.dialogue.choose(1); H.dlgAll(0); }); await wait(2200);
  a = await T.ev(() => { H.tp(85.2, 24, -27.5, 0); return H.walk(['KeyW'], Math.PI, 3); }); ok('Tableau du chevalier : passage vers la salle des trophées', a.zone === 'trophy', JSON.stringify(a));
  a = await T.ev(() => { H.tp(87, 24, -28.5, 0); Secrets.toggleStair(__game); return __game.world.named.movingStair.moving; }); ok('Levier : l’escalier mobile pivote', a === true);
  // 7. pause / reprise
  T.log('mode avant pause', await T.ev(() => __game.mode + ' dlg=' + !!__game.dialogue.active + ' cine=' + !!__game.cine.active)); await T.ev(() => { if (__game.mode === 'paused') __game.resume(); }); await wait(600);
  await key('Escape', 'Escape'); ok('Échap met en pause', await T.ev(() => __game.mode === 'paused' && __game.ui.panel === 'pause')); await T.shot('pause');
  const tPause = await T.ev(() => __game.state.playTime); await wait(800); ok('Le temps de jeu est figé en pause', tPause === await T.ev(() => __game.state.playTime));
  await T.ev(() => document.querySelector('[data-a=resume]').click()); ok('Reprendre', await T.ev(() => __game.mode === 'play'));
  // 8. sauvegarde / chargement
  await T.ev(() => { const g = __game; H.tp(30, 0, 0, 1); g.state.flags.testFlag = 42; g.state.xp = 77; g.save.manual(); });
  await T.ev(() => { const g = __game; H.tp(-26, 0, 1, 0); g.state.flags.testFlag = 0; g.state.xp = 1; });
  s = await T.ev(() => { const g = __game; g.loadState(g.save.read('manual')); return { pos: g.player.pos.toArray().map(v => +v.toFixed(1)), flag: g.state.flags.testFlag, xp: g.state.xp, spells: g.state.spells.length }; });
  ok('Chargement : position, drapeaux, XP, sorts restaurés', s.flag === 42 && s.xp === 77 && Math.abs(s.pos[0] - 30) < 1.5, JSON.stringify(s));
  // rechargement complet de la page + Continuer
  await T.p.reload(); await T.p.waitForFunction('window.__ready', { timeout: 120000 }); await wait(800);
  ok('Bouton Continuer actif après rechargement', await T.ev(() => !document.getElementById('btn-continue').disabled), await T.ev(() => document.getElementById('continue-info').textContent));
  await T.ev(() => document.getElementById('btn-continue').click()); await wait(1000);
  s = await T.ev(() => ({ mode: __game.mode, flag: __game.state.flags.testFlag, chapter: __game.state.chapter, pos: __game.player.pos.toArray().map(v => +v.toFixed(1)) }));
  ok('Continuer recharge la partie', s.mode === 'play' && s.flag === 42, JSON.stringify(s)); await T.shot('continue');
  // 9. redimensionnement
  await T.p.setViewport({ width: 900, height: 600 }); await wait(800);
  s = await T.ev(() => { const c = __game.renderer.renderer.domElement; return { w: c.clientWidth, h: c.clientHeight, aspect: +__game.camera.cam.aspect.toFixed(2) }; }); ok('Redimensionnement 900×600', s.w === 900 && s.h === 600 && s.aspect === 1.5, JSON.stringify(s)); await T.shot('resize');
  await T.p.setViewport({ width: 1280, height: 720 }); await wait(500);
  T.log('RÉSUMÉ', Object.values(R).filter(v => v === 'OK').length + ' OK / ' + Object.keys(R).length);
};
