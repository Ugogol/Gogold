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
| `components-ui-html` | menu des mises : toutes les mises de la session, triées, sans plafond de 15 / 18 boutons (la grille défile) ; montants courts (« 3 », « 1.5K »), mises sous le centime lisibles | `BetMenuAmountGrid` |
| `components-ui-pixi` | prop `skinKey` de `UiLabel` (`ticker_balance` / `ticker_bet` / `ticker_win`, posée par `LabelBalance` / `LabelBet` / `LabelWin`) : chaque montant a sa pièce d'habillage ; `hidesLabel` sur cette clé masque le mot, peint sur l'art | `UiLabel`, `LabelBalance`, `LabelBet`, `LabelWin` |
| `components-ui-pixi` | champ `layouts` de `setContextUiSkin` : le jeu fournit la DISPOSITION de la barre par layout ; elle reçoit les mêmes snippets que les layouts de Stake (boutons, montants, menu) | `skin.ts`, `UIDefault` |
| `components-shared` | `Authenticate` : mise de départ = `defaultBetLevel` (#242) ; menu des mises = TOUS les niveaux de la session (plus de filtre `MOST_USED_BET_INDEXES`) ; replay : devise de l'URL (#172), erreur affichée si le chargement échoue (#171), copie du round dans `stateBet.replayBet` pour le rejouer (#173) | `Authenticate` |
| `state-shared` | `stateUrlDerived.currency()` ; champ `stateBet.replayBet` ; `correctBetAmount` ne ramène plus la mise au solde : elle reste un niveau de la session (#242), le solde insuffisant est bloqué et expliqué (#222) | `stateUrl`, `stateBet` |
| `rgs-fetcher` | `https://` ajouté seulement s'il manque à `rgs_url` (#181) | `rgsFetcher` |
| `utils-shared` | `numberToCurrencyString` : décimales propres à chaque devise (¥10, #219), montants sous l'unité lisibles (#273), « 10.00 SC » (#78), BTC « 10.000000 BTC » (#219), devise inconnue sans plantage | `amount.ts` |
| `components-ui-html`, `components-ui-pixi` | vocabulaire social (`social=true` ou juridiction `socialCasino`, #77) pour BET, BET MENU, SELECT YOUR BET, fonds insuffisants, PAYTABLE — même procédé que `bet` / `buyBonus` du SDK | `i18nDerived.ts` (×2) |
| `pixi-svelte` | `InitialiseApplication` : `preference: 'webgl'` au lieu de `'webgpu'` — le module `pixi.js/unsafe-eval`, exigé par la CSP de Stake, corrompt le rendu WebGPU de Pixi 8.8.1 | `InitialiseApplication` |
| `pixi-svelte` | `preloadFont` attend la police `proxima-nova` DÉCLARÉE par la page (`document.fonts.load`, plafonné à 3 s) au lieu de la télécharger depuis Typekit : un build doit être autonome. `apps/lines` la déclare toujours via la feuille Typekit de son `app.html` ; Bite Bloom y enregistre Montserrat (OFL) — `src/game/fonts.ts` | `utils.svelte.ts` |
| `pixi-svelte` | **correctif** de `ParticleEmitter` : sa mise à jour est retirée du ticker au démontage (chaque émetteur détruit restait appelé à chaque image, le framerate baissait au fil de la partie), et `emit={false}` arrête l'émission. Paquet consommé via `dist/`, recompilé par turbo (`dependsOn: ^build`) | `ParticleEmitter` |
| `utils-sound` | **correctifs** : `createPlayOnce` écoute la fin de CHAQUE son avec `howl.once(…, id)` au lieu de `on` (un écouteur jamais retiré par son joué, accumulés sur toute la session) ; `createPlayer.fade` pose le volume directement quand les deux bornes sont égales (Howler 2.2.4 ne termine jamais un tel fondu — cas de tout fondu son coupé) | `createPlayOnce`, `createPlayer` |
| `components-ui-pixi` | `buyBonusOpensMenu` de l'habillage : le bouton d'achat ouvre toujours le panneau, même quand un mode à activer est en cours (le SDK le désactivait d'un appui) — les modes se gèrent dans le panneau | `skin.ts`, `ButtonBuyBonus` |
| `components-ui-pixi` | `ButtonBetAutoSpinsCounter` : quand l'habillage dessine `autoSpin`, le carré noir du compteur n'est pas dessiné — le compte s'écrit dans le disque du jeu, avec sa police | `ButtonBetAutoSpinsCounter` |
| `utils-slots` | arrêt rapide pendant l'anticipation : les rouleaux `noStop` (à partir du premier rouleau anticipé) passent eux aussi par `interruptible`, donc un clic sur Stop termine le tour même pendant un bait de Scatter. Sans clic, durée et ordre d'arrêt inchangés. Vaut pour tous les jeux à rouleaux | `createReelForSpinning.svelte.ts` |
| `components-ui-html` | prop `buyBonus` de `<Modals>` : contenu de la modale d'achat. Il reçoit les modes achetables, les modes à activer (`activateList`, affichés par le SDK dans le même panneau) et `select(mode)`, qui fait exactement ce que fait le bouton d'une carte du SDK (`stateBonus.selectedBetModeKey` puis `buyBonusConfirm`). Popup, confirmation et pari restent ceux du SDK | `Modals`, `ModalBuyBonus`, `types.ts` |

La logique de l'UI — états des boutons, raccourcis, machine de pari, layouts —
n'est pas touchée. Chaque ligne ajoutée est marquée `[DIVERGENCE GOGOLD]`.

Exemple d'utilisation : `packages/gogold-ui` (habillage commun à tous les jeux,
ci-dessous) et, pour les pages d'infos, `apps/bite-bloom/src/components/GameRules.svelte`,
`PayTable.svelte`.

⚠️ L'UI Stake n'affiche pas son bouton d'achat selon `disabledBuyFeature` : un
bouton d'achat propre au jeu doit, lui, respecter ce drapeau de juridiction.

## Barre GoGold — `packages/gogold-ui` — **[CONVENTION GOGOLD]**

Tous les jeux GoGold portent la même barre de contrôle et les mêmes menus : la
barre « provider » qui identifie le studio. Ce n'est pas une exigence Stake.

Design actuel : kit « control-bar » (v2, archive
`source-assets/gogold-ui/control-bar-v2/`) — boutons inclinés, noir translucide,
contour blanc fin, Spin rectangulaire aux deux flèches, BUY turquoise, jauge de
mise. ⚠️ **Pas encore validé par Stake Engine** : à présenter lors de la
prochaine revue. L'ancienne barre (Spin rond au G, arc de mise) est archivée
dans `source-assets/gogold-ui/kit-original/`.

Les kits livrés sont des UI DOM complètes, avec leur propre client RGS et leur
propre boucle de tour : ils ne sont **pas** intégrés tels quels (client RGS et
machine d'état parallèles). Seul leur DESIGN est repris, sur les points
d'extension ci-dessus : les boutons restent ceux de Stake, la barre ne fait que
les placer et les dessiner. Détails, usage et limites :
`packages/gogold-ui/README.md`.

- **Disposition** (`geometry.ts`, unité du kit u ≈ 0,92 % de la largeur) :
  - bureau, tablette : une rangée centrée — menu/son · BUY · BALANCE · WIN ·
    BET (pastille + jauge) + / − · SPIN · auto/turbo ;
  - petite scène couchée (< 720 px, téléphone couché) : deux groupes le long
    des bords, le plateau garde toute sa hauteur ;
  - téléphone debout (`GoGoldBarMobile`) : BALANCE · WIN · BET en haut, puis
    BUY · auto · **SPIN** · réglages. Spin agrandi, Auto et réglages beaucoup
    plus petits. Réglages = bouton Menu de Stake en engrenage, qui ouvre une
    fenêtre Turbo, son, réglages du son, table des gains, règles, plein écran
    (les boutons de Stake). Pas de + / − ni de jauge : la pastille BET ouvre le
    menu des mises.
- **Zones d'appui** ≥ 44 px CSS (sans empiéter sur le voisin d'une pile).
- **Jauge de mise** (`BetSlider`) : paliers de la session
  (`betAmountOptions`), `stateBetDerived.setBetAmount` comme + / − ;
  verrouillée pendant un tour et pendant l'Auto.
- **Spin** : les flèches rebondissent au lancement, tournent pendant le tour,
  finissent leur tour en ralentissant (`bouton-spin.js` du kit).
- **Menu** (bureau) : Game rules / Paytable / Sound settings (les boutons de
  Stake, dessinés en lignes) ; Full screen masqué si `disabledFullscreen` ou si
  le navigateur ne le permet pas (Safari iPhone). Plus de bouton plein écran
  séparé.
- **Modales Stake** (auto, réglages, mises, confirmation d'achat) : style
  `bar-pop` du kit par une feuille globale (`gogold-modals.css`) ; balisage et
  logique inchangés.
- **Max Win en jeu de base** : le Math arrête le pari au plafond sans `setWin` ; le panneau MAX WIN est présenté à la réception de `wincap` (niveau `max` du SDK), hors Bonus — en Bonus, `freeSpinEnd` le présente déjà.
- **Menu d'achat** : `GoGoldBuyBonusMenu`, contenu de la modale Stake
  `buyBonus` ; le jeu fournit illustration, emblème, texte et volatilité
  affichée de chaque offre.
- **Plateau** : chaque jeu réserve `gogoldBarBand()` au bas de l'écran.
- Nouveau jeu : la barre est montée d'office (voir `CLAUDE.md`, « Nouveau jeu »).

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
- **Menu d'achat** : celui de la barre GoGold (`GoGoldBuyBonusMenu`), offres
  décrites par `BUY_OFFERS` (`game/betModes.ts`) : décor Bonus, Wild / Super
  Wild en emblème. La volatilité affichée (« High » / « Very high ») est un
  libellé éditorial, pas une valeur calculée par le Math. Les textes décrivent
  la fonctionnalité, jamais une « meilleure valeur » : les trois modes ont le
  même RTP.
- **Pages d'infos** (`GoGoldInfoCard` de `gogold-ui`, DA de la barre et du menu d'achat) ; sur téléphone : 400 ms d'immunité à la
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
- **Écran de chargement** : explications dans le cadre de lianes haut `loading-card.webp`, « PRESS TO PLAY » dans le cadre allongé `loading-prompt.webp`. Texte et illustration placés dans la ZONE INTÉRIEURE mesurée de chaque cadre (`LOADING_SCREEN.cardInner` / `promptInner`), jamais un étirement du dessin ; le texte est mesuré puis réduit pour tenir (`FitText`).
- **Champ WIN = total du round, toujours** : dernier `setTotalWin` + gain en cours du spin (`updateTumbleWin` / `setWin`), borné au `max_win` publié ; il ne redescend jamais et finit sur `finalWin`. Les panneaux Big / Mega Win montrent le gain du SPIN (`setWin`). Fin de Bonus : panneau et décompte sur le total du round, spin déclencheur compris (`freeSpinEnd.amount` ne porte que les Free Spins). Vérifié sur les 104 books du Debug Panel.
- **Écran de chargement en portrait** : la carte d'explication n'affiche pas l'illustration ; c'est la largeur qui limite la taille du texte, il gagne ~45 %.
- **Version du frontend** : `GAME_VERSION` (`config.ts`, affichée dans les réglages), alignée sur `package.json`. À monter à chaque dépôt sur Stake.
- **Plateau rétabli en fin de pari** (`finalWin` → `winFramesHide` + `boardRestore`) : un gain maximal arrête la cascade, la dernière connexion restait à l'écran jusqu'au spin suivant. Après un gain maximal, la jauge de charge se referme aussi (`resetCharge`) ; après un spin normal, elle garde sa valeur jusqu'au spin suivant.
- **Pixi sans `eval`, en WebGL** : la page de jeu Stake interdit `eval` (écran noir en staging). `stateApp.ts` importe `pixi.js/unsafe-eval` ; ce module ne marche bien qu'en WebGL (en WebGPU, rendu corrompu sur vrai GPU, vérifié) : `pixi-svelte` est donc réglé sur `preference: 'webgl'`. Originaux dans `source-assets/bite-bloom/ui/loading-*-frame.png`.
- **Gain maximal mis en avant** : première carte de l'écran de chargement
  (« WIN UP TO 10,000× YOUR BET », tenue `firstSlideMs` pour passer après le
  loader Stake) et première astuce du texte défilant. Valeur lue dans
  `config.ts` (`MAX_WIN_MULTIPLIER`, `max_win` du Math), jamais saisie.
- **Règles d'approbation Engine** (revue du 2026-10-11) :
  - pas de chargeur « Powered By Stake engine » (#275) ;
  - zoom désactivé (viewport + `touch-action`, #223) ;
  - guide des commandes et mention légale complète dans les règles (#235, #185) ;
  - dialogue d'achat avec le montant réel (#31) ;
  - textes joueur (règles, table des gains, menus, fenêtres de confirmation) : phrases courtes, retours à la ligne plutôt que tirets cadratins, « · » ou deux-points en série. Convention de style Gogold, pas une exigence Stake. Les fenêtres de confirmation respectent les `\n` (`gogold-modals.css`) ;
  - vocabulaire social : `src/game/wording.ts` (`word(normal, social)`). Barre et menus GoGold : PLAY, GET BONUS, Win table (`gogold-ui`, `theme.ts`) ;
  - replay : bandeau mise / coût réel et bouton REPLAY (`ReplayPanel`, #173/#174), Buy Bonus masqué (#171) ; une ligne compacte en popout 400×225 (#243) ;
  - solde insuffisant expliqué par un bandeau (`BalanceNotice`, #222) ; aucun pari n'est envoyé ;
  - connexion impossible : l'écran de chargement affiche « CONNECTION LOST. PLEASE RELOAD » et refuse de démarrer (#274) ;
  - clavier (`GameHotkeys`, remplace `EnableHotkey`) : Espace ignorée quand une fenêtre ou le menu est ouvert, ou si la juridiction la désactive (#228). Le RELÂCHEMENT, lui, est toujours transmis : perdu, le SDK se croit en appui long et remise sans fin. Corrigé dans EYE SEE YOU (2026-12-10 : fenêtre ouverte, perte du clavier, répétition automatique ignorée) ; **à reporter dans BITE BLOOM**, qui a la version d'avant ;
  - mise refusée (`actor.ts`, EYE SEE YOU) : `onNewGameError` repose le dernier plateau ; `settle()` sans argument, comme dans le sample, vide la grille ;
  - reprise en plein bonus (`createBonusSnapshot`, EYE SEE YOU) : l'état atteint est posé directement ; rejouer `freeSpinTrigger` réannonçait le palier et les free spins de départ. SKIP qui échoue garde la fenêtre ouverte.
- **Wild collant** (décision produit) : le Wild principal NE TOMBE JAMAIS
  pendant une cascade — il ne bouge qu'en se téléportant (`wildMove`). Règle
  du Math (`keep_wild_in_place`, `math/games/0_0_bite_bloom` : la colonne
  recomposée par le tumble Stake est réordonnée, les autres symboles
  traversent le Wild) reproduite à l'identique par `tumbleBoardFinal`
  (`stateGame`) pour la chute et le `boardSettle`. ⚠️ Les deux côtés vont
  ENSEMBLE : avec des books produits avant ce changement (Wild qui tombe dans
  ~27 % des déplacements), l'écran diverge du Book. Effet mesuré sur la valeur
  brute : base ≈ 0, Bonus +19 % (10 000 spins, mêmes graines) — rééquilibrage
  et republication du Math nécessaires.
- **Vie des symboles au repos** (retour d'évaluation Stake, 5,7 / 9 :
  « symbols are static ») : boucles de repos du rig AMPLIFIÉES ×2,6
  (`IDLE_GAIN`, `rig/symbol_motion.py`) et un GESTE par boucle — tassement,
  petit bond, frétillement (`accent`) — à un moment différent pour chaque
  symbole (phase de `symbolRhythm`), jamais toute la grille ensemble ;
  respiration des premiums 12 → 30 % de leur `hit` (`premium-spine.py`) ;
  Super Wild 2,5 → 5 % ; vitrine au repos (`IDLE_SHOWCASE`) toutes les 1,5 s,
  deux symboles à la fois, dès 1,2 s après le spin (avant : 2,8 s, un seul).
  Anciennes animations : `source-assets/bite-bloom/symbols/runtime-before-alive/`.
  **Calme pendant les hits** : dès la première connexion d'un tirage
  (`stateWinFx.calm`), le poids de la boucle de repos (`alpha` de la piste 0)
  fond à 0 en 300 ms — Spine ramène chaque symbole à sa pose neutre, rien ne
  gigote autour des cases mises en avant (respiration du Super Wild comprise).
  Retour de la vie en 700 ms au tirage suivant ou au retour au repos du jeu
  (`WIN_FX.calm`). Les actions (gain, effacement, atterrissage) jouent à plein.
- **Arrivée des rouleaux** (`SPIN_OPTIONS_DEFAULT` / `_FAST`, `ReelSymbol`) :
  le rebond de `createReelForCascading` (Stake) est COUPÉ par ses options
  (`symbolFallInBounceSizeMulti: 0`) — il posait le symbole au-dessus de sa
  case puis l'y ramenait en `backOut` (90 ms, rattrapage sec ; à 0,5 case
  ralentie par `SPIN_PACE`, la grille semblait même se « réajuster »).
  Le symbole arrive à pleine vitesse sur sa case, le ressort de `SymbolWrap`
  l'écrase, et `ReelSymbol` joue les rebonds de la cascade
  (`CASCADE_DROP.bounces`) en décalage décoratif dès l'état `land` : même
  atterrissage au spin (Base Game comme Bonus) et en cascade. Aucune ligne du
  SDK modifiée.
- **Polices GoGold en ligne** (`packages/gogold-ui/src/fonts.ts`) : le build
  Stake intègre les fichiers importés en `data:` (`assetsInlineLimit:
  Infinity`), et la CSP du serveur Stake Engine (`font-src 'self'
  https://fonts.gstatic.com`) refuse les polices `data:` — la barre
  s'affichait en police de secours. Les polices sont donc décodées et données
  en OCTETS à `FontFace` (aucune requête, hors CSP). Vérifié contre la même
  CSP ; visible en ligne au prochain déploiement.
- **Textures résidentes** (`KeepTexturesResident`) : le ramasse-miettes de textures de Pixi est coupé. Contrepartie gérée à la main : les images propres à l'écran de chargement (`loading`, `loading-card`, `loading-prompt`, `multiplier-cell-card`, ~12 Mo décodés) quittent la carte graphique à sa fermeture (`source.unload()`, renvoi automatique si elles resservent), le hit du Super Wild est libéré au retour en jeu de base, les montées des multis ont leur cache borné. Il retirait de la carte graphique toute image inutilisée depuis ~1 min, et les réactions de Vorax, le panneau de gain ou les bandeaux étaient renvoyés à la carte en pleine animation (à-coups).
- **Envoi d'avance à la carte graphique** (`game/gpuUpload.ts`, `PrepareSystem` de Pixi, activé par l'import `pixi.js/prepare`) : Pixi n'envoie une texture qu'au premier rendu qui la dessine. Dès le chargement fini, `KeepTexturesResident` envoie tout ce que le loader du SDK a chargé pendant l'écran « PRESS TO PLAY » ; les séquences chargées à la demande (hit du Super Wild, montées des multis) ne sont déclarées prêtes qu'une fois envoyées. Avant : gel à chaque changement de planche en plein hit du Super Wild (4 planches de ~13 Mio), et au premier hit du Wild, premier Bonus, première célébration.
- **Compteur de charge : la fleur s'ouvre à la connexion** (`ChargeMeter`, `chargeMeterAnnounce`) : `winInfo` transmet la charge du `wildMove` de la même cascade (lue dans le Book, `chargeAfterConnection` ; ordre vérifié sur les 130 `wildMove` des books de dev : `winInfo → updateTumbleWin → updateGrid → wildMove → tumbleBoard`). La fleur s'ouvrait avant à la fin du vol du Wild, ~3 s plus tard (mesuré : annonce 1,9 s avant le départ du vol). La charge affichée est le maximum de la charge annoncée et de celle du Wild du plateau ; l'annonce s'efface quand le Wild la porte, et au retour au repos.
- **Profondeur et vignetage** (`SymbolDepth`, `SYMBOL_DEPTH` ; `Vignette`, `SCENE_VIGNETTE`) : ombre douce prune sous les couches de symboles (un `DropShadowFilter` par couche, pas par symbole) et bords de l'écran assombris sur le décor seul, sous le personnage. Retour de review Stake « low quality assets » : symboles pastel à plat sur des dalles de la même lavande que le ciel. Aucun élément graphique ajouté. `TranceVignette` réutilise le même `Vignette`. Les filtres posés sur un symbole (ombre, halo `WIN_GLOW`, reflet `Shine`) reçoivent une marge `SYMBOL_FILTER_MARGIN` : Pixi mesure le symbole à sa taille de repos et rognait en carré ce qui dépassait pendant un gain. Le zoom de gain est réglé par famille (`WIN_EMPHASIS.scale`) pour que chaque gagnant tienne dans son cadre (`WIN_FRAME`) sans recouvrir ses voisins. Repos des symboles : mouvement CONTINU seulement (`rig/symbol_motion.py`, `IDLE_GAIN`, `IDLE_SWAY`) — le geste bref porté par chaque boucle rendait le plateau saccadé, il reste à la vitrine (`IdleShowcase`). Repos des premiums à 42 % de l'amplitude du `hit` (`tooling/assets/premium-spine.py`) et repos de Vorax amplifié ×3,5 (`rig/vorax.py`, `IDLE_GAIN`). Barre GoGold : voile dégradé sous les commandes (`BarScrim`, `THEME.scrim`) et boutons plus denses, le flou d'arrière-plan du kit n'existant pas en Pixi.
- **`FrameAnimation`** : écart de temps borné à 0. Le premier horodatage de `requestAnimationFrame` précède le montage : la position devenait négative, Vorax jouait à l'envers avec des images manquantes (erreurs `Sprite key "undefined"` à chaque image).
- **Cases à multiplicateur v8** (`MultiplierGrid`, `MultiplierCell`,
  `multiplierAnimations.svelte.ts`) : pack « Bite_Bloom_Multipliers_v8 ». Toute
  la pierre prend la couleur du palier (sarcelle ×2 → rouge flamme ×4096). Deux
  calques par case, plus la lueur : `back` (pierre) SOUS le symbole, au-dessus des dalles
  classiques ; `front` (rebord sculpté, chiffre, lueurs) lui aussi SOUS le
  symbole (décision produit : le multi est attaché à la case, le symbole passe
  devant, zoom de gain compris). Case sans multi : dalle pleine (`BoardCells`), jamais de ×1.
  Montée d'un palier : l'animation image par image du pack, les deux calques au
  même index (30 images/s au lieu de 60, 0,5 s ; 0,7 s vers ×4096). Retour à la
  case classique, saut de plusieurs paliers (×32 SPINS) ou montée pas encore
  chargée : la transition dessinée du lecteur du pack (vague du bas vers le haut
  avec bande de lumière, fondu du premier plan). Valeurs du Book uniquement,
  aucune valeur intermédiaire.
  **Lueur** (ajout Gogold, `mcell-glow`, `MULTIPLIER_CELL.glow`) : lumière
  additive de la couleur du palier sur les bords de la pierre et halo doux
  au-dehors, au-dessus de toutes les pierres et sous les symboles ; plus forte
  à chaque palier, elle respire (2,4 s) ; dès ×256, des éclats montent le long
  des bords (ceux des transitions du pack). Les illustrations des multis
  (règles, chargement, carte x32) portent la même lueur.
  **Écart au chargement d'assets** : les douze montées (~10 Mo décodés chacune)
  sont chargées À LA DEMANDE par `PIXI.Assets` (le chargeur de `pixi-svelte`),
  cache borné (toutes sur ordinateur, 5 sur écran tactile) ; ×2, ×4, ×8
  préchargées. Toutes chargées d'office, elles pesaient ~125 Mo (313 Mo dans le
  pack, profil 256 à 60 images/s). Une montée pas prête ne bloque rien.
  Les images des montées sont FONDUES entre voisines (position continue,
  comme `FrameAnimation`) : à 30 images/s, elles saccadaient.
- **Décor** (`Background`, `BackgroundAtmosphere`) : deux Spines peints par
  l'artiste, JOUR en jeu de base et NUIT en Bonus (`worldDay` / `worldNight`,
  `ambient_loop`, fondu croisé), voir `docs/ASSETS.md` ; cadre du plateau
  fixe (`BoardFrame`, sprite `boardFrame`). Atmosphère additive
  générée par le code (`atmosphereTextures` : un point de lumière doux et un
  rayon, aucune image) — halos des lunes et brume d'horizon qui respirent
  derrière le premier plan, rayons obliques qui pulsent et poussière en trois
  profondeurs devant lui, plus vive dans les rayons. Réglages :
  `BACKGROUND_ATMOSPHERE` (Base crème ; Bonus clair de lune, halos sur les
  deux lunes du décor de nuit). L'ancien filtre d'ombres de
  nuages (`WorldLightFilter`) est retiré : il ne s'affichait pas.
- **Vorax** (`MainCharacter`, `VoraxDirector`) : un Spine (`spines/vorax`). Respiration `breathe` en boucle permanente ; `idle_curieux` de temps en temps (toutes les 9 à 17 s, tiré au hasard) ; `video_rebuild` (le croc) sur une connexion gagnante (`boardWithAnimateSymbols`), 6 fois sur 10 au plus et pas plus d'une fois toutes les 9 s. Une réaction se joue en entier puis le repos reprend, mélangé sur 0,35 s. Réglages : `MAIN_CHARACTER.spine`. Posé sur le dallage (`BACKGROUND_ART.groundRatio` 0,83) par son os `root`. À droite de la grille sur les layouts couchés, sauf sur un téléphone couché dont la barre GoGold se scinde (`minLandscapeWidth`). Portrait : la plante sort de derrière le plateau, retournée vers la fleur de charge et coupée au ras des cases (`MAIN_CHARACTER.portrait`). Chargé partout : une page 2048 (0,54 Mo, ~16 Mio décodés). Le logo suit (`GAME_LOGO.stacked`), et le fond portrait est décalé sur la partie gauche de la peinture (`BACKGROUND_ART.portraitPan`), dont le centre n'est que du ciel.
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
- **Colonne de gauche** (`getLeftColumn`) : logo Bite Bloom (`GameLogo`),
  mesuré depuis le bord VISIBLE du cadre. En portrait, empilés
  au-dessus du plateau (`getStackedTop`) ; le logo s'efface sur les téléphones
  courts plutôt que de recouvrir le plateau. La tablette a des bandes latérales
  pour eux (`MAIN_SIZES_MAP.tablet` élargi).
- **Barre de jeu** : la barre GoGold (`packages/gogold-ui`). L'espace de
  design paysage passe de 966 à 1030 de haut : la barre compacte du kit est
  plus haute que l'ancienne barre fleurie, le cadre passait sous le Spin.
- **Déplacement du Wild** : il s'efface de sa case et réapparaît sur la cible.
- **3e connexion (bait)** : zoom GLOBAL borné à la place libre (le plateau
  reste entier ; nul en portrait), très léger tremblement ; TOUT L'ÉCRAN
  s'assombrit (voile prune, texture générée une fois par bait, au-dessus de la
  machine : `zIndexes.baitVeil`) sauf le Wild, éclairé par une ouverture en
  dégradé, et les pétales vectoriels convergent vers lui (`cameraZoom`, `WILD_TENSION.focus` /
  `.suspense`) ; la cascade suivante attend (~1,5 s). À 3/4, les bords de
  l'écran s'assombrissent en battant (prune, plus de halo rose).
- **Heure seule** en haut à gauche (`GameName`) : le nom du jeu est déjà porté
  par le logo.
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
- **Animations propres à chaque symbole.** Le rig des symboles est généré
  (`tooling/assets/rig-spine-mesh.py` + spec `apps/bite-bloom/rig/symbol_motion.py`,
  voir `docs/ASSETS.md`) : la plante mord, l'orchidée s'ouvre, la phalène bat
  des ailes, la carapace du scarabée se soulève… `Symbol` joue
  `<action>_<skin>` si le squelette CHARGÉ la contient, sinon l'action commune
  du pack (une animation absente ne lèverait jamais `complete` et figerait la
  cascade). Durées inchangées : land 0,4 s, win ≈ 0,6 s, clear 0,36 s.
  Fondu de 0,08 s entre états (`SYMBOL_MOTION.mixSeconds`) sans divergence du
  SDK : `SpineTrack` pose une piste vide jamais appliquée, que Spine remplace
  en mélangeant depuis l'animation précédente.
- **Reflets** (`Shine`, `ShineFilter`, `stateShine`, `SHINE`) : une bande de
  lumière balaie LENTEMENT (1,4 s) en diagonale UN symbole au repos à la
  fois, toutes les 7 à 12 s, force 0,16 ; la grille entière toutes les 14 à
  20 s (`BOARD_LIGHT`, 0,14) ; le BUY de la barre toutes les 7 s. Atténués à la
  demande : trop de reflets passaient en même temps. Le logo porte son propre
  reflet, dans son Spine (`apps/bite-bloom/rig/logo_sheen.py`). Filtre WebGL maison découpé à la silhouette
  (lumière × alpha du dessin), posé uniquement pendant le passage ; shader
  préchauffé au montage (sinon ~40 ms au premier reflet). Rien à voir avec
  l'ancien reflet des boutons, retiré à la demande.
- **Mouvement des symboles** (`SymbolWrap`, `IdleSync`, `symbolRhythm`) : la boucle de
  repos ne s'arrête jamais — elle tourne pendant la chute, l'atterrissage et les
  changements de calque, recalée à CHAQUE image sur une horloge commune (rythme
  fixé par le nom du symbole et sa colonne). Une instance recréée montre donc
  exactement la pose de la précédente. L'atterrissage ne joue plus le `land` du
  rig (retour à la pose neutre puis symbole figé : « il se remet en place ») ; le
  rebond vient du ressort de `SymbolWrap` (étirement en tombant, écrasement à
  l'arrêt).
- **Chute de cascade** (`TumbleBoard`, `CASCADE_DROP`) : gravité (`quadIn`,
  durée en √distance), vague de gauche à droite et du bas vers le haut, puis
  deux rebonds décroissants (10 % puis 3 % d'une case). La chute arrive à
  pleine vitesse : c'est ce qui donne au ressort de `SymbolWrap` son
  écrasement à l'impact (un `backOut` arrivait sans vitesse, d'où un arrêt
  net). `cascade_land` sonne au premier impact. `land` ne sert plus qu'à l'apparition sur place de la Rage (état
  `appear`).
- **Symboles premium** (`PREMIUM_SPINES`, `PREMIUM_MOTION`, `Symbol`) : H1 à
  H4 jouent chacun leur propre squelette Spine au lieu d'une skin du
  squelette commun. Au gain : leur `hit` dessiné (1,8 s, à sa durée d'origine ;
  seul le turbo du SDK l'accélère) ; au repos : `idle` ; `land` / `clear` comme les autres symboles.
  Une animation absente ne lèverait jamais `complete` : les quatre squelettes
  ont les quatre animations (`premium-spine.py`).
- **Entrée en Bonus** (`BonusTransition`, `BONUS_TRANSITION`) : après les
  symboles du déclenchement, rideau de feuillage (Spine `transition-bloom`,
  3 s, en « cover » sur l'écran, hors turbo). Le handler `freeSpinTrigger`
  attend que le rideau COUVRE l'écran (1,0 s), bascule alors le mode (fond
  Bonus, musique) et pose « N FREE SPINS WON » SOUS le rideau (zIndex 60 >
  bandeau 50) : l'annonce se découvre à la réouverture, jamais par-dessus.
  SORTIE (`freeSpinEnd`) : le gain du Bonus s'affiche d'abord (grand panneau
  qui monte jusqu'au total si son `winLevel` en mérite un, sinon « BONUS
  COMPLETE »), puis « CLICK TO CONTINUE » (clic ou Espace). Au clic, le rideau
  se ferme par-dessus ; écran couvert : gain retiré (`winPanelHide`,
  `freeSpinOutroHide`), Base Game (fond, musique, compteur), et le rideau se
  rouvre sur le jeu de base.
- **Gros gains** (`WinPanel`, `winCelebration.ts`, pack « Floraison des
  gains ») : la célébration PASSE PAR CHAQUE PALIER jusqu'à celui du Book —
  un Max Win s'ouvre en Big Win puis devient Super, Mega, Epic et Max. Le
  décompte est découpé aux SEUILS d'entrée des paliers (`WIN_TIER_ENTRY` de
  `winLevelMap.ts`, RECOPIÉS de `get_win_level` du Math SDK : `standard`
  pour un spin, `endFeature` pour un total de Bonus, plafond du jeu pour le
  Max — ils ne servent qu'au rythme, le palier final reste le `winLevel` du
  Book ; à resynchroniser si le Math change ses tables). Le montant prend son
  élan, défile à vitesse CONSTANTE (lisible), FREINE à l'approche du seuil
  (`WIN_PANEL.climb.count` ; chaque tranche dure au moins `minSliceMs`), s'y arrête (`WIN_PANEL.climb`, roulement
  coupé — on croit que c'est fini), puis la couronne REBONDIT au palier
  suivant et le montant repart. Un appui passe au palier SUIVANT (montant posé
  sur son seuil), jamais directement au dernier. Poses du pack (couronne qui
  grandit, ailes dès Super, floraison arrière en Epic et Max, titre peint qui
  s'échange), rebond renforcé de la couronne et du montant. Pas de forme
  ovale (refusée) : ni halo ni anneau du pack, ni fond sombre sous le
  montant. La musique de la machine est COUPÉE pendant le
  panneau (`AUDIO_MIX.levels.win`, retour à `finalWin` / `reveal`) : seuls les
  sons du gain jouent (`WIN_TIER_AUDIO`) — carillon d'éclosion de plus en plus
  aigu à chaque palier, bruit d'argent (`win_rollup`) un demi-ton plus haut à
  chaque palier (`soundRate`, `sound.rate` du SDK) ; total atteint, quel
  que soit le palier : le bruit d'argent CONTINUE à la vitesse du palier final
  jusqu'à la fermeture du panneau ; transe plus forte et un émetteur
  de pétales de plus. Stories : `MODE_BASE/bookEvent → setWin — montée
  jusqu'au Mega Win / Max Win`.
- **Particules** : seuls les pétales et feuilles VECTORIELS d'origine (planche
  `petals`) — panneau de gain, bandeau Free Spins, et éclat à l'effacement des
  symboles (`ClearBurst`, `CLEAR_BURST`). Planches `glints` / `poof` et pétales
  découpés retirés (archivés dans `source-assets/bite-bloom/fx/`).
- **Gros zoom au hit** (`WIN_EMPHASIS.scale` 1,5 ; Wild `wildScale` 1,18, déjà
  plus grand que les autres) : les symboles qui
  connectent restent sur le calque animé du plateau (`ReelSymbol`) jusqu'à
  leur effacement, au-dessus de leurs voisins et hors masque.
- **Contour du Wild** (`SHINE.orbit`, `ShineFilter.orbit`) : quand le Wild
  connecte, une lumière fait le tour du bord de son dessin, du haut au milieu
  dans le sens horaire jusqu'à son point de départ (1,3 s). Lumière appliquée
  au dessin, aucun élément ajouté.
- **Logo** (`GAME_LOGO`) : 255 de large, respiration au repos (`idle`).
- **Montant de chaque connexion** (`ConnectionWinText`, `CONNECTION_WIN_TEXT`) :
  un texte par connexion du `winInfo` (montant `win` du Book, posé sur sa case
  `meta.overlay`), qui apparaît avec un rebond, reste lisible puis s'envole en
  s'effaçant. Couleur et taille selon le gain en multiple de la mise (échelle
  log 0,2× → 50×) : blanc, jaune, orange, rouge. Police de l'UI (Montserrat
  700), moins grasse que Lilita One.
- **Audio : une phrase musicale par étape** (`Sound`, `PHRASE_NAMES` dans
  `game/sound.ts`) : les stings joués une fois (1,4 à 7,8 s : anticipation,
  déclenchement et transition du Bonus, fin du Bonus, retour au jeu de base…)
  sont coupés par un fondu de 160 ms (`AUDIO_MIX.phraseCutMs`) à chaque
  changement d'étape : début de spin (`reveal`), déclenchement du Bonus
  (`freeSpinTrigger`) et retour au jeu de base (`freeSpinEnd`). En turbo ou en
  cliquant pour passer, `sting_bonus_end` jouait encore sous `music_base`, et
  `sting_bonus_transition` sous les premiers Free Spins. Mesuré en jeu (Howler
  instrumenté) : plus aucune phrase ne déborde, une seule musique à la fois, et
  `win_rollup` toujours arrêté.
- **Audio : enchaînement des musiques** (`Sound`, `AUDIO_MIX.musicOutMs` /
  `musicInMs` / `riseDuration`) : au changement de mode, l'ancienne musique
  s'efface (0,7 s), puis la nouvelle part de zéro et monte (2,2 s) jusqu'au
  niveau du mix. Avant : coupure sèche, et la nouvelle piste surgissait à plein
  niveau par-dessus le jingle de transition. Pas de vrai fondu croisé :
  `players.music` du SDK met en pause les autres musiques dès qu'une piste
  démarre. Le fond REMONTE en 1,1 s (fin d'un gros gain) et descend en 0,32 s.
  La remontée d'après la phrase d'accueil est annulée dès que le jeu pose un
  mix (elle rallumait la musique sous un gros gain des premières secondes).
  Départ des rouleaux : `reel_spin`, le son `sfx_btn_spin` du sample Stake
  `apps/lines` (extrait de sa banque, source dans
  `source-assets/bite-bloom/audio/stake-sample/`), joué UNE fois au `reveal`
  comme dans le sample ; l'ancienne boucle de roulement du pack (`reel_loop`)
  et le souffle `spin_start` sont retirés de la banque (ancienne banque :
  `source-assets/bite-bloom/audio/runtime-before-reel-spin/`).
- **Modes de spin — WILD SPINS et x32 SPINS** (modes Math `wild_spins`,
  `spin_x32`, voir `docs/MECHANICS.md` §10) : deux modes Stake à activer
  (`type: 'activate'`), en tête du panneau d'achat et en turquoise — ce ne sont
  pas des achats instantanés. Un clic les active sans confirmation (le panneau se
  ferme), ils restent actifs à chaque spin, jeu automatique compris, jusqu'à ce
  que le joueur les désactive dans le panneau ; un seul à la fois. Le SDK
  multiplie le coût du spin (champ BET) ; la plaque BUY s'entoure de turquoise.
  x32 SPINS (`SpinModeGrid`) : à l'activation, toutes les cases passent à ×32
  en vague rapide depuis le centre (`multiplierGridBoost`, `MULTIPLIER_BOOST`,
  son `multiplier_up`) ; la grille ×32 reste
  affichée au repos et disparaît à la désactivation. Pendant un spin, la grille
  est celle du Book ; à la fin du round (`finalWin`), mode toujours actif, elle
  n'est ni masquée ni vidée : chaque case reprend ×32 sur place (les cases
  montées à ×64 et plus se transforment, les autres ne bougent pas). Le texte « plus de 3 fois plus souvent » est sous la mesure
  (×3,4).
  Mode actif : la case BET de la barre passe en turquoise, cadre qui respire,
  étiquette « <MODE> PER SPIN » (nom foncé, PER SPIN plus clair) et croix qui coupe le mode sur place
  (`SpecialBetFrame`, règle Engine #31), sur ordinateur et téléphone.
- **Petits écrans (revue Engine du 17/10)** : `html`/`body` à 100 % sans
  défilement (le canvas en ligne laissait 4 px, #227) ; plaque BUY au-dessus de
  la barre quand la place manque à côté (popout 400 × 225) ; cartes du menu
  d'achat qui passent à la ligne, menu qui défile ; en replay, le plateau
  réserve l'UI de replay de Stake et le bandeau `ReplayPanel`, plus la barre
  GoGold (#243).
- **Pouvoirs lisibles** (`FEATURE_FX`) : Rage — le Wild SAUTE au centre
  (`FEATURE_FX.rage.leap`, `WildFlight`) : il se ramasse, vole en parabole de
  gravité en venant vers l'écran, s'écrase à l'impact, image tenue 90 ms
  (hit-stop), puis rebondit ; au même instant tremblement (`shakeBoard`), onde
  et TRAMPOLINE (`FEATURE_FX.rage.trampoline`, `stateRageFx`, état
  `rageBounce`) : en vague depuis le Wild, chaque case de l'ancien plateau
  encaisse, bondit vers le joueur, reste suspendue, retombe en s'effaçant, et
  le symbole du Book tombe de l'écran sur sa case (`boardRageRenew`, un seul
  rAF pour les poses et les échanges, `settle` du Book à la fin) ; Wild
  Split — les Wild apparaissent un par un sur leur case, en grand, puis
  rebondissent à la taille d'une case (`boardWildPop`,
  `FEATURE_FX.split.pop`) ; Wild Surf — un pas toutes les ~0,5 s
  (`WILD_SNAKE_STEP_DURATION`). Toutes les durées suivent le turbo du SDK. Les
  positions et le plateau restent ceux du Book.
- **Musique** (`Sound.svelte`) : une seule piste à la fois, les autres ARRÊTÉES
  (plus mises en pause : la reprise d'un sprite en boucle sur le Howl partagé
  est fragile) ; les boucles de rouleaux et de décompte sont coupées à chaque
  retour au repos et à la fermeture du panneau de gain.
- **Pouvoir accéléré au clic** (`statePower`, `PowerSkip`) : pendant un pouvoir,
  un clic n'importe où ou Espace ferme l'annonce et joue la suite 4 fois plus
  vite (`POWER_SKIP_PACE`). Chaque étape est jouée, dans l'ordre.
- **Annonce des pouvoirs** : illustration fixe du pouvoir (`rage-start`, `snake-start`, `split-start`) à côté de son texte ; les poses Spine animées ont été retirées.
- **Retours Engine du 2026-11-28** :
  - x32 Spins (et Wild Spins) : l'activation passe par la fenêtre de confirmation du SDK, comme un achat (`GoGoldBuyBonusMenu.choose`) ; la désactivation reste d'un clic ;
  - Autoplay : « Advanced » toujours ouvrable, même avec un mode de spin actif ([DIVERGENCE GOGOLD] `components-ui-html/AutoSpinsAdvanced.svelte`) ;
  - monnaies sociales : XEC s'affiche SC comme XSC, XGC → GC ([DIVERGENCE GOGOLD] `utils-shared/amount.ts`) ;
  - rechargement en plein tour : un gain de jeu de base ne ferme plus son round qu'APRÈS sa présentation ([DIVERGENCE GOGOLD] `utils-xstate/createPrimaryMachines.ts`) ; au chargement, un round encore ouvert ouvre une fenêtre « Round in progress » — Watch round (rejoué en entier) ou Skip (`endRound`, solde, dernière grille) : `ResumeBet.svelte`. Aucun Bonus ne se perd : un round ouvert est toujours repris ou clos ;
  - mode social : « paying », « costs », « price », « real cost » remplacés (`word`) dans les règles, la table des gains et les fenêtres de confirmation ;
  - règles : section Super Wild, tableau des différences Bonus / Super Bonus, mention « Powered by Stake Engine™ » dans l'avertissement final ;
  - Replay : fenêtre AVANT le lancement (mode du jeu + nom Math, mise de base, multiplicateur de coût, coût total, multiplicateur de gain, gain total, vocabulaire social, devise de la session) ; le replay ne démarre qu'au clic (`ReplayPanel.svelte`, `ResumeBet.svelte`) ; pendant le replay, un bandeau garde le mode, la mise, le multiplicateur appliqué et le coût total ; en popout S (400 × 225) la fenêtre passe en deux colonnes pour que « Start Replay » reste visible ;
  - petite fenêtre (popout) : la fenêtre du menu se réduit pour ne plus sortir par le haut (`gogold-ui/MenuPanel.svelte`) ;
  - mises : le menu propose tous les niveaux de la session, sans plafond de boutons, et la jauge comme + / − vont jusqu'au dernier niveau ([DIVERGENCE GOGOLD] `components-shared/Authenticate.svelte`, `components-ui-html/BetMenuAmountGrid.svelte`, `state-shared/stateBet.svelte.ts`).
- **Cadre bioluminescent et Vorax (2026-11-27)** : nouveau cadre du plateau avec ses lumières (`BoardLights` : capsules qui respirent au repos, vague dorée à chaque début de gain — `stateWinFx.active` —, éclairage violet et menthe pendant le Bonus), voir `docs/ASSETS.md`. Vorax ne réagit plus aux gains : le croc `video_rebuild` est retiré de `VoraxDirector` (à la demande, animation jugée mal faite).
- **Éclosion des fleurs de charge (2026-11-27)** : à l'impact, la fleur CLAQUE (grossissement, rebond, balancement, étirement), de plus en plus fort de la 1re à la 4e (`CHARGE_METER.pop`) ; à la 4e, les trois autres rebondissent en vague. Trois fleurs ouvertes : le 4e bouton bat comme un cœur et frissonne (`CHARGE_METER.awaited`). L'étincelle, les halos et le pollen en CERCLES sont retirés (jugés « slop ») : la connexion est portée par un shader `src/game/filters/sapFilter.ts` — un filet d'EAU dessiné en cartoon (contour bleu nuit, corps azur, reflets qui filent, ondulation, tête en goutte) qui part du Wild, suit l'arc jusqu'au bouton et s'y engouffre, puis une gerbe de gouttes en larme qui jaillit du cœur de la fleur (`CHARGE_METER.sap`). Son : la phrase d'anticipation (lancée à la 3e connexion, 4,4 s) est COUPÉE à l'éclosion de la 4e fleur, et `playWildMove` attend cette éclosion (`chargeMeterWait`) puis `CHARGE_METER.fullHoldMs` avant de rendre la main : le carillon de la 4e fleur et la fin de l'anticipation ne débordent plus sur le jingle du Bonus.
- **Barre GoGold en matière (2026-11-27)** : boutons en dégradé prune avec reflet, ombre et contour or, Spin mis en avant comme seul bouton DORÉ (flèches prune, reflet, double anneau pulsant), plaque derrière BALANCE · WIN · BET — dans le kit commun `packages/gogold-ui` (voir son README), valable pour tous les jeux.
- **Flammes et halo des multiplicateurs (2026-11-27, à la demande)** : shader GLSL maison `src/game/filters/multiplierFlameFilter.ts`, UN filtre sur un quadrilatère couvrant la grille (calque `zIndexes.multiplierFlames`, sur la pierre, sous la lueur, les chiffres et les symboles), alimenté par `MultiplierGrid` (niveau log2 et couleur du palier par case, fondu pendant les montées). Halo intérieur + extérieur pour tout multiplicateur ; flammes cartoon (bord rouge sombre, corps orange relevé par la couleur du palier, cœur jaune) qui montent du bas et des côtés, dès ×2 (quelques langues au-dessus du chiffre, un peu plus discrètes) jusqu’à la case entièrement en feu à ×4096. WebGL seulement (comme `shineFilter`) ; tableau d'uniformes lu par boucle (le pilote peut compiler en GLSL ES 1.0). Changement de palier : REMPLISSAGE — les flammes partent de leur état actuel et montent doucement jusqu'au nouveau (niveau, présence et couleur glissent ensemble, `MULTIPLIER_FLAMES.fillMs` 1,1 s) ; elles naissent de rien sur une nouvelle case et retombent à zéro quand le multiplicateur disparaît. Vitesse de défilement du bruit CONSTANTE : liée au palier, elle faisait trembler les flammes à chaque changement.
- **Pouvoirs Rage et Wild Surf refaits (2026-11-26, vidéo)** : Wild Surf = glisse CONTINUE (courbe lissée par les centres des cases du Book, accélération / freinage, le Wild surfe plus gros, penche dans les virages et ondule ; `FEATURE_FX.snake.surf`), cases traversées converties en `land` (rebond + geste), arrivée écrasée + hit-stop + secousse brève ; traînée de ronds retirée, `WILD_SNAKE_STEP_DURATION` supprimé. Rage = plus d'éclat blanc plein cadre à l'impact ; trampoline sans fondu croisé (l'ancien symbole se résorbe opaque, le nouveau tombe d'au-dessus de sa case et s'écrase : `FEATURE_FX.rage.trampoline`, `ragePose`).
- **Analyse vidéo du 2026-11-26 (Wild Split, gains)** : (1) annonce des pouvoirs ramenée de 5,5 s à 2,6 s (`FREE_SPIN_BANNER.featureHoldDuration`), personnage animé (`artLife` : sauts, bascule, écrasement) ; (2) LA DIVISION : chaque Wild temporaire part du Wild d'origine et vole en cloche jusqu'à sa case (`boardWildPop` avec `from`, `FEATURE_FX.split.fly`), puis joue son atterrissage ; (3) Wild temporaires pleins (`WILD_TEMPORARY` : opacité 1, taille 0,94 au lieu de 0,72 / 0,88, lus « délavés ») ; (4) danse du gagnant en attente de la cascade (`WIN_FX.hit.dance` : sauts, bascule alternée, écrasement), tenue pendant l'effacement.
- **Retour Stake « The symbol animations feel limited, making the game appear too static » (2026-11-23)** : (1) le plateau ne se fige plus pendant les gains — la boucle de repos des autres symboles baisse à 55 % au lieu de 0 (`WIN_FX.calm.level`) ; elle restait à 0 du premier gain jusqu'au spin suivant, cascades comprises ; (2) chaque symbole qui atterrit (rouleaux, cascade) joue son geste `land_<skin>` / `land`, puis reprend sa boucle de repos (`Symbol.svelte`, `landDone`) — le contrat `oncomplete` de `land` se résout tout de suite, timing inchangé ; (3) un gagnant qui attend la cascade (`postWinStatic`) rejoue son geste de gain en boucle à 0,8 (`WIN_LOOP`).
- **Super Wild (2026-11)** : remplacé par le Spine livré « Bite_Bloom_Super_Wild_Spine42 » (champignon bleu). Sur la grille il passe par le chemin des symboles premium (`PREMIUM_SPINES.SW`, clé `super-wild-spine` : `idle`, `land`, `hit`, `clear`) ; le sprite fixe `super-wild` reste pour le vol, les règles, le chargement et l'achat. La séquence de hit chargée à la demande (`superWildHit.svelte.ts`, `SUPER_WILD_HIT`) et le mime du sprite (`SUPER_WILD`) sont retirés. Préparation : `apps/bite-bloom/rig/super_wild.py`. L'entrée suivante décrit l'ancien visuel.
- **Super Wild** : nouveau visuel (champignon violet bioluminescent) partout où il paraît (grille, vol, règles, chargement, menu d'achat) — un seul fichier, `super-wild.webp`. Au gain, sa séquence livrée (`SUPER_WILD_HIT`, « anim-bigwild », 1,96 s, portée de 25 à 50 images/s par interpolation de mouvement, jouée une fois ; première et dernière images = pose du visuel fixe) remplace le visuel fixe et tient le contrat `oncomplete`, comme le hit du Wild ; zoom de mise en avant inchangé, battement et respiration fondus. **Écart au chargement d'assets**, comme les montées des multis : la séquence (~45 Mo décodés, 3,9 Mo) est chargée À LA DEMANDE par `PIXI.Assets` (`superWildHit.svelte.ts`) dès qu'un Book contient un `SW` (`playBet`) ou qu'un Super Wild se monte ; pas encore prête à l'entrée d'un gain, le Super Wild garde son visuel fixe et le rig invisible tient ce gain-là. Libérée au retour en jeu de base (`releaseSuperWildHit`, le ramasse-miettes de textures étant coupé). Story : `COMPONENTS/<Symbol> → super wild hit`. À la connexion, la lumière fait le tour de son contour, comme pour le Wild (`SHINE.orbit`).
- **Hit du Wild** (`WILD_HIT`, `Symbol`) : au gain du Wild ordinaire, la
  séquence livrée (`sprites/wild-hit`, 1,2 s) remplace le rig Spine, masqué ;
  c'est elle qui tient le contrat `oncomplete` — la cascade attend la fin du
  hit, qui finit sur la pose de repos. Super Wild et Wild temporaires gardent
  leur rendu.
- **Connexion** (`WIN_FX`, `stateWinFx`, `Symbol`) : quand un groupe gagne,
  les symboles qui ne gagnent pas s'assombrissent (mise au point) ; une
  VAGUE (`WIN_FX.wave`) fait partir les symboles gagnants l'un après l'autre,
  de gauche à droite puis de haut en bas — c'est l'état `win` lui-même que
  `boardWithAnimateSymbols` pose en décalé (55 ms entre deux, vague bornée à
  450 ms), donc rig, zoom, halo et hit partent ensemble sur chaque case ; sur
  chaque case : flash de brillance + reflet rapide (même filtre que les
  reflets) et pose de HIT (`WIN_FX.hit`) : anticipation (le symbole se
  ramasse), SAUT en cloche qui retombe sur le second battement, DOUBLE ZOOM (deux battements en ressort amorti, le
  second plus faible), étirement/écrasement à volume constant, frétillement
  amorti de sens alterné d'une case à l'autre, puis battement léger au rythme
  du halo tant qu'il attend la cascade (atténué pour les Wild, qui ont leur
  propre séquence). La mise au point est remise à
  zéro à chaque `reveal` (sinon le 1er Free Spin restait assombri). Tout est en parallèle de
  l'animation `win` du rig : la cascade n'attend rien de plus. Durées
  rythmées par le turbo du SDK.

## Bait de Scatter EYE SEE YOU — **[CONVENTION GOGOLD]**

Déclencheur unique : `reveal.anticipation` du BOOK (niveaux 1 à 3 par colonne,
produits par la Math). Sans anticipation dans le book, rien ne se passe. Le
frontend ne décide rien : il met en scène l'attente de la colonne que le SDK
marque `reelState.anticipating`.

| Brique | Rôle |
| --- | --- |
| `src/game/stateBait.svelte.ts` | niveaux du spin (`stateBait.levels`, posés par le handler `reveal`), réglages par niveau (`BAIT`), valeurs animées (`baitMotion`, `Tween` de Svelte), options de rotation d'une colonne anticipée (`anticipatedSpinOptions`) |
| `src/components/BaitDirector.svelte` | seul à écrire `baitMotion` : entrée, passage de colonne, issue, coupure. Repères temporels sur le ticker Pixi (pas de `setTimeout`) |
| lecteurs | `SceneDirector` (paupières, follets, décor, dilatation), `SceneBackdrop`, `Background`, `ReelSymbol`, `BoardFrame`, `PinnedWilds`, et `Game.svelte` (caméra) |

Mise en scène, en lumière et en mouvement uniquement (aucune particule, aucun
halo ajouté) :

- **Silence** : rouleaux arrêtés et décor à 42 / 37 / 32 % selon le niveau ;
  les Scatters posés restent pleins ; follets figés (`controller.still`).
- **Regard** : `widen`, puis dilatation des pupilles (clip livré `dilate`,
  appliqué en additif), puis `lookColumn<n>` ; le regard suit la colonne
  suivante. Le repos des yeux est suspendu tant que le regard est tenu
  (`baitMotion.held`).
- **Tension** : la colonne anticipée tourne à la même vitesse que les autres
  puis finit au ralenti ; elle s'arrête 2,6 / 3,0 / 3,4 s après la précédente
  (`BAIT.window`).
  Caméra : poussée de +3 / +4,2 / +5,5 % vers la colonne, appliquée par un
  `Container` PAR-DESSUS `boardLayout` / `sceneTransform` (`cameraTransform()`).
- **Escalade** : chaque Scatter qui tombe pendant le bait pulse la lumière ; le
  niveau suivant assombrit et pousse un peu plus.
- **Issue** : gain (Scatters du book) → lumière rendue en 0,14 s, caméra qui
  revient avec un léger dépassement, `stareCamera`. Raté → paupières et lumière
  qui reviennent en ~0,5 s, sans punition.
- **Turbo** : toutes les durées sont divisées par `stateBetDerived.timeScale()`.

### Arrêt rapide et juridiction

- `Board.svelte` n'appelle `enhancedBoard.stop()` que si
  `stateConfig.jurisdiction.disabledSlamstop` est faux. Le SDK charge ce drapeau
  (session RGS) mais ne le respecte nulle part ; c'est au jeu de le faire.
- Arrêt rapide pendant un bait : tout est coupé d'un coup (lumière, caméra,
  regard, follets) et le bait reste coupé jusqu'au prochain `reveal`
  (`stateBait.cut`). Le correctif `utils-slots` (tableau des divergences plus
  haut) permet d'interrompre aussi les colonnes `noStop`.
- ⚠️ Non corrigé, dans `packages/` : `ButtonTurbo` active le turbo (non
  persistant) sur `stopButtonClick`, même quand `disabledSlamstop` est vrai.

## Effets visuels EYE SEE YOU — **[CONVENTION GOGOLD]**

Langage : des formes d'ENCRE dessinées, celles de la scène (étoile à quatre
branches, trait effilé, croissant, anneau de pinceau brisé, chevron, braise),
de la couleur du pouvoir vers le crème. Refusés : bloom plein écran, flares,
particules rondes, séparation RVB, filtre par symbole.

Règles : un effet suit un vrai événement du book ; jamais sur un gain inférieur
ou égal à la mise ; un seul effet fort à la fois ; rien devant un symbole ou un
montant au-delà de l'impact ; mouvement réduit (système) → pas de secousse.

| Brique | Rôle |
| --- | --- |
| `game/vfx/ink*.ts`, `InkLayer` | textures d'encre calculées une fois, réserve de `Sprite` (pas de `ParticleContainer` : il exige `eval`, interdit par la CSP de Stake), préréglages |
| `VfxBoard` (`vfxImpact`, `vfxLand`) | impact d'un pouvoir, arrivée d'un Scatter ou d'un Wild |
| `stateImpulse` | les cases voisines s'écartent au passage de l'onde |
| `WinPlateFx`, `SceneRays` | éclat du panneau de gros gain ; rayons du décor à partir de MEGA, jamais sur les yeux |
| `setStageLight` (`stateBait`) | la salle s'assombrit sous un panneau, les yeux restent allumés |
| `stateShake` | secousse légère, MEGA et plus, 300 ms |
| `boardSheen` (`vfx/sheenFilter`) | reflet qui traverse les cases gagnantes ; seul filtre, ≤ 700 ms |
| `BonusTransition` | fumée d'entrée et de sortie du bonus : la scène change dessous |
| rituel du max win (`wincap`) | yeux fermés, noir, ouverture dans l'Éclipse, puis le panneau |

Budget : aucun filtre au repos, un seul filtre d'effet à la fois, 96 sprites
d'encre au plus (48 sur téléphone).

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
