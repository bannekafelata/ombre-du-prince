// ============================================================================
// Inventaire d'ingrédients et préparation de potions au chaudron.
// ============================================================================
'use strict';

const INGREDIENTS = {
  asphodele: { name: 'Racine d\'asphodèle', desc: 'Racine pâle et amère, base de nombreux remèdes.' },
  armoise: { name: 'Armoise amère', desc: 'Herbe argentée cueillie à la nouvelle lune.' },
  ortie: { name: 'Ortie séchée', desc: 'Stimule le sang et accélère la guérison.' },
  lune: { name: 'Pierre de lune pilée', desc: 'Poudre nacrée qui apaise la magie.' },
  argent: { name: 'Poussière d\'argent', desc: 'Renforce et stabilise les décoctions.' },
  bezoard: { name: 'Bézoard', desc: 'Pierre protectrice contre les poisons et les maléfices.' },
  corne: { name: 'Corne de bicorne râpée', desc: 'Ingrédient rare, très énergisant.', rare: true },
  salamandre: { name: 'Écaille de salamandre', desc: 'Encore tiède. Donne vivacité et chaleur.' },
  plume: { name: 'Plume de phénix cendré', desc: 'Une plume qui semble s\'effacer à la lumière.', rare: true },
  chrysope: { name: 'Chrysopes infusées', desc: 'Insectes macérés vingt et un jours.' },
  sisymbre: { name: 'Sisymbre', desc: 'Herbe aromatique aux propriétés métamorphiques.' },
  cheveu: { name: 'Mèche de cheveux d\'un préfet', desc: 'Récupérée dans un dortoir de Serpentard.', rare: true },
  sable: { name: 'Sable d\'heure doré', desc: 'Grains d\'un sablier qui ne s\'écoule jamais.', rare: true },
  oeuf: { name: 'Œuf d\'occamy', desc: 'Coquille d\'argent pur. Extrêmement précieux.', rare: true },
};
const RECIPES = {
  heal: { name: 'Potion de soin', ings: ['asphodele', 'armoise', 'ortie'], color: '#c0392b', desc: 'Rend 60 points de vie. Touche H.' },
  regen: { name: 'Potion de régénération magique', ings: ['lune', 'argent', 'armoise'], color: '#3a6ad0', desc: 'Restaure toute l\'énergie magique et double sa régénération pendant 30 s.' },
  invis: { name: 'Potion d\'invisibilité', ings: ['chrysope', 'plume', 'lune'], color: '#9ab8c8', desc: 'Les adversaires ne vous voient plus pendant 25 s.' },
  speed: { name: 'Potion de rapidité', ings: ['ortie', 'corne', 'salamandre'], color: '#d08a2a', desc: 'Déplacements accélérés pendant 30 s.' },
  resist: { name: 'Potion de résistance magique', ings: ['bezoard', 'corne', 'argent'], color: '#5a8a6a', desc: 'Dégâts subis réduits de moitié pendant 40 s.' },
  felix: { name: 'Felix Felicis', ings: ['sable', 'oeuf', 'salamandre'], color: '#e0c040', desc: 'Chance liquide : temps de recharge réduits de 40 % et trouvailles rares pendant 60 s.' },
  poly: { name: 'Polynectar', ings: ['chrysope', 'sisymbre', 'cheveu'], color: '#6a7a3a', desc: 'Apparence d\'un préfet de Serpentard pendant 90 s : les professeurs ne vous soupçonnent pas.' },
};
const ITEMS = {
  wand: { name: 'Baguette de Rogue', desc: 'Bois sombre, ferme et précise.' },
  letter: { name: 'Lettre au sceau noir', desc: '« Les protections du château nous tiennent dehors. Trouve le chemin que seul le Prince connaît. Le garçon Malefoy t\'attend au septième étage. — B. »' },
  runeMap: { name: 'Carte des passages runiques', desc: 'Révèle sur la carte les passages secrets découverts et suggère ceux à trouver.' },
  princeBook: { name: 'Manuel du Prince', desc: 'Votre ancien manuel annoté. La marge contient un sortilège de votre invention.' },
  fragment: { name: 'Fragment de l\'armoire', desc: 'Éclat de bois verni qui vibre faiblement.' },
  lantern: { name: 'Lanterne de Hagrid', desc: 'Une lanterne cabossée, gravée d\'un « R.H. ».' },
  notebook: { name: 'Carnet de Ginny', desc: 'Un carnet de notes de défense contre les forces du Mal.' },
  quill: { name: 'Plume d\'aigle de Ron', desc: 'Une plume de devoirs, mâchonnée au bout.' },
  page: { name: 'Page du Prince', desc: 'Une page arrachée à vos anciens carnets.' },
};

class Inventory {
  constructor(game) { this.game = game; }
  get S() { return this.game.state.inventory; }
  add(id, n) {
    n = n || 1;
    if (INGREDIENTS[id]) { this.S.ing[id] = (this.S.ing[id] || 0) + n; }
    else if (RECIPES[id]) { this.S.pot[id] = (this.S.pot[id] || 0) + n; }
    else { this.S.items[id] = (this.S.items[id] || 0) + n; }
  }
  count(id) { return INGREDIENTS[id] ? (this.S.ing[id] || 0) : RECIPES[id] ? (this.S.pot[id] || 0) : (this.S.items[id] || 0); }
  remove(id, n) { n = n || 1; const bag = INGREDIENTS[id] ? this.S.ing : RECIPES[id] ? this.S.pot : this.S.items; bag[id] = Math.max(0, (bag[id] || 0) - n); }
  has(id, n) { return this.count(id) >= (n || 1); }
  nameOf(id) { return (INGREDIENTS[id] || RECIPES[id] || ITEMS[id] || { name: id }).name; }
  canBrew(r) { return RECIPES[r].ings.every(i => this.has(i)); }
  // selection = ingrédients choisis par le joueur
  brew(r, selection) {
    const rec = RECIPES[r]; const g = this.game;
    for (const i of selection) if (!this.has(i)) return { ok: false, msg: 'Il vous manque des ingrédients.' };
    for (const i of selection) this.remove(i);
    const correct = selection.length === rec.ings.length && rec.ings.every(i => selection.includes(i));
    if (!correct) { g.addRep({}); return { ok: false, msg: 'La préparation tourne et noircit : mauvais ingrédients. Ils sont perdus.' }; }
    let n = 1; if (g.skill('pot1') && Math.random() < 0.3) n = 2;
    this.add(r, n);
    g.addXP(25); g.emit('brew', r);
    return { ok: true, msg: rec.name + (n > 1 ? ' ×2 (préparation parfaite !)' : '') + ' ajoutée à l\'inventaire.' };
  }
}
