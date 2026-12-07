// ============================================================================
// Passages secrets, énigmes et objets à ramasser.
//  1 Bibliothèque pivotante (appartements)    6 Passage derrière la cheminée (Grande Salle)
//  2 Porte invisible révélée par Lumos         7 Mur de la Salle sur Demande (trois passages)
//  3 Statue du serpent qui se déplace          8 Gargouille (mot de passe trouvé par indice)
//  4 Tableau enchanté à énigme                 9 Serrure enchantée à trois sceaux (tour)
//  5 Mécanisme à symboles (Réserve)           10 Escalier caché derrière une étagère
// ============================================================================
'use strict';

const DIAL_SYMBOLS = ['Serpent', 'Lune', 'Étoile', 'Chaudron', 'Plume', 'Couronne'];
const DIAL_CODE = [1, 0, 2, 3]; // Lune, Serpent, Étoile, Chaudron

const Secrets = {
  setup(game) {
    const W = game.world, F = () => game.state.flags;
    const secret = (id, label) => game.discoverSecret(id, label);
    // ---- 1. bibliothèque pivotante ----
    const sh = W.named.secretShelf;
    W.addInteract({ id: 'secretShelf', pos: new THREE.Vector3(-25, 1.4, -5.2), r: 1.9, zone: 'quarters',
      prompt: () => F().shelfOpen ? null : (F().letterRead ? 'Tirer le livre « Histoire des Princes »' : 'Examiner la bibliothèque'),
      use: () => {
        if (!F().letterRead) { game.ui.toast('Des traités de potions, rangés au millimètre. Un volume vert dépasse légèrement… Mieux vaut d\'abord lire cette lettre.'); return; }
        Secrets.openShelf(game); game.emit('interact', 'secretShelf');
      } });
    // ---- 2. porte invisible (runes) ----
    W.addInteract({ id: 'runeDoor', pos: new THREE.Vector3(30, 1.4, 1.6), r: 2.0, zone: 'corridor',
      prompt: () => F().runeOpen ? null : (game.lumosOn && W.named.runeDoor.mesh.material.opacity > 0.3 ? 'Toucher les runes lumineuses' : null),
      use: () => Secrets.openRunes(game) });
    // ---- 3. statue du serpent ----
    W.addInteract({ id: 'snakeStatue', pos: new THREE.Vector3(45, 1.4, 0.9), r: 2.0, zone: 'corridor',
      prompt: () => F().statueOpen ? null : (F().statuePass ? 'Murmurer le mot de passe de Bellatrix' : 'Examiner la statue du serpent'),
      use: () => {
        if (!F().statuePass) { game.ui.toast('Les écailles de pierre sont usées à hauteur de main. Quelque chose doit la faire pivoter… un mot, peut-être.'); return; }
        Secrets.openStatue(game);
      } });
    // ---- 4. tableau du balcon (énigme) ----
    Secrets.buildRiddlePortrait(game);
    W.addInteract({ id: 'riddlePortrait', pos: new THREE.Vector3(85.2, 25.4, -26.6), r: 2.2, zone: 'grandstair',
      prompt: () => F().portraitOpen ? null : 'Parler au tableau du chevalier', use: () => game.dialogue.start('riddle', null) });
    // levier de l'escalier mobile
    W.addInteract({ id: 'stairLever', pos: W.named.stairLever.pos, r: 1.8, zone: 'grandstair', prompt: () => 'Actionner le levier de l\'escalier mobile', use: () => Secrets.toggleStair(game) });
    // ---- 5. cadrans à symboles ----
    W.named.symbolDials.forEach((d, i) => {
      W.addInteract({ id: 'dial' + i, pos: d.pos, r: 1.2, zone: 'library', prompt: () => F().dialsSolved ? null : 'Tourner le cadran ' + (i + 1) + ' (' + DIAL_SYMBOLS[d.value] + ')',
        use: () => { d.value = (d.value + 1) % DIAL_SYMBOLS.length; d.mesh.rotation.x = d.value / DIAL_SYMBOLS.length * TAU; game.audio.click(); Secrets.checkDials(game); } });
    });
    W.addInteract({ id: 'dialsPlate', pos: new THREE.Vector3(119.5, 19.3, -45.4), r: 1.6, zone: 'library', prompt: () => F().dialsSolved ? null : 'Lire la plaque gravée', use: () => game.ui.toast('« Quand l\'astre pâle guide le serpent, l\'étoile éclaire le chaudron. » — gravé au-dessus de quatre cadrans de laiton.', 6) });
    // ---- 6. cheminée de la Grande Salle ----
    W.addInteract({ id: 'ghFire', pos: new THREE.Vector3(11.4, 9.4, -48.5), r: 2.2, zone: 'greathall', prompt: () => F().fireOpen ? null : 'Tirer la chaîne du foyer',
      use: () => Secrets.openFireplace(game) });
    // ---- 7. Salle sur Demande ----
    Secrets.rorPass = { side: 0, count: 0 };
    // ---- 8. gargouille ----
    W.addInteract({ id: 'gargoyle', pos: new THREE.Vector3(85.5, 17.4, -78.2), r: 2.2, zone: 'c7', prompt: () => F().gargoyleOpen ? null : 'Parler à la gargouille',
      use: () => { if (!F().gargoylePass) { game.ui.toast('La gargouille reste de marbre. « Mot de passe ? » grince-t-elle.'); game.audio.locked(); return; } Secrets.openGargoyle(game); } });
    // ---- 9. sceaux de la tour : voir Game.onSpellTarget ----
    // ---- 10. étagère coulissante ----
    W.addInteract({ id: 'slideShelf', pos: new THREE.Vector3(126.4, 17.4, -52.3), r: 1.8, zone: 'library', prompt: () => F().slideOpen ? null : 'Examiner l\'étagère (un livre noir dépasse)',
      use: () => Secrets.openSlide(game) });
    // armoire à disparaître
    W.addInteract({ id: 'cabinet', pos: W.named.cabinet.pos, r: 2.2, zone: 'ror', prompt: () => game.quests.isActive('m2_secrets') && game.quests.step('m2_secrets').tag === 'repair' ? 'Réparer l\'Armoire à disparaître' : (F().cabinetFixed ? null : 'Examiner l\'armoire'),
      use: () => { if (game.quests.isActive('m2_secrets') && game.quests.step('m2_secrets').tag === 'repair') game.emit('interact', 'cabinet'); else game.ui.toast('Une armoire vernie, fissurée. Son jumeau se trouve chez Barjow et Beurk, dit-on.'); } });
    // cellule 3 : ouverture de l'intérieur
    W.addInteract({ id: 'cell3Inside', pos: new THREE.Vector3(22, 1.2, -3.6), r: 1.3, zone: 'cell3', prompt: () => W.named.cell3Gate.open ? null : 'Déverrouiller la grille de l\'intérieur', use: () => { W.named.cell3Gate.locked = false; W.named.cell3Gate.setOpen(true, game); secret('cell3', 'La cellule scellée'); game.emit('flag', 'cell3'); } });
    // pupitre du Prince, coffre des trophées, coffre de la niche, autel du repaire, pensine, lettre, baguette, carte
    Secrets.simple(game, 'wand', W.markers.wand, 'Prendre votre baguette', () => { F().hasWand = true; game.inv.add('wand'); W.named.wandMesh && (W.named.wandMesh.visible = false); game.ui.toast('Votre baguette. Le bois est tiède, comme s\'il vous attendait.'); }, () => !F().hasWand, 'quarters');
    Secrets.simple(game, 'letter', W.markers.letter, 'Lire la lettre au sceau noir', () => { F().letterRead = true; game.inv.add('letter'); game.ui.showLetter(); }, () => !F().letterRead, 'potions');
    Secrets.simple(game, 'runeMap', W.markers.runeMap, 'Étudier la carte des runes', () => { F().runeMap = true; game.inv.add('runeMap'); game.ui.toast('Carte des passages runiques : les secrets découverts apparaissent désormais sur la carte (M).', 5); }, () => !F().runeMap, 'runeRoom');
    Secrets.simple(game, 'princeBook', W.markers.princeBook, 'Prendre le manuel du Prince', () => { F().princeBook = true; game.inv.add('princeBook'); game.unlockSpell('sectumsempra'); game.ui.toast('« Pour les ennemis. » Votre propre écriture, vingt ans plus tôt. Sectumsempra rejoint votre grimoire.', 6); }, () => !F().princeBook, 'library');
    Secrets.simple(game, 'trophyChest', W.markers.trophy_chest, 'Ouvrir le coffret des trophées', () => { F().trophyChest = true; game.inv.add('felix', 1); game.inv.add('sable', 1); game.inv.add('oeuf', 1); game.inv.add('corne', 2); game.addXP(80); game.ui.toast('Un flacon de Felix Felicis et des ingrédients rares (sable d\'heure, œuf d\'occamy, corne de bicorne).', 5); }, () => !F().trophyChest, 'trophy');
    Secrets.simple(game, 'nicheChest', W.markers.niche_chest, 'Fouiller la niche', () => { F().nicheChest = true; game.inv.add('plume', 1); game.inv.add('chrysope', 2); game.inv.add('resist', 1); game.addXP(60); game.ui.toast('Une plume de phénix cendré, des chrysopes et une potion de résistance magique.', 5); }, () => !F().nicheChest, 'niche');
    Secrets.simple(game, 'pensieve', W.markers.pensieve, 'Plonger dans la Pensine', () => game.emit('interact', 'pensieve'), () => game.quests.isActive('m4_betrayal') && game.quests.step('m4_betrayal').tag === 'pensieve', 'office');
    Secrets.simple(game, 'altar', new THREE.Vector3(46, -5.2, 44.6), 'Recevoir l\'ordre du Maître', () => game.emit('interact', 'altar'), () => game.quests.isActive('m3_deatheaters') && game.quests.step('m3_deatheaters').tag === 'altar', 'lair');
    // pages du Prince
    for (let i = 1; i <= 7; i++) { const m = W.markers['page' + i]; if (!m) continue; Secrets.pickup(game, 'page' + i, m, 'page', 'Ramasser une page du Prince', 0xd5c6a4, () => { game.state.pages = (game.state.pages || 0) + 1; game.state.skillPoints++; game.addXP(40); game.ui.toast('Page du Prince ' + game.state.pages + '/7 : +1 point de compétence.', 4); game.emit('collect', 'page'); if (game.state.pages >= 7) { game.ui.toast('Toutes les pages réunies : la recette du Felix Felicis vous revient en mémoire.', 5); } }); }
    // fragments de l'armoire (visibles à la lumière de Lumos)
    for (let i = 1; i <= 3; i++) Secrets.pickup(game, 'frag' + i, W.markers['frag' + i], 'fragment', 'Ramasser le fragment', 0x8fffc0, () => { game.emit('collect', 'fragment'); }, { lumos: true, cond: () => game.quests.isActive('m2_secrets') });
    // ingrédients
    const spots = { ing_potions1: ['asphodele', 'armoise'], ing_potions2: ['ortie', 'armoise'], ing_potions3: ['asphodele', 'ortie'], ing_potions4: ['lune', 'argent'], ing_cell3: ['cheveu', 'sisymbre'], ing_rune: ['bezoard', 'lune'], ing_library: ['plume', 'argent'], ing_niche: ['salamandre', 'corne'] };
    for (const k in spots) { const m = W.markers[k]; if (!m) continue; Secrets.ingredientSpot(game, k, m, spots[k]); }
    // ingrédients supplémentaires éparpillés
    const extra = [[-28.5, 0.9, 3.8, ['asphodele', 'armoise', 'ortie']], [12, 0.5, -7, ['salamandre', 'chrysope']], [56, 0.5, -1.2, ['bezoard', 'argent']], [70, 8.5, -44, ['sisymbre', 'chrysope']], [36, 8.9, -48.2, ['ortie', 'asphodele']], [79.3, 16.5, -77, ['corne', 'salamandre']], [128, 21.5, -40, ['oeuf', 'sable']], [38, -5.5, 48, ['lune', 'plume']], [116.5, 40.4, -66, ['argent', 'bezoard']]];
    extra.forEach((e, i) => Secrets.ingredientSpot(game, 'extra' + i, { x: e[0], y: e[1], z: e[2] }, e[3]));
    // quêtes secondaires : objets
    Secrets.pickup(game, 'lantern', W.markers.corridor_east, 'lantern', 'Ramasser une vieille lanterne', 0xffb060, () => game.emit('collect', 'lantern'), { cond: () => game.quests.isActive('sq_lantern') });
    Secrets.pickup(game, 'notebook', { x: 114.6, y: 16.85, z: -25.7 }, 'notebook', 'Prendre un carnet abandonné', 0xd5c6a4, () => game.emit('collect', 'notebook'), { cond: () => game.quests.isActive('sq_ginny') });
    Secrets.pickup(game, 'quill', { x: 43.5, y: 8.86, z: -41.2 }, 'quill', 'Ramasser une plume d\'aigle', 0xe8e0d0, () => game.emit('collect', 'quill'), { cond: () => game.quests.isActive('sq_ron') });
    // la baguette posée sur le bureau
    const wm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.011, 0.34, 6), W.mats.woodDark); wm.rotation.z = Math.PI / 2; wm.rotation.y = 0.4; wm.position.set(W.markers.wand.x, W.markers.wand.y + 0.01, W.markers.wand.z); W.zones.quarters.group.add(wm); W.named.wandMesh = wm;
    // la lettre
    const lm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.004, 0.16), new THREE.MeshStandardMaterial({ color: 0xd5c6a4, roughness: 0.9 })); lm.position.set(W.markers.letter.x, W.markers.letter.y, W.markers.letter.z); lm.rotation.y = 0.3; W.zones.potions.group.add(lm);
    const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.008, 10), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.3 })); seal.position.set(0, 0.004, 0); lm.add(seal); W.named.letterMesh = lm;
  },
  simple(game, id, m, prompt, use, cond, zone) {
    game.world.addInteract({ id, pos: new THREE.Vector3(m.x, m.y + 0.3, m.z), r: 1.8, zone, prompt: () => cond() ? prompt : null, use: () => { if (!cond()) return; use(); game.emit('interact', id); game.player.model.play('interact', 0.6); } });
  },
  pickup(game, id, m, item, prompt, color, onTake, opts) {
    opts = opts || {}; const W = game.world; const F = game.state.flags;
    const g = new THREE.Group(); g.position.set(m.x, m.y + 0.15, m.z);
    const mesh = new THREE.Mesh(item === 'page' ? new THREE.BoxGeometry(0.22, 0.005, 0.3) : item === 'fragment' ? new THREE.OctahedronGeometry(0.12, 0) : new THREE.IcosahedronGeometry(0.1, 0), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, roughness: 0.5, transparent: true }));
    g.add(mesh);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: SpellSystem.glowTexture(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.6 })); sp.scale.setScalar(0.7); g.add(sp);
    game.scene.add(g);
    const it = { id, g, mesh, sp, lumos: opts.lumos, taken: !!F['took_' + id], cond: opts.cond };
    g.visible = !it.taken; game.pickups.push(it);
    W.addInteract({ id: 'pick_' + id, pos: new THREE.Vector3(m.x, m.y + 0.3, m.z), r: 1.6,
      prompt: () => (it.taken || (it.cond && !it.cond()) || (it.lumos && !it.revealed)) ? null : prompt,
      use: () => { it.taken = true; F['took_' + id] = true; g.visible = false; game.inv.add(item, 1); game.audio.pickup(); game.player.model.play('interact', 0.5); onTake(); } });
  },
  ingredientSpot(game, id, m, ings) {
    const W = game.world; const st = game.state.flags;
    const g = new THREE.Group(); g.position.set(m.x, m.y, m.z);
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.18, 10), W.mats.potionGlass); jar.position.y = 0.09; g.add(jar);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 10), W.mats.cork); lid.position.y = 0.19; g.add(lid);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: SpellSystem.glowTexture(), color: 0x7fe0a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.45 })); sp.scale.setScalar(0.5); sp.position.y = 0.12; g.add(sp);
    game.scene.add(g);
    const spot = { id, g, ings, ready: true, t: 0 }; game.ingSpots.push(spot);
    W.addInteract({ id: 'ing_' + id, pos: new THREE.Vector3(m.x, m.y + 0.3, m.z), r: 1.6, prompt: () => spot.ready ? 'Récolter : ' + ings.map(i => INGREDIENTS[i].name).join(', ') : null,
      use: () => {
        spot.ready = false; spot.t = 90; g.visible = false; const bonus = (game.skill('pot4') ? 1 : 0) + (game.buffs.felix > 0 ? 1 : 0);
        for (const i of ings) game.inv.add(i, 1 + (INGREDIENTS[i].rare ? 0 : bonus));
        game.audio.pickup(); game.player.model.play('interact', 0.5); game.ui.toast('Récolté : ' + ings.map(i => INGREDIENTS[i].name).join(', ') + '.'); game.emit('collect', 'ingredient');
      } });
  },
  openShelf(game, instant) {
    const W = game.world, sh = W.named.secretShelf; if (game.state.flags.shelfOpen && !instant) return;
    game.state.flags.shelfOpen = true; sh.solid.enabled = false;
    // pivot autour du bord gauche
    const g = sh.group; const x0 = -25, z0 = -5.75; const pivotX = x0 - 0.8;
    const apply = (t) => { const a = -t * 1.45; g.rotation.y = a; g.position.set(pivotX + Math.cos(a) * 0.8, 0, z0 - Math.sin(a) * 0.8); };
    if (instant) apply(1); else { W.animate(2.2, apply); game.audio.grind(2.2); game.camera.addShake(0.3); }
    if (!instant) game.discoverSecret('bookcase', 'La bibliothèque pivotante');
  },
  openRunes(game, instant) {
    const W = game.world; const F = game.state.flags; if (F.runeOpen && !instant) return;
    F.runeOpen = true; const r = W.named.runeDoor; r.wallSolid.enabled = false;
    const blocks = W.zones.corridor.group; // le bloc visuel fait partie du maillage fusionné : on le masque avec un « trou » animé
    if (!W.named.runeHole) { const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.8), new THREE.MeshBasicMaterial({ color: 0x000000 })); hole.position.set(30, 1.4, 1.99); hole.rotation.y = Math.PI; blocks.add(hole); W.named.runeHole = hole; hole.scale.y = 0.001; }
    const hole = W.named.runeHole;
    const apply = (t) => { hole.scale.y = Math.max(0.001, t); hole.position.y = 1.4 - (1 - t) * 1.4 + 0.0; r.mesh.material.opacity = 1 - t; };
    // ouvrir réellement : on remplace le mur par l'embrasure (le mur fusionné reste derrière le trou noir ; la salle est accessible car le volume est désactivé)
    if (instant) apply(1); else { W.animate(1.6, apply); game.audio.grind(1.6); game.fx.spark(30, 1.4, 1.9, 0x8fffd0, 60, 3, 1, 0.12); }
    Secrets.hideMergedBlock(game, 'corridor', 30, 1.4, 2.3);
    if (!instant) { game.discoverSecret('runeDoor', 'La porte des runes'); game.emit('reveal', 'runeDoor'); }
  },
  // retire un bloc fusionné (mur factice) en écrasant ses triangles dans le maillage de zone
  hideMergedBlock(game, zone, x, y, z) {
    const grp = game.world.zones[zone].group;
    grp.traverse(o => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || o.geometry.attributes.position.count < 30) return;
      const p = o.geometry.attributes.position; let changed = false;
      for (let i = 0; i < p.count; i += 3) {
        let inside = true;
        for (let k = 0; k < 3; k++) { const px = p.getX(i + k), py = p.getY(i + k), pz = p.getZ(i + k); if (Math.abs(px - x) > 0.81 || Math.abs(py - y) > 1.41 || Math.abs(pz - z) > 0.31) { inside = false; break; } }
        if (inside) { for (let k = 0; k < 3; k++) p.setXYZ(i + k, 0, -999, 0); changed = true; }
      }
      if (changed) { p.needsUpdate = true; o.geometry.computeBoundingSphere(); }
    });
    if (game.world.named.runeHole) game.world.named.runeHole.visible = false;
  },
  openStatue(game, instant) {
    const W = game.world, st = W.named.snakeStatue; const F = game.state.flags; if (F.statueOpen && !instant) return;
    F.statueOpen = true; st.solid.enabled = false;
    const apply = (t) => { st.group.position.x = 45 + t * 1.7; st.group.rotation.y = Math.PI + t * 0.6; };
    if (instant) apply(1); else { W.animate(3, apply); game.audio.grind(3); game.camera.addShake(0.5); game.discoverSecret('statue', 'La statue du serpent'); game.emit('interact', 'snakeStatue'); }
  },
  buildRiddlePortrait(game) {
    const W = game.world; const grp = new THREE.Group(); grp.position.set(85.2 - 0.9, 24, -26.15); W.zones.grandstair.group.add(grp);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.0, 0.12), W.mats.gold); frame.position.set(0.9, 1.5, 0); grp.add(frame);
    const tex = W.mats.portraits[11 % W.mats.portraits.length];
    const canvas = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.7), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12 })); canvas.position.set(0.9, 1.5, 0.07); grp.add(canvas);
    const solid = W.col.add(84.2, 86.2, 24, 27, -26.4, -25.9, { kind: 'secret' });
    W.named.riddle = { grp, solid };
    if (game.state.flags.portraitOpen) Secrets.openPortrait(game, true);
  },
  openPortrait(game, instant) {
    const W = game.world, r = W.named.riddle; game.state.flags.portraitOpen = true; r.solid.enabled = false;
    const apply = (t) => { r.grp.rotation.y = t * 1.6; };
    if (instant) apply(1); else { W.animate(1.8, apply); game.audio.door(true); game.discoverSecret('portrait', 'Le tableau du chevalier'); }
  },
  toggleStair(game, instant) {
    const ms = game.world.named.movingStair; const to = ms.state === 'A' ? 'B' : 'A'; const from = ms.state === 'A' ? ms.posA : ms.posB; const dst = to === 'A' ? ms.posA : ms.posB;
    if (ms.moving) return; ms.moving = true;
    for (const s of ms.solA.concat(ms.solB)) s.enabled = false;
    const apply = (t) => { ms.group.position.set(lerp(from.x, dst.x, t), lerp(from.y, dst.y, t) + Math.sin(t * Math.PI) * 1.2, lerp(from.z, dst.z, t)); ms.group.rotation.y = lerp(from.ry, dst.ry, t); };
    const done = () => { ms.state = to; ms.moving = false; for (const s of (to === 'A' ? ms.solA : ms.solB)) s.enabled = true; game.state.flags.stairState = to; };
    const lever = game.world.named.stairLever.mesh; lever.rotation.x = to === 'A' ? -0.6 : 0.6;
    if (instant) { apply(1); done(); } else { game.world.animate(4, apply, done); game.audio.grind(4); game.camera.addShake(0.4); game.ui.toast('Dans un grondement de pierre, l\'escalier pivote vers ' + (to === 'A' ? 'le balcon supérieur.' : 'le rez-de-chaussée.')); }
  },
  checkDials(game) {
    const ds = game.world.named.symbolDials;
    if (ds.every((d, i) => d.value === DIAL_CODE[i])) {
      game.state.flags.dialsSolved = true; const gate = game.world.named.restrictedGate; gate.locked = false; gate.setOpen(true, game);
      game.ui.toast('Les cadrans s\'alignent avec un déclic. La grille de la Réserve s\'ouvre.'); game.discoverSecret('dials', 'Le mécanisme à symboles'); game.emit('flag', 'dialsSolved'); game.addXP(60);
    }
  },
  openFireplace(game, instant) {
    const W = game.world; const F = game.state.flags; if (F.fireOpen && !instant) return; F.fireOpen = true;
    for (const i of W.named.ghFire) W.flames.hide(i); if (W.named.ghFire.anchor) W.named.ghFire.anchor.on = false;
    W.named.ghFireSolid.enabled = false; W.named.ghPanel.solid.enabled = false;
    const p = W.named.ghPanel.mesh; const apply = (t) => { p.position.y = 9.75 - t * 2.3; };
    if (instant) apply(1); else { game.fx.mist(10.6, 9, -48.5, 0x555555, 30, 1.2); W.animate(2, apply); game.audio.grind(2); game.discoverSecret('fireplace', 'Le passage du foyer'); }
  },
  openGargoyle(game, instant) {
    const W = game.world, gg = W.named.gargoyleStatue; const F = game.state.flags; if (F.gargoyleOpen && !instant) return; F.gargoyleOpen = true; gg.solid.enabled = false;
    const apply = (t) => { gg.group.position.x = 85.5 - t * 1.9; gg.group.rotation.y = Math.PI + t * Math.PI / 2; gg.group.position.y = 16 + Math.sin(t * Math.PI) * 0.4; };
    if (instant) apply(1); else { W.animate(2.5, apply); game.audio.grind(2.5); game.ui.toast('« Mot de passe accepté. » La gargouille s\'écarte et révèle un escalier en spirale.'); game.discoverSecret('gargoyle', 'La gargouille du directeur'); game.emit('flag', 'gargoyleOpen'); }
  },
  openSlide(game, instant) {
    const W = game.world, s = W.named.slideShelf; const F = game.state.flags; if (F.slideOpen && !instant) return; F.slideOpen = true; s.solid.enabled = false;
    const apply = (t) => { s.group.position.y = 16 - t * 4.3; };
    if (instant) apply(1); else { W.animate(3, apply); game.audio.grind(3); game.camera.addShake(0.3); game.discoverSecret('stairs', 'L\'escalier caché'); game.emit('flag', 'slideOpen'); }
  },
  openRoR(game, instant) {
    const W = game.world, w = W.named.rorWall; const F = game.state.flags; if (F.rorOpen && !instant) return; F.rorOpen = true; w.solid.enabled = false;
    if (!W.named.rorDoor) { const fr = new THREE.Group(); const d = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3.2, 2.2), W.mats.wood); d.position.set(0, 1.6, 0); const d2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 2.3), W.mats.iron); d2.position.set(0, 3.25, 0); fr.add(d, d2); fr.position.set(82.85, 16, -67); W.zones.c7.group.add(fr); W.named.rorDoor = fr; }
    const door = W.named.rorDoor;
    const apply = (t) => { w.mesh.material = w.mesh.material.clone ? w.mesh.material : w.mesh.material; w.mesh.scale.y = 1 - t; w.mesh.position.y = 17.7 + t * 1.7; door.scale.y = t; door.children[0].scale.y = 1; door.position.x = 82.85 - t * 0.2; door.rotation.y = 0; if (t > 0.98) door.children[0].visible = false; };
    if (instant) apply(1); else { W.animate(2.5, apply); game.audio.grind(2.5); game.fx.spark(82.6, 17.6, -67, 0xd9a441, 80, 3, 1.2, 0.12); game.discoverSecret('ror', 'Le mur de la Salle sur Demande'); game.emit('flag', 'rorOpen'); }
  },
  // suivi des trois passages devant le mur
  updateRoR(game) {
    const F = game.state.flags; if (F.rorOpen || !F.rorKnown) return;
    const p = game.player.pos; if (game.world.currentZone !== 'c7') return;
    const side = p.z > -61 ? 1 : p.z < -73 ? 2 : 0;
    const R = Secrets.rorPass;
    if (side && R.side && side !== R.side) { R.count++; game.audio.whisper(); game.ui.toast(['Une fois… concentrez-vous sur un lieu où cacher ce qui doit l\'être.', 'Deux fois… le mur semble frémir.', 'Trois fois !'][Math.min(2, R.count - 1)], 2.5); if (R.count >= 3) Secrets.openRoR(game); }
    if (side) R.side = side;
  },
  // restaurer l'état visuel après un chargement
  restore(game) {
    const F = game.state.flags;
    if (F.shelfOpen) Secrets.openShelf(game, true);
    if (F.runeOpen) Secrets.openRunes(game, true);
    if (F.statueOpen) Secrets.openStatue(game, true);
    if (F.portraitOpen) Secrets.openPortrait(game, true);
    if (F.stairState === 'A') Secrets.toggleStair(game, true);
    if (F.dialsSolved) { const ds = game.world.named.symbolDials; ds.forEach((d, i) => { d.value = DIAL_CODE[i]; d.mesh.rotation.x = d.value / 6 * TAU; }); const gt = game.world.named.restrictedGate; gt.locked = false; gt.setOpen(true, null, true); }
    if (F.fireOpen) Secrets.openFireplace(game, true);
    if (F.gargoyleOpen) Secrets.openGargoyle(game, true);
    if (F.slideOpen) Secrets.openSlide(game, true);
    if (F.rorOpen) Secrets.openRoR(game, true);
    if (F.hasWand && game.world.named.wandMesh) game.world.named.wandMesh.visible = false;
    if (F.potionsEastOpen) { const d = game.world.named.potionsEast; d.locked = false; }
    if (F.astroOpen) { const d = game.world.named.astroDoor; d.locked = false; d.setOpen(true, null, true); for (const s of game.world.named.seals) { s.lit = true; s.mesh.material.opacity = 1; } }
    if (F.cell3) { const d = game.world.named.cell3Gate; d.locked = false; d.setOpen(true, null, true); }
  },
};
