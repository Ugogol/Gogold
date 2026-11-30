import type { RawSymbol, SymbolState } from './types';

/**
 * Espaces de design du jeu, un par `layoutType` de `utils-layout`.
 *
 * `createLayout` ne redimensionne jamais un élément individuellement : il calcule
 * un `scale` global (`Math.min(widthScale, heightScale)`) qui projette cet espace
 * logique sur le viewport réel. Toutes les proportions internes — cellule, gap,
 * symbole — sont donc conservées par construction.
 *
 * ⚠️ Le ratio de chaque espace reprend celui de l'espace STANDARD correspondant
 * de `packages/utils-layout/src/createLayout.svelte.ts` :
 *
 *   desktop    1920×1080  1,7778   ←  1316×740   1,7784
 *   tablet     1920×1920  1,0000   ←   740×740   1,0000
 *   landscape  1920×1080  1,7778   ←  1344×756   1,7778
 *   portrait   1080×1920  0,5625   ←   580×1031  0,5626
 *
 * C'est ce qui rend la bande de la barre (`gameBarBand`) stable : les deux espaces subissent
 * alors le même rapport de mise à l'échelle quel que soit le viewport, donc la
 * bande réservée à l'UI Stake ne dérive jamais. Ne pas casser cet alignement.
 */
/**
 * ⚠️ RESSERRÉS pour agrandir la grille. Ces espaces sont volontairement calés
 * au PLUS PETIT que la grille tolère, parce que `createLayout` les projette en
 * « contain » : plus l'espace logique est petit, plus le `scale` est grand, donc
 * plus la grille est grande à l'écran. Pour la même grille de 560 unités, passer
 * de 1422×800 à 1316×740 la fait gagner 8 % en pixels.
 *
 * La marge restante est mince — une quinzaine d'unités sous la grille. Réduire
 * encore ces valeurs ferait sortir le plateau de l'espace utile ; les augmenter
 * rapetisse la grille d'autant.
 */
/**
 * ── L'UI STAKE EST MONTÉE : SA BARRE EST RÉSERVÉE ───────────────────────────
 * Ces espaces étaient calés au plus juste pour une grille maximale, en
 * empiétant sur la réserve de la barre de jeu tant qu'elle était vide. Elle
 * ne l'est plus. Chaque hauteur est maintenant la plus petite qui loge, avec
 * une marge de `BOARD_EDGE_MARGIN` en haut et en bas, la partie VISIBLE du
 * cadre (`560 × overflow × BOARD_FRAME_VISIBLE`) AU-DESSUS de la barre Stake :
 *
 *   H × (1 − barre / hauteur standard) ≥ 560 × overflow × 0,935 + 2 × 6 + astuces
 *
 * (Le texte d'explication défile AU-DESSUS du cadre : `HINTS_BAND`, 24.)
 *
 *   desktop    barre 236/1080 → H ≥ 958 (+2)  barre du jeu (`GameBarWide`),
 *                                            rail entier avec sa couronne
 *   landscape  barre 236/1080 → H ≥ 965 (+1)  bande d'astuces 30
 *   tablet     barre 236/1920 → H ≥ 826 (+4)  même barre que desktop
 *   portrait   la LARGEUR limite : 560 × 1,32 × 0,935 + 12 = 704 → H = 704 / 0,5625
 *              (la hauteur y laisse déjà la place de la bande)
 *
 * Compter le cadre VISIBLE plutôt que sa texture (qui a ~3 % de vide sur chaque
 * bord) a payé l'élargissement du cadre : il s'écarte des cases sans que la
 * grille rapetisse.
 *
 * C'est le prix des boutons : la grille perd environ 20 % sur un écran
 * desktop. Les ratios restent ceux des espaces standard Stake.
 */
export const MAIN_SIZES_MAP = {
	desktop: { width: 1652, height: 960 },
	// Tablette (≈ carré) : élargi pour ouvrir deux bandes latérales au logo et au
	// Buy Bonus — sans elles ils recouvraient le plateau. Ratio 1:1 conservé.
	tablet: { width: 1140, height: 1140 },
	// 966 → 1030 : la barre GoGold (profil compact du kit) est plus haute que
	// l'ancienne barre du jeu ; sans cela le cadre passait sous le Spin.
	landscape: { width: 1652, height: 1030 },
	portrait: { width: 704, height: 1252 },
};

export type LayoutType = keyof typeof MAIN_SIZES_MAP;

/**
 * Bande haute réservée, sous l'heure, en haut de l'ÉCRAN.
 *
 * Portrait (téléphone) : la grappe de charge (droite) — le BUY est passé dans
 * la barre GoGold, au-dessus d'elle. Le logo n'est pas affiché sur téléphone. Les layouts couchés n'en
 * ont pas besoin : ces éléments vivent dans les bandes latérales.
 */
const TOP_BAND: Record<LayoutType, number> = {
	desktop: 0,
	tablet: 0,
	landscape: 0,
	portrait: 200,
};
/**
 * Bande haute réservée au TEXTE D'EXPLICATION (`GameHints`), qui défile juste
 * au-dessus du cadre. Elle descend le plateau d'autant. Couchés, l'espace de
 * design est calé au plus juste : sa hauteur l'inclut (929 → 960, grille ~3 %
 * plus petite ; paysage 966, police plus grande). Portrait : 30, entre la
 * rangée du haut (`TOP_BAND`) et le cadre.
 */
export const HINTS_BAND: Record<LayoutType, number> = {
	desktop: 24,
	tablet: 24,
	landscape: 30,
	portrait: 30,
};

/**
 * Descente de la grille sous son centrage théorique, en unités de design.
 *
 * Les espaces ayant été resserrés au plus juste, il ne reste qu'environ huit
 * unités de marge au-dessus de la grille sur les layouts couchés : elle se lit
 * comme collée au bord haut, alors que le bas de l'écran paraît vide. Ce
 * décalage rééquilibre la composition.
 *
 * ⚠️ IL EMPIÈTE SUR LA RÉSERVE DE LA GAME BAR, et c'est la seule place
 * disponible — la marge basse était tout aussi mince que la haute. Tant que
 * l'UI Stake n'est pas montée, cet espace est vide et le décalage ne coûte
 * rien. Le jour où elle arrivera, il faudra choisir : revenir à zéro ici, ou
 * rendre quelques unités de hauteur dans `MAIN_SIZES_MAP` — ce qui rapetissera
 * la grille d'autant. Les deux réglages tirent sur la même corde.
 *
 * `portrait` reste à zéro : il dispose déjà de 95 unités de marge, la grille y
 * est centrée sans être collée.
 */
export const BOARD_DROP: Record<LayoutType, number> = {
	desktop: 0,
	tablet: 0,
	landscape: 0,
	portrait: 0,
};

/**
 * Marge minimale entre le contenu du plateau (cadre en haut, TOTAL WIN en bas)
 * et les bords de l'espace de design — voir `boardLayout`.
 */
export const BOARD_EDGE_MARGIN = 6;

/**
 * Largeur maximale de bande latérale prise en compte pour placer le compteur de
 * charge et le bouton d'achat. Sur un 21:9 la place jusqu'au bord de l'écran
 * dépasse 600 unités : centrés dans toute cette bande, les deux éléments
 * s'éloignaient du plateau au point de ne plus s'y rattacher.
 */
export const SIDE_BAND_MAX = 400;

export const isMobileLayout = (layoutType: LayoutType) =>
	layoutType === 'portrait' || layoutType === 'landscape';

/**
 * Game bar MOBILE simplifiée.
 *
 * Divergence assumée vis-à-vis de `LayoutPortrait` / `LayoutLandscape` de Stake,
 * qui empilent en bas d'écran un drawer complet (menu, buy, bet, autospin,
 * turbo, balance) plus une rangée persistante — 670 unités standard en portrait,
 * soit 29 % de la hauteur d'un téléphone. Trop chargé pour l'usage réel au pouce.
 *
 * Composition retenue sur mobile :
 *
 *   ┌──────────────────────────────────┐
 *   │  (menu)            ( SPIN )      │   Spin centré et dominant,
 *   └──────────────────────────────────┘   Menu discret en bas à gauche
 *
 * Ni Buy, ni Bet, ni Balance comme contrôles principaux : ils passeront derrière
 * le Menu. Desktop et tablet conservent la réservation dérivée de l'UI Stake.
 *
 * `band` est la hauteur totale réservée ; `spin` et `menu` sont des diamètres ;
 * `bottomMargin` est la distance entre le bas de l'écran et le bas des boutons.
 * Tout est en unités de design du layout concerné.
 *
 * Les boutons sont ancrés par `bottomMargin`, PAS centrés dans la bande : la
 * bande est une réserve qui peut grandir (libellés de gain, compteur de free
 * spins) sans décoller le Spin du bas de l'écran, là où le pouce l'atteint.
 */
/** ⚠️ PROJET NON CONSTRUIT — seul `VisualOverlay` (dev) le dessine encore. */
export const MOBILE_BAR = {
	portrait: { band: 280, spin: 170, menu: 92, sideMargin: 44, bottomMargin: 40 },
	landscape: { band: 180, spin: 140, menu: 80, sideMargin: 56, bottomMargin: 22 },
} as const;

/**
 * Bandes réservées, exprimées dans l'espace de design DU JEU.
 *
 *   ┌───────────────┐  logo      ancrée en haut du VIEWPORT
 *   ├───────────────┤
 *   │   GRID 5×5    │  centrée dans ce qui reste
 *   ├───────────────┤
 *   └───────────────┘  gameBar   ancrée en bas du VIEWPORT
 *
 * Les deux bandes sont ancrées aux bords réels de l'écran, pas à ceux de
 * l'espace de design : sur un écran plus large ou plus haut que l'espace, ce
 * dernier ne le remplit pas, et une bande ancrée au design flotterait loin du
 * bord. Le centrage de la grille reste `(hauteur + logo − gameBar) / 2` — la
 * démonstration est dans `stateGame.svelte.ts`.
 */
export const LAYOUT_BANDS = Object.fromEntries(
	(Object.keys(MAIN_SIZES_MAP) as LayoutType[]).map((layoutType) => [
		layoutType,
		{
			top: TOP_BAND[layoutType],
			hints: HINTS_BAND[layoutType],
		},
	]),
) as Record<LayoutType, { top: number; hints: number }>;

/**
 * Géométrie de la grille, en unités logiques.
 *
 * `SYMBOL_SIZE` est le PAS de la grille — la distance entre deux centres de
 * cases — et non la taille dessinée d'une case. C'est la convention de
 * `utils-slots`, qui le reçoit comme `symbolHeight`.
 *
 *   pas          112          SYMBOL_SIZE
 *   gouttière      8          CELL_GAP
 *   case         104          CELL_SIZE   = pas − gouttière
 *   symbole     95,7          = case × SYMBOL_DISPLAY_RATIO
 *   grille    560×560         = pas × 5
 *
 * ⚠️ CE QUI PLAFONNE CETTE VALEUR N'EST PAS LA HAUTEUR, C'EST LA LARGEUR EN
 * PORTRAIT. Contrairement à ce que la composition laisse croire, les hauteurs
 * disponibles sont toutes confortables une fois la bande logo réduite :
 *
 *   desktop    740 − 0 − 164,4 = 575,6
 *   tablet     690 − 0 − 115   = 575
 *   landscape  756 − 0 − 180   = 576
 *   portrait  1031 − 0 − 280   = 751
 *
 * Mais l'espace de design portrait ne fait que 580 de LARGE. À 560, la grille y
 * laisse 10 unités de marge de chaque côté — c'est la limite réelle. La monter
 * collerait la plaque aux bords de l'écran sur téléphone.
 *
 * Les espaces ayant été resserrés au plus juste, ces hauteurs ne laissent plus
 * qu'une quinzaine d'unités sous la grille : augmenter `SYMBOL_SIZE` déborderait
 * maintenant en HAUTEUR aussi, et plus seulement en largeur portrait.
 *
 * `getSymbolX` / `getSymbolY` étant globaux et appelés par tous les calques,
 * un pas par layout imposerait de propager le layout partout : la contrainte la
 * plus serrée gouverne donc les quatre.
 */
export const SYMBOL_SIZE = 112;

/**
 * Gouttière entre deux cases. Le pas ne bouge pas quand on l'ajuste : aucun
 * centre de case ne se déplace, seules les dalles grossissent ou rétrécissent.
 *
 * RESSERRÉE À 2 avec la DA « Bite Bloom ». Les dalles sont désormais un art
 * dessiné, bord compris : les espacer les faisait lire comme des jetons posés
 * côte à côte plutôt que comme un dallage. À 2, elles se touchent presque et la
 * grille redevient une surface continue.
 */
export const CELL_GAP = 2;

/** Côté de la case dessinée. */
export const CELL_SIZE = SYMBOL_SIZE - CELL_GAP;

/** Fond des joints du dallage (`BoardCells`), rentré sous les bords des dalles. */
export const BOARD_GROUT = { color: 0xa58bc9, inset: 6 } as const;

/**
 * Décalage horizontal des colonnes, en fraction du pas.
 *
 * Les samples Stake utilisent 0,53 : leurs plateaux sont posés dans un décor dont
 * l'ouverture n'est pas centrée. Sans cadre, 0,5 est la seule valeur qui centre
 * réellement la grille — 0,53 la décalait de 3 unités vers la droite.
 */
export const REEL_PADDING = 0.5;

/** Une colonne = 5 cases visibles + 2 cases de padding hors champ. */
const PADDED_ROWS = 7;

const COLUMN_PATTERNS: RawSymbol['name'][][] = [
	['L1', 'H1', 'L2', 'L3', 'L1', 'H2', 'L4'],
	['L2', 'L3', 'H3', 'L1', 'L2', 'L4', 'H1'],
	['L3', 'L1', 'L4', 'H4', 'W', 'L2', 'L3'],
	['H2', 'L4', 'L2', 'L3', 'L1', 'H4', 'L2'],
	['L4', 'L2', 'H1', 'L1', 'L3', 'L4', 'H3'],
];

/** Plateau initial, statique et déterministe : aucun tirage aléatoire. */
export const INITIAL_BOARD: RawSymbol[][] = COLUMN_PATTERNS.map((column) =>
	column.slice(0, PADDED_ROWS).map((name) => ({ name })),
);

export const BOARD_DIMENSIONS = { x: INITIAL_BOARD.length, y: INITIAL_BOARD[0].length - 2 };

export const BOARD_SIZES = {
	width: SYMBOL_SIZE * BOARD_DIMENSIONS.x,
	height: SYMBOL_SIZE * BOARD_DIMENSIONS.y,
};

export const HIGH_SYMBOLS = ['H1', 'H2', 'H3', 'H4'];

export const INITIAL_SYMBOL_STATE: SymbolState = 'static';

