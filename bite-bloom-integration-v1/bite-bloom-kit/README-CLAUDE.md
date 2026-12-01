# Bite Bloom — pack visuel d’intégration v1

Ce pack prépare les visuels et leur présentation. Le jeu fournit les résultats, les gains, les symboles, les déplacements et les cibles. Aucune mécanique de gain ni aucun RNG n’est implémenté ici.

## Ce qui est directement utilisable

- 17 symboles normalisés sur le même canvas de 384 px, dans un atlas PNG/JSON et un atlas Spine. La silhouette visible occupe au maximum 86 % du canvas ; aucune rotation/trim automatique à compenser.
- Un rig Spine commun, avec 17 skins et les animations `idle`, `land`, `win`, `clear`, `appear`. Le déplacement entre cases est porté par le conteneur du symbole : pas de trajet fixe dans le rig.
- Un cadre de gain **pour une seule case**, PNG alpha 512 px, ouverture centrale 400 × 400 px. Créer une instance pour chaque `{row,col}` gagnant. Même fichier pour un L, une croix ou les 25 cases.
- Panneau de gain, panneau de bonus et anneau sans chiffres. Les montants, multiplicateurs, tours, retriggers et coûts sont du texte vivant. Les zones de texte et la police locale sont fournies.
- Un bourgeon fermé et un ouvert, même baseline et pivot `[0.5, 0.859375]`. Composer quatre instances et ouvrir les `charge` premiers : états 0, 1, 2, 3, 4.
- Régions des 4 états de spin et des 3 boutons replay/history/menu déjà découpées ; coordonnées sources et atlas fournis. Les découpes conservent l’art existant ; elles ne constituent pas une refonte des boutons.
- Vorax : mesh pondéré existant à six os, attaque 1,8 s conservée et idle de 3 s ajouté. Événements `attack_peak` et `return_to_idle`. Le landing Diamond original est aussi conservé, à titre de comparaison.
- Cadre de grille, fond de case, décors base/bonus, personnages et poses utiles exportés séparément. Le contour de Moth a été réparé avant normalisation. Les décors sources n’avaient déjà aucun Vorax intégré.
- Logo, cover et modèles de pages/loading/achat sont aussi exportés. Les titres anglais et diagrammes des anciens modèles restent dessinés ; les règles exactes et leur localisation sont à valider avec le jeu. Les modèles ne contiennent aucun gain calculé.
- Deux layouts, paysage et portrait, une grille carrée de 5 × 5 et un helper qui place les éléments à partir de coordonnées de cases.
- Présentation Pixi réutilisable : gain, effacement/cascade, charge, split vers N cibles, racines, rage, attaque et panneaux de bonus. Pollen et racines sont dessinés par le moteur ; ils n’exigent pas de nouveaux exports.
- Annulation, instantané, normal et turbo, puis application de la grille finale fournie par le jeu.

## Emplacement des fichiers

| Dossier / fichier | Utilisation |
|---|---|
| `runtime/sprites/` | PNG individuels prêts à charger, variante de secours si vous n’utilisez pas les atlas |
| `runtime/atlases/` | Pages PNG + JSON Pixi, alpha droit, bord extrudé de 2 px, aucun trim/rotation |
| `runtime/spine/symbols/` | Rig et atlas de tous les symboles ; l’atlas partage la page de `runtime/atlases/` |
| `runtime/spine/vorax/` | Rig, atlas et texture du personnage |
| `runtime/backgrounds/` | Décors opaques JPEG, composition source conservée |
| `runtime/fonts/` | Police de chiffres autonome et sa licence |
| `metadata/manifest.json` | Chemins, dimensions, pivots, alpha et groupes de chargement |
| `metadata/text-zones.json` | Rectangles normalisés où poser le texte vivant |
| `metadata/layouts.json` | Design pixels et placements paysage/portrait |
| `metadata/animation-map.json` | Animations, durées, événements et recettes de présentation |
| `integration/pixi-scene.js` | Conteneur de présentation : réutiliser sur le stage/ticker du jeu existant |
| `integration/geometry.js` | Cases, état des bourgeons, format d’affichage et validation de l’entrée visuelle |
| `integration/stake-assets.json` | Manifest d’actifs selon le format documenté de `pixi-svelte` |
| `integration/stake-assets-png-only.json` | Alternative PNG ; choisir une approche sans charger toutes les variantes en double |
| `reference/` | 62 aperçus des illustrations originales, **pas** des résultats dynamiques |
| `source-new/` | Les nouveaux composants PNG à pleine résolution d’export |
| `validation/` | Résultats des contrôles de fichiers et Spine |

## Intégration au jeu

1. Copier le dossier `runtime` dans `public/bite-bloom/runtime` et conserver ses sous-dossiers. Ne pas déplacer la page atlas séparément de son `.atlas`/`.json`.
2. Lire `symbol-map.json`, puis mapper explicitement les identifiants du moteur math/RGS vers les 17 identifiants visuels. Le pack ne suppose aucun identifiant Stake ni aucun schéma de BookEvent.
3. Garder le template officiel Stake du projet. Le conteneur de présentation se branche sur son `PIXI.Application` et son ticker ; il ne remplace pas la machine à états, le RGS, les boutons de mise, les règles ou l’interface officielle.
4. Pour réutiliser l’aperçu, copier également `metadata` dans `public/bite-bloom/metadata`, importer les deux modules `integration/*.js`, puis appeler `loadVisualAssets('/bite-bloom/', manifest)` et construire `BiteBloomScene` avec l’application du jeu. Cette fonction charge les textures et crée les alias du renderer.
5. Appeler `setLayout('portrait' | 'landscape', largeur, hauteur)`, puis `setOutcome(...)` et `play(recette, 'normal' | 'turbo' | 'instant')`. `finish()` passe au résultat final et `destroy()` nettoie le ticker et les conteneurs.
6. Si le projet utilise les composants Svelte du SDK, utiliser le manifest `stake-assets.json`, `Sprite`/`SpriteSheet` pour les régions et `SpineProvider`/`SpineTrack` pour les rigs. Le chargement du SDK et `loadVisualAssets` sont deux routes alternatives : ne pas précharger les deux.
7. Charger la police locale avant les textes et adapter les libellés/currency/i18n au jeu. `amount` peut être une chaîne déjà formatée ; le renderer ne recalcule pas et n’arrondit pas les gains.

