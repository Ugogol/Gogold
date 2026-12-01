import { stateConfig, stateUrlDerived } from 'state-shared';

/**
 * Réglages visuels de la barre GoGold — variables `--cb-*` et `--bar-*` de
 * `barre.css` (kit « control-bar »), converties pour Pixi (couleurs en nombres,
 * opacités à part). Boutons inclinés, noir translucide, contour blanc fin,
 * finition plate.
 */
export const THEME = {
	/** Inclinaison des boutons (skewX), en degrés ; le contenu reste droit. */
	skew: -10,
	/** Arrondi des coins, en u. */
	radius: 0.75,
	fill: 0x000000,
	/** 0,3 dans le kit, sur un flou d'arrière-plan ; plus dense ici, Pixi n'a pas ce flou. */
	fillAlpha: 0.46,
	fillHoverAlpha: 0.58,
	/**
	 * Voile sous la barre (`BarScrim`) : couleur, hauteur en multiple de la
	 * bande occupée, et opacité du haut (0) vers le bas (1).
	 */
	scrim: {
		color: 0x14060f,
		reach: 1.45,
		stops: [
			[0, 0],
			[0.45, 0.3],
			[1, 0.62],
		] as [number, number][],
	},
	/** Appui : voile blanc. */
	pressColor: 0xffffff,
	pressAlpha: 0.14,
	line: 0xffffff,
	lineAlpha: 0.9,
	lineOffAlpha: 0.4,
	ink: 0xffffff,
	inkOffAlpha: 0.45,
	/** Turquoise : jauge de mise, Turbo / Auto actifs, sélection. */
	accent: 0x19c3cf,
	rail: 0xffffff,
	railAlpha: 0.38,
	/**
	 * Fenêtres (menu, réglages) : `bar-pop`. Le kit pose 55 % sur un flou
	 * d'arrière-plan (`backdrop-filter`) que Pixi n'a pas : plus opaque ici pour
	 * rester lisible au-dessus du plateau.
	 */
	popFill: 0x000000,
	popAlpha: 0.74,
	rowFillAlpha: 0.06,
	rowFillHoverAlpha: 0.14,
	rowLineAlpha: 0.45,
	/** BUY : dégradé turquoise de la DA, haut → bas (`buy-bonus.css`). */
	buyTop: 0x5cc4ba,
	buyMid: 0x30968e,
	buyBottom: 0x186060,
	buyHoverTop: 0x70d6cb,
	buyHoverMid: 0x3ea89f,
	buyHoverBottom: 0x1e706e,
	shadow: { color: 0x000000, alpha: 0.35, blur: 2, distance: 1, angle: Math.PI / 2 },
	/**
	 * FINITION « MATIÈRE » (2026-11-27) — la barre était plate (noir translucide,
	 * filet blanc) et lue « poor UI ». Les boutons ont désormais :
	 *   corps   dégradé prune profond, haut → bas (`body`, survol `bodyHover`) ;
	 *   reflet  filet clair sous le bord haut (`gloss`) ;
	 *   ombre   portée sous le bouton (`drop`, en px CSS) ;
	 *   contour OR, signature du studio (`gold`, haut → bas) ; le turquoise reste
	 *           la couleur des états ACTIFS (Turbo, Auto, sélection).
	 * Le Spin a un double anneau doré qui pulse doucement (`spinGlow`), et les
	 * montants BALANCE · WIN · BET une plaque commune (`plate`).
	 */
	body: { top: 0x3a2142, bottom: 0x120914, alpha: 0.9 },
	bodyHover: { top: 0x4c2c57, bottom: 0x1b0e1f, alpha: 0.94 },
	gloss: { color: 0xffffff, alpha: 0.22 },
	drop: { color: 0x000000, alpha: 0.4, offset: 2.5 },
	gold: [0xfff0b8, 0xe7b452, 0xa86f1f],
	goldOffAlpha: 0.45,
	spinGlow: { color: 0xffd66b, alpha: 0.32, width: 5, periodMs: 2200 },
	/**
	 * SPIN MIS EN AVANT : seul bouton DORÉ de la barre (corps or, flèches
	 * prune sombre), traversé par un reflet toutes les `shineMs`. Pendant un
	 * tour ou désactivé, il garde son or, atténué.
	 */
	spin: {
		top: 0xffe9a0,
		mid: 0xf3b740,
		bottom: 0xb06a17,
		hoverTop: 0xfff2c0,
		hoverMid: 0xf8c65a,
		hoverBottom: 0xc27a20,
		ink: 0x3a1430,
		rim: 0x6e3a0c,
		offAlpha: 0.55,
		shineMs: 3600,
	},
	plate: { top: 0x2a1630, bottom: 0x0e0710, alpha: 0.78, padX: 0.9, padY: 0.45, radius: 0.9 },
} as const;

/**
 * Ombre des libellés et montants de la barre (BALANCE, WIN, BET) : plus marquée
 * que celle du kit (35 %, 2 px), illisible sur un décor clair. Proportionnelle
 * à la taille du texte : les montants de Stake sont écrits en 45 puis réduits,
 * les libellés directement à leur taille.
 */
export const textShadow = (fontSize: number) => ({
	color: 0x000000,
	alpha: 0.85,
	blur: fontSize * 0.2,
	distance: fontSize * 0.07,
	angle: Math.PI / 2,
});

/** Polices du kit (SIL OFL), enregistrées par `fonts.ts`. */
export const FONTS = {
	title: 'GoGold Montserrat',
	name: 'GoGold Oswald',
} as const;

/**
 * VOCABULAIRE SOCIAL (Stake.US, règles Engine #77 / #225 / #188) : « bet » →
 * « play », « buy » → « get », « paytable » → « win table ». Même règle que
 * le vocabulaire du SDK (`i18nDerived`).
 */
export const isSocial = () => stateUrlDerived.social() || Boolean(stateConfig.jurisdiction?.socialCasino);
export const word = (normal: string, social: string) => (isSocial() ? social : normal);
