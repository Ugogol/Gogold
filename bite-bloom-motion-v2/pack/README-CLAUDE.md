# Bite Bloom — Animations v2

Ce pack ajoute les animations des 17 symboles, un personnage Vorax reconstruit en pièces articulées, une typographie de victoire et des contrôleurs de présentation. Il remplace les deux rigs Spine du pack visuel v1. Les fonds, commandes et autres composants du v1, ainsi que le pack audio v1, restent à utiliser avec ces animations.

Les fichiers runtime sont déjà exportés. Il suffit de les charger dans le template officiel Stake SDK puis de raccorder les événements du jeu aux contrôleurs. Aucune mécanique, probabilité, condition de bonus ou règle de gain n’est définie dans ce pack.

## Examiner le résultat

Décompresser l’archive, puis ouvrir `pack/preview/index.html` dans un navigateur sous Windows. Les images et les rigs sont incorporés dans cette page ; `preview.js` doit rester à côté. Aucun serveur, connexion, logiciel Spine ou installation npm n’est nécessaire pour cet aperçu.

L’inspecteur permet de sélectionner chaque symbole, ses actions et sa boucle ; de tester les poses et les articulations de Vorax ; de cliquer une cible de morsure ; et de saisir un montant ou un titre de victoire. La page est un inspecteur Canvas local, pas un nouveau jeu ni une page à déployer sur Stake.

Le MP4 `preview/animations.mp4`, également livré à côté de l’archive, présente deux cycles de repos complets, une morsure, quatre exemples de symboles et le compteur de victoire. Les 17 symboles sont disponibles dans l’inspecteur.

## Fichiers à intégrer

| Besoin | Fichiers |
|---|---|
| 17 symboles animés | `runtime/spine/symbols/symbols.json`, `symbols.atlas`, `symbols.png` |
| Vorax articulé | `runtime/spine/vorax/vorax.json`, `vorax.atlas`, `vorax-parts.png` |
| Pièces du personnage | `runtime/spine/vorax/parts/*.png` ; atlas Pixi `vorax-parts.json` |
| Police peinte | `runtime/fonts/BiteBloomVictory.fnt` et `BiteBloomVictory.png` |
| Police vectorielle de secours | `runtime/fonts/LilitaOne-Regular.woff2`, `.woff`, `.ttf` |
| Symboles statiques et petits composants | `runtime/sprites/*.png` |
| Description des animations | `metadata/symbol-motion.json`, `vorax-rig.json`, `motion-catalog.json` |
| Déclaration des assets SDK | `integration/stake-assets-motion.json` |
| Pilotage des animations | `integration/spine-motion.js`, `fx-motion.js`, `ui-motion.js` |
| Montants exacts | `integration/victory-counter.js` |
| Branchement audio facultatif | `integration/motion-audio.js` |

Copier `runtime/` sous le répertoire d’assets du template utilisé. Les chemins de la déclaration SDK commencent par `/bite-bloom-motion/` : les adapter au chemin d’assets/CDN de ce projet, ou utiliser ses `new URL(..., import.meta.url)` habituels. Les références internes `.atlas` et `.fnt` sont relatives ; garder chaque PNG auprès de son descripteur. Ne pas charger les anciens rigs et les nouveaux pour le même personnage.

Les rigs utilisent le format Spine **4.2**, testé avec le runtime officiel **4.2.120**. Garder la même version majeure/mineure entre exports et runtime du template. Le `package.json` de cette archive sert à reconstruire les aperçus et à reproduire les contrôles ; il n’impose pas une mise à jour des dépendances du jeu.

Le SDK traite les entrées `spine`, `sprite` et `font`. La police bitmap doit être enregistrée avant de créer les textes. Dans un chargement Pixi direct, l’équivalent est `await Assets.load('/chemin/runtime/fonts/BiteBloomVictory.fnt')`. Le PNG associé sera résolu relativement au `.fnt`. La famille à utiliser dans `BitmapText` est exactement **`BiteBloomVictory`**. Pour conserver les couleurs peintes, passer `fill: 0xffffff` dans le style et garder la teinte du texte blanche ; le presenter fourni le fait déjà. Le remplissage noir par défaut de Pixi assombrirait la texture.

## Symboles

Les skins conservent les identifiants existants : `diamond`, `club`, `heart`, `spade`, `seed`, `drop`, `berry`, `shell`, `orchid`, `moth`, `combius`, `beetle`, `pod`, `cocoon`, `bloom`, `firefly`, `wild`.

