// ============================================================================
// Progression : niveaux, expérience, compétences (quatre branches),
// réputation et effets des potions.
// ============================================================================
'use strict';

const SKILLS = {
  dark: { name: 'Magie noire', color: '#4a8a5a', list: [
    { id: 'dark1', name: 'Lame affûtée', desc: 'Sectumsempra inflige 25 % de dégâts supplémentaires.' },
    { id: 'dark2', name: 'Emprise prolongée', desc: 'Endoloris neutralise 50 % plus longtemps.' },
    { id: 'dark3', name: 'Volonté implacable', desc: 'Imperium dure 18 s au lieu de 12 s.' },
    { id: 'dark4', name: 'Maître des sorts interdits', desc: 'Avada Kedavra se recharge 10 s plus vite et coûte 15 points de moins.' },
  ] },
  def: { name: 'Défense', color: '#637d9d', list: [
    { id: 'def1', name: 'Bouclier économe', desc: 'Protego consomme 30 % d’énergie en moins.' },
    { id: 'def2', name: 'Contre parfait', desc: 'La fenêtre de renvoi des sorts passe de 0,25 s à 0,45 s.' },
    { id: 'def3', name: 'Endurance', desc: '+25 points de vie maximum.' },
    { id: 'def4', name: 'Réflexes de duelliste', desc: 'L’esquive se recharge 40 % plus vite.' },
  ] },
  pot: { name: 'Potions', color: '#d9a441', list: [
    { id: 'pot1', name: 'Main sûre', desc: '30 % de chance de préparer deux flacons au lieu d’un.' },
    { id: 'pot2', name: 'Remèdes concentrés', desc: 'Les potions de soin rendent 50 % de vie en plus.' },
    { id: 'pot3', name: 'Esprit clair', desc: 'Régénération d’énergie magique +30 %.' },
    { id: 'pot4', name: 'Herboriste', desc: 'Chaque récolte d’ingrédients courants donne un exemplaire de plus.' },
  ] },
  exp: { name: 'Exploration', color: '#a8adb4', list: [
    { id: 'exp1', name: 'Fumée légère', desc: 'Le vol de fumée noire coûte 35 % d’énergie en moins.' },
    { id: 'exp2', name: 'Esprit pénétrant', desc: 'La Légilimancie se recharge 5 s plus vite et coûte moins cher.' },
    { id: 'exp3', name: 'Pas feutrés', desc: 'Vos pas s’entendent deux fois moins loin.' },
    { id: 'exp4', name: 'Réserves profondes', desc: '+25 points d’énergie magique maximum.' },
  ] },
};
const REP_LABELS = { loyalty: 'Loyauté aux Mangemorts', trust: 'Confiance de Voldemort', suspicion: 'Soupçons des professeurs', hostility: 'Hostilité des ennemis' };
const BUFF_LABELS = { invisible: ['Invisibilité', '#9ab8c8'], speed: ['Rapidité', '#d08a2a'], resist: ['Résistance', '#5a8a6a'], felix: ['Felix Felicis', '#e0c040'], regen: ['Régénération', '#3a6ad0'], poly: ['Polynectar', '#6a7a3a'] };
const CHAPTERS = { 1: 'Chapitre 1 — L’appel des ténèbres', 2: 'Chapitre 2 — Les secrets de Poudlard', 3: 'Chapitre 3 — Les Mangemorts', 4: 'Chapitre 4 — La trahison', 5: 'Chapitre 5 — La tour d’astronomie', 6: 'Épilogue — Exploration libre' };

function newState() {
  return {
    version: 1, created: Date.now(), playTime: 0, chapter: 1,
    level: 1, xp: 0, skillPoints: 0, skills: {},
    hp: 100, maxHp: 100, mana: 100, maxMana: 100,
    pos: null, cameraMode: 'tp',
    spells: ['lumos', 'protego', 'expelliarmus', 'stupefy'],
    hotbar: ['stupefy', 'expelliarmus', null, null, null, null, null, null, null], sel: 0,
    quests: { active: [], done: [], step: {}, count: {}, tracked: null },
    inventory: { ing: {}, pot: { heal: 1 }, items: {} },
    flags: {}, secrets: {}, discovered: {}, pages: 0,
    rep: { loyalty: 40, trust: 30, suspicion: 10, hostility: 0 },
    stats: { defeated: 0, spells: 0, potions: 0, combos: 0, reflects: 0 },
  };
}
function xpNeed(level) { return 100 + (level - 1) * 90; }
