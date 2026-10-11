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
 * C'est ce qui rend `LAYOUT_BANDS.gameBar` fiable : les deux espaces subissent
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
	landscape: { width: 1652, height: 966 },
	portrait: { width: 704, height: 1252 },
};

export type LayoutType = keyof typeof MAIN_SIZES_MAP;

/** Hauteurs des espaces standard Stake, relevées dans `createLayout.svelte.ts`. */
const STANDARD_HEIGHTS: Record<LayoutType, number> = {
	desktop: 1080,
	tablet: 1920,
	landscape: 1080,
	portrait: 1920,
};

/**
 * Hauteur réellement occupée par la game bar Stake, en unités de son espace
 * STANDARD. Ces valeurs sont MESURÉES dans `packages/components-ui-pixi`, pas
 * choisies : chaque layout y positionne son bloc par rapport au bas de l'espace
 * standard, et les libellés montent au-dessus du bloc.
 *
 *   desktop    bloc à H-145 (BASE 135 + 10), libellés à -160  → ~240
 *   tablet     bloc à H-165 (BASE 135 + 30), libellés à -220  → ~320
 *   landscape  bloc à H-205 (BASE 165 + 40), éléments à  -90  → ~215
 *   portrait   drawer déplié, élément le plus haut à H-670    → ~670
 *
 * À revérifier si l'UI Stake est mise à jour.
 */
export const GAME_BAR_STANDARD: Record<LayoutType, number> = {
	// Barres DU JEU (`GameBarWide` / `GameBarTall`, voir `GAME_BAR`) : hauteur
	// réellement occupée depuis le bas de l'écran, fleur Spin comprise.
	desktop: 236,
	tablet: 236,
	landscape: 236,
	portrait: 655,
};

/**
 * Bande haute réservée, sous l'heure, en haut de l'ÉCRAN.
 *
 * Portrait (téléphone) : la rangée Buy Bonus (gauche) + grappe de charge
 * (droite). Le logo n'est pas affiché sur téléphone. Les layouts couchés n'en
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
			// La barre RÉELLEMENT montée est celle de Stake, sur tous les layouts —
			// la barre mobile simplifiée (`MOBILE_BAR`) n'a pas été construite.
			gameBar:
				(GAME_BAR_STANDARD[layoutType] * MAIN_SIZES_MAP[layoutType].height) /
				STANDARD_HEIGHTS[layoutType],
		},
	]),
) as Record<LayoutType, { top: number; hints: number; gameBar: number }>;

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
	symbolFallInBounceSpeed: 0.15 / SPIN_PACE,
	symbolFallOutSpeed: 3.5 / SPIN_PACE,
	// Délais : multipliés.
	symbolFallInInterval: 30 * SPIN_PACE,
	symbolFallOutInterval: 20 * SPIN_PACE,
	reelFallInDelay: 80 * SPIN_PACE,
	reelFallOutDelay: 145 * SPIN_PACE,
	// Géométrie du rebond, inchangée.
	symbolFallInBounceSizeMulti: 0.5,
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
	symbolFallInBounceSizeMulti: 0.3,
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
 * Panneau de GROS GAIN — voir `WinPanel.svelte`.
 *
 * Le TEXTE et la DURÉE viennent de `winLevelMap`, qui traduit le `winLevel` du
 * Book. Rien ici ne décide qu'un gain est « gros » : ce bloc ne contient que la
 * géométrie du panneau.
 *
 * `artWidth` / `artHeight` sont les dimensions de `win-panel-blank`, utilisées
 * pour conserver son ratio quelle que soit la largeur affichée.
 */