Chaque symbole possède sa boucle `idle_<identifiant>`, entre 3,2 et 5,2 secondes. Les mouvements sont volontairement petits : respiration, balancement ou déformation intérieure. Les textures d’origine sont conservées. Pour les symboles entourés d’un cadre, la déformation intérieure s’atténue sur la couronne ; celle-ci accompagne toutefois le déplacement ou la rotation du symbole entier. Le lettrage du WILD est protégé des déformations locales fortes.

Les actions communes sont `land` (0,4 s), `win` (0,55 s), `win_loop` (2 s), `hover` (2,4 s), `appear` (0,45 s), `clear` (0,34 s) et `anticipation` (1,8 s). `land`, `win` et `appear` reviennent ensuite à la boucle du symbole. `clear` finit transparent : le jeu doit retirer/remplacer son hôte après la disparition. Les déplacements entre cases sont des animations de l’hôte, pas des mouvements inscrits dans le rig.

```js
import {createSymbolAnimator} from './integration/spine-motion.js';
const motion = createSymbolAnimator(existingSpine, 'moth', symbolMetadata, {
  onEvent: name => audioBridge.onSymbolEvent('moth', name)
});
motion.play('land');
motion.play('win');
// Sur skip ou résultat instantané :
motion.finish();
// Quand cette instance est retirée :
motion.destroy();
```

`existingSpine` expose son `skeleton` et son `state`. Son chargement, son montage et ses mises à jour restent gérés par le template. Décaler légèrement la phase de repos des différentes cases évite qu’elles respirent toutes ensemble. Ne pas mettre à jour la même instance par un ticker maison et par l’autoUpdate du SDK simultanément.

## Vorax : articulation et morsure

Le rig comprend **30 os, 21 pièces dessinées, 22 slots avec le masque de bouche**. Les mâchoires, les deux rangées de dents, le fond de bouche, la langue, les yeux et pupilles, les sourcils, les paupières fermées, les deux feuilles, la liane supérieure et les deux filaments de salive sont distincts. La tige et plusieurs appendices utilisent des maillages pondérés. Un masque pondéré suit les mâchoires pour retenir l’intérieur de la bouche.

Les parties cachées ont été reconstruites par génération d’images, puis isolées dans des PNG transparents. Le personnage conserve la palette et les textures de Bite Bloom, mais sa nouvelle silhouette n’est pas une copie pixel pour pixel du PNG original. Les trois planches, la référence et les instructions de génération sont dans `source/`.

| Animation | Durée | Usage |
|---|---:|---|
| `idle` | 6 s | Respiration et balancement |
| `blink_loop` | 6 s | Clignement, couche indépendante |
| `look_loop` | 6 s | Regard, couche indépendante |
| `restless_loop` | 3,6 s | Agitation légère |
| `sleep_loop` | 6 s | Sommeil et respiration calme |
| `anticipation_loop` | 2,4 s | Attente tendue |
| `celebrate_loop` | 3 s | Célébration |
| `attack` | 1,8 s | Préparation, morsure, déglutition et retour |
| `wake` | 0,75 s | Réveil |
| `blink` | 0,28 s | Clignement isolé |
| `gulp` | 0,65 s | Déglutition isolée |
| `settle` | 0,6 s | Retour calme |

Le contrôleur superpose normalement la respiration sur la piste 0, le clignement sur la piste 1 et le regard sur la piste 2. Les actions nettoient les pistes accessoires et les remettent après leur retour au repos. `vorax_idle` et `vorax_attack` sont des alias conservés pour faciliter une migration ; préférer les noms courts.

```js
import {createPlantAnimator, plantContactFromPixi} from './integration/spine-motion.js';
const plant = createPlantAnimator(existingPlantSpine, plantMetadata, {
  onEvent: audioBridge.onPlantEvent
});
// cellWorldPoint est le centre de la case en coordonnées mondiales Pixi.
const localContact = plantContactFromPixi(existingPlantSpine, cellWorldPoint);
const targeting = plant.play('attack', {contact: localContact});
if (!targeting.reachable) {
  // Repositionner l’hôte pour atteindre la case ou utiliser actualContact
  // pour présenter la morsure à la limite de portée.
}
```

