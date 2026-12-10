import { Tween } from 'svelte/motion';
import { stateBetDerived } from 'state-shared';

import { BOARD_DIMENSIONS, SPIN_OPTIONS_DEFAULT, SYMBOL_SIZE } from './constants';

/**
 * BAIT DE SCATTER — « le moment où l'on retient son souffle ».
 *
 * Donnée : `reveal.anticipation` du BOOK (0 = rien, 1/2/3 = niveau croissant),
 * posée ici par le handler `reveal` le temps de la rotation. Le SDK lève
 * `reelState.anticipating` d'un rouleau quand le précédent s'arrête
 * (`createEnhanceBoardSpin`), `Board.svelte` la baisse à son arrêt : la colonne
 * en cours de bait est celle qui anticipe sans être arrêtée (`baitFocus`).
 * Rien ne se déclenche sans anticipation dans le book.
 *
 * Ce module ne porte que des valeurs de présentation, animées par
 * `BaitDirector.svelte` (et `setStageLight` pour les gros gains) et lues par la scène et le
 * plateau : lumière, caméra, immobilité des follets, dilatation des pupilles.
 * Aucun résultat n'y est décidé.
 */
export const stateBait = $state({
	/** `reveal.anticipation` du spin en cours ; vide hors rotation. */
	levels: [] as number[],
	/** Arrêt rapide pendant la rotation : le bait est coupé jusqu'au prochain `reveal`. */
	cut: false,
});

/**
 * Réglages par niveau d'anticipation (index = niveau, 0 = repos), validés à
 * l'œil sur captures :
 *   light    luminosité des rouleaux arrêtés et du décor (brief : 35–45 %) ;
 *   zoom     poussée de caméra vers la colonne (plateau et scène ensemble) ;
 *   dilate   part de la dilatation livrée (`dilate`) tenue par les pupilles ;
 *   window   durée du bait d'une colonne (s) : de l'arrêt de la précédente à
 *            son propre arrêt, rebond compris ≈ +0,24 s ;
 *   crawl    fin de course LENTE (s) : la colonne finit sa rotation au ralenti,
 *            les symboles du book entrent dans la fenêtre un par un.
 * `window` et `crawl` allongés le 2026-12-07 (retour joueur : le dénouement
 * tombait trop vite) — la nappe porte le début, le riser les 1,5 dernières s.
 */
export const BAIT = {
	light: [1, 0.42, 0.37, 0.32],
	zoom: [1, 1.03, 1.042, 1.055],
	dilate: [0, 0.55, 0.8, 1],
	window: [0, 2.6, 3.0, 3.4],
	crawl: [0, 1.2, 1.4, 1.6],
} as const;

export const baitLevel = (level: number) => Math.max(0, Math.min(3, Math.round(level))) as 0 | 1 | 2 | 3;

/** Teinte grise d'une luminosité 0–1 (Pixi `tint`). */
export const grey = (amount: number) => {
	const c = Math.round(255 * Math.max(0, Math.min(1, amount)));
	return (c << 16) | (c << 8) | c;
};

/** Valeurs animées par `BaitDirector`, lues par les composants (Tween de Svelte). */
export const baitMotion = {
	/** Luminosité du décor : fond, atmosphère, paupières, follets, cadre du plateau. */
	decor: new Tween(1),
	/** Luminosité de chaque rouleau (les Scatters posés restent pleins). */
	reels: Array.from({ length: BOARD_DIMENSIONS.x }, () => new Tween(1)),
	/** Luminosité des Scatters posés : pleins pendant le bait, ils reculent avec la salle (`setStageLight`). */
	scatters: new Tween(1),
	/** Caméra : échelle autour du centre de la colonne `focusReel` (0–4, fractionnaire). */
	zoom: new Tween(1),
	focusReel: new Tween((BOARD_DIMENSIONS.x - 1) / 2),
	/** Follets au repos : 0 = flottement livré, 1 = immobiles (`controller.still`). */
	still: new Tween(0),
	/** Dilatation des pupilles : instant du clip livré `dilate` (0–0,8 s) et part tenue. */
	dilateTime: new Tween(0.8),
	dilateAmount: new Tween(0),
	/**
	 * Les yeux TIENNENT leur regard (bait, puis `stareCamera`) : le repos livré
	 * (`idle` de l'oracle, qui cligne deux fois toutes les 8 s) est suspendu,
	 * une fois les yeux ouverts. Sinon un clignement d'`idle` sous un regard
	 * tenu rend l'intérieur des yeux transparent, paupières ouvertes.
	 */
	held: false,
};

