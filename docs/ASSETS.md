# Conventions Assets & Nommage — Gogold

Comment nommer et organiser les assets des jeux Gogold. Destiné à toute
l'équipe, y compris aux profils non techniques (graphisme, animation, son).
Aucune connaissance de Stake Engine n'est requise pour le lire.

**Ce document définit des règles. Il ne construit rien.**

## 0. Comment lire ce document

Chaque règle est étiquetée selon son niveau d'autorité. Ne pas confondre les
trois : une pratique observée dans un jeu d'exemple n'est pas une obligation de
la plateforme.

| Étiquette | Signification |
| --- | --- |
| **[CONTRAT STAKE]** | Explicitement documenté par Stake (doc officielle du Web SDK) ou imposé par le contrat math ↔ frontend. Non négociable. |
| **[PATTERN SAMPLE]** | Observé de façon cohérente dans les sample games officiels, mais **non documenté comme obligatoire**. Gogold l'adopte par cohérence, pas par contrainte. |
| **[CONVENTION GOGOLD]** | Décision interne de notre équipe, pour garder le repository propre. Ne pas l'attribuer à Stake. |

**Sources officielles utilisées** (uniquement `github.com/StakeEngine`) :
`README.md` du Web SDK, et les sample games `apps/lines`, `apps/cluster`,
`apps/ways`.

Stake ne publie **aucun document officiel de conventions d'assets ou de
nommage**. Les pages `stakeengine.github.io` et `stake-engine.com/docs` n'ont pas
pu être consultées lors de cette revue. Tout ce qui n'est pas [CONTRAT STAKE]
ci-dessous est donc une observation ou une décision Gogold, jamais une exigence
Stake.

## 1. Principe fondamental

> Les conventions Stake Engine ont priorité sur les conventions personnalisées
> Gogold lorsqu'une solution officielle existe déjà. **[CONVENTION GOGOLD]**

> Avant de créer un nouveau dossier, format, système d'événements ou pipeline
> d'assets, vérifier si le Stake Web SDK fournit déjà une solution adaptée.
> **[CONVENTION GOGOLD]**

Toute divergence assumée vis-à-vis de Stake doit être consignée dans
`docs/decisions/` (ADR). **[CONVENTION GOGOLD]**

## 2. Structure des assets runtime — **[PATTERN SAMPLE]**

Structure identique dans les trois sample games vérifiés (`lines`, `cluster`,
`ways`). Aucune documentation Stake ne la déclare obligatoire.

> Structure de référence Gogold, reprise des sample games officiels Stake
> actuellement vérifiés.

```text
apps/<game>/
└── static/
    └── assets/
        ├── audio/
        ├── fonts/
        ├── spines/
        ├── sprites/
        └── video/        [CONVENTION GOGOLD] intro studio uniquement
```

Un **runtime asset** est un fichier réellement chargé par le jeu lorsque le
joueur lance la slot : `symbolsStatic.webp`, `background.webp`, `sounds.json`.

**[CONVENTION GOGOLD]** Ne pas créer de catégories principales concurrentes
tant que ces quatre dossiers suffisent :

```text
images/ graphics/ textures/  → utiliser sprites/
animations/                  → utiliser spines/ ou sprites/
sounds/                      → utiliser audio/
```

**[CONVENTION GOGOLD]** `video/` ne contient que l'intro du studio,
`video/gogoldIntro.mp4`, lue par `GoGoldIntro` (`packages/gogold-ui`). C'est
un fichier statique comme les autres, PAS un import Vite : le build Stake
intègre tout import en `data:` (`assetsInlineLimit: Infinity`), ce qui
mettrait 1 Mo de base64 dans le JavaScript. Format : MP4 H.264, `yuv420p`,
sans piste audio, métadonnées (`moov`) en tête de fichier, quelques secondes.

## 3. Convention générale : camelCase — **[PATTERN SAMPLE]** → **[CONVENTION GOGOLD]**

Les sample games utilisent majoritairement le **camelCase** pour les noms
fonctionnels d'assets et de dossiers. Gogold adopte cette convention pour ses
propres assets.

Le camelCase colle les mots sans espace, avec une majuscule au début de chaque
mot sauf le premier :

```text
board frame → boardFrame          free spins → freeSpins
scatter landing → scatterLand      barrel fill → barrelFill
free spins intro → freeSpinsIntro
```

Exemples réels observés : `freeSpins`, `payFrame`, `reelsFrame`,
`symbolsStatic`, `pressToContinueText`, `winSmall`, `progressBar`, `goldFont`.

**[CONVENTION GOGOLD]** Pas d'espace ; pas d'accent (`é`, `à`, `ç`…) ; pas de
caractères spéciaux inutiles ; nom court mais explicite ; le nom explique **ce
que l'asset est** ou **ce qu'il fait**.

**Le camelCase n'est pas universel chez Stake.** On trouve aussi `bigwin`,
`reelhouse`, `tumble_win`, `m1_2x.png`, `W.json`, `S.json`. Ce n'est donc pas
une règle Stake, mais un usage dominant. Gogold l'applique à **ses nouveaux
assets** et ne renomme **jamais** un asset ou un fichier venant de Stake
(voir section 12).

## 4. Symboles

⚠️ Il existe **deux couches distinctes**. Ne pas les confondre.

### 4.1 — Identifiant math — **[CONTRAT STAKE]**

L'identifiant vient du Math/RGS et apparaît dans les books, les bookEvents et
`config.ts`. Dans `apps/lines`, les identifiants observés sont :

```text
H1 H2 H3 H4 H5   high-paying      W   wild
L1 L2 L3 L4      low-paying       S   scatter        M   multiplicateur
```

> **Les IDs provenant du Math/RGS doivent être conservés exactement.**

Ils ne se renomment pas, ne se traduisent pas, ne se « rendent pas plus
lisibles ». C'est le contrat entre le math et le frontend.

Le **nombre** de symboles dépend entièrement du jeu. `H1..H5` / `L1..L4` est ce
qu'utilise `lines`, ce n'est pas un quota Gogold. Seule la forme (`H` + rang,
`L` + rang) est commune.

### 4.2 — Noms de fichiers et frames graphiques — **[PATTERN SAMPLE]**

⚠️ **Il n'existe aucune règle mécanique reliant l'ID math au nom du fichier.**

Preuve, dans le seul jeu `apps/lines` :

| ID math | Skeleton Spine | Frame(s) d'atlas |
| --- | --- | --- |
| `H1` | `spines/symbols/h1.json` | `h1.webp` |
| `L1` | `spines/symbols/l1.json` | `l1.webp` |
| `W` | `spines/symbols3/`**`W.json`** | `w.png`, `explodedW.png` |
| `S` | `spines/symbols2/`**`S.json`** | `s.png` |
| `M` | `spines/symbols2/`**`M.json`** | `m1_2x.png`, `m2_5x.png`, `m3_10x.png` |

Le même symbole `W` est donc écrit `W.json` côté Spine et `w.png` côté atlas.
Et `M` ne correspond à aucun fichier `m.png` : les frames décrivent des
multiplicateurs distincts (`m1_2x`, `m2_5x`…).

> Les noms de fichiers et frames graphiques suivent le mapping du frontend et
> les conventions du Web SDK ; ils **ne sont pas nécessairement** une simple
> version minuscule de l'ID math.

Le lien ID → asset est **déclaré explicitement** dans `src/game/assets.ts`.
C'est ce mapping qui fait autorité, pas une règle de casse.

### 4.3 — Ce que Gogold décide — **[CONVENTION GOGOLD]**

- conserver les IDs math exactement tels que fournis par le math ;
- pour les nouveaux assets graphiques, s'aligner sur les noms des sample games
  quand ils existent (`h1`, `l1`, `w`, `s`) — par cohérence, pas par obligation ;
- garder le mapping cohérent et lisible dans `assets.ts` ;
- éviter les noms ambigus ou porteurs d'historique :

```text
HighSymbol1   SymboleHigh1   H1_Final   scatterNEW   symbole1.webp
```

**Aucun nom n'est « interdit par Stake ».** `wild.webp` ou `scatter.webp`
fonctionneraient techniquement ; Gogold leur préfère `w` / `s` pour rester
aligné sur les sample games et sur les IDs math. C'est un choix d'équipe,
révisable, pas une contrainte de plateforme.

## 5. États d'un asset — **[CONVENTION GOGOLD]**

Quand un élément possède plusieurs états, suffixer le nom de base —
`<nom><Etat>` :

```text
boardFrame → boardFrameActive        scatter → scatterActive
background → backgroundFreeSpins     barrel  → barrelFull
```

L'élément de base reste au début du nom : tous ses états se regroupent
naturellement dans un tri alphabétique.

À éviter — noms de production :

```text
boardFrameV2   boardFrameNew   boardFrameFinal   boardFrameOK
```

Ces noms décrivent l'historique de fabrication, pas l'état du jeu.

## 6. Animations — **[CONVENTION GOGOLD]**

Le nom décrit **l'action ou l'état**, jamais l'historique du fichier :

```text
scatterLand  scatterWin  scatterActivate      h1Land  h1Win
wildLand     wildWin                          barrelFill  barrelComplete
freeSpinsIntro  freeSpinsOutro
```

À éviter : `animation1`, `animation2`, `testAnimation`, `scatterNew`,
`scatterFinal`.

Si quelqu'un doit ouvrir le fichier pour savoir ce qu'il contient, le nom est
mauvais.

## 7. Spritesheets — **[PATTERN SAMPLE]**

Observé dans `apps/lines/static/assets/sprites/symbolsStatic/` :

```text
sprites/
└── symbolsStatic/
    ├── index.ts
    ├── symbolsStatic.json
    ├── symbolsStatic.webp
    └── symbolsStatic.png
```