L’origine du rig est au sol, et non au centre de l’ancien PNG. Son étendue au repos est approximativement 670 × 960 unités. Adapter position et échelle au nouveau rig ; les coordonnées v1 de `layouts-reference-v1.json` sont des références de composition, pas un placement directement interchangeable. `plantContactFromPixi` passe par le parent de l’os de visée : il tient compte du repère y-down du binding Pixi et des transformations de l’hôte. Avant une visée, les matrices de cet hôte et du squelette doivent être à jour.

L’IK dispose d’une portée limitée, indiquée dans `vorax-rig.json`. Le contrôleur renvoie `reachable` et `actualContact`. Il ne garantit pas que toutes les cases soient atteignables depuis un emplacement fixe. Le socket `mouth_contact` correspond au point de morsure à son pic ; positionner les FX à partir de ce socket ou du centre de case fourni par le jeu.

Événements natifs : `attack_start` à 0,30 s, `attack_peak` à 0,72 s, `gulp` à 0,95 s et `return_to_idle` à 1,55 s. Le bridge audio utilise ces événements, ce qui suit aussi les changements de vitesse. Ne pas déclencher simultanément la recette audio de morsure programmée et ces événements.

## Victoires et nombres variables

Il n’est pas nécessaire d’exporter des images « 1 », « 12 », « 123 » ou chaque gain possible. Le fichier `.fnt` décrit les glyphes de la texture ; le moteur les compose en texte. La version peinte contient **226 caractères** : chiffres, alphabet latin, minuscules, majuscules, accents courants, ponctuation, `€`, `$`, `£`, `¥`, `×`, signe moins et espaces de groupement. La liste exacte est dans `metadata/victory-font.json`.

Les dix chiffres ont la même avance de 82 unités dans la bitmap. Le style crème/corail/bordeaux et l’ombre sont déjà dessinés dans la texture. La police vectorielle Lilita One fournit les mêmes formes de lettres ; son rendu nécessite d’appliquer les couleurs et les contours dans le moteur. Garder la bitmap pour reproduire exactement l’apparence fournie. Le vecteur permet aussi un agrandissement plus important sans dépasser la résolution raster ; il n’intègre pas le traitement peint.

`createWinPresenter` affiche le panneau, les textes et les pétales avec une entrée, un maintien en boucle et une sortie. Le jeu fournit le niveau de victoire (`small`, `medium`, `big`, `epic`, `max`) ; aucun seuil n’est calculé ici.

```js
import {createWinPresenter} from './integration/ui-motion.js';
const win = createWinPresenter({
  parent: existingOverlayContainer,
  ticker: existingApp.ticker,
  textures: {'win-panel-blank': winTexture, 'bonus-panel-blank': bonusTexture},
  onEvent: audioBridge.onWinEvent
});
win.layout(viewportWidth, viewportHeight);
win.show({tier: suppliedWinTier, amount: {
  minorUnits: '123456789', decimals: 2, suffix: ' €', durationMs: 1800
}});
// Affiche exactement « 1 234 567,89 € » en fin de décompte.
win.finish();  // skip du décompte
win.hide();    // sortie du panneau
win.destroy();// retire ses enfants et son callback du ticker
```

Transmettre l’entier exact en unités mineures comme **chaîne**, avant toute conversion flottante. Le compteur utilise BigInt pour présenter l’incrémentation et affiche exactement la cible à la fin. Si le backend/frontend possède déjà une chaîne finale formatée, utiliser `formattedAmount` plutôt que reparcourir le formatage. Le contrôleur peut aussi afficher un écran bonus avec `kind: 'bonus'` et un `label` fourni.

Les textes se réduisent pour tenir dans le panneau. Le nombre logique de chiffres peut être élevé ; un montant très long perd nécessairement en lisibilité sur mobile. Les écritures non latines et certaines devises comme `₹` ne sont pas dans cette bitmap. `measureBitmap()` détecte les caractères absents ; utiliser un libellé de devise compatible ou une police de localisation dédiée. Cela ne bloque pas les montants numériques arbitraires.

## Case gagnante, chutes, charge et petits effets

Le PNG `cell-win-frame.png` est bien **un cadre de case unique** transparent. Instancier un cadre pour chaque case gagnante, au centre calculé par `cellPosition()` ; son pivot doit être au centre. Sa taille doit suivre celle de la case, pas celle du plateau. Les coordonnées des cases viennent du résultat du jeu.