/**
 * MOLETTE DE RYTHME du spin normal. 1 = rythme d'origine, au-dessus = plus lent.
 *
 * ── POURQUOI UNE SEULE VALEUR ───────────────────────────────────────────────
 * La vitesse ressentie ne tient pas à un réglage mais à quatre, répartis dans
 * trois fichiers : la vitesse de chute des symboles, leur décalage entre eux,
 * le décalage entre colonnes, et la durée de l'animation de gain. Les régler
 * séparément fait dériver leurs proportions — on obtient alors une chute lente
 * suivie d'une explosion vive, ce qui se lit comme une saccade et non comme un
 * rythme plus posé.
 *
 * ── SENS D'APPLICATION ──────────────────────────────────────────────────────
 * ⚠️ Deux familles de grandeurs, deux opérations INVERSES :
 *
 *   VITESSES  (pixels par milliseconde)   on DIVISE   → plus lent
 *   DURÉES et DÉLAIS (millisecondes)      on MULTIPLIE → plus lent
 *
 * Se tromper de sens accélère au lieu de ralentir, et le fait de façon
 * cohérente — donc sans erreur visible.
 *
 * ── CE QUI N'EST PAS CONCERNÉ ───────────────────────────────────────────────
 * Le mode TURBO garde ses valeurs brutes : son intérêt est précisément d'être
 * expédié. Le ralentir viderait le bouton de son sens.
 */
export const SPIN_PACE = 1.7;

/**
 * Géométrie de la colonne pendant le spin, commune aux deux modes.
 *
 * Ces multiplicateurs ne sont pas du rythme : ils disent de combien de symboles
 * la colonne déborde hors champ. `SPIN_PACE` ne les touche donc pas.
 */
const SPIN_OPTIONS_SHARED = {
	reelPaddingMultiplierNormal: 1.25,
	reelPaddingMultiplierAnticipated: 18,
};

export const SPIN_OPTIONS_DEFAULT = {
	...SPIN_OPTIONS_SHARED,
	// Vitesses : divisées.
	symbolFallInSpeed: 3.5 / SPIN_PACE,
	/*
	 * REBOND D'ARRIVÉE — celui de `createReelForCascading` est COUPÉ
	 * (`symbolFallInBounceSizeMulti: 0`) : il posait le symbole un peu
	 * au-dessus de sa case puis l'y ramenait en 90 ms, un rattrapage sec. Le
	 * symbole arrive désormais à pleine vitesse sur sa case — le ressort de
	 * `SymbolWrap` l'écrase — et `ReelSymbol` joue les rebonds de la cascade
	 * (`CASCADE_DROP.bounces`) : même atterrissage au spin et en cascade.
	 */
	symbolFallInBounceSpeed: 0.15,
	symbolFallOutSpeed: 3.5 / SPIN_PACE,
	// Délais : multipliés.
	symbolFallInInterval: 30 * SPIN_PACE,
	symbolFallOutInterval: 20 * SPIN_PACE,
	reelFallInDelay: 80 * SPIN_PACE,
	reelFallOutDelay: 145 * SPIN_PACE,
	symbolFallInBounceSizeMulti: 0,
};

/** Turbo : valeurs brutes, volontairement hors de `SPIN_PACE`. */
/**
 * Turbo — ralenti à la demande : à vitesse 7 et sans intervalle entre symboles,
 * on ne voyait presque plus le spin. Il reste nettement plus rapide que le jeu
 * normal, avec une petite cascade entre symboles pour que la chute se lise.
 */
export const SPIN_OPTIONS_FAST = {
	...SPIN_OPTIONS_SHARED,
	symbolFallInSpeed: 5,
	symbolFallInInterval: 12,
	symbolFallInBounceSpeed: 0.22,
	symbolFallInBounceSizeMulti: 0,
	symbolFallOutSpeed: 5,
	symbolFallOutInterval: 8,
	reelFallInDelay: 90,
	reelFallOutDelay: 150,
};

/**
 * Animation d'un symbole gagnant : sursaut, retour, puis disparition.
 *
 * Soumise à `SPIN_PACE` comme la chute. C'est ce qui manquait le plus : la
 * cascade était la partie la plus rapide de tout le spin, alors qu'elle est ce
 * que le joueur cherche à suivre.
 */
export const SYMBOL_WIN_ANIMATION = {
	popUpDuration: 160 * SPIN_PACE,
	popDownDuration: 160 * SPIN_PACE,
	explodeDuration: 220 * SPIN_PACE,
	popScale: 1.12,
	explodeScale: 0.15,
} as const;

/**
 * Ordre de dessin des calques.
 *
 * `pixi-svelte` trie les enfants par zIndex à chaque ajout : c'est ce qui fait
 * autorité, pas l'ordre de montage. Indispensable ici — le plateau se démonte et
 * se remonte à chaque tumble, et repasserait sinon devant les multiplicateurs.
 */
/**
 * Ratio des sprites de fond. Ce n'est pas une préférence de cadrage : c'est la
 * forme RÉELLE des assets, dont `createBackgroundLayout` se sert pour choisir
 * l'axe à étirer — c'est ce qui produit le comportement « cover ».
 *
 * Consommé par `stateLayout.ts`, qui le passe à `createBackgroundLayout`.
 *
 * À corriger si un fond est réexporté dans un autre format.
 */
export const BACKGROUND_RATIO = {
	normal: 1920 / 1080,
	portrait: 1080 / 1920,
};

/**
 * TOTAL WIN — surface d'affichage du gain du pari.
 *
 * Posé sous le plateau : c'est la seule bande libre sur tous les layouts. Le
 * compteur de Free Spins occupe déjà le dessus, et les côtés disparaissent en
 * portrait.
 *
 * POUR AJUSTER : `gap` l'éloigne du plateau, `scale` le dimensionne par
 * orientation, `countUpDuration` règle la montée du compteur.
 */
/**
 * Police de victoire du pack — bitmap peinte, 226 glyphes.
 *
 * `family` est EXACTEMENT le nom déclaré dans le `.fnt` : Pixi enregistre la
 * police sous ce nom, pas sous celui du fichier.
 *
 * `fill` reste blanc, et ce n'est pas un détail de style : les couleurs
 * (crème, corail, bordeaux) et l'ombre sont déjà dessinées dans la texture.
 * Pixi TEINTE le glyphe par cette valeur — son noir par défaut éteindrait tout.
 */
/**
 * Célébration des GROS GAINS — voir `WinPanel.svelte` et `winCelebration.ts`.
 *
 * Le palier final, le TEXTE et la DURÉE viennent de `winLevelMap`, qui traduit
 * le `winLevel` du Book. Rien ici ne décide qu'un gain est « gros » : ce bloc
 * ne règle que la mise en scène.
 */
export const WIN_PANEL = {
	/** Plan logique des poses du pack ; il occupe au plus `fit` de la zone de jeu. */
	logical: { width: 1920, height: 1080 },
	fit: 1,
	/**
	 * Téléphone debout : largeur logique ramenée à la couronne (1270 au plus)
	 * et sa marge — titre et montant restent lisibles ; seules les pointes des
	 * ailes et de la floraison peuvent sortir de l'écran.
	 */
	portraitWidth: 1350,
	/** Fin de Bonus : invite « CLICK TO CONTINUE » sous la couronne (écart, taille). */
	promptGap: 70,
	promptSize: 64,
	/** Part de la présentation occupée par le décompte — voir `WinPanel`. */
	countUpShare: 0.75,
	/** Maintien du montant après un appui qui saute le décompte. */
	holdAfterSkipMs: 1400,
	/** Couleur du voile du pack ; son opacité suit le palier (`winCelebration`). */
	veilColor: 0x160c25,
	/**
	 * Durées du pack (`motion.json`) : entrée, montée d'un palier au suivant
	 * (plus longue vers le Max), sortie.
	 */
	motion: { enterMs: 700, upgradeMs: 600, maxUpgradeMs: 900, exitMs: 320 },
	/**
	 * Rythme de la montée (`WinPanel`) : arrêt sur le seuil d'un palier
	 * (`pauseMs` — on croit que c'est fini), puis le montant repart `resumeMs`
	 * après le début du rebond. Une tranche de décompte ne descend jamais sous
	 * `minSliceMs` : chaque palier se lit, même au cinquième.
	 *
	 * Profil de vitesse d'une tranche (`count`), en part de sa durée :
	 *   0 → launch     le compteur prend son élan (accélération) ;
	 *   launch → brake vitesse CONSTANTE : les chiffres défilent lisiblement ;
	 *   brake → 1      freinage de puissance `brakePower` jusqu'à l'arrêt sur
	 *                  le seuil — la tension avant le palier suivant.
	 * Un décompte qui file d'abord à toute vitesse (ease-out pur) donne
	 * l'impression que le gain est « déjà monté » : on ne le voit pas grandir.
	 */
	climb: {
		pauseMs: 520,
		resumeMs: 280,
		minSliceMs: 2600,
		count: { launch: 0.08, brake: 0.6, brakePower: 2 },
	},
	/** Au-dessus de tout le plateau, sous les bandeaux de Free Spins. */
	zIndex: 30,
} as const;

/**
 * SONS DE LA MONTÉE — la musique de la machine est COUPÉE pendant un gros gain
 * (`AUDIO_MIX.levels.win`) : seuls le bruit d'argent et les carillons jouent.
 * À chaque palier franchi, dans l'ordre big → max :
 *   chime      ponctuation (carillons d'éclosion, du plus grave au plus aigu) ;
 *   rollupRate vitesse du bruit d'argent (`win_rollup`), un demi-ton de plus
 *              par palier : il s'emballe à mesure que le gain grossit.
 * Convention Gogold, réglée à l'oreille ; aucun son ajouté à la banque.
 */
export const WIN_TIER_AUDIO = {
	big: { chime: null, rollupRate: 1 },
	super: { chime: 'bud_bloom_1', rollupRate: 1.059 },
	mega: { chime: 'bud_bloom_2', rollupRate: 1.122 },
	epic: { chime: 'bud_bloom_3', rollupRate: 1.189 },
	max: { chime: 'bud_bloom_4', rollupRate: 1.26 },
} as const;

/**
 * MIXAGE — niveau du FOND sonore selon ce qui se joue devant.
 *
 * ── CE QUE LE PACK FOURNIT, ET CE QU'IL NE FOURNIT PAS ──────────────────────
 * Le pack livre un gain par cue (`audio-manifest.json`), déjà repris tel quel
 * dans `static/assets/audio/sounds.json` : chaque son sort au niveau prévu par
 * son auteur, et rien ici ne le contredit. Ce qu'il ne fournit PAS, c'est une
 * table d'atténuation — il énonce seulement la règle, « les gains et pouvoirs
 * importants passent devant ». Les valeurs ci-dessous sont donc une convention
 * Gogold, pas une exigence Stake ni une donnée du pack : elles se règlent à
 * l'oreille, et c'est le seul endroit à toucher pour le faire.
 *
 * ── POURQUOI UN FACTEUR ET NON UN VOLUME ────────────────────────────────────
 * `1` ne veut pas dire « fort », il veut dire « le gain du pack, intact ». Le
 * facteur se multiplie au gain de la cue, jamais ne le remplace : rééquilibrer
 * un son reste l'affaire de la banque, atténuer un fond est l'affaire d'ici.
 *
 * Musique et ambiance descendent SÉPARÉMENT parce qu'elles ne jouent pas le
 * même rôle. L'ambiance est une texture : pendant un gros gain elle n'apporte
 * rien et brouille le jingle, elle tombe donc à zéro. La musique porte le
 * tempo : la couper laisserait le panneau sonner dans le vide, elle recule
 * seulement.
 */
export const AUDIO_MIX = {
	/** Assez court pour suivre l'image, assez long pour ne pas s'entendre. */
	fadeDuration: 320,
	/**
	 * REMONTÉE du fond (fin d'un gros gain, d'une transition) : plus lente que la
	 * descente. Revenir en 0,32 s faisait surgir la musique sous le spin suivant.
	 */
	riseDuration: 1100,
	/**
	 * CHANGEMENT DE MUSIQUE (entrée / sortie de Bonus, Super Bonus) : l'ancienne
	 * s'efface (`musicOutMs`), puis la nouvelle monte (`musicInMs`). Un vrai
	 * fondu croisé est impossible : `players.music` du SDK met en pause toutes
	 * les autres musiques dès qu'une piste démarre. Avant : coupure sèche et
	 * nouvelle piste à plein niveau, par-dessus le jingle de transition.
	 */
	musicOutMs: 700,
	musicInMs: 2200,
	/**
	 * Rattrapage d'un fond qui vient de démarrer au mauvais niveau. Court, mais
	 * JAMAIS nul : Howler divise la durée du fondu, et `0` donne un volume `NaN`
	 * et un intervalle qui ne s'arrête plus.
	 */
	snapDuration: 24,
	/** Durée de la phrase d'accueil (`sting_welcome`, 5,5 s) : le fond remonte après. */
	welcomeMs: 5200,
	/** Fondu de sortie d'une phrase coupée au changement d'étape (`soundCutPhrases`). */
	phraseCutMs: 160,
	levels: {
		/** Jeu courant. Le mix du pack, sans retouche. */
		play: { music: 1, ambience: 1 },
		/**
		 * Présentation d'un gros gain : la musique de la machine est COUPÉE —
		 * seuls le bruit d'argent et les carillons du gain jouent. Elle revient
		 * à la fin du pari (`finalWin`) ou au spin suivant (`reveal`).
		 */
		win: { music: 0, ambience: 0 },
		/** Entrée et sortie de Bonus : rien ne doit masquer le jingle. */
		transition: { music: 0.45, ambience: 0 },
	},
} as const;

export type AudioMixLevel = keyof typeof AUDIO_MIX.levels;

/**
 * Ancien habillage de l'UI Stake (barre fleurie, remplacée par la barre
 * GoGold `gogold-ui`) — seul `labelStyle` sert encore, au nom du jeu
 * (`GameName`).
 */
