# Résultats des tests

Les tests ont été exécutés le 7 décembre 2026 dans Chrome sans interface (headless) avec rendu logiciel SwiftShader (pas de carte graphique), en 1280×720, page ouverte en `file://`.
Scénarios : `tests/*.js`. Journaux bruts : `tests/logs/`. Lanceur : `tests/run-all.sh`.

Résultat global : **les 6 scénarios passent sur la version source, avec 0 erreur JavaScript et 0 message d'erreur ou d'avertissement en console.**
Sur la version en un seul fichier (`dist/ombre-du-prince.html`), t_boot, t_mech (60/60) et t_story (jusqu'à la fin) passent aussi, avec 0 erreur.

## Ce qui a été réellement testé

| Scénario | Ce qu'il vérifie | Résultat |
|---|---|---|
| t_boot | Chargement (environ 1,1 s), menu, nouvelle partie, cinématique d'intro, passage en jeu | OK |
| t_ch1 | Chapitre 1 joué avec de vraies touches : E (baguette), L (Lumos), lettre, récolte d'ingrédients, chaudron par clics dans l'interface, potion de soin, étagère secrète et cinématique, marche en AZERTY (Z), combat contre une armure avec de vrais sorts jusqu'à sa défaite, porte des runes révélée à Lumos, carte runique, montée jusqu'au chapitre 2 | OK |
| t_story | Chapitres 2 à 5 jusqu'à la fin et l'exploration libre (chapitre 6) : tous les dialogues et la Légilimancie, Salle sur Demande, fragments, cadrans, spectres, manuel du Prince, armoire, duel Bellatrix, statue, Voldemort et sorts offerts, traversée en fumée, autel, Hagrid et McGonagall, 3 pierres de garde, gargouille, Pensine, élèves, alliés Mangemorts, 3 sceaux, Dumbledore en 3 phases, fin | OK |
| t_mech | 60 vérifications : AZERTY et QWERTY, touches des panneaux, collisions, escaliers, caméra V, les sorts et leurs effets, enchaînement, recharge d'Avada, Avada sans effet sur un élève, résistance du boss, Protego (blocage et renvoi parfait), dégâts reçus, fumée à travers les barreaux, 7 potions et une préparation ratée, passages secrets traversés à pied, levier de l'escalier mobile, pause et reprise, sauvegarde et chargement, rechargement de la page puis Continuer, redimensionnement 900×600 | **60 / 60** |
| t_ai | Armure : patrouille, détection, combat, renforts appelés (une autre armure en combat, une en recherche), retour en patrouille après 30 s de fuite. Dumbledore sur 20 s simulées : sorts, 2 téléportations, 1 invocation, 1 vague, bouclier, phase 3 atteinte, dégâts au joueur, Bellatrix alliée présente. Mesures de performance | OK |
| t_vis | Captures : intro avec la Marque, vue à la première personne avec Lumos, repaire. Contexte audio à l'état « running » | OK |

Les 10 passages secrets ont été parcourus : 7 dans t_mech (traversée physique à pied), et le mur de la Salle sur Demande, le mécanisme à symboles et la serrure aux trois sceaux dans t_story.

## Performances (rendu logiciel uniquement)

| Qualité | Images/s | Appels de dessin | Triangles |
|---|---|---|---|
| Faible | 20 à 31 | 79 à 194 | 18 000 à 76 000 |
| Élevé | environ 20 (résolution dynamique à 0,84) | idem | idem |
| Ultra | environ 20 (résolution dynamique à 0,76) | idem | idem |

Ces chiffres viennent d'un processeur sans carte graphique : ils ne représentent pas les performances réelles sur un PC de jeu, qui n'ont pas été mesurées.

## Limites des tests (à lire)

- Une grande partie de l'histoire (chapitres 2 à 5) est avancée par le code de test : téléportation vers les lieux, victoire forcée sur certains ennemis et boss, choix de dialogue automatiques. Chaque interaction, dialogue, quête et cinématique est déclenché, mais pas joué en temps réel par un humain. Le chapitre 1 et les mécaniques (t_mech) utilisent de vraies touches et de vrais sorts.
- La difficulté et l'équilibrage n'ont pas été évalués par un joueur.
- Non testé automatiquement : capture de la souris (pointer lock), écoute réelle du son, de la musique et des voix de synthèse, performances sur carte graphique, autres navigateurs que Chrome.
