# Scène des pouvoirs — livraison « STARE_BACK_Runtime »

Fichiers repris TELS QUELS de la livraison du 2026-12-02 (dossier
`STARE_BACK_Runtime`, `src/scene/` et `assets/scene/`) :

Le 2026-12-03, la livraison `EYE_SEE_YOU_Runtime_HD` a remplacé les images
seules (modules et JSON identiques à l'octet) : fond en 3340×1864 (2× le cadre
1670×932) et atlas à 4 pages, yeux et follets à 2× leurs attachements. Coût
GPU annoncé : ~63 Mio en RGBA8. Sources archivées dans
`source-assets/eye-see-you/animations/EYE_SEE_YOU_Runtime_HD` (non versionné).

Le 2026-12-03, la livraison `EYE_SEE_YOU_Impact_V2_Runtime` (+ `_Sources`,
frames PNG et `fire_sim.py`) a apporté les VFX des feux follets : charge, jet et
impact par couleur. Repris : `follets.mjs`, `follets.json`, `scene.atlas` et les
trois pages `follets-vfx-{menthe,corail,bleu_or}.webp` (1440×1800, sans perte,
+4,9 Mo au build, ~30 Mio GPU annoncés). Les quatre pages `yeux-follets-0N.webp`
du paquet sont identiques au pixel aux nôtres. NON repris : son fond 4K et son
`fond-pixi.mjs` avec `ambiance.mjs` (halos et scintillement codés dans le
shader du fond) — doublon de `game/sceneAtmosphere.ts`. Archivés dans
`source-assets/eye-see-you/animations/EYE_SEE_YOU_Impact_V2_*`.

Le 2026-12-04, la livraison `EYE_SEE_YOU_Fond_Natif_3340` a remplacé le fond
HD, qui n'était qu'un agrandissement ×2 d'une image de 1670 px (flou à côté des
yeux, nets). Fond retracé nativement à 3340×1864, même composition, même
matière, `palettes.json` inchangé ; master PNG sans perte fourni, d'où
`extract-stars.py` tire `fond-ciel.webp` (un seul encodage WebP). Pages
`yeux-follets-01..03` : la DA est repartie de NOS pages re-détourées et n'a
changé que les blancs (détourés autour de l'enveloppe du masque, plus de décor
peint) et le raccord alpha des paupières ; follets intacts, page 04 identique à
l'octet. Elles sont donc reprises TELLES QUELLES, sans repasser
`clean-atlas.py` (il re-nettoierait les follets). `scene.atlas` et les JSON
inchangés. Archivée dans `source-assets/eye-see-you/animations/`.

Une version 4K (fond seul, 3840×2160 sans perte, 4,2 Mo) a été écartée :
+4 Mo à télécharger pour un gain visible uniquement en 4K plein écran.
Archivée dans `source-assets/eye-see-you/animations/EYE_SEE_YOU_Runtime_4K`.

| Fichier | Rôle |
| --- | --- |
| `follets.mjs` | contrôleur : poses des yeux, vols des quatre follets, impacts |
| `oracle-pose.mjs` | regard, paupières et palettes des yeux |
| `fond-pixi.mjs`, `material.mjs` | maillage et shader WebGL du fond codé |
| `oracle_config.json`, `palettes.json` | réglages du contrôleur ; palettes (4 + Éclipse, DA v2) |
| `controller/folletsPhase{One,Two,Three}.mjs`, `controller/oraclePosePhaseOne.mjs` | yeux DA v2 : réactions et regard (P1), crans, Ascension, Éclipse (P2), FACE-À-FACE (P3) |
| `palette/materialPhaseTwo.mjs`, `palette/palettes-bonus.json`, `palette/eyeAndHaloTones.json` | lecteur des six palettes (violet, Graphite, Éclipse, trois pouvoirs), Graphite du bonus, tons des crans |