> Dans les sample games, le dossier de spritesheet et ses fichiers partagent le
> même nom de base. Gogold reprend ce pattern.

`sprites/` contient un sous-dossier par spritesheet, en camelCase (observé :
`coin`, `freeSpins`, `payFrame`, `pressToContinueText`, `progressBar`,
`reelsFrame`, `symbolsStatic`, `winSmall`).

### WebP et PNG

⚠️ Ne pas décrire le `.png` comme un « fallback automatique » : **rien ne le
démontre**. Le fichier `index.ts` officiel de `symbolsStatic` importe
uniquement le WebP :

```ts
import img from './symbolsStatic.webp';
import atlas from './symbolsStatic.json';
```

> Les exemples Stake peuvent contenir plusieurs représentations d'un atlas,
> notamment WebP et PNG. **Le format réellement consommé est déterminé par le
> code d'import du jeu**, pas par la présence du fichier dans le dossier.

Le rôle exact du `.png` (source, export intermédiaire, ou repli manuel) sera
tranché à l'étape pipeline d'assets.

## 8. TexturePacker — **[PATTERN SAMPLE]**

Les atlas des sample games sont générés avec **TexturePacker** — visible dans le
champ `meta.app` de `symbolsStatic.json` :
`"app": "https://www.codeandweb.com/texturepacker"`.

**Stake n'exige pas TexturePacker** : aucune documentation officielle ne
l'impose. Ce qui compte est le **format d'atlas consommé par le frontend**.

> **[CONVENTION GOGOLD]** Gogold peut utiliser TexturePacker afin de produire
> des atlas compatibles avec le format attendu par le frontend Stake.

Le pipeline lui-même (presets, `.tps`, scripts, automatisation) sera traité dans
une étape ultérieure. Rien n'est configuré à ce stade.

## 9. Spine — **[PATTERN SAMPLE]**

Destination observée : `static/assets/spines/`. Pattern dans
`apps/lines/static/assets/spines/symbols/` :

```text
spines/
└── symbols/
    ├── index.ts
    ├── symbols.atlas
    ├── symbols.webp
    ├── symbols.png
    ├── h1.json … h5.json      (un skeleton par symbole)
    └── l1.json … l4.json
```

Le dossier et l'atlas partagent le même nom de base ; les skeletons `.json`
portent le nom de l'élément animé. Attention : la casse de ces skeletons **suit
l'ID math et non le camelCase** (`W.json`, `S.json`, `M.json` — voir 4.2).

Un sous-dossier par animation, en camelCase (observé : `anticipation`,
`bonusButton`, `clusterWin`, `fsIntro`, `globalMultiplier`, `loader`,
`transition`, `tumbleWin`, `winMeterExplosion`).

### Vérifier un pack Spine livré — **[CONVENTION GOGOLD]**

Le runtime intégré est `@esotericsoftware/spine-pixi-v8` 4.2.74, et il joue sans
broncher les squelettes 4.1 : c'est le cas de tous ceux d'`apps/lines`, et
`SkeletonJson` ne contrôle pas la version déclarée. Cette tolérance a un revers —
**un pack au mauvais format échoue en silence, sans erreur console.**

Rencontré sur le pack `plant_monster` de BITE BLOOM : le squelette se déclarait
`4.1.24` mais écrivait ses clés de rotation `{"time":…, "angle":…}`, la forme de
Spine 3.8/4.0. Depuis 4.1 cette clé s'appelle `value`. Le parser lisait `value`,
ne le trouvait pas, retombait sur son défaut — `0` — et annulait toutes les
rotations. La piste tournait, `trackTime` avançait, le rig restait immobile en
pose de setup.

Un rig figé n'est donc pas forcément un rig mal monté. Avant de conclure, lire
les rotations sur le squelette plutôt que de se fier à l'écran :

```js
// __PIXI_APP__ est exposé par `EnablePixiExtension`.
spine.state.tracks[0].trackTime   // avance ? la piste joue
spine.skeleton.findBone('…').rotation  // reste à 0 ? les timelines ne s'appliquent pas
```

#### Un squelette 4.3 perd toutes ses contraintes

Rencontré sur les packs `fond clean` et `mbam`, tous deux en **4.3.26**. Le
parsing réussit — 89 et 94 timelines, durées exactes — mais **4.3 regroupe IK,
transform, path et physics dans une section `constraints`**, là où 4.2 lit
quatre sections séparées `ik`, `transform`, `path`, `physics`. Le parser 4.2
n'ouvre jamais `constraints` : les contraintes sont perdues sans un mot.

Mesuré avec le runtime intégré : **0 contrainte chargée sur 10** pour le fond,
contre 5 transform + 2 path pour un pack 4.1 d'`apps/lines`. Sur ce fond, les
neuf calques de décor n'ont aucune timeline propre — ils ne bougent QUE par une
contrainte de parallaxe. Sans elle, la profondeur disparaît.

```js
// À vérifier après chargement, pour tout pack qui n'est pas en 4.1/4.2 :
skeletonData.transformConstraints.length   // 0 alors que le JSON en déclare ?
```

Monter le runtime n'est pas une réponse gratuite : `spine-pixi-v8` 4.3 exige
`pixi.js` ^8.16 quand la baseline est en 8.8.1, et un runtime 4.3 ne relit pas
les contraintes des packs 4.1 d'`apps/lines` (`Path constraint not found`). La
vraie correction est un **réexport en 4.2 côté graphiste**.

#### `pma:true` casse le rendu dans ce pipeline

Les deux packs déclaraient `pma:true`. Tel quel, le fond se dessine avec
d'énormes aplats magenta alors que l'atlas ne contient que du bleu-vert : PIXI
prépare déjà la texture, et le blend prémultiplié imposé à spine-pixi s'applique
une seconde fois. **Aucun atlas d'`apps/lines` ne déclare `pma`.** Écrire
`pma:false` rend correctement.

Corollaire pratique : sans contrainte d'alpha prémultiplié, l'encodage WebP avec
perte redevient sûr. Sur ces deux packs, 2,84 Mo de PNG deviennent 472 Ko.

`tooling/assets/build-spine-pack.py` applique ces règles et signale les
contraintes qui seront ignorées.

### Spine ou spritesheet — **[CONTRAT STAKE]** (documenté)

Le README officiel du Web SDK indique explicitement, à propos des animations :

> « Spritesheet animation is a good alternative. »

Les deux approches sont donc supportées. **Ni l'une ni l'autre n'est
obligatoire.**

> **[CONVENTION GOGOLD]** Choisir la technique selon le besoin réel : une
> spritesheet suffit souvent pour une animation simple ; Spine se justifie pour
> les animations complexes, déformables, ou réutilisant un même squelette avec
> plusieurs skins.

## 10. Fonts — **[PATTERN SAMPLE]**

Destination observée : `static/assets/fonts/`, avec un sous-dossier par police
en camelCase (`goldFont`, `goldBlur`, `silverFont`, `purpleFont`).

Les sample games utilisent des **polices bitmap** (définition + texture) plutôt
que des polices web classiques. Le format exact retenu par Gogold sera confirmé
à l'intégration du Web SDK.

## 11. Audio — **[PATTERN SAMPLE]**

Destination observée : `static/assets/audio/`.

Le dossier audio est **plat** dans les deux jeux vérifiés (`lines` et `ways`),
avec un contenu identique :

```text
sounds.json  sounds.mp3  sounds.ogg  sounds.m4a  sounds.ac3
```

C'est un **audio sprite** : tous les sons sont regroupés dans un seul fichier,
décliné en plusieurs formats pour la compatibilité navigateur ; `sounds.json`
décrit où commence et où finit chaque son. Le package `utils-sound` du Web SDK
repose sur **Howler**, qui gère nativement ce mécanisme.

Aucune documentation Stake ne déclare cette organisation obligatoire : c'est un
pattern cohérent, pas une exigence de plateforme.

> **[CONVENTION GOGOLD]** Gogold reprend `static/assets/audio/` et le principe
> d'audio sprite. Ne pas créer `audio/music/`, `audio/sfx/`, `audio/voice/`
> tant que l'audio sprite rend ces dossiers inutiles.

- la séparation BGM / SFX / ambiance / voix est **logique** (déclarée dans
  `sounds.json` et gérée par `utils-sound`), pas **physique** ;
- les noms des sons dans `sounds.json` suivent le camelCase.

### Formats audio

Aucune source officielle Stake n'interdit un format particulier. Les sample
games utilisent `mp3`, `ogg`, `m4a`, `ac3` — le WAV en est simplement absent.

> **[CONVENTION GOGOLD]** `CLAUDE.md` proscrit le WAV en runtime (poids). Cette
> règle est une décision Gogold, pas une contrainte Stake. Les formats runtime
> définitifs seront arrêtés pendant l'étape dédiée au pipeline d'assets, en
> suivant les formats réellement utilisés et supportés par le Web SDK.

Aucun système audio n'est développé à ce stade.

## 12. Technical naming — code et événements

### Architecture d'événements — **[CONTRAT STAKE]**

Documentée dans le README officiel du Web SDK :

```text
bookEvent  →  bookEventHandlerMap  →  emitterEvent  →  eventEmitter
```

- un **bookEvent** est un élément du tableau `book.events` renvoyé par le RGS ;
- **bookEventHandlerMap** associe un `bookEvent.type` à un `bookEventHandler` ;
- un handler diffuse un ou plusieurs **emitterEvents** via `eventEmitter` ;
- les composants s'y abonnent avec `eventEmitter.subscribeOnMount()`.

> **[CONVENTION GOGOLD]** Ne créer **aucun système d'événements parallèle**.
> Conserver les concepts et les noms Stake existants.

