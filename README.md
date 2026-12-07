# Harry Potter — L'Ombre du Prince (Shadow of the Prince)

Jeu d'action-aventure 3D jouable dans le navigateur. Vous incarnez Severus Rogue dans une réalité alternative où il rejoint Voldemort.

> **Fan game non officiel, sans but lucratif, pour un usage personnel et local.**
> Il n'est ni affilié à J.K. Rowling, Warner Bros., Wizarding World ou Portkey Games, ni approuvé par eux.
> Harry Potter et les noms associés appartiennent à leurs détenteurs. Tous les modèles, textures, sons, musiques et dialogues de ce projet sont originaux et générés par le code. Aucun asset officiel n'est utilisé. Ne pas distribuer publiquement ni vendre.

## Lancer le jeu

Le jeu n'a besoin ni d'installation, ni de serveur, ni d'Internet.

1. **Version en un seul fichier (la plus simple)** : ouvrez `dist/ombre-du-prince.html` dans Chrome, Edge ou Firefox (double-clic).
2. **Version source** : ouvrez `index.html` à la racine du dossier. Les scripts sont classiques (pas de modules ES), donc cela marche aussi en `file://`.
3. **Serveur local (facultatif)** : à la racine, `python3 -m http.server 8000`, puis ouvrez http://localhost:8000.

Cliquez dans la fenêtre du jeu pour capturer la souris. Échap libère la souris et met en pause.
Navigateur conseillé : un Chrome ou Edge récent, avec une carte graphique (WebGL 2 requis).

### Export pour un hébergement statique

Le dossier entier (ou seulement `dist/ombre-du-prince.html`) peut être copié tel quel sur n'importe quel hébergeur statique (serveur web, NAS, GitHub Pages privé…). Aucun build n'est nécessaire.
Pour régénérer le fichier unique après une modification : `node tools/build.js` (Node 16 ou plus, aucune dépendance).
Rien n'a été publié : la mise en ligne reste à votre décision.

## Commandes

Les déplacements utilisent la position physique des touches, donc ZQSD en AZERTY et WASD en QWERTY marchent sans réglage. Toutes les touches se reconfigurent dans **Commandes** (menu ou pause). Dans Paramètres, le choix AZERTY ou QWERTY (ou « Détecter ») change seulement les lettres affichées.

| Action | AZERTY | QWERTY |
|---|---|---|
| Avancer / reculer / gauche / droite | Z / S / Q / D (ou flèches) | W / S / A / D (ou flèches) |
| Courir | Maj | Shift |
| Sauter | Espace | Space |
| Esquive (roulade) | Ctrl ou C | Ctrl ou C |
| Lancer le sort sélectionné | Clic gauche | Clic gauche |
| Protego (maintenir), contre parfait au dernier moment | Clic droit | Clic droit |
| Choisir un sort de la barre | 1 à 9, ou molette | 1 à 9, ou molette |
| Verrouiller une cible | T ou clic molette | T ou clic molette |
| Interagir / parler | E | E |
| Lumos | L | L |
| Vol de fumée noire (maintenir ; Espace pour monter) | F | F |
| Boire une potion | H | H |
| Caméra 1re / 3e personne | V | V |
| Carte | M | M |
| Inventaire / Journal / Compétences | I / J / K | I / J / K |
| Grimoire du Prince | Tab | Tab |
| Pause | Échap ou P | Esc ou P |
| Dialogues : choix / Légilimancie | 1 à 4 / L | 1 à 4 / L |
| Passer une cinématique | Échap, Espace ou E | Esc, Space ou E |

En QWERTY, Ctrl+W peut fermer l'onglet dans certains navigateurs : utilisez **C** pour l'esquive.

## Contenu implémenté

- **Histoire en 5 chapitres** puis exploration libre (chapitre 6) :
  1. *L'appel des ténèbres* : baguette, Lumos, lettre au sceau noir, première potion, passage du Prince, armures des cachots, porte des runes.
  2. *Les secrets de Poudlard* : Hagrid, McGonagall, Drago, Salle sur Demande, fragments de l'armoire, mécanisme à symboles de la Réserve, manuel du Prince, réparation de l'Armoire à disparaître.
  3. *Les Mangemorts* : Bellatrix (duel), statue du serpent, repaire, Voldemort, traversée du gouffre en fumée, autel.
  4. *La trahison* : Hagrid et McGonagall à neutraliser, trois pierres de garde, gargouille, bureau, Pensine.
  5. *La tour d'astronomie* : élèves à neutraliser sans les blesser, alliés Mangemorts, trois sceaux, duel contre Dumbledore en 3 phases, fin qui varie selon la réputation.