export const UI_SKIN = {
	/** Couleur des icônes peintes du pack (flèche du Spin), relevée sur l'art. */
	iconColor: 0x83144a,
	/** État actif du Buy Bonus : halo sous le bandeau. */
	activeColor: 0x9be36b,
	/**
	 * État actif des boutons-fleurs (turbo, auto) : fleur réchauffée, icône orange
	 * flamme, anneau doré autour du disque. Remplace l'ancien halo vert.
	 */
	activeTint: 0xffd9a0,
	activeIconColor: 0xe0480c,
	activeRingColor: 0xf2a91c,
	/** Rayon de l'anneau actif, en fraction du bouton — le bord du disque crème. */
	activeRingRadius: 0.4,
	/**
	 * La fleur occupe 88 % de sa toile ; l'art déborde un peu de la zone
	 * cliquable de Stake pour que la fleur, et non son disque, ait la taille du
	 * bouton.
	 */
	spinArtScale: 1.3,
	buttonArtScale: 1.25,
	/** Décalage du disque crème dans la toile de `ui-button-blank` (199,8 ; 190,1 sur 384). */
	discOffset: { x: (199.8 - 192) / 384, y: (190.1 - 192) / 384 },
	/**
	 * Libellés et montants de Stake (crédit, mise, gain). Blancs cernés de prune :
	 * lisibles sur le dallage clair du décor, où le blanc seul disparaissait.
	 */
	labelStyle: {
		// `proxima-nova` est la police de l'UI Stake ; tant qu'elle n'est pas
		// chargée, la pile de secours évite le serif par défaut du navigateur.
		fontFamily: "proxima-nova, 'Trebuchet MS', 'Arial Rounded MT Bold', Arial, sans-serif",
		fill: 0xffffff,
		fontWeight: '800',
		/** 30 au lieu des 45 de Stake : les montants cèdent de la hauteur à la grille. */
		fontSize: 30,
		stroke: { color: 0x5a1638, width: 7, join: 'round' },
	},
	/**
	 * Montants dans les pastilles du HUD du site : encre prune sur la pierre
	 * lavande, sans contour — le blanc cerné des anciennes pastilles s'y perdrait.
	 */
	/**
	 * Haut du montant dans le snippet de Stake, une fois le mot masqué
	 * (`UiLabel` empilé : 1,5 × 45 − 20). Sert à centrer le montant dans son champ.
	 */
	hudValueTop: 47.5,
	hudValueStyle: {
		fontFamily: "proxima-nova, 'Trebuchet MS', 'Arial Rounded MT Bold', Arial, sans-serif",
		fill: 0x531936,
		fontWeight: '900',
		fontSize: 26,
	},
	/** Pastille des montants, réduite dans les mêmes proportions que le texte. */
	tickerScale: { x: 0.72, y: 0.6 },
	/** Fond des montants (crédit, gain, mise) : pastille prune translucide. */
	tickerColor: 0x3a0f28,
	tickerAlpha: 0.55,
} as const;

/** Écran de chargement — voir `LoadingScreen.svelte`. Positions en fraction de hauteur. */
export const LOADING_SCREEN = {
	/** Largeur du logo (en largeur, voir `GAME_LOGO.aspect`). */
	logoWidth: 460,
	logoY: 0.21,
	/** Barre du site (`loading.webp`, 1400 × 455), à ses proportions. */
	railWidth: 620,
	railAspect: 1400 / 455,
	railY: 0.8,
	/**
	 * Carte de présentation (`loading-card.webp`, cadre de lianes) : largeur,
	 * rapport hauteur / largeur et ZONE INTÉRIEURE (le fond prune, en fractions de
	 * l'image), mesurée sur l'image : le texte et l'illustration s'y logent.
	 */
	/** Agrandie (940 → 1040) : les illustrations et le texte y respirent. */
	cardWidth: 1040,
	cardAspect: 452 / 1300,
	cardInner: { left: 0.058, right: 0.94, top: 0.145, bottom: 0.917 },
	cardY: 0.57,
	/**
	 * Illustrations des cartes : partie DESSINÉE de chaque image (fractions de
	 * la texture, mesurées sur les fichiers) — largeur, hauteur et centre. La
	 * mise en page dimensionne et centre ce dessin, pas la toile : les toiles
	 * ont des marges transparentes très inégales (la fleur n'occupe que 55 % de
	 * la sienne, la case ×256 toute la sienne).
	 */
	art: {
		'bud-open': { w: 0.7, h: 0.55, cx: 0.5, cy: 0.59 },
		// La case occupe 78 % de sa toile, la lueur le reste.
		'multiplier-cell-card': { w: 0.78, h: 0.78, cx: 0.5, cy: 0.5 },
		'super-wild': { w: 0.92, h: 0.93, cx: 0.5, cy: 0.5 },
		'rage-start': { w: 0.93, h: 0.94, cx: 0.5, cy: 0.5 },
	} as Record<string, { w: number; h: number; cx: number; cy: number }>,
	/** Hauteur du dessin, en fraction de la zone intérieure ; écart dessin / texte. */
	artHeight: 0.78,
	artGap: 0.16,
	/** Cadre du « PRESS TO PLAY » (`loading-prompt.webp`), même principe. */
	promptAspect: 191 / 800,
	promptInner: { left: 0.088, right: 0.91, top: 0.207, bottom: 0.859 },
	promptWidth: 520,
	errorWidth: 900,
	slideMs: 4000,
	/** Durée de la première carte (gain maximal). */
	firstSlideMs: 5000,
	slideFadeMs: 450,
	prompt: 'PRESS TO PLAY',
	promptSize: 40,
	fadeOutMs: 420,
} as const;

export const VICTORY_FONT = {
	family: 'BiteBloomVictory',
	fill: 0xffffff,
} as const;

export const zIndexes = {
	/**
	 * Décor, sous tout le reste. Numéroté par dizaines : la glu doit s'insérer
	 * ENTRE les fonds et le jeu, et des entiers consécutifs ne laissaient pas
	 * de place. Seul l'ordre relatif compte.
	 */
	background: {
		backdrop: -40,
		normal: -30,
		/** Le fond Bonus se superpose au fond Base pendant le fondu croisé. */
		bonus: -20,
	},
	/** Plaque unifiée, sous absolument tout le jeu. */
	boardPlate: -5,
	/**
	 * Logo et Buy Bonus : SOUS le plateau. Ils ne le chevauchent jamais au repos ;
	 * pendant le zoom de tension, c'est le plateau qui doit passer devant.
	 */
	leftColumn: -6,
	boardCells: 0,
	board: 1,
	tumbleBoard: 2,
	/** Wild épinglé entre deux Free Spins : au-dessus des rouleaux qui chutent. */
	pinnedWild: 2.5,
	/**
	 * Cases à multiplicateur (`MultiplierGrid`) : ATTACHÉES À LA CASE, sous le
	 * symbole — pierre colorée, lueur, puis rebord et chiffre, tous au-dessus
	 * des dalles classiques et SOUS les symboles (décision produit : le symbole
	 * passe devant son multiplicateur, y compris pendant son zoom de gain). Le
	 * pack prévoyait le premier plan au-dessus des symboles.
	 */
	multiplierStone: -4.5,
	/** Flammes et halo des multiplicateurs (`MultiplierFlameFilter`), sur la pierre. */
	multiplierFlames: -4.45,
	multiplierGlow: -4.4,
	multiplierGrid: -4.3,
	wildFlight: 4,
	/** Traînée du Snake : derrière le Wild qui la laisse, devant les symboles. */
	featureTrail: 5,
	/**
	 * Cadres de gain : au-dessus des symboles, qu'ils entourent, mais sous le
	 * cadre du plateau, qui doit rester le bord de la scène.
	 */
	winFrames: 6,
	/**
	 * Cadre organique du plateau. Au-dessus de tout ce qui vit dans la grille :
	 * son art déborde sur les cases de bord, et c'est lui qui doit les recouvrir,
	 * pas l'inverse.
	 */
	boardFrame: 10,
	/** Compteur de charge et bouton d'achat : UI de jeu, au-dessus du plateau. */
	chargeMeter: 12,
	buyBonus: 12,
	/** Ondes de choc et éclats, au-dessus du plateau et sous les bandeaux. */
	featureFx: 20,
	/** Voile du bait : au-dessus de tout le contenu de la machine (logo, Buy Bonus, jauge). */
	baitVeil: 30,
	/** Vignettage de transe : au-dessus du jeu, sous les panneaux de gain. */
	trance: 24,
	/** Astuces sur la liane basse : au-dessus du cadre, sous les effets. */
	gameHints: 13,
	/**
	 * Personnage principal, dans la bande libre à droite de la grille. Au-dessus
	 * des fonds, sous la plaque du plateau : les deux ne se recouvrent pas
	 * aujourd'hui, mais si la grille grandit c'est elle qui doit gagner.
	 */
	mainCharacter: -10,
	/** Vignetage d'ambiance (`SCENE_VIGNETTE`) : sur les décors, sous le personnage. */
	sceneVignette: -15,
};

/**
 * Décor peint — voir `Background.svelte`.
 *
 * Ces dimensions sont celles de la BOÎTE du squelette, relevées dans le pack
 * (1920,0337 × 1080,0162, arrondies). Elles servent uniquement à retrouver le
 * ratio pour déduire la dimension que `normalBackgroundLayout` ne donne pas.
 * À corriger si le pack est réexporté dans un autre format.
 */
/**
 * Décor peint — dimensions RÉELLES des JPEG du pack Bite Bloom.
 *
 * Elles ne servent plus à cadrer un squelette mais à retrouver le rectangle que
 * le décor occupe à l'écran, via `getBackgroundFrame`. 1672×941 vaut 1,7768,
 * soit le ratio déclaré dans `BACKGROUND_RATIO.normal` : les deux doivent rester
 * cohérents si le décor est réexporté.
 */
/**
 * Cadre organique du plateau — voir `BoardFrame.svelte`.
 *
 * `overflow` est le facteur d'agrandissement par rapport à la grille. L'art est
 * dessiné SUR la bordure et mord vers l'intérieur : plus cette valeur est BASSE,
 * plus les lianes recouvrent les cases de bord. C'est le sens inverse de
 * l'intuition — une première passe à 1.12 les faisait franchement mordre.
 *
 * Mesures de `frame.webp` (1024²) : le bord INTÉRIEUR des lianes est à 10,8 %
 * de la texture sur les côtés et 11,4 % en haut et en bas ; la grille commence
 * à (1 − 1/overflow) / 2. À 1.26 les lianes touchaient les cases de bord ; à
 * 1.36 il reste ~19 unités de jour sur les côtés et ~14 en haut et en bas.
 *
 * Remonter encore éloigne le cadre des cases mais rapetisse toute la grille :
 * c'est sa hauteur VISIBLE qui fixe `MAIN_SIZES_MAP`.
 */
/*
 * Cadre aux plantes carnivores dans les coins (page du Spine livré, 1254 px,
 * affichée FIXE) : son ouverture occupe 79,6 % de sa toile contre 77,8 % pour
 * l'ancienne image — débordements réduits d'autant (× 0,977) pour garder
 * EXACTEMENT la même ouverture autour de la grille.
 */
/*
 * CADRE BIOLUMINESCENT (2026-11-27), AMINCI ×0,5 (`rig/board_bioluminescent.py`) :
 * toile de 1076 px dont l'ouverture fait 898 px. Pour que l'ouverture tombe
 * EXACTEMENT sur la grille, la toile vaut 1076 / 898 fois la grille dans tous
 * les layouts (l'ancien cadre se réglait au jugé, 1,329 et 1,29 en portrait).
 */
const BOARD_FRAME_OVERFLOW = 1076 / 898;
export const BOARD_FRAME: Record<LayoutType, { overflow: number }> = {
	desktop: { overflow: BOARD_FRAME_OVERFLOW },
	tablet: { overflow: BOARD_FRAME_OVERFLOW },
	landscape: { overflow: BOARD_FRAME_OVERFLOW },
	portrait: { overflow: BOARD_FRAME_OVERFLOW },
};

/**
 * Lumières du cadre bioluminescent — `BoardLights`. Positions de `board.json`
 * passées par l'amincissement (`rig/board_bioluminescent.py` les affiche) :
 * toile, ouverture, et pour chaque capsule (ordre horaire) son centre et le
 * diamètre de son halo, en px de la toile amincie. `lampSize` : côté d'une
 * capsule de l'atlas (144) réduit comme le cadre.
 */
export const BOARD_LIGHTS = {
	canvas: 1076,
	grid: 898,
	lampSize: 72,
	lamps: [
		{ id: 'topLeft', x: 63, y: 65.5, halo: 139 },
		{ id: 'top', x: 538, y: 57.5, halo: 107.5 },
		{ id: 'topRight', x: 1013, y: 65.5, halo: 139 },
		{ id: 'right', x: 1019, y: 533, halo: 107.5 },
		{ id: 'bottomRight', x: 1013.5, y: 1012.5, halo: 139 },
		{ id: 'bottom', x: 538, y: 1017, halo: 107.5 },
		{ id: 'bottomLeft', x: 62.5, y: 1012.5, halo: 139 },
		{ id: 'left', x: 57.5, y: 533, halo: 107.5 },
	],
} as const;

/**
 * Part de la toile du cadre réellement peinte — son alpha occupe 96,3 % × 95,9 %
 * de la toile, le reste est du vide. Le placement du plateau compte cette
 * partie visible, pas la toile.
 */
export const BOARD_FRAME_VISIBLE = 0.987;

/**
 * Cadre de gain posé sur une case — voir `WinFrames.svelte`.
 *
 * ── ÉPAISSEUR ET PLACE ──────────────────────────────────────────────────
 * Le bord EXTÉRIEUR du cadre tombe exactement au milieu de l'écart entre deux
 * dalles : il remplit la moitié de cet écart, et deux cases gagnantes voisines
 * le comblent à elles deux — la connexion se lit comme UNE forme.
 *
 * Le trait du cadre du pack (21 px sur 512) était trop fin pour porter la
 * connexion. `cell-win-frame-thick` en est dérivé : sa bordure peinte est
 * étirée vers l'intérieur jusqu'à 42 px, même texture, rien de redessiné —
 * voir `docs/ASSETS.md`. Il empiète un peu sur le rebord de la dalle, jamais
 * sur le symbole.
 *
 * Son contour extérieur occupe 457 px de sa toile de 512 :
 * `SYMBOL_SIZE / (CELL_SIZE × 457/512)` ≈ 1,14.
 *
 * Le cadre ÉPAIS de l'illustration `cluster` du site n'est pas repris : son
 * ouverture ne fait que 69 % de la case, il masquerait le bord des symboles.
 *
 * `pop` et `pulse` sont les courbes de `fx-motion.js` (motion v2) : apparition
 * amortie avec léger dépassement, puis respiration lente.
 */
export const WIN_FRAME = {
	scale: 1.14,
	pop: { durationMs: 440 },
	pulse: { durationMs: 2400, amplitude: 0.018 },
};

/**
 * Compteur de charge du Wild — voir `ChargeMeter.svelte`.
 *
 * ── LA LIANE ─────────────────────────────────────────────────────────────
 * Le site de présentation du pack montre les bourgeons SUSPENDUS à une liane
 * qui descend du haut de l'écran. Le kit runtime, lui, ne livre que les deux
 * bourgeons (`bud-open`, `bud-closed`) : la liane n'existait que peinte dans
 * l'illustration `meter`, bourgeons compris.
 *
 * `charge-vine` en est DÉRIVÉ : l'illustration pleine résolution du site, dont
 * les bourgeons peints ont été effacés sous chaque tige. Seule la liane reste,
 * et ce sont les bourgeons runtime — ceux qui s'ouvrent — qui s'y accrochent.
 * Provenance et découpe : `docs/ASSETS.md`.
 *
 * Toutes les mesures ci-dessous sont des FRACTIONS de la liane, prises sur
 * l'image source 1254 × 600 : elles suivent sa taille d'affichage, quelle
 * qu'elle soit.
 */