Assets runtime : `static/assets/spines/scene/` (yeux, follets, atlas partagé) et
`static/assets/sprites/scene/fond-ciel.webp` : le fond codé livré, ÉTOILES
RETIRÉES, et `etoiles-masque.webp` (leurs silhouettes), tous deux produits par
`scripts/extract-stars.py` depuis la livraison archivée. Les étoiles sont
redessinées animées par `game/sceneAtmosphere.ts`, avec le shader du fond.
Fond codé : ne jamais le retoucher à la main ni lui appliquer de profil sRGB ;
régénérer avec le script.

**Divergence avec la livraison : pages de l'atlas re-détourées.** Les quatre
`yeux-follets-0N.webp` ne sont plus celles livrées : `scripts/clean-atlas.py`
les régénère depuis la livraison archivée, à la même mise en page
(`scene.atlas`, `yeux.json`, `follets.json` inchangés). Paupières : l'enveloppe
du maillage est cuite en alpha antialiasé (la livraison les donnait en
rectangles opaques, bord crénelé). Follets et flammes : silhouette et contour
encre recalculés, franges et traces fantômes supprimées. Une nouvelle livraison
BRUTE repasse par le script ; une livraison bâtie sur nos pages (cas du fond
natif) non.

Atmosphère (`game/sceneAtmosphere.ts`) : volutes de fumée
`static/assets/sprites/scene/fumee-{0,1,2}.webp` (blanches, teintées par la
palette, `scripts/make-smoke.py`), halos, poussière d'étoiles calculée au
chargement. Tout passe DEVANT les yeux, masqué sur leur ouverture : un effet
qui passerait sous une paupière s'arrêterait net sur son bord.

**Divergence avec la livraison : allumage et départs en série (`follets.mjs`).**
Livré, chaque follet part dès sa charge finie. Demande du jeu : les follets d'un
pouvoir s'allument L'UN APRÈS L'AUTRE, restent tous enflammés un temps de
suspense, puis partent UN PAR UN vers leurs cases (le joueur doit pouvoir lire
où ils vont). Ajouts, tous marqués `GOGOLD` dans le fichier : options
`ignition` (écart entre allumages, secondes ; 0 = comportement livré), `hold`
(tous allumés avant le premier départ) et `departure` (écart entre départs ;
0 = ensemble), callback `onIgnite` (rang `step` dans l'activation et `last`
pour le dernier allumage, pour le son), callback `onDepart` (un follet quitte
sa place vers sa case, pour le son), champ `ramp` d'une charge (montée inchangée, `wind` allongé de
l'attente), et méthode `pace({ ignition, hold, departure })` du contrôleur, qui
règle ces trois durées À CHAUD pour les follets pris ensuite (ceux en vol gardent
les leurs) : le turbo de Stake les divise par deux sans recréer la scène.
Réglages du jeu : `SceneDirector.svelte`. Une nouvelle livraison de `follets.mjs` doit
reprendre ce patch, ou l'intégrer côté DA. Limite connue : au-delà de deux
cibles sur un même œil (Braise et Scission n'utilisent qu'un œil), la seconde
vague repart quand les follets se libèrent, presque d'un bloc.

**Divergence avec la livraison : follets du bas remontés (`oracle_config.json`).**
Livrés vers y ≈ 790 (repère 1670 × 932), `gauche_bas` et `droit_bas` passaient
sous la barre GoGold, qui commence vers y ≈ 740. Leur `home` est remonté à
y = 650, juste sous les paupières basses (y ≈ 575) ; leurs `bounds` sont décalés
d'autant. Seuls ces deux `home` / `bounds` changent : une nouvelle livraison de
`oracle_config.json` doit reprendre ces valeurs.

## Yeux P1–P3 (DA v2, 2026-12-06)

Livraison `source-assets/eye-see-you/delivery-v2/01 - Scène et yeux/`. Modules
`controller/` et `palette/` copiés TELS QUELS (même arborescence : `folletsPhaseTwo`
importe `../palette/materialPhaseTwo.mjs`) ; `palettes.json` remplacé par la
version livrée (5e matrice `eclipse`, quatre premières identiques, vérifié).
Les trois contrôleurs ENVELOPPENT l'instance de `createStareBackController`
(`SceneDirector.svelte`), sans remplacer `follets.mjs` ni `oracle-pose.mjs`.
Rig et pages : `scripts/prepare-eyes.mjs` (fusion par les outils livrés,
résultat identique au rig complet livré, plus le slot de contrôle `fond_bonus`).

