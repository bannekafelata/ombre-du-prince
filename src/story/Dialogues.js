// ============================================================================
// Dialogues originaux (français). Chaque nœud : qui parle, texte, choix,
// effets (réputation, drapeaux, missions), et pensées révélées par la
// Légilimancie (option « Sonder son esprit » quand le sort est connu).
// ============================================================================
'use strict';

const rep = (o) => (g) => g.addRep(o);
const flag = (k) => (g) => { g.state.flags[k] = true; g.emit('flag', k); };

const DIALOGUES = {
  // ---------------- HAGRID ----------------
  hagrid2: { start: 'a', nodes: {
    a: { who: 'hagrid', text: 'Professeur Rogue ! Vous m’avez fait une de ces peurs… Vous êtes pas au lit, à c’t’heure-ci ?',
      choices: [{ t: 'Je fais ma ronde, Hagrid. Comme chaque nuit.', next: 'b', fx: rep({ suspicion: -2 }) }, { t: 'Cela ne vous regarde pas.', next: 'c', fx: rep({ suspicion: 4 }) }],
      legi: { text: '« Dumbledore m’a demandé d’ouvrir l’œil, cette nuit… surtout sur lui. Non, non. Dumbledore lui fait confiance. Et moi aussi. Enfin… je crois. »', fx: g => { g.addXP(20); g.state.flags.hagridLegi = true; } } },
    b: { who: 'hagrid', text: 'Ah, bien sûr. Dites, si vous passez par les cachots… J’ai perdu ma vieille lanterne là-dessous, du côté de l’escalier. Elle me vient de mon père.',
      choices: [{ t: 'Je verrai ce que je peux faire.', next: 'd', fx: g => g.quests.start('sq_lantern') }, { t: 'Je ne suis pas votre elfe de maison.', next: 'd', fx: rep({ suspicion: 2 }) }] },
    c: { who: 'hagrid', text: 'Bon, bon… Pas la peine de mordre. Le jeune Malefoy traîne au septième étage, si vous voulez faire une ronde utile.', next: 'e' },
    d: { who: 'hagrid', text: 'Et le jeune Malefoy traîne encore au septième étage. J’dis ça, j’dis rien. McGonagall surveille le Grand escalier.', next: 'e' },
    e: { who: 'snape', text: 'Bonne nuit, Hagrid.' },
  } },
  hagrid_lantern: { start: 'a', nodes: {
    a: { who: 'hagrid', text: 'Ma lanterne ! Professeur, vous êtes un brave homme, quoi qu’en disent les gamins. Tenez, deux potions de soin. Ma pâtissière de mère jurait que ça marchait mieux qu’mes gâteaux.', next: 'b' },
    b: { who: 'snape', text: 'Je n’en doute pas une seconde.' },
  } },
  hagrid4: { start: 'a', onEnd: g => g.story.hostile('hagrid'), nodes: {
    a: { who: 'hagrid', text: 'Je vous ai vu descendre aux cachots avec cette… cette femme. Dumbledore avait confiance en vous !',
      choices: [{ t: 'Écartez-vous, Hagrid.', next: 'b' }, { t: 'Vous ne comprenez rien à ce qui se joue ce soir.', next: 'b' }],
      legi: { text: '« Faut que je le retienne assez longtemps pour que le professeur McGonagall prévienne tout le monde… Assez longtemps, c’est tout. »', fx: g => g.addXP(20) } },
    b: { who: 'hagrid', text: 'Vous passerez pas. Pas tant que je serai debout !' },
  } },

  // ---------------- MCGONAGALL ----------------
  mcg2: { start: 'a', nodes: {
    a: { who: 'mcgonagall', text: 'Severus. Encore debout ? Le directeur vous cherchait, tout à l’heure.',
      choices: [{ t: 'Je le verrai demain, Minerva.', next: 'b' }, { t: 'Le directeur me cherche toujours.', next: 'b', fx: rep({ suspicion: 3 }) }],
      legi: { text: '« Il a ce regard… le même qu’il y a vingt ans. Albus a tort de lui faire confiance. » McGonagall fronce les sourcils : elle a senti quelque chose.', fx: g => { g.addRep({ suspicion: 8 }); g.addXP(20); } } },
    b: { who: 'mcgonagall', text: 'Hum. Les Weasley traînent encore dans la Grande Salle et Miss Granger est à la bibliothèque, évidemment. Les couvre-feux ne sont plus ce qu’ils étaient.', next: 'c' },
    c: { who: 'snape', text: 'J’y veillerai.' },
  } },
  mcg4: { start: 'a', onEnd: g => g.story.hostile('mcgonagall'), nodes: {
    a: { who: 'mcgonagall', text: 'Severus ! Que signifie… Hagrid ! Qu’avez-vous fait ?',
      choices: [{ t: 'Ce qui devait être fait.', next: 'b', fx: rep({ loyalty: 3 }) }, { t: 'Rangez votre baguette, Minerva.', next: 'b' }],
      legi: { text: '« Les armures du palier… si je les réveille toutes, je peux le retenir. Il ne doit pas atteindre le bureau d’Albus. »', fx: g => g.addXP(20) } },
    b: { who: 'mcgonagall', text: 'Alors c’était vrai. Albus s’est trompé sur vous. Piertotum Locomotor !' },
  } },
  mcg_defeated: { start: 'a', nodes: {
    a: { who: 'mcgonagall', text: '… Vous n’obtiendrez rien de moi, Severus.',
      choices: [{ t: 'Le mot de passe de la gargouille.', next: 'b' }, { t: 'Reposez-vous, Minerva.', next: null }],
      legi: { text: '« … Nougat de minuit. Pourvu qu’il ne… Non ! Fermez votre esprit, Minerva ! » Le mot de passe de la gargouille vous apparaît clairement.', fx: g => { g.state.flags.gargoylePass = true; g.emit('flag', 'gargoylePass'); g.ui.toast('Mot de passe de la gargouille : « Nougat de minuit ».', 5); g.addXP(40); } } },
    b: { who: 'mcgonagall', text: 'Jamais. Vous pouvez me menacer autant que vous voudrez.', fx: g => { if (!g.state.flags.gargoylePass) g.ui.toast('Elle protège ce secret… La Légilimancie pourrait le lui arracher.', 4); } },
  } },

  // ---------------- DRAGO ----------------
  draco2: { start: 'a', onEnd: g => { g.state.flags.rorKnown = true; g.ui.toast('Faites les cent pas devant le mur nu : passez trois fois d’un bout à l’autre du couloir, devant le mur.', 6); }, nodes: {
    a: { who: 'draco', text: 'Vous ! Il vous a envoyé me surveiller, c’est ça ? Je n’ai pas besoin d’aide. Je peux le faire seul !',
      choices: [{ t: 'Le Seigneur des Ténèbres m’envoie, Drago. Baisse la voix.', next: 'b', fx: rep({ trust: 3 }) }, { t: 'Tu as besoin d’aide. Cela se voit.', next: 'b' }],
      legi: { text: '« La Salle… il faut passer trois fois devant le mur en pensant très fort à un endroit pour cacher les choses. Trois fois. Et l’armoire refuse toujours de se réparer… »', fx: g => { g.state.flags.rorKnown = true; g.addXP(30); g.addRep({ trust: 2 }); } } },
    b: { who: 'draco', text: 'L’armoire est dans la Salle sur Demande. Elle est cassée. Des morceaux ont disparu dans tout ce bric-à-brac… Il en manque trois.', next: 'c' },
    c: { who: 'snape', text: 'Et comment entres-tu dans cette salle ?', next: 'd' },
    d: { who: 'draco', text: 'Je… je marche devant le mur. C’est tout ce que vous avez besoin de savoir.', next: 'e' },
    e: { who: 'snape', text: 'Trois passages et une pensée claire. Je connais ce château mieux que toi, Drago. Retourne dans ton dortoir.' },
  } },
  draco5: { start: 'a', onEnd: g => { g.state.flags.alliesFollow = true; g.story.sync(); }, nodes: {
    a: { who: 'draco', text: 'Les protections sont tombées. Les nôtres sont passés par l’armoire. Ils vous suivront jusqu’à la tour.',
      choices: [{ t: 'Reste en arrière, Drago. Ce soir, c’est mon affaire.', next: 'b', fx: rep({ suspicion: -3 }) }, { t: 'Tiens ta baguette et ne tremble pas.', next: 'b', fx: rep({ loyalty: 3 }) }],
      legi: { text: '« Je ne pourrai pas… je ne pourrai pas lever ma baguette sur lui. Il le fera à ma place. Il le fera, n’est-ce pas ? »', fx: g => g.addXP(30) } },
    b: { who: 'deatheater', text: 'Les élèves gardent la bibliothèque, Rogue. Ils ont barricadé le passage de la tour.', next: 'c' },
    c: { who: 'snape', text: 'Pas un élève ne sera blessé. Stupéfix et Expelliarmus suffiront. Suivez-moi.' },
  } },

  // ---------------- ÉLÈVES ----------------
  hermione2: { start: 'a', nodes: {
    a: { who: 'hermione', text: 'Professeur ! Je… je faisais des recherches. J’ai une autorisation. Enfin, presque.',
      choices: [{ t: 'Cinq points de moins pour Gryffondor.', next: 'b', fx: rep({ suspicion: -2 }) }, { t: 'Que savez-vous du mécanisme de la Réserve ?', next: 'c' }],
      legi: { text: '« Lune, Serpent, Étoile, Chaudron. Je l’ai déchiffré la semaine dernière, mais je ne l’ai dit à personne… »', fx: g => { g.state.flags.dialHint = true; g.ui.toast('Ordre des cadrans : Lune, Serpent, Étoile, Chaudron.', 6); g.addXP(30); } } },
    b: { who: 'hermione', text: 'Ce n’est pas juste ! … Pardon, professeur.', next: 'c' },
    c: { who: 'hermione', text: 'La plaque au-dessus des cadrans est une énigme. « L’astre pâle », c’est forcément la lune… mais je ne vous en dirai pas plus.' },
  } },
  harry2: { start: 'a', nodes: {
    a: { who: 'harry', text: 'Qu’est-ce que vous faites ici ? … Professeur.',
      choices: [{ t: 'Je pourrais vous poser la même question, Potter.', next: 'b' }, { t: 'Dix points de moins pour votre insolence.', next: 'b', fx: rep({ hostility: 3 }) }],
      legi: { text: '« Malefoy prépare quelque chose au septième étage, et Rogue le couvre. J’en suis sûr. Il faut que je prévienne Dumbledore. »', fx: g => { g.addXP(20); g.addRep({ suspicion: 3 }); } } },
    b: { who: 'harry', text: 'Je me promène. Ce n’est pas interdit.', next: 'c' },
    c: { who: 'snape', text: 'Ça l’est après le couvre-feu. Filez, Potter, avant que je ne change d’avis.' },
  } },
  ron2: { start: 'a', nodes: {
    a: { who: 'ron', text: 'Euh… bonsoir, professeur. J’ai perdu ma plume, je ne peux pas finir mon devoir sans elle.',
      choices: [{ t: 'Quel dommage.', next: null }, { t: 'Je l’ai peut-être aperçue quelque part.', next: 'b', fx: g => g.quests.start('sq_ron') }],
      legi: { text: '« Il est encore plus effrayant de près. Pourvu qu’il n’enlève pas de points… Hermione va me tuer. »', fx: g => g.addXP(10) } },
    b: { who: 'ron', text: 'Vraiment ? Elle doit être près des tables du fond, je crois.' },
  } },
  ron_quill: { start: 'a', nodes: { a: { who: 'ron', text: 'Ma plume ! Merci, professeur. Je… ne le dirai à personne. Je veux dire : merci.' } } },
  ginny2: { start: 'a', nodes: {
    a: { who: 'ginny', text: 'Professeur Rogue. J’ai oublié mon carnet de défense à la bibliothèque. Est-ce que je peux… ?',
      choices: [{ t: 'Non. J’irai le chercher moi-même.', next: 'b', fx: g => g.quests.start('sq_ginny') }, { t: 'Débrouillez-vous.', next: null }],
      legi: { text: '« Harry dit qu’il ne faut pas lui faire confiance. Mais il a l’air… épuisé. Comme quelqu’un qui porte un secret trop lourd. »', fx: g => g.addXP(10) } },
    b: { who: 'ginny', text: 'Merci… Il est sur une table, près des grandes fenêtres du nord.' },
  } },
  ginny_notebook: { start: 'a', nodes: { a: { who: 'ginny', text: 'Mon carnet ! Merci, professeur. Vous n’êtes pas si… enfin, merci.' } } },

  // ---------------- DUMBLEDORE ----------------
  dumbledore2: { start: 'a', nodes: {
    a: { who: 'dumbledore', text: 'Ah, Severus. Une nuit de pleine lune, ou de pleine inquiétude ? Je ne sais jamais lequel des deux vous tient éveillé.',
      choices: [{ t: 'Ni l’un ni l’autre, monsieur le directeur.', next: 'b' }, { t: 'Vous me cherchiez ?', next: 'b' }],
      legi: { text: 'Un mur lisse et froid. Dumbledore sourit sans rien dire : son esprit vous est fermé, et il sait que vous avez essayé.', fx: g => { g.addRep({ suspicion: 10 }); } } },
    b: { who: 'dumbledore', text: 'Je voulais simplement vous rappeler que certaines portes, une fois ouvertes, ne se referment jamais. Bonne nuit, Severus.' },
  } },
  dumbledore5: { start: 'a', onEnd: g => g.story.hostile('dumbledore'), nodes: {
    a: { who: 'dumbledore', text: 'Bonsoir, Severus. Vous êtes venu seul ? Non… je vois.',
      choices: [{ t: 'Vous saviez.', next: 'b' }, { t: 'Défendez-vous, Albus.', next: 'c' }],
      legi: { text: 'Pour la première fois, l’esprit du directeur s’entrouvre : « Pardonne-moi, Severus. Je t’ai demandé plus qu’on ne peut demander à un homme. »', fx: g => { g.state.flags.dumbleLegi = true; g.addXP(60); } } },
    b: { who: 'dumbledore', text: 'J’ai toujours su ce que vous pourriez devenir. J’espérais seulement que vous choisiriez autrement.', next: 'c' },
    c: { who: 'dumbledore', text: 'Très bien. Montrez-moi ce que le Prince a appris.' },
  } },

  // ---------------- MANGEMORTS ----------------
  bella1: { start: 'a', onEnd: g => g.story.bellaDuel(), nodes: {
    a: { who: 'bellatrix', text: 'Severus… Le petit Malefoy a réussi, finalement. Ou est-ce toi ? Peu importe.',
      choices: [{ t: 'Le Maître t’envoie ?', next: 'b' }, { t: 'Tu fais trop de bruit, Bellatrix.', next: 'b' }],
      legi: { text: '« Il nous trahira. Je le sens. Et ce jour-là, je serai là pour le prouver au Maître. »', fx: g => { g.addXP(30); g.state.flags.bellaLegi = true; } } },
    b: { who: 'bellatrix', text: 'Le Maître veut savoir si tes années chez Dumbledore t’ont ramolli. Montre-moi, Prince de Sang-Mêlé ! Un duel, ici, maintenant !' },
  } },
  bella2: { start: 'a', onEnd: g => { g.state.flags.statuePass = true; g.state.flags.bellaGone = true; g.story.leave('bellatrix'); }, nodes: {
    a: { who: 'bellatrix', text: 'Pas mal… pour un professeur. Le Maître t’attend au repaire, sous les cachots.', next: 'b' },
    b: { who: 'bellatrix', text: 'La statue du serpent, dans le couloir de Serpentard. Murmure-lui « Sang pur, nuit noire ». Elle te laissera passer.', next: 'c' },
    c: { who: 'snape', text: 'Je connais le chemin.' },
  } },
  voldemort: { start: 'a', onEnd: g => { g.story.voldemortGifts(); }, nodes: {
    a: { who: 'voldemort', text: 'Severus. Tu as été long à venir.',
      choices: [{ t: 'Le château est bien gardé, Maître.', next: 'b', fx: rep({ loyalty: 3 }) }, { t: 'J’attendais que le garçon Malefoy ait terminé.', next: 'b' }],
      legi: { text: 'Une douleur glacée vous traverse. Le Seigneur des Ténèbres a senti l’intrusion et vous rejette hors de son esprit.', next: 'angry', fx: g => { g.damagePlayer(15, null, 'esprit'); g.addRep({ trust: -10 }); } } },
    angry: { who: 'voldemort', text: 'Ne recommence jamais cela, Severus. Jamais.', next: 'b' },
    b: { who: 'voldemort', text: 'Dumbledore te croit à lui. C’est là ta plus grande force, et ma meilleure arme. Ce soir, tu reçois ce qui te revient.', next: 'c' },
    c: { who: 'voldemort', text: 'La fumée sera ta cape, et les trois sorts interdits, ta voix. Rejoins-moi de l’autre côté du gouffre.',
      choices: [{ t: 'Je vous suis fidèle, Maître.', next: null, fx: rep({ loyalty: 5, trust: 5 }) }, { t: 'Que voulez-vous de moi ?', next: 'd' }] },
    d: { who: 'voldemort', text: 'L’autel te le dira. Viens.' },
  } },
  altar: { start: 'a', nodes: {
    a: { who: 'voldemort', text: 'Trois pierres de garde soutiennent les protections de Poudlard : sur l’estrade de la Grande Salle, sur le palier du Grand escalier, et dans le bureau du vieil homme. Brise-les.', next: 'b' },
    b: { who: 'voldemort', text: 'Ensuite, conduis-le au sommet de la tour d’astronomie. Après cette nuit, il n’enseignera plus jamais à Poudlard.',
      choices: [{ t: 'Il en sera fait selon votre volonté.', next: null, fx: rep({ loyalty: 5 }) }, { t: 'Et le garçon, Potter ?', next: 'c' }] },
    c: { who: 'voldemort', text: 'Le garçon est à moi. Ne le touche pas.' },
  } },
  pensieve: { start: 'a', nodes: {
    a: { who: 'dumbledore', text: '(Souvenir) Severus jouera son rôle jusqu’au bout, Minerva. Quel que soit ce rôle.', next: 'b' },
    b: { who: 'mcgonagall', text: '(Souvenir) Et si vous vous trompiez sur lui, Albus ?', next: 'c' },
    c: { who: 'dumbledore', text: '(Souvenir) Alors je l’attendrai en haut de la tour d’astronomie. Là où le ciel est assez grand pour nous deux.', next: 'd' },
    d: { who: 'snape', text: 'Il savait. Il a toujours su.' },
  } },

  // ---------------- TABLEAU À ÉNIGME ----------------
  riddle: { start: 'a', nodes: {
    a: { who: 'Le chevalier du tableau', text: 'Halte, maraud ! Nul ne franchit ce cadre sans résoudre mon énigme !', next: 'q' },
    q: { who: 'Le chevalier du tableau', text: 'Je n’ai ni bouche ni voix, pourtant je réponds à qui m’appelle. Je vis dans les couloirs vides et je meurs quand on se tait. Qui suis-je ?',
      choices: [{ t: 'Le vent.', next: 'no' }, { t: 'L’écho.', next: 'ok' }, { t: 'Un fantôme.', next: 'no' }] },
    no: { who: 'Le chevalier du tableau', text: 'Faux ! Revenez quand vous aurez de l’esprit, maraud !' },
    ok: { who: 'Le chevalier du tableau', text: 'Bien répondu ! Passez, passez, et que la fortune vous sourie !', fx: g => { Secrets.openPortrait(g); g.emit('flag', 'portraitOpen'); g.addXP(40); } },
  } },

  // ---------------- RÉPLIQUES GÉNÉRALES ----------------
  idle: { start: g => (g.dialogue.active.actor && DIALOGUES.idle.nodes[g.dialogue.active.actor.char + (g.state.flags.freeRoam ? 'F' : '')]) ? g.dialogue.active.actor.char + (g.state.flags.freeRoam ? 'F' : '') : (g.dialogue.active.actor ? g.dialogue.active.actor.char : 'x'), nodes: {
    hagrid: { who: 'hagrid', text: 'Belle nuit pour les créatures, pas pour les hommes. Rentrez vous coucher, professeur.' },
    mcgonagall: { who: 'mcgonagall', text: 'Je vous ai à l’œil, Severus. Ne l’oubliez pas.' },
    draco: { who: 'draco', text: 'Ils arrivent bientôt, n’est-ce pas ? Je… je suis prêt.' },
    hermione: { who: 'hermione', text: 'Je révise, professeur. Les examens n’attendent pas.' },
    harry: { who: 'harry', text: '…', legi: null },
    ron: { who: 'ron', text: 'Bonsoir, professeur. Je… j’allais justement me coucher.' },
    ginny: { who: 'ginny', text: 'Bonne nuit, professeur.' },
    deatheater: { who: 'deatheater', text: 'Nous vous suivons, Rogue. Le Maître l’a ordonné.' },
    x: { who: '', text: '…' },
    hagridF: { who: 'hagrid', text: 'J’ai dormi comme une souche. Les choses ont bien changé, au château… Je sais pas quoi en penser, professeur. Directeur. Enfin.' },
    mcgonagallF: { who: 'mcgonagall', text: 'Le château vous appartient, désormais. Ses élèves, jamais.' },
    hermioneF: { who: 'hermione', text: 'Vous auriez pu nous blesser. Vous ne l’avez pas fait. Pourquoi ?' },
    ronF: { who: 'ron', text: 'On vous a à l’œil. Tous les trois.' },
    ginnyF: { who: 'ginny', text: 'Ce n’est pas fini, vous savez.' },
    harryF: { who: 'harry', text: 'Un jour, je saurai pourquoi vous avez fait tout ça.' },
    dracoF: { who: 'draco', text: 'C’est fini ? C’est vraiment fini ?' },
    deatheaterF: { who: 'deatheater', text: 'Le château est à nous. Gloire au Maître.' },
  } },
};
