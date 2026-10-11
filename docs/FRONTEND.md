# Gogold Frontend Foundation

Registre de la fondation frontend Gogold, issue du **Stake Web SDK officiel**.

Ce document n'explique pas comment fonctionne le Web SDK — il enregistre **quelle
version nous avons intégrée, ce qu'elle fournit, et comment le vérifier**.

## Stake Web SDK baseline

```text
Upstream            : https://github.com/StakeEngine/web-sdk
Integrated commit   : 1843d60cedb94b390e641b563f32ad64353bec5e
Commit message      : remove dev tools error
Commit date         : 2025-11-28
Date d'intégration  : 2026-08-19 (étape A8)
```

L'intégration est une **copie de code**, pas un submodule ni un subtree. Le Web
SDK est notre base de code, que nous ferons évoluer volontairement.

Aucun mécanisme de synchronisation automatique n'existe : la stratégie de mise à
jour du SDK sera décidée ultérieurement. Le hash ci-dessus est la référence pour
tout futur diff avec une nouvelle version Stake.

## Packages importés

29 packages, copiés tels quels depuis `web-sdk/packages/`.

| Catégorie | Packages |
| --- | --- |
| **config** | `config-lingui`, `config-storybook`, `config-svelte`, `config-ts`, `config-vite`, `eslint-config-custom` |
| **state / constants** | `state-shared`, `constants-shared`, `envs` |
| **utils** | `utils-bet`, `utils-book`, `utils-event-emitter`, `utils-fetcher`, `utils-layout`, `utils-resize-observer`, `utils-shared`, `utils-slots`, `utils-sound`, `utils-xstate` |
| **components** | `components-layout`, `components-pixi`, `components-shared`, `components-storybook`, `components-ui-html`, `components-ui-pixi` |
| **pixi** | `pixi-svelte`, `pixi-svelte-storybook` |
| **rgs** | `rgs-fetcher`, `rgs-requests` |

Tous les packages officiels ont été conservés : préserver le fonctionnement
cohérent du SDK prime sur une réduction prématurée.

## Application de référence

```text
apps/lines
```

Sample officiel Stake, copié **sans aucune modification fonctionnelle**.

> **Ce n'est pas un jeu Gogold.** C'est un sample technique servant de smoke test
> pour vérifier que l'installation, le build et Storybook fonctionnent.

Il ne doit pas être renommé, rebrandé, ni transformé en jeu Gogold. Un futur jeu
vit dans sa propre app `apps/<game>/`, distincte.

## Ce que Stake fournit déjà

À ne **jamais** réimplémenter côté Gogold.

| Domaine | Où |
| --- | --- |
| **Communication RGS** | `rgs-requests` (authenticate, play, end-round, balance…), `rgs-fetcher` (transport + schéma), `utils-fetcher` |
| **Reels / slots** | `utils-slots` — `createReelForSpinning`, `createReelForCascading`, `createEnhanceBoard*`, `stateSlots` |
| **Audio** | `utils-sound` (Howler) — `createPlayer`, `createPlayMusic`, `createPlayLoop`, `createPlayOnce` |
| **Chargement d'assets** | `stateApp` + `PIXI.Assets.load`, déclaré par jeu dans `src/game/assets.ts` |
| **Responsive / layout** | `utils-layout` (`createLayout`, contexte), `components-layout` |
| **State machine** | `utils-xstate` — `createGameActor`, machines bet / autoBet / resumeBet |
| **UI** | `components-ui-pixi` (boutons bet, balance, autospin, turbo, buy bonus, réglages, paytable, layouts desktop/tablet/portrait/landscape, `UIReplay`), `components-ui-html` (modales, menus, bonus cards) |
| **Book events** | `utils-book`, `utils-event-emitter` ; par jeu : `typesBookEvent.ts`, `bookEventHandlerMap.ts` |
| **Storybook** | `config-storybook`, `components-storybook`, `pixi-svelte-storybook` ; stories du sample dans `apps/lines/src/stories/` |
| **Rendu déclaratif** | `pixi-svelte` |
| **i18n** | `config-lingui`, `stateI18n` |

Détail des primitives math et de leur contrepartie frontend : `docs/MECHANICS.md`.
Sources de vérité des données : `docs/CONFIGURATION.md`.