**Divergence : `fond-pixi.mjs` accepte un lecteur de palette (`read`, GOGOLD).**
La notice P2 demande d'injecter dans le shader les douze valeurs du lecteur de
la phase 2 (Graphite, Éclipse) ; `createPowerBackdrop` créait le sien, à quatre
palettes. Quatrième argument optionnel ; absent, comportement livré.

**Divergence : paupières Graphite (`yeux.json`, `scene.atlas`, GOGOLD,
2026-12-07).** La DA n'a livré de variante de paupière que pour Éclipse et les
trois pouvoirs : en bonus, les paupières de base (peintes en violet) restaient
violettes sur le fond Graphite. `scripts/add-graphite-lids.py`, à relancer
APRÈS `prepare-eyes.mjs`, recolore les quatre paupières de base sur la rampe de
gris de la référence Graphite livrée (page `graphiteLids.webp`) et ajoute les
slots `<paupière>_bonus` juste avant `<paupière>_eclipse`, comme le prévoit la
notice P2 ; maillages copiés de la base (mêmes os et poids). Alpha = poids de
`fond_bonus` (`SceneDirector`). À remplacer par une livraison DA si elle vient.

**Divergence : regard qui glisse d'une colonne à l'autre
(`controller/oraclePosePhaseOne.mjs`, `play`, GOGOLD, 2026-12-07).** Livré :
`look(n)` après `look(m)` relançait `lookColumn<n>` depuis 0 (paupières au
repos) pendant que l'ancien s'effaçait — au passage d'une colonne de bait à la
suivante, les yeux se refermaient à moitié puis se rouvraient. Patch : l'ancien
regard est tenu, le nouveau entre dans sa pose tenue en 0,35 s (`LOOK_GLIDE`).
Les autres enchaînements sont ceux de la livraison.

**Divergence : follets immobilisés (`follets.mjs`, `still`, GOGOLD).** Bait
d'anticipation : le flottement des follets AU REPOS (`hover`) prend une
amplitude `calm` ; `still(amount)` du contrôleur la règle (0 = livré, 1 =
immobiles à leur place). Les follets en vol ne sont pas concernés.

**Divergence : pas de temps propre aux yeux (`follets.mjs`, `update(dt, eyesDt)`,
GOGOLD, 2026-12-10).** Pendant un regard tenu (bait, gros gain), l'`idle` des
yeux est figé (`eyesDt` = 0) sans figer les follets, qui continuent de vivre.

Comportement noté à l'intégration : un clignement de l'`idle` de l'oracle (deux
toutes les 8 s) pendant un regard TENU de la couche P1 (`lookColumn*`,
`stareCamera`) rend l'intérieur des yeux transparent, paupières ouvertes (le
clignement agit sur l'alpha des slots, le regard ne les clé pas). Pendant le
bait, le jeu suspend donc l'`idle` des yeux une fois ceux-ci ouverts
(`SceneDirector`, `baitMotion.held`).

Ne pas modifier ces modules pour un besoin du jeu : les brancher depuis
`components/Scene*.svelte` et `game/stateScene.svelte.ts`. Une nouvelle
livraison les remplace en entier.

## Correspondance des noms

La livraison garde d'anciens noms de pouvoirs. Le document de conception fait foi.

| Couleur (livraison) | Pouvoir (conception) |
| --- | --- |
| `corail` | Braise : Wild + multiplicateur |
| `menthe` | Scission : case coupée en deux occurrences |
| `bleu_or` | Contrechamp : lecture inverse depuis une case de la colonne 5 |
| `violet` | repos |

## Repère

Repère logique de 1670 × 932, y vers le bas. Les cibles des follets sont des
centres de case convertis dans ce repère (`stateScene.svelte.ts`).

Spine : squelettes exportés en 4.2.120, chargés par le runtime 4.2.74 du dépôt
(`packages/pixi-svelte`). Même version majeure 4.2.
