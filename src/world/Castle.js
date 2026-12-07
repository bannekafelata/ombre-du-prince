// ============================================================================
// Plan du château : cachots (niveau 0), rez-de-chaussée (niveau 8 m),
// premier étage (16 m), bureau du directeur (24 m), tour d'astronomie (40 m),
// repaire secret (-6 m). Toutes les zones sont reliées et explorables.
// ============================================================================
'use strict';

const Castle = {
  async build(W, onProgress) {
    const tasks = [
      ['Appartements de Rogue', () => this.quarters(W)],
      ['Salle des potions', () => this.potions(W)],
      ['Passage secret', () => this.secretPassage(W)],
      ['Cachots de Serpentard', () => this.dungeons(W)],
      ['Repaire des Mangemorts', () => this.lair(W)],
      ['Hall d\'entrée', () => this.entrance(W)],
      ['Grande Salle', () => this.greatHall(W)],
      ['Grand escalier', () => this.grandStair(W)],
      ['Couloir du septième étage', () => this.corridor7(W)],
      ['Salle sur Demande', () => this.requirement(W)],
      ['Bureau du directeur', () => this.office(W)],
      ['Bibliothèque', () => this.library(W)],
      ['Tour d\'astronomie', () => this.astronomy(W)],
      ['Silhouette extérieure', () => this.exterior(W)],
    ];
    for (let i = 0; i < tasks.length; i++) { onProgress && onProgress(i / tasks.length, tasks[i][0]); await nextFrame(); tasks[i][1](); }
    // liens entre zones (visibilité et carte)
    const L = [['quarters', 'potions'], ['quarters', 'passage'], ['passage', 'cell1'], ['cell1', 'corridor'], ['potions', 'corridor'], ['corridor', 'runeRoom'], ['corridor', 'cell3'],
      ['corridor', 'lairTunnel'], ['lairTunnel', 'lair'], ['corridor', 'stairwell'], ['stairwell', 'entrance'], ['entrance', 'greathall'], ['greathall', 'niche'], ['entrance', 'grandstair'],
      ['grandstair', 'trophy'], ['grandstair', 'c7'], ['grandstair', 'library'], ['c7', 'ror'], ['c7', 'gargoyle'], ['gargoyle', 'office'], ['library', 'astroConn'], ['astroConn', 'astroTower'], ['astroTower', 'exterior']];
    for (const [a, b] of L) W.link(a, b);
    onProgress && onProgress(1, 'Château prêt');
  },

  // ============ NIVEAU 0 : APPARTEMENTS DE ROGUE ============
  quarters(W) {
    const c = Arch.begin(W, { id: 'quarters', name: 'Appartements de Rogue', level: 0, mapColor: '#2a4a3c' });
    Arch.room(c, { x0: -30, x1: -20, z0: -6, z1: 6, y: 0, h: 5, wall: 'dungeon', floor: 'floorDungeon', ceil: 'beams',
      openings: [{ side: 'e', at: 0, w: 1.8, h: 3.2 }, { side: 'n', at: -25, w: 1.4, h: 2.8 }] });
    const b = c.b;
    // bureau de Rogue
    Props.desk(c, -27.5, 0, -2.5, Math.PI / 2);
    Props.chair(c, -28.6, 0, -2.5, -Math.PI / 2);
    Props.candelabra(c, -27.3, 0.8, -3.3, false); W.lights.addAnchor(-27.3, 2.4, -3.3, 0xffa04a, 3.5, 8, 'quarters');
    // lit à baldaquin sobre
    b.box('woodDark', -26.5, 0.35, 4.3, 2.0, 0.5, 2.6); b.box('bannerGreen', -26.5, 0.65, 4.3, 1.95, 0.12, 2.5);
    for (const [x, z] of [[-27.45, 3.05], [-25.55, 3.05], [-27.45, 5.55], [-25.55, 5.55]]) b.cyl('woodDark', x, 1.4, z, 0.06, 0.06, 2.8, 8);
    b.box('woodDark', -26.5, 2.8, 4.3, 2.0, 0.1, 2.6);
    W.col.box(-26.5, 0.4, 4.3, 2.0, 0.8, 2.6, { kind: 'furniture' });
    // bibliothèque secrète (mur nord) + étagères
    c.noCol = false;
    Props.bookshelf(c, -28.2, 0, -5.55, 2.6, 3.2, 0, 0.5);
    Props.bookshelf(c, -22.0, 0, -5.55, 2.6, 3.2, 0, 0.5, true);
    // l'étagère pivotante est un objet séparé (voir SecretPassages)
    const shelf = new THREE.Group(); shelf.position.set(-25, 0, -5.75);
    { const sb = new Builder(); const sc = { b: sb, W, zone: 'quarters', group: shelf, noCol: true };
      Props.bookshelf(sc, 0, 0, 0, 1.6, 3.0, 0, 0.5); sb.build(shelf, W.mats); }
    c.group.add(shelf);
    W.named.secretShelf = { group: shelf, solid: W.col.add(-25.8, -24.2, 0, 3, -6.05, -5.45, { kind: 'secret' }) };
    // cheminée
    Props.fireplace(c, -20.4, 0, 3.5, -Math.PI / 2, 1.8);
    Props.rug(c, -24.5, 0, 1.5, 4, 3, 0, 'rug');
    Props.armor(c, -21, 0, -4.8, 0);
    Props.wallTorch(c, -29.7, 2.4, 1.5, Math.PI / 2, 'green');
    Props.portrait(c, -29.68, 2.5, -1.0, Math.PI / 2, 3, 0.9, 1.1);
    Props.cobweb(c, -29.9, 4.9, -5.9, 0); Props.cobweb(c, -20.1, 4.9, 5.9, Math.PI);
    // armoire à ingrédients
    Props.vialShelf(c, -29.6, 0, 3.8, 2.2, Math.PI / 2, makeRng(3));
    W.marker('spawn', -26.2, 0, 1.2, -Math.PI / 2);
    W.marker('wand', -27.4, 0.84, -2.2);
    W.marker('quarters_shelf', -25, 0, -4.9);
    Arch.end(c);
  },

  // ============ SALLE DES POTIONS ============
  potions(W) {
    const c = Arch.begin(W, { id: 'potions', name: 'Salle des potions', level: 0, mapColor: '#2b5a45' });
    Arch.room(c, { x0: -18.8, x1: -0.8, z0: -8, z1: 8, y: 0, h: 5, wall: 'dungeon', floor: 'floorDungeon', ceil: 'vault', vaultAxis: 'x', rise: 4,
      openings: [{ side: 'w', at: 0, w: 1.8, h: 3.2 }, { side: 'e', at: 0, w: 1.8, h: 3.2 }, { side: 'n', at: -9.8, w: 2.6, h: 3.4, bottom: 0 }] });
    const b = c.b, rng = makeRng(17);
    // tables de préparation et chaudrons
    const cz = [-3.2, 0.6, 4.2];
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) {
      const x = -15 + k * 5.4, z = cz[r];
      Props.table(c, x, 0, z, 2.6, 1.1, 0, 'woodDark');
      if (k === 1 && r === 1) continue;
      for (let v = 0; v < 4; v++) b.cyl(['potionGlass', 'potionGlass2', 'potionGlass3'][v % 3], x - 0.9 + v * 0.55, 0.88, z - 0.25, 0.04, 0.05, 0.18, 8, { noShadow: true });
      Props.cauldron(c, x + 0.4, 0.78, z + 0.15, 0.45, [0x2fbf6a, 0x8f5ac8, 0xc89a3a][(r + k) % 3]);
    }
    // grand chaudron de Rogue (station de préparation)
    Props.cauldron(c, -9.8, 0, 0.6, 1.25, 0x37d07a);
    W.named.mainCauldron = { x: -9.8, y: 0.8, z: 0.6 };
    // étagères de fioles et d'ingrédients
    for (let k = 0; k < 4; k++) Props.vialShelf(c, -16.5 + k * 4.2, 0, 7.6, 3.2, Math.PI, rng);
    Props.vialShelf(c, -18.4, 0, -4.5, 3, Math.PI / 2, rng);
    Props.bookshelf(c, -18.3, 0, 4.2, 3, 3.4, Math.PI / 2, 0.5);
    // bureau du maître de potions + tableau noir
    Props.desk(c, -4.2, 0, -5.6, Math.PI);
    b.box('black', -9.8, 2.6, -7.75, 4.5, 1.8, 0.08); b.box('woodDark', -9.8, 1.65, -7.7, 4.7, 0.1, 0.15);
    // cheminée devant laquelle le passage nord est caché ? non : passage nord = porte vers les escaliers des cachots
    Props.wallTorch(c, -18.6, 2.6, -1.8, Math.PI / 2, 'green');
    Props.wallTorch(c, -1.0, 2.6, 2.6, -Math.PI / 2, 'green');
    Props.wallTorch(c, -1.0, 2.6, -2.6, -Math.PI / 2, 'green');
    Props.chandelier(c, -9.8, 4.6, 0, 1.2, 8, 9);
    for (let i = 0; i < 6; i++) Props.candle(c, -14.4 + i * 1.1, 0.8, -3.6, 0.12 + rng() * 0.12);
    Props.snakeStatue(c, -17.6, 0, -7.0, Math.PI / 4, 0.8);
    Props.snakeStatue(c, -2.0, 0, -7.0, -Math.PI / 4, 0.8);
    // bocaux d'ingrédients (ramassables, cf. Potions.js)
    W.marker('ing_potions1', -15.5, 1.0, 7.3); W.marker('ing_potions2', -7.2, 1.0, 7.3); W.marker('ing_potions3', -18.1, 1.0, -4.5); W.marker('ing_potions4', -3.0, 0.9, -5.4);
    W.marker('letter', -4.7, 0.84, -5.4);
    W.marker('potionsCauldron', -9.8, 0, 2.2);
    // porte est (verrouillée au début) et porte nord (escalier de service, scellée)
    Arch.door(c, -0.5, 0, 0, 1.8, 3.2, Math.PI / 2, { id: 'potionsEast', locked: true, lockMsg: 'Un sortilège de verrouillage scelle la porte depuis le couloir. Il doit exister une autre sortie…' });
    Arch.door(c, -9.8, 0, -8.3, 2.6, 3.4, 0, { id: 'potionsNorth', locked: true, lockMsg: 'L\'escalier de service est condamné par ordre du directeur.' });
    Arch.end(c);
  },

  // ============ PASSAGE SECRET + CELLULE ============
  secretPassage(W) {
    const c = Arch.begin(W, { id: 'passage', name: 'Passage du Prince', level: 0, mapColor: '#3a3a2a', secret: true });
    Arch.room(c, { x0: -26, x1: -24, z0: -15, z1: -7.2, y: 0, h: 2.8, wall: 'dungeon', floor: 'floorDungeon', ceil: 'vault', vaultAxis: 'z', rise: 1, pilasters: false,
      openings: [{ side: 's', at: -25, w: 1.4, h: 2.8 }, { side: 'e', at: -14, w: 1.4, h: 2.6 }] });
    Arch.room(c, { x0: -22.8, x1: 3.6, z0: -15, z1: -13, y: 0, h: 2.8, wall: 'dungeon', floor: 'floorDungeon', ceil: 'vault', vaultAxis: 'x', rise: 1, pilasters: false,
      openings: [{ side: 'w', at: -14, w: 1.4, h: 2.6 }, { side: 's', at: 2.8, w: 1.4, h: 2.6 }] });
    c.z.bounds = { x0: -26, x1: 3.6, z0: -15, z1: -7.2, y0: -0.5, y1: 4 };
    Props.cobweb(c, -25.9, 2.7, -14.9, 0, 1); Props.cobweb(c, 3.5, 2.7, -13.1, Math.PI, 1);
    for (let k = 0; k < 4; k++) Props.candle(c, -20 + k * 6, 0, -14.6, 0.12, { color: 1 });
    W.lights.addAnchor(-10, 1.5, -14, 0x3fd98a, 1.6, 8, 'passage');
    W.lights.addAnchor(-25, 1.5, -11, 0x3fd98a, 1.4, 7, 'passage');
    W.marker('page1', -8, 0.1, -14.4);
    Arch.end(c);
    // cellule 1 (ouvre sur le couloir des cachots)
    const k = Arch.begin(W, { id: 'cell1', name: 'Cellule abandonnée', level: 0, mapColor: '#2a3a33' });
    Arch.room(k, { x0: 0.8, x1: 4.8, z0: -11.8, z1: -3.2, y: 0, h: 3.2, wall: 'dungeon', floor: 'floorDungeon', ceil: 'vault', vaultAxis: 'z', rise: 1.2, pilasters: false,
      openings: [{ side: 'n', at: 2.8, w: 1.4, h: 2.6 }, { side: 's', at: 2.8, w: 1.6, h: 2.6 }] });
    Arch.door(k, 2.8, 0, -2.9, 1.6, 2.6, 0, { id: 'cell1Gate', bars: true });
    k.b.box('woodDark', 1.4, 0.3, -9.5, 0.9, 0.5, 2); Props.barrel(k, 4.1, 0, -10.8, 1); Props.cobweb(k, 0.9, 3.1, -11.7, 0, 0.7);
    W.lights.addAnchor(2.8, 1.8, -7, 0x3fd98a, 1.2, 6, 'cell1');
    Arch.end(k);
  },

  // ============ CACHOTS DE SERPENTARD ============
  dungeons(W) {
    const c = Arch.begin(W, { id: 'corridor', name: 'Cachots de Serpentard', level: 0, mapColor: '#1f4a37' });
    Arch.room(c, { x0: 0.4, x1: 60, z0: -2, z1: 2, y: 0, h: 3.6, wall: 'dungeon', floor: 'floorDungeon', ceil: 'vault', vaultAxis: 'x', rise: 1.6, pilasterStep: 5,
      openings: [{ side: 'w', at: 0, w: 1.8, h: 3.2 }, { side: 'n', at: 2.8, w: 1.6, h: 2.6 }, { side: 'n', at: 12, w: 1.6, h: 2.6 }, { side: 'n', at: 22, w: 1.6, h: 2.6 },
        { side: 's', at: 30, w: 1.6, h: 2.8 }, { side: 's', at: 45, w: 2.0, h: 3.0 }, { side: 'e', at: 0, w: 2.0, h: 3.2 }] });
    const b = c.b;
    for (let x = 6; x < 60; x += 8) { Props.wallTorch(c, x, 2.0, -1.85, 0, 'green'); }
    for (let x = 10; x < 60; x += 8) { Props.wallTorch(c, x, 2.0, 1.85, Math.PI, 'green'); }
    Props.snakeStatue(c, 17, 0, 1.3, Math.PI, 0.7); Props.snakeStatue(c, 38, 0, 1.3, Math.PI, 0.7);
    // la statue mobile (passage vers le repaire) est séparée
    const st = new THREE.Group(); { const sb = new Builder(); const sc = { b: sb, W, zone: 'corridor', group: st }; Props.snakeStatue(sc, 0, 0, 0, Math.PI, 1.0); sb.build(st, W.mats); }
    st.position.set(45, 0, 1.7); c.group.add(st);
    W.named.snakeStatue = { group: st, solid: W.col.add(44.4, 45.6, 0, 3, 1.0, 2.6, { kind: 'secret' }) };
    for (let x = 4; x < 60; x += 9) Props.cobweb(c, x, 3.5, -1.95, 0, 0.6);
    // grilles des cellules 2 et 3
    Arch.door(c, 12, 0, -2.9, 1.6, 2.6, 0, { id: 'cell2Gate', bars: true, locked: true, lockMsg: 'La grille est rouillée et refuse de bouger.' });
    Arch.door(c, 22, 0, -2.9, 1.6, 2.6, 0, { id: 'cell3Gate', bars: true, locked: true, lockMsg: 'Une serrure enchantée maintient la grille. Seule une forme immatérielle pourrait passer entre les barreaux.' });
    // porte invisible révélée par Lumos (mur sud, x = 30)
    const fake = W.col.add(29.2, 30.8, 0, 2.8, 2.0, 2.6, { kind: 'secret' });
    b.box('dungeon', 30, 1.4, 2.3, 1.6, 2.8, 0.6);
    const runeGeo = new THREE.PlaneGeometry(1.4, 2.4); const runes = new THREE.Mesh(runeGeo, W.mats.rune.clone()); runes.position.set(30, 1.35, 1.98); runes.rotation.y = Math.PI; c.group.add(runes);
    runes.material.map = Castle.runeTexture(); runes.material.needsUpdate = true;
    W.runes.push({ mesh: runes, pos: new THREE.Vector3(30, 1.4, 1.9), id: 'runeDoor' });
    W.named.runeDoor = { wallSolid: fake, mesh: runes };
    // escalier vers l'est : porte vers la cage d'escalier
    W.marker('corridor_mid', 30, 0, 0); W.marker('corridor_east', 56, 0, 0, Math.PI / 2);
    W.marker('page2', 21.5, 0.1, -6.5);
    // cellules (décor)
    for (const [id, x0] of [['cell2', 10], ['cell3', 20]]) {
      const k = Arch.begin(W, { id, name: id === 'cell2' ? 'Cellule rouillée' : 'Cellule scellée', level: 0, mapColor: '#2a3a33' });
      Arch.room(k, { x0, x1: x0 + 4, z0: -8, z1: -3.2, y: 0, h: 3.2, wall: 'dungeon', floor: 'floorDungeon', ceil: 'vault', vaultAxis: 'z', rise: 1.2, pilasters: false, openings: [{ side: 's', at: x0 + 2, w: 1.6, h: 2.6 }] });
      k.b.box('woodDark', x0 + 0.6, 0.3, -6.5, 0.9, 0.5, 2); Props.cobweb(k, x0 + 0.1, 3.1, -7.9, 0, 0.7);
      W.lights.addAnchor(x0 + 2, 1.6, -5.5, 0x3fd98a, 1.0, 5, id);
      if (id === 'cell3') { Props.cauldron(k, x0 + 2.8, 0, -6.6, 0.5, 0x6a3ac8); W.marker('ing_cell3', x0 + 2.2, 0.6, -7.2); }
      Arch.end(k);
      if (id === 'cell2') W.link('corridor', 'cell2');
    }
    Arch.end(c);
    // salle secrète des runes
    const r = Arch.begin(W, { id: 'runeRoom', name: 'Salle des runes', level: 0, mapColor: '#3a3a2a', secret: true });
    Arch.room(r, { x0: 26, x1: 34, z0: 3.2, z1: 11, y: 0, h: 3.6, wall: 'dungeon', floor: 'floorDungeon', ceil: 'vault', vaultAxis: 'x', rise: 2, openings: [{ side: 'n', at: 30, w: 1.6, h: 2.8 }] });
    Props.bookshelf(r, 33.6, 0, 7, 3, 3, -Math.PI / 2, 0.5, true);
    Props.table(r, 29, 0, 8, 2.4, 1.2, 0, 'woodDark');
    Props.candelabra(r, 28.2, 0.78, 8.1);
    r.b.box('parchment', 29.6, 0.8, 8.0, 0.8, 0.01, 0.6, 0.1);
    Props.snakeStatue(r, 26.8, 0, 10.2, Math.PI / 4, 0.6);
    W.marker('runeMap', 29.6, 0.85, 8.0); W.marker('ing_rune', 26.8, 1.0, 4.4);
    Arch.end(r);
    W.link('corridor', 'cell3');
    // cage d'escalier vers le rez-de-chaussée
    const s = Arch.begin(W, { id: 'stairwell', name: 'Escalier des cachots', level: 0, mapColor: '#3a3d40' });
    Arch.room(s, { x0: 61.2, x1: 65.2, z0: -18, z1: 2, y: 0, h: 13, wall: 'stone', floor: 'floorDungeon', ceil: 'beams', pilasterStep: 5,
      openings: [{ side: 'w', at: 0, w: 2.0, h: 3.2 }, { side: 'n', at: 63.2, w: 2.2, h: 3.4, bottom: 8 }] });
    Arch.stairs(s, 61.2, 65.2, -14, -2, 0, 8, 'n', 'trim');
    s.b.box('trim', 63.2, 4, -16, 4, 8, 4); W.col.add(61.2, 65.2, -1, 8, -18, -14, { kind: 'floor' });
    for (let k = 0; k < 3; k++) Props.wallTorch(s, 61.4, 2.4 + k * 2.6, -3 - k * 4, Math.PI / 2);
    Props.portrait(s, 65.0, 6.5, -8, -Math.PI / 2, 5, 1.0, 1.3);
    Props.banner(s, 61.35, 11, -9, Math.PI / 2, 'bannerGreen', 1.4, 4);
    s.z.bounds = { x0: 61.2, x1: 65.2, z0: -18, z1: 2, y0: -0.5, y1: 13 };
    Arch.end(s);
  },
  runeTexture() {
    if (this._rt) return this._rt;
    const cv = TexGen.canvas(256, 384), g = cv.getContext('2d');
    g.clearRect(0, 0, 256, 384); g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.shadowColor = '#9fffd0'; g.shadowBlur = 18;
    g.beginPath(); const pts = pointedArchPts(200, 140, 12); g.moveTo(28, 370); g.lineTo(28, 200); for (const p of pts) g.lineTo(128 + p[0], 200 - p[1]); g.lineTo(228, 370); g.stroke();
    g.font = '28px serif'; g.fillStyle = '#ffffff'; const sym = ['ᛟ', 'ᛉ', 'ᛞ', 'ᚦ', 'ᛗ', 'ᛝ', 'ᚱ', 'ᛏ'];
    for (let i = 0; i < 8; i++) g.fillText(sym[i], 50 + (i % 4) * 44, 250 + Math.floor(i / 4) * 60);
    g.beginPath(); g.arc(128, 150, 30, 0, TAU); g.stroke();
    this._rt = TexGen.tex(cv, true, false); return this._rt;
  },

  // ============ REPAIRE DES MANGEMORTS (-6 m) ============
  lair(W) {
    const t = Arch.begin(W, { id: 'lairTunnel', name: 'Tunnel du serpent', level: -1, mapColor: '#2a2030', secret: true });
    Arch.room(t, { x0: 43, x1: 47, z0: 3.2, z1: 22, y: -6, h: 9.5, wall: 'dungeon', floor: 'floorDungeon', ceil: 'flat', pilasters: false, noFloor: true,
      openings: [{ side: 'n', at: 45, w: 2.0, h: 3.0, bottom: 6 }, { side: 's', at: 45, w: 2.4, h: 3.4 }] });
    t.b.box('floorDungeon', 45, -0.2, 3.9, 4, 0.4, 1.4); t.W.col.add(43, 47, -1, 0, 2.6, 4.6, { kind: 'floor' });
    Arch.stairs(t, 43, 47, 4.6, 18, -6, 0, 'n', 'dungeon');
    t.b.box('floorDungeon', 45, -6.2, 20.3, 4, 0.4, 4.6); W.col.add(43, 47, -7, -6, 18, 22.6, { kind: 'floor' });
    for (let k = 0; k < 3; k++) Props.wallTorch(t, 43.15, -3 - k * 1.5, 7 + k * 4, Math.PI / 2, 'green');
    t.z.bounds = { x0: 43, x1: 47, z0: 2.6, z1: 22, y0: -6.5, y1: 4 };
    Arch.end(t);
    const c = Arch.begin(W, { id: 'lair', name: 'Repaire des Mangemorts', level: -1, mapColor: '#30182a', secret: true });
    // sol en deux parties séparées par un gouffre (z 33 → 39)
    Arch.room(c, { x0: 30, x1: 62, z0: 23.2, z1: 50, y: -6, h: 9, wall: 'dungeon', floor: 'floorDungeon', ceil: 'vault', vaultAxis: 'z', rise: 8, ribStep: 4,
      floorRects: [[29.4, 62.6, 22.6, 33], [29.4, 62.6, 39, 50.6]], openings: [{ side: 'n', at: 45, w: 2.4, h: 3.4 }] });
    const b = c.b;
    // fond du gouffre
    b.box('dungeon', 46, -20.2, 36, 32, 0.4, 6); W.col.add(30, 62, -21, -20, 33, 39, { kind: 'pit', pit: true });
    for (const x of [30.6, 61.4]) b.box('dungeon', x, -13, 36, 1.2, 14, 6);
    // brume verdâtre au fond : flammes vertes très basses
    for (let k = 0; k < 14; k++) W.flames.add(31 + k * 2.2, -19.6, 34 + (k % 3) * 2, 1.2, 1, 0);
    W.lights.addAnchor(46, -15, 36, 0x2fbf6a, 6, 20, 'lair', 0);
    // colonnes, autel, symboles
    for (let z = 25; z <= 48; z += 6) { if (z > 31 && z < 40) continue; Props.column(c, 33, -6, z, 9, 0.45, 'dungeon'); Props.column(c, 59, -6, z, 9, 0.45, 'dungeon'); }
    b.box('trim', 46, -5.6, 46, 6, 0.8, 3); b.box('trim', 46, -5.0, 46, 4, 0.4, 2);
    W.col.add(43, 49, -6, -5.2, 44.5, 47.5, { kind: 'furniture' });
    for (const x of [41, 51]) { Props.candelabra(c, x, -6, 45); Props.candelabra(c, x, -6, 41); }
    // grand symbole au sol (serpent et crâne stylisés → symbole original : serpent enroulé autour d'une étoile)
    const sym = new THREE.Mesh(new THREE.CircleGeometry(3, 48), new THREE.MeshBasicMaterial({ map: Castle.sigilTexture(), transparent: true, toneMapped: false, depthWrite: false, opacity: 0.8 }));
    sym.rotation.x = -Math.PI / 2; sym.position.set(46, -5.98, 28); c.group.add(sym); W.named.lairSigil = sym;
    for (let k = 0; k < 5; k++) Props.wallTorch(c, 30.15, -3, 25 + k * 5.5 > 32 && 25 + k * 5.5 < 40 ? 42 : 25 + k * 5.5, Math.PI / 2, 'green');
    for (let k = 0; k < 5; k++) Props.wallTorch(c, 61.85, -3, 25 + k * 5.5 > 32 && 25 + k * 5.5 < 40 ? 47 : 25 + k * 5.5, -Math.PI / 2, 'green');
    Props.banner(c, 46, 1.5, 49.85, Math.PI, 'bannerGreen', 2.2, 6);
    W.marker('lair_entry', 45, -6, 25, Math.PI); W.marker('lair_voldemort', 46, -4.8, 46, Math.PI); W.marker('lair_bella', 42, -6, 30, Math.PI); W.marker('lair_edge', 46, -6, 31.5, Math.PI);
    W.marker('lair_far', 46, -6, 41.5, Math.PI);
    W.named.lairPit = { z0: 33, z1: 39, y: -6 };
    Arch.end(c);
  },
  sigilTexture() {
    const cv = TexGen.canvas(512), g = cv.getContext('2d'); g.clearRect(0, 0, 512, 512);
    g.strokeStyle = '#3fd98a'; g.shadowColor = '#3fd98a'; g.shadowBlur = 16; g.lineWidth = 6;
    g.beginPath(); g.arc(256, 256, 230, 0, TAU); g.stroke(); g.beginPath(); g.arc(256, 256, 200, 0, TAU); g.stroke();
    g.beginPath(); for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * TAU * 2 / 5; const x = 256 + Math.cos(a) * 190, y = 256 + Math.sin(a) * 190; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
    g.lineWidth = 14; g.beginPath(); for (let i = 0; i <= 80; i++) { const t = i / 80; const a = t * TAU * 1.5; const r = 150 - t * 110; const x = 256 + Math.cos(a) * r, y = 256 + Math.sin(a) * r; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  },

  // ============ HALL D'ENTRÉE (8 m) ============
  entrance(W) {
    const c = Arch.begin(W, { id: 'entrance', name: 'Hall d\'entrée', level: 1, mapColor: '#4a4540' });
    Arch.room(c, { x0: 50, x1: 74, z0: -46, z1: -19.2, y: 8, h: 13, wall: 'stone', floor: 'floorPolished', ceil: 'vault', vaultAxis: 'z', rise: 6,
      openings: [{ side: 's', at: 63.2, w: 2.2, h: 3.4 }, { side: 'w', at: -43, w: 3.2, h: 5.5 }, { side: 'e', at: -36, w: 3.0, h: 5 }, { side: 'n', at: 62, w: 4.4, h: 7.5 },
        { side: 'w', at: -30, w: 2, h: 5, bottom: 5, kind: 'window', glass: 0 }, { side: 'w', at: -24, w: 2, h: 5, bottom: 5, kind: 'window', glass: 1 }, { side: 'n', at: 54, w: 2, h: 5, bottom: 6, kind: 'window', glass: 1 }, { side: 'n', at: 70, w: 2, h: 5, bottom: 6, kind: 'window', glass: 0 }] });
    Arch.door(c, 62, 8, -46.3, 4.4, 7.5, 0, { id: 'mainDoors', locked: true, lockMsg: 'Les grandes portes sont scellées par les protections du directeur.' });
    // sabliers des maisons (couleurs génériques)
    const cols = ['green', 'red', 'blue', 'yellow']; for (let k = 0; k < 4; k++) Props.hourglass(c, 66 + k * 1.6, 8, -27, cols[k]);
    Props.chandelier(c, 62, 16, -33, 2.4, 14, 27); Props.chandelier(c, 62, 16, -24, 1.8, 10, 27);
    for (const z of [-40, -30]) { Props.wallTorch(c, 50.15, 10.5, z, Math.PI / 2); Props.wallTorch(c, 73.85, 10.5, z, -Math.PI / 2); }
    Props.armor(c, 52, 8, -44.5, 0); Props.armor(c, 72, 8, -44.5, 0); Props.armor(c, 52, 8, -21.5, Math.PI); Props.armor(c, 72, 8, -38, -Math.PI / 2);
    Props.gargoyle(c, 58.5, 8, -45.2, 0, 1); Props.gargoyle(c, 65.5, 8, -45.2, 0, 1);
    for (const [x, z] of [[56, -34], [68, -34]]) Props.column(c, x, 8, z, 13, 0.6);
    Props.rug(c, 62, 8, -33, 4, 22, 0, 'rug');
    for (let k = 0; k < 3; k++) Props.portrait(c, 73.68, 11, -26 - k * 6 < -34 && -26 - k * 6 > -38 ? -42 : -26 - k * 6, -Math.PI / 2, 6 + k, 1.2, 1.5);
    Props.banner(c, 50.2, 18, -36, Math.PI / 2, 'bannerGreen', 1.6, 5); Props.banner(c, 73.8, 18, -27, -Math.PI / 2, 'bannerRed', 1.6, 5);
    W.marker('entrance_center', 62, 8, -32, 0); W.marker('hagrid_post', 60, 8, -40, Math.PI); W.marker('entrance_from_stairs', 63.2, 8, -21, 0);
    Arch.end(c);
  },

  // ============ GRANDE SALLE ============
  greatHall(W) {
    const c = Arch.begin(W, { id: 'greathall', name: 'Grande Salle', level: 1, mapColor: '#5a4a35' });
    const wins = []; for (let x = 15; x <= 45; x += 6) { wins.push({ side: 'n', at: x, w: 2.4, h: 7.5, bottom: 4, kind: 'window', glass: (x / 6) | 0 }); wins.push({ side: 's', at: x + 1, w: 2.4, h: 7.5, bottom: 4, kind: 'window', glass: ((x / 6) | 0) + 1, shaft: false }); }
    Arch.room(c, { x0: 10, x1: 48.8, z0: -52, z1: -34, y: 8, h: 16, wall: 'stone', floor: 'floorPolished', ceil: 'sky', pilasterStep: 6,
      openings: [{ side: 'e', at: -43, w: 3.2, h: 5.5 }, { side: 'w', at: -48.5, w: 1.4, h: 2.4, arch: false }].concat(wins) });
    const b = c.b;
    // quatre longues tables + bancs
    const tz = [-48.2, -45, -41, -37.8];
    for (const z of tz) {
      Props.table(c, 31, 8, z, 24, 1.1, 0, 'woodDark');
      Props.bench(c, 31, 8, z - 0.95, 23); Props.bench(c, 31, 8, z + 0.95, 23);
      for (let x = 21; x <= 41; x += 2.5) { b.cyl('gold', x, 8.82, z + 0.25, 0.13, 0.1, 0.03, 12, { noShadow: true }); b.cyl('silver', x + 0.6, 8.86, z - 0.2, 0.04, 0.035, 0.12, 8, { noShadow: true }); }
      for (let x = 22; x <= 40; x += 6) Props.candelabra(c, x, 8.78, z, false);
    }
    // estrade et table des professeurs
    b.box('trim', 13, 8.3, -43, 6, 0.6, 17.6); W.col.add(10, 16, 7, 8.6, -51.8, -34.2, { kind: 'floor' });
    for (let k = 0; k < 2; k++) b.box('trim', 16.3 + k * 0.4, 8.075 + k * 0.15 - 0.1, -43, 0.4, 0.35 + k * 0.3, 10, 0, { noShadow: true });
    W.col.add(16, 16.8, 7, 8.3, -48, -38, { kind: 'step' });
    Props.table(c, 13.2, 8.6, -43, 1.2, 12, 0, 'woodDark');
    for (let k = 0; k < 9; k++) Props.chair(c, 12.1, 8.6, -48 + k * 1.25, Math.PI / 2, 'woodDark');
    b.box('gold', 12.0, 10.6, -43, 0.5, 2.4, 1.2); // trône du directeur
    // pupitre-hibou (lutrin)
    b.cyl('gold', 15.4, 9.2, -43, 0.08, 0.15, 1.2, 8); b.box('gold', 15.4, 9.85, -43, 0.4, 0.06, 0.6, 0);
    // bannières des quatre maisons (couleurs, motifs originaux)
    const bm = ['bannerGreen', 'bannerRed', 'bannerBlue', 'bannerYellow'];
    for (let k = 0; k < 4; k++) { Props.banner(c, 18 + k * 8, 21, -51.85, 0, bm[k], 2.2, 7); Props.banner(c, 21 + k * 8, 21, -34.15, Math.PI, bm[k], 2.2, 7); }
    W.named.ghFire = Props.fireplace(c, 10.4, 8.6, -48.5, Math.PI / 2, 2.4);
    W.named.ghFireSolid = W.col.solids[W.col.solids.length - 1];
    // panneau du fond du foyer (coulisse) + niche secrète derrière
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.3, 1.5), W.mats.dungeon); panel.position.set(9.75, 9.75, -48.5); c.group.add(panel);
    W.named.ghPanel = { mesh: panel, solid: W.col.add(9.5, 10.0, 8.6, 11.0, -49.3, -47.7, { kind: 'secret' }) };
    W.marker('ghFire', 11.6, 8.6, -48.5, -Math.PI / 2);
    Props.floatingCandles(c, 14, 46, -51, -35, 16.5, 19.5, W.quality === 'low' ? 110 : 220, 9);
    for (const z of [-50, -36]) for (const x of [12, 47]) Props.wallTorch(c, x, 11, z, z < -40 ? 0 : Math.PI);
    W.marker('greathall_center', 30, 8, -43, -Math.PI / 2); W.marker('dais', 14, 8.6, -43, Math.PI / 2); W.marker('ward1', 11.6, 8.6, -38.5);
    W.marker('menuCam', 44, 13, -39);
    Arch.end(c);
    const n = Arch.begin(W, { id: 'niche', name: 'Niche du foyer', level: 1, mapColor: '#4a3020', secret: true });
    Arch.room(n, { x0: 5.4, x1: 8.8, z0: -50.5, z1: -46.5, y: 8.6, h: 2.8, wall: 'dungeon', floor: 'floorDungeon', ceil: 'vault', vaultAxis: 'x', rise: 1, pilasters: false, openings: [{ side: 'e', at: -48.5, w: 1.4, h: 2.4, arch: false }] });
    n.b.box('floorDungeon', 9.35, 8.5, -48.5, 1.3, 0.2, 1.4); W.col.add(8.7, 10.0, 7.5, 8.6, -49.2, -47.8, { kind: 'floor' });
    Props.cobweb(n, 5.5, 10.7, -50.4, 0, 0.6); Props.candle(n, 6, 8.6, -50.1, 0.15); W.lights.addAnchor(6.5, 9.5, -48.5, 0xffa04a, 1.6, 5, 'niche');
    W.marker('niche_chest', 6.2, 8.6, -48.5); W.marker('ing_niche', 6.0, 8.8, -47.2);
    Arch.end(n);
  },

  // ============ GRAND ESCALIER ============
  grandStair(W) {
    const c = Arch.begin(W, { id: 'grandstair', name: 'Grand escalier', level: 1, mapColor: '#4d4840' });
    Arch.room(c, { x0: 75.2, x1: 95.2, z0: -46, z1: -26, y: 8, h: 24, wall: 'stone', floor: 'floorPolished', ceil: 'vault', vaultAxis: 'x', rise: 8, pilasterStep: 5,
      openings: [{ side: 'w', at: -36, w: 3.0, h: 5 }, { side: 'n', at: 85.2, w: 2.2, h: 3.4, bottom: 8 }, { side: 'e', at: -43.5, w: 2.4, h: 3.6, bottom: 8 },
        { side: 's', at: 85.2, w: 1.6, h: 2.8, bottom: 16 }, { side: 'e', at: -32, w: 2.2, h: 6, bottom: 18, kind: 'window', glass: 1 }, { side: 'w', at: -30, w: 2.2, h: 6, bottom: 18, kind: 'window', glass: 0 }] });
    const b = c.b;
    // palier du premier étage (y = 16) côté nord
    b.box('trim', 85.2, 15.8, -43.5, 20, 0.4, 5); W.col.add(75.2, 95.2, 15.6, 16, -46, -41, { kind: 'floor' });
    for (let x = 79.2; x <= 91.8; x += 0.9) { b.cyl('trim', x, 16.45, -40.9, 0.05, 0.07, 0.9, 6, { noShadow: true }); }
    b.box('trim', 85.4, 16.95, -40.9, 13, 0.12, 0.2); W.col.add(78.6, 92.0, 16, 17, -41.05, -40.75, { kind: 'rail', noStep: true });
    // volée fixe ouest (8 → 16)
    Arch.stairs(c, 75.7, 78.3, -41, -28.5, 8, 16, 'n', 'trim');
    // balcon supérieur sud (y = 24) avec le tableau de la galerie
    b.box('trim', 85.2, 23.8, -28.5, 20, 0.4, 5); W.col.add(75.2, 95.2, 23.6, 24, -31, -26, { kind: 'floor' });
    for (let x = 76; x <= 91.5; x += 0.9) b.cyl('trim', x, 24.45, -31.1, 0.05, 0.07, 0.9, 6, { noShadow: true });
    b.box('trim', 83.75, 24.95, -31.1, 15.5, 0.12, 0.2); W.col.add(75.2, 91.9, 24, 25, -31.25, -30.95, { kind: 'rail', noStep: true });
    // colonnes de soutien
    for (const x of [82, 88]) { Props.column(c, x, 8, -40.4, 7.6, 0.35); Props.column(c, x, 8, -31.6, 15.6, 0.35); }
    // ESCALIER MOBILE (deux positions) : groupe séparé
    const mv = new THREE.Group(); c.group.add(mv);
    const mb = new Builder();
    const flightLen = 10, steps = 32;
    for (let i = 0; i < steps; i++) { const t = (i + 0.5) / steps; mb.box('trim', 0, -4 + (i + 1) * 0.25 - 0.12, flightLen / 2 - t * flightLen, 2.4, 0.24, flightLen / steps + 0.02); }
    mb.box('trim', -1.3, -0.1, 0, 0.2, 0.5, flightLen + 0.6, 0); mb.box('trim', 1.3, -0.1, 0, 0.2, 0.5, flightLen + 0.6, 0);
    // longerons inclinés
    const ang = Math.atan2(8, flightLen);
    mb.boxR('trim', -1.3, 0, 0, 0.22, 0.6, Math.hypot(8, flightLen), ang, 0, 0); mb.boxR('trim', 1.3, 0, 0, 0.22, 0.6, Math.hypot(8, flightLen), ang, 0, 0);
    mb.build(mv, W.mats);
    // position A : palier 16 (z=-41) → balcon 24 (z=-31) ; position B : sol 8 (z=-28.5) → palier 16 (z=-38.5)
    const posA = { x: 93.4, y: 20, z: -36, ry: Math.PI }, posB = { x: 93.4, y: 12, z: -36, ry: 0 };
    mv.position.set(posB.x, posB.y, posB.z); mv.rotation.y = posB.ry;
    const solA = Arch.stairs(c, 92.2, 94.6, -41, -31, 16, 24, 's', 'trim', { noVisual: true, thin: true });
    const solB = Arch.stairs(c, 92.2, 94.6, -41, -31, 8, 16, 'n', 'trim', { noVisual: true, thin: true });
    for (const s of solA) s.enabled = false;
    W.named.movingStair = { group: mv, posA, posB, solA, solB, state: 'B' };
    // levier sur le palier
    b.box('iron', 90.6, 16.5, -45.5, 0.3, 1, 0.3); const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 6), W.mats.gold); lever.position.set(90.6, 17.2, -45.4); lever.rotation.x = 0.6; c.group.add(lever);
    W.named.stairLever = { mesh: lever, pos: new THREE.Vector3(90.6, 17, -45.2) };
    // tableaux enchantés sur trois niveaux
    let pi = 0;
    for (const yy of [11, 19.5, 27]) for (const z of [-44, -38, -32]) { if (yy > 18 && z === -32) continue; Props.portrait(c, 75.38, yy, z, Math.PI / 2, pi++, 1.1, 1.45); }
    for (const yy of [11, 27]) for (const x of [80, 86, 90]) Props.portrait(c, x, yy, -45.82, 0, pi++, 1.1, 1.45);
    // le tableau gardien du passage (balcon sud)
    W.marker('riddlePortrait', 85.2, 24, -26.8, 0);
    for (const [x, y, z, r] of [[75.4, 10.5, -30, Math.PI / 2], [95, 10.5, -38, -Math.PI / 2], [75.4, 18.5, -43, Math.PI / 2], [95, 26.5, -30, -Math.PI / 2], [75.4, 26.5, -29, Math.PI / 2]]) Props.wallTorch(c, x, y, z, r);
    Props.chandelier(c, 85.2, 26, -36, 2.6, 16, 39);
    Props.armor(c, 79.5, 16, -45, 0); Props.armor(c, 88, 24, -26.8, Math.PI);
    W.marker('grandstair_floor', 85, 8, -34, 0); W.marker('grandstair_landing', 85.2, 16, -43.5, 0); W.marker('ward2', 82, 16, -45); W.marker('mcgonagall_post', 84, 16, -43.5, Math.PI / 2);
    W.marker('grandstair_balcony', 85, 24, -28.5, Math.PI);
    Arch.end(c);
    // salle des trophées (derrière le tableau)
    const t = Arch.begin(W, { id: 'trophy', name: 'Salle des trophées oubliée', level: 2, mapColor: '#4a4030', secret: true });
    Arch.room(t, { x0: 79.2, x1: 91.2, z0: -24.8, z1: -16, y: 24, h: 4.5, wall: 'stone', floor: 'floorPolished', ceil: 'vault', vaultAxis: 'x', rise: 2.5, openings: [{ side: 'n', at: 85.2, w: 1.6, h: 2.8 }] });
    for (let k = 0; k < 4; k++) { t.b.box('woodDark', 80.5 + k * 3.2, 24.6, -16.5, 2.4, 1.2, 0.6); t.b.box('glassClear', 80.5 + k * 3.2, 25.7, -16.5, 2.3, 1.0, 0.5); for (let j = 0; j < 3; j++) t.b.cyl('gold', 79.8 + k * 3.2 + j * 0.7, 25.45, -16.5, 0.08, 0.12, 0.5, 8); W.col.add(79.3 + k * 3.2, 81.7 + k * 3.2, 24, 26.2, -16.8, -16.2); }
    Props.armor(t, 80, 24, -20, Math.PI / 2); Props.armor(t, 90.4, 24, -20, -Math.PI / 2);
    Props.candelabra(t, 85.2, 24, -19.5);
    t.b.box('trim', 85.2, 24.5, -22, 1.2, 1.0, 0.8); W.col.add(84.6, 85.8, 24, 25, -22.4, -21.6);
    W.marker('trophy_chest', 85.2, 25.05, -22); W.marker('page3', 89.5, 24.1, -23.8);
    Arch.end(t);
    W.named.trophyPortrait = null;
  },

  // ============ COULOIR DU SEPTIÈME ÉTAGE ============
  corridor7(W) {
    const c = Arch.begin(W, { id: 'c7', name: 'Couloir du septième étage', level: 2, mapColor: '#45403a' });
    Arch.room(c, { x0: 83, x1: 88, z0: -80, z1: -47.2, y: 16, h: 5, wall: 'stone', floor: 'floor', ceil: 'vault', vaultAxis: 'z', rise: 2.2, pilasterStep: 4.4,
      openings: [{ side: 's', at: 85.2, w: 2.2, h: 3.4 }, { side: 'n', at: 85.5, w: 2.0, h: 3.2 }, { side: 'w', at: -67, w: 2.4, h: 3.4 },
        { side: 'e', at: -55, w: 1.6, h: 3.4, bottom: 1.2, kind: 'window', glass: 0 }, { side: 'e', at: -75, w: 1.6, h: 3.4, bottom: 1.2, kind: 'window', glass: 1 }] });
    const b = c.b;
    // mur dissimulant la Salle sur Demande : bloc qui disparaît
    const wallBlock = new THREE.Mesh(new THREE.BoxGeometry(0.62, 3.4, 2.4), W.mats.stone); wallBlock.position.set(82.7, 17.7, -67); c.group.add(wallBlock);
    const blockSolid = W.col.add(82.4, 83.0, 16, 19.4, -68.2, -65.8, { kind: 'secret' });
    W.named.rorWall = { mesh: wallBlock, solid: blockSolid };
    // tapisserie en face
    { const g = new THREE.PlaneGeometry(4, 3.2); b.add(g, Builder.M(87.85, 18.2, -67, 0, -Math.PI / 2, 0), 'tapestry', { keepUV: true, noShadow: true }); g.dispose(); b.cyl('gold', 87.8, 19.85, -67, 0.03, 0.03, 4.4, 6, { rx: Math.PI / 2 }); }
    for (const z of [-50, -60, -72]) { Props.wallTorch(c, 83.15, 18.5, z, Math.PI / 2); }
    for (const z of [-62, -78]) Props.wallTorch(c, 87.85, 18.5, z, -Math.PI / 2);
    Props.armor(c, 87.3, 16, -58.5, -Math.PI / 2); Props.armor(c, 87.3, 16, -63.5, -Math.PI / 2);
    Props.portrait(c, 83.18, 18, -52.5, Math.PI / 2, 9, 1, 1.3); Props.portrait(c, 83.18, 18, -76, Math.PI / 2, 10, 1, 1.3);
    // gargouille gardienne (mobile)
    const gg = new THREE.Group(); { const sb = new Builder(); Props.gargoyle({ b: sb, W, zone: 'c7', group: gg }, 0, 0, 0, Math.PI, 1.15); sb.build(gg, W.mats); }
    gg.position.set(85.5, 16, -79.4); c.group.add(gg);
    W.named.gargoyleStatue = { group: gg, solid: W.col.add(84.4, 86.6, 16, 19, -80.4, -78.6, { kind: 'secret' }) };
    // trois dalles de passage (Salle sur Demande)
    W.marker('ror_pace_a', 85.5, 16, -61); W.marker('ror_pace_b', 85.5, 16, -73);
    W.marker('c7_mid', 85.5, 16, -60, 0); W.marker('draco_post', 85.8, 16, -64, Math.PI); W.marker('gargoyle_front', 85.5, 16, -77.4, Math.PI);
    W.marker('page4', 87.4, 16.1, -79.4);
    Arch.end(c);
  },

  // ============ SALLE SUR DEMANDE ============
  requirement(W) {
    const c = Arch.begin(W, { id: 'ror', name: 'Salle sur Demande', level: 2, mapColor: '#3f3550', secret: true });
    Arch.room(c, { x0: 60, x1: 81.8, z0: -78, z1: -56, y: 16, h: 11, wall: 'stone', floor: 'floor', ceil: 'vault', vaultAxis: 'x', rise: 6,
      openings: [{ side: 'e', at: -67, w: 2.4, h: 3.4 }, { side: 'n', at: 66, w: 2, h: 5, bottom: 4, kind: 'window', glass: 1 }, { side: 'n', at: 76, w: 2, h: 5, bottom: 4, kind: 'window', glass: 0 }] });
    const rng = makeRng(99);
    // allées de tas d'objets (dédale)
    const piles = [[78, -60], [78, -74], [74, -58.5], [74, -63], [74, -71], [74, -75.5], [70, -60], [70, -66], [70, -72], [66, -58.5], [66, -64], [66, -70], [66, -76], [62.5, -61], [62.5, -73]];
    for (const [x, z] of piles) Props.pile(c, x, 16, z, rng, 1.2 + rng() * 0.5);
    // armoire à disparaître (ouest)
    const cab = new THREE.Group(); { const sb = new Builder(); sb.box('woodDark', 0, 1.4, 0, 1.6, 2.8, 1.0); sb.box('black', 0, 1.4, 0.51, 1.3, 2.4, 0.02); sb.box('gold', 0.3, 1.4, 0.55, 0.06, 0.2, 0.06); sb.box('woodDark', 0, 2.95, 0, 1.9, 0.3, 1.2); sb.box('woodDark', 0, 3.25, 0, 1.0, 0.3, 0.6); sb.build(cab, W.mats); }
    cab.position.set(61.2, 16, -67); cab.rotation.y = Math.PI / 2; c.group.add(cab); W.col.add(60.5, 61.9, 16, 19, -67.8, -66.2, { kind: 'furniture' });
    W.named.cabinet = { group: cab, pos: new THREE.Vector3(62.2, 17.2, -67) };
    for (const [x, z] of [[72, -67], [64, -67], [77, -67]]) Props.candelabra(c, x, 16, z + 1.6);
    Props.chandelier(c, 70, 25, -67, 2, 10, 32);
    W.marker('ror_entry', 80.5, 16, -67, Math.PI / 2); W.marker('cabinet_front', 63.5, 16, -67, Math.PI / 2);
    W.marker('frag1', 66, 16.3, -61.3); W.marker('frag2', 70.2, 16.3, -75.6); W.marker('frag3', 77.6, 16.3, -57.0);
    W.marker('page5', 62.2, 16.1, -77);
    Arch.end(c);
  },

  // ============ TOUR DE LA GARGOUILLE + BUREAU ============
  office(W) {
    const g = Arch.begin(W, { id: 'gargoyle', name: 'Escalier de la gargouille', level: 2, mapColor: '#4a4035' });
    const cx = 85.5, cz = -85.4, r = 3.6;
    g.z.bounds = { x0: cx - r, x1: cx + r, z0: cz - r, z1: cz + r + 1.2, y0: 15.5, y1: 27 };
    g.b.cyl('floor', cx, 15.8, cz, r + 0.6, r + 0.6, 0.4, 24); W.col.add(cx - r - 0.6, cx + r + 0.6, 15, 16, cz - r - 0.6, cz + r + 1.2, { kind: 'floor' });
    Arch.ringWall(g, cx, cz, r, 16, 27, [{ a: Math.PI / 2, half: 0.3, bottom: 16, top: 19.4 }, { a: -Math.PI / 2, half: 0.3, bottom: 24, top: 27.2 }], 'stone', 24);
    // raccords
    for (const s of [-1, 1]) { g.b.box('stone', cx + s * 1.6, 20, -80.9, 1.2, 8, 0.6); W.col.add(cx + s * 1.6 - 0.6, cx + s * 1.6 + 0.6, 16, 24, -81.2, -80.6, { kind: 'wall' }); }
    g.b.box('floor', cx, 15.8, -80.9, 2.4, 0.4, 0.8);
    const steps = 34, rise = 8 / steps, a0 = 120 * Math.PI / 180, da = 15 * Math.PI / 180;
    Arch.spiral(g, cx, cz, 0.8, r, 16, steps, rise, a0, da, 'trim');
    g.b.box('trim', cx, 23.8, cz - 2.4, 3.2, 0.4, 2.4); W.col.add(cx - 1.6, cx + 1.6, 23.6, 24, cz - r, cz - 1.2, { kind: 'floor' });
    for (let k = 0; k < 3; k++) { const a = a0 + k * 10 * da + 0.4; Props.wallTorch(g, cx + Math.cos(a) * (r - 0.1), 17.5 + k * 2.4, cz + Math.sin(a) * (r - 0.1), -a - Math.PI / 2); }
    g.b.box('stone', cx, 27.2, cz, 2 * r + 1.2, 0.4, 2 * r + 1.2); W.col.add(cx - r, cx + r, 27, 28, cz - r, cz + r, { kind: 'ceiling' });
    Arch.end(g);
    // bureau circulaire
    const c = Arch.begin(W, { id: 'office', name: 'Bureau du directeur', level: 3, mapColor: '#3d3a55' });
    const ox = 85.5, oz = -98.5, R = 7.5;
    c.z.bounds = { x0: ox - R, x1: ox + R, z0: oz - R, z1: oz + R + 0.8, y0: 23.5, y1: 34 };
    c.b.cyl('floorPolished', ox, 23.8, oz, R + 0.6, R + 0.6, 0.4, 32); W.col.add(ox - R - 0.6, ox + R + 0.6, 23, 24, oz - R - 0.6, oz + R + 1.4, { kind: 'floor' });
    Arch.ringWall(c, ox, oz, R, 24, 33, [{ a: Math.PI / 2, half: 0.16, bottom: 24, top: 27.2 }, { a: -Math.PI / 2, half: 0.25, bottom: 27, top: 31, window: true }, { a: Math.PI, half: 0.2, bottom: 27, top: 31, window: true }, { a: 0, half: 0.2, bottom: 27, top: 31, window: true }], 'stone', 32);
    for (const s of [-1, 1]) { c.b.box('stone', ox + s * 1.4, 28, -90.25, 1.2, 8, 0.9); W.col.add(ox + s * 1.4 - 0.6, ox + s * 1.4 + 0.6, 24, 32, -90.7, -89.8, { kind: 'wall' }); }
    c.b.box('floorPolished', ox, 23.8, -90.2, 1.8, 0.4, 1);
    c.b.cyl('woodDark', ox, 33.2, oz, R + 0.6, R + 0.6, 0.4, 32); W.col.add(ox - R, ox + R, 33, 34, oz - R, oz + R, { kind: 'ceiling' });
    // bibliothèque circulaire (segments) + galerie
    const sb = Builder; c.noCol = false;
    for (let i = 0; i < 16; i++) {
      const a = (i + 0.5) / 16 * TAU; if (Math.abs(angleDiff(a, Math.PI / 2)) < 0.35 || Math.abs(angleDiff(a, -Math.PI / 2)) < 0.3 || Math.abs(angleDiff(a, 0)) < 0.25 || Math.abs(angleDiff(a, Math.PI)) < 0.25) continue;
      const rr = R - 0.3; Props.bookshelf(c, ox + Math.cos(a) * rr, 24, oz + Math.sin(a) * rr, 2.6, 2.8, -a - Math.PI / 2, 0.5, i % 2 === 0);
    }
    // portraits des anciens directeurs (anneau supérieur)
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU; if (Math.abs(angleDiff(a, Math.PI / 2)) < 0.4) continue; const rr = R - 0.05; Props.portrait(c, ox + Math.cos(a) * rr, 29.6, oz + Math.sin(a) * rr, -a - Math.PI / 2, i + 2, 0.9, 1.1); }
    // bureau ancien, pensine, instruments
    c.b.box('trim', ox, 24.25, oz - 3.2, 6, 0.5, 3.5); W.col.add(ox - 3, ox + 3, 23.5, 24.5, oz - 5, oz - 1.45, { kind: 'step' });
    Props.desk(c, ox, 24.5, oz - 3.4, Math.PI);
    Props.chair(c, ox, 24.5, oz - 4.3, 0, 'gold');
    Props.pensieve(c, ox + 4.2, 24, oz + 1.5);
    Props.armillary(c, ox - 4.2, 24, oz + 1.2, 0.9); Props.armillary(c, ox - 2.5, 25.3, oz - 3.6, 0.4);
    c.b.box('gold', ox + 2.7, 24.9, oz - 2.2, 0.08, 1.8, 0.08); c.b.box('gold', ox + 2.7, 25.8, oz - 2.2, 0.6, 0.06, 0.06); // perchoir
    for (let k = 0; k < 6; k++) Props.candle(c, ox - 0.8 + k * 0.32, 25.3, oz - 3.0, 0.14);
    Props.chandelier(c, ox, 31.5, oz, 2.0, 12, 33);
    Props.rug(c, ox, 24, oz + 1, 6, 6, 0.3, 'rug');
    W.lights.addAnchor(ox, 27, oz, 0xffc070, 6, 16, 'office');
    W.marker('office_entry', ox, 24, -91.5, 0); W.marker('dumbledore_desk', ox, 24.5, oz - 4.2, 0); W.marker('pensieve', ox + 4.2, 24, oz + 1.5); W.marker('ward3', ox - 4.5, 24, oz - 3.5);
    W.marker('page6', ox - 5.2, 24.1, oz + 4.2);
    Arch.end(c);
  },

  // ============ BIBLIOTHÈQUE ============
  library(W) {
    const c = Arch.begin(W, { id: 'library', name: 'Bibliothèque', level: 2, mapColor: '#4a3a28' });
    Arch.room(c, { x0: 96.4, x1: 130, z0: -56, z1: -20, y: 16, h: 10, wall: 'stone', floor: 'floor', ceil: 'beams',
      openings: [{ side: 'w', at: -43.5, w: 2.4, h: 3.6 }, { side: 'n', at: 113, w: 2.0, h: 3.2 },
        { side: 's', at: 102, w: 2.2, h: 5.5, bottom: 3, kind: 'window', glass: 0 }, { side: 's', at: 110, w: 2.2, h: 5.5, bottom: 3, kind: 'window', glass: 1 }, { side: 's', at: 118, w: 2.2, h: 5.5, bottom: 3, kind: 'window', glass: 0 },
        { side: 'e', at: -30, w: 2.2, h: 5.5, bottom: 3, kind: 'window', glass: 1 }] });
    const b = c.b;
    // rangées d'étagères (allée centrale à z ≈ -43.5)
    for (let x = 100; x <= 116; x += 4) {
      for (const z of [-53, -49]) { Props.bookshelf(c, x, 16, z, 3.2, 4.2, Math.PI / 2, 0.6, (x / 4) % 2 === 0); }
      for (const z of [-38, -34, -30]) { Props.bookshelf(c, x, 16, z, 3.2, 4.2, Math.PI / 2, 0.6, (x / 4) % 2 === 1); }
    }
    for (const z of [-54.5, -24]) for (let x = 99; x <= 117; x += 3.4) { if (z < -40 && Math.abs(x - 113) < 2.6) continue; Props.bookshelf(c, x, 16, z < -40 ? -55.6 : -20.4, 3.2, z < -40 ? 6 : 2.8, z < -40 ? 0 : Math.PI, 0.55, x % 2 === 0); }
    // tables de lecture
    for (const x of [102, 108, 114]) { Props.table(c, x, 16, -26, 2.8, 1.2, 0, 'woodDark'); Props.candelabra(c, x, 16.78, -26, x === 108); for (const s of [-1, 1]) Props.chair(c, x + s * 0.8, 16, -26.9, 0); }
    // Réserve (section interdite) : grille à x = 120
    b.box('iron', 120, 16.1, -38, 0.12, 0.2, 36);
    for (let z = -55.8; z <= -20.2; z += 0.22) { if (Math.abs(z + 43.5) < 1.1) continue; b.cyl('iron', 120, 19.0, z, 0.02, 0.02, 6, 4, { noShadow: true }); }
    b.box('iron', 120, 22.0, -38, 0.12, 0.12, 36);
    W.col.add(119.9, 120.1, 16, 22, -56, -44.6, { kind: 'grate', seeThrough: true }); W.col.add(119.9, 120.1, 16, 22, -42.4, -20, { kind: 'grate', seeThrough: true });
    Arch.door(c, 120, 16, -43.5, 2.2, 3.2, Math.PI / 2, { id: 'restrictedGate', bars: true, locked: true, noInteract: true });
    // mécanisme à symboles (4 cadrans) près de la grille
    W.named.symbolDials = [];
    for (let k = 0; k < 4; k++) {
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 16), W.mats.brass); dial.rotation.z = Math.PI / 2; dial.position.set(119.75, 17.2 + k * 0.5, -45.4); c.group.add(dial);
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.2), W.mats.glow); tick.position.set(-0.05, 0, 0.12); dial.add(tick);
      W.named.symbolDials.push({ mesh: dial, value: 0, pos: new THREE.Vector3(119.4, 17.2 + k * 0.5, -45.4) });
    }
    b.box('trim', 119.85, 18, -45.4, 0.2, 2.4, 0.7);
    // intérieur de la réserve
    for (const z of [-53, -47, -38, -32, -26]) Props.bookshelf(c, 125, 16, z, 3.6, 4, Math.PI / 2, 0.6, true);
    // cloison + étagère qui s'enfonce dans le sol → escalier caché vers la mezzanine
    b.box('stone', 127.6, 18.9, -54.7, 0.6, 5.8, 2.6); b.box('stone', 127.6, 18.9, -47.9, 0.6, 5.8, 6.6); W.col.add(127.3, 127.9, 16, 21.8, -56, -53.4, { kind: 'wall' }); W.col.add(127.3, 127.9, 16, 21.8, -51.2, -44.6, { kind: 'wall' });
        const slide = new THREE.Group(); { const sb = new Builder(); Props.bookshelf({ b: sb, W, zone: 'library', group: slide, noCol: true }, 0, 0, 0, 2.2, 4.2, -Math.PI / 2, 0.5); sb.build(slide, W.mats); }
    slide.position.set(126.95, 16, -52.3); c.group.add(slide);
    W.named.slideShelf = { group: slide, solid: W.col.add(126.7, 127.3, 16, 20.2, -53.4, -51.2, { kind: 'secret' }) };
    b.box('stone', 127.6, 21.0, -52.3, 0.6, 1.6, 2.2); W.col.add(127.3, 127.9, 20.2, 21.8, -53.4, -51.2, { kind: 'lintel' }); // linteau
    Arch.stairs(c, 127.9, 130, -53, -42, 16, 21, 's', 'trim', { thin: true });
    b.box('woodDark', 127.9, 20.8, -36, 4.2, 0.4, 12); W.col.add(125.8, 130, 20.6, 21, -42, -30, { kind: 'floor' });
    for (let z = -41.5; z <= -30.2; z += 0.6) b.cyl('woodDark', 125.9, 21.5, z, 0.04, 0.04, 1.0, 6, { noShadow: true });
    W.col.add(125.75, 126.05, 21, 22, -42, -30, { kind: 'rail', noStep: true });
    b.box('woodDark', 128.6, 21.6, -31.5, 1.2, 1.2, 0.6); W.col.add(128, 129.2, 21, 22.2, -31.8, -31.2, { kind: 'furniture' }); // lutrin
    W.marker('princeBook', 128.6, 22.25, -31.5);
    Props.candelabra(c, 127, 21, -33.5);
    // lustres
    for (const x of [104, 112, 124]) Props.chandelier(c, x, 23.5, -43.5, 1.6, 10, 26);
    for (const z of [-47, -40]) { Props.wallTorch(c, 96.55, 19, z, Math.PI / 2); }
    W.marker('library_entry', 98.5, 16, -43.5, -Math.PI / 2); W.marker('hermione_post', 108, 16, -27.2, Math.PI); W.marker('dials', 119.3, 16, -45.4, -Math.PI / 2);
    W.marker('restricted_inside', 122.5, 16, -43.5); W.marker('ing_library', 125, 17.2, -24.5); W.marker('page7', 98.2, 16.1, -21.5);
    W.marker('library_north', 113, 16, -54.5, Math.PI);
    Arch.door(c, 113, 16, -56.3, 2.0, 3.2, 0, { id: 'astroDoor', locked: true, lockMsg: 'Une serrure enchantée : trois sceaux lumineux attendent chacun un sortilège différent.' });
    Arch.end(c);
  },

  // ============ TOUR D'ASTRONOMIE ============
  astronomy(W) {
    const k = Arch.begin(W, { id: 'astroConn', name: 'Passage de la tour', level: 2, mapColor: '#3a3d45' });
    Arch.room(k, { x0: 111, x1: 115, z0: -65, z1: -57.2, y: 16, h: 4.5, wall: 'stone', floor: 'floor', ceil: 'vault', vaultAxis: 'z', rise: 1.8, pilasters: false,
      openings: [{ side: 's', at: 113, w: 2.0, h: 3.2 }, { side: 'n', at: 113, w: 2.0, h: 3.2 }] });
    Props.wallTorch(k, 111.15, 18.2, -61, Math.PI / 2);
    // trois sceaux de la serrure enchantée (face au passage)
    W.named.seals = [];
    const sealCols = [0xfff2c0, 0xff3030, 0xff7a30];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 24), new THREE.MeshBasicMaterial({ color: sealCols[i], toneMapped: false, transparent: true, opacity: 0.25 }));
      m.position.set(112.2 + i * 0.8, 20.4, -55.75); k.group.add(m);
      W.named.seals.push({ mesh: m, pos: m.position.clone(), lit: false, spell: ['lumos', 'expelliarmus', 'stupefy'][i] });
    }
    Arch.end(k);
    const c = Arch.begin(W, { id: 'astroTower', name: 'Tour d\'astronomie', level: 2, mapColor: '#353a48', seeAll: false });
    const cx = 113, cz = -71.6, r = 5.2; const top = 40;
    c.z.bounds = { x0: cx - 12, x1: cx + 12, z0: cz - 12, z1: cz + 12, y0: 15.5, y1: 60 };
    c.b.cyl('floor', cx, 15.8, cz, r + 0.6, r + 0.6, 0.4, 28); W.col.add(cx - r - 0.6, cx + r + 0.6, 15, 16, cz - r - 0.6, cz + r + 1.2, { kind: 'floor' });
    const gaps = [{ a: Math.PI / 2, half: 0.22, bottom: 16, top: 19.2 }];
    for (let k2 = 0; k2 < 6; k2++) gaps.push({ a: k2 * 1.05 + 0.3, half: 0.07, bottom: 20 + k2 * 3.4, top: 22 + k2 * 3.4, window: true });
    Arch.ringWall(c, cx, cz, r, 16, top - 0.5, gaps, 'stone', 36);
    for (const s of [-1, 1]) { c.b.box('stone', cx + s * 1.6, 18, -65.6, 1.2, 4, 0.5); W.col.add(cx + s * 1.6 - 0.6, cx + s * 1.6 + 0.6, 16, 20, -65.85, -65.35, { kind: 'wall' }); }
    c.b.box('floor', cx, 15.8, -65.6, 2.2, 0.4, 0.6);
    const steps = 96, rise = 24 / steps, a0 = 120 * Math.PI / 180, da = 15 * Math.PI / 180;
    Arch.spiral(c, cx, cz, 1.0, r, 16, steps, rise, a0, da, 'trim');
    for (let k2 = 0; k2 < 8; k2++) { const a = a0 + k2 * 12 * da + 0.3; Props.wallTorch(c, cx + Math.cos(a) * (r - 0.1), 17.8 + k2 * 3, cz + Math.sin(a) * (r - 0.1), -a - Math.PI / 2); }
    // plateforme sommitale (trappe autour des dernières marches)
    const lastA = a0 + (steps - 1) * da; const hx = [], hz = [];
    for (let i = steps - 7; i < steps; i++) { const a = a0 + i * da; for (const rr of [1.0, r]) { hx.push(cx + Math.cos(a) * rr); hz.push(cz + Math.sin(a) * rr); } }
    const hx0 = Math.min(...hx) - 0.3, hx1 = Math.max(...hx) + 0.3, hz0 = Math.min(...hz) - 0.3, hz1 = Math.max(...hz) + 0.3;
    const P = 11; const rects = [[cx - P, hx0, cz - P, cz + P], [hx1, cx + P, cz - P, cz + P], [hx0, hx1, cz - P, hz0], [hx0, hx1, hz1, cz + P]];
    for (const q of rects) { if (q[1] - q[0] < 0.05 || q[3] - q[2] < 0.05) continue; c.b.box('floor', (q[0] + q[1]) / 2, top - 0.25, (q[2] + q[3]) / 2, q[1] - q[0], 0.5, q[3] - q[2]); W.col.add(q[0], q[1], top - 0.5, top, q[2], q[3], { kind: 'floor' }); }
    // sous-face et contreforts de la plateforme
    c.b.cyl('stone', cx, top - 3, cz, P - 0.5, r + 0.6, 5, 24, { open: true });
    // parapet crénelé
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * TAU; const px = cx + Math.cos(a) * (P - 0.3), pz = cz + Math.sin(a) * (P - 0.3);
      c.b.boxR('stone', px, top + 0.55, pz, 0.5, 1.1, 1.45, 0, -a, 0);
      if (i % 2 === 0) c.b.boxR('stone', px, top + 1.35, pz, 0.5, 0.5, 0.8, 0, -a, 0);
    }
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; const px = cx + Math.cos(a) * (P - 0.3), pz = cz + Math.sin(a) * (P - 0.3); W.col.add(px - 1.1, px + 1.1, top, top + 20, pz - 1.1, pz + 1.1, { kind: 'wall', seeThrough: true }); }
    W.col.add(cx - P - 1, cx + P + 1, top + 20, top + 22, cz - P - 1, cz + P + 1, { kind: 'ceiling' });
    // instruments astronomiques
    Props.telescope(c, cx + 6, top, cz - 4, 0.6); Props.telescope(c, cx - 6.5, top, cz + 3, 2.4); Props.armillary(c, cx + 5.5, top, cz + 5.5, 1.3);
    Props.candelabra(c, cx - 7, top, cz - 5); Props.candelabra(c, cx + 7.5, top, cz + 1);
    c.b.cyl('stone', cx, top + 0.1, cz, 3.2, 3.4, 0.2, 32);
    W.lights.addAnchor(cx, top + 4, cz, 0x8fa8d0, 3, 22, 'astroTower', 0);
    W.marker('astro_base', cx, 16, -67.5, 0); W.marker('astro_top', cx, top, cz + 6, Math.PI); W.marker('astro_center', cx, top, cz, 0); W.marker('dumbledore_top', cx, top, cz - 6, 0);
    W.marker('astro_mid', cx + Math.cos(a0 + 40 * da) * 3, 16 + 41 * rise, cz + Math.sin(a0 + 40 * da) * 3);
    Arch.end(c);
    c.z.topY = top;
  },

  // ============ SILHOUETTE EXTÉRIEURE (vue depuis la tour) ============
  exterior(W) {
    const c = Arch.begin(W, { id: 'exterior', name: 'Extérieur', level: 9, mapColor: '#000' });
    c.z.alwaysVisible = false; c.z.bounds = null;
    const b = c.b; const rng = makeRng(404);
    const tower = (x, z, r, h, y0) => {
      b.cyl('stone', x, y0 + h / 2, z, r, r * 1.05, h, 16);
      b.geo('slate', new THREE.ConeGeometry(r * 1.25, r * 3, 16), x, y0 + h + r * 1.5, z, 0, 0, 0, 1);
      for (let k = 0; k < 3; k++) { const a = rng() * TAU; const wy = y0 + h * (0.3 + k * 0.25); W.flames.add(x + Math.cos(a) * (r + 0.05), wy, z + Math.sin(a) * (r + 0.05), 1.0, 0, 0); }
    };
    const hall = (x0, x1, z0, z1, y0, y1, axis) => {
      b.box('stone', (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0);
      const L = axis === 'x' ? x1 - x0 : z1 - z0, S = axis === 'x' ? z1 - z0 : x1 - x0;
      const g = new THREE.ConeGeometry(S * 0.72, S * 0.7, 4, 1); g.rotateY(Math.PI / 4); g.scale(1, 1, L / S * 1.0);
      if (axis === 'x') g.rotateY(Math.PI / 2);
      b.geo('slate', g, (x0 + x1) / 2, y1 + S * 0.35, (z0 + z1) / 2, 0, 0, 0, 1); g.dispose();
      for (let k = 0; k < L / 6; k++) { const t = (k + 0.5) / (L / 6); const wx = axis === 'x' ? lerp(x0, x1, t) : x0 - 0.05, wz = axis === 'x' ? z0 - 0.05 : lerp(z0, z1, t); if (rng() < 0.6) W.flames.add(wx, (y0 + y1) / 2, wz, 1.4, 0, 0); }
    };
    // masses de bâtiments couvrant les salles intérieures (toitures visibles depuis la tour)
    hall(9.4, 49.4, -52.6, -33.4, 5, 24.6, 'x');   // Grande Salle
    hall(49.4, 74.6, -46.6, -18.6, 5, 27.6, 'z');  // hall
    hall(74.6, 95.8, -46.6, -25.4, 5, 40.6, 'x');  // grand escalier
    hall(95.8, 130.6, -56.6, -19.4, 5, 26.6, 'x'); // bibliothèque
    hall(59.4, 82.4, -78.6, -55.4, 5, 33.6, 'x');  // salle sur demande
    hall(82.4, 88.6, -80.6, -46.6, 5, 27.6, 'z');  // couloir
    hall(-31, 66, -16, 12, -2, 7, 'x');            // cachots (soubassement)
    tower(85.5, -98.5, 8.6, 12, 22); tower(85.5, -85.4, 4.4, 16, 12);
    tower(-34, -20, 6, 38, -4); tower(10, -58, 5, 40, 4); tower(50, -58, 5, 36, 4); tower(140, -60, 6, 44, 4); tower(140, -14, 5, 30, 4); tower(30, -8, 7, 30, 4); tower(-10, -60, 5, 34, 4);
    tower(160, -100, 8, 22, 0); tower(40, -110, 6, 28, 0);
    // tour d'astronomie : fût extérieur
    b.cyl('stone', 113, 27, -71.6, 6.0, 6.2, 22.4, 24, { open: true });
    // rempart et éperon rocheux
    b.box('dungeon', 60, -8, -40, 220, 16, 160);
    for (let k = 0; k < 30; k++) { const a = k / 30 * TAU; b.geo('dungeon', new THREE.DodecahedronGeometry(14 + rng() * 10, 0), 60 + Math.cos(a) * 120, -12, -40 + Math.sin(a) * 90, rng(), rng(), 0, 1); }
    Arch.end(c);
    c.group.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  },
};