export const CHARGE_METER = {
	/** Rapport hauteur / largeur de `charge-vine`. */
	vineAspect: 600 / 1254,
	/** Largeur de la liane relativement au plateau — proportion du site. */
	boardRatio: 0.49,
	/** Part de la bande latérale qu'elle peut occuper au plus. */
	bandFill: 0.92,
	/**
	 * Bout de chaque tige, là où le bourgeon peint commençait. Ordre gauche →
	 * droite : c'est l'ordre de remplissage de la charge.
	 */
	stems: [
		{ x: 258 / 1254, y: 545 / 600 },
		{ x: 566 / 1254, y: 525 / 600 },
		{ x: 871 / 1254, y: 565 / 600 },
		{ x: 1134 / 1254, y: 600 / 600 },
	],
	/**
	 * Toile de la fleur (512 unités du rig `chargeFlower`), en largeur de liane.
	 * Même toile que les anciens bourgeons (580 / 1254), réduite à 0,68 : ouverte,
	 * la fleur occupe presque toute sa toile et deux fleurs voisines se
	 * recouvraient à moitié (tiges espacées de ~0,24 liane).
	 */
	budSize: (580 / 1254) * 0.68,
	/**
	 * Point d'accroche dans la toile 512 : la pointe de la couronne, origine du
	 * squelette (`HANG` de `rig/charge_flower.py`). La fleur recouvre le bout de
	 * tige de `stemOverlap` pour que la coupe ne se voie jamais.
	 */
	hang: 64 / 512,
	/** Bas de la fleur (calice) dans sa toile. */
	budBottom: 470 / 512,
	/** Cœur de la fleur ouverte sous le point d'accroche, en toile : halo et pollen en partent. */
	heartY: (250 - 64) / 512,
	stemOverlap: 18 / 1254,
	/**
	 * ÉCLOSION — l'animation `open` du rig (2,4 s, anticipation puis pétales).
	 * `duration` ne règle plus que le halo et le pollen, qui partent quand
	 * l'étincelle touche la fleur (`swellEnd`).
	 */
	bloom: {
		duration: 1150,
		/**
		 * Arrivée de l'étincelle, en fraction : elle dure le trajet de
		 * l'étincelle (`spark.travel`). Le rig joue son anticipation pendant ce
		 * temps, ses pétales s'ouvrent ensuite.
		 */
		swellEnd: 0.45,
		/** Gerbe de pollen : nombre de grains, portée en taille de bourgeon. */
		pollenCount: 12,
		pollenReach: 0.8,
		/** Halo doré : diamètre final en fractions de bourgeon, couleur. */
		haloReach: 1.6,
		haloColor: 0xffd25a,
		pollenColors: [0xfff1a8, 0xa8ecd2],
	},
	/**
	 * ÉTINCELLE — la sève qui part du Wild et va ouvrir le bourgeon. C'est ce
	 * qui dit au joueur POURQUOI la fleur s'ouvre : la connexion du Wild charge
	 * la plante. Elle décrit un arc au-dessus du plateau, suivie d'une courte
	 * traînée.
	 */
	spark: {
		/** = `bloom.duration × bloom.swellEnd`, pour arriver à l'éclosion. */
		travel: 1150 * 0.45,
		/** Hauteur de l'arc, en fraction de la distance parcourue. */
		lift: 0.3,
		headSize: 16,
		haloSize: 38,
		trail: 7,
		color: 0xfff1a8,
		haloColor: 0xffb347,
	},
	/**
	 * ÉCLOSION VISIBLE (2026-11-27) — quand l'étincelle touche le bourgeon, la
	 * fleur CLAQUE : elle grossit d'un coup (`peak`, un par charge : chaque
	 * connexion frappe plus fort que la précédente), rebondit, se balance
	 * (`swing`, radians) et s'étire (`squash`) ; son halo s'ouvre plus grand
	 * (`halo`). `ms` : durée du coup. À la 4e, les trois autres fleurs
	 * rebondissent en vague (`waveDelay` ms de l'une à l'autre, `wavePeak`).
	 */
	pop: {
		peak: [1.4, 1.5, 1.65, 2.1],
		ms: [700, 700, 760, 1000],
		swing: 0.22,
		squash: 0.12,
		halo: [1, 1.15, 1.35, 2],
		waveDelay: 110,
		wavePeak: 1.25,
	},
	/**
	 * LE 4e EST ATTENDU — dès que trois fleurs sont ouvertes, le dernier bouton
	 * bat comme un cœur (deux coups par `periodMs`, `beat` d'amplitude),
	 * frissonne (`shiver` radians à `shiverHz`) et luit derrière lui (`glow`).
	 */
	awaited: { periodMs: 900, beat: 0.13, shiver: 0.05, shiverHz: 9, glow: 0.55 },
	/**
	 * 4e connexion : temps tenu après l'éclosion avant l'annonce du Bonus
	 * (`playWildMove` attend l'éclosion, puis ce délai) — le carillon de la
	 * 4e fleur ne doit plus tomber APRÈS le jingle du Bonus.
	 */
	fullHoldMs: 650,
	/**
	 * EAU (`SapFilter`, 2026-11-27) — remplace l'étincelle et les halos en
	 * cercles. Filet d'eau dessiné en cartoon du Wild au bouton, qui le fait
	 * fleurir :
	 * `width` (en taille de fleur), `length` (part de l'arc visible derrière la
	 * tête), `drainMs` (le filet s'engouffre dans le bouton après l'arrivée).
	 * Gerbe de gouttes à l'impact : `burstMs`, `burstSize` (en taille de fleur,
	 * + 0,18 par charge).
	 */
	sap: { width: 0.11, length: 0.6, drainMs: 260, burstMs: 820, burstSize: 0.85 },
	/** Jauge pleine : les fleurs pulsent jusqu'au déclenchement du Bonus. */
	fullPulse: { amplitude: 0.05, periodMs: 1100 },
	/** Retour à zéro (fin de Bonus) : animation `close` du rig (0,5 s). */
	closeDuration: 500,
	/**
	 * Portrait : la grappe s'arrête à cette distance au-dessus des CASES. Elle
	 * peut mordre sur la bordure du cadre — une liane qui en chevauche une autre
	 * se lit naturellement — mais jamais sur un symbole.
	 */
	stackedMargin: 6,
} as const;

/**
 * Bouton d'achat de bonus — voir `BuyBonusButton.svelte`. Visuel seul, non câblé.
 */
/**
 * Logo Bite Bloom — `GameLogo`. En tête de la colonne de gauche, ou en haut à
 * gauche au-dessus du plateau en portrait.
 */
export const GAME_LOGO = {
	/** Dessin du logo (800 × 506) : le logo est en LARGEUR, plus en carré. */
	aspect: 800 / 506,
	/**
	 * Toile du Spine (960 × 620) / dessin (800 × 506, centré sur l'origine) :
	 * `SpineProvider` met la TOILE à la largeur demandée.
	 */
	canvasRatio: 960 / 800,
	/** Largeur maximale dans la colonne de gauche (desktop, paysage, tablette). Réduit 300 → 255. */
	width: 255,
	/** Portrait : au-dessus du plateau, entre Vorax et la fleur de charge. */
	stacked: { width: 230, offsetX: -30, top: 62 },
	/** Centre = bas de la bande du nom du jeu + hauteur × ce rapport. */
	topRatio: 0.5,
} as const;

export const BUY_BONUS = {
	/** Agrandi (190 → 260) : c'est un appel à l'action, il doit se voir. */
	width: 260,
	/** Paysage téléphone : la bande latérale est large et l'écran petit. */
	mobileWidth: 340,
	/** Portrait : en haut à gauche, dans la bande haute (`TOP_BAND`). */
	stackedWidth: 270,
	stackedMargin: 12,
	breatheAmplitude: 0.025,
	breatheMs: 2800,
	/** Hauteur réservée au nom du jeu de l'UI Stake, en haut de l'écran. */
	gameNameBand: 64,
	/** Sous le logo (`GAME_LOGO`), dans la colonne de gauche. */
	offsetY: 50,
	/** Paysage téléphone, sans logo : plus haut dans la colonne. */
	mobileOffsetY: -40,
};

/**
 * Animations du rig de symboles — pack « Bite Bloom » v2.
 *
 * Chaque symbole a SA boucle de repos, nommée `idle_<skin>` : `idle_pod`,
 * `idle_diamond`… Les actions, elles, sont communes au rig.
 *
 * `idleSpread` est l'écart de vitesse appliqué aux boucles de repos, réparti
 * autour de 1. Vingt-cinq cases qui respirent au même rythme se lisent comme un
 * seul objet qui pulse ; un écart de quelques pour cent suffit à casser cette
 * impression sans que personne ne perçoive une différence de vitesse.
 *
 * Les actions ne sont jamais rééchelonnées : leur durée est un élément du
 * rythme de la cascade, pas une variable décorative.
 */
export const SYMBOL_MOTION = {
	idlePrefix: 'idle_',
	idleSpread: 0.14,
	/**
	 * Fondu entre deux états (s). `SpineTrack` pose une piste vide non appliquée
	 * avant chaque animation : Spine la remplace et mélange depuis l'animation
	 * précédente sur cette durée — sans toucher au SDK. Court, pour ne pas
	 * émousser l'impact du `land`.
	 */
	mixSeconds: 0.08,

	/**
	 * État du plateau → animation du rig. `null` masque le symbole, une valeur
	 * absente retombe sur la boucle de repos propre au symbole.
	 *
	 * `spin` reste au repos : pendant la chute, c'est l'HÔTE qui se déplace — le
	 * rig ne porte aucun trajet, le pack est explicite là-dessus. Jouer une
	 * action à ce moment ferait vibrer un symbole déjà en mouvement.
	 *
	 * `postWinStatic` retombe aussi au repos : la case a été mise en évidence,
	 * elle attend la cascade, elle n'a rien à rejouer.
	 */
	/**
	 * `land` : chaque symbole qui atterrit (arrêt des rouleaux, cascade) joue son
	 * GESTE d'atterrissage dessiné (`land_<skin>`, la plante claque des
	 * mâchoires, la phalène ouvre les ailes…), puis retrouve sa boucle de repos
	 * calée sur l'horloge commune — `Symbol.svelte`, `landDone`. Le SDK garde
	 * l'état `land` jusqu'à l'événement suivant : sans ce retour, le dessin
	 * restait figé sur sa pose neutre. Le contrat `oncomplete` de `land` se
	 * résout tout de suite, comme avant : le timing des rouleaux ne change pas.
	 */
	byState: {
		appear: 'land',
		land: 'land',
		win: 'win',
		// Gagnant qui attend la cascade : il rejoue son geste en boucle (`winLoop`).
		postWinStatic: 'win',
		explosion: 'clear',
		hidden: null,
		idleShow: 'hover',
	},
} as const;

/**
 * Éclat de pétales et de feuilles à l'effacement d'un symbole — `ClearBurst`
 * (planche `petals`, vectorielle). `tint` multiplie la texture, blanc =
 * couleur d'origine. Purement décoratif : rien n'attend cet éclat.
 */
export const CLEAR_BURST = {
	/** Particules par symbole effacé. */
	count: 9,
	/** Durée d'émission (ms) : une seule vague, puis l'émetteur se tait. */
	emitMs: 90,
	lifetime: { min: 0.45, max: 0.8 },
	speed: { min: 120, max: 260 },
	/** Unités de design / s², vers le bas : la matière retombe. */
	gravity: 520,
	materials: {
		pod: { textures: ['leaf-mint.png', 'leaf-mint.png', 'petal-coral.png'], tint: '#ffffff' },
		orchid: { textures: ['petal-coral.png', 'petal-pink.png', 'pollen-gold.png'], tint: '#ffffff' },
		bloom: { textures: ['petal-pink.png', 'petal-pink.png', 'leaf-mint.png'], tint: '#ffffff' },
		beetle: { textures: ['petal-coral.png', 'leaf-mint.png', 'pollen-gold.png'], tint: '#ffffff' },
		diamond: { textures: ['petal-coral.png', 'pollen-gold.png'], tint: '#ffd2a8' },
		club: { textures: ['leaf-mint.png'], tint: '#ffffff' },
		heart: { textures: ['petal-pink.png', 'petal-pink.png', 'leaf-mint.png'], tint: '#ffffff' },
		spade: { textures: ['petal-cream.png', 'pollen-pink.png'], tint: '#b98ae6' },
		wild: { textures: ['petal-coral.png', 'leaf-mint.png', 'pollen-gold.png'], tint: '#ffffff' },
	} as Record<string, { textures: string[]; tint: string }>,
};

/**
 * MONTANT DE CHAQUE CONNEXION — `ConnectionWinText`. Posé sur la case que le
 * Math désigne (`meta.overlay`), relevé de `lift` case, il apparaît avec un
 * rebond, reste `holdMs`, puis s'envole de `rise` unités en s'effaçant.
 *
 * Couleur et taille selon le gain, en MULTIPLE DE LA MISE, échelle log de
 * `ramp.min` (blanc) à `ramp.max` (rouge) : blanc → jaune → orange → rouge.
 * Durées en ms, rythmées par le turbo du SDK.
 */
export const CONNECTION_WIN_TEXT = {
	ramp: { min: 0.2, max: 50 },
	/** Du blanc à l'or : toujours clair sur les cadres orangés (l'orange et le rouge s'y perdaient). */
	colors: [0xffffff, 0xfff6c4, 0xffe97a, 0xffd93d],
	stroke: 0x4a0f33,
	size: { min: 22, max: 34 },
	lift: 0.25,
	delayMs: 220,
	popMs: 220,
	holdMs: 900,
	lifeMs: 1800,
	rise: 70,
};

/**
 * REFLETS — `Shine` + `ShineFilter`. Une bande de lumière balaie le dessin
 * (découpée à sa silhouette). Aucun élément ajouté : seule la lumière du
 * dessin change.
 *
 * `everyMs`   intervalle tiré au hasard entre deux passages — pour les
 *             symboles, UN symbole au repos à la fois (`stateShine`) ;
 * `width`     demi-largeur de la bande, en fraction de l'objet ;
 * `strength`  intensité de la lumière ajoutée (0..1).
 */
export const SHINE = {
	/**
	 * Atténué deux fois (0,5 → 0,26 → 0,16) et espacé (3,2–6 s → 7–12 s) : les
	 * reflets qui passaient partout captaient trop l'œil.
	 */
	symbol: {
		everyMs: [7000, 12000] as const,
		durationMs: 1400,
		width: 0.13,
		strength: 0.16,
	},
	/**
	 * CONTOUR DU WILD à sa connexion : une lumière fait le tour du bord du
	 * symbole, partie du HAUT AU MILIEU, dans le sens horaire, et revient à son
	 * point de départ. Appliquée au dessin (filtre), aucun élément ajouté.
	 * `edge` : où commence le bord, en distance au centre (0 centre, 1 bord).
	 */
	orbit: { durationMs: 1300, strength: 2.2, edge: 0.55, tail: 0.14 },
};

/**
 * CONNEXION — ce que voit le joueur quand un groupe gagne (`winInfo`). Tout se
 * joue EN PARALLÈLE de l'animation `win` du rig, lancée case par case par la
 * vague : la cascade attend au plus la durée de la vague en plus.
 *
 *   mise au point  les symboles qui ne gagnent pas s'assombrissent (`dim`) ;
 *   vague          les symboles gagnants se lèvent l'un après l'autre, de
 *                  gauche à droite puis de haut en bas (`wave`) : on voit la
 *                  connexion se propager ;
 *   sur chaque case, à son tour : flash de brillance, zoom « punch » et
 *                  reflet qui balaie le dessin.
 *
 * Durées en ms, rythmées par le turbo du SDK (`timeScale`).
 */
