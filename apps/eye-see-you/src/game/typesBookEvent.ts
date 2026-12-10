import type { BetType } from 'rgs-requests';

import type { SymbolName, RawSymbol, GameType, Position } from './types';

// book events shared with scatter game
type BookEventReveal = {
	index: number;
	type: 'reveal';
	board: RawSymbol[][];
	paddingPositions: number[];
	anticipation: number[];
	gameType: GameType;
};

type BookEventSetTotalWin = {
	index: number;
	type: 'setTotalWin';
	amount: number;
};

type BookEventFinalWin = {
	index: number;
	type: 'finalWin';
	amount: number;
};

type BookEventFreeSpinTrigger = {
	index: number;
	type: 'freeSpinTrigger';
	totalFs: number;
	positions: Position[];
};

/**
 * Œil plein sans montée de palier (Ascension, `game_events.eye_retrigger_event`) :
 * `positions` = les Scatters qui ont rempli l'œil.
 */
type BookEventFreeSpinRetrigger = {
	index: number;
	type: 'freeSpinRetrigger';
	totalFs: number;
	positions: Position[];
};

type BookEventUpdateFreeSpin = {
	index: number;
	type: 'updateFreeSpin';
	amount: number;
	total: number;
	/** Palier des free spins en cours (`game_events.tier_freespin_event`). */
	tier: BonusTier;
};

type BookEventSetWin = {
	index: number;
	type: 'setWin';
	amount: number;
	winLevel: number;
};

type BookEventFreeSpinEnd = {
	index: number;
	type: 'freeSpinEnd';
	amount: number;
	winLevel: number;
};

/**
 * Un gain de `winInfo`. Les champs de `meta` propres au jeu
 * (`math/games/0_0_eye_see_you/esy_ways.py`, `win_entry`) EXPLIQUENT un gain
 * déjà calculé, sans rien décider ; cases au format du book, comme `positions`.
 */
export type WinInfoWin = {
	symbol: SymbolName;
	kind: number;
	/** Montant du book : multiples de la mise × 100 (`BOOK_AMOUNT_MULTIPLIER`). */
	win: number;
	positions: Position[];
	meta: {
		ways: number;
		/** `reverse` : voie de Contrechamp, lue de C5 vers C1. */
		direction: 'forward' | 'reverse';
		/** Tarif × nombre de voies, avant multiplicateurs (montant du book). */
		winWithoutMult: number;
		globalMult: number;
		/** Multiplicateur moyen par voie : `win` = `winWithoutMult` × `symbolMult`. */
		symbolMult: number;
		/**
		 * Une liste par colonne traversée, dans l'ordre de lecture : les
		 * multiplicateurs de ses Wilds. [[], [5], [8]] se lit « ×5 · ×8 ».
		 */
		wildCols: number[][];
		/** Cases scindées de la voie : chacune y compte deux fois. */
		splitCells: Position[];
		/** Voie inverse seulement : la case de C5 marquée par Contrechamp. */
		marked?: Position;
	};
};

type BookEventWinInfo = {
	index: number;
	type: 'winInfo';
	totalWin: number;
	wins: WinInfoWin[];
};

/**
 * Plafond de gain atteint (`wincap_event` du SDK) : montant du round, plafonné.
 * Le Math arrête là le round ; suivent `setTotalWin`, `freeSpinEnd` en free
 * spins, puis `finalWin`.
 */
type BookEventWincap = {
	index: number;
	type: 'wincap';
	amount: number;
};

/** Paliers des free spins (document de conception p. 3). */
export type BonusTier = 'eveil' | 'convergence' | 'eclipse';

/**
 * Free spins : ensemble des Wilds incrustés après le spin. `new` sur ceux qui
 * viennent de s'incruster ; `released` : ceux qui ont cédé leur place.
 */
export type IncrustWild = { reel: number; row: number; multiplier: number; new?: boolean };
type BookEventIncrust = {
	index: number;
	type: 'incrust';
	wilds: IncrustWild[];
	released: { reel: number; row: number; multiplier: number }[];
};

/** Ascension : crans de l'œil après le changement, Scatters qui les ont allumés. */
type BookEventEyeMeter = {
	index: number;
	type: 'eyeMeter';
	notches: number;
	of: number;
	positions: Position[];
};

/** Ascension : le bonus monte d'un palier ; `totalFs` inclut les spins gagnés. */
type BookEventTierUp = {
	index: number;
	type: 'tierUp';
	from: BonusTier;
	to: BonusTier;
	extraSpins: number;
	totalFs: number;
};

/**
 * Pouvoirs du spin, décidés par le Math (`math/games/0_0_eye_see_you/game_events.py`) :
 * impacts dans l'ordre de résolution (Braise, Scission, Contrechamp), lignes au
 * format du book (0 = padding haut, comme `winInfo`).
 */
export type PowerName = 'braise' | 'scission' | 'contrechamp';
/**
 * `revive` : la Braise ravive un Wild incrusté ; `multiplier` est alors le
 * multiplicateur obtenu (somme plafonnée à ×50), pas l'apport de la Braise.
 */
export type PowerImpact = {
	power: PowerName;
	reel: number;
	row: number;
	multiplier?: number;
	revive?: boolean;
};
type BookEventPowers = {
	index: number;
	type: 'powers';
	impacts: PowerImpact[];
};

// customised
type BookEventCreateBonusSnapshot = {
	index: number;
	type: 'createBonusSnapshot';
	bookEvents: BookEvent[];
};

export type BookEvent =
	| BookEventReveal
	| BookEventPowers
	| BookEventWinInfo
	| BookEventSetTotalWin
	| BookEventFreeSpinTrigger
	| BookEventFreeSpinRetrigger
	| BookEventUpdateFreeSpin
	| BookEventCreateBonusSnapshot
	| BookEventFinalWin
	| BookEventSetWin
	| BookEventFreeSpinEnd
	| BookEventWincap
	| BookEventIncrust
	| BookEventEyeMeter
	| BookEventTierUp
	// customised
	| BookEventCreateBonusSnapshot;

export type Bet = BetType<BookEvent>;
export type BookEventOfType<T> = Extract<BookEvent, { type: T }>;
export type BookEventContext = { bookEvents: BookEvent[] };