> **[CONVENTION GOGOLD]** Un événement Gogold personnalisé n'est créé que
> lorsqu'une vraie mécanique de jeu le nécessite et qu'aucun événement Stake
> existant ne répond au besoin. Il suivra le style de nommage Stake.

Aucun événement n'est créé à ce stade — ni `spinStart`, ni `cascade`, ni
`barrelFill`, ni quoi que ce soit « au cas où ».

### Fichiers de code — **[PATTERN SAMPLE]**

Observé dans `apps/lines/src/` :

```text
.ts       camelCase     typesBookEvent.ts  bookEventHandlerMap.ts
                        stateApp.ts  stateLayout.ts  assets.ts  config.ts
.svelte   PascalCase    Game.svelte  Board.svelte  BoardFrame.svelte
```

Ce sont des usages dominants, avec des exceptions dans le repo lui-même
(`stateGame.svelte.ts`, ou les skeletons `W.json` / `S.json`). Ne pas les
transformer en règle universelle.

> **[CONVENTION GOGOLD]** Le code provenant de Stake, ou directement basé sur
> une structure Stake, **conserve sa convention existante**. Ne jamais renommer
> automatiquement du code Stake : la documentation officielle doit rester
> directement applicable à notre codebase.

## 13. Versioning des assets — **[CONVENTION GOGOLD]**

Le nom d'un fichier n'est **pas** un système de versioning. À proscrire dans les
assets runtime :

```text
final  final2  new  new2  latest  ok  test  v2  v3  v4

✗ boardFrameFinal2.webp        ✓ boardFrame.webp
```

**Git gère l'historique des versions.** Quand un asset est remplacé, on écrase
le fichier et on commit : l'ancienne version reste dans l'historique.

Un fichier nommé `Final2` finit toujours par être suivi d'un `Final3`.

## 14. Sources artistiques vs assets runtime — **[CONVENTION GOGOLD]**

> Les fichiers sources de production ne doivent pas être mélangés aveuglément
> avec les assets runtime chargés par la slot.

| Fichiers sources (production) | Assets runtime (chargés par le jeu) |
| --- | --- |
| `.psd`, `.aep` | images consommées par le code (WebP dans les samples) |
| fichiers de travail | `.json` (atlas, sounds) |
| images IA brutes | `.atlas` / skeletons Spine |
| masters très haute résolution | audio optimisé (mp3, ogg, m4a, ac3) |
| frames intermédiaires | atlas utilisé par le frontend |

Seuls les assets runtime vivent dans `apps/<game>/static/assets/`.

L'emplacement définitif des fichiers sources artistiques **n'est pas décidé
ici** : il sera traité avec le pipeline d'assets, dans une étape ultérieure.

Rappel : les assets binaires ne sont pas versionnés dans Git (voir `.gitignore`
et `CLAUDE.md`).

### Asset dérivé d'une illustration de référence — BITE BLOOM

`sprites/ui/charge-vine.webp` (liane du compteur de charge) n'est pas un export
du pack : le kit runtime ne livre que les deux bourgeons. La liane n'existait
que peinte dans l'illustration `meter`, bourgeons compris.

| | |
| --- | --- |
| Source | `meter.png` 1254 × 1254 servi par le site de présentation du pack (le kit n'en contient qu'un aperçu 256 px) — copie : `source-assets/bite-bloom/reference/site-meter-1254.png` |
| Découpe | bourgeons peints effacés sous chaque tige, par bande verticale : x < 420 → y ≥ 545 ; 420–740 → 525 ; 740–1010 → 565 ; > 1010 → 600 ; fondu de 16 px au-dessus de la coupe ; recadré à 1254 × 600 |
| Master | `source-assets/bite-bloom/ui/charge-vine.png` |
| Runtime | `optimise-sprite.py --width 768` → 768 × 367, 59 Ko |

Les points d'accroche des bourgeons (`CHARGE_METER.stems`) sont les bouts de
tige mesurés sur cette découpe : refaire la découpe impose de les remesurer.

### Autres assets dérivés — BITE BLOOM

Même principe que la liane : aucun dessin nouveau, seulement des transformations
mesurables d'un art du pack. Masters dans `source-assets/bite-bloom/ui/`.