L’atelier est construit avec PixiJS 8.16.0 et le runtime Spine 4.2.120. **Ces versions ne doivent pas être imposées au projet Stake** : conserver ses dépendances, choisir un binding Pixi compatible et vérifier le couple majeur/mineur Spine **4.2**. Les snippets SDK suivent la documentation officielle ; ils n’ont pas été typecheckés dans votre repository absent.

## Entrée du conteneur de présentation

`presentation.example.json` donne des exemples. C’est un format de présentation local, pas un contrat officiel de BookEvent. Toutes les coordonnées de cases sont indexées depuis le coin supérieur gauche : lignes et colonnes `0..4`.

| Champ | Provenance / sens |
|---|---|
| `board`, `finalBoard` | Grilles 5 × 5 fournies par le jeu, identifiants visuels déjà mappés |
| `targets` | Liste des cases que l’événement doit affecter, sans calcul local de cluster |
| `moves` | Couples `from`/`to` et symbole fourni pour chaque trajet ; lignes entrantes `-5..-1` acceptées |
| `source` | Case de départ du split |
| `amount`, `cost` | Valeurs ou chaînes de texte fournies par le jeu |
| `charge` | Entier 0..4 fourni par le jeu |
| `freeSpins`, `retrigger` | Compteurs fournis par le jeu |
| `multipliers` | Valeurs par case, fournies par le jeu |
| `bonus` | Choix de décor / affichage du compteur |

## Anciennes images à remplacer

| Référence originale | Élément de production |
|---|---|
| `cluster` en L | `cell-win-frame` instancié par case |
| `win`, `big-win`, `max-win`, `bonus-total` | `win-panel-blank` + libellé + montant vivant |
| `free-spins`, `bonus-entry`, `retrigger`, `confirm` | `bonus-panel-blank` / `win-panel-blank` + données vivantes |
| `cell-x`, `plant-x` | `multiplier-ring-blank` + texte ; aucun visage/valeur obligatoire |
| `meter`, `bonus-trigger` | Quatre bourgeons indépendants, charge 0..4 |
| `fall`, `arrival`, `clear` | Symbole du résultat + déplacement/animation `land`/`clear` + pollen |
| `split-result` à deux Wilds | Un Wild instancié par cible transmise par le jeu |
| `snake-result`, `rage-result` | Racine / shake / effets appliqués à la liste de cibles |
| `hud`, `confirm`, `paytable`, `rules` | Texte vivant et éléments UI du template officiel ; les valeurs/règles des illustrations ne sont pas des données de jeu |

## Limites précises de cette livraison

- Vorax bouge via un mesh de son corps entier. Les yeux, mâchoire et langue ne sont pas des pièces indépendantes. L’attaque existante est une lunge locale : une morsure physiquement alignée sur n’importe quelle case exige un rig/IK et une animation de ciblage supplémentaires.
- Combius utilise ses poses entières, déplacements, apparition et effets. Des expressions faciales ou bras/chapeau indépendants exigent un personnage articulé supplémentaire.
- Les panneaux de bonus partagent volontairement des composants vierges. Les grandes pétales d’entrée/retrigger n’ont pas été riggées indépendamment.
- La table de gains, les règles, les valeurs de mise et le coût réel doivent venir du jeu ; leur contenu final n’était pas fourni. Le pack fournit les textures et zones réutilisables, pas des valeurs inventées.
- Aucun son, musique ou voix. Les points de synchronisation sont indiqués dans les métadonnées.
- Le portrait utilise un crop `cover` du décor paysage. Le placement est défini et ses cases tiennent dans la scène ; le rendu doit être revu visuellement sur les appareils cibles.
- Vérifiés : décodage PNG, dimensions, alpha des composants, atlas et skins, géométrie Spine à 240 échantillons/s, retour idle/attaque, chemins d’export et ZIP. Les 13 recettes ont aussi été testées avec des doublures d’affichage : 26 parcours sur les deux layouts, 13 parcours instantanés, skip/annulation et valeurs variables. **La vérification GPU et des interactions dans le navigateur n’a pas pu être menée à terme : l’aperçu était inaccessible dans le navigateur de test.** Le build de l’atelier passe ; ce n’est pas une validation du jeu final Stake.
- Le site `bite-bloom.tdos-8631.chatgpt.site` n’a pas été modifié ni publié : ce compte n’a pas de projet Sites éditable correspondant. Les sources de l’atelier corrigé sont incluses dans la livraison.

## Sources de formats

- [Stake SDK — App & Asset Loading](https://stakeengine-web-sdk.mintlify.app/api/app)
- [Stake SDK — Spine](https://stakeengine-web-sdk.mintlify.app/api/spine)
- [Spine — format atlas](https://esotericsoftware.com/spine-atlas-format)
- [Spine — binding Pixi et compatibilité](https://en.esotericsoftware.com/spine-pixi)

Ne pas prétendre que le pack contient un personnage intégralement articulé ou un jeu validé en production. Les composants numériques, les placements et les animations communes sont prêts ; terminer les articulations seulement si la direction d’animation du jeu les exige.
