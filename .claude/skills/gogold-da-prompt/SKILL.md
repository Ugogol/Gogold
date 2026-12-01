---
name: gogold-da-prompt
description: Use when the user hands over the PDF or brief of a new Gogold slot mechanic and needs the art-direction prompt for ChatGPT that produces every visual asset, Spine animation and audio cue of the machine, or asks for a "prompt DA", "prompt assets" or "brief ChatGPT" for a new game.
---

# Prompt de DA Gogold

## Principe

La méca dicte les assets. Chaque asset du prompt est déduit d'un fait du PDF ;
un asset sans fait qui le justifie n'entre pas, un fait sans asset est un oubli.
Le prompt sort COMPLET en une fois : l'utilisateur le colle tel quel dans ChatGPT.

## Étapes

1. **Lire le PDF en entier** (outil Read, `pages` par tranches de 20).
2. **Écrire la fiche méca** (dans ta réponse, courte) : nom, thème, grille
   (colonnes × lignes, forme), type de gain, symboles bas / hauts / spéciaux
   (nombre, rôle), Wild et variantes, scatter, features et pouvoirs, Bonus et
   Free Spins, multiplicateurs, compteurs ou jauges, modes payants (achats,
   modes à activer), personnage, événements rares (max win, retrigger).
3. **Questions bloquantes seulement**, en une fois (AskUserQuestion) : ce que
   le PDF ne dit pas et qui change des assets (thème absent, nombre de symboles
   absent). Le reste prend la valeur par défaut du catalogue, et tu le dis.
4. **Dresser l'inventaire** avec `asset-catalog.md` : chaque ligne
   « TOUJOURS », puis chaque ligne dont la condition est vraie dans la fiche.
   Noms en camelCase, nombre exact de symboles, animations Spine nommées avec
   leur durée.
5. **Remplir `prompt-template.md`** : toutes les sections, dans l'ordre, sans
   aucun `{{…}}` restant. Le prompt est en anglais (meilleure tenue des
   générateurs d'images) ; les noms d'assets sont ceux de l'inventaire.
6. **Livrer** : écrire le prompt dans `source-assets/<game>/da-prompt.md`, puis
   le donner à l'utilisateur dans un seul bloc de code, précédé de la fiche méca
   et suivi du décompte (nombre d'assets fixes, de Spines, de séquences,
   d'indices audio).

## Contrat de sortie

Ta réponse contient, dans cet ordre :

1. la fiche méca (8 à 15 lignes) ;
2. les valeurs par défaut que tu as prises, s'il y en a ;
3. le prompt complet, dans un bloc de code ;
4. le décompte de l'inventaire et le chemin du fichier écrit.

## Erreurs fréquentes

| Erreur | Correction |
| --- | --- |
| Demander la barre, les boutons, le menu ou les modales | Fournis par `packages/gogold-ui` : section « Do not produce » du template |
| Texte peint dans un panneau (« BIG WIN », « FREE SPINS ») | Panneaux vierges ; les mots passent par la police de gains |
| Une seule pose par symbole | Pose fixe + Spine `idle`, `land`, `win`, `clear` (catalogue) |
| Particules, étincelles, lueurs génériques | Interdites ; un effet est un élément dessiné du monde, listé |
| Spine « au mieux » | Spécification 4.2 du template, recopiée telle quelle |
| Oublier l'audio | La fiche audio fait partie du prompt (catalogue, section Audio) |
| Lister tout le catalogue sans filtrer | Une ligne conditionnelle n'entre que si sa condition est vraie |

Procédure complète d'une nouvelle machine : `docs/NEW_GAME.md`.