/**
 * CHUTE ET ATTERRISSAGE — ressort amorti sur la vitesse verticale du symbole,
 * voir `SymbolWrap`. Étirement en tombant, écrasement puis rebond à l'arrêt.
 *
 * `fullSpeed`   vitesse (unités / s) à laquelle l'étirement est maximal ; la
 *               chute du spin va à ~2 000 unités / s
 * `stretch`     étirement vertical maximal (fraction de la taille)
 * `widthShare`  part de l'étirement reprise en largeur, en sens inverse
 * `stiffness`, `damping`  le ressort : ~0,3 s pour se poser, un rebond visible
 */
/**
 * CASCADE — chute des symboles dans les cases vidées (`TumbleBoard`).
 *
 *   gravité   la chute ACCÉLÈRE (`quadIn`) et sa durée suit √distance : un
 *             symbole qui tombe de quatre cases met deux fois plus de temps
 *             qu'un symbole qui tombe d'une ;
 *   vague     les rouleaux partent de gauche à droite, et dans un rouleau la
 *             case la plus basse part la première : la colonne se déplie ;
 *   impact    arrivé à pleine vitesse, le symbole s'écrase (ressort de
 *             `SymbolWrap`, piloté par la vitesse) puis fait deux rebonds
 *             décroissants avant de se poser.
 *
 * Durées rythmées par le turbo du SDK (`timeScale`). Purement visuel : les
 * symboles et leurs cases viennent du Book.
 */
export const CASCADE_DROP = {
	/** Chute d'une case (ms). Une chute de `n` cases dure `cellMs × √n`. */
	cellMs: 150,
	/** Départ décalé d'un rouleau au suivant, de gauche à droite (ms). */
	reelStaggerMs: 35,
	/** Départ décalé d'une case à celle du dessus, la plus basse d'abord (ms). */
	rowStaggerMs: 22,
	/** Rebonds après l'impact : hauteur (part d'une case), durée aller-retour (ms). */
	bounces: [
		{ height: 0.1, ms: 170 },
		{ height: 0.03, ms: 100 },
	],
} as const;

export const SYMBOL_JELLY = {
	fullSpeed: 1600,
	stretch: 0.11,
	widthShare: 0.55,
	stiffness: 520,
	damping: 21,
} as const;

/**
 * HALO DE GAIN — la silhouette du symbole qui gagne s'illumine (filtre de
 * halo appliqué au dessin, aucun élément ajouté) et palpite tant qu'il attend
 * la cascade. Couleur par famille : or pour les hauts, crème pour les bas, vert
 * tendre pour le Wild, rose pour le Super Wild.
 */
export const WIN_GLOW = {
	distance: 14,
	quality: 0.25,
	strength: 2.4,
	/** Palpitation pendant l'attente : amplitude relative et période. */
	pulse: 0.35,
	pulseMs: 900,
	inMs: 180,
	outMs: 220,
	colors: {
		H1: 0xffd77a, H2: 0xffd77a, H3: 0xffd77a, H4: 0xffc65c,
		L1: 0xfff3d6, L2: 0xfff3d6, L3: 0xfff3d6, L4: 0xfff3d6,
		W: 0xc8ff8a, SW: 0xff9fe0,
	} as Record<string, number>,
	fallback: 0xfff3d6,
} as const;

/**
 * DISPARITION — le symbole effacé gonfle, s'illumine d'un éclat blanc et se
 * résorbe, pendant que le rig joue son `clear`. Plus court que le `clear` le
 * plus court (0,34 s) : rien n'attend cet effet.
 */
export const CLEAR_FX = {
	ms: 320,
	/** Part de la durée où le symbole gonfle avant de se résorber. */
	swell: 0.3,
	peakScale: 1.16,
	endScale: 0.35,
	burst: 3.2,
	color: 0xffffff,
} as const;

/**
 * PROFONDEUR DES SYMBOLES — voir `SymbolDepth`. Retour de review Stake
 * (« low quality assets ») : symboles pastel posés à plat sur des dalles
 * lavande, dans la même lavande que le ciel — rien ne se détachait. Une ombre
 * douce, décalée vers le bas comme sous une lumière zénithale, décolle chaque
 * symbole de sa dalle. Couleur prune (celle des ombres peintes du décor), pas
 * du noir, qui salirait le pastel. Convention Gogold, réglée à l'œil.
 */
/**
 * MARGE DES FILTRES posés sur un symbole (ombre, halo, reflet), en fraction du
 * pas de la grille. Pixi mesure le symbole à sa taille de repos et coupe ce
 * qui dépasse : sans marge, un gagnant qui grossit était rogné en carré.
 */
export const SYMBOL_FILTER_MARGIN = 0.6;

export const SYMBOL_DEPTH = {
	offset: { x: 0, y: 5 },
	blur: 2.5,
	quality: 3,
	alpha: 0.42,
	color: 0x3a1240,
} as const;

/**
 * VIGNETAGE D'AMBIANCE — voir `Vignette`, posé sur le décor seul (sous le
 * personnage et le plateau). Les bords de l'écran s'assombrissent doucement :
 * le regard revient au plateau, et le décor pastel gagne du relief. Même prune
 * que l'ombre des symboles. Le vignettage de TRANSE (`TranceVignette`) reste à
 * part, au-dessus du jeu.
 */
export const SCENE_VIGNETTE = {
	/** Profondeur de l'ombre, en part du plus petit côté de l'écran. */
	depth: 0.45,
	/** Opacité au ras du bord. */
	alpha: 0.35,
	color: 0x2a0c34,
} as const;

/**
 * LUMIÈRE SUR LA GRILLE AU REPOS — voir `BoardLight`. Bande large et douce,
 * plus lente que le reflet d'un symbole : on la sent passer plus qu'on ne la voit.
 */
/** Atténuée (0,22 → 0,14) et espacée (7–11 s → 14–20 s) : trop de reflets au repos. */
export const BOARD_LIGHT = {
	width: 0.22,
	strength: 0.14,
	durationMs: 2600,
	firstMs: 2200,
	everyMs: [14000, 20000] as const,
} as const;

export const WIN_FX = {
	/**
	 * VAGUE — chaque symbole gagnant part à son tour (`stepMs` entre deux), dans
	 * l'ordre colonne puis ligne. Un grand groupe resserre le pas pour que la
	 * vague entière tienne dans `maxSpanMs` : le round ne s'allonge jamais de
	 * plus que cela.
	 */
	wave: { stepMs: 55, maxSpanMs: 450 },
	dim: { tint: 0xb0a8c2, inMs: 240, outMs: 320 },
	/**
	 * Pendant les hits, la boucle de repos des autres symboles BAISSE
	 * (`stateWinFx.calm`) pour laisser le premier plan aux cases mises en avant,
	 * puis reprend en douceur au retour au repos.
	 *
	 * `level` : part du mouvement de repos gardée. Elle valait 0 — tout le
	 * plateau se figeait du premier gain jusqu'au spin suivant, cascades
	 * comprises : la source principale du retour Stake « The symbol animations
	 * feel limited, making the game appear too static ».
	 */
	calm: { inMs: 300, outMs: 700, level: 0.55 },
	/** `peak` : intensité du flash (0..1) — au-delà, le dessin se délave. */
	flash: { peak: 0.34, inMs: 80, outMs: 280 },
	sweepMs: 620,
	/**
	 * HIT — le symbole qui connecte, quand l'onde l'atteint (`Symbol`,
	 * `hitPose`) :
	 *   anticipation  il se ramasse (`crouch`) ;
	 *   saut          il se lève (`hop.lift`, unités de design) et retombe sur
	 *                 le second battement (`hop.ms`) ;
	 *   double zoom   deux coups de cœur, le second plus faible (`beats` :
	 *                 départ en ms et amplitude), chacun un ressort amorti qui
	 *                 dépasse puis revient ;
	 *   squash & stretch  il s'étire en grossissant, s'écrase en revenant,
	 *                 à volume constant (`squash`) ;
	 *   frétillement  rotation amortie (`wobble`), sens alterné d'une case à
	 *                 l'autre ;
	 *   tenue         tant qu'il attend la cascade, il bat au rythme du halo
	 *                 (`hold`, en phase avec `WIN_GLOW.pulseMs`).
	 * Les Wild jouent déjà leur propre séquence : `wildFactor` l'atténue.
	 */
	hit: {
		crouchMs: 80,
		crouch: 0.1,
		beats: [
			{ at: 80, amp: 0.2 },
			{ at: 400, amp: 0.12 },
		],
		periodMs: 380,
		decayMs: 150,
		squash: 0.5,
		wobble: { amp: 0.11, periodMs: 320, decayMs: 300 },
		hop: { lift: 18, ms: 320 },
		hold: 0.03,
		holdFromMs: 900,
		wildFactor: 0.4,
		/**
		 * DANSE DU GAGNANT — tant qu'il attend la cascade, le symbole qui a
		 * connecté sautille en rythme (`lift`, unités de design), penche d'un
		 * côté puis de l'autre (`tilt`, radians) et s'écrase à chaque retombée
		 * (`squash`). Sur vidéo, le geste dessiné (0,6 s, quelques %) ne se lisait
		 * pas à la taille d'une case : les gagnants semblaient figés 1 à 1,6 s
		 * (« symbol animations feel limited »). Démarre après le premier coup
		 * (`fromMs`), montée progressive (`rampMs`).
		 */
		dance: { fromMs: 640, rampMs: 240, beatMs: 520, lift: 9, tilt: 0.075, squash: 0.07 },
	},
};

/**
 * Vitrine au repos — `IdleShowcase`. Quand le joueur ne joue pas, les symboles
 * reprennent leur respiration et, à tour de rôle, jouent l'animation `hover`
 * du pack. Rien de tout cela ne touche au résultat ni à la séquence.
 */
/**
 * Mouvement des symboles AU REPOS — `Symbol`. Amplitudes en unités de design
 * (une case fait 112) et en radians.
 */
/**
 * Astuces sous le plateau — `GameHints`. Durées en millisecondes, tailles en
 * unités de design.
 */
export const GAME_HINTS = {
	firstDelayMs: 1500,
	fadeMs: 600,
	/** Taille de la police peinte, en unités de design de chaque layout. */
	// Paysage = téléphone couché : police plus grande, l'écran l'est moins.
	fontSize: { desktop: 22, tablet: 22, landscape: 28, portrait: 30 } as Record<LayoutType, number>,
	/** Vitesse de défilement, en tailles de police par seconde. */
	speed: 2.6,
	/** Espace entre deux astuces (en tailles de police) ; une fleur `bud-open` y est posée. */
	gapRatio: 3,
	/**
	 * `bud-open.webp` n'occupe que ~55 % de la hauteur de sa toile, et plus bas
	 * que le centre (encre de 161 à 440 sur 512) : la toile est agrandie d'autant
	 * et remontée de `flowerLift` × sa taille pour centrer la fleur sur le texte.
	 */
	flowerRatio: 2.1,
	flowerLift: 0.087,
	/**
	 * FENÊTRE DE DÉFILEMENT, entre les deux gueules des coins du haut du cadre.
	 * Mesuré sur `frame.webp` : les têtes montent jusqu'au bord haut sur les
	 * 12 % extérieurs de chaque côté, la liane reste ~3 % plus bas entre elles.
	 * 14 % de marge laissent un jour entre le texte et chaque tête.
	 */
	cornerMargin: 0.14,
	/** Centre du texte par rapport au bord haut VISIBLE du cadre, en tailles de police (négatif = au-dessus). */
	offsetY: -0.2,
} as const;

/**
 * Entrée en Super Bonus : la grille double CASE PAR CASE, en vague depuis le
 * centre — voir `MultiplierGrid`. Chaque case joue son doublement
 * (`MULTIPLIER_CELL.upgradeS`) ; `settleMs` laisse finir la dernière.
 */
export const MULTIPLIER_SWEEP = {
	stepMs: 70,
	settleMs: 650,
} as const;

/**
 * Activation des x32 SPINS (`multiplierGridBoost`) : toutes les cases ouvrent
 * leur cartouche à ×32 en vague rapide depuis le centre, puis un temps pour
 * lire la grille. Résolu après `durationMs`.
 */
export const MULTIPLIER_BOOST = {
	durationMs: 1100,
	stepMs: 25,
} as const;

export const IDLE_MOTION = {
	/** Période du flottement ; la respiration bat deux fois plus vite. */
	periodMs: 3200,
	/** Divisées par quatre en deux essais : le plateau au repos s'agitait trop. */
	bob: 0.6,
	breathe: 0.006,
	sway: 0.008,
	/** Case mise en avant : bond, frétillement et petit saut. */
	showMs: 900,
	showPop: 0.05,
	showWiggle: 0.035,
	showLift: 2,
} as const;

export const IDLE_SHOWCASE = {
	/** Calme après la fin du spin avant la première démonstration. */
	startDelayMs: 1200,
	/**
	 * Intervalle entre deux démonstrations — resserré (2,8 s, un symbole) après
	 * le retour d'évaluation Stake « symbols are static » : la grille au repos
	 * doit toujours avoir un symbole en action.
	 */
	intervalMs: 1500,
	/** Symboles qui jouent ensemble à chaque intervalle. */
	perTick: 2,
} as const;

/**
 * Animations des décors Spine (`worldDay` / `worldNight`), jouées ensemble en
 * boucle, une piste chacune : `sky` (le nuage, 36 s) et `life` (feuilles,
 * corbeau, étoiles : 12 s). La livraison les fondait en une boucle de 36 s qui
 * recopiait trois fois le cycle de 12 s — voir `rig/world.py`. Le ver qui
 * passait en bas du décor est retiré à la demande (`drop_worm`).
 */
export const WORLD_TRACKS = ['sky', 'life'] as const;

export const BACKGROUND_ART = {
	/**
	 * Repère du décor : les pixels de la peinture d'origine. Les textures sont
	 * livrées en ×1,5 (2508 × 1412, agrandies par Real-ESRGAN) mais toujours
	 * dessinées dans ce repère — tailles imposées, jamais celles de la texture.
	 */
	width: 1672,
	height: 941,

	/**
	 * Portrait : le « cover » ne garde qu'un quart de la peinture, et son milieu
	 * n'est que du ciel vide. Décalage du cadre, en part de la marge disponible
	 * (1 = bord gauche de la peinture) : planète et nuages entrent dans le cadre.
	 */
	portraitPan: 0.75,

	/**
	 * Ligne de sol du décor, en fraction de la hauteur mesurée DEPUIS LE HAUT :
	 * le DALLAGE du premier plan, là où les racines du personnage se posent. À
	 * 0,75 il tombait au pied de la colline du fond et la plante flottait au-dessus
	 * du sol ; relevée sur le décor dans la bande droite (x 1150-1672).
	 *
	 * Elle sert à poser le personnage. Sans elle il serait calé sur la grille,
	 * donc sur un repère sans rapport avec le décor peint : il resterait planté
	 * au bon endroit en 16:9 et flotterait dès que le ratio change, puisque le
	 * décor se recadre en « cover » et la grille non.
	 */
	groundRatio: 0.83,
};

