import type { RawSymbol, SymbolState } from './types';

/**
 * EYE SEE YOU — constantes du plateau (repris d'`apps/lines`, grille 5 × 5).
 *
 * SQUELETTE : les symboles sont dessinés (`Symbol.svelte`), aucun asset de
 * symbole n'est chargé. La table `SYMBOL_INFO_MAP` du sample, qui pointait vers
 * ses Spine et sprites, viendra avec la DA du jeu.
 */
export const SYMBOL_SIZE = 120;

export const REEL_PADDING = 0.53;

/** Codes payants du document de conception, par famille. */
export const HIGH_SYMBOLS = ['H1', 'H2', 'H3', 'H4'];
export const LOW_SYMBOLS = ['L1', 'L2', 'L3', 'L4'];

// Plateau initial : 5 rouleaux de 5 cases, plus une case de défilement en haut
// et en bas (format du book, `include_padding`). Aucune voie n'y est complète.
const initialReel = (codes: string[]): RawSymbol[] => codes.map((name) => ({ name }) as RawSymbol);
export const INITIAL_BOARD: RawSymbol[][] = [
	initialReel(['L2', 'H1', 'L3', 'H4', 'L1', 'H2', 'L4']),
	initialReel(['H3', 'L4', 'H2', 'L1', 'H4', 'L3', 'H1']),
	initialReel(['L1', 'H4', 'L2', 'S', 'L3', 'H1', 'L2']),
	initialReel(['H2', 'L3', 'H3', 'L4', 'H1', 'L2', 'H3']),
	initialReel(['L4', 'H2', 'L1', 'H3', 'L2', 'H4', 'L1']),
];

export const BOARD_DIMENSIONS = { x: INITIAL_BOARD.length, y: INITIAL_BOARD[0].length - 2 };

export const BOARD_SIZES = {
	width: SYMBOL_SIZE * BOARD_DIMENSIONS.x,
	height: SYMBOL_SIZE * BOARD_DIMENSIONS.y,
};

/** Marge (unités de design) entre le plateau et les bords libres de l'écran. */
export const BOARD_MARGIN = 24;

export const INITIAL_SYMBOL_STATE: SymbolState = 'static';

const SPIN_OPTIONS_SHARED = {
	reelBounceBackSpeed: 0.15,
	reelSpinSpeedBeforeBounce: 4,
	reelPaddingMultiplierNormal: 1.2,
	reelPaddingMultiplierAnticipated: 10,
	reelSpinDelay: 145,
};

export const SPIN_OPTIONS_DEFAULT = {
	...SPIN_OPTIONS_SHARED,
	reelPreSpinSpeed: 2,
	reelSpinSpeed: 3,
	reelBounceSizeMulti: 0.3,
};

export const SPIN_OPTIONS_FAST = {
	...SPIN_OPTIONS_SHARED,
	reelPreSpinSpeed: 5,
	reelSpinSpeed: 5,
	reelBounceSizeMulti: 0.05,
};

/** Durée de l'effet provisoire d'un symbole gagnant, avant de rendre la main au plateau. */
export const SYMBOL_WIN_MS = 650;
