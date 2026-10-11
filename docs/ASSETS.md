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
        └── sprites/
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
| `sprites/ui/multiplier-ring.webp` | `multiplier-ring-blank.png` (kit) | niveaux de gris éclaircis, pour être TEINTÉ par le jeu (rampe vert → rouge flamme) |
| `sprites/ui/ui-button-blank.webp` | `spin-idle.png` (kit) | flèche effacée : disque crème rempli par diffusion depuis son bord (centre 199,8 ; 190,1 ; rayon 123 sur 384) |
| `sprites/paytable/*.webp` | sprites de symboles du kit | 128 px, pour la table de gains HTML |
| ~~`spines/vorax/vorax.json`~~ (retiré, remplacé par les images de `sprites/vorax/`) | rig du pack `bite-bloom-motion-v2` (inchangé) | POSE DE REPOS seule retouchée, pour retrouver la gueule plus fermée de la première version (`bite-bloom-integration-v1`) : `jaw_upper` y −30, `eye_left`/`eye_right` y −14, `jaw_lower` rotation −3°. Les animations s'ajoutent à cette pose et ne changent pas |
| `sprites/ui/loading.webp` | `loading.png` du site (onglet Interface) | barre entière à ses proportions (2152 × 700 → 1400 × 455) ; remplace la version carrée 768 px du kit (`source-assets/bite-bloom/ui/unused/loading-kit-768.webp`) |
| `sprites/ui/rules-header.webp`, `paytable-header.webp` | gabarits `rules.png` / `paytable.png` du kit | couronne découpée en entier (pleine largeur), bas fondu en dégradé dans le papier au lieu d'une coupe nette ; schémas sous le titre effacés. Remplacent `info-header-rules` / `info-header-petals` (mal recadrés), conservés dans `source-assets/bite-bloom/ui/unused/` |
| `sprites/ui/hud-rail.webp` | `hud.png` du site (onglet Interface) | rail ENTIER, couronne comprise (la rogner laissait une coupe nette), 1600 px, WebP q92 ; master `source-assets/bite-bloom/ui/interface/` |
| `fonts/BiteBloomVictory.webp`, `spines/symbols/symbols.webp`, `spines/vorax/vorax-parts.webp` | atlas du pack (pages 2048² remplies à 25 %) | REPACKÉS par `tooling/assets/repack-atlas.py` : police sans réduction (1208×1784), symboles ×0,833 (régions 320 px, 976×1948), Vorax ×0,85 (1800×1336). Taille affichée inchangée (elle vient du squelette / de la taille de police). Originaux dans `source-assets/bite-bloom/atlas-originals/` |
| `sprites/ui/win-panel-blank.webp`, `bonus-panel-blank.webp` | pack | réduits à leur taille d'affichage max (~1,5 px par unité, écran 1440p) : 1400, 1200 px |
| `sprites/vorax/vorax-{0..4}.{json,webp}`, `vorax.frames.json` | packs `bite-bloom-idle-slot-pack` et `bite-bloom-reactions-slot-pack` (384 px), dans `source-assets/bite-bloom/vorax-frames/` | repackés par `tooling/assets/pack-frame-animation.py` idle seul, version HD 512 : rogné à son enveloppe commune (ancrage recalculé), 64 images à 24 i/s, WebP q82. 4 pages, ~49 Mio décodés, 3,6 Mo. Les réactions ont été retirées (pages archivées dans `vorax-frames/runtime-with-reactions/`). Chargés hors téléphone uniquement. L'ancien rig Spine est archivé dans `source-assets/bite-bloom/vorax-spine-v2/` |
| `fonts/montserrat-{latin,latin-ext,cyrillic,vietnamese}-wght-normal.woff2` | `@fontsource-variable/montserrat` 5.3.0 (OFL 1.1, archive dans `source-assets/bite-bloom/fonts/`) | police de l'UI Stake, enregistrée sous le nom `proxima-nova` par `src/game/fonts.ts` (Proxima Nova est commerciale, chargée avant depuis Typekit). Variable : toutes les graisses par fichier ; `unicode-range` → seul l'alphabet affiché est téléchargé (latin 38 Ko). Licence : `fonts/OFL-Montserrat.txt` |
| `fonts/BiteBloomVictory.fnt` | police du pack | + 1 266 paires de crénage chiffre ↔ lettre / ponctuation (`tooling/assets/kern-bitmap-font.py`) : les chiffres à chasse fixe laissaient un trou avant la ponctuation (« x2 , »). Paires chiffre-chiffre intactes (compteurs). À relancer après tout repack |
| `sprites/ui/logo.webp` | `source-assets/bite-bloom/ui/logo-master.png` (1536 × 1024, fond sombre) | détouré (`logo.png`, fond et halo retirés), réduit à 800 × 506, WebP q88 |