/**
 * Lumière de la salle hors bait (gros gain, max win, intro et outro du bonus) : même
 * réglage que le bait, donc même décor, mêmes rouleaux, et des yeux qui restent
 * pleins. Le bait est toujours fini quand un gain se présente.
 */
export const setStageLight = (decor: number, reels: number, duration: number) => {
	baitMotion.decor.set(decor, { duration });
	baitMotion.reels.forEach((tween) => tween.set(reels, { duration }));
	baitMotion.scatters.set(reels, { duration });
};

/** Colonne en cours de bait : elle anticipe et tourne encore. -1 sinon. */
export const baitFocus = (board: { reelState: { anticipating: boolean; motion: string } }[]) =>
	board.findIndex((reel) => reel.reelState.anticipating && reel.reelState.motion !== 'stopped');

// --- Rotation d'une colonne anticipée -----------------------------------------
/**
 * Le SDK (`createReelForSpinning`) fait tourner une colonne anticipée comme les
 * autres, sur `reelPaddingMultiplierAnticipated` × 7 symboles de plus : par
 * défaut 10, soit ~2,8 s de plus PAR colonne, à pleine vitesse jusqu'au bout.
 * Ici : même vitesse que les autres colonnes au départ (aucun indice avant
 * l'arrêt de la colonne précédente), puis fin de course au RALENTI
 * (`reelSpinSpeedBeforeBounce` réduit : `crawl`), et le padding calculé pour
 * que la colonne s'arrête `window` après la précédente. Les deux tronçons sont
 * ceux du SDK (`anticipatedSpin` : `reelSpinSpeed`, puis
 * `reelSpinSpeedBeforeBounce` sur la dernière distance).
 * Turbo : les durées sont divisées par `timeScale()` (le SDK garde
 * l'anticipation en turbo).
 */
const REEL_LENGTH = BOARD_DIMENSIONS.y + 2;
/** Dernier tronçon (px) : de `-h × 7 × padding normal` à `-h + rebond`. */
const FINAL_SLIDE =
	SYMBOL_SIZE *
	(REEL_LENGTH * SPIN_OPTIONS_DEFAULT.reelPaddingMultiplierNormal - 1 + SPIN_OPTIONS_DEFAULT.reelBounceSizeMulti);

export const anticipatedSpinOptions = (reelIndex: number) => {
	const scale = stateBetDerived.timeScale();
	const level = baitLevel(stateBait.levels[reelIndex] || 1) || 1;
	const previous = baitLevel(stateBait.levels[reelIndex - 1] ?? 0);
	const crawlMs = (BAIT.crawl[level] * 1000) / scale;
	const previousCrawlMs = previous
		? (BAIT.crawl[previous] * 1000) / scale
		: FINAL_SLIDE / SPIN_OPTIONS_DEFAULT.reelSpinSpeedBeforeBounce;
	const windowMs = (BAIT.window[level] * 1000) / scale;
	// Symboles de plus au premier tronçon pour s'arrêter `window` après la précédente.
	const extraSymbols = ((windowMs - crawlMs + previousCrawlMs) * SPIN_OPTIONS_DEFAULT.reelSpinSpeed) / SYMBOL_SIZE;
	return {
		...SPIN_OPTIONS_DEFAULT,
		reelSpinSpeedBeforeBounce: FINAL_SLIDE / crawlMs,
		reelPaddingMultiplierAnticipated: Math.max(0.5, extraSymbols / REEL_LENGTH),
	};
};
