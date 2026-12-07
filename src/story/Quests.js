// ============================================================================
// Missions de « L'Ombre du Prince ». Cinq chapitres principaux, missions des
// Mangemorts, missions secondaires, secrets, défis magiques et énigmes.
// Chaque étape : texte, événement attendu (ev/id/count) ou condition (cond),
// marqueur de destination, actions d'entrée et de sortie.
// ============================================================================
'use strict';

const at = (x, y, z) => () => ({ x, y, z });

const QUESTS = {
  // ======================= CHAPITRE 1 =======================
  m1_wake: { cat: 'main', chapter: 1, title: 'L’appel des ténèbres',
    desc: 'La Marque des Ténèbres vous brûle l’avant-bras. Le Seigneur des Ténèbres vous appelle. Préparez-vous et quittez vos appartements sans éveiller les soupçons.',
    onStart: g => { g.setChapter(1); },
    steps: [
      { text: 'Prendre votre baguette sur le bureau', ev: 'interact', id: 'wand', marker: 'wand' },
      { text: 'Allumer votre baguette avec Lumos (touche L)', ev: 'cast', id: 'lumos', marker: 'wand' },
      { text: 'Lire la lettre au sceau noir dans la salle des potions', ev: 'interact', id: 'letter', marker: 'letter' },
      { text: 'Préparer une potion de soin au chaudron (récoltez les ingrédients sur les étagères)', ev: 'brew', id: 'heal', marker: 'potionsCauldron' },
      { text: 'Trouver le passage secret caché dans vos appartements', ev: 'interact', id: 'secretShelf', marker: 'quarters_shelf' },
      { text: 'Suivre le passage du Prince jusqu’aux cachots de Serpentard', ev: 'zone', id: 'corridor', marker: 'corridor_mid' },
    ],
    rewards: { xp: 120 }, next: ['m1_dungeons', 'sec_pages', 'sec_passages'] },
  m1_dungeons: { cat: 'main', chapter: 1, title: 'Les gardiens de pierre',
    desc: 'Dumbledore a animé les vieilles armures des cachots pour la nuit. Elles ne doivent pas donner l’alerte.',
    steps: [
      { text: 'Neutraliser les armures enchantées qui patrouillent dans les cachots', ev: 'defeat', id: 'armor', count: 3, marker: 'corridor_mid' },
      { text: 'Révéler la porte invisible du couloir à la lumière de Lumos', ev: 'reveal', id: 'runeDoor', marker: at(30, 0, 1.2) },
      { text: 'Étudier la carte des passages runiques', ev: 'interact', id: 'runeMap', marker: 'runeMap' },
      { text: 'Monter par l’escalier des cachots jusqu’au Hall d’entrée', ev: 'zone', id: 'entrance', marker: 'entrance_from_stairs' },
    ],
    onComplete: g => { g.state.flags.potionsEastOpen = true; const d = g.world.named.potionsEast; d.locked = false; },
    rewards: { xp: 180, spells: ['legilimens'] }, next: ['m2_hall'] },

  // ======================= CHAPITRE 2 =======================
  m2_hall: { cat: 'main', chapter: 2, title: 'Les secrets de Poudlard',
    desc: 'Le château est encore éveillé. Vous devez trouver Drago Malefoy sans éveiller les soupçons des professeurs.',
    onStart: g => { g.setChapter(2); },
    steps: [
      { text: 'Parler à Hagrid dans le Hall d’entrée', ev: 'talk', id: 'hagrid', marker: 'hagrid_post' },
      { text: 'Passer par la Grande Salle puis saluer McGonagall au Grand escalier', ev: 'talk', id: 'mcgonagall', marker: 'mcgonagall_post' },
      { text: 'Retrouver Drago Malefoy au septième étage', ev: 'talk', id: 'draco', marker: 'draco_post' },
    ],
    rewards: { xp: 150, rep: { trust: 5 } }, next: ['m2_secrets'] },
  m2_secrets: { cat: 'main', chapter: 2, title: 'La Salle sur Demande',
    desc: 'L’Armoire à disparaître est la porte des Mangemorts. Ouvrez la Salle sur Demande et réparez l’armoire. Votre ancien manuel, caché dans la Réserve, contient le sortilège qui vous manque.',
    steps: [
      { text: 'Ouvrir la Salle sur Demande : passer trois fois devant le mur nu', ev: 'flag', id: 'rorOpen', marker: 'c7_mid' },
      { text: 'Retrouver les trois fragments de l’armoire (Lumos les fait briller)', ev: 'collect', id: 'fragment', count: 3, marker: 'ror_entry' },
      { text: 'Ouvrir la grille de la Réserve (mécanisme à symboles de la bibliothèque)', ev: 'flag', id: 'dialsSolved', marker: 'dials' },
      { text: 'Trouver le chemin vers la mezzanine de la Réserve', ev: 'flag', id: 'slideOpen', marker: at(126.4, 16, -51.6) },
      { text: 'Récupérer le manuel du Prince', ev: 'interact', id: 'princeBook', marker: 'princeBook' },
      { tag: 'repair', text: 'Réparer l’Armoire à disparaître', ev: 'interact', id: 'cabinet', marker: 'cabinet_front' },
    ],
    onComplete: g => { g.state.flags.cabinetFixed = true; g.cine.play('cabinet'); },
    rewards: { xp: 300, rep: { trust: 10 } }, next: ['m3_deatheaters'] },

  // ======================= CHAPITRE 3 =======================
  m3_deatheaters: { cat: 'deatheater', chapter: 3, title: 'Les Mangemorts',
    desc: 'L’armoire est réparée. Bellatrix Lestrange vient éprouver votre loyauté avant de vous conduire au repaire.',
    onStart: g => { g.setChapter(3); },
    steps: [
      { text: 'Accueillir Bellatrix Lestrange devant l’armoire', ev: 'talk', id: 'bellatrix', marker: 'cabinet_front' },
      { text: 'Remporter le duel d’entraînement contre Bellatrix', ev: 'defeat', id: 'bellatrix', marker: 'cabinet_front', onEnter: g => g.save.autosave('Avant le duel') },
      { text: 'Écouter Bellatrix', ev: 'talk', id: 'bellatrix', marker: 'cabinet_front' },
      { text: 'Ouvrir la statue du serpent dans les cachots', ev: 'interact', id: 'snakeStatue', marker: at(45, 0, 0.6) },
      { text: 'Descendre au repaire des Mangemorts', ev: 'zone', id: 'lair', marker: 'lair_entry' },
      { text: 'Vous présenter devant le Seigneur des Ténèbres', ev: 'talk', id: 'voldemort', marker: 'lair_edge' },
      { text: 'Traverser le gouffre sous forme de fumée noire (F, Espace pour monter)', ev: 'flag', id: 'chasmCrossed', marker: 'lair_far' },
      { tag: 'altar', text: 'Recevoir les ordres du Maître à l’autel', ev: 'interact', id: 'altar', marker: at(46, -6, 44.6) },
    ],
    rewards: { xp: 400, rep: { trust: 15, loyalty: 10 } }, next: ['m4_betrayal', 'ch_lair', 'pz_cell3'] },

  // ======================= CHAPITRE 4 =======================
  m4_betrayal: { cat: 'main', chapter: 4, title: 'La trahison',
    desc: 'Trois pierres de garde soutiennent les protections du château. Brisez-les et les Mangemorts pourront entrer. Vos collègues ne vous laisseront pas faire.',
    onStart: g => { g.setChapter(4); },
    steps: [
      { text: 'Hagrid garde le Hall d’entrée : l’endormir', ev: 'defeat', id: 'hagrid', marker: 'hagrid_post', onEnter: g => g.save.autosave('Chapitre 4') },
      { text: 'Briser la première pierre de garde (estrade de la Grande Salle)', ev: 'ward', id: 'ward1', marker: 'ward1' },
      { text: 'Vaincre McGonagall sur le palier du Grand escalier', ev: 'defeat', id: 'mcgonagall', marker: 'mcgonagall_post', onEnter: g => g.save.autosave('Avant McGonagall') },
      { text: 'Briser la deuxième pierre de garde (palier du Grand escalier)', ev: 'ward', id: 'ward2', marker: 'ward2' },
      { text: 'Obtenir le mot de passe de la gargouille', ev: 'flag', id: 'gargoylePass', marker: 'mcgonagall_post' },
      { text: 'Ouvrir le passage de la gargouille', ev: 'flag', id: 'gargoyleOpen', marker: 'gargoyle_front' },
      { text: 'Entrer dans le bureau du directeur', ev: 'zone', id: 'office', marker: 'office_entry' },
      { text: 'Briser la troisième pierre de garde', ev: 'ward', id: 'ward3', marker: 'ward3' },
      { tag: 'pensieve', text: 'Consulter la Pensine du directeur', ev: 'interact', id: 'pensieve', marker: 'pensieve' },
    ],
    rewards: { xp: 500, rep: { trust: 10, suspicion: 30 } }, next: ['m5_tower'] },

  // ======================= CHAPITRE 5 =======================
  m5_tower: { cat: 'main', chapter: 5, title: 'La tour d’astronomie',
    desc: 'Les protections sont tombées. Dumbledore attend au sommet de la tour d’astronomie. Il faut en finir.',
    onStart: g => { g.setChapter(5); },
    steps: [
      { text: 'Rejoindre Drago et les Mangemorts au septième étage', ev: 'talk', id: 'draco', marker: 'draco_post' },
      { text: 'Neutraliser sans les blesser les élèves qui défendent la bibliothèque', ev: 'defeat', id: 'student', count: 3, marker: 'library_entry', onEnter: g => g.save.autosave('Chapitre 5') },
      { text: 'Allumer les trois sceaux de la tour : Lumos, Expelliarmus, Stupéfix', ev: 'flag', id: 'astroOpen', marker: at(113, 16, -58) },
      { text: 'Monter au sommet de la tour d’astronomie', ev: 'flag', id: 'astroTop', marker: 'astro_top' },
      { text: 'Affronter Albus Dumbledore', ev: 'defeat', id: 'dumbledore', marker: 'astro_center', onEnter: g => g.save.autosave('Avant Dumbledore') },
    ],
    onComplete: g => { g.state.flags.freeRoam = true; g.cine.play('ending'); g.setChapter(6); },
    rewards: { xp: 800 }, next: ['free_roam'] },
  free_roam: { cat: 'main', chapter: 6, title: 'Le nouveau maître du château',
    desc: 'L’histoire est terminée. Explorez librement Poudlard, terminez les missions secondaires, les défis et les secrets.',
    steps: [{ text: 'Exploration libre : trouvez tous les secrets du château', ev: 'never' }] },

  // ======================= SECONDAIRES =======================
  sq_lantern: { cat: 'side', title: 'La lanterne de Hagrid', desc: 'Hagrid a égaré sa vieille lanterne dans les cachots, près de l’escalier.',
    steps: [
      { text: 'Retrouver la lanterne de Hagrid (cachots, côté est)', ev: 'collect', id: 'lantern', marker: 'corridor_east' },
      { text: 'Rapporter la lanterne à Hagrid', ev: 'talk', id: 'hagrid', marker: 'hagrid_post', onDone: g => g.inv.remove('lantern') },
    ], rewards: { xp: 100, items: { heal: 2 }, rep: { suspicion: -10 } } },
  sq_ginny: { cat: 'side', title: 'Le carnet perdu', desc: 'Ginny Weasley a oublié son carnet de défense à la bibliothèque.',
    steps: [
      { text: 'Retrouver le carnet de Ginny à la bibliothèque', ev: 'collect', id: 'notebook', marker: at(114.6, 16, -25.7) },
      { text: 'Rendre le carnet à Ginny dans la Grande Salle', ev: 'talk', id: 'ginny', marker: at(26, 8, -38.5), onDone: g => g.inv.remove('notebook') },
    ], rewards: { xp: 100, items: { regen: 1 }, rep: { suspicion: -5 } } },
  sq_ron: { cat: 'side', title: 'La plume mâchonnée', desc: 'Ron Weasley a perdu sa plume de devoirs quelque part dans la Grande Salle.',
    steps: [
      { text: 'Retrouver la plume de Ron dans la Grande Salle', ev: 'collect', id: 'quill', marker: at(43.5, 8, -41.2) },
      { text: 'Rendre la plume à Ron', ev: 'talk', id: 'ron', marker: at(24, 8, -47), onDone: g => g.inv.remove('quill') },
    ], rewards: { xp: 80, items: { speed: 1 }, rep: { suspicion: -5 } } },

  // ======================= SECRETS =======================
  sec_pages: { cat: 'secret', title: 'Les pages du Prince', desc: 'Sept pages de vos anciens carnets sont dispersées dans le château. Chacune rapporte un point de compétence.',
    steps: [{ text: 'Retrouver les pages du Prince', ev: 'collect', id: 'page', count: 7 }], rewards: { xp: 200, items: { felix: 1 } } },
  sec_passages: { cat: 'secret', title: 'Les dix passages', desc: 'Poudlard cache des passages que même les préfets ignorent. Trouvez-en dix.',
    steps: [{ text: 'Découvrir dix passages secrets', ev: 'secret', count: 10 }], rewards: { xp: 300, skill: 1 } },

  // ======================= DÉFIS =======================
  ch_combo: { cat: 'challenge', title: 'Maître des enchaînements', desc: 'Réussir trois enchaînements de sorts : Stupéfix puis Sectumsempra, Expelliarmus puis Stupéfix, ou Légilimancie puis un sort offensif.',
    steps: [{ text: 'Réussir des enchaînements de sorts', ev: 'combo', count: 3 }], rewards: { xp: 150, skill: 1 } },
  ch_parry: { cat: 'challenge', title: 'Le renvoi parfait', desc: 'Lever Protego au tout dernier moment renvoie le sort à son lanceur.',
    steps: [{ text: 'Renvoyer des sorts avec un Protego parfait', ev: 'reflect', count: 3 }], rewards: { xp: 150, skill: 1 } },
  ch_lair: { cat: 'challenge', title: 'L’épreuve des spectres', desc: 'Le Maître a laissé trois gardiens spectraux dans le repaire pour éprouver ses fidèles.',
    steps: [{ text: 'Vaincre les gardiens spectraux du repaire', ev: 'defeat', id: 'spectre', count: 3, marker: 'lair_far' }], rewards: { xp: 250, items: { regen: 2 }, rep: { trust: 5 } } },

  // ======================= ÉNIGMES =======================
  pz_portrait: { cat: 'puzzle', title: 'Le chevalier du balcon', desc: 'Un tableau du balcon supérieur pose une devinette à qui veut passer.',
    steps: [{ text: 'Répondre à la devinette du chevalier (balcon du Grand escalier)', ev: 'flag', id: 'portraitOpen', marker: 'riddlePortrait' }], rewards: { xp: 120 } },
  pz_cell3: { cat: 'puzzle', title: 'La cellule scellée', desc: 'Une grille enchantée des cachots ne cède qu’à une forme immatérielle.',
    steps: [{ text: 'Entrer dans la cellule scellée et l’ouvrir de l’intérieur', ev: 'flag', id: 'cell3', marker: at(22, 0, -2) }], rewards: { xp: 120, items: { poly: 1 } } },
  pz_fire: { cat: 'puzzle', title: 'Le foyer froid', desc: 'Une rumeur d’élève : la grande cheminée de la Grande Salle cacherait une niche.',
    steps: [{ text: 'Trouver le passage de la cheminée de la Grande Salle', ev: 'secret', id: 'fireplace', marker: 'ghFire' }], rewards: { xp: 100 } },
};