export const WIN_PANEL = {
	/** Panneau du pack, agrandi pour que le montant domine l'écran. */
	width: 900,
	artWidth: 1536,
	artHeight: 768,
	titleOffsetY: -90,
	titleSize: 92,
	amountOffsetY: 50,
	amountSize: 150,
	/** Largeur utile du montant, en fraction du panneau — zone de texte du pack. */
	amountFit: 0.6,
	/** Part de la présentation occupée par le décompte — voir `WinPanel`. */
	countUpShare: 0.75,
	/** Maintien du montant après un appui qui saute le décompte. */
	holdAfterSkipMs: 1400,
	veilColor: 0x1a0612,
	veilAlpha: 0.55,
	/**
	 * Entrée et respiration, valeurs du pack (`winPresentation`). Le maintien est
	 * volontairement lent : 4 s par oscillation, pour une amplitude de quelques
	 * pixels. Le panneau ne doit pas bouger plus que le montant qui défile.
	 */
	motion: { enterMs: 460, loopMs: 4000 },
	/** Au-dessus de tout le plateau, sous les bandeaux de Free Spins. */
	zIndex: 30,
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
	 * Rattrapage d'un fond qui vient de démarrer au mauvais niveau. Court, mais
	 * JAMAIS nul : Howler divise la durée du fondu, et `0` donne un volume `NaN`
	 * et un intervalle qui ne s'arrête plus.
	 */
	snapDuration: 24,
	/** Durée de la phrase d'accueil (`sting_welcome`, 5,5 s) : le fond remonte après. */
	welcomeMs: 5200,
	levels: {
		/** Jeu courant. Le mix du pack, sans retouche. */
		play: { music: 1, ambience: 1 },
		/** Présentation d'un gros gain : le fond s'efface derrière le panneau. */
		win: { music: 0.3, ambience: 0 },
		/** Entrée et sortie de Bonus : rien ne doit masquer le jingle. */
		transition: { music: 0.45, ambience: 0 },
	},
} as const;

export type AudioMixLevel = keyof typeof AUDIO_MIX.levels;

/**
 * Habillage de l'UI Stake — voir `GameUiSkin.svelte`.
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
	cardWidth: 1180,
	cardAspect: 310 / 1300,
	cardInner: { left: 0.088, right: 0.91, top: 0.207, bottom: 0.859 },
	cardY: 0.57,
	/** Cadre du « PRESS TO PLAY » (`loading-prompt.webp`), même principe. */
	promptAspect: 243 / 700,
	promptInner: { left: 0.058, right: 0.94, top: 0.145, bottom: 0.917 },
	promptWidth: 470,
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
	 * Badges de multiplicateur : AU-DESSUS du cadre organique. Les gueules des
	 * coins mordent sur les cases d'angle, et le badge y est posé en bas à
	 * droite — une information de jeu ne doit jamais être masquée par le décor.
	 */
	multiplierGrid: 11,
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
export const BOARD_FRAME: Record<LayoutType, { overflow: number }> = {
	desktop: { overflow: 1.36 },
	tablet: { overflow: 1.36 },
	landscape: { overflow: 1.36 },
	/*
	 * Le portrait est limité par la LARGEUR. À 1.22 les lianes mordaient sur les
	 * cases de bord (symboles peu lisibles sur téléphone) ; à 1.32 elles s'en
	 * écartent, au prix d'une grille ~7 % plus petite.
	 */
	portrait: { overflow: 1.32 },
};

/**
 * Part de la texture du cadre réellement peinte — son alpha occupe 93,7 % × 93,3 %
 * de `frame.webp`, le reste est du vide. Le placement du plateau compte cette
 * partie visible, pas la texture.
 */