| Runtime | Source | Transformation |
| --- | --- | --- |
| `sprites/ui/cell-win-frame-thick.webp` | `cell-win-frame.png` (kit) | bordure peinte étirée vers l'intérieur de 21 à 42 px (remappage radial du contour), même texture |
| `sprites/multiplier-cells/multiplier-cells.{json,webp}` | pack « Bite_Bloom_Multipliers_v8 » (`source-assets/bite-bloom/multipliers-v8/`) | **GÉNÉRÉ** par `apps/bite-bloom/rig/multiplier_cells.py` : poses fixes du pack (`static/512`) réduites à 256 — case classique et pierres colorées `mcell-back-<v>`, rebords et chiffres `mcell-front-<v>` — plus le masque (`mcell-wipe`) et la lumière (`mcell-band`) de la vague dessinée, et la lueur blanche des cases (`mcell-glow`, calquée sur la silhouette de la pierre, teintée par le jeu). Étalonnage runtime (`grade`, pack inchangé) : saturation baissée, relief renforcé sur les pierres colorées, dalle classique apaisée au centre ; il s'applique aussi aux douze montées. 2048 × 1030, 0,4 Mo. Remplace la planche v2 (archivée dans `board/runtime-multipliers-v2/`) |
| `sprites/multiplier-anim/upgrade_*.{json,webp}` | montées du pack, profil 256 (`animations/256/`) | **GÉNÉRÉ** par le même script : une planche par montée (12), une image sur deux (30 images/s, la dernière gardée), calques `-b-` et `-f-`. 2048 × 1288 (×4096 : 2048 × 1804), 0,32 à 0,56 Mo. Chargées à la demande par le jeu. Les retours à la case classique du pack ne sont pas exportés : refaits en Pixi |
| `sprites/ui/multiplier-cell-x{2,16,32,256,4096}.webp` | `static/512/cell_xNNNN.png` du pack v8 | cases complètes réduites (320 px ; 384 pour ×32) : règles du jeu, carte MULTIPLIERS du chargement (×256), emblème de la carte x32 SPINS (×32) |
| ~~`sprites/ui/ui-button-blank.webp`~~ (retiré : barre GoGold, `packages/gogold-ui`) | `spin-idle.png` (kit) | flèche effacée : disque crème rempli par diffusion depuis son bord (centre 199,8 ; 190,1 ; rayon 123 sur 384) |
| ~~`sprites/ui/badge-x32.webp`~~ (remplacé par `multiplier-cell-x32.webp`) | `multiplier-ring.webp` + police `BiteBloomVictory` | badge ×32 recomposé par `tooling/assets/multiplier-badge.py` ; archivé dans `board/runtime-before-multipliers-v2/` |
| `sprites/ui/buy-wild.webp` | case `wild` de l'atlas `symbols` | découpée telle quelle (384²) : emblème de l'offre BONUS du menu d'achat GoGold |
| `sprites/paytable/*.webp` | sprites de symboles du kit | 128 px, pour la table de gains HTML |
| ~~`spines/vorax/vorax.json`~~ (ancien rig, retiré ; le nom est repris par le Spine de 2026-10) | rig du pack `bite-bloom-motion-v2` (inchangé) | POSE DE REPOS seule retouchée, pour retrouver la gueule plus fermée de la première version (`bite-bloom-integration-v1`) : `jaw_upper` y −30, `eye_left`/`eye_right` y −14, `jaw_lower` rotation −3°. Les animations s'ajoutent à cette pose et ne changent pas |
| `sprites/ui/loading.webp` | `loading.png` du site (onglet Interface) | barre entière à ses proportions (2152 × 700 → 1400 × 455), puis ×1,5 par Real-ESRGAN (2100 × 682) ; remplace la version carrée 768 px du kit (`source-assets/bite-bloom/ui/unused/loading-kit-768.webp`) |
| ~~`sprites/ui/rules-header.webp`, `paytable-header.webp`~~ (retirés : pages d'infos dans la DA GoGold, `GoGoldInfoCard`) | gabarits `rules.png` / `paytable.png` du kit | couronne découpée en entier (pleine largeur), bas fondu en dégradé dans le papier au lieu d'une coupe nette ; schémas sous le titre effacés. Remplacent `info-header-rules` / `info-header-petals` (mal recadrés), conservés dans `source-assets/bite-bloom/ui/unused/` |
| ~~`sprites/ui/hud-rail.webp`~~ (retiré : barre GoGold, `packages/gogold-ui`) | `hud.png` du site (onglet Interface) | rail ENTIER, couronne comprise (la rogner laissait une coupe nette), VIERGE (les mots sont écrits par `RailWords` ; version peinte dans `ui/painted-text/`), agrandi par Real-ESRGAN à la définition du master (2172 × 692), WebP q92 — ne jamais repartir de `hud.png`, qui porte les mots peints ; master `source-assets/bite-bloom/ui/interface/` |
| `fonts/BiteBloomVictory.webp`, `spines/symbols/symbols.webp`, `spines/vorax/vorax-parts.webp` | atlas du pack (pages 2048² remplies à 25 %) | REPACKÉS par `tooling/assets/repack-atlas.py` : police sans réduction (1208×1784), symboles d'abord ×0,833 (régions 320 px) puis **remontés à ×1 (régions 384 px, 1168×2332, 690 Ko)** : 320 px manquaient de définition sur Retina, Vorax ×0,85 (1800×1336). Taille affichée inchangée (elle vient du squelette / de la taille de police). Originaux dans `source-assets/bite-bloom/atlas-originals/` |
| `sprites/ui/bonus-panel-blank.webp` | pack | réduit à sa taille d'affichage max (~1,5 px par unité, écran 1440p) : 1200 px. L'ancien `win-panel-blank.webp` est archivé dans `source-assets/bite-bloom/ui/runtime-before-win-celebrations/` |
| `sprites/win-celebrations/{core,bloom,wings,title-<palier>}.webp` + `wings.json` | pack « Bite Bloom — Floraison des gains » v1 (copie intégrale : `source-assets/bite-bloom/win-celebrations-v1/`) | **GÉNÉRÉ** par `apps/bite-bloom/rig/win_celebrations.py` : résidus de détourage effacés (poussières et liseré semi-transparents loin des formes, jusqu'à 36 % d'opacité : ils traçaient des contours fantômes par-dessus les ailes), couronne, floraison arrière, ailes à 75 % (1330 × 665 : jamais plus de ~720 px à l'écran ; images renommées `win-wing-left` / `-right`) et cinq titres peints, toiles entières, WebP q90 (~0,9 Mo en tout). NON repris, à la demande : effets lumineux `fx/` (halo elliptique, anneau), fond sombre ovale du montant (`amount-plate.png`), police du pack (le montant garde `BiteBloomVictory`). Poses : `src/game/winCelebration.ts` (recopie de `design.json`) |
| `spines/vorax/vorax.{json,atlas,webp}` | **livraison v5 « cou corrigé pendant la mastication »** (`source-assets/bite-bloom/vorax-spine-v5/delivered/`, LISEZ-MOI, `validation-cou.json`), sur la v4 « raccord du ventre » : tronc et cou en un seul maillage pondéré, idle continu de 6,04 s (`idle_curieux`, alias `idle`), `breathe` 4,8 s. La v5 ajoute l'os `neck_base` et le slot `neck_continuity` (attachement commun derrière les deux têtes, région `closed_head`), et porte la rotation de tête du croc (`video_rebuild`) sur l'os `head` au lieu de déformations. Atlas et page identiques à la v4. Slot `neck_bridge` conservé sans attachement : ne pas le réactiver ; garder `neck_continuity` derrière les têtes | JSON allégé par `apps/bite-bloom/rig/vorax.py` (maillages du setup intacts ; clés interpolables retirées, déformations compactées) : 3,1 → 1,3 Mo (224 Ko gzip), écart ≤ 0,09 unité (< 0,2 px en 4K) mesuré sur les 4 animations à 120 i/s avec `spine-core`, aucun triangle retourné. Page 2048 de la v4 réencodée WebP q90 (2,2 → 0,52 Mo, ~38 dB, alpha identique). Le jeu joue `idle` en boucle au repos et `video_rebuild` sur certains gains (`VoraxDirector`). ~16 Mio décodés. Chargé hors téléphone uniquement. Runtimes précédents archivés dans `vorax-spine-v4/runtime-before-v4/` (v3) et `vorax-spine-v5/runtime-before-v5/` (v4) |
| `fonts/montserrat-{latin,latin-ext,cyrillic,vietnamese}-wght-normal.woff2` | `@fontsource-variable/montserrat` 5.3.0 (OFL 1.1, archive dans `source-assets/bite-bloom/fonts/`) | police de l'UI Stake, enregistrée sous le nom `proxima-nova` par `src/game/fonts.ts` (Proxima Nova est commerciale, chargée avant depuis Typekit). Variable : toutes les graisses par fichier ; `unicode-range` → seul l'alphabet affiché est téléchargé (latin 38 Ko). Licence : `fonts/OFL-Montserrat.txt` |
| `fonts/BiteBloomVictory.fnt` | police du pack | + 1 266 paires de crénage chiffre ↔ lettre / ponctuation (`tooling/assets/kern-bitmap-font.py`) : les chiffres à chasse fixe laissaient un trou avant la ponctuation (« x2 , »). Paires chiffre-chiffre intactes (compteurs). À relancer après tout repack |
| `spines/charge-flower/charge-flower.{json,atlas,webp}` | rig « Floraison v5 » (`source-assets/bite-bloom/charge-flower-v5/delivered/`) : 7 PNG, `rig.json`, `parts.json`, `open-60fps.json` (145 poses, 2,4 s) et lecteur SVG de référence — format MAISON, pas un projet Spine | **GÉNÉRÉ** par `apps/bite-bloom/rig/charge_flower.py`, traduction exacte en Spine 4.2 : un os par pièce (repère SVG Y bas → Spine Y haut ; le `skewX` du lecteur devient `shearY` + `scaleY`), origine à la pointe de la couronne (point d'accroche à la tige). Animations `closed`, `open` (poses livrées), `open_idle` (balancement du lecteur, 0,35°, boucle de 8,98 s), `close` (ouverture rejouée à l'envers, 0,5 s) ; clés allégées (`simplify`). Page refaite depuis les PNG sources ×0,4 (l'atlas livré, 2048² à ×0,75, pesait 16 Mio décodés pour une fleur de ~200 px) : 587 × 1104, 2,5 Mio, 122 Ko ; JSON 29 Ko. Remplace le fondu `bud-closed` → `bud-open` de `ChargeMeter` (`bud-closed.webp` reste pour les règles HTML, `bud-open.webp` pour les astuces et l'écran de chargement) |
| `spines/logo/logo.{json,atlas,webp}` | Spine 4.2 livré (`source-assets/bite-bloom/logo-spine-v1/delivered/`) | animation `bloom` (16 s) : douze pétales et feuilles qui oscillent, reflet additif découpé aux lettres. **Piste du reflet remplacée par Gogold** (`apps/bite-bloom/rig/logo_sheen.py`, qui écrit le JSON runtime) : livrée, elle traversait en 12 s sur une course deux fois plus large que le mot ; désormais 1,1 s d'un bord à l'autre des lettres, deux fois par boucle. Page 2048² rognée à sa partie utile (1971 × 1056, WebP q90, 0,2 Mo), Dessin 800 × 506 centré sur l'origine, toile 960 × 620 : `GAME_LOGO.canvasRatio`. Écran de chargement et colonne de gauche. Remplace `sprites/ui/logo.webp` (image fixe, archivée dans `ui/runtime-before-logo-spine/`) |

| `spines/symbols/symbols.json`, `spines/vorax/vorax.json` | exports Spine | nombres arrondis à 4 décimales, JSON compact : 1,75 Mo → 0,42 Mo et 1,07 Mo → 0,28 Mo (parsing plus rapide sur mobile). Originaux dans `atlas-originals/` |
| ~~`sprites/background/bonus-world.webp`~~ (remplacé par le décor de nuit Spine) | `bonus-world.jpg` | JPEG → WebP q88 : 507 → 239 Ko |
| ~~`stake-engine-loader.webp`~~ (retiré) | `stake-engine-loader.gif` du sample | Le chargeur « Powered By Stake engine » est interdit par les règles d'approbation Engine (#275) : `LoaderStakeEngine` n'est plus monté. Fichiers archivés dans `source-assets/bite-bloom/ui/` |

`repack-atlas.py` couvre les deux formats que le preset TexturePacker validé
(`pixijs4`) ne produit pas : atlas Spine et police bitmap BMFont. Les feuilles
PixiJS restent faites avec TexturePacker.
| `sprites/ui/super-wild.webp` | `guaranteed-wild.png` du site Bite Bloom (le site n'a pas de visuel « Super Wild ») | 384 px ; master `source-assets/bite-bloom/symbols/super-wild-guaranteed-wild-1254.png` |
| `spines/symbols/symbols.json` | `apps/bite-bloom/rig/symbols.base.json` (export du pack, arrondi) | **GÉNÉRÉ** par `tooling/assets/rig-spine-mesh.py` depuis la spec `apps/bite-bloom/rig/symbol_motion.py` : maillage refait en grille 19 × 19, 3 à 4 os par symbole à ses articulations dessinées, poids par masques doux ; ajoute `idle_/win_/land_/clear_<skin>` pour les 9 symboles joués. Aucune image redessinée ni découpée, atlas inchangé. 0,42 → 0,66 Mo (103 Ko gzip). Ne jamais éditer le fichier généré : modifier la spec et relancer (commande en tête de `symbol_motion.py`) |

### Décors animés jour / nuit (Spine) et cadre du plateau — BITE BLOOM

Livraison Spine 4.2 de l'artiste (v5, « Décors, corbeau et ver ») : on prend
la SCÈNE COMPLÈTE de chaque ambiance — la peinture (région `landscape`), le
nuage détouré qui traverse le ciel (36 s), les feuilles animées, le corbeau
(vues et clignements) et le ver qui sort des failles, avec ses pierres et sa
feuille de premier plan ; la nuit ajoute étoiles scintillantes et pollen. La
livraison propose aussi décor, corbeau et ver séparés : non retenus, la scène
garde l'ordre de dessin de l'artiste (feuilles devant le corbeau, pierres
devant le ver) sans rien replacer. Jour = jeu de base, nuit = Bonus (fondu
croisé `FadeContainer`). Le cadre du plateau est une image FIXE (page du
Spine aux plantes carnivores, sans animation).

| Runtime | Source | Traitement |
| --- | --- | --- |
| `spines/world/world-{day,night}.{json,atlas,webp}` | `source-assets/bite-bloom/spine-world-v5/delivered/04_Scene_Complete_{Jour,Nuit}/` | **GÉNÉRÉ** par `apps/bite-bloom/rig/world.py v5 <realesrgan.exe>`. Un squelette par ambiance (la nuit a ses étoiles). Animation livrée `loop` (36 s) SCINDÉE en `sky` (le nuage, 36 s), `life` (corbeau, feuilles, étoiles, pollen : 12 s) et `worm` (le ver, 48 s), jouées ensemble (`WORLD_TRACKS`). **Ver RETIRÉ le 2026-11-23 à la demande** (`drop_worm` : piste `worm` supprimée, pièces du ver sans attachement ; pierres et feuille de la faille conservées) — le paragraphe sur sa retouche ci-après ne s'applique plus : la livraison recopiait trois fois le cycle de 12 s pour suivre le nuage ; le script vérifie la répétition, timeline par timeline, avant de n'en garder qu'un. **Ver retouché par Gogold** (demande : trop fréquent, trop rapide) : un passage toutes les 48 s au lieu de 12, reptation sur la pierre plate ralentie ×2 avec entrée et sortie en douceur ; sortie de la faille et descente à vitesse livrée, clignement intact. Clés retirées quand l'interpolation de leurs voisines les restitue à moins de 0,05 unité ou degré (le ver était échantillonné à 60 images/s, les feuilles en courbes presque droites) ; écart mesuré < 0,07 arrondi compris. JSON 4,7 / 5,6 Mo → 0,47 / 0,57 Mo (`time` et `uvs` à 6 décimales, le reste à 3). Régions ×1,5 une à une (Real-ESRGAN, `upscale_page` de `prepare-spine.py`) et rangées sur la plus petite page (ligne d'horizon, la page livrée était à moitié vide) : 3667 × 1423 / 3664 × 1426, WebP q92 0,71 / 0,89 Mo, ~20 Mo décodés chacune |
| `sprites/background/world-{day,night}-card.webp` | région `landscape` de la page ×1,5 (même script) | vignettes 1000 px des cartes du menu d'achat |
| `sprites/board/board-frame.webp` | page du Spine `source-assets/bite-bloom/board/frame-spine-v1/delivered/` | le cadre aux plantes carnivores est affiché FIXE, sans son animation (`fixed_frame_idle`) : le Spine n'avait qu'un maillage sur toute la toile, sa page ×1,5 (1254 → 1881²) suffit, ramenée à 1600² (0,4 Mo, 9,8 Mo décodés contre 13,5 : couvre encore un écran Retina). Runtime Spine complet archivé dans `board/runtime-frame-spine-v1/` |

**Cadre BIOLUMINESCENT (2026-11-27)** — remplace le cadre aux plantes carnivores
(archivé dans `source-assets/bite-bloom/board/frame-bioluminescent-v1/runtime-before/`).

| Runtime | Source | Traitement |
| --- | --- | --- |
| `sprites/board/board-frame.webp` (cadre éteint), `board-rim.webp` (liseré), `board-halo.webp`, `board-lamps.{json,webp}` (huit capsules) | livraison « Bite_Bloom_Board_Bioluminescent » (`source-assets/bite-bloom/board/frame-bioluminescent-v1/delivered/` : `board.json`, `board-lights.mjs`, `INTEGRATION.md`, aperçu HTML) | **GÉNÉRÉ** par `apps/bite-bloom/rig/board_bioluminescent.py` : cadre et liseré AMINCIS ×0,5 à la demande (tout ce qui est hors de l'ouverture est ramené vers elle : bandes comprimées dans leur épaisseur, coins réduits uniformément, capsules des milieux recollées réduites uniformément avec un raccord fondu — rien n'est redessiné), halo et atlas en WebP sans perte, feuille PixiJS `lamp-<id>` pour l'atlas. Toile amincie 1076, ouverture 898 : `BOARD_FRAME` vaut 1076/898 dans tous les layouts ; capsules et halos réduits de moitié (`BOARD_LIGHTS`). Lumières : `BoardLights.svelte`, courbes recopiées dans `src/game/boardLights.ts`, positions dans `BOARD_LIGHTS` ; fusion additive (le mode Écran du document demanderait les modes avancés de PIXI) |

Cadre aux lianes tressées sans plantes carnivores (essayé puis écarté) :
`source-assets/bite-bloom/board/frame-static-v2/`.

Versions ×1,5 intermédiaires : dossiers `x1.5/` à côté des livraisons
(v5 : `split/`, l'animation scindée avant agrandissement). Décors v4 (douze
pointes de plantes, `ambient_loop` 20 s, squelette commun) :
`source-assets/bite-bloom/spine-world-v4/` et
`backgrounds/runtime-spine-world-v4/` ; v3 : `source-assets/bite-bloom/spine-world-v3/` et
`backgrounds/runtime-spine-world-v3/` ; v2 (vingt feuilles rigides, nuage) : `source-assets/bite-bloom/spine-world-v2/` et
`backgrounds/runtime-spine-world-v2/` ; v1 (maillage plein écran) :
`source-assets/bite-bloom/backgrounds/runtime-spine-world-v1/` ;
anciens décors en couches et ancien cadre fixe :
`source-assets/bite-bloom/backgrounds/runtime-before-spine-worlds/`.

Repère inchangé : le décor se dessine en pixels de la peinture d'origine
(`BACKGROUND_ART` 1672 × 941, squelette de même taille) ; le cadre garde son
ouverture autour de la grille (`BOARD_FRAME`).

⚠️ **Coordonnées de texture : ne jamais les arrondir.** `merge-spine-packs.py`
arrondissait tout le JSON à 2 décimales, `uvs` compris : sur une page de 2508 px,
0,01 d'UV vaut 25 px, d'où un décor, un cadre et un Vorax en gros blocs
pixelisés. Les clés `time` et `uvs` gardent désormais 6 décimales
(`PRECISE_KEYS`) ; les trois packs ont été régénérés. Contrôle : comparer une
capture en jeu à la page de texture au même grossissement.

Coût mesuré de la v1 (rendu logiciel, sans GPU) : 3,8 ms de rendu par image
avec les maillages contre 1,6 ms sans. Depuis la v2, plus de maillage de décor :
ce surcoût disparaît ; reste celui du cadre.

### Musique composée — BITE BLOOM

Les musiques et jingles de la banque sont **composés** par
`tooling/audio/compose_bite_bloom.py` : partition écrite en code (un thème en
fa majeur décliné en Base / Bonus / Super Bonus et en jingles), rendue par
FluidSynth avec la banque General MIDI GeneralUser GS.

```powershell
python tooling/audio/compose_bite_bloom.py --fluidsynth <fluidsynth.exe> `
    --soundfont <GeneralUser-GS.sf2> --out source-assets/bite-bloom/audio/composed
```

FluidSynth et la banque ne sont pas des dépendances du dépôt (passés en
argument). Licence GeneralUser GS v2.0 : usage libre pour la création musicale,
commerciale comprise ; l'auteur signale ne pas pouvoir garantir l'origine de
chaque échantillon. Boucles sans couture (rendu ×3, passage central conservé,
coupe sur le tempo MIDI réel) ; niveaux RMS alignés sur les morceaux remplacés.

### Sons composés ajoutés — BITE BLOOM

`win_rollup` (boucle du compteur de gain : doubles croches de glockenspiel et
marimba sur l'arpège de fa majeur, 150 BPM) et `bud_bloom_1` à `_4` (carillon
d'éclosion des bourgeons, une quarte plus haut à chaque charge) sont écrits dans
`compose_bite_bloom.py` — créations originales, aucun échantillon de jeu tiers.

### Banque audio — BITE BLOOM

Encodage : Vorbis q3 (~112 kb/s) et MP3 96 kb/s — défauts de
`build-audio-sprite.py`, choisis pour le poids mobile (Safari / iPhone charge le
MP3). Objectif Gogold, pas une exigence Stake.

`static/assets/audio/sounds.{json,ogg,mp3}` est construite à partir des effets
WAV du site de présentation Bite Bloom (28 effets et leurs prises) et des
musiques composées (voir ci-dessus) :

```text
source-assets/bite-bloom/audio/bite-bloom-site/   WAV + manifests du site (non versionné)
apps/bite-bloom/audio-sprite.json                 description : nom de jeu, fichier, boucle, volume
tooling/assets/build-audio-sprite.py                 WAV → sounds.ogg + sounds.mp3 + sounds.json
```

`ffmpeg` (libvorbis + libmp3lame) n'est pas une dépendance du dépôt : il est
passé à l'outil par `--ffmpeg`. Les volumes reprennent ceux du lecteur du site
(musique 0,45, effets 0,35 à 0,65) ; le site n'en fournit pas par fichier.

### Banque audio — EYE SEE YOU

Sons générés sur ElevenLabs (Sound Effects et Music) d'après les briefs
`source-assets/eye-see-you/audio-brief-v1.md` (bruitages) et
`audio-brief-music-v1.md` (musique : ré mineur, 96 BPM, boucles en mesures
entières). Chaîne :

```text
source-assets/eye-see-you/audio-v1/{sfx,music}/<nom>_1.mp3   prises livrées
apps/eye-see-you/scripts/process-audio.py                    → audio-v1/processed/<cue>.wav
apps/eye-see-you/audio-sprite.json                           description de la banque
tooling/assets/build-audio-sprite.py                         → static/assets/audio/sounds.{json,ogg,mp3}
```

Piège ElevenLabs : une prise générée avec l'option de boucle commence au
milieu du son (queue au début, attaque au milieu) ; sa fin raccorde exactement
à son début. Le signe : enveloppe qui décroît dès le premier échantillon, creux,
puis attaque. `process-audio.py` la remet en ordre par rotation, sans perte
(`rotate`). Pour un son ponctuel, générer sans l'option de boucle.

`process-audio.py` rogne les silences, égalise les niveaux (RMS de la fenêtre
de 100 ms la plus forte, crête plafonnée à −1 dBFS par un limiteur), dérive
des variantes par transposition (4 rangs d'allumage des follets, 4 paliers de
gros gain, d'une prise chacun), raccorde les boucles, et coupe les musiques au
nombre exact de mesures. Les niveaux de la banque sont donc déjà égalisés :
dans `audio-sprite.json`, `volume` ne règle que l'équilibre musique / effets.
Le mixage par situation (bait, gros gain) est dans `AUDIO_MIX`
(`src/game/constants.ts`).

Construite avec un ffmpeg complet (libvorbis + libmp3lame), installé par
`scoop install ffmpeg` sur le poste de travail.

### Symboles et plateau — EYE SEE YOU

Livraisons Spine 4.2 (`pma: false`, sans contrainte) archivées dans
`source-assets/eye-see-you/symbols/` et `board/`. Tout le runtime est **GÉNÉRÉ**
par `apps/eye-see-you/scripts/prepare-symbols.py`, qui renomme chaque pack
d'après son identifiant Math puis appelle `tooling/assets/prepare-spine.py`.

| Runtime | Source | Traitement |
| --- | --- | --- |
| `spines/symbols/{h1..h4,l1..l4}/<id>.{json,atlas,webp}` (`w` et `s` : voir « DA v2, lot 1 » ci-dessous) | « Alchimie nocturne » Highs et Lows (un geste par symbole, 2,4 à 2,7 s) | Symboles peints dans une case de 1024 unités affichée sur 120 : pages ×0,3125 (2048 × 1024 → 640 × 320, ~2,7 px par unité du jeu), WebP q90, 22 à 44 Ko chacune. Sommets des déformations arrondis au dixième d'unité (invisible : 0,03 px) : JSON 4,6 → 3,1 Mo, 581 Ko compressés |
| `sprites/symbols/<id>.webp` | master statique 1024 de chaque livraison | 320 px : pose fixe pendant le défilement et l'arrêt (pattern d'`apps/lines`) |
| `sprites/symbols/<id>-glow.webp` | même master | lueur de gain : silhouette élargie et floutée, dans la couleur dominante du symbole éclaircie ; 384 px pour 1,5 case, ~7 Ko |
| `sprites/paytable/<ID>.webp` | même master | 128 px, vignettes de la table de gains |
| `spines/board/plateau.{json,atlas,webp}` | `EYE_SEE_YOU_Plateau` (cadre laiton, `idle` 10 s, toile 680 × 648, ouverture 600 × 600) | page gardée à l'échelle 1 (déjà 2 px par unité), WebP ; fond de grille (slot `grille`, livré opaque) à 84 % par le jeu |

Repos `idle` **AJOUTÉ** par le script à chaque Spine (le pack ne livre que le
geste) : respiration lente (3,2 à 4,5 s selon le symbole) vers la pose la plus
marquée du geste, à 30 % de son amplitude — os ET déformations de maillage —,
lueurs à 40 %, gonflement de 3 % de tout le symbole ; le Grimoire, livré sans
mouvement, s'incline aussi de 1,5°. Aucun changement d'image. Le repos de chaque
canal est la PREMIÈRE IMAGE DU GESTE, pas la pose de base du squelette : le
chaudron a son couvercle levé dans sa pose de base (c'est le geste qui le tient
fermé). Les lueurs partent de la pose de base, éteintes. À t = 0, `idle`
raccorde ainsi à l'image fixe des rouleaux pour les dix symboles.

Côté jeu : `SYMBOL_ART` (`src/game/constants.ts`) relie identifiant, Spine,
geste, échelle et nom. Au repos, `idle` est calé sur l'instant où la case s'est
posée (`symbolIdle.ts`, `SymbolIdleSync.svelte`), recalé à chaque image :
l'instance recréée au gain reprend la même pose. Au gain, le geste livré joue
UNE fois sur la piste 1, monté en 120 ms par-dessus le repos, accéléré en turbo
(`stateBetDerived.timeScale`, comme `apps/lines`) ; le plateau attend sa fin
(2,4 à 2,7 s). Mise en avant du gain, à la demande : zoom ×1,22 avec léger
dépassement, lueur de la silhouette derrière le symbole (fusion additive),
symboles non gagnants assombris à 40 % le temps des gains (`Board.svelte`).
Les lows sont affichés à 55 % (`LOW_SYMBOL_SCALE` ; 88 puis 72 % jugés encore trop gros)
pour que la hiérarchie lows / highs se lise d'un coup d'œil.

### DA v2, lot 1 — EYE SEE YOU (Wild, Scatter, cellFx, polices)

Source : `source-assets/eye-see-you/delivery-v2/` (LECTURE SEULE ; `07`,
`parts/`, `masters/`, `images/` ne partent jamais au runtime). Runtime
reproductible : `prepare-symbols.py` (Spines) et `prepare-fonts.py` (polices),
dans `apps/eye-see-you/scripts/`. Déclarés dans `src/game/assets.ts`
(`runtimeUrl`).

| Runtime | Source delivery-v2 | Traitement | Joué par |
| --- | --- | --- | --- |
| `spines/symbols/w/w.{json,atlas}` + 3 pages `.webp` | `03 - Symboles/WILD - Médaillon (spawn et incrust)` (`Wild_Medaillon`) | pages ×0,3125 (≈ 2,7 px / unité du jeu), WebP ; atlas MULTI-PAGES (noms livrés gardés) ; slot `multiplierSlot` AJOUTÉ par le script sur l'os livré du même nom ; `idle` dérivé de `loop` | `Symbol.svelte` via `SpineSequence` : `spawn` (0,7 s, impact Braise) → `idle` ; `incrust` (0,8 s, mix 0,08) → `idleIncrust` (2,4 s, horloge commune) ; `revive` (0,9 s, mix 0,06) ; `release` (0,6 s, mix 0,08, case vide après `releaseDone`). Events lus : `wildSeated`, `reviveBadge`, `releaseBadge`, `releaseDone` |
| `spines/symbols/s/s.{json,atlas}` + 2 pages | `FS - Grimoire Scatter (repos fixe)` (`Scatter_FS_Grimoire`) | idem | `Symbol.svelte` : `land` (0,4 s) à l'arrêt, `anticipation` en boucle tant que le book anticipe (`reelState.anticipating`), `trigger` (1,2 s) au gain Scatter / `freeSpinTrigger`. Slot `triggerLight` : RVB seul (`SpineSlotTint`), d'après `irisNotchOn` de `palette/eyeAndHaloTones.json` (`SCATTER_TRIGGER_LIGHT`) |
| `spines/cellFx/cellFx.{json,atlas,webp}` | `05 - Gains, pouvoirs et VFX/Cases - Multiplicateurs et pouvoirs` | page ×0,3125, 640 × 320 | `CellFx.svelte` : skins `scission` (`cut` 0,4 s → `idle`, entre les deux copies), `seal` (`land` → `idle`, case marquée), `chevron` (`lightOn` → `idle`, rouleaux 4 et 3 de la ligne marquée), `multiplierBadge` (`land` → `idle<Chaleur>`) sur le slot `multiplierSlot` du Wild |
| `fonts/winFont.{fnt,webp}` | `06 - Polices et chiffres/winFont` (glyphes 256 px) | BMFont texte, glyphes ×0,5 (page 1024 × 1231), avances et espace de la notice | `WinAmount.svelte` (`GlyphText`, `BitmapText` Pixi) |
| `fonts/badgeDigits{Ember,Flame,Incandescent}.fnt` + `fonts/badgeDigits.webp` | `06 - Polices et chiffres/badgeDigits/{ember,flame,incandescent}` | glyphes ×0,25, une page partagée 512 × 183 | chiffres `×N` du badge (`Symbol.svelte`) |

Décisions :

- **Densité des polices** : la notice prévoit des glyphes 256 px filtrés
  linéairement ; réduits ×10 par le GPU sans mipmaps, ils crénelaient. Ils sont
  pré-réduits (Lanczos) à leur taille d'affichage ×2 environ.
- **Chaleur du badge** (`BADGE_HEAT_MIN`, `constants.ts`) : Flame dès ×8,
  Incandescent dès ×20 — ordre de la DA (×2–5 braise, ×8–15 flamme, ×20–50
  incandescent) et `heatForMultiplier` de `playCellFx.mjs` livré.
- **Glyphes manquants** (`! · → / :`, minuscules, certaines devises) :
  `fontCovers` bascule le texte entier sur le rendu `Text` existant.
- **Wilds incrustés fixes** pendant la rotation des free spins :
  `stateGame.pinnedWilds` + `PinnedWilds.svelte` (pattern `PinnedWild` de
  BITE BLOOM, en liste) ; les Wilds incrustés des rouleaux sont masqués
  pendant ce temps (`ReelSymbol.svelte`).
- **Scission** : le symbole est rendu DEUX fois (`SPLIT_SCALE` 0,62,
  `SPLIT_OFFSET` 0,24), les copies s'écartent pendant `cut`. Un Wild coupé
  porte deux badges : la Math compte la case deux fois, même multiplicateur.
- `IncrustFx.svelte` et la lueur corail de `Symbol.svelte` sont retirés,
  remplacés par les clips livrés.
- `tooling/assets/prepare-spine.py` accepte désormais un atlas multi-pages
  (hors `--upscale`, qui refuse plus d'une page).

### DA v2, lot 4 — EYE SEE YOU (yeux P1–P3)

Source : `delivery-v2/01 - Scène et yeux/` (LECTURE SEULE) et le rig local
archivé `source-assets/eye-see-you/animations/EYE_SEE_YOU_Impact_V2_Runtime/assets/scene/`.
Runtime **GÉNÉRÉ** par `apps/eye-see-you/scripts/prepare-eyes.mjs` (Node) :
noyau P1 vérifié identique au rig local, clips P1 ajoutés, puis
`mergeEyeRig` / `mergeEyeAtlas` / `mergeStareClips` de la livraison, importés
tels quels. Le rig obtenu est identique au rig complet livré (os, slots, skins,
clips).

| Runtime | Traitement | Joué par |
| --- | --- | --- |
| `spines/scene/yeux.json` (2,1 Mo, ~220 Ko gzip) | rig local + `blink`, `widen`, `dilate`, `stareCamera`, `eclipse`, `lookColumn3..5` (P1), `irisNotch1..3`, `irisReset`, `ascend` (P2), `stareOpen/Hold/CloseSlow/CloseSnap` (P3) ; slot de contrôle `fond_bonus` (sans attachement) AJOUTÉ avant `fond_eclipse` : son alpha est le poids de la palette Graphite | contrôleurs livrés `src/game/scene/controller/folletsPhase{One,Two,Three}.mjs`, qui enveloppent le contrôleur existant (`SceneDirector.svelte`) |
| `spines/scene/irisNotches.webp`, `eclipseEyes.webp` + leurs blocs dans `scene.atlas` | pages livrées gardées à l'échelle 1 (`prepare-spine.py --scale 1`) : peintes au double du repère de la scène, comme `yeux-follets-0N` | idem |

Côté jeu (`bookEventHandlerMap.ts`, `SceneDirector.svelte`, `BaitDirector.svelte`) :
`notch(n)` sur `eyeMeter`, `notch(n, {instant:true})` à la reprise et au
déclenchement, `react('ascend')` sur `tierUp`, `setEclipse` au palier Éclipse,
Graphite (`fond_bonus`, fondu 0,6 s) pendant les free spins, `stare('open')`
puis `closeSlow` / `closeSnap` puis `clear` pour FACE-À-FACE, `widen` sur un
gros gain, `blink` déjà porté par l'`idle` livré. Bait d'anticipation :
`widen` → `dilate` → `lookColumn<n>` (voir `docs/FRONTEND.md`).

Décisions :

- **`dilate` appliqué en ADDITIF par le jeu** (MixBlend add, temps et poids
  pilotés) : `react('dilate')` remplacerait le `look` sur la même piste P1.
- **`look` n'existe que pour les colonnes 3 à 5** : c'est ce que livre la P1, et
  l'anticipation Math ne commence jamais avant la colonne 3.
- **Deux correctifs GOGOLD dans les modules livrés de la scène**
  (`src/game/scene/README.md`) : `fond-pixi.mjs` accepte un lecteur de palette
  en 4e paramètre (celui de la P2, Graphite comprise) ; `follets.mjs` expose
  `still(amount)` (follets figés pendant le bait). Les modules `controller/` et
  `palette/` sont copiés sans modification.
- `tsconfig.json` exclut `src/game/scene/**/*.mjs` (modules livrés, JS non typé) ;
  leurs types sont déclarés dans les `.d.mts` voisins.

### DA v2, lot 5 — EYE SEE YOU (panneaux, logo)

Source : `delivery-v2/04 - Bonus et fumée/` et `05 - Gains, pouvoirs et VFX/`
(LECTURE SEULE). Runtime **GÉNÉRÉ** par `apps/eye-see-you/scripts/prepare-panels.py`
(`python -I scripts/prepare-panels.py [pack…]`), dans
`static/assets/spines/<pack>/`. Les panneaux sont livrés VIERGES : tout texte
est composé par le jeu en `winFont` (`GlyphText`, repli `Text` via
`fontCovers`), sur les slots vides prévus par chaque notice
(`*Layout.json`, `INTEGRATION.md`), réduit à la boîte de la notice.

| Runtime | Traitement | Joué par |
| --- | --- | --- |
| `winTiers` (1,9 Mo) | pages livrées trop peu définies (~0,36 px / unité) : `body` recoupé dans le master de chaque skin (1 px / unité), `materialLight` agrandi | `WinTierOverlay` |
| `equationCartouche` (125 Ko) | idem (0,43 px / unité) | `WinEquation` |
| `powerEmblem` (720 Ko), `bonusIntroPanel`, `bonusOutroPanel`, `tierBanner`, `modeBanner` (17 à 172 Ko) | pages livrées, réduites ×0,5 à ×1 selon l'affichage | `PowerAnnounce`, `BonusIntro`, `BonusOutro`, `TierBanner`, `FaceAFaceBanner` et `FreeSpinsCounter` (`modeBanner`) |
| `sprites/transition/smoke{Wide,Tall}.{json,webp}` (~660 Ko chacune, 14 Mio décodés) | fumée de `04/Transition - Fumée fixe et Grimoire animé` repackée en une page par format (`scripts/prepare-transition.py`, preset TexturePacker) ; couleur ramenée à un gris lissé sans perte (la page livrée montrait ses blocs de compression à l'écran), opacité livrée intacte | `BonusTransition` |
| `sprites/logo/logo.webp` (120 Ko) | `source-assets/eye-see-you/logo/`, rogné à l'encre, 720 px de large (`scripts/prepare-logo.py`) | `LoadingScreen` ; `Background` en portrait, entre les yeux |

Décisions :

- **Chargement** : les panneaux sont `preload: false`, chargés pendant l'écran
  de chargement (barre de progression) ; le logo et la scène sont chargés
  avant lui.
- **Fondu des textes** : spine-pixi donne à l'objet d'un slot l'opacité de CE
  slot, que les clips livrés ne clé pas. `SpineSlotFollowAlpha` recopie celle
  du corps du panneau sur les slots de texte.
- **`tierBanner`** : à l'événement livré `tierSwitch`, skin du palier suivant
  sans remise en pose de setup (notice) ; `SpineSequence` passe le squelette à
  `onevent`.
- **HUD des free spins livré (`freeSpinsHud`) : retiré.** Il répétait la
  barre (gain du bonus), la scène (palier, crans des iris) et la grille (Wilds
  incrustés), et imposait une bande qui réduisait le plateau. Seule info
  permanente gardée : les spins restants (`FreeSpinsCounter`), sur la plaque
  `modeBanner` du FACE-À-FACE, au même endroit (jamais en même temps). Source
  conservée dans `source-assets/eye-see-you/delivery-v2/`, hors runtime.
- **Textes du grimoire et de la bannière de palier** : lignes courtes
  MAJUSCULES en `winFont` (`BONUS_TIERS.powers`, `incrustRule`), pas de texte
  système sur une page peinte.
- **Fumée de transition** : teintée par le jeu, violette en base et gris chaud
  de la palette Graphite en bonus ; couverture 0,85 s, dissipation 0,95 s
  (livrée à 2,7 s et 1,8 s, jugé trop lent), en turbo ×2. Hors de la liste du SDK
  (`smokeSheets`, `assets.ts`) : seule la planche de l'orientation est chargée,
  une fois le jeu affiché, et n'occupe la carte graphique que pendant l'effet.
- **Non intégrés** : le grimoire animé du même dossier (il double
  `bonusIntroPanel`, sans ses slots de texte ni ses trois paliers) ; images des
  offres du menu d'achat (non livrées).

## 15. Dimensions d'export — **[CONVENTION GOGOLD]**

**Aucune dimension d'export n'est fixée à ce stade.** Cette décision dépendra du
frontend Stake réellement intégré, du sample utilisé, des spritesheets, de
TexturePacker, des performances, du poids final du frontend et du responsive.

Seule règle posée aujourd'hui :

> **MASTER ASSET ≠ RUNTIME ASSET**

Un master artistique peut avoir une résolution beaucoup plus élevée que la
version utilisée par le jeu. Produire en haute résolution est une bonne
pratique ; livrer la haute résolution au joueur ne l'est pas.

## 16. Checklist avant d'ajouter un asset

- [ ] Le nom est en camelCase, sans espace ni accent. *(Gogold)*
- [ ] Le nom décrit ce que l'asset est ou fait, pas son historique. *(Gogold)*
- [ ] Aucun `final`, `new`, `v2`, `test`, `ok` dans le nom. *(Gogold)*
- [ ] S'il s'agit d'un symbole : l'**ID math** est conservé exactement, et le
      mapping ID → fichier est déclaré dans `assets.ts`. *(Contrat)*
- [ ] L'asset est dans `audio/`, `fonts/`, `spines/` ou `sprites/`. *(Pattern)*
- [ ] Pour une spritesheet ou un spine : le dossier et les fichiers partagent le
      même nom de base. *(Pattern)*
- [ ] C'est un asset runtime, pas un fichier source de production. *(Gogold)*
- [ ] Le format est bien celui réellement importé par le code. *(Pattern)*
- [ ] Stake ne fournit pas déjà cet asset ou cette solution. *(Gogold)*

## Ce que ce document ne fait PAS

Il ne crée aucun asset, aucune arborescence de jeu, aucun pipeline, aucun preset
TexturePacker, aucun événement et aucun code. Il ne fixe pas les dimensions
d'export ni l'emplacement des sources artistiques.

Il n'invente aucune obligation Stake : tout ce qui n'est pas marqué
**[CONTRAT STAKE]** est une observation ou une décision Gogold, révisable.

Il définit les règles ; leur mise en œuvre viendra avec l'intégration du Web SDK
Stake Engine.

## Remontée de définition (Real-ESRGAN) — **[CONVENTION GOGOLD]**

Mesure faite : le décor couvre tout l'écran mais n'était livré qu'en 1672 px
(étiré ×1,15 en 1080p, ×1,5 en 1440p, ×1,8 sur Retina), et aucun master plus
grand n'existe. Les visuels sans master plus défini ont donc été agrandis par
[Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) `realesrgan-ncnn-vulkan`
v0.2.5.0 (outil hors dépôt, rien à l'exécution), modèle **`realesrgan-x4plus`**
(général) : le modèle « anime » lissait le grain peint des rochers. Rendu ×4
puis réduit en Lanczos à la cible.

| Runtime | Avant → après | Master conservé |
| --- | --- | --- |
| `spines/world/world-{day,night}.webp` (pages des décors Spine, voir « Décors animés jour / nuit ») | régions **×1,5** une à une, page neuve (peinture 1672 × 941 → 2508 × 1412) | page livrée : `source-assets/bite-bloom/spine-world-v5/split/` |
| `spines/board-frame/board-frame.webp` | 1254 → **1881** | `source-assets/bite-bloom/board/frame-spine-v1/x1.5/` |
| ~~`background/world/*`, `background/bonus-world.webp`, `ui/frame.webp`~~ (remplacés par les Spines) | ×1,5 | `source-assets/bite-bloom/backgrounds/upscaled-x1.5/`, `board/frame-1536-esrgan.png` |
| ~~`ui/hud-rail.webp`~~ (retiré : barre GoGold, `packages/gogold-ui`) | 1600 → 2172, depuis le rail VIERGE | `source-assets/bite-bloom/ui/hud-rail-blank-2172-esrgan.png` |
| `ui/loading.webp`, `loading-card.webp`, `loading-prompt.webp` | ×1,5 depuis le runtime (les masters ne correspondent plus aux retouches) | anciens runtimes : `source-assets/bite-bloom/ui/runtime-before-upscale/` |

×1,5 et non ×2 : deux décors pleine taille en ×2 pèseraient environ 64 Mo de
mémoire graphique décodée, contre environ 37 Mo ici (deux pages 3057 × 1510).

**Le repère ne change pas.** Le décor se dessine toujours en pixels de la
peinture d'origine (`BACKGROUND_ART` 1672 × 941) : un Spine agrandi garde son
squelette, seul l'atlas déclare la page plus grande
(`tooling/assets/upscale-spine-page.py` : tailles et positions de l'atlas ×
facteur, UV inchangés). Un agrandissement futur ne
demande que de remplacer les fichiers.

Coût : ≈ +1,1 Mo au total (runtime 14,2 Mo).

## Planches de particules — retirées

`sprites/fx/{glints,poof}` et les pétales découpés ont été retirés du runtime
à la demande (archivés dans `source-assets/bite-bloom/fx/`). `sprites/fx/petals`
est revenue à sa version VECTORIELLE d'origine (identique au commit 7f8df4c).

## Transition d'entrée en Bonus

| Runtime | Source | Traitement |
| --- | --- | --- |
| `spines/transition/transition-bloom.{json,atlas,webp}` | Spine 4.2 livré `transition-bloom` (animation `bonus_transition`, 3 s, 1920 × 1080), dans `source-assets/bite-bloom/fx/transition-bloom/` | PNG → WebP q90 (437 Ko), atlas renommé, JSON sans `images`. Couverture mesurée : fermé de 1,0 à 1,8 s |

## Symboles premium — un Spine par symbole

| Runtime | Source | Traitement |
| --- | --- | --- |
| `spines/premium/{pod,orchid,bloom,beetle}/premium-*.{json,atlas,webp}` | pack « premium » (Spine 4.2.120, canevas 1254, animation `hit` 1,8 s), dans `source-assets/bite-bloom/symbols/premium-spines/` | `tooling/assets/premium-spine.py` : ajoute `idle` (boucle 3,6 s dérivée des os du `hit`, 30 % de son amplitude — 12 % avant le retour Stake « symbols are static », sans changement d'image), `land` et `clear` (os racine) ; page 2048 → 1024 en WebP q90 (97 à 177 Ko), atlas réécrit. H1 orchid, H2 bloom (Moon Moth), H3 beetle, H4 pod : Venus Pod paie le plus, Orchid le moins (`PREMIUM_SPINES`, `SYMBOL_ASSET_MAP`, images `sprites/paytable/H*.webp` placées selon le même ordre) |
| `sprites/paytable/H{1..4}.webp` | rendu de la pose `idle` des Spines ci-dessus | 128 px, même cadrage que les autres vignettes ; anciennes dans `symbols/paytable-before-premium-spines/` |

`premium-combius` (le champignon) est conservé, préparé, dans
`symbols/premium-spines/runtime-combius/` : non branché (voir le Wild).

## Poses des pouvoirs

| Runtime | Source | Traitement |
| --- | --- | --- |
| ~~`spines/powers/{rage,root,split}/power-*.{json,atlas,webp}`~~ (retirés : l'annonce montre l'illustration fixe) | Spines 4.2 livrés `Powers/` (animation `power`, 4 s, canevas 1254), dans `source-assets/bite-bloom/fx/powers/` | `tooling/assets/prepare-spine.py --upscale 2` (sans `--crossfade` : le fondu entre poses dédoublait le Wild Split) : chaque région agrandie ×2 (Real-ESRGAN `realesrgan-x4plus` puis Lanczos — le pack livrait ses textures à 0,45 de leur taille d'affichage, d'où le flou) et rangée sur une page neuve (≈ 3700–3950 × 1100–1300, WebP q92, 1,0 à 1,2 Mo ; une région à la fois — en lot, le GPU décroche et rend des régions VIDES sans erreur, l'outil vérifie désormais chaque région) ; nombres du JSON arrondis (≈ 0,5 Mo par pouvoir) ; Mouvements des os intacts |

## Super Wild — Spine (2026-11)

| Runtime | Source | Traitement |
| --- | --- | --- |
| `spines/super-wild/super-wild.{json,atlas,webp}` | livraison « Bite_Bloom_Super_Wild_Spine42 » (Spine 4.2, un maillage 51 × 51, os `body`, `neck`, `cap`, `sprout`, `squint` ; `idle` 2,78 s, `land` 0,56 s, `win` 1,22 s, `clear` 0,46 s), dans `source-assets/bite-bloom/symbols/super-wild-spine-v1/delivered/` | **GÉNÉRÉ** par `apps/bite-bloom/rig/super_wild.py` : `win` renommée `hit` (le Super Wild passe par le chemin des symboles premium, `PREMIUM_SPINES.SW`) ; **amplitudes relevées par Gogold** — livré, le repos ne bougeait que de 1,3 % de la taille du symbole et le gain de 5,8 % (mesure `spine-core`), désormais 3,9 % et 10 % (`MOTION_GAIN` : repos ×3, gain ×1,7, plissement des yeux moins amplifié), temps et événements inchangés ; page 1024 → 640 WebP q90 (131 Ko), atlas réécrit `pma: false`, JSON arrondi (221 Ko) |
| `sprites/ui/super-wild.webp` | pose fixe de la même livraison | même script : recadrée au centre ×1,08 puis réduite à 384 — le dessin y occupe la même part que l'ancien visuel (≈ 92 %). Vol (`WildFlight`), règles, chargement, menu d'achat |

Remplace l'ancien Super Wild (champignon violet : image fixe + séquence de hit
de 97 images, 3,9 Mo chargés à la demande). Ancien runtime et son chargeur
`superWildHit.svelte.ts` : `source-assets/bite-bloom/symbols/super-wild-spine-v1/runtime-before/`.
Les lignes « Hit du Wild » ci-dessous qui parlent de `super-wild-hit` décrivent
cet ancien visuel.

## Hit du Wild

| Runtime | Source | Traitement |
| --- | --- | --- |
| `sprites/super-wild-hit/superwildhit-{0..3}.{json,webp}`, `superwildhit.frames.json` | séquence livrée « anim-bigwild » (GoGold Atlas Studio : 49 images 288 × 256, 25 i/s, 1,96 s, palette 256 couleurs), dans `source-assets/bite-bloom/symbols/super-wild-hit-v2/` | Real-ESRGAN ×1,25 (360 × 320 : dessin de 288 px de haut, au-dessus de sa taille d'affichage maximale ; palette lissée), puis cadence DOUBLÉE par interpolation de mouvement RIFE `rife-v4.6` (`rife-ncnn-vulkan`, outil hors dépôt ; alpha retrouvé en interpolant sur fond noir et sur fond blanc) : 97 images à 50 i/s. **Régénérée le 2026-10-29** : RIFE était appelé avec `-n 97` pour 49 images et place l'image i à i × 49/97 — les images intercalées dérivaient vers la suivante jusqu'à la doubler (hit saccadé, rythme rapide-lent) ; il est maintenant appelé avec `-n 98` (pas exact de 0,5), écart pair / impair ramené de ~1,6 à 1,08 ; aucun trou comblé (les espaces entre feuilles et chapeau clignotaient en sombre). `pack-frame-animation.py` WebP q85 : 4 pages, ~45 Mio décodés, 3,9 Mo — **chargée à la demande**, libérée au retour en jeu de base, hors `assets.ts` (`superWildHit.svelte.ts`). Préparation : `apps/bite-bloom/rig/super_wild_hit.py`. Ancienne séquence (`Bite_Bloom_Super_Wild_Hit`, 1,2 s) : livraison `symbols/super-wild-hit/`, runtime archivé dans `symbols/runtime-super-wild-hit-v1/` |
| `sprites/ui/super-wild.webp` | pose de repos du même pack (image 000) | mêmes trous comblés, même agrandissement ×1,132, recentrée dans 384 (`super-wild-hit.py`) ; l'ancien visuel est archivé dans `source-assets/bite-bloom/symbols/super-wild-hit/super-wild-OLD-runtime.webp` |
| `sprites/wild-hit/wildhit-{0,1}.{json,webp}`, `wildhit.frames.json` | séquence livrée `Bite_Bloom_Wild_Symbol_Hit` (73 images 512, 60 i/s, 1,2 s ; contact image 14), dans `source-assets/bite-bloom/symbols/wild-hit/` | réduite à 384 (alpha prémultiplié), TOUTES les images (60 i/s : à une sur deux, le mouvement saccadait), `pack-frame-animation.py` WebP q85 : recadrée 315 × 334, 73 images, 3 pages, ~30 Mio décodés, 2,9 Mo. Version 30 i/s archivée dans `symbols/runtime-wild-hit-30fps/`. Taille calée sur le symbole (`WILD_HIT.fit` 1,056, mesuré) |
