import { type SpinningReelSymbolState } from 'utils-slots';
import type config from './config';

export type SymbolName = keyof typeof config.symbols;
export type RawSymbol = {
	name: SymbolName;
	multiplier?: number;
	scatter?: boolean;
	wild?: boolean;
	/** Scission : la case compte pour deux occurrences (event `powers`). */
	split?: boolean;
	/** Contrechamp : départ d'une lecture inverse, en colonne 5 (event `powers`). */
	marked?: boolean;
	/** Free spins : Wild incrusté, resté en place depuis un spin précédent (`reveal`). */
	incrust?: boolean;
	/** PRÉSENTATION seulement (posé par les handlers, jamais dans le book). */
	fx?: CellFxStamps;
};

/** Gestes du Wild livré (`w.json`), joués sur sa case (`WILD_GESTURES`). */
export type WildGesture = 'spawn' | 'incrust' | 'revive' | 'release';

/**
 * Départ (`performance.now()`) de l'entrée de chaque effet d'une case. Le
 * plateau RECRÉE un symbole qui passe dans son contexte animé (gain) :
 * l'instance neuve reprend l'entrée où elle en est, ou passe à sa boucle.
 *   split / seal / chevron  entrées `cellFx` (Scission, Contrechamp) ;
 *   wild                    geste du Wild ; `from` : multiplicateur affiché
 *                           avant un `revive`, jusqu'à son `reviveBadge`.
 */
export type CellFxStamps = {
	split?: number;
	seal?: number;
	chevron?: number;
	wild?: { kind: WildGesture; at: number; from?: number };
};
export type BetMode = keyof typeof config.betModes;
export type GameType = keyof typeof config.paddingReels;

export const SYMBOL_STATES = [
	'static',
	'spin',
	'land',
	'win',
	// Gagnant sans geste Spine (zoom et lueur seuls) : au-delà des
	// WIN_GESTURE_MAX cases gagnantes, pour tenir 60 fps (`Board.svelte`).
	'winQuiet',
	'postWinStatic',
	'explosion',
] as const;

export type SymbolState = SpinningReelSymbolState | (typeof SYMBOL_STATES)[number];

export type Position = {
	reel: number;
	row: number;
};