export const BOARD_FRAME_VISIBLE = 0.935;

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
	/** Toile d'un bourgeon (512 px), en largeur de liane. */
	budSize: 580 / 1254,
	/**
	 * Point d'accroche de chaque état dans sa toile 512 : la pointe du bourgeon
	 * fermé, le haut des pétales de la fleur. Le bourgeon recouvre le bout de
	 * tige de `stemOverlap` pour que la coupe ne se voie jamais.
	 */
	hangAnchor: { closed: 95 / 512, open: 165 / 512 },
	/** Bas du bourgeon dans sa toile — ligne de base du pack. */
	budBottom: 442 / 512,
	stemOverlap: 18 / 1254,
	/**
	 * ÉCLOSION — voir `bloomPose` dans `ChargeMeter.svelte`. Plus longue que le
	 * fondu de `fx.charge` (440 ms) : en 440 ms on ne pouvait montrer qu'un
	 * fondu, pas un bouton qui gonfle, hésite et s'ouvre.
	 */
	bloom: {
		duration: 1150,
		/**
		 * Fin de l'anticipation (bouton qui gonfle et oscille), en fraction. Elle
		 * dure exactement le trajet de l'étincelle (`spark.travel`) : le bouton
		 * « se charge » pendant qu'elle arrive, et s'ouvre quand elle le touche.
		 */
		swellEnd: 0.45,
		/** Le bouton a disparu, la fleur est entièrement visible. */
		swapEnd: 0.6,
		/** Gerbe de pollen : nombre de grains, portée en taille de bourgeon. */
		pollenCount: 12,
		pollenReach: 0.8,
		/** Dépassement de taille à l'ouverture (« pop »). */
		pop: 0.22,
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
	/** Jauge pleine : les fleurs pulsent jusqu'au déclenchement du Bonus. */
	fullPulse: { amplitude: 0.05, periodMs: 1100 },
	/** Retour à zéro (fin de Bonus) : simple fondu, rien à célébrer. */
	closeDuration: 320,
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
 * gauche au-dessus du plateau en portrait. Le logo remplit sa toile carrée.
 */
export const GAME_LOGO = {
	/** `logo.webp` (800 × 506) : le logo est en LARGEUR, plus en carré. */
	aspect: 800 / 506,
	/** Largeur maximale dans la colonne de gauche (desktop, paysage, tablette). */
	width: 300,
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
	byState: {
		land: 'land',
		win: 'win',
		explosion: 'clear',
		hidden: null,
		idleShow: 'hover',
	},
} as const;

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
 * centre — voir `MultiplierGrid`. Millisecondes.
 */
export const MULTIPLIER_SWEEP = {
	stepMs: 70,
	flashMs: 650,
	flashAlpha: 0.75,
	flashColor: 0xffd25a,
} as const;

/**
 * Barre de jeu — `GameBarWide` (desktop, paysage, tablette) et `GameBarTall`
 * (portrait). Unités de l'espace STANDARD de Stake (1920 de large ou de haut).
 *
 * Le rail est le bandeau CREDIT / BET / WIN du site (`hud-rail.webp`, 1600 ×
 * 510), ENTIER, couronne florale comprise — la rogner laissait une coupe nette
 * en haut. Chaque montant s'écrit dans la moitié basse de son champ, sous le mot
 * peint. `fields` : centre des trois champs en fraction de la largeur ;
 * `fieldsY` : centre vertical des champs, `valueY` : hauteur du montant, en
 * fraction de la hauteur du rail. Les boutons s'alignent sur les champs.
 */
export const GAME_BAR = {
	rail: {
		aspect: 1600 / 510,
		fields: { balance: 0.233, bet: 0.5005, win: 0.773 },
		fieldsY: 0.581,
		valueY: 0.643,
		/** Demi-largeur du champ BET : les boutons − / + s'y posent aux bords. */
		betHalfWidth: 0.12,
		/**
		 * Écart des − / + en fraction de cette demi-largeur : posés sur les losanges
		 * qui séparent les champs, ils laissent tout le champ au montant.
		 */
		stepperSpread: 0.94,
	},
	wide: { railWidth: 720, bottom: 4, button: 0.7, spin: 0.95, gap: 128, stepper: 0.4 },
	/**
	 * Téléphone COUCHÉ — tenu à deux mains, un pouce de chaque côté. Le rail
	 * reste sous le plateau ; les commandes passent dans les bandes latérales :
	 * Spin dominant à DROITE (`spinInset` du bord, un peu sous le milieu),
	 * turbo et auto en arc à sa gauche, Menu en bas à GAUCHE. En espace standard
	 * (hauteur 1080) : sur un téléphone 19,5:9 la barre « en ligne » n'y faisait
	 * plus que 40 px de haut.
	 */
	phone: {
		spin: 1.6,
		button: 0.95,
		spinInset: 210,
		spinY: 0.6,
		sideInset: 430,
		sideRise: 160,
		menuInset: 140,
		menuBottom: 140,
		menuStep: 190,
	},
	/**
	 * Téléphone debout — pensé pour le POUCE. Spin dominant au centre bas
	 * (`spin`), turbo et auto juste à côté (`inner`), menu et son, moins
	 * utilisés, plus petits aux extrémités (`outer`, `side`). Spin levé de
	 * `rowY` : loin du bord, hors de la barre de geste des téléphones. Tout le
	 * champ BET ouvre le menu des mises ; − / + posés sur les losanges.
	 */
	tall: {
		railWidth: 960,
		railBottom: 345,
		rowY: 200,
		button: 0.88,
		side: 0.78,
		spin: 1.45,
		inner: 232,
		outer: 420,
		/** Turbo / auto un peu plus bas que le Spin : l'arc que décrit le pouce. */
		innerDrop: 22,
		stepper: 0.58,
		stepperSpread: 1.1,
		/** Réduction maximale de la barre sur les téléphones les plus courts. */
		minFit: 0.72,
	},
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
	startDelayMs: 2500,
	/** Intervalle entre deux démonstrations. */
	intervalMs: 2800,
	/** Symboles qui jouent ensemble à chaque intervalle. */
	perTick: 1,
} as const;

export const BACKGROUND_ART = {
	width: 1672,
	height: 941,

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
export const BACKGROUND_MOTION = {
	frontTop: 319,
	/**
	 * Position de départ (px du décor, `layers.json`) ; `phase` décale leur
	 * balancement vertical. Les nuages du HAUT dérivent (`drift`) : en plein
	 * ciel, ils ont été découpés en entier (`whole` dans le spec). Celui
	 * d'HORIZON reste à son balancement : il est fondu dans la brume, déplacé il
	 * traînerait une tache — il oscille de ± `sway` px.
	 */
	clouds: [
		{ key: 'cloud-top-right', x: 1326, y: 112, phase: 1.7, drift: true, sway: 0, swayMs: 1 },
		{ key: 'cloud-top-center', x: 986, y: 186, phase: 3.1, drift: true, sway: 0, swayMs: 1 },
		{ key: 'cloud-top-center-small', x: 833, y: 196, phase: 0.4, drift: true, sway: 0, swayMs: 1 },
		{ key: 'cloud-mid-left', x: 186, y: 391, phase: 4.4, drift: false, sway: 28, swayMs: 73000 },
	],
	/**
	 * DÉRIVE des nuages, de gauche à droite, TOUS à la même vitesse : les écarts
	 * entre eux ne bougent jamais. Boucle de longueur `largeur du décor + wrap` :
	 * un nuage ne repart à gauche qu'une fois entièrement sorti à droite, et
	 * réapparaît entièrement caché à gauche (`wrap` ≥ le plus large, 674 px).
	 * Un tour complet ≈ (1672 + 720) / 9 ≈ 4 min 25 s.
	 */
	cloudDrift: { speed: 9, wrap: 720 },
	/** Balancement vertical des nuages, en px du décor. */
	cloudBob: 3,
	cloudBobPeriodMs: 50000,
	/** Lueur lente des deux lunes peintes : centre et rayon en px du décor. */
	moons: [
		{ x: 213, y: 154, radius: 112, periodMs: 9000 },
		{ x: 447, y: 201, radius: 33, periodMs: 7000 },
	],
	pollen: { count: 40, color: 0xfff6dc, sizeMin: 3, sizeMax: 6.5, speedMin: 6, speedMax: 16 },
	// Plus claires que les orbes peintes : sur le fond rose du Bonus, des spores
	// du même rose disparaissaient.
	spores: { count: 26, colors: [0xffd6e8, 0xffffff, 0xffa3c8], sizeMin: 6, sizeMax: 15, speedMin: 7, speedMax: 18 },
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
	 * Idle image par image, relevé dans `sprites/vorax/vorax.frames.json`
	 * (sortie de `pack-frame-animation.py`) : 64 images à 24 i/s, ancrage à la
	 * base de la plante dans la découpe.
	 */
	idle: { frames: 64, fps: 24, anchor: { x: 0.51748, y: 0.98748 } },
	heightRatio: 0.42,
	/** Ancrage à la base de la tige : quelques feuilles basses passent sous le sol. */
	groundSink: 0.02,
	bandFill: 0.82,
	minHeightRatio: 0.24,
	/**
	 * Boîte de la plante dans les images de l'idle (découpe 429 × 462 px, version
	 * HD 512) : sert à déduire la largeur depuis la hauteur, et l'échelle commune
	 * de l'idle. À 1080p la plante s'affiche à ~1:1 — nette.
	 */
	width: 429,
	height: 462,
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
export const SYMBOL_ASSET_MAP = {
	H1: 'pod',
	H2: 'orchid',
	H3: 'moth',
	H4: 'beetle',
	L1: 'diamond',
	L2: 'club',
	L3: 'heart',
	L4: 'spade',
	W: 'wild',
	/**
	 * Skin Spine du Super Wild : celle du Wild, qui ne sert plus qu'au TIMING
	 * de ses états. Son visuel est le sprite `super-wild`, posé par
	 * `Symbol.svelte` et `WildFlight.svelte` — voir `SUPER_WILD`.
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
/** Visuel du Super Wild — voir `Symbol.svelte`. */
export const SUPER_WILD = {
	breatheMs: 2600,
	glowMs: 1400,
	glowRatio: 1.15,
	glowColor: 0xffd25a,
} as const;

/**
 * Mise en avant des symboles gagnants : ils grossissent pendant leur gain et
 * jusqu'à leur effacement — voir `Symbol.svelte`.
 */
export const WIN_EMPHASIS = {
	scale: 1.22,
	riseMs: 220,
	fallMs: 180,
} as const;

/**
 * Tension du Wild — voir `WildTension.svelte`. La transe à 3/4 bat à 76 BPM,
 * un cœur au repos qui s'emballe à peine : présent sans saturer l'écran.
 */
export const WILD_TENSION = {
	heartbeat: { intensity: 1, bpm: 76, shake: 0, color: 0xff2f6e },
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
	/** Suspense sur la case du Wild : anneau doré qui s'ouvre en boucle, pollen. */
	suspense: { ringMs: 700, color: 0xffd25a },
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
 * Badge de multiplicateur de case — voir `MultiplierBadge.svelte`.
 *
 * Le kit prescrit `multiplier-ring-blank` + un texte vivant pour le
 * multiplicateur de case (« `cell-x` → anneau vierge + texte »). L'anneau est
 * posé dans le COIN de la case, pas au centre : nos symboles remplissent la
 * case, et un anneau centré les masquerait.
 *
 * Tout est en fraction de `CELL_SIZE` : le badge suit la case sur tous les
 * layouts. La valeur est composée en police de victoire, comme tous les
 * chiffres du jeu.
 */
export const MULTIPLIER_BADGE = {
	/**
	 * Diamètre de l'anneau. 0,5 et non plus 0,58 : depuis que le Wild déborde de
	 * sa case, un anneau plus grand mordait sur son lettrage.
	 */
	sizeRatio: 0.5,
	/** Centre de l'anneau depuis le centre de la case (coin bas-droit). */
	offsetRatio: { x: 0.33, y: 0.33 },
	/** Taille de la valeur ; réduite pour les longues valeurs, voir `fitWidth`. */
	fontSize: 22,
	/** Largeur maximale du texte, en fraction du diamètre de l'anneau. */
	fitWidth: 0.86,
	/** Apparition à chaque nouvelle valeur — courbe `pop` de `fx-motion.js`. */
	popDuration: 440,
	/**
	 * RAMPE DE COULEUR — du vert au rouge flamme, sur l'échelle LOGARITHMIQUE
	 * des multiplicateurs : ×2, ×4, ×8… progressent d'un cran chacun jusqu'au
	 * plafond. Une échelle linéaire laisserait tout en vert jusqu'à ×1000.
	 * L'anneau est une version claire en niveaux de gris de `multiplier-ring-
	 * blank`, que la teinte colore.
	 */
	colorStops: [0x5fd36a, 0xb8e04a, 0xffd23f, 0xff8a2a, 0xff3216],
	/**
	 * Lueur derrière l'anneau, à partir de cette position sur la rampe. Les
	 * petites valeurs restent nues : 25 cases qui brillent, c'est du bruit.
	 */
	glowFrom: 0.5,
	glowPulseMs: 1600,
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
	 * lignes d'explication qu'il faut avoir le temps de lire (5,5 s à la demande :
	 * les visuels partaient trop vite).
	 */
	featureHoldDuration: 5500,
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
export const WILD_TEMPORARY = {
	alpha: 0.72,
	sizeRatio: 0.88,
} as const;

/**
 * Durée d'un PAS du Wild Snake, en millisecondes. Un trajet peut faire 24 cases.
 * Soumise à `SPIN_PACE`.
 */
export const WILD_SNAKE_STEP_DURATION = 135 * SPIN_PACE;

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
	low: 0.84,
	high: 1.08,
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
		windUp: { duration: 220, scale: 0.965, saturation: 0.45 },
		/** Onde de choc partant de la case d'arrivée du Wild. */
		shockwave: { amplitude: 44, wavelength: 210, speed: 900, duration: 620, brightness: 1.05 },
		/** Éclat blanc plein cadre, très bref. */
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
		/**
		 * Renouvellement des 24 cases en VAGUE RADIALE depuis le centre.
		 * `stagger` est le retard ajouté par case de distance au centre.
		 */
		renew: { stagger: 34, duration: 190, scaleFrom: 0.55 },
	},
	snake: {
		/** Longueur de la traînée, en segments derrière la tête. */
		trailLength: 6,
		trailAlpha: 0.55,
		trailFade: 260,
		trailSizeRatio: 0.72,
		/** Frappe de la case convertie au passage du Wild. */
		cellHit: { scaleFrom: 1.6, duration: 230 },
		glowColor: 0x9dff6a,
		/** Impact d'arrivée, plus marqué que les cases traversées. */
		arrival: { shockAmplitude: 24, duration: 460, shakeAmplitude: 11 },
	},
	split: {
		/** Compression du Wild source avant l'éclatement. */
		windUp: { duration: 170, scale: 0.78 },
		/** Vol de chaque éclat vers sa case. */
		flight: { duration: 300, arcHeight: 90, sizeRatio: 0.62 },
		/** Atterrissage : sursaut puis stabilisation. */
		land: { scaleFrom: 1.7, duration: 260 },
		/** Même raison qu'en Rage : 30 Hz était au-delà de ce qu'un écran restitue. */
		shake: { amplitude: 9, duration: 260, frequency: 17 },
	},
} as const;

/**
 * Noms des symboles — ceux du pack (site, catégories « Base » et « Premium »).
 * Partagés par la table de gains et les annonces de pouvoir (Wild Snake).
 */
export const SYMBOL_NAMES = {
	H4: 'Sap Beetle',
	H3: 'Moon Moth',
	H2: 'Orchid',
	H1: 'Venus Pod',
	L1: 'Petal Diamond',
	L2: 'Leaf Club',
	L3: 'Heart Leaf',
	L4: 'Spade Leaf',
	W: 'Combius — Wild',
} as const;