/**
 * RECUL DU DÉCOR — le seul effet d'ambiance de la scène.
 *
 * Le fond livré est net, saturé et très détaillé sur toute sa surface : il
 * rivalise avec la grille et avec le personnage, et la scène se lit comme un
 * seul plan encombré. On le recule donc d'un cran, comme on étalonnerait un
 * arrière-plan de film, pour installer trois profondeurs nettes :
 *
 *   décor      reculé  — flou léger, désaturé, assombri
 *   grille     nette   — sa plaque sombre la détache déjà
 *   personnage net     — seul élément saturé du décor, donc point focal
 *
 * C'est volontairement le SEUL traitement de la scène. Empiler vignettage,
 * halo et bloom par-dessus donnerait une image sale sans rien clarifier de
 * plus : ce qui manquait était une hiérarchie de plans, pas de la décoration.
 *
 * `blurStrength` reste bas et `blurQuality` à 2 : le fond est une animation, le
 * filtre se recalcule à chaque image. Assez pour reculer, pas pour effacer le
 * travail du graphiste — ni pour coûter cher sur mobile.
 */
/**
 * DÉCOR ANIMÉ — voir `Background.svelte`.
 *
 * Le fond Base est découpé en couches par `tooling/assets/split-sky-layers.py`
 * (ciel sans nuages, nuages mobiles, premier plan) : superposées au même cadre
 * 1672×941, elles redonnent le décor d'origine. Les nuages ne font qu'osciller
 * lentement autour de leur place peinte — quelques dizaines de pixels sur une
 * minute — et passent DERRIÈRE les champignons. Le cadrage « cover » est
 * inchangé : toutes les couches partagent le cadre du décor.
 *
 * Le fond Bonus, à la matière trop texturée pour être découpé proprement,
 * s'anime par ses spores : des orbes roses qui montent et se balancent, comme
 * celles qui sont peintes.
 *
 * Positions en pixels du décor source. Tout est décoratif : rien ne dépend
 * d'un résultat.
 */
/**
 * ATMOSPHÈRE DU DÉCOR — voir `BackgroundAtmosphere`. Px du décor d'origine
 * (1672 × 941). Additif, dans la palette : crème et pêche le jour (Base), lune froide la nuit (Bonus).
 *
 * `halos`    lueurs derrière le premier plan (lunes, brume de l'horizon) qui
 *            respirent entre `alpha[0]` et `alpha[1]`
 * `shafts`   rayons de lumière obliques partant au-dessus du cadre
 *            (`shaftTop`), inclinés de `shaftAngle` rad (négatif : vers la
 *            droite en descendant), pulsation sur `periodMs`
 * `dust`     poussière en profondeurs : `size` = diamètre du point flou, `rise`
 *            montée (px/s), `drift` dérive latérale, `sway` balancement
 * `dustLightBoost`  surcroît d'éclat d'une poussière DANS un rayon
 */
const ATMOSPHERE_WARM = [0xfff4dc, 0xfff4dc, 0xffe2c8];
export const BACKGROUND_ATMOSPHERE = {
	base: {
		halos: [
			{ x: 213, y: 154, width: 380, height: 380, tint: 0xfff1ff, alpha: [0.1, 0.2], periodMs: 9000 },
			{ x: 447, y: 201, width: 130, height: 130, tint: 0xfff1ff, alpha: [0.08, 0.18], periodMs: 7000 },
			{ x: 836, y: 470, width: 1900, height: 300, tint: 0xffe4f2, alpha: [0.08, 0.15], periodMs: 16000 },
		],
		shaftTop: -80,
		shaftAngle: -0.42,
		shaftTint: 0xfff0d4,
		shafts: [
			{ x: 250, width: 190, length: 1200, alpha: 0.17, periodMs: 9000, phase: 0 },
			{ x: 470, width: 120, length: 1080, alpha: 0.13, periodMs: 12500, phase: 1.7 },
			{ x: 660, width: 240, length: 1250, alpha: 0.11, periodMs: 15500, phase: 3.1 },
			{ x: 930, width: 100, length: 980, alpha: 0.1, periodMs: 10500, phase: 4.4 },
		],
		dust: [
			{ count: 46, size: [8, 15], alpha: [0.55, 0.95], rise: [4, 9], drift: 3, sway: 14, tints: ATMOSPHERE_WARM },
			{ count: 18, size: [16, 28], alpha: [0.38, 0.62], rise: [7, 13], drift: 5, sway: 22, tints: ATMOSPHERE_WARM },
			{ count: 7, size: [70, 120], alpha: [0.1, 0.18], rise: [2, 5], drift: 6, sway: 40, tints: ATMOSPHERE_WARM },
		],
		dustLightBoost: 1.2,
	},
	/** NUIT (Bonus) : clair de lune — halos des lunes, rayons froids, poussière argentée. */
	bonus: {
		halos: [
			{ x: 213, y: 154, width: 420, height: 420, tint: 0xd8d0ff, alpha: [0.14, 0.26], periodMs: 9000 },
			{ x: 447, y: 201, width: 150, height: 150, tint: 0xd8d0ff, alpha: [0.1, 0.22], periodMs: 7000 },
			{ x: 836, y: 470, width: 1900, height: 300, tint: 0xb9b0ff, alpha: [0.05, 0.1], periodMs: 16000 },
		],
		shaftTop: -80,
		shaftAngle: -0.42,
		shaftTint: 0xd6d0ff,
		shafts: [
			{ x: 250, width: 190, length: 1200, alpha: 0.1, periodMs: 11000, phase: 0.6 },
			{ x: 480, width: 120, length: 1080, alpha: 0.08, periodMs: 14000, phase: 2.5 },
			{ x: 680, width: 220, length: 1250, alpha: 0.06, periodMs: 16500, phase: 4.2 },
		],
		dust: [
			{ count: 40, size: [7, 13], alpha: [0.45, 0.85], rise: [3, 7], drift: 2, sway: 14, tints: [0xe8e4ff, 0xffffff] },
			{ count: 14, size: [15, 26], alpha: [0.3, 0.5], rise: [5, 10], drift: 3, sway: 22, tints: [0xd8d0ff] },
			{ count: 6, size: [60, 110], alpha: [0.05, 0.1], rise: [2, 5], drift: 4, sway: 40, tints: [0xd0c8ff] },
		],
		dustLightBoost: 1.2,
	},
} as const;

export const BACKGROUND_FX = {
	blurStrength: 1.4,
	blurQuality: 2,
	saturation: -0.06,
	brightness: 0.94,
};

/**
 * Personnage principal (Vorax), en animations image par image — voir
 * `MainCharacter.svelte`.
 *
 * Il n'est monté qu'en `desktop` et `landscape` : les deux autres layouts n'ont
 * pas de bande utilisable à droite de la grille — 120 unités en `tablet`, 20 en
 * `portrait`, contre 431 en couché.
 *
 * ── POURQUOI IL EST MESURÉ SUR LE FOND ET NON SUR LA GRILLE ─────────────────
 * Le personnage est du DÉCOR. Le calant sur la grille, on obtenait deux défauts
 * à la fois : il était enfermé dans l'espace de design alors que le décor va
 * jusqu'au bord de l'écran — 532 px de personnage pour 837 px disponibles — et
 * il flottait au-dessus de l'herbe dès que le ratio s'écartait du 16:9.
 *
 * Sa TAILLE et son ASSISE suivent donc le fond, comme n'importe quel élément
 * peint dedans. Seul son X reste contraint par la grille, pour ne jamais la
 * recouvrir.
 *
 * `heightRatio` est sa hauteur en fraction de la hauteur DESSINÉE du fond. À
 * 0,42 il fait un peu moins de la moitié du décor : assez pour tenir le premier
 * plan face à la créature peinte derrière lui, sans concurrencer la grille.
 *
 * `groundSink` l'enfonce sous la ligne de sol, en fraction de sa propre hauteur.
 * Le pack a son root aux pieds (boîte y −11,7…451,8), mais des feuilles basses
 * débordent sous ce point : sans cet enfoncement il a l'air posé sur l'herbe au
 * lieu d'y pousser.
 *
 * ── DEUX LIMITES, ON GARDE LA PLUS PETITE ──────────────────────────────────
 * `heightRatio` seul ne suffit pas. En 16:9 le fond se cale sur la HAUTEUR et
 * déborde en largeur : la bande libre à droite de la grille se réduit à ~436 px
 * alors que le décor, lui, reste haut. Un personnage dimensionné sur le seul
 * décor y demandait 399 px de large et ne tenait plus.
 *
 * On calcule donc deux hauteurs — celle du décor et celle que la bande autorise
 * — et on retient la plus petite. Le personnage garde l'échelle du décor quand
 * la place le permet, et rétrécit quand elle manque, au lieu de disparaître.
 *
 * `bandFill` est la part de la bande qu'il peut occuper au plus ; le reste est
 * la respiration de part et d'autre. `minHeightRatio` est le plancher sous
 * lequel on ne l'affiche pas : rapetissé à ce point il ne se lit plus, et mieux
 * vaut le décor seul qu'une vignette écrasée contre le plateau.
 */
export const MAIN_CHARACTER = {
	/**
	 * Le personnage en Spine — voir `VoraxDirector`.
	 *
	 * `rootY`  hauteur de l'os `root` (pied de la tige) sous le centre du
	 *          squelette, en unités du squelette (`root.y` = −229,43)
	 * `box`    boîte de la plante en pose de repos, unités du squelette (mesurée
	 *          sur le rendu) : elle donne le rapport largeur / hauteur
	 * `animations.rest`  boucle de repos : `idle`, l'idle continu corrigé de la
	 *          livraison v4 (6,04 s, rotations et translations seulement)
	 * `hit.chance`, `hit.cooldownMs`  le croc ne part pas à chaque gain
	 */
	spine: {
		key: 'vorax',
		rootY: 229.43,
		box: { width: 389, height: 440 },
		mixSeconds: 0.35,
		// Plus de réaction aux gains (le croc `video_rebuild`, mal animé) : 2026-11-27.
		animations: { rest: 'idle' },
	},
	heightRatio: 0.42,
	/**
	 * Portrait : pas de bande latérale, la plante sort de derrière le plateau,
	 * côté gauche, et se tourne vers la fleur de charge. `height` en part du
	 * ciel libre au-dessus des cases, `x` en part de la largeur de l'écran,
	 * `sink` en part de sa hauteur (sa base reste cachée par le plateau).
	 */
	portrait: { height: 0.95, x: 0.17, sink: 0.34 },
	/**
	 * Téléphone couché : sous cette largeur (px CSS), la barre GoGold se scinde
	 * de part et d'autre du plateau (`SPLIT.below`, `gogold-ui`) et la mise
	 * passerait sur la plante.
	 */
	minLandscapeWidth: 720,
	/** Ancrage à la base de la tige : quelques feuilles basses passent sous le sol. */
	groundSink: 0.02,
	bandFill: 0.82,
	minHeightRatio: 0.24,
};

/**
 * Correspondance symbole → frame de l'atlas `sprites/symbols`.
 *
 * Les frames de l'atlas gardent leur nom de fichier exact (`h1.png`, `wild_01.png`),
 * conformement au pattern Stake. Tout vient du meme atlas : aucun sprite isole.
 * `assets.ts` déclare l'atlas ; c'est cette table qui fait le lien avec les
 * identifiants math.
 *
 * H4 est intégré mais n'est pas utilisé par le Base Game à ce stade.
 * Aucun scatter : aucun asset n'a été fourni pour ce symbole.
 */
/**
 * ── DIRECTION ARTISTIQUE « BITE BLOOM » ─────────────────────────────────────
 * Les noms de frame viennent du nouvel atlas et n'ont PAS d'extension : ce sont
 * les identifiants visuels du pack (`metadata/symbol-map.json`), pas des noms
 * de fichiers. Ne pas y rajouter `.png`.
 *
 * Le pack livre 17 visuels, le math n'en déclare que 10 : le mapping ci-dessous
 * est donc un CHOIX, pas une correspondance imposée. Il suit la hiérarchie
 * dessinée par le pack :
 *
 *   cartes stylisées, sans cadre      → symboles BAS   (L1…L4)
 *   créatures dans un cadre épineux   → symboles HAUTS (H1…H4)
 *
 * Restent en réserve, non utilisés par le math actuel : `seed`, `drop`, `berry`,
 * `shell`, `cocoon`, `bloom`, `firefly`, `combius`. Les brancher demanderait
 * d'étendre les symboles côté Math — jamais côté frontend.
 */
/**
 * SYMBOLES PREMIUM — un squelette Spine par symbole (pack « premium »), qui
 * remplace leur skin du squelette commun `symbols`. Chacun a son `hit` dessiné,
 * joué au gain ; `idle`, `land` et `clear` sont ajoutés par
 * `tooling/assets/premium-spine.py` (voir `docs/ASSETS.md`).
 *
 * `fit`  rapport de taille : le dessin occupe ~0,86 du canevas des anciens
 *        symboles (384 px) et 0,89 à 0,92 de celui-ci (1254 px) — mesuré —,
 *        `fit` ramène chaque premium à la taille des autres symboles.
 * `hitSpeed`  le `hit` dure 1,8 s et se joue à sa durée d'origine (seul le
 *        turbo du SDK l'accélère).
 */
export const PREMIUM_SPINES: Record<string, { key: string; fit: number }> = {
	H1: { key: 'premium-orchid', fit: 0.939 },
	H2: { key: 'premium-bloom', fit: 0.941 },
	H3: { key: 'premium-beetle', fit: 0.95 },
	H4: { key: 'premium-pod', fit: 0.968 },
	// Super Wild : Spine livré seul (`rig/super_wild.py`). `fit` garde la taille du
	// dessin de l'ancien visuel (il occupe 86 % de sa toile, contre 92-94 %) ; même
	// rapport que le recadrage du sprite fixe `super-wild` (vol, règles, achat).
	SW: { key: 'super-wild-spine', fit: 1.08 },
};
/**
 * HIT DU WILD ordinaire — séquence livrée (1,2 s à 60 i/s), rejouée à SA
 * cadence par `FrameAnimation` (à 30 i/s, une image sur deux, le mouvement
 * restait saccadé), repackée par `pack-frame-animation.py` : 73 images, cadre
 * 384 recadré à 315 × 334.
 * Relevé dans `sprites/wild-hit/wildhit.frames.json`.
 *
 * `fit` : le Wild y occupe 81 % du cadre contre 86 % dans le squelette des
 * symboles — mesuré —, d'où ×1,056 pour garder exactement sa taille.
 * Les Wild temporaires gardent leur rendu ; le Super Wild a son Spine (`PREMIUM_SPINES.SW`).
 */