## Règle Gogold

> **Stake first — aucune infrastructure dupliquée.**

Aucun client RGS, moteur de reels, moteur audio, chargeur d'assets, moteur
responsive, state machine ou bibliothèque UI Gogold n'a été créé. Ces briques
existent déjà ci-dessus.

Avant d'écrire quoi que ce soit, vérifier qu'aucun package de la liste ne le fait
déjà. Les critères justifiant une future abstraction Gogold sont dans
`docs/MECHANICS.md` §19.

## Habiller l'UI Stake — **[DIVERGENCE GOGOLD]**

Le Web SDK livre une UI fonctionnelle mais vierge : `UiSprite` de
`components-ui-pixi` est un rectangle marqué « ADD YOUR DESIGN », et les modales
Règles / Table de gains de `components-ui-html` n'affichent que « ADD YOUR GAME
RULES » / « ADD YOUR PAY TABLE ». Le SDK attend que le studio les remplace.

Les remplacer dans les packages imposerait un même visuel à tous les jeux du
dépôt. Deux points d'extension **facultatifs** ont donc été ajoutés ; sans eux,
le comportement d'origine est inchangé (`apps/lines` n'en utilise aucun) :

| Package | Ajout | Fichiers |
| --- | --- | --- |
| `components-ui-pixi` | contexte `setContextUiSkin` : le jeu dessine les pièces qu'il déclare (`handles`), peut masquer le libellé texte et fournir un style de texte | `src/skin.ts`, `UiSprite`, `UiButton`, `ButtonBet`, `ButtonBuyBonus`, `UiLabel`, `index.ts` |
| `components-ui-html` | props `gameRules` et `payTable` de `<Modals>`, rendues à la place du texte du SDK | `Modals`, `ModalGameRules`, `ModalPayTable` |
| `components-ui-pixi` | prop `skinKey` de `UiLabel` (`ticker_balance` / `ticker_bet` / `ticker_win`, posée par `LabelBalance` / `LabelBet` / `LabelWin`) : chaque montant a sa pièce d'habillage ; `hidesLabel` sur cette clé masque le mot, peint sur l'art | `UiLabel`, `LabelBalance`, `LabelBet`, `LabelWin` |
| `components-ui-pixi` | champ `layouts` de `setContextUiSkin` : le jeu fournit la DISPOSITION de la barre par layout ; elle reçoit les mêmes snippets que les layouts de Stake (boutons, montants, menu) | `skin.ts`, `UIDefault` |
| `components-shared` | `Authenticate` : mise de départ = `defaultBetLevel` (#242) ; replay : devise de l'URL (#172), erreur affichée si le chargement échoue (#171), copie du round dans `stateBet.replayBet` pour le rejouer (#173) | `Authenticate` |
| `state-shared` | `stateUrlDerived.currency()` ; champ `stateBet.replayBet` | `stateUrl`, `stateBet` |
| `rgs-fetcher` | `https://` ajouté seulement s'il manque à `rgs_url` (#181) | `rgsFetcher` |
| `utils-shared` | `numberToCurrencyString` : décimales propres à chaque devise (¥10, #219), montants sous l'unité lisibles (#273), « 10.00 SC » (#78), devise inconnue sans plantage | `amount.ts` |
| `components-ui-html`, `components-ui-pixi` | vocabulaire social (`social=true`, #77) pour BET, BET MENU, SELECT YOUR BET, fonds insuffisants, PAYTABLE — même procédé que `bet` / `buyBonus` du SDK | `i18nDerived.ts` (×2) |
| `pixi-svelte` | `preloadFont` attend la police `proxima-nova` DÉCLARÉE par la page (`document.fonts.load`, plafonné à 3 s) au lieu de la télécharger depuis Typekit : un build doit être autonome. `apps/lines` la déclare toujours via la feuille Typekit de son `app.html` ; Bite Bloom y enregistre Montserrat (OFL) — `src/game/fonts.ts` | `utils.svelte.ts` |
| `pixi-svelte` | **correctif** de `ParticleEmitter` : sa mise à jour est retirée du ticker au démontage (chaque émetteur détruit restait appelé à chaque image, le framerate baissait au fil de la partie), et `emit={false}` arrête l'émission. Paquet consommé via `dist/`, recompilé par turbo (`dependsOn: ^build`) | `ParticleEmitter` |
| `components-ui-html` | prop `buyBonus` de `<Modals>` : contenu de la modale d'achat. Il reçoit les modes achetables et `select(mode)`, qui fait exactement ce que fait le bouton d'une carte du SDK (`stateBonus.selectedBetModeKey` puis `buyBonusConfirm`). Popup, confirmation et pari restent ceux du SDK | `Modals`, `ModalBuyBonus`, `types.ts` |

La logique de l'UI — états des boutons, raccourcis, machine de pari, layouts —
n'est pas touchée. Chaque ligne ajoutée est marquée `[DIVERGENCE GOGOLD]`.

Exemple d'utilisation : `apps/bite-bloom/src/components/GameUiSkin.svelte`,
`GameRules.svelte`, `PayTable.svelte`.

⚠️ L'UI Stake n'affiche pas son bouton d'achat selon `disabledBuyFeature` : un
bouton d'achat propre au jeu doit, lui, respecter ce drapeau de juridiction.

## Choix de présentation BITE BLOOM — **[CONVENTION GOGOLD]**

Ce qui suit n'est pas une exigence Stake.

- **Le joueur relance toujours lui-même.** L'entrée en Bonus (« N FREE SPINS
  WON »), le retrigger (« +N ») et la fin de Bonus (« BONUS COMPLETE »)
  attendent un clic ou la barre d'espace, comme l'intro d'`apps/lines`
  (`PressToContinue`), jeu automatique compris : aucune reprise automatique.
- **Retrigger « +N ».** N est l'écart entre deux totaux du Book
  (`freeSpinTrigger.totalFs` / `updateFreeSpin.total` puis
  `freeSpinRetrigger.totalFs`). C'est de l'affichage : aucun tour n'est compté.
- **Vitrine au repos** (`IdleShowcase`). Quand XState est au repos, les
  symboles reprennent leur boucle `idle_*` et jouent `hover` à tour de rôle.
  Seul l'état d'affichage change, et il revient à `static` dès que le jeu
  repart.
- **Arrivée du Super Wild.** Un scintillement court (`sting_super_wild`, 1,4 s)
  et rien d'autre : symbole rare, pas un événement. Joué par `onSymbolLand`
  (crochet du SDK, comme le son des symboles spéciaux d'`apps/lines`) ou par la
  cascade qui l'amène.
- **Super Bonus.** Un seul écran : « N FREE SPINS WON », la spécificité
  (« ALL MULTIPLIERS DOUBLED / EMPTY CELLS START AT x2 ») et l'invite, d'après
  `freeSpinTrigger.super`. Le Math annonce la grille doublée par un `updateGrid`
  juste après le déclenchement : après le clic, le x2 se joue (onde dorée,
  `superBonusDouble`), puis le premier Free Spin part. Le Super Wild reste le
  Wild principal pendant tout le Super Bonus.
- **Textes immobiles.** Aucun texte n'a de mouvement propre (ni battement, ni
  clignotement) : il suit la bulle qui le porte, rien de plus.
- **Aucun tremblement** pendant les gains, ni du plateau ni du panneau : seul
  le vignettage doré bat. Pouvoirs, 3/4 et Super Bonus : halo et ondes seulement.
- **Texte d'explication** (`GameHints`). Les règles défilent en continu, sur
  une ligne, JUSTE AU-DESSUS du cadre, sans fond. Fenêtre masquée entre les
  deux gueules des coins du haut (`GAME_HINTS.cornerMargin`, mesuré sur
  `frame.webp`). Le plateau est descendu d'une bande (`HINTS_BAND` : 24, 30 en
  paysage ; hauteur de design 929 → 960 / 966). Une fleur `bud-open` sépare
  les astuces. En Free Spins, astuces du Bonus. Le Super Bonus n'y est pas
  expliqué.
- **Panneau d'achat** (`BuyBonusMenu`) : le Super Bonus est mis en avant par
  la hiérarchie visuelle (carte plus large et surélevée, or qui respire, ruban
  « MOST POWERFUL », puce « ×2 MULTIPLIERS », bouton plus gros) ; le Bonus
  simple reste sobre. Les textes décrivent la fonctionnalité, jamais une
  « meilleure valeur » : les trois modes ont le même RTP. Marge autour du
  panneau : la zone défilante de Stake rognait ses coins arrondis.
- **Pages d'infos sur téléphone** (`GameInfoCard`) : 400 ms d'immunité à la
  fermeture (le `click` de compatibilité qui suit le tap d'ouverture tombait
  sur le fond et refermait la carte) ; en paysage, couronne et titre réduits
  pour laisser la place au contenu.
- **Téléphone debout — pensé pour le pouce.** De haut en bas : heure, bande
  haute (`TOP_BAND` : Buy Bonus à gauche, grappe de charge à droite), texte
  défilant, plateau CENTRÉ dans la place restante, barre en bas. Barre
  (`GAME_BAR.tall`) : Spin ×1,45 au centre, turbo / auto en arc juste à côté,
  menu et son plus petits aux extrémités. Sur un téléphone court (iPhone SE,
  Safari barres affichées), la barre se réduit (`gameBarFit`, ≥ 0,72) plutôt
  que le plateau. Pas de logo sur téléphone.
- **Téléphone couché** (`GAME_BAR.phone`) : rail sous le plateau, Spin ×1,6
  à DROITE (pouce droit), turbo / auto en arc à sa gauche, menu en bas à
  GAUCHE ; Buy Bonus agrandi dans la bande gauche.
- **Hauteur de la barre dans l'espace du jeu** (`gameBarBand`) : calculée
  depuis les échelles réelles des deux espaces (standard Stake / jeu), qui
  n'ont plus les mêmes proportions ; une valeur figée faussait le placement.
- **Écran de chargement** : explications dans le cadre de lianes `loading-card.webp`, « PRESS TO PLAY » dans `loading-prompt.webp`. Texte et illustration placés dans la ZONE INTÉRIEURE mesurée de chaque cadre (`LOADING_SCREEN.cardInner` / `promptInner`), jamais un étirement du dessin. Originaux dans `source-assets/bite-bloom/ui/loading-*-frame.png`.
- **Gain maximal mis en avant** : première carte de l'écran de chargement
  (« WIN UP TO 10,000× YOUR BET », tenue `firstSlideMs` pour passer après le
  loader Stake) et première astuce du texte défilant. Valeur lue dans
  `config.ts` (`MAX_WIN_MULTIPLIER`, `max_win` du Math), jamais saisie.
- **Règles d'approbation Engine** (revue du 2026-10-11) :
  - pas de chargeur « Powered By Stake engine » (#275) ;
  - zoom désactivé (viewport + `touch-action`, #223) ;
  - guide des commandes et mention légale complète dans les règles (#235, #185) ;
  - dialogue d'achat avec le montant réel (#31) ;
  - vocabulaire social : `src/game/wording.ts` (`word(normal, social)`). Les mots peints sur `hud-rail.webp` et `buy.webp` ont été effacés : le jeu les écrit en Lilita One (`RailWords`, `BuyBonusButton`). Originaux dans `source-assets/bite-bloom/ui/painted-text/` ;
  - replay : bandeau mise / coût réel et bouton REPLAY (`ReplayPanel`, #173/#174), Buy Bonus masqué (#171) ; une ligne compacte en popout 400×225 (#243) ;
  - solde insuffisant expliqué par un bandeau (`BalanceNotice`, #222) ; aucun pari n'est envoyé ;
  - connexion impossible : l'écran de chargement affiche « CONNECTION ERROR - PLEASE RELOAD » et refuse de démarrer (#274) ;
  - clavier (`GameHotkeys`, remplace `EnableHotkey`) : Espace ignorée quand une fenêtre ou le menu est ouvert, ou si la juridiction la désactive (#228).
- **Textures résidentes** (`KeepTexturesResident`) : le ramasse-miettes de textures de Pixi est coupé. Il retirait de la carte graphique toute image inutilisée depuis ~1 min, et les réactions de Vorax, le panneau de gain ou les bandeaux étaient renvoyés à la carte en pleine animation (à-coups).
- **`FrameAnimation`** : écart de temps borné à 0. Le premier horodatage de `requestAnimationFrame` précède le montage : la position devenait négative, Vorax jouait à l'envers avec des images manquantes (erreurs `Sprite key "undefined"` à chaque image).
- **Vorax** (`MainCharacter`) : idle seul, image par image (HD 512, 24 i/s), lu par `FrameAnimation` (position continue, fondu entre images voisines). Posé sur le dallage (`BACKGROUND_ART.groundRatio` 0,83). Desktop seulement ; ses images ne sont ni téléchargées ni décodées sur un téléphone (`stateApp.ts`). Les réactions du pack (gains, déception) ont été retirées : leurs pages sont archivées dans `source-assets/bite-bloom/vorax-frames/runtime-with-reactions/`.
- **Performance du bait** : vignette de transe à géométrie fixe (seule
  l'opacité bat) ; émetteur de pollen du suspense monté en permanence.
- **Logo** (`logo.webp`, 800 × 506, en largeur) : détouré depuis
  `source-assets/bite-bloom/ui/logo-master.png` (fond sombre + halo retirés) ;
  `GAME_LOGO.aspect` relie largeur et hauteur.
- **Bandeaux vivants.** Les annonces (`FreeSpinBanner` : tours gagnés, +N,
  pouvoirs, fin de Bonus) ne sont jamais figées : respiration, oscillation,
  titre qui bat et couronne de pétales (`ParticleEmitter` du SDK) —
  `FREE_SPIN_BANNER.idle`.
- **Achat = vrai spin.** Le Math ne fait plus entrer directement en Bonus : le
  spin d'achat porte le Wild acheté (`W`, ou `SW` pour le Super Bonus) et se
  rejoue jusqu'à ce qu'il se connecte 4 fois. Le frontend le rejoue comme un
  déclenchement naturel ; aucun code d'achat spécifique.
- **Colonne de gauche** (`getLeftColumn`) : logo Bite Bloom (`GameLogo`) puis
  Buy Bonus, mesurés depuis le bord VISIBLE du cadre. En portrait, empilés
  au-dessus du plateau (`getStackedTop`) ; le logo s'efface sur les téléphones
  courts plutôt que de recouvrir le plateau. La tablette a des bandes latérales
  pour eux (`MAIN_SIZES_MAP.tablet` élargi).
- **Barre de jeu** : rail CREDIT / BET / WIN du site (onglet « Interface »),
  entier avec sa couronne ; le bouton Menu est une fleur du jeu, comme turbo et auto. Dispositions du jeu : `GameBarWide` (desktop,
  paysage, tablette) et `GameBarTall` (portrait, Spin au pouce). En portrait la
  grille se pose juste au-dessus de la barre.
- **Déplacement du Wild** : il s'efface de sa case et réapparaît sur la cible.
- **3e connexion** : zoom GLOBAL borné à la place libre (le plateau reste
  entier ; nul en portrait), très léger tremblement, anneau doré et pollen sur
  la case du Wild (`cameraZoom`, `WILD_TENSION.focus` / `.suspense`) ; la
  cascade suivante attend (~1,5 s).
- **Heure seule** en haut à gauche (`GameName`) : le nom du jeu est déjà porté
  par le logo.
- **Montants du rail** (`FitWidth`) : réduits s'ils dépassent la place laissée
  entre les − / + (solde à cinq chiffres sur téléphone).
- **Mise sur téléphone** : tout le champ BET ouvre le menu des mises de Stake
  (grille de gros boutons) ; − / + agrandis, posés sur les losanges.
- **Entrée en Super Bonus** : la grille double case par case, en vague depuis
  le centre (`multiplierGridSweep`, `MULTIPLIER_SWEEP`).
- **Wild épinglé entre deux Free Spins** (`stateGame.pinnedWild`, `PinnedWild`) :
  quand le nouveau plateau du Book repose le Wild sur la case où il est déjà,
  il ne chute pas avec les rouleaux — le Wild des rouleaux est masqué et un
  Wild fixe est dessiné sur sa case pendant la chute.
- **Écran de chargement** : barre du site à ses proportions, présentation des
  bonus en quatre cartes (illustrations préchargées), « PRESS TO PLAY » au clic.
- **Mobile — pages HTML** : nos pages (règles, gains, achat) mesurent en `--u`
  et non en `rem`, que l'UI de Stake divise par deux sous 500 px ; gouttière
  de 16 px, `border-box`. Les modales de Stake (mise, jeu auto, réglages,
  confirmation d'achat) sont restylées pour téléphone par
  `src/mobileModals.css`, sans toucher au package : base `html:root` à 16 px,
  grilles pleine largeur et cibles tactiles hautes en portrait, 6 colonnes
  compactes en paysage. Sélecteurs structurels sous `.pop-up-wrap`, cadre
  redimensionné seulement s'il contient une primitive Stake.
- **Boucle de rouleaux** : arrêtée dans un `finally` et, en filet, dès que la
  machine de pari revient au repos.
- **Wild Surf.** Nom affiché du pouvoir `wildSnake` ; l'identifiant Math et
  les events ne changent pas.

## Modèle de build

`config-svelte` utilise `@sveltejs/adapter-static` avec
`output.bundleStrategy: 'inline'`. Le build produit un **site statique**,
conforme au modèle de publication Stake.

Sortie de `apps/lines` après build :

```text
apps/lines/build/
├── index.html
├── _app/            (env.js, immutable/, version.json)
├── assets/
├── favicon.svg
├── loader.gif
└── stake-engine-loader.gif
```

C'est ce dossier qui constitue le frontend statique à publier sur Stake. Aucun
serveur Node runtime, aucune API Gogold, aucun backend n'est requis.

## Commandes de vérification

```bash
pnpm install
pnpm run build --filter=lines        # → apps/lines/build/
pnpm run lint --filter=lines
pnpm run storybook --filter=lines    # serveur interactif, port 6001
pnpm run dev --filter=lines          # serveur de dev, port 3001
```

## Points de vigilance connus

### ⚠️ Le chemin du repository ne doit pas contenir de `#`

Le build échoue si le chemin absolu du repository contient un caractère `#` :

```text
Failed to resolve entry for package "config-vite"
```

Cause : Vite/esbuild résolvent les modules via des URLs `file://`, où `#`
introduit un fragment. Le chemin `C:\Users\ugooo\Documents\#GOGOLD\Gogold`
devient `file:///C:/Users/ugooo/Documents/%23GOGOLD/Gogold` et la résolution des
packages du workspace casse.

Vérifié : le **même contenu** placé dans un chemin sans `#` build correctement.
Ce n'est ni un défaut du SDK, ni un défaut de l'intégration.

**Correctif** : héberger le repository dans un chemin sans `#`.

### ⚠️ `lint` échoue en amont (défaut upstream)

```text
From ESLint v9.0.0, the default configuration file is now eslint.config.js.
```

Le SDK épingle `eslint@9.21.0` mais utilise encore le format legacy
`.eslintrc.cjs`. **Le même échec se produit dans le clone upstream intact.**

Non corrigé volontairement : rester aligné sur l'upstream prime à ce stade. À
traiter avec Stake ou lors d'une étape de personnalisation.

### ⚠️ Storybook démarre avec des warnings (défauts upstream)

Storybook 9.0.15 démarre correctement, mais signale :

```text
# à l'installation
@chromatic-com/storybook 3.2.5
└── unmet peer storybook@"^8.x": found 9.0.15

# au démarrage
@storybook/addon-svelte-csf@5.0.5 which depends on ^0.1.13   (incompatible)
CSF Parsing error: Expected 'ObjectExpression' but found 'undefined' …
```

**Vérifié : le clone upstream intact produit exactement les mêmes warnings**
(mêmes versions épinglées, mêmes fichiers de stories). Ce ne sont pas des effets
de l'intégration Gogold.

Sans effet sur l'installation (exit 0) ni sur le démarrage du serveur. À
réévaluer lors d'une future mise à jour du SDK.

### ⚠️ Police externe dans le sample

`apps/lines/src/app.html` charge `https://use.typekit.net/aba0ebl.css` — un CDN
externe. C'est du code upstream, laissé intact.

Un jeu Gogold ne devra pas reprendre cette dépendance externe : le build doit
rester autonome.

## Ce que cette fondation ne fait PAS

Elle ne contient aucun jeu Gogold, aucun branding, aucune optimisation de poids,
aucun pipeline de publication, aucun Math SDK, et aucune couche Gogold au-dessus
de Stake.

`apps/lines` est un outil de vérification, pas un produit.