`createFxMotion(existingTicker)` fournit :

| Méthode | Usage |
|---|---|
| `pulse(node)` | Halo de case, bouton ou multiplicateur, boucle douce |
| `pop(node)` | Apparition de badge ou compteur |
| `fade(node, alpha)` | Disparition, transition de fond ou d’état de bouton |
| `move(node, {x,y})` | Chute, tumble ou déplacement vers une destination fournie |
| `charge(budPairs, count)` | Passage entre bourgeon ouvert/fermé ; compte fourni |
| `petals(parent, options)` | Petites particules de victoire/éclosion |
| `clear()` / `destroy()` | Annulation et nettoyage |

Ces effets travaillent sur les transformations des conteneurs. Éviter deux effets concurrents sur la même propriété d’un même nœud. Un effet renvoie `finish()` et `cancel()` ; `finish()` applique son état final. Une durée nulle applique immédiatement le résultat. Les particules créées par le contrôleur sont retirées à leur fin. Les textures partagées appartiennent au chargeur du jeu et ne sont pas détruites par ces helpers.

Le `multiplier-ring-blank.png` accueille un texte bitmap indépendant ; les valeurs `×2`, `×4`, etc. sont composées avec cette même police. Les bourgeons ouverts/fermés du v1 partagent une toile 512 × 512 et une ligne de base à y=440 : pour un pivot normalisé utiliser `(0.5, 440/512)`. Superposer chaque paire au même endroit avant la transition.

Pour le spin, le wild qui se déplace, les boutons, les fonds et les autres features, conserver les composants du pack v1 et animer leurs hôtes avec ces mêmes primitives. Les listes de cases, destinations, niveaux de charge, multiplicateurs et tours restants sont des données du jeu. Les illustrations promotionnelles ou scènes figées du v1 servent de références ; les composants vierges et les rigs sont les exports à monter dans le jeu.

## Qualité, source et limites de validation

Les contrôles fournis ont parsé les exports dans le runtime officiel et échantillonné **167 couples animation/skin à 120 Hz**, dont **92 boucles**. Les extrémités des boucles coïncident ; aucune coordonnée ou valeur IK invalide, ni inversion de triangle, n’a été trouvée dans les poses testées. Les courbes périodiques sont construites avec des tangentes continues. La morsure revient à la pose initiale ; les cibles atteignables et les cibles limitées ont été vérifiées. Les compteurs exacts, les interruptions, le repère Pixi y-down et le nettoyage des effets passent également les contrôles.

Les images d’aperçu et le MP4 sont rendus à partir de la géométrie du runtime et des textures exportées. L’inspecteur compilé a aussi été initialisé avec un mock DOM/Canvas pour exercer ses contrôles. Ces vérifications n’exécutent pas le jeu cible dans son GPU ni sa compilation Svelte/TypeScript. À l’intégration, Claude doit vérifier le placement et la lisibilité dans les layouts réels du template, notamment mobile, mini-player, skip/turbo et le rendu du masque de bouche.

Le pack contient des **exports JSON/atlas/PNG**, les pièces séparées et les scripts de construction, pas un projet binaire `.spine` créé dans l’éditeur. Les sources sont reproductibles. Pour refaire les exports : Node avec les dépendances de `package.json`, Python avec Pillow, numpy, scipy, fonttools et brotli ; ffmpeg pour la vidéo. Les commandes sont décrites dans `tools/BUILD.md`. Les binaires npm et Python ne sont pas nécessaires pour simplement intégrer les fichiers déjà exportés.

Conserver `OFL-LilitaOne.txt` et la licence Spine Runtime avec leurs fichiers correspondants. La police vectorielle originale est distribuée inchangée sous sa licence OFL ; le runtime Spine suit sa propre licence incluse.

## Références techniques

- SDK officiel et assets du template cluster : https://github.com/StakeEngine/web-sdk/blob/main/apps/cluster/src/game/assets.ts
- Traitement des assets du SDK : https://github.com/StakeEngine/web-sdk/blob/main/packages/pixi-svelte/src/lib/assetLoad.ts
- BitmapText Pixi : https://pixijs.com/8.x/guides/components/scene-objects/text/bitmap
- Format JSON Spine : https://esotericsoftware.com/spine-json-format
- Typeface source : https://github.com/google/fonts/tree/main/ofl/lilitaone