export const WILD_HIT = {
	frames: 73,
	fps: 60,
	anchor: { x: 0.49841, y: 0.52994 },
	/** Côté du cadre source (384), avant recadrage. */
	canvas: 384,
	fit: 1.056,
};

/**
 * GAGNANT EN ATTENTE — entre son gain et son effacement (`postWinStatic`), le
 * symbole rejoue son geste de gain en boucle, un peu ralenti, au lieu de rester
 * figé. Décoratif : l'état se résout tout de suite, comme avant.
 */
export const WIN_LOOP = { speed: 0.8 } as const;

export const PREMIUM_MOTION = {
	hitSpeed: 1,
	/** État du plateau → animation du squelette premium (`null` masque). */
	// `land` joue le geste puis rend la main à `idle` : voir `SYMBOL_MOTION`.
	byState: { appear: 'land', land: 'land', win: 'hit', postWinStatic: 'hit', explosion: 'clear', idleShow: 'hit', hidden: null } as Record<string, string | null>,
	idle: 'idle',
};

export const SYMBOL_ASSET_MAP = {
	// Hiérarchie des gains voulue : Venus Pod > Sap Beetle > Moon Moth > Orchid.
	// La paytable du Math ne change pas (H4 paie le plus) : seuls les visuels
	// sont placés sur le bon code.
	H1: 'orchid',
	// Phalène endormie dans un bouton : visuel `bloom` du pack (Spine premium).
	H2: 'bloom',
	H3: 'beetle',
	H4: 'pod',
	L1: 'diamond',
	L2: 'club',
	L3: 'heart',
	L4: 'spade',
	W: 'wild',
	/**
	 * Le Super Wild a son propre squelette (`PREMIUM_SPINES.SW`) : cette skin
	 * n'est plus affichée, elle garde seulement `wildAssetFor` défini. En vol,
	 * `WildFlight.svelte` pose le sprite fixe `super-wild`.
	 */
	SW: 'wild',
} as const;

/**
 * Texture d'un Wild, quelle que soit sa nature — SOURCE UNIQUE.
 *
 * ⚠️ LA CHARGE NE SE LIT PLUS SUR LA TEXTURE. L'ancienne DA portait quatre
 * états dessinés par Wild (`wild_01…04`) ; la nouvelle n'en livre qu'un seul et
 * confie l'affichage de la charge à QUATRE BOURGEONS indépendants, posés hors
 * du plateau — `bud-closed` / `bud-open`, à ouvrir `charge` fois. Ces bourgeons
 * ne sont pas encore montés : tant qu'ils ne le sont pas, la charge n'est
 * visible NULLE PART à l'écran, alors que le jeu la suit toujours.
 *
 * Le paramètre `charge` est donc conservé mais ignoré : il garde la signature
 * stable pour `Symbol` et `WildFlight`, et redeviendra utile si la DA réintroduit
 * un jour des états dessinés.
 */
export const wildAssetFor = (name: string, _charge: number): string =>
	SYMBOL_ASSET_MAP[name === 'SW' ? 'SW' : 'W'];

/**
 * Les symboles qui SONT un Wild, au sens du jeu : ceux que `wildMove` déplace et
 * qui portent une charge.
 *
 * Le Super Wild n'est pas un autre symbole de ce point de vue — les books le
 * montrent monter de 0 à 4 comme le Wild ordinaire. Ne regarder que `'W'` faisait
 * disparaître le compteur de charge pendant tout le spin qui mène au Super Bonus.
 * Les Wild TEMPORAIRES de Wild Split s'appellent `'W'` eux aussi : ils se
 * distinguent par leur drapeau `temporary`, pas par leur nom.
 */
/**
 * Mise en avant des symboles gagnants : ils grossissent pendant leur gain et
 * jusqu'à leur effacement — voir `Symbol.svelte`.
 */
export const WIN_EMPHASIS = {
	/**
	 * Zoom des symboles qui connectent, PAR FAMILLE : chacun finit à ~1,1 case,
	 * dans son cadre de gain (`WIN_FRAME`, 1,14). À 1,5 pour tous, les gagnants
	 * voisins se recouvraient : le symbole du dessous masquait le bas du WILD,
	 * et les cadres, à la taille de la case, les faisaient paraître rognés.
	 * Le Wild remplit déjà sa case (`SYMBOL_TIER_SCALE.wild`) : il ne zoome pas.
	 */
	scale: { low: 1.3, high: 1.1, wild: 1 },
	/** Montée franche (léger rebond) ; descente lente et douce, sans à-coup. */
	riseMs: 300,
	fallMs: 450,
} as const;

/**
 * Tension du Wild — voir `WildTension.svelte`. La transe à 3/4 bat à 76 BPM,
 * un cœur au repos qui s'emballe à peine : présent sans saturer l'écran.
 */
export const WILD_TENSION = {
	/**
	 * Bords qui s'ASSOMBRISSENT en battant (prune profond) : un halo rose sur
	 * tout l'écran délavait l'image au lieu de la tendre.
	 */
	heartbeat: { intensity: 0.9, bpm: 76, shake: 0, color: 0x2a0b26 },
	/** 3e connexion : zoom global borné, tenu `holdMs` avant la cascade suivante. */
	focus: {
		/** Agrandissement maximal ; réduit à la place réellement libre. */
		maxZoom: 0.1,
		/** Part de la barre de jeu (sa couronne) que le plateau peut recouvrir. */
		barOverlap: 0.3,
		/** Tremblement pendant l'attente, en unités de design : très léger. */
		shake: 1.6,
		inMs: 320,
		holdMs: 850,
		outMs: 380,
	},
	/** Suspense sur la case du Wild — voir `WildTension`. */
	suspense: {
		/** Voile sur les cases ; ouverture claire de `inner` à `outer` cases autour du Wild. */
		/**
		 * Voile sur TOUT l'écran ; ouverture claire de `inner` à `outer` cases
		 * autour du Wild. `margin` en unités de design, `resolution` de la texture.
		 */
		veil: { rgba: [30, 8, 36, 0.66] as const, inner: 0.55, outer: 2.1, margin: 60, resolution: 0.35 },
		/** Pétales et feuilles (vectoriels) qui convergent vers le Wild pendant l'attente. */
		gather: {
			textures: ['petal-coral.png', 'petal-pink.png', 'petal-cream.png', 'leaf-mint.png'],
			/** Rayon de départ, en cases. */
			from: 1.9,
			/** Unités / s : accélèrent en approchant. */
			speed: { from: 120, to: 360 },
			lifetime: { min: 0.7, max: 0.85 },
			frequency: 0.016,
			scale: 0.75,
			/** Décalage de trajectoire (degrés) qui donne le tourbillon. */
			swirl: 28,
		},
	},
} as const;

/**
 * Transe des gros gains, par palier (big → max) — voir `WinPanel.svelte`.
 * `shake` en unités de design, `bpm` le battement de la pulsation.
 */
export const WIN_TRANCE = [
	// Réduits d'environ deux tiers : le tremblement doit souligner le gain, pas
	// brouiller l'écran.
	// Plus de tremblement (`shake: 0`) : seul le vignettage bat.
	{ intensity: 0.55, bpm: 112, shake: 0, color: 0xffc94d },
	{ intensity: 0.7, bpm: 120, shake: 0, color: 0xffc94d },
	{ intensity: 0.85, bpm: 128, shake: 0, color: 0xffb03a },
	{ intensity: 1, bpm: 136, shake: 0, color: 0xff8a2a },
] as const;

export const WILD_SYMBOL_NAMES: ReadonlySet<string> = new Set(['W', 'SW']);

/**
 * CASES À MULTIPLICATEUR v8 — `MultiplierCell`, planches `multiplier-cells`
 * (poses fixes) et `multiplier-anim/<montée>` (animations de l'artiste, à la
 * demande), générées par `rig/multiplier_cells.py`.
 *
 * Repère du pack : 512 = la dalle utile entière, donc `CELL_SIZE` ; les
 * planches sont à `frame` px.
 */
/**
 * Flammes des multiplicateurs (`MultiplierFlameFilter`) : durée du
 * « remplissage » d'un palier à l'autre, en ms — les flammes partent de leur
 * état actuel et montent doucement jusqu'au nouveau (`MultiplierGrid`).
 */
export const MULTIPLIER_FLAMES = { fillMs: 1100 } as const;

export const MULTIPLIER_CELL = {
	frame: 256,
	/** Montée d'un palier (×2048 → ×4096 plus longue), retour à la case classique, s. */
	upgradeS: 0.5,
	upgradeMaxS: 0.7,
	resetS: 0.3,
	/**
	 * Montées gardées en mémoire (≈ 10 Mo décodés chacune), les plus anciennes
	 * libérées : toutes sur ordinateur (≈ 125 Mo), cinq sur écran tactile — une
	 * montée libérée puis rejouée est redécodée au moment du gain. Et celles
	 * chargées dès le démarrage, les plus fréquentes.
	 */
	animCache: { desktop: 12, touch: 5 },
	preload: [2, 4, 8],
	/** Couleur secondaire de chaque palier ×2 → ×4096 (palette du pack) : bande de la vague. */
	secondary: [0x4cefff, 0x77dcff, 0x72b2ff, 0xb19aff, 0xdc83ff, 0xee88ff, 0xff89d9, 0xff9bbe, 0xfff18c, 0xffde69, 0xffd24c, 0xffb42b],
	/** Vague du fond (`blendStone`) : bandes horizontales du dégradé, intensité de la lumière. */
	wipeStrips: 32,
	bandAlpha: 0.27,
	bandAlphaMax: 0.41,
	/**
	 * LUEUR de la case (`mcell-glow`, additive, couleur secondaire du palier) :
	 * intensité de ×2 (`min`) à ×4096 (`max`), respiration (± fraction, plus
	 * ample dès ×128) sur `loopS` (boucle du pack, 2,4 s). Éclats le long des
	 * bords dès `glintsFrom`, un passage toutes les `glintS`. La dalle occupe
	 * `cell` px des `frame` de la texture.
	 */
	glow: { cell: 200, min: 0.2, max: 0.65, breath: 0.12, breathHigh: 0.2, loopS: 2.4, glintsFrom: 256, glintS: 3.2 },
} as const;

/**
 * Compteur de Free Spins et bandeau d'annonce.
 *
 * Volontairement sobres : ni police bitmap ni Spine dans le projet, et le polish
 * final de l'UI n'est pas l'objet de cette étape.
 */
/**
 * Compteur « FREE SPINS 3 / 10 » — même habillage que la pastille de charge :
 * fond prune, bordure corail, police peinte de la machine (`VICTORY_FONT`).
 */
export const FREE_SPIN_PANEL = {
	width: 330,
	height: 50,
	fontSize: 28,
	backgroundColor: 0x3a0f28,
	backgroundAlpha: 0.85,
	borderColor: 0xf08a6c,
	borderWidth: 3,
} as const;

/** Durées de transition, en millisecondes. */
/**
 * Transition d'entrée en Bonus — `BonusTransition` (Spine `transition-bloom`).
 * `coveredMs` : instant où le rideau couvre tout l'écran (mesuré à 1,0 s) ;
 * il le reste jusqu'à 1,8 s, assez pour le fondu du fond (600 ms).
 * `zIndex` : au-dessus du bandeau des Free Spins (50) — l'annonce est posée
 * SOUS le rideau pendant qu'il couvre l'écran, et se découvre à sa réouverture.
 */
export const BONUS_TRANSITION = {
	animation: 'bonus_transition',
	width: 1920,
	height: 1080,
	/** Marge de « cover » : aucun bord du cadre ne doit apparaître. */
	bleed: 1.04,
	coveredMs: 1000,
	durationMs: 3050,
	/** AU-DESSUS du bandeau (50/51) : l'annonce est révélée PAR la réouverture du rideau. */
	zIndex: 60,
} as const;

export const TRANSITION_DURATION = {
	/** Fondu croisé entre le fond Base et le fond Bonus. */
	background: 600,
	/** Apparition et disparition du compteur. */
	counter: 300,
	/** Apparition et disparition du bandeau. */
	banner: 250,
} as const;

export const FREE_SPIN_BANNER = {
	/**
	 * Largeur du panneau `bonus-panel-blank`, en unités de design (plateau : 560).
	 * Plafonnée par la largeur de l'écran — voir `FreeSpinBanner`.
	 */
	width: 780,
	holdDuration: 1300,
	/** Invite de l'écran d'entrée en Bonus : c'est le joueur qui lance ses tours. */
	pressPrompt: 'CLICK TO CONTINUE',
	/**
	 * Annonce d'un POUVOIR : plus longue que celle d'un compteur, elle porte deux
	 * lignes d'explication. Elle a tenu 5,5 s (« les visuels partaient trop
	 * vite ») ; ramenée à 2,6 s le 2026-11-26 : sur vidéo, c'était le passage le
	 * plus statique du Bonus, rejoué à chaque pouvoir (retour Stake « too
	 * static »). Le personnage est désormais animé (`artLife`) et un clic passe.
	 */
	featureHoldDuration: 2600,
	/**
	 * Vie au repos du bandeau : respiration, oscillation, battement du titre,
	 * flottement des lignes (unités de design, radians, millisecondes) et
	 * fréquence d'émission des pétales autour du panneau (secondes).
	 */
	idle: {
		breathe: 0.004,
		breatheMs: 2400,
		float: 1.5,
		floatMs: 3100,
		sway: 0.0025,
		swayMs: 3700,
		petalFrequency: 0.09,
	},
	titleSize: 76,
	subtitleSize: 42,
	/** Illustration de pouvoir : taille, et durée de son surgissement. */
	artSize: 400,
	artPopMs: 420,
	/**
	 * Vie du personnage de l'annonce : il n'est plus une image posée. Il sautille
	 * en s'exclamant (`hop`, unités de design, toutes les `hopMs`), penche d'un
	 * côté puis de l'autre à chaque saut (`tilt`, radians), et s'écrase un peu à
	 * chaque retombée (`squash`). Rotations et sauts : pas de respiration d'échelle.
	 */
	artLife: { hop: 26, hopMs: 760, tilt: 0.09, squash: 0.08 },
	/** Entrée du panneau — `uiMotion.enterMs` du pack, comme `WinPanel`. */
	enterMs: 460,
	veilColor: 0x1a0612,
	veilAlpha: 0.5,
	zIndex: 50,
} as const;

/**
 * Rendu d'un Wild TEMPORAIRE (Wild Split).
 *
 * Il porte toujours la texture de l'état 0 — il n'a pas de charge — et une
 * opacité réduite pour se distinguer du Wild permanent. Distinction provisoire :
 * la vraie différenciation visuelle relève de la DA, aucun asset dédié n'a été
 * livré.
 */
/**
 * Wild temporaire (Wild Split). Il était rendu à 72 % d'opacité et 88 % de la
 * taille : sur vidéo, on lisait des Wild délavés (« low quality assets »). Il
 * est désormais plein ; la taille un peu réduite suffit à le distinguer du Wild
 * d'origine, qui porte aussi sa charge.
 */
export const WILD_TEMPORARY = {
	alpha: 1,
	sizeRatio: 0.94,
} as const;