| `spines/symbols/symbols.json`, `spines/vorax/vorax.json` | exports Spine | nombres arrondis à 4 décimales, JSON compact : 1,75 Mo → 0,42 Mo et 1,07 Mo → 0,28 Mo (parsing plus rapide sur mobile). Originaux dans `atlas-originals/` |
| `sprites/background/bonus-world.webp` | `bonus-world.jpg` | JPEG → WebP q88 : 507 → 239 Ko |
| ~~`stake-engine-loader.webp`~~ (retiré) | `stake-engine-loader.gif` du sample | Le chargeur « Powered By Stake engine » est interdit par les règles d'approbation Engine (#275) : `LoaderStakeEngine` n'est plus monté. Fichiers archivés dans `source-assets/bite-bloom/ui/` |

`repack-atlas.py` couvre les deux formats que le preset TexturePacker validé
(`pixijs4`) ne produit pas : atlas Spine et police bitmap BMFont. Les feuilles
PixiJS restent faites avec TexturePacker.
| `sprites/ui/super-wild.webp` | `guaranteed-wild.png` du site Bite Bloom (le site n'a pas de visuel « Super Wild ») | 384 px ; master `source-assets/bite-bloom/symbols/super-wild-guaranteed-wild-1254.png` |
| `sprites/fx/petals.{json,webp}` | pétales, feuille et pollen du kit | spritesheet 6 frames de 96 px pour le `ParticleEmitter` du SDK (panneaux de gain) ; master `source-assets/bite-bloom/fx/petals.png` |

### Décor animé en couches — BITE BLOOM

Le fond Base est découpé par `tooling/assets/split-sky-layers.py` en trois
couches au même cadre 1672×941 : ciel sans nuages, nuages mobiles, premier
plan (relief, champignons, plantes). Classement par couleur, calibré sur le ciel
lavande ; les nuages à animer et les zones fixes (lunes) sont décrits dans
`source-assets/bite-bloom/backgrounds/world-layers/spec.json`.

| Runtime | Rôle |
| --- | --- |
| `sprites/background/world/sky.webp` | ciel, nuages mobiles effacés (dégradé du ciel ligne par ligne) |
| `sprites/background/world/front.webp` | premier plan, alpha net, à partir de `frontTop` |
| `sprites/background/world/cloud-*.webp` | un sprite par nuage mobile, alpha démélangé du ciel |

Superposées sans décalage, les couches redonnent le décor d'origine (écart
moyen 0,4/255). Positions : `BACKGROUND_MOTION` dans `constants.ts`.

Les trois nuages du HAUT DÉRIVENT de gauche à droite sur toute la largeur, en
boucle (`cloudDrift`), derrière les champignons et devant les lunes. Ils sont
découpés avec `"whole": true` dans le spec : tout ce qui n'est pas du ciel dans
leur boîte part avec eux (ombrages, fragments), sinon ces pixels restaient
peints dans le ciel et apparaissaient une fois le nuage parti. Leurs bords
coupés par le cadre sont fondus irrégulièrement. Le nuage d'horizon
(`mid-left`), fondu dans la brume, garde un simple balancement. Le fond Bonus, trop texturé pour être découpé proprement, n'est
animé que par des particules. Régénérer les couches impose de recopier les
positions de `layers.json` dans `BACKGROUND_MOTION`.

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