- **Monde** : 23 zones dans le château (cachots, appartements de Rogue, salle des potions, hall, Grande Salle, Grand escalier, septième étage, Salle sur Demande, bibliothèque et Réserve, bureau du directeur, tour d'astronomie, repaire des Mangemorts, extérieur…), avec collisions, escaliers, portes et chargement par zone.
- **10 passages secrets** qui mènent vraiment quelque part : bibliothèque pivotante, porte des runes, statue du serpent, tableau du chevalier, mécanisme à symboles, passage du foyer, gargouille, étagère coulissante et escalier caché, mur de la Salle sur Demande, serrure aux trois sceaux. En plus : un escalier mobile à levier et des barreaux franchissables en fumée.
- **10 PNJ** avec modèles et dialogues originaux : Hagrid, McGonagall, Drago, Hermione, Harry, Ron, Ginny, Dumbledore, Bellatrix, Voldemort. Il y a aussi des armures enchantées, des spectres et des Mangemorts. Choix de dialogue et sondage par Légilimancie.
- **Sorts** (recharge en secondes) : Lumos, Protego (renvoi parfait), Expelliarmus (4), Stupéfix (5), Sectumsempra (8), Légilimancie (15), Endoloris (15, adultes seulement), Imperium (30, la cible devient alliée), Avada Kedavra (45, sans effet sur les élèves, résisté par les boss), Vol de fumée noire. Enchaînements, maîtrise qui augmente avec l'usage, effets visuels non graphiques.
- **Combat** : verrouillage de cible, bouclier, esquive, contre parfait, enchaînements, barre de boss avec phases. Les ennemis sont vaincus ou mis hors combat, sans sang ni blessure montrée.
- **IA** : patrouille, détection (vue et bruit), alerte et renforts, recherche, puis retour à la normale. Boss avec téléportation, invocations, vagues et bouclier.
- **Potions** au chaudron avec ingrédients récoltés : soin, régénération, invisibilité, rapidité, résistance magique, Felix Felicis, Polynectar. Une recette ratée fait perdre les ingrédients.
- **Progression** : journal de quêtes (principales, Mangemorts, secondaires, secrets, défis, énigmes), XP et niveaux, 4 branches de compétences (Magie noire, Défense, Potions, Exploration ; 4 talents chacune), réputation (loyauté, confiance, soupçon, hostilité).
- **Interface** : HUD aux couleurs Serpentard, mini-carte, carte du château, inventaire, Grimoire du Prince en livre, journal, compétences, paramètres, crédits.
- **Audio** : sons et musique générés en temps réel (Web Audio), couche musicale de combat, voix de synthèse facultatives (celles du navigateur), sous-titres en français.
- **Cinématiques** dans le moteur, toutes passables.
- **Sauvegarde** dans le navigateur (localStorage) : sauvegarde automatique, sauvegarde manuelle (pause), bouton Continuer.
- **3 niveaux graphiques** (Faible, Élevé, Ultra : résolution, ombres, bloom, nombre de lumières, particules, anticrénelage) et résolution dynamique. Barre de chargement réelle.

## Tests

Les résultats détaillés sont dans [TEST_RESULTS.md](TEST_RESULTS.md). Pour relancer les tests :

```
cd tests && npm i puppeteer-core
CHROME=/chemin/vers/chrome sh run-all.sh                       # version source
CHROME=/chemin/vers/chrome sh run-all.sh dist/ombre-du-prince.html   # version un fichier
```

## Limites connues

- **OpenGame** : OpenGame Studio et son serveur MCP n'ont pas été lancés (outils non disponibles dans l'environnement de développement), et les assets 3D de l'archive sont stockés via Git LFS (pointeurs inutilisables). J'ai donc repris le code de Harbor Skirmish (rendu Three.js, collisions, caméra, boucle de jeu, IA) pour en faire un jeu autonome. Le modèle d'origine dans l'archive n'a pas été modifié. Tous les visuels militaires, portuaires et de science-fiction ont été remplacés.
- **Modèles** : personnages et décors en low-poly procédural (générés par le code), pas des modèles sculptés.
- **Performances** : mesurées seulement en rendu logiciel (SwiftShader, sans carte graphique), soit environ 20 à 30 images/s en 1280×720. Les performances sur une vraie carte graphique n'ont pas été mesurées.
- **Non testable automatiquement** : capture de la souris (pointer lock), rendu perceptif du son et des voix. Les voix dépendent de celles installées dans le navigateur.
- Dans les tests, la progression de l'histoire est en grande partie pilotée par le code de test (téléportation, victoire forcée) plutôt que jouée en temps réel. Le chapitre 1 et les mécaniques ont été testés avec de vraies touches.

## Structure

```
index.html            page du jeu (version source)
css/style.css         interface
src/core/             boucle de jeu, rendu, entrées, audio, sauvegarde, progression
src/world/            château, zones, collisions, lumières, passages secrets, textures
src/actors/ player/   personnages, Rogue, caméra
src/magic/            sorts, particules, potions
src/npc/              PNJ, IA ennemie, IA de boss
src/quests/ dialogue/ moteurs de quêtes et de dialogues
src/story/            quêtes, dialogues, scénario, cinématiques
src/ui/               menus, HUD, panneaux
vendor/three.min.js   Three.js r160 (MIT)
dist/                 version en un seul fichier HTML
tools/build.js        génération de dist/
tests/                scénarios de test automatisés (Puppeteer)
docs/                 captures d'écran issues des tests
```

## Licences

Voir [LICENSES.md](LICENSES.md).