/**
 * Durée du vol du Wild vers sa destination, en millisecondes.
 *
 * ⚠️ Soumise à `SPIN_PACE`, et c'est le réglage qui compte le plus. Profilage
 * d'un spin à trois cascades, avant que ce déplacement ne soit couvert :
 *
 *   wildMove     32,5 %   <- échappait à la molette
 *   reveal       23,5 %
 *   tumbleBoard  23,1 %
 *   winInfo      19,2 %
 *
 * Le déplacement du Wild est donc la plus grosse tranche du spin, devant la
 * chute initiale. Le laisser hors de la molette rendait celle-ci presque
 * inopérante : régler `SPIN_PACE` à 1,45 n'allongeait le spin que de 18 %.
 */
export const WILD_MOVE_DURATION = 420 * SPIN_PACE;

/**
 * Sursaut du Wild au moment où sa charge monte, en millisecondes.
 *
 * Deux temps : la montée en dépassement, puis le retour. Vivait en dur dans
 * `WildFlight.svelte` et échappait donc lui aussi à la molette.
 */
export const WILD_CHARGE_POP = {
	riseDuration: 130 * SPIN_PACE,
	fallDuration: 130 * SPIN_PACE,
	scale: 1.36,
	/** Le Wild DÉCOLLE du plateau pendant son vol : il grossit au premier plan. */
	flightScale: 1.18,
} as const;

/**
 * Taille d'affichage d'un symbole, en proportion de `CELL_SIZE` — donc de la
 * case dessinée, pas du pas de la grille : le symbole tient dans sa case et
 * laisse voir le marquage.
 *
 * Les sources sont en 512×512 et sont réduites au rendu — elles ne sont pas
 * redimensionnées de façon destructive (docs/ASSET_PIPELINE.md).
 */
export const SYMBOL_DISPLAY_RATIO = 0.92;

/** Côté dessiné d'un symbole. */
export const SYMBOL_DISPLAY_SIZE = CELL_SIZE * SYMBOL_DISPLAY_RATIO;

/**
 * HIÉRARCHIE VISUELLE — échelle par famille de symboles, appliquée à
 * `SYMBOL_DISPLAY_SIZE`.
 *
 *   lows       plus petits : on doit les voir sans qu'ils attirent l'œil
 *   premiums   plus grands : ce sont eux que le joueur cherche
 *   Wild       la case entière, et un peu au-delà — il « tient » sa case
 *
 * L'art du Wild n'occupe que 85 % de sa toile : à 1,34 il couvre la case
 * dessinée et déborde de quelques unités sur ses bords, comme demandé.
 * Pure présentation : aucune de ces valeurs n'influe sur un résultat.
 */
export const SYMBOL_TIER_SCALE = {
	low: 0.9,
	high: 1.13,
	wild: 1.34,
} as const;

export const symbolScaleFor = (name: string): number => {
	if (name === 'W' || name === 'SW') return SYMBOL_TIER_SCALE.wild;
	if (name.startsWith('H')) return SYMBOL_TIER_SCALE.high;
	if (name.startsWith('L')) return SYMBOL_TIER_SCALE.low;
	return 1;
};

/**
 * Opacité de la PLAQUE du plateau.
 *
 * Trois valeurs candidates pour la revue visuelle — changer `CELL_OPACITY` pour
 * en essayer une autre, rien d'autre à toucher. Ce n'est volontairement pas un
 * système de thème : juste un point de réglage unique.
 *
 * ⚠️ Les valeurs sont bien plus hautes qu'à l'époque des 25 cases séparées, et
 * ce n'est pas un durcissement gratuit : une case translucide posée sur un décor
 * chargé donnait à chaque symbole un fond DIFFÉRENT, donc un contraste
 * différent. Une plaque à 0,18 serait invisible et ne réglerait rien. C'est
 * l'opacité qui fait tout le travail de lisibilité ici.
 *
 * Le nom reste `CELL_*` : `dev/VisualPanel.svelte` s'en sert pour afficher le
 * réglage courant, et ce n'est pas le moment de renommer une API de debug.
 */
export const CELL_OPACITY_PRESETS = {
	faible: 0.55,
	moyen: 0.72,
	appuye: 0.85,
} as const;

export const CELL_OPACITY: number = CELL_OPACITY_PRESETS.moyen;

/**
 * La PLAQUE : une seule surface sombre derrière toute la grille.
 *
 * ── POURQUOI UNE PLAQUE ET PLUS 25 CASES ────────────────────────────────────
 * Vingt-cinq fonds translucides laissaient le décor passer ENTRE les cases et,
 * surtout, sous chacune d'elles différemment : un symbole posé devant la plante
 * lumineuse n'avait pas le même contraste que le même symbole posé devant le
 * sous-bois sombre. La lisibilité variait donc d'une case à l'autre, et changeait
 * à chaque cascade.
 *
 * Une surface unique donne à tous les symboles le MÊME fond. C'est le seul
 * moyen d'obtenir un contraste constant sans retoucher les symboles eux-mêmes.
 *
 * `padding` est la marge entre le bord de la grille et le bord de la plaque.
 * En portrait l'espace de design ne fait que 600 de large pour une grille de
 * 560 : la marge y est réduite, sinon la plaque toucherait les bords.
 */
export const BOARD_PLATE = {
	padding: 16,
	paddingPortrait: 9,
	backgroundColor: 0x04100e,
	backgroundAlpha: CELL_OPACITY,
	borderColor: 0x8ef0c4,
	borderAlpha: 0.18,
	borderWidth: 2,
	borderRadius: 20,
} as const;

/**
 * Séparateurs internes, tracés sur les gouttières.
 *
 * Quatre lignes verticales et quatre horizontales, très en dessous du seuil de
 * lecture consciente. Ils ne servent pas à dessiner des cases : ils empêchent la
 * plaque de se lire comme un aplat vide quand la grille est peu remplie.
 */
/**
 * Marge de la plaque pour un layout donné — SOURCE UNIQUE.
 *
 * Trois composants en ont besoin : la plaque elle-même, l'éclat qui doit couvrir
 * exactement sa surface, et le compteur de Free Spins qui se pose sur son bord.
 * Recopier le ternaire trois fois garantissait qu'un jour l'un des trois
 * divergerait.
 */
export const platePaddingFor = (layoutType: LayoutType) =>
	layoutType === 'portrait' ? BOARD_PLATE.paddingPortrait : BOARD_PLATE.padding;

export const CELL_SEPARATOR = {
	color: 0x8ef0c4,
	alpha: 0.08,
	thickness: 1,
} as const;

/**
 * Effets des trois features Wild — Rage, Snake, Split.
 *
 * ── PARTI PRIS ──────────────────────────────────────────────────────────────
 * Attaque courte, impact franc, retour au calme rapide. Aucune interpolation
 * longue et flottante : ce qui rend une feature percutante n'est pas la durée,
 * c'est le CONTRASTE entre une anticipation retenue et une frappe brève.
 *
 * Toutes les durées sont en millisecondes.
 */
export const FEATURE_FX = {
	rage: {
		/** Repli avant la frappe : la grille se ramasse et se désature. */
		windUp: { duration: 480, scale: 0.965, saturation: 0.45 },
		/**
		 * SAUT DU WILD vers le centre (`WildFlight`, `boardWildMove` lent) :
		 *   anticipation  il se ramasse (`crouch`) avant de partir ;
		 *   vol           trajectoire de gravité — lent au sommet, rapide aux
		 *                 extrémités — en venant vers l'écran (`apex` : taille au
		 *                 sommet), étiré par la vitesse (`stretch`) ;
		 *   impact        écrasé net (`land`), image TENUE `hitStopMs` (le
		 *                 hit-stop des jeux d'action : 50-100 ms), puis rebond
		 *                 étiré (`rebound`) et retour au repos en `backOut`.
		 * Le plateau réagit APRÈS le hit-stop : séisme, onde et trampoline.
		 */
		leap: {
			crouchMs: 170,
			crouch: { x: 1.14, y: 0.84 },
			flightMs: 760,
			apex: 1.9,
			arc: 90,
			stretch: 0.14,
			land: { x: 1.34, y: 0.68 },
			hitStopMs: 90,
			rebound: { x: 0.9, y: 1.12, ms: 120 },
			settleMs: 320,
		},
		/** Tremblement à l'impact : bref et sec, il ne doit pas masquer le trampoline. */
		quake: { amplitude: 16, duration: 650, frequency: 14 },
		/**
		 * TRAMPOLINE — l'impact fait rebondir l'ancien plateau VERS L'ÉCRAN, en
		 * vague partant du Wild (`stagger` ms par case de distance) :
		 *   crouch  la case encaisse le choc (écrasée) ;
		 *   rise    elle bondit vers le joueur (`peak`), monte (`lift`) et
		 *           s'incline (`tilt`, sens alterné d'une case à l'autre) ;
		 *   hang    suspendue un instant : c'est là qu'on la LIT ;
		 *   fall    elle retombe dans le plateau en rapetissant et s'efface ;
		 *   arrive  le symbole du Book tombe de l'écran sur la case (`from`),
		 *           s'écrase au contact puis se pose.
		 * Lent exprès : l'ancien et le nouveau plateau doivent se lire.
		 *
		 * Repris le 2026-11-26 (vidéo) : à ×1,42 les cases se chevauchaient, et
		 * l'ancien plateau s'effaçait en fondu pendant que le nouveau apparaissait
		 * en fondu — deux plateaux mi-transparents l'un sur l'autre. Désormais
		 * l'ancien symbole bondit moins gros mais plus haut, puis se résorbe
		 * OPAQUE jusqu'au dernier instant (`fallTo`) ; le nouveau TOMBE d'au-dessus
		 * de sa case (`drop`, unités de design), opaque presque aussitôt, et
		 * s'écrase au contact (`squash`).
		 */
		trampoline: {
			stagger: 60,
			crouchMs: 90,
			riseMs: 300,
			peak: 1.22,
			lift: 34,
			tilt: 0.14,
			hangMs: 120,
			fallMs: 220,
			fallTo: 0.12,
			arriveMs: 420,
			drop: 70,
			squash: 0.2,
		},
		/** Temps de lecture du nouveau plateau avant la résolution. */
		hold: 450,
		/** Onde de choc partant de la case d'arrivée du Wild. */
		shockwave: { amplitude: 44, wavelength: 210, speed: 900, duration: 620, brightness: 1.05 },
		/**
		 * Éclat blanc plein cadre, très bref — gardé pour le doublement du Super
		 * Bonus. RETIRÉ de l'impact du Rage le 2026-11-26 : sur vidéo, tout le
		 * plateau blanchissait d'un coup, ce qui faisait bon marché.
		 */
		flash: { color: 0xffe6c2, alpha: 0.5, riseDuration: 60, fallDuration: 260 },
		/**
		 * Secousse du plateau : amplitude en unités de design.
		 *
		 * ⚠️ La fréquence est passée de 26 à 15 Hz après mesure. À 26 Hz un écran
		 * 60 Hz n'échantillonne que 2,3 points par oscillation : le mouvement
		 * n'est plus une secousse mais un crénelage, et il se lit comme du bruit.
		 * À 15 Hz on obtient quatre points par cycle — la trajectoire redevient
		 * lisible tout en restant sèche.
		 */
		shake: { amplitude: 22, duration: 480, frequency: 15 },
	},
	snake: {
		/**
		 * GLISSE DU WILD SURF (`WildFlight`) — refaite le 2026-11-26 après vidéo :
		 * le Wild avançait case par case en s'arrêtant à chaque pas (0,54 s), sous
		 * une traînée de ronds pâles, et les cases changeaient sans réagir.
		 * Désormais :
		 *   départ    il se ramasse (`crouch`, `crouchMs`) puis s'élance ;
		 *   glisse    trajet CONTINU, courbe lissée par les centres des cases, à
		 *             vitesse constante (`cellMs` par case, × `SPIN_PACE`),
		 *             accélération au départ et freinage à l'arrivée ; il surfe
		 *             au-dessus du plateau (`ride` : taille), penche dans les
		 *             virages (`bank`, radians) et ondule de case en case
		 *             (`bob`, unités de design) ;
		 *   passage   chaque case traversée bascule sur le symbole du Book et
		 *             joue son atterrissage (rebond + geste) ;
		 *   arrivée   écrasé net (`land`), image tenue (`hitStopMs`), retour
		 *             élastique (`settleMs`) et secousse brève (`shake`).
		 * Le trajet et les cases viennent du Book : rien n'est calculé ici.
		 */
		surf: {
			crouchMs: 170,
			crouch: { x: 1.16, y: 0.82 },
			cellMs: 150,
			ride: 1.14,
			bank: 0.26,
			bob: 7,
			land: { x: 1.3, y: 0.72 },
			hitStopMs: 70,
			settleMs: 320,
			shake: { amplitude: 9, duration: 340, frequency: 15 },
		},
		/** Frappe de la case convertie au passage du Wild. */
		cellHit: { scaleFrom: 1.6, duration: 230 },
		glowColor: 0x9dff6a,
		/** Impact d'arrivée, plus marqué que les cases traversées. */
		arrival: { shockAmplitude: 24, duration: 460, shakeAmplitude: 11 },
	},
	split: {
		/** Compression du Wild source avant l'éclatement. */
		windUp: { duration: 420, scale: 0.78 },
		/**
		 * LA DIVISION — chaque copie PART DU WILD d'origine et vole jusqu'à sa
		 * case, une après l'autre : le joueur voit le Wild se diviser. Avant, les
		 * copies surgissaient sur leur case sans lien avec lui (vidéo du
		 * 2026-11-26). `startRatio` : taille au départ (elle sort du Wild),
		 * `arc` : hauteur de la cloche (unités de design), `apex` : grossissement
		 * au sommet, `land` : écrasement à l'arrivée, `gap` : pause avant la
		 * suivante. `pop.duration` sert encore quand le Wild d'origine est absent.
		 */
		fly: { flightMs: 460, startRatio: 0.5, arc: 70, apex: 1.4, stretch: 0.12, land: { x: 1.22, y: 0.8 }, settleMs: 240 },
		pop: { duration: 900, from: 2.8, gap: 170 },
		/** Anneau d'arrivée du Wild Surf (impact `split`). */
		land: { scaleFrom: 2.4, duration: 560 },
		/** Temps de lecture une fois les Wild posés, avant la résolution. */
		hold: 450,
		/** Même raison qu'en Rage : 30 Hz était au-delà de ce qu'un écran restitue. */
		shake: { amplitude: 9, duration: 260, frequency: 17 },
	},
} as const;

/**
 * Noms des symboles — ceux du pack (site, catégories « Base » et « Premium »).
 * Partagés par la table de gains et les annonces de pouvoir (Wild Snake).
 */
export const SYMBOL_NAMES = {
	H4: 'Venus Pod',
	H3: 'Sap Beetle',
	H2: 'Moon Moth',
	H1: 'Orchid',
	L1: 'Petal Diamond',
	L2: 'Leaf Club',
	L3: 'Heart Leaf',
	L4: 'Spade Leaf',
	W: 'Combius Wild',
} as const;
